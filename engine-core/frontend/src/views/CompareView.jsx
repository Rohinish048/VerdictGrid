import { useState, useMemo, useEffect } from 'react';
import { ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar } from 'recharts';
import { useTheme } from '../context/ThemeContext.jsx';
import { downloadComparePdf } from '../components/ComparePdfDocument.jsx';
import {
  Swords, Trophy, CheckCircle2, AlertTriangle,
  Sparkles, ChevronDown, ExternalLink, Download
} from 'lucide-react';

const COMPARE_STORAGE_KEY_A = 'verdictgrid_compare_deal_a';
const COMPARE_STORAGE_KEY_B = 'verdictgrid_compare_deal_b';

// Built-in benchmark demo deal matching full live-case depth
export const DEMO_DEAL = {
  id: 'verdictgrid-demo',
  name: 'VerdictGrid AI',
  isDemo: true,
  sector: 'AI Infrastructure · Fintech',
  stage: 'Seed',
  raise: '$3.0M',
  score: 8.6,
  idea: 'Company: VerdictGrid AI\nStage: Seed ($3.0M at $18M pre-money)\nSector: AI Due Diligence & Investment Workflow Automation\n\nBuilds a multi-agent investment committee copilot for VC, PE, and family offices. Automates market sizing, competitor mapping, unit-economics modeling, and risk flagging from pitch decks and live web data into structured IC memos. Currently at $740K ARR across 18 institutional funds with 84% software gross margins, 1.2% monthly logo churn, and 18 months of runway.',
  verdict: {
    score: 8.6,
    subScores: { market: 9.0, moat: 8.6, unitEconomics: 8.8, riskSafety: 7.4 },
    recommendation: 'Invest',
    reasoning:
      'VerdictGrid AI operates in a fast-growing investment-workflow market with strong traction across 18 paying funds and $740K ARR. Its 84% software gross margins and 1.2% monthly churn support an estimated 4.8x LTV/CAC and 7-month payback, saving analysts 15–25 hours per deal. The primary watch-item is incumbent distribution risk from PitchBook and Affinity bundling native AI memo tools, alongside strict privacy requirements for confidential decks. Before closing the $3.0M seed at $18M pre-money, investors should validate net dollar retention and pilot-to-paid conversion rates.',
  },
  agentStates: {
    market: {
      status: 'done',
      finding: {
        confidence: 'high',
        verdictTag: 'Strong Positive',
        finding: '**Market Size:** The global investment management & deal-intelligence software market is estimated at $14.2B in 2025, expanding to ~$28.5B by 2030 (15% CAGR).\n**Growth Rate:** AI-assisted diligence tools within VC/PE workflows are growing ~30%+ YoY as funds compress associate headcount.\n**Customer Pain:** Junior analysts spend 15–25 hours per deal compiling initial market, comp, and risk memos across fragmented PDFs and spreadsheets.\n**Market Timing:** Foundation-model tool use and structured JSON outputs finally make auditable, repeatable multi-agent memos viable for institutional ICs.',
      },
    },
    competitor: {
      status: 'done',
      finding: {
        confidence: 'high',
        verdictTag: 'Strong Positive',
        finding: '**Direct Competitors:** PitchBook, Affinity, and Hebbia serve adjacent research and CRM layers ($25K–$120K/yr annual seats).\n**Key Differentiator:** Opinionated 4-agent synthesis (Market, Competitor, Financial, Risk) with mathematical score anchoring and consensus/tension debate cards.\n**Moat:** Proprietary scoring rubrics, deal-flow memory, and fund-specific IC templates create rising switching costs once embedded in weekly partner meetings.\n**Incumbent Weakness:** Legacy platforms focus on raw data retrieval rather than end-to-end IC-ready judgment and cross-agent contradiction checking.',
      },
    },
    financial: {
      status: 'done',
      finding: {
        confidence: 'high',
        verdictTag: 'Strong Positive',
        finding: '**Gross Margins:** 84% software-only gross margins after LLM inference and web-search API costs — top-quartile B2B SaaS.\n**LTV/CAC Ratio:** ~$41K ACV with 1.2% monthly churn implies strong net retention and an estimated ~4.8x LTV/CAC.\n**Runway:** $3.0M Seed at current burn provides ~18 months of operating runway to scale to $2.5M+ ARR.\n**Payback:** ~7-month CAC payback across mid-sized VC and family-office logos.',
      },
    },
    risk: {
      status: 'done',
      finding: {
        confidence: 'medium',
        verdictTag: 'Moderate Risk',
        finding: '**Incumbent Distribution Risk:** Score 7/10 — PitchBook or Affinity could bundle native AI memo generators to existing subscribers. Mitigation: win on transparent multi-agent debate, custom IC rubrics, and faster deployment for emerging managers.\n**Model Reliability & Hallucination Risk:** Score 6/10 — Inaccurate financial math or inconsistent scores erode investor trust. Mitigation: enforce deterministic weighted scoring anchors and citation grounding checks.\n**Data Privacy & Compliance Risk:** Score 6/10 — Funds upload confidential pitch decks and cap tables. Mitigation: zero-retention LLM contracts and isolated tenant storage.\n**Budget Consolidation Risk:** Score 5/10 — Emerging VC funds face tighter management-fee budgets during slower LP fundraising cycles. Mitigation: offer flexible seat tiers and usage-based diligence packs.\n**Key-Person & Talent Risk:** Score 5/10 — Building reliable agent orchestration requires strong full-stack and applied-AI engineers. Mitigation: retain core engineering team with milestone vesting and senior advisor support.',
      },
    },
  },
  debatePoints: [
    {
      topic: 'Unit Economics & Institutional Pull',
      agreement: true,
      agentsInvolved: ['market', 'competitor', 'financial'],
      note: 'Market, Competitor, and Financial agents align on the strong 84% software gross margin, 1.2% monthly churn, and clear 15–25 hour/deal analyst time savings across 18 paying funds.',
    },
    {
      topic: 'Incumbent Bundling vs. Specialized Moat',
      agreement: false,
      agentsInvolved: ['competitor', 'risk'],
      note: 'Competitor Scout views the 4-agent structured IC debate and anchored scoring as a clear differentiator, while Risk Assessor warns PitchBook or Affinity could bundle similar features into existing enterprise contracts.',
    },
  ],
  radar: { market: 90, moat: 86, economics: 88, risk: 74, conviction: 86 },
  metrics: {
    tam: '$14.2 Billion',
    grossMargin: '84%',
    runway: '18 Months',
    payback: '7 Months',
    moatSummary: 'Anchored 4-agent IC synthesis, debate cards, and fund-specific diligence memory.',
    primaryRisk: 'PitchBook or Affinity bundling native AI memo generators into existing seats.',
  },
  pros: [
    'Saves VC/PE teams 15–25 analyst hours per deal with structured IC memos',
    '84% software gross margins with low 1.2% monthly churn across 18 funds',
    'Deterministic weighted scoring keeps repeat diligence runs consistent',
  ],
  cons: [
    'Potential incumbent bundling from PitchBook / Affinity',
    'Confidential deck handling demands strict privacy and isolated storage',
  ],
};

