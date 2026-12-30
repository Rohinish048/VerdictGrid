import { useState, useMemo } from 'react';
import { ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar } from 'recharts';
import { useTheme } from '../context/ThemeContext.jsx';
import {
  FileDown, Sparkles, CheckCircle2, AlertTriangle, Scale,
  ArrowLeft, PlusCircle, BarChart3, Swords, FileText
} from 'lucide-react';
import { PrintableReport } from '../components/PrintableReport.jsx';
import { downloadDossierPdf } from '../components/DossierPdfDocument.jsx';
import { DEMO_DEAL } from './CompareView.jsx';

const normalizeNewlines = (str = '') =>
  String(str)
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s*\(\s*Source:\s*tavily_[^)]+\)/gi, '')
    .replace(/\s*\[\s*Source:\s*tavily_[^\]]+\]/gi, '')
    .replace(/\btavily_\d+_\d+\b/gi, '')
    .replace(/\s*【[^】]*】/g, '')
    .replace(/\s*［\s*］/g, '')
    .replace(/\s*\[\s*\]/g, '')
    .replace(/\s*\(\s*\)/g, '')
    .replace(/\s*\{\s*\}/g, '')
    .replace(/\s*\[?\d*†[^\s\]】)]*[\]】)]?/g, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([.,;:!?])/g, '$1')
    .replace(/\(\s+/g, '(')
    .replace(/\s+\)/g, ')')
    .replace(/([.!?])\s+(?=\*\*[A-Z][^*]{1,40}:\*\*)/g, '$1\n')
    // Remove orphaned bullet-only lines (•, -, *) and leading bullets before bold labels
    .replace(/^\s*[•\-*]\s*$/gm, '')
    .replace(/^\s*[•\-*]\s+(?=\*\*)/gm, '')
    // Remove redundant standalone "Risk Score: X" lines from Risk Assessor
    .replace(/^\s*(?:\*\*)?Risk Score:(?:\*\*)?\s*[\d./]+\s*\.?\s*$/gim, '')
    .replace(/\n{2,}/g, '\n')
    .trim();

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'your', 'about',
  'vs', 'of', 'in', 'on', 'at', 'to', 'by', 'is', 'are', 'html', 'htm',
  'php', 'asp', 'aspx', 'index', 'article', 'company', 'report', 'news',
]);

function extractPathWords(url = '') {
  try {
    return new URL(url).pathname
      .toLowerCase()
      .split(/[\/\-_.,]+/)
      .filter((w) => w.length >= 3 && !STOP_WORDS.has(w) && !/^\d+$/.test(w));
  } catch {
    return [];
  }
}

function getUniqueSourceLabels(sources = []) {
  const hosts = sources.map((src) => {
    const rawUrl = src?.url || src?.label || '';
    try {
      return new URL(rawUrl).hostname.replace(/^www\./, '');
    } catch {
      return String(src?.label || src?.title || 'source')
        .replace(/^https?:\/\/(www\.)?/i, '')
        .split('/')[0];
    }
  });

  const groups = {};
  hosts.forEach((h, i) => {
    if (!groups[h]) groups[h] = [];
    groups[h].push(i);
  });

  const labels = [...hosts];

  Object.entries(groups).forEach(([host, indices]) => {
    if (indices.length <= 1) return;

    const wordLists = indices.map((idx) => extractPathWords(sources[idx]?.url));
    const docFreq = {};
    wordLists.forEach((words) => {
      new Set(words).forEach((w) => {
        docFreq[w] = (docFreq[w] || 0) + 1;
      });
    });

    indices.forEach((idx, pos) => {
      const uniqueWord = wordLists[pos].find((w) => docFreq[w] === 1);
      if (uniqueWord && uniqueWord.length <= 14) {
        labels[idx] = `${host} · ${uniqueWord}`;
      } else {
        labels[idx] = `${host} (${pos + 1})`;
      }
    });
  });

  return labels;
}

