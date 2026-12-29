import Groq from 'groq-sdk';
import { SYNTHESIZER_JSON_SCHEMA_INSTRUCTION } from './schema.js';
import { parsePitchDetails } from './parsePitchDetails.js';
import { extractExactMetrics } from './metricsHelper.js';
import { createGroqChatCompletion } from '../config/models.js';
import dotenv from 'dotenv';
dotenv.config();

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function cleanText(str = '') {
  return String(str || '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s*[\(\[]\s*(?:tavily|chunk)_[a-zA-Z0-9_]+\s*[\)\]]/gi, '')
    .replace(/\s*【[^】]*】/g, '')
    .replace(/\s*［\s*］/g, '')
    .replace(/\s*\[\s*\]/g, '')
    .replace(/\s*\(\s*\)/g, '')
    .replace(/\s*\{\s*\}/g, '')
    .replace(/\s*\[?\d*†[^\s\]】)]*[\]】)]?/g, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([.,;:!?])/g, '$1')
    .trim();
}

/**
 * Trims text strictly at a true sentence boundary (ignoring decimals like $3.2M, 1.4%, or ₹6.5 Cr).
 * Never slices mid-sentence or fabricates a period after a dangling word.
 */
function trimAtSentenceBoundary(text, maxLen, minLen = 120) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;

  const sliced = clean.slice(0, maxLen);
  const matches = [...sliced.matchAll(/(?<!\d)[.!?](?=\s|$)|(?<=\d)[.!?](?!\d)(?=\s|$)/g)];
  const lastMatch = matches.length > 0 ? matches[matches.length - 1] : null;

  if (lastMatch && lastMatch.index >= minLen) {
    return sliced.slice(0, lastMatch.index + 1).trim();
  }

  // If no sentence boundary exists in [minLen, maxLen], finish the current sentence instead of chopping mid-sentence
  const rest = clean.slice(maxLen);
  const nextMatch = rest.match(/(?<!\d)[.!?](?=\s|$)|(?<=\d)[.!?](?!\d)(?=\s|$)/);
  if (nextMatch && nextMatch.index != null) {
    return clean.slice(0, maxLen + nextMatch.index + 1).trim();
  }

  return clean;
}

/**
 * Computes final score strictly from the 4 explicit sub-scores (1.0-9.5)
 * using a non-compensatory Weighted Generalized Power Mean (p = -3).
 */
function computeWeightedScore(subScores, findings = {}) {
  const clamp = (n) => Math.max(1.0, Math.min(9.5, Number(n) || 5.5));

  if (subScores && typeof subScores === 'object') {
    const market = clamp(subScores.market);
    const moat = clamp(subScores.moat);
    const unitEconomics = clamp(subScores.unitEconomics);
    const riskSafety = clamp(subScores.riskSafety);

    // Non-compensatory Weighted Generalized Power Mean (p = -3):
    // Balanced elite deals stay at their true average (~8.3+),
    // while a fatal flaw in ANY single pillar naturally drags the score down.
    const p = -3;
    const weightedPowerSum =
      0.25 * Math.pow(market, p) +
      0.22 * Math.pow(moat, p) +
      0.35 * Math.pow(unitEconomics, p) +
      0.18 * Math.pow(riskSafety, p);

    const score = Math.pow(weightedPowerSum, 1 / p);
    return Math.round(Math.max(1.0, Math.min(9.5, score)) * 10) / 10;
  }

  // Fallback only if LLM omitted subScores
  const weightedKeys = [
    { key: 'market', weight: 0.25 },
    { key: 'competitor', weight: 0.22 },
    { key: 'financial', weight: 0.35 },
    { key: 'risk', weight: 0.18 },
  ];
  const confScores = { high: 8.4, medium: 6.5, low: 4.5 };
  let total = 0;
  let totalWeight = 0;

  for (const { key, weight } of weightedKeys) {
    const f = findings[key];
    if (!f) continue;
    const conf = typeof f.confidence === 'string' ? f.confidence.toLowerCase() : 'medium';
    total += (confScores[conf] ?? 6.5) * weight;
    totalWeight += weight;
  }

  if (totalWeight === 0) return 5.5;
  return Math.round(Math.max(1.0, Math.min(9.5, total / totalWeight)) * 10) / 10;
}

/**
 * Locks recommendation strictly to the numeric score band so label and score never contradict.
 */
function getRecommendationForScore(score) {
  if (score >= 7.5) return 'Invest';
  if (score >= 6.0) return 'Invest — Conditional';
  if (score >= 4.5) return 'Hold — More Diligence';
  return 'Pass';
}

