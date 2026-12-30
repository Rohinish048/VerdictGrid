import { runMarketAnalyst } from '../agents/marketAnalyst.js';
import { runCompetitorScout } from '../agents/competitorScout.js';
import { runFinancialModeler } from '../agents/financialModeler.js';
import { runRiskAssessor } from '../agents/riskAssessor.js';
import { runSynthesizer } from '../agents/synthesizer.js';
import { parsePitchDetails } from '../agents/parsePitchDetails.js';
import { CaseStore } from '../models/CaseStore.js';

function resolveFindingText(raw) {
  if (!raw) return '';
  if (typeof raw === 'string') return raw.trim();
  if (typeof raw.finding === 'string' && raw.finding.trim()) return raw.finding.trim();
  if (typeof raw.finding?.finding === 'string' && raw.finding.finding.trim()) return raw.finding.finding.trim();
  if (typeof raw.summary === 'string' && raw.summary.trim()) return raw.summary.trim();
  if (typeof raw.analysis === 'string' && raw.analysis.trim()) return raw.analysis.trim();
  if (typeof raw.output === 'string' && raw.output.trim()) return raw.output.trim();
  if (typeof raw.content === 'string' && raw.content.trim()) return raw.content.trim();
  return '';
}

function extractSourcesFromFinding(agentName, finding, findingText) {
  const seen = new Set();
  const sources = [];

  const addSource = (rawUrl, label) => {
    if (!rawUrl || typeof rawUrl !== 'string') return;
    const cleanUrl = rawUrl.trim().replace(/[),.;\]]+$/, '');
    if (!/^https?:\/\//i.test(cleanUrl) || seen.has(cleanUrl)) return;
    seen.add(cleanUrl);
    let host = cleanUrl;
    try {
      host = new URL(cleanUrl).hostname.replace(/^www\./, '');
    } catch {
      // keep raw url fallback
    }
    sources.push({
      id: `${agentName}-${sources.length + 1}`,
      agent: agentName,
      url: cleanUrl,
      label: (label || host).trim(),
      verified: true,
    });
  };

  // 1. Structured arrays if an agent already returns sources/citations
  const structuredLists = [finding?.sources, finding?.citations, finding?.references];
  for (const list of structuredLists) {
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      if (typeof item === 'string') {
        addSource(item);
      } else if (item && typeof item === 'object') {
        addSource(item.url || item.link || item.href, item.title || item.label || item.source);
      }
    }
  }

  // 2. Markdown links [label](https://...) inside finding text
  const text = typeof findingText === 'string' ? findingText : '';
  const mdLinkRegex = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
  let mdMatch;
  while ((mdMatch = mdLinkRegex.exec(text)) !== null) {
    addSource(mdMatch[2], mdMatch[1]);
  }

  // 3. Bare https:// URLs inside finding text
  const urlRegex = /https?:\/\/[^\s)\]]+/g;
  let urlMatch;
  while ((urlMatch = urlRegex.exec(text)) !== null) {
    addSource(urlMatch[0]);
  }

  return sources;
}

export async function executePitchGraph(caseId, idea, io) {
  const emitToRoom = (event, payload) => {
    if (io) io.to(caseId).emit(event, { caseId, ...payload });
  };

  try {
    const startTime = Date.now();
    const details = parsePitchDetails(idea);

    await CaseStore.updateCase(caseId, {
      status: 'running',
      startupName: details.companyName,
      sector: details.sector,
      stage: details.stage,
      targetRaise: details.targetRaise,
    });

    // 1. Parallel Agent Execution with per-agent isolation & incremental MongoDB persistence
    const runAgentWithEvents = async (name, runner) => {
      emitToRoom('agent:start', { agent: name });
      try {
        const rawFinding = await runner(idea, (step, detail) => {
          emitToRoom('agent:step', { agent: name, step, detail });
        });

        const normalizedText = resolveFindingText(rawFinding);
        const sources = extractSourcesFromFinding(name, rawFinding, normalizedText);
        const finding = {
          ...(rawFinding && typeof rawFinding === 'object' ? rawFinding : {}),
          finding: normalizedText,
          verdictTag: rawFinding?.verdictTag || 'Neutral',
          confidence: rawFinding?.confidence || 'medium',
          sources,
          traceability: sources.length > 0 ? 'verified' : 'unverified',
          groundingFailed: rawFinding?.groundingFailed ?? (normalizedText.length === 0 || sources.length === 0),
        };

        await CaseStore.updateCase(caseId, {
          [`findings.${name}`]: finding,
        }).catch((err) => console.warn(`[Incremental save failed for ${name}]:`, err.message));

        emitToRoom('agent:done', { agent: name, finding });
        return finding;
      } catch (agentErr) {
        console.error(`[Agent ${name} failed for Case ${caseId}]:`, agentErr.message);
        const degradedFinding = {
          finding: `**Agent Interrupted:** The ${name} agent encountered a runtime error (${agentErr.message}). Re-run analysis to refresh this pillar.`,
          verdictTag: 'Needs Manual Review',
          confidence: 'low',
          evidence: [],
          sources: [],
          traceability: 'unverified',
          groundingFailed: true,
        };

        await CaseStore.updateCase(caseId, {
          [`findings.${name}`]: degradedFinding,
        }).catch(() => {});

        emitToRoom('agent:done', { agent: name, finding: degradedFinding });
        return degradedFinding;
      }
    };

    const [market, competitor, financial, risk] = await Promise.all([
      runAgentWithEvents('market', runMarketAnalyst),
      runAgentWithEvents('competitor', runCompetitorScout),
      runAgentWithEvents('financial', runFinancialModeler),
      runAgentWithEvents('risk', runRiskAssessor),
    ]);

    const findings = { market, competitor, financial, risk };
    const seenUrls = new Set();
    const allSources = [
      ...market.sources,
      ...competitor.sources,
      ...financial.sources,
      ...risk.sources,
    ].filter((s) => {
      if (!s?.url || seenUrls.has(s.url)) return false;
      seenUrls.add(s.url);
      return true;
    });

    // 2. Synthesis & Fan-in
    const synthesisResult = await runSynthesizer(idea, findings, (point) => {
      emitToRoom('synthesis:point', point);
    });

    const latencyMs = Date.now() - startTime;
    const metrics = {
      latencyMs,
      sourcesCount: allSources.length,
    };

    // 3. Persist Final Dossier (including parsed startup metadata + top-level score)
    const updatedCase = await CaseStore.updateCase(caseId, {
      status: 'done',
      startupName: details.companyName,
      sector: details.sector,
      stage: details.stage,
      targetRaise: details.targetRaise,
      score: synthesisResult.verdict?.score,
      findings,
      debatePoints: synthesisResult.debatePoints,
      verdict: synthesisResult.verdict,
      sources: allSources,
      metrics,
    });

    const finalReport = updatedCase || {
      id: caseId,
      status: 'done',
      startupName: details.companyName,
      sector: details.sector,
      stage: details.stage,
      targetRaise: details.targetRaise,
      score: synthesisResult.verdict?.score,
      findings,
      debatePoints: synthesisResult.debatePoints,
      verdict: synthesisResult.verdict,
      sources: allSources,
      metrics,
    };

    emitToRoom('report:ready', { verdict: synthesisResult.verdict, report: finalReport });
    return finalReport;
  } catch (error) {
    console.error(`[Graph Error in Case ${caseId}]:`, error);
    await CaseStore.updateCase(caseId, { status: 'failed' });
    emitToRoom('case:error', { stage: 'orchestration', message: error.message });
    throw error;
  }
}