function getNormalizedAgentStates(deal) {
  if (deal?.agentStates && Object.keys(deal.agentStates).length > 0) {
    return deal.agentStates;
  }
  const findings = deal?.findings || {};
  const normalized = {};
  for (const key of ['market', 'competitor', 'financial', 'risk']) {
    if (findings[key]?.finding) {
      normalized[key] = { status: 'done', finding: findings[key] };
    }
  }
  return normalized;
}

function buildRadarData(selectedDeal, agentStates) {
  const score = Math.min(100, Math.max(0, Math.round(parseFloat(selectedDeal?.verdict?.score ?? selectedDeal?.score ?? 0) * 10)));
  const sub = selectedDeal?.verdict?.subScores;

  // Prefer calibrated subScores directly from Synthesizer so Radar Chart matches the true verdict
  if (sub && typeof sub === 'object' && sub.market != null && sub.riskSafety != null) {
    const toPct = (v) => Math.min(100, Math.max(0, Math.round((Number(v) || 0) * 10)));
    return [
      { subject: 'Market Sizing', A: toPct(sub.market), fullMark: 100 },
      { subject: 'Moat Strength', A: toPct(sub.moat), fullMark: 100 },
      { subject: 'Unit Economics', A: toPct(sub.unitEconomics), fullMark: 100 },
      { subject: 'Risk Profile', A: toPct(sub.riskSafety), fullMark: 100 },
      { subject: 'Conviction', A: score, fullMark: 100 },
    ];
  }

  // Fallback for legacy cases or Demo Deal without subScores
  if (!agentStates || Object.keys(agentStates).length === 0) {
    return [
      { subject: 'Market Sizing', A: 75, fullMark: 100 },
      { subject: 'Moat Strength', A: 70, fullMark: 100 },
      { subject: 'Unit Economics', A: 65, fullMark: 100 },
      { subject: 'Risk Profile', A: 80, fullMark: 100 },
      { subject: 'Conviction', A: score || 85, fullMark: 100 },
    ];
  }

  const confScore = (c, fallback) =>
    c === 'high' ? 85 : c === 'medium' ? 68 : c === 'low' ? 45 : fallback;

  return [
    { subject: 'Market Sizing', A: confScore(agentStates.market?.finding?.confidence?.toLowerCase(), 70), fullMark: 100 },
    { subject: 'Moat Strength', A: confScore(agentStates.competitor?.finding?.confidence?.toLowerCase(), 68), fullMark: 100 },
    { subject: 'Unit Economics', A: confScore(agentStates.financial?.finding?.confidence?.toLowerCase(), 65), fullMark: 100 },
    { subject: 'Risk Profile', A: confScore(agentStates.risk?.finding?.confidence?.toLowerCase(), 65), fullMark: 100 },
    { subject: 'Conviction', A: score, fullMark: 100 },
  ];
}

function parseCompanyName(selectedDeal) {
  if (selectedDeal?.startupName) return selectedDeal.startupName;
  const idea = selectedDeal?.idea || '';
  const explicitMatch = idea.match(/(?:Company|Startup|Name|Project):\s*([^\n\r,]+)/i);
  if (explicitMatch?.[1]) return explicitMatch[1].trim();
  const calledMatch = idea.match(/\b(?:called|named)\s+([A-Z][A-Za-z0-9.\s&-]{1,30}?)(?=[:.,\n]|$)/i);
  if (calledMatch?.[1]) return calledMatch[1].trim();

  if (selectedDeal?.name && !/^evaluating\s+a\s+/i.test(selectedDeal.name)) {
    return selectedDeal.name.length > 40
      ? selectedDeal.name.slice(0, 37).trim() + '...'
      : selectedDeal.name;
  }

  const fl = idea.split('\n')[0].trim();
  if (fl.length > 3 && fl.length < 45 && !fl.includes('.')) {
    return fl.replace(/^(Company|Startup|Project):\s*/i, '');
  }
  const words = fl.split(' ');
  if (words.length > 5) {
    return words.slice(0, 4).join(' ') + '...';
  }
  return fl.slice(0, 32).trim() || 'Startup Case';
}