function buildFallbackCardSummary(details, idea = '') {
  const cleanIdea = cleanText(idea);
  const base = `${details.companyName} (${details.stage}, ${details.sector}) is raising ${details.targetRaise || 'TBD'}.`;
  if (!cleanIdea) return base;
  const remaining = Math.max(0, 320 - base.length - 1);
  if (remaining < 40) return base;
  return `${base} ${trimAtSentenceBoundary(cleanIdea, remaining, 40)}`;
}

export async function runSynthesizer(idea, findings, emitPoint = () => {}) {
  const details = parsePitchDetails(idea);
  const verifiedMath = extractExactMetrics(idea);
  const apiKey = process.env.GROQ_API_KEY;
  const fallbackScore = computeWeightedScore(null, findings);

  if (apiKey && apiKey.trim().length > 10) {
    try {
      const groq = new Groq({ apiKey });
      const prompt = `
You are the Managing Partner of a top-tier Venture Capital firm chairing an Investment Committee meeting.

Startup: ${details.companyName}
Sector: ${details.sector}
Stage: ${details.stage}
Target Raise: ${details.targetRaise}

Founder's Pitch:
${idea}${verifiedMath}

Agent Research Findings:
1. Market Analyst: ${JSON.stringify(findings.market)}
2. Competitor Scout: ${JSON.stringify(findings.competitor)}
3. Financial Modeler: ${JSON.stringify(findings.financial)}
4. Risk Assessor: ${JSON.stringify(findings.risk)}

Your task:
1. Identify 1-2 CONSENSUS points where multiple agents agree (e.g., "All 3 agents flag strong market timing")
2. Identify 1 TENSION point where agents have conflicting views (e.g., "Financial Modeler sees margin compression risk while Market Analyst sees pricing power")
3. Score each of the 4 dimensions independently inside "subScores" on a strict 1.0–9.5 scale based on the actual numbers in the agent findings. DO NOT artificially hedge or cluster strong companies around 7.0:
  - "market" (TAM size, growth rate, urgency of pain):
    - 8.5–9.5: Large/expanding market ($1B+ or >12% CAGR), urgent hair-on-fire buyer pain.
    - 7.0–8.4: Solid addressable market with steady growth.
    - 5.0–6.9: Niche, slow-growing, or unverified market.
    - 1.0–4.9: Shrinking or oversaturated commodity market.
  - "moat" (differentiation, switching costs, incumbent advantage):
    - 8.5–9.5: Deep workflow lock-in, proprietary integrations/data, clear edge over incumbents.
    - 7.0–8.4: Meaningful differentiation and switching costs.
    - 5.0–6.9: Moderate differentiation; easily replicated features.
    - 1.0–4.9: No moat; competing head-on with heavily funded giants on price/coupons.
  - "unitEconomics" (gross margin, LTV/CAC, NDR, churn, payback, runway):
    - 8.5–9.5: Elite — >=80% gross margin, <12 mo payback, LTV/CAC >=4.5x, NDR >=115% or <1% monthly churn, >=18 mo runway.
    - 7.0–8.4: Strong — 70–79% margin, 12–18 mo payback, healthy growth/runway.
    - 5.0–6.9: Mixed — missing key metrics, steep valuation (>25x ARR), or misleading payback math.
    - 1.0–4.9: Broken — negative margins, heavy burn, <6 mo runway, or terrible retention.
  - "riskSafety" (higher score = safer; standard sector risks are NOT fatal):
    - 8.0–9.0: Only normal, manageable startup risks (incumbent competition, standard API/compliance work, typical scaling risk).
    - 6.5–7.9: Notable but solvable risks requiring routine diligence.
    - 4.5–6.4: Serious red flags (high customer concentration >50%, active compliance violation, misleading deck math).
    - 1.0–4.4: Existential risk (imminent insolvency / <4 mo runway, unviable regulatory ban).
4. Write a final VERDICT with a clear recommendation and a concise 4-sentence reasoning paragraph (strictly 650–800 characters total, ~100–125 words) following this flow:
  - Sentence 1: Core thesis, market context, and traction.
  - Sentence 2: Unit economics (margins, LTV/CAC, churn, or payback) from the Financial Modeler.
  - Sentence 3: Primary risk or tension flagged by the Risk Assessor / Competitor Scout.
  - Sentence 4: Specific condition, metric, or milestone to verify before committing capital.
5. Also include a "cardSummary" string inside "verdict": write exactly 2 or 3 crisp, COMPLETE sentences totaling 280–340 characters (~44–54 words) so it naturally fills a Deal Flow card without truncation. Cover the startup's stage, core product, key metrics (ARR/GMV, margin, churn/NDR, or repeat rate), and raise/valuation or primary risk. Every sentence must be grammatically complete and end cleanly with a period. Do not leave unfinished thoughts, filler, or ellipses.

The verdict must be written for a sophisticated non-technical investor. Reference actual numbers and named factors from the agent findings. Avoid all generic VC jargon or repetitive phrasing.

${SYNTHESIZER_JSON_SCHEMA_INSTRUCTION}
`;

      const response = await createGroqChatCompletion(groq, {
        messages: [
          {
            role: 'system',
            content:
              'You are the Managing Partner of a top Venture Capital firm. Synthesize the 4 agent findings into a decisive, specific, plain-English investment verdict. Use the full 1.0–9.5 scoring range faithfully: reward genuinely top-quartile SaaS metrics with 8.5+ sub-scores and penalize broken economics or severe traps harshly.',
          },
          { role: 'user', content: prompt },
        ],
        response_format: { type: 'json_object' },
        temperature: 0,
      });

      const result = JSON.parse(response.choices[0].message.content);
      const rawSubScores = result.subScores || result.verdict?.subScores || null;

      // Compute final score deterministically from the 4 sub-scores
      if (result.verdict) {
        result.verdict.subScores = rawSubScores;
        result.verdict.score = computeWeightedScore(rawSubScores, findings);
        result.verdict.recommendation = getRecommendationForScore(result.verdict.score);
      }

      // Sanitize reasoning cleanly without mid-sentence truncation
      if (result.verdict?.reasoning) {
        result.verdict.reasoning = cleanText(result.verdict.reasoning);
        if (result.verdict.reasoning.length > 880) {
          result.verdict.reasoning = trimAtSentenceBoundary(result.verdict.reasoning, 880, 400);
        }
      }

      // Never truncate LLM-generated cardSummary — sanitize only so sentences remain intact
      if (result.verdict) {
        if (typeof result.verdict.cardSummary === 'string' && result.verdict.cardSummary.trim()) {
          result.verdict.cardSummary = cleanText(result.verdict.cardSummary);
        } else {
          result.verdict.cardSummary = buildFallbackCardSummary(details, idea);
        }
      }

      if (Array.isArray(result.debatePoints)) {
        result.debatePoints = result.debatePoints.map((pt) => ({
          ...pt,
          topic: cleanText(pt?.topic),
          note: cleanText(pt?.note),
        }));
        for (const point of result.debatePoints) {
          emitPoint(point);
          await sleep(200);
        }
      }

      return result;
    } catch (err) {
      console.warn('[Synthesizer Groq Fallback]:', err.message);
    }
  }

  const marketText = findings.market?.finding || '';
  const financialText = findings.financial?.finding || '';
  const competitorText = findings.competitor?.finding || '';
  const riskText = findings.risk?.finding || '';
  const targetRaise = details.targetRaise || 'Not specified';

  const marketConf = (findings.market?.confidence || 'medium').toUpperCase();
  const riskConf = (findings.risk?.confidence || 'medium').toUpperCase();
  const finConf = (findings.financial?.confidence || 'medium').toUpperCase();

  const simulatedDebatePoints = [
    {
      topic: `Specialist Confidence Synthesis (Fallback Mode)`,
      agreement: true,
      agentsInvolved: ['market', 'competitor', 'financial', 'risk'],
      note: `Live LLM synthesis was temporarily unavailable, so this summary aggregates the completed specialist runs for ${details.companyName}. Market Analyst confidence: ${marketConf}. Financial Modeler confidence: ${finConf}. Risk Assessor confidence: ${riskConf}. Review each individual agent card for exact cited metrics.`,
    },
    {
      topic: `Execution & Downside Verification Required — Financial vs. Risk`,
      agreement: false,
      agentsInvolved: ['financial', 'risk'],
      note: `Target raise stated as ${targetRaise}. Before committing capital, verify unit economics from the Financial Modeler alongside the regulatory and execution threats flagged by the Risk Assessor.${riskText ? ' Risk flags were returned and should be reviewed directly.' : ''}${competitorText ? ' Competitive positioning data is available in the Competitor Scout card.' : ''}`,
    },
  ];

  for (const point of simulatedDebatePoints) {
    emitPoint(point);
    await sleep(250);
  }

  return {
    isFallback: true,
    debatePoints: simulatedDebatePoints,
    verdict: {
      score: fallbackScore,
      recommendation: `${getRecommendationForScore(fallbackScore)} (Fallback)`,
      cardSummary: buildFallbackCardSummary(details, idea),
      reasoning: `${details.companyName} received a deterministic fallback score of ${fallbackScore}/10 because the live synthesis model could not be reached. This score is calculated directly from the 4 specialist agents' confidence ratings rather than a full narrative synthesis. Market, competitor, financial, and risk findings were still captured${marketText || financialText ? ' and are ready for direct inspection in the dossier' : ''}. Re-run synthesis when model connectivity recovers for a full Managing Partner verdict.`,
    },
  };
}