import { runMarketAnalyst } from '../agents/marketAnalyst.js';
import { runCompetitorScout } from '../agents/competitorScout.js';
import { runFinancialModeler } from '../agents/financialModeler.js';
import { runRiskAssessor } from '../agents/riskAssessor.js';
import { runSynthesizer } from '../agents/synthesizer.js';
import { CaseStore } from '../models/CaseStore.js';

function extractSourcesFromFinding(agentName, finding) {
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
  const text = typeof finding?.finding === 'string' ? finding.finding : '';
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
    await CaseStore.updateCase(caseId, { status: 'running' });

    // 1. Parallel Agent Execution
    const runAgentWithEvents = async (name, runner) => {
      emitToRoom('agent:start', { agent: name });
      const rawFinding = await runner(idea, (step, detail) => {
        emitToRoom('agent:step', { agent: name, step, detail });
      });

      const sources = extractSourcesFromFinding(name, rawFinding);
      const finding = {
        ...rawFinding,
        sources,
        traceability: sources.length > 0 ? 'verified' : 'unverified',
      };

      emitToRoom('agent:done', { agent: name, finding });
      return finding;
    };

    const [market, competitor, financial, risk] = await Promise.all([
      runAgentWithEvents('market', runMarketAnalyst),
      runAgentWithEvents('competitor', runCompetitorScout),
      runAgentWithEvents('financial', runFinancialModeler),
      runAgentWithEvents('risk', runRiskAssessor),
    ]);

    const findings = { market, competitor, financial, risk };
    const allSources = [
      ...market.sources,
      ...competitor.sources,
      ...financial.sources,
      ...risk.sources,
    ];

    // 2. Synthesis & Fan-in
    const synthesisResult = await runSynthesizer(idea, findings, (point) => {
      emitToRoom('synthesis:point', point);
    });

    const latencyMs = Date.now() - startTime;

    // 3. Persist Final Dossier
    const updatedCase = await CaseStore.updateCase(caseId, {
      status: 'done',
      findings,
      debatePoints: synthesisResult.debatePoints,
      verdict: synthesisResult.verdict,
      sources: allSources,
      'metrics.latencyMs': latencyMs,
      'metrics.sourcesCount': allSources.length,
    });

    emitToRoom('report:ready', { verdict: synthesisResult.verdict, report: updatedCase });
    return updatedCase;
  } catch (error) {
    console.error(`[Graph Error in Case ${caseId}]:`, error);
    await CaseStore.updateCase(caseId, { status: 'failed' });
    emitToRoom('case:error', { stage: 'orchestration', message: error.message });
    throw error;
  }
}