function getShortVerdict(text = '') {
  const sentences = String(text).split(/(?<=[.!?])\s+/);
  if (sentences.length >= 2) {
    return `${sentences[0].trim()} ${sentences[1].trim()}`;
  }
  return text;
}

function getVerdictTagStyle(tag = '') {
  const lower = String(tag).toLowerCase();
  if (lower.includes('critical') || lower.includes('high risk') || lower.includes('pass')) {
    return 'bg-rose-50 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/40';
  }
  if (lower.includes('cautious') || lower.includes('manual') || lower.includes('neutral')) {
    return 'bg-amber-50 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/40';
  }
  return 'bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/40';
}

function renderRichText(text = '') {
  const tokenRegex = /(\*\*[^*]+\*\*|\*[^*\n]+\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g;
  const parts = String(text).split(tokenRegex);

  return parts.map((part, j) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={j} className="text-slate-900 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={j} className="italic text-slate-900 dark:text-slate-100 font-medium">
          {part.slice(1, -1)}
        </em>
      );
    }
    const linkMatch = part.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
    if (linkMatch) {
      return (
        <a
          key={j}
          href={linkMatch[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-cyan-600 dark:text-cyan-400 underline decoration-cyan-500/40 hover:decoration-cyan-400 font-medium mx-0.5"
        >
          {linkMatch[1]}
        </a>
      );
    }
    return <span key={j}>{part}</span>;
  });
}