function stripTavilyIds(text = '') {
  return String(text)
    .replace(/\\n/g, '\n')
    .replace(/\(?\s*Source:\s*tavily_[^)]+\)?/gi, '')
    .replace(/\(?\s*tavily_[a-zA-Z0-9_]+\s*\)?/gi, '')
    .replace(/\s*【[^】]*】/g, '')
    .replace(/\*\*/g, '')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function getAgentText(agentObj) {
  if (!agentObj) return '';
  if (typeof agentObj === 'string') return stripTavilyIds(agentObj);
  if (typeof agentObj.finding === 'string') return stripTavilyIds(agentObj.finding);
  if (agentObj.finding && typeof agentObj.finding.finding === 'string') {
    return stripTavilyIds(agentObj.finding.finding);
  }
  return '';
}

function getAgentConfidence(agentObj) {
  if (!agentObj) return 'medium';
  if (typeof agentObj.confidence === 'string') return agentObj.confidence.toLowerCase();
  if (agentObj.finding && typeof agentObj.finding.confidence === 'string') {
    return agentObj.finding.confidence.toLowerCase();
  }
  return 'medium';
}

function extractLabeledLine(text = '', labelRegex) {
  const lines = String(text).split('\n').map((l) => l.trim()).filter(Boolean);
  const match = lines.find((l) => labelRegex.test(l));
  if (!match) return '';
  return match.replace(labelRegex, '').replace(/^[:\-–—\s]+/, '').trim();
}

function normalizeDeal(deal) {
  if (!deal) return null;
  if (deal.radar && deal.metrics && deal.id === DEMO_DEAL.id) return deal;

  const id = deal._id || deal.id || deal.name;
  const scoreNum = parseFloat(deal.verdict?.score ?? deal.score ?? 0) || 0;
  const scoreNorm = Math.min(100, Math.max(0, Math.round(scoreNum * 10)));

  const market = deal.findings?.market || deal.agentStates?.market || {};
  const competitor = deal.findings?.competitor || deal.agentStates?.competitor || {};
  const financial = deal.findings?.financial || deal.agentStates?.financial || {};
  const risk = deal.findings?.risk || deal.agentStates?.risk || {};

  // Prefer calibrated subScores directly from Synthesizer so Deal Battle radar matches Dossier radar
  const sub = deal.verdict?.subScores;
  const toPct = (v) => Math.min(100, Math.max(0, Math.round((Number(v) || 0) * 10)));
  const confToScore = (c, fallback) =>
    c === 'high' ? 85 : c === 'medium' ? 68 : c === 'low' ? 45 : fallback;

  const hasSubScores = sub && typeof sub === 'object' && sub.market != null && sub.riskSafety != null;
  const marketScore = hasSubScores ? toPct(sub.market) : confToScore(getAgentConfidence(market), 68);
  const moatScore = hasSubScores ? toPct(sub.moat) : confToScore(getAgentConfidence(competitor), 65);
  const finScore = hasSubScores ? toPct(sub.unitEconomics) : confToScore(getAgentConfidence(financial), 65);
  const riskScore = hasSubScores ? toPct(sub.riskSafety) : confToScore(getAgentConfidence(risk), 60);

  const marketText = getAgentText(market);
  const compText = getAgentText(competitor);
  const finText = getAgentText(financial);
  const riskText = getAgentText(risk);
  const reasoning = stripTavilyIds(deal.verdict?.reasoning || 'Multi-agent analysis completed.');
  const ideaText = String(deal.idea || '');
  const combinedText = `${finText}\n${ideaText}\n${reasoning}`;

  const sectorMatch = ideaText.match(/(?:Sector|Industry|Category):\s*([^\n\r]+)/i);
  const sector = (deal.sector && deal.sector !== 'Technology & AI' && deal.sector !== 'Technology')
    ? deal.sector
    : (sectorMatch?.[1]?.trim() || deal.sector || 'Technology');

  // Extract TAM strictly from Market Analyst's Market Size line first so ARR/raise never gets misread as TAM
  const marketSizeLine = extractLabeledLine(marketText, /^(?:\*\*)?Market Size(?:\*\*)?/i) || marketText;
  const tamMatch =
    marketSizeLine.match(/(?:\$|₹|€)[\d.,]+\s*(?:billion|bn|B|trillion|T|million|mn|M)/i) ||
    reasoning.match(/(?:\$|₹|€)[\d.,]+\s*(?:billion|bn|B|trillion|T)\s*(?:market|TAM)/i);

  // Supports both positive and negative gross margins (e.g. "-14% gross margin", "82% software gross margins")
  const marginMatch =
    combinedText.match(/(-?\d{1,3}(?:\.\d+)?%)\s*(?:software\s+|net\s+|blended\s+)?(?:gross\s*)?margins?/i) ||
    combinedText.match(/gross\s*margins?(?:\s+(?:is|are|of|at|:))?\s*(-?\d{1,3}(?:\.\d+)?%)/i);

  const runwayMatch = combinedText.match(/(\d+(?:\s*-\s*\d+)?)\s*months?\s*(?:of\s*)?(?:cash\s+|operating\s+)?runway/i);

  const tam = tamMatch ? tamMatch[0] : 'Not stated';
  const grossMargin = marginMatch ? (marginMatch[1] || marginMatch[2]) : 'Not stated';
  const runway = runwayMatch ? `${runwayMatch[1]} Months` : 'Not stated';

  const moatLine = extractLabeledLine(compText, /^(?:\*\*)?Moat(?:\*\*)?/i)
    || extractLabeledLine(compText, /^(?:\*\*)?Key Differentiator(?:\*\*)?/i);
  const moatSummary = moatLine
    ? moatLine.slice(0, 170) + (moatLine.length > 170 ? '...' : '')
    : compText
      ? compText.slice(0, 170) + (compText.length > 170 ? '...' : '')
      : 'No competitor summary available.';

  const riskFirstLine = riskText.split('\n').map((l) => l.trim()).find(Boolean) || '';
  const primaryRisk = riskFirstLine
    ? riskFirstLine.slice(0, 170) + (riskFirstLine.length > 170 ? '...' : '')
    : 'No risk summary available.';

  const rawVerdictRec =
    deal.verdict?.recommendation ||
    (scoreNum >= 7.5 ? 'Invest' : scoreNum >= 6.0 ? 'Invest — Conditional' : scoreNum >= 4.5 ? 'Hold — More Diligence' : 'Pass');

  const pros = [];
  if (tamMatch) {
    pros.push(`Target market projected at ${tamMatch[0]}`);
  }
  if (grossMargin !== 'Not stated' && !grossMargin.startsWith('-')) {
    pros.push(`Gross margin reported at ${grossMargin}${runwayMatch ? ` with ${runwayMatch[1]} months runway` : ''}`);
  }
  if (Array.isArray(deal.debatePoints)) {
    const agreed = deal.debatePoints.filter((p) => p.agreement && p.note);
    agreed.slice(0, 2).forEach((p) => {
      if (pros.length < 3) pros.push(`${p.topic}: ${p.note.slice(0, 95)}${p.note.length > 95 ? '...' : ''}`);
    });
  }
  if (pros.length === 0) {
    pros.push(
      scoreNum < 6
        ? 'Low conviction — review agent findings before proceeding'
        : '4/4 agents completed with evidence-backed analysis'
    );
  }

  return {
    id,
    name: deal.startupName || deal.name || (deal.idea ? deal.idea.slice(0, 40) : 'Analyzed Deal'),
    isDemo: false,
    sector,
    stage: deal.stage || 'Seed / Series A',
    raise: deal.targetRaise || deal.raise || 'Not specified',
    score: scoreNum,
    verdict: {
      recommendation: rawVerdictRec,
      reasoning,
    },
    radar: { market: marketScore, moat: moatScore, economics: finScore, risk: riskScore, conviction: scoreNorm },
    metrics: { tam, grossMargin, runway, payback: 'Not stated', moatSummary, primaryRisk },
    pros,
    cons: [primaryRisk],
  };
}