function AgentFindingPanel({ agentState, label, colorClass }) {
  const finding = agentState?.finding;
  if (!finding?.finding) return null;

  const lines = normalizeNewlines(finding.finding)
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const sources = Array.isArray(finding?.sources) ? finding.sources : [];
  const uniqueLabels = getUniqueSourceLabels(sources);
  const tagStyle = getVerdictTagStyle(finding.verdictTag);

  return (
    <div className={`border-l-4 ${colorClass} bg-white dark:bg-[#060b19] border border-slate-200 dark:border-white/10 p-4 sm:p-5 rounded-r-2xl shadow-sm space-y-3`}>
      <div className="flex items-center justify-between flex-wrap gap-2">
        <span className="font-telemetry-sm text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wide flex items-center gap-1.5">
          {label}
        </span>
        <div className="flex items-center gap-1.5">
          {sources.length > 0 ? (
            <span className="font-telemetry-sm text-[10px] font-bold px-2 py-0.5 rounded bg-cyan-50 dark:bg-cyan-950/70 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-500/30">
              {sources.length} {sources.length === 1 ? 'Source' : 'Sources'}
            </span>
          ) : (
            <span className="font-telemetry-sm text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-white/10">
              Model Estimate
            </span>
          )}
          <span className={`font-telemetry-sm text-[10px] font-extrabold px-2 py-0.5 rounded border uppercase ${tagStyle}`}>
            {finding.verdictTag || 'Validated'}
          </span>
        </div>
      </div>

      <div className="space-y-2">
        {lines.map((line, i) => (
          <p key={i} className="text-[12.5px] text-slate-700 dark:text-slate-300 leading-relaxed font-sans">
            {renderRichText(line)}
          </p>
        ))}
      </div>

      {sources.length > 0 && (
        <div className="pt-2 border-t border-slate-100 dark:border-white/5 flex flex-wrap gap-1.5">
          {sources.map((src, idx) => (
            <a
              key={src.id || `${src.url}-${idx}`}
              href={src.url}
              target="_blank"
              rel="noopener noreferrer"
              title={src.title || src.label || src.url}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[10px] font-telemetry-sm bg-slate-50 dark:bg-white/5 hover:bg-cyan-50 dark:hover:bg-cyan-950/40 text-slate-600 dark:text-slate-300 hover:text-cyan-700 dark:hover:text-cyan-300 border border-slate-200 dark:border-white/10 transition-colors"
            >
              <span className="font-bold text-cyan-600 dark:text-cyan-400 shrink-0">[{idx + 1}]</span>
              <span>{uniqueLabels[idx]}</span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

export function DossiersView({
  selectedDeal,
  completedCases = [],
  onSelectDeal,
  currentAnalysis,
  onGoToDealFlow,
  onGoToCompare,
  onStartNew,
}) {
  const [activeTab, setActiveTab] = useState('memo');
  const { isDark } = useTheme();

  const availableDossiers = useMemo(() => {
    const list = Array.isArray(completedCases) ? completedCases : [];
    const hasDemo = list.some((d) => (d._id || d.id) === DEMO_DEAL.id);
    return hasDemo ? list : [...list, DEMO_DEAL];
  }, [completedCases]);

  const activeDeal =
    selectedDeal ||
    currentAnalysis ||
    (completedCases.length > 0 ? completedCases[0] : DEMO_DEAL);

  const handleSwitchDossier = (deal) => {
    setActiveTab('memo');
    onSelectDeal?.(deal);
  };

  const companyName = parseCompanyName(activeDeal);
  const dealScore = activeDeal?.verdict?.score ?? activeDeal?.score ?? 0;
  const dealSector = activeDeal?.sector || 'Technology & AI';
  const dealStage = activeDeal?.stage || 'Seed / Series A';
  const dealRaise = activeDeal?.targetRaise || activeDeal?.raise || 'Not specified';
  const verdict = activeDeal?.verdict;
  const debatePoints = activeDeal?.debatePoints || [];
  const agentStates = getNormalizedAgentStates(activeDeal);

  const radarData = buildRadarData(activeDeal, agentStates);
  const scoreNum = parseFloat(dealScore) || 0;
  const scorePercent = Math.min(100, Math.round(scoreNum * 10));

  const recommendation = verdict?.recommendation || 'Pending Review';
  const reasoning = verdict?.reasoning || 'Full analysis pending.';
  const shortReasoning = getShortVerdict(reasoning);

  const isHighConviction = scoreNum >= 7.5;
  const isConditional = scoreNum >= 6.0 && scoreNum < 7.5;
  const isHold = scoreNum >= 4.5 && scoreNum < 6.0;

  const badgeLabel = isHighConviction
    ? 'HIGH CONVICTION'
    : isConditional
      ? 'CONDITIONAL'
      : isHold
        ? 'HOLD / CAUTION'
        : 'PASS / HIGH RISK';

  const recTextColor = isHighConviction
    ? 'text-emerald-400'
    : isConditional
      ? 'text-amber-400'
      : 'text-rose-400';

  const handlePrint = () => {
    downloadDossierPdf({
      companyName,
      sector: dealSector,
      stage: dealStage,
      raise: dealRaise,
      score: scoreNum.toFixed(1),
      verdict,
      debatePoints,
      agentStates,
      idea: activeDeal?.idea || '',
    });
  };

  if (!activeDeal) {
    return (
      <div className="space-y-8 animate-in fade-in duration-200">
        <div className="border-b border-slate-200 dark:border-white/10 pb-4">
          <div className="font-telemetry-sm text-[11px] font-bold text-indigo-600 dark:text-cyan-400 uppercase tracking-wider mb-1 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-indigo-500 dark:bg-cyan-400 animate-pulse"></span> Saved Reports
          </div>
          <h2 className="font-headline-lg text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Investment Dossiers
          </h2>
        </div>
        <div className="flex flex-col items-center justify-center py-20 space-y-5 text-center">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-indigo-100 to-violet-100 dark:from-indigo-950/60 dark:to-violet-950/40 flex items-center justify-center shadow-inner">
            <BarChart3 className="w-8 h-8 text-indigo-500 dark:text-violet-400" />
          </div>
          <div className="space-y-1.5">
            <h3 className="font-headline-sm text-lg font-bold text-slate-900 dark:text-white">No dossier selected</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm font-sans">
              Select a deal from your Deal Flow pipeline or run an analysis in the War Room to view its full AI-generated investment dossier.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onGoToDealFlow}
              className="flex items-center gap-2 px-5 py-2.5 bg-white dark:bg-white/5 border border-slate-200 dark:border-white/15 text-slate-800 dark:text-white font-bold text-sm rounded-xl shadow-sm hover:bg-slate-50 transition-all cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Deal Flow
            </button>
            <button
              type="button"
              onClick={onStartNew}
              className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-cyan-600 text-white font-bold text-sm rounded-xl shadow-md hover:opacity-90 transition-all cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              Analyse a Pitch
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="print:hidden space-y-6 sm:space-y-8 animate-in fade-in duration-200">
        {availableDossiers.length > 1 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar text-xs font-telemetry-sm">
            <span className="text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider text-[10px] shrink-0">
              Switch Dossier:
            </span>
            {availableDossiers.map((deal) => {
              const dealKey = String(deal._id || deal.id || '');
              const activeKey = String(activeDeal?._id || activeDeal?.id || '');
              const isCurrent = (activeKey && activeKey === dealKey) || (!activeKey && activeDeal?.name === deal.name);
              const labelName = parseCompanyName(deal);
              const pillScore = Number(deal.verdict?.score ?? deal.score ?? 0).toFixed(1);
              return (
                <button
                  key={dealKey || deal.name}
                  type="button"
                  onClick={() => handleSwitchDossier(deal)}
                  className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${isCurrent
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-white dark:bg-white/5 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10'
                    }`}
                >
                  <span className="truncate max-w-[130px]">{labelName}</span>
                  <span className={`text-[10px] px-1.5 py-0.2 rounded font-mono ${isCurrent ? 'bg-indigo-700 text-indigo-100' : 'bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-400'}`}>
                    {pillScore}/10
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between border-b border-slate-200 dark:border-white/10 pb-4 gap-3">
          <div className="min-w-0 flex-1">
            <div className="font-telemetry-sm text-[11px] font-bold text-indigo-600 dark:text-cyan-400 uppercase tracking-wider mb-1 flex items-center gap-2">
              <button
                onClick={onGoToDealFlow}
                className="flex items-center gap-1 hover:text-indigo-800 dark:hover:text-cyan-200 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Deal Flow
              </button>
              <span className="text-slate-300 dark:text-white/20">/</span>
              <span className="w-2 h-2 rounded-full bg-indigo-500 dark:bg-cyan-400 animate-pulse"></span>
              Full Dossier
            </div>
            <h2 className="font-headline-lg text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight break-words">
              {companyName}
            </h2>
            <span className="text-xs font-telemetry-sm text-slate-500 dark:text-slate-400">
              {dealSector} · {dealStage} · {activeDeal?.isDemo ? 'Demo Benchmark Case' : 'Full AI Research Dossier'}
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {onGoToCompare && (
              <button
                type="button"
                onClick={onGoToCompare}
                className="px-3.5 py-2 bg-white dark:bg-white/5 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 border border-slate-300 dark:border-white/15 hover:border-indigo-300 rounded-xl text-xs font-bold font-telemetry-sm text-slate-800 dark:text-white flex items-center gap-1.5 shadow-xs transition-all cursor-pointer"
              >
                <Swords className="w-4 h-4 text-indigo-500 dark:text-cyan-400" />
                <span>Deal Battle</span>
              </button>
            )}
            <button
              type="button"
              onClick={onStartNew}
              className="px-4 py-2 bg-white dark:bg-white/5 hover:bg-slate-50 dark:hover:bg-white/10 border border-slate-300 dark:border-white/15 rounded-xl text-xs font-bold font-telemetry-sm text-slate-800 dark:text-white flex items-center gap-2 shadow-sm transition-all cursor-pointer"
            >
              <PlusCircle className="w-4 h-4 text-indigo-500" />
              New Analysis
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="px-4 py-2 bg-white dark:bg-white/5 hover:bg-slate-50 dark:hover:bg-white/10 border border-slate-300 dark:border-white/15 rounded-xl text-xs font-bold font-telemetry-sm text-slate-800 dark:text-white flex items-center gap-2 shadow-sm transition-all cursor-pointer"
            >
              <FileDown className="w-4 h-4 text-rose-500" />
              Export Report
            </button>
          </div>
        </div>

        {/* 2-Column Dossier Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
          {/* Left Column: Conviction Score + Radar */}
          <div className="lg:col-span-4 space-y-5 min-w-0">
            <div className="bg-white dark:bg-[#060b19] border border-slate-200 dark:border-white/10 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="font-telemetry-sm text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                  Conviction Score
                </span>
                <span className={`text-xs font-extrabold px-2.5 py-0.5 rounded-full border ${isHighConviction
                  ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/80 border-emerald-200 dark:border-emerald-500/40'
                  : isConditional
                    ? 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/80 border-amber-200 dark:border-amber-500/40'
                    : 'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/80 border-rose-200 dark:border-rose-500/40'
                  }`}>
                  {badgeLabel}
                </span>
              </div>

              <div className="flex items-baseline space-x-2">
                <span className={`font-headline-lg text-5xl font-black text-transparent bg-clip-text ${isHighConviction
                  ? 'bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 dark:from-emerald-400 dark:via-teal-400 dark:to-cyan-400'
                  : isConditional
                    ? 'bg-gradient-to-r from-amber-500 to-orange-500'
                    : 'bg-gradient-to-r from-rose-500 to-red-500'
                  }`}>
                  {scoreNum.toFixed(1)}
                </span>
                <span className="font-telemetry-sm text-slate-400 font-bold text-lg">/ 10.0</span>
              </div>

              <div className="w-full bg-slate-200/80 dark:bg-black/50 h-2.5 rounded-full overflow-hidden p-0.5">
                <div
                  className={`h-full rounded-full transition-all duration-700 ${isHighConviction
                    ? 'bg-gradient-to-r from-cyan-500 via-emerald-500 to-teal-500 shadow-[0_0_8px_#10b981]'
                    : isConditional
                      ? 'bg-gradient-to-r from-amber-400 to-orange-500'
                      : 'bg-gradient-to-r from-rose-400 to-red-500'
                    }`}
                  style={{ width: `${scorePercent}%` }}
                />
              </div>

              {/* Clean Radar Chart (plotted from calibrated subScores) */}
              <div className="w-full h-56 pt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart cx="50%" cy="50%" outerRadius="68%" data={radarData}>
                    <PolarGrid stroke={isDark ? '#334155' : '#e2e8f0'} />
                    <PolarAngleAxis
                      dataKey="subject"
                      tick={{ fill: isDark ? '#cbd5e1' : '#475569', fontSize: 10, fontFamily: 'JetBrains Mono' }}
                    />
                    <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                    <Radar
                      name="Conviction"
                      dataKey="A"
                      stroke={isDark ? '#38bdf8' : '#2563eb'}
                      fill={isDark ? '#06b6d4' : '#00f0ff'}
                      fillOpacity={isDark ? 0.4 : 0.3}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-white/10 grid grid-cols-2 gap-2 text-[11px] font-telemetry-sm text-slate-600 dark:text-slate-300">
                <div>
                  <span className="text-slate-400 dark:text-slate-500 block">Agents Validated:</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                    {Object.values(agentStates).filter((a) => a?.status === 'done' || a?.finding?.finding).length}/4 Complete
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 dark:text-slate-500 block">Verdict:</span>
                  <span className="font-bold text-cyan-600 dark:text-cyan-400 leading-tight block">
                    {recommendation}
                  </span>
                </div>
              </div>
            </div>

            {/* Trimmed 2-sentence Final Recommendation Card */}
            <div className="bg-slate-900 dark:bg-black/60 text-slate-100 rounded-2xl p-5 sm:p-6 border border-slate-800 dark:border-white/10 space-y-4 shadow-md backdrop-blur-md">
              <div className="flex items-center gap-2 text-cyan-400">
                <Scale className="w-4 h-4" />
                <h4 className="font-headline-sm text-sm font-bold uppercase tracking-wide">Final Recommendation</h4>
              </div>

              <div className="space-y-1.5">
                <span className={`${recTextColor} font-bold text-xs font-telemetry-sm uppercase tracking-wide`}>{recommendation}</span>
                <p className="text-slate-300 text-xs leading-relaxed font-sans">{shortReasoning}</p>
              </div>

              {debatePoints.length > 0 && (
                <div className="pt-3 border-t border-white/10 space-y-2">
                  <span className="text-[10px] font-telemetry-sm font-bold text-slate-400 uppercase tracking-wide">Agent Consensus Points</span>
                  {debatePoints.slice(0, 2).map((pt, i) => (
                    <div key={i} className="flex items-start gap-2 text-xs">
                      {pt.agreement
                        ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 mt-0.5 shrink-0" />
                        : <AlertTriangle className="w-3.5 h-3.5 text-amber-400 mt-0.5 shrink-0" />
                      }
                      <span className="text-slate-300 leading-relaxed">{pt.topic}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Tabbed Memo & Agent Findings */}
          <div className="lg:col-span-8 space-y-5 min-w-0">
            <div className="flex items-center gap-2 border-b border-slate-200 dark:border-white/10 pb-2 overflow-x-auto">
              {[
                { key: 'memo', label: 'Investment Memo' },
                { key: 'agents', label: 'Agent Findings' },
                { key: 'debate', label: 'Debate & Risks' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold font-telemetry-sm transition-all cursor-pointer whitespace-nowrap ${activeTab === tab.key
                    ? 'bg-indigo-50 dark:bg-white/10 text-indigo-700 dark:text-cyan-300 border border-indigo-200 dark:border-cyan-400/30 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {activeTab === 'memo' && (
              <div className="bg-white dark:bg-[#060b19] border border-slate-200 dark:border-white/10 rounded-2xl p-5 sm:p-8 space-y-6 shadow-sm text-sm text-slate-700 dark:text-slate-300 leading-relaxed font-sans">
                {activeDeal?.idea && (
                  <section className="p-4 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-1.5">
                    <h4 className="font-telemetry-sm text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-indigo-500 dark:text-cyan-400" />
                      Original Pitch Submitted
                    </h4>
                    <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                      {activeDeal.idea}
                    </p>
                  </section>
                )}

                <section className="space-y-2">
                  <h4 className="font-headline-sm text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <span className="w-2 h-2 rounded bg-cyan-500"></span>
                    1. Executive Investment Thesis
                  </h4>
                  <p>
                    <strong className="text-slate-900 dark:text-white">{companyName}</strong> operates in the <strong className="text-slate-900 dark:text-white">{dealSector}</strong> sector and was analysed by 4 specialist AI agents covering market opportunity, competitive landscape, financial model, and risk profile. The analysis yielded a conviction score of <strong className="text-slate-900 dark:text-white">{scoreNum.toFixed(1)}/10</strong>.
                  </p>
                  <p>{reasoning}</p>
                </section>

                {agentStates.market?.finding?.finding && (
                  <section className="space-y-2">
                    <h4 className="font-headline-sm text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <span className="w-2 h-2 rounded bg-cyan-500"></span>
                      2. Market Opportunity
                    </h4>
                    <div className="space-y-1.5">
                      {normalizeNewlines(agentStates.market.finding.finding).split('\n').filter(Boolean).map((line, i) => (
                        <p key={i}>{renderRichText(line)}</p>
                      ))}
                    </div>
                  </section>
                )}

                {agentStates.competitor?.finding?.finding && (
                  <section className="space-y-2">
                    <h4 className="font-headline-sm text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <span className="w-2 h-2 rounded bg-violet-500"></span>
                      3. Competitive Position & Moat
                    </h4>
                    <div className="space-y-1.5">
                      {normalizeNewlines(agentStates.competitor.finding.finding).split('\n').filter(Boolean).map((line, i) => (
                        <p key={i}>{renderRichText(line)}</p>
                      ))}
                    </div>
                  </section>
                )}

                {agentStates.financial?.finding?.finding && (
                  <section className="space-y-2">
                    <h4 className="font-headline-sm text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <span className="w-2 h-2 rounded bg-amber-500"></span>
                      4. Financial Model & Runway
                    </h4>
                    <div className="space-y-1.5">
                      {normalizeNewlines(agentStates.financial.finding.finding).split('\n').filter(Boolean).map((line, i) => (
                        <p key={i}>{renderRichText(line)}</p>
                      ))}
                    </div>
                  </section>
                )}
              </div>
            )}

            {activeTab === 'agents' && (
              <div className="space-y-4">
                <AgentFindingPanel
                  agentState={agentStates.market}
                  label="Market Analyst — Market Opportunity"
                  colorClass="border-l-cyan-500"
                />
                <AgentFindingPanel
                  agentState={agentStates.competitor}
                  label="Competitor Scout — Competitive Landscape"
                  colorClass="border-l-violet-500"
                />
                <AgentFindingPanel
                  agentState={agentStates.financial}
                  label="Financial Modeler — Unit Economics & Runway"
                  colorClass="border-l-amber-500"
                />
                <AgentFindingPanel
                  agentState={agentStates.risk}
                  label="Risk Assessor — Risk Profile & Red Flags"
                  colorClass="border-l-emerald-500"
                />
                {!Object.values(agentStates).some((a) => a?.finding) && (
                  <div className="text-center py-10 text-slate-500 dark:text-slate-400 text-sm">
                    Agent findings will appear here after analysis runs in the War Room.
                  </div>
                )}
              </div>
            )}

            {activeTab === 'debate' && (
              <div className="space-y-4">
                {debatePoints.length === 0 && (
                  <div className="text-center py-10 text-slate-500 dark:text-slate-400 text-sm">
                    Debate points will appear here after synthesis completes.
                  </div>
                )}

                {debatePoints.map((pt, i) => (
                  <div
                    key={i}
                    className={`border-l-4 ${pt.agreement ? 'border-l-emerald-500' : 'border-l-rose-500'} bg-white dark:bg-[#060b19] border border-slate-200 dark:border-white/10 p-5 rounded-r-2xl shadow-sm space-y-3`}
                  >
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <span className={`font-telemetry-sm text-xs font-bold uppercase flex items-center gap-1.5 ${pt.agreement ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                        {pt.agreement
                          ? <CheckCircle2 className="w-4 h-4" />
                          : <AlertTriangle className="w-4 h-4" />
                        }
                        {pt.agreement ? 'Consensus' : 'Tension'}: {pt.topic}
                      </span>
                      <span className="text-[10px] font-telemetry-sm font-bold bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded border border-slate-200 dark:border-white/10 uppercase">
                        {(pt.agentsInvolved || []).join(', ')} agents
                      </span>
                    </div>
                    <p className="text-[13px] text-slate-700 dark:text-slate-300 leading-relaxed font-sans">{pt.note}</p>
                  </div>
                ))}

                {agentStates.risk?.finding?.finding && (
                  <details className="mt-4 group rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#060b19] overflow-hidden">
                    <summary className="px-5 py-3.5 cursor-pointer font-telemetry-sm text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider hover:bg-slate-50 dark:hover:bg-white/5 select-none">
                      View Full Risk Assessor Breakdown
                    </summary>
                    <div className="p-4 pt-0">
                      <AgentFindingPanel
                        agentState={agentStates.risk}
                        label="Risk Assessor Detailed Findings"
                        colorClass="border-l-emerald-500"
                      />
                    </div>
                  </details>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <PrintableReport
        companyName={companyName}
        sector={dealSector}
        stage={dealStage}
        raise={dealRaise}
        score={scoreNum.toFixed(1)}
        verdict={verdict}
        debatePoints={debatePoints}
        agentStates={agentStates}
        idea={activeDeal?.idea || ''}
      />
    </>
  );
}