function ScoreRing({ score, color }) {
  const numScore = Number(score || 0);
  const pct = Math.round((numScore / 10) * 100);
  const r = 22;
  const circ = 2 * Math.PI * r;
  const dash = (pct / 100) * circ;
  return (
    <div className="relative flex items-center justify-center w-14 h-14 shrink-0">
      <svg viewBox="0 0 56 56" className="w-14 h-14 -rotate-90">
        <circle cx="28" cy="28" r={r} strokeWidth="4" className="stroke-slate-100 dark:stroke-slate-800 fill-none" />
        <circle
          cx="28" cy="28" r={r} strokeWidth="4" fill="none"
          stroke={color} strokeLinecap="round"
          strokeDasharray={`${dash} ${circ}`}
          className="transition-all duration-700"
        />
      </svg>
      <span className="absolute text-sm font-black text-slate-900 dark:text-white" style={{ color }}>
        {numScore.toFixed(1)}
      </span>
    </div>
  );
}

export function CompareView({ completedCases = [] }) {
  const { isDark } = useTheme();

  const userDeals = useMemo(
    () => completedCases.map(normalizeDeal).filter(Boolean),
    [completedCases]
  );

  const allAvailableDeals = useMemo(
    () => [DEMO_DEAL, ...userDeals.filter((d) => d.id !== DEMO_DEAL.id)],
    [userDeals]
  );

  const [dealAId, setDealAId] = useState(
    () => localStorage.getItem(COMPARE_STORAGE_KEY_A) || DEMO_DEAL.id
  );
  const [dealBId, setDealBId] = useState(
    () => localStorage.getItem(COMPARE_STORAGE_KEY_B) || userDeals[0]?.id || DEMO_DEAL.id
  );

  useEffect(() => {
    if (dealAId) localStorage.setItem(COMPARE_STORAGE_KEY_A, dealAId);
  }, [dealAId]);

  useEffect(() => {
    if (dealBId) localStorage.setItem(COMPARE_STORAGE_KEY_B, dealBId);
  }, [dealBId]);

  const dealA = useMemo(
    () => allAvailableDeals.find((d) => d.id === dealAId) || DEMO_DEAL,
    [allAvailableDeals, dealAId]
  );

  const dealB = useMemo(
    () => allAvailableDeals.find((d) => d.id === dealBId) || userDeals[0] || DEMO_DEAL,
    [allAvailableDeals, dealBId, userDeals]
  );

  const comparing = Boolean(dealA && dealB);

  const radarData = useMemo(() => {
    if (!comparing) return [];
    return [
      { subject: 'Market', DealA: dealA.radar?.market || 0, DealB: dealB.radar?.market || 0, fullMark: 100 },
      { subject: 'Moat', DealA: dealA.radar?.moat || 0, DealB: dealB.radar?.moat || 0, fullMark: 100 },
      { subject: 'Economics', DealA: dealA.radar?.economics || 0, DealB: dealB.radar?.economics || 0, fullMark: 100 },
      { subject: 'Risk', DealA: dealA.radar?.risk || 0, DealB: dealB.radar?.risk || 0, fullMark: 100 },
      { subject: 'Conviction', DealA: dealA.radar?.conviction || 0, DealB: dealB.radar?.conviction || 0, fullMark: 100 },
    ];
  }, [comparing, dealA, dealB]);

  const scoreA = parseFloat(dealA?.score || 0);
  const scoreB = parseFloat(dealB?.score || 0);
  const isATie = comparing && Math.abs(scoreA - scoreB) < 0.2;
  const isAWinner = comparing && scoreA > scoreB;
  const winner = comparing && !isATie ? (isAWinner ? dealA : dealB) : null;
  const totalScore = scoreA + scoreB;
  const allocA = totalScore > 0 ? Math.round((scoreA / totalScore) * 100) : 50;
  const allocB = 100 - allocA;

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200 dark:border-white/10 pb-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 text-[11px] font-bold text-indigo-600 dark:text-cyan-400 uppercase tracking-wider">
            <Swords className="w-3.5 h-3.5" />
            <span>Investment Committee Head-to-Head</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Deal Battle & Comparator
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Compare any two deals head-to-head. Selections stay saved across tab switches.
          </p>
        </div>

        {comparing && (
          <button
            type="button"
            onClick={() =>
              downloadComparePdf({ dealA, dealB, allocA, allocB, winner, isATie })
            }
            className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-white/10 hover:bg-slate-50 dark:hover:bg-white/15 border border-slate-200 dark:border-white/15 text-slate-800 dark:text-white text-xs font-bold rounded-xl shadow-sm transition-all cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            <Download className="w-3.5 h-3.5" />
            Export Comparison PDF
          </button>
        )}
      </div>

      {/* Contender Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_40px_1fr] gap-3 items-stretch">
        {/* Slot A */}
        <div
          onClick={() => window.open(`#/dossiers/${dealA.id}`, '_blank', 'noopener,noreferrer')}
          className="h-full flex flex-col bg-white dark:bg-[#060b19] border-2 border-indigo-200 dark:border-cyan-500/40 hover:border-indigo-400 dark:hover:border-cyan-400 rounded-2xl p-4 sm:p-5 shadow-sm space-y-3 cursor-pointer transition-colors"
          title={`Open ${dealA.name} Dossier`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-black uppercase tracking-wider text-indigo-600 dark:text-cyan-400 bg-indigo-50 dark:bg-cyan-950/60 px-2.5 py-0.5 rounded-full border border-indigo-200 dark:border-cyan-500/30">
              Contender A
            </span>
            <div className="relative" onClick={(e) => e.stopPropagation()}>
              <select
                value={dealA.id}
                onChange={(e) => setDealAId(e.target.value)}
                className="text-[11px] font-bold bg-slate-50 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1 pr-7 appearance-none cursor-pointer focus:outline-none focus:ring-1 focus:ring-indigo-500 max-w-[180px] truncate"
              >
                {allAvailableDeals.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.id === DEMO_DEAL.id ? `Demo Case: ${d.name}` : d.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3 h-3 text-slate-400 absolute right-2 top-2 pointer-events-none" />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <ScoreRing score={dealA.score} color={isDark ? '#38bdf8' : '#4f46e5'} />
            <div className="min-w-0 flex-1">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white truncate">{dealA.name}</h3>
              {dealA.isDemo && (
                <span className="block text-[9px] font-bold uppercase tracking-widest text-amber-600 dark:text-amber-400">
                  Demo benchmark case
                </span>
              )}
              <p className="text-[11px] text-slate-500 dark:text-slate-400">{dealA.sector} · {dealA.stage}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Raise: {dealA.raise}</p>
            </div>
          </div>
          <p className="flex-1 text-[11px] text-slate-500 dark:text-slate-400 italic border-t border-slate-100 dark:border-white/5 pt-2 leading-relaxed">
            "{dealA.verdict?.reasoning}"
          </p>
        </div>

        {/* VS Badge */}
        <div className="flex sm:flex-col justify-center items-center">
          <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-indigo-600 via-purple-600 to-rose-600 text-white flex items-center justify-center font-black text-xs shadow-lg ring-4 ring-white dark:ring-[#030712]">
            VS
          </div>
        </div>

        {/* Slot B */}
        <div
          onClick={() => window.open(`#/dossiers/${dealB.id}`, '_blank', 'noopener,noreferrer')}
          className="h-full flex flex-col bg-white dark:bg-[#060b19] border-2 border-rose-200 dark:border-rose-500/40 hover:border-rose-400 dark:hover:border-rose-400 rounded-2xl p-4 sm:p-5 shadow-sm space-y-3 cursor-pointer transition-colors"
          title={`Open ${dealB.name} Dossier`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-black uppercase tracking-wider text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60 px-2.5 py-0.5 rounded-full border border-rose-200 dark:border-rose-500/30">
              Contender B
            </span>
            <div className="relative" onClick={(e) => e.stopPropagation()}>
              <select
                value={dealB.id}
                onChange={(e) => setDealBId(e.target.value)}
                className="text-[11px] font-bold bg-slate-50 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1 pr-7 appearance-none cursor-pointer focus:outline-none focus:ring-1 focus:ring-rose-500 max-w-[180px] truncate"
              >
                {allAvailableDeals.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.id === DEMO_DEAL.id ? `Demo Case: ${d.name}` : d.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3 h-3 text-slate-400 absolute right-2 top-2 pointer-events-none" />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <ScoreRing score={dealB.score} color={isDark ? '#fb7185' : '#e11d48'} />
            <div className="min-w-0 flex-1">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white truncate">{dealB.name}</h3>
              {dealB.isDemo && (
                <span className="block text-[9px] font-bold uppercase tracking-widest text-amber-600 dark:text-amber-400">
                  Demo benchmark case
                </span>
              )}
              <p className="text-[11px] text-slate-500 dark:text-slate-400">{dealB.sector} · {dealB.stage}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Raise: {dealB.raise}</p>
            </div>
          </div>
          <p className="flex-1 text-[11px] text-slate-500 dark:text-slate-400 italic border-t border-slate-100 dark:border-white/5 pt-2 leading-relaxed">
            "{dealB.verdict?.reasoning}"
          </p>
        </div>
      </div>

      {comparing && (
        <>
          {/* Winner / Allocation Card */}
          <div className="bg-gradient-to-br from-indigo-950/90 via-slate-900 to-slate-950 text-white border border-indigo-500/30 rounded-2xl p-5 sm:p-7 shadow-xl space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-amber-400" />
                  <span className="text-xs font-black uppercase tracking-wider text-amber-400">IC Arbiter</span>
                </div>
                <h3 className="text-lg sm:text-xl font-black tracking-tight">
                  {isATie ? (
                    <span>Close Call — Equal Conviction</span>
                  ) : (
                    <span>
                      Primary Allocation to{' '}
                      <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-indigo-300">
                        {winner.name}
                      </span>
                    </span>
                  )}
                </h3>
              </div>

              <div className="bg-white/10 rounded-xl px-4 py-3 border border-white/15 shrink-0 flex items-center gap-4 self-start sm:self-auto">
                <div className="text-center">
                  <span className="block text-[10px] text-cyan-300 uppercase font-bold truncate max-w-[80px]">{dealA.name}</span>
                  <span className="text-xl font-black text-cyan-400">{allocA}%</span>
                </div>
                <div className="h-8 w-px bg-white/20" />
                <div className="text-center">
                  <span className="block text-[10px] text-rose-300 uppercase font-bold truncate max-w-[80px]">{dealB.name}</span>
                  <span className="text-xl font-black text-rose-400">{allocB}%</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="bg-white/5 rounded-xl p-4 border border-white/10 space-y-2">
                <span className="text-[11px] font-bold text-cyan-300 uppercase flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" /> {dealA.name}
                </span>
                <ul className="space-y-1.5 text-slate-300">
                  {dealA.pros.map((pro, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 mt-0.5 shrink-0" />
                      <span>{pro}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="bg-white/5 rounded-xl p-4 border border-white/10 space-y-2">
                <span className="text-[11px] font-bold text-rose-300 uppercase flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" /> {dealB.name}
                </span>
                <ul className="space-y-1.5 text-slate-300">
                  {dealB.pros.map((pro, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-rose-400 mt-0.5 shrink-0" />
                      <span>{pro}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Radar + Metrics */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-[#060b19] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm space-y-3">
              <div>
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Multi-Axis Benchmark</span>
                <h4 className="text-base font-bold text-slate-900 dark:text-white">Overlaid Diligence Radar</h4>
              </div>
              <div className="flex items-center gap-4 text-xs">
                <span className="flex items-center gap-1.5 font-bold text-indigo-600 dark:text-cyan-400">
                  <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 dark:bg-cyan-400" /> {dealA.name}
                </span>
                <span className="flex items-center gap-1.5 font-bold text-rose-600 dark:text-rose-400">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-600 dark:bg-rose-400" /> {dealB.name}
                </span>
              </div>
              <div className="w-full h-56 sm:h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart cx="50%" cy="50%" outerRadius="72%" data={radarData}>
                    <PolarGrid stroke={isDark ? '#334155' : '#e2e8f0'} />
                    <PolarAngleAxis
                      dataKey="subject"
                      tick={{ fill: isDark ? '#cbd5e1' : '#475569', fontSize: 10, fontFamily: 'JetBrains Mono' }}
                    />
                    <PolarRadiusAxis angle={30} domain={[0, 100]} stroke={isDark ? '#475569' : '#cbd5e1'} tick={false} />
                    <Radar name={dealA.name} dataKey="DealA"
                      stroke={isDark ? '#38bdf8' : '#4f46e5'} fill={isDark ? '#06b6d4' : '#6366f1'} fillOpacity={0.35} />
                    <Radar name={dealB.name} dataKey="DealB"
                      stroke={isDark ? '#fb7185' : '#e11d48'} fill={isDark ? '#f43f5e' : '#f43f5e'} fillOpacity={0.28} />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white dark:bg-[#060b19] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm space-y-3">
              <div>
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Side-by-Side Audit</span>
                <h4 className="text-base font-bold text-slate-900 dark:text-white">Dimension Breakdown</h4>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-white/5 text-xs">
                {[
                  { label: 'Target Raise', a: dealA.raise, b: dealB.raise, colorA: 'text-indigo-700 dark:text-cyan-300', colorB: 'text-rose-700 dark:text-rose-300' },
                  { label: 'Market TAM', a: dealA.metrics?.tam, b: dealB.metrics?.tam },
                  {
                    label: 'Gross Margin',
                    a: dealA.metrics?.grossMargin,
                    b: dealB.metrics?.grossMargin,
                    colorA: String(dealA.metrics?.grossMargin || '').startsWith('-') ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400',
                    colorB: String(dealB.metrics?.grossMargin || '').startsWith('-') ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400',
                  },
                  { label: 'Runway', a: dealA.metrics?.runway, b: dealB.metrics?.runway },
                ].map(({ label, a, b, colorA, colorB }) => (
                  <div key={label} className="py-2.5 grid grid-cols-3 gap-2 items-center">
                    <span className="text-slate-400 font-bold uppercase text-[10px]">{label}</span>
                    <span className={`font-bold ${colorA || 'text-slate-900 dark:text-white'} truncate`}>{a}</span>
                    <span className={`font-bold ${colorB || 'text-slate-900 dark:text-white'} truncate`}>{b}</span>
                  </div>
                ))}

                <div className="py-2.5 space-y-1.5">
                  <span className="text-slate-400 font-bold uppercase text-[10px] block">Moat</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{dealA.metrics?.moatSummary}</p>
                    <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{dealB.metrics?.moatSummary}</p>
                  </div>
                </div>

                <div className="py-2.5 space-y-1.5">
                  <span className="text-slate-400 font-bold uppercase text-[10px] block">Primary Risk</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <p className="text-rose-600 dark:text-rose-400 leading-relaxed flex items-start gap-1">
                      <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />{dealA.metrics?.primaryRisk}
                    </p>
                    <p className="text-rose-600 dark:text-rose-400 leading-relaxed flex items-start gap-1">
                      <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />{dealB.metrics?.primaryRisk}
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-white/10 flex flex-col sm:flex-row justify-between gap-2">
                <a
                  href={`#/dossiers/${dealA.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-bold text-indigo-600 dark:text-cyan-400 hover:underline flex items-center gap-1"
                >
                  Open {dealA.name} Dossier <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <a
                  href={`#/dossiers/${dealB.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1"
                >
                  Open {dealB.name} Dossier <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}