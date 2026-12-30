import { useState, useEffect } from 'react';
import {
  Search,
  ArrowRight,
  CheckCircle2,
  Sparkles,
  PlusCircle,
  TrendingUp,
  Swords,
  Trash2,
  Loader2,
} from 'lucide-react';
import { API_BASE_URL } from '../config.js';

// Score to color mapping
function getScoreColor(score) {
  const s = parseFloat(score);
  if (s >= 8) return 'text-emerald-600 dark:text-emerald-400';
  if (s >= 6) return 'text-amber-600 dark:text-amber-400';
  return 'text-rose-600 dark:text-rose-400';
}

function getScoreBg(score) {
  const s = parseFloat(score);
  if (s >= 8) return 'bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/40';
  if (s >= 6) return 'bg-amber-50 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/40';
  return 'bg-rose-50 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/40';
}

function getRecommendationLabel(verdict) {
  if (!verdict) return 'Analysed';
  const r = verdict.recommendation || '';
  if (r.toLowerCase().includes('invest')) return 'Term Sheet Active';
  if (r.toLowerCase().includes('pivot')) return 'Pivot Recommended';
  if (r.toLowerCase().includes('pass')) return 'Passed';
  if (r.toLowerCase().includes('proceed')) return 'Proceeding to Alpha';
  return 'Diligence Complete';
}

// Parse sector from idea text
function parseSector(idea = '') {
  if (!idea) return 'Technology & AI';
  if (/climate|solar|battery|energy|carbon|green|sustainability/i.test(idea)) return 'Climate Tech & Energy';
  if (/health|ehr|hipaa|medical/i.test(idea)) return 'Healthcare & AI Medicine';
  if (/supply chain|logistics|freight/i.test(idea)) return 'Supply Chain & Logistics';
  if (/crypto|web3|defi|nft/i.test(idea)) return 'Web3 & Blockchain';
  if (/fintech|payment|banking|finance|gst|invoice/i.test(idea)) return 'Fintech & Payments';
  if (/edtech|learning|education/i.test(idea)) return 'EdTech & Learning';
  if (/saas|software|b2b/i.test(idea)) return 'B2B SaaS';
  if (/consumer|d2c|marketplace/i.test(idea)) return 'Consumer & Marketplace';
  return 'Technology & AI';
}

// Parse company name from idea
function parseCompanyName(idea = '') {
  if (!idea) return 'Startup Case';
  const explicitMatch = idea.match(/(?:Company|Startup|Name):\s*([^\n\r,]+)/i);
  if (explicitMatch?.[1]) return explicitMatch[1].trim();
  const calledMatch = idea.match(/\b(?:called|named)\s+([A-Z][A-Za-z0-9.\s&-]{1,30}?)(?=[:.,\n]|$)/i);
  if (calledMatch?.[1]) return calledMatch[1].trim();
  const firstLine = idea.split('\n')[0].trim();
  if (firstLine.length > 3 && firstLine.length < 60 && !firstLine.includes('.')) return firstLine;
  return idea.slice(0, 40).trim();
}

// Parse raise from idea (no hardcoded $2.5M fallback)
function parseRaise(idea = '') {
  const raisingMatch = idea.match(/rais(?:ing|e)\s+(?:[$₹]|USD|INR)?\s*([0-9.,]+\s*(?:M|K|B|Cr|L|million|crore)?)/i);
  if (raisingMatch?.[0]) {
    return raisingMatch[0].replace(/rais(?:ing|e)\s+/i, '').trim();
  }
  const currencyMatch = idea.match(/(?:[$₹]\s*[0-9.,]+\s*(?:M|K|B|Cr|L)?)/i);
  return currencyMatch ? currencyMatch[0].trim() : 'Not specified';
}

function getAgentDoneCount(deal) {
  if (deal.agentStates) {
    return Object.values(deal.agentStates).filter((a) => a?.status === 'done').length;
  }
  if (deal.findings) {
    return ['market', 'competitor', 'financial', 'risk'].filter(
      (k) => Boolean(deal.findings[k]?.finding)
    ).length;
  }
  return 0;
}

function isAgentDone(deal, key) {
  if (deal.agentStates?.[key]?.status === 'done') return true;
  if (deal.findings?.[key]?.finding) return true;
  return false;
}

// Animated dot counter: 1 -> 2 -> 3 -> 2 -> 1
function AnimatedDots() {
  const frames = ['.', '..', '...', '..'];
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setIdx((prev) => (prev + 1) % frames.length);
    }, 450);
    return () => clearInterval(timer);
  }, []);

  return <span className="inline-block w-4 text-left">{frames[idx]}</span>;
}

export function DealFlowView({
  onSelectDeal,
  completedCases = [],
  onStartNew,
  onGoToCompare,
  onDeleteDeal,
  pendingCase = null,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterScore, setFilterScore] = useState('All');
  const [deletedIds, setDeletedIds] = useState(() => new Set());
  const [deletingId, setDeletingId] = useState(null);

  const SCORE_FILTERS = ['All', '8+: High Conviction', '6-8: Med Conviction', 'Under 6: Low Conviction'];

  const handleDelete = async (e, deal) => {
    e.stopPropagation();
    const id = deal._id || deal.id;
    if (!id) return;

    const confirmed = window.confirm(`Delete "${deal.name}"? This cannot be undone.`);
    if (!confirmed) return;

    setDeletingId(id);
    try {
      if (onDeleteDeal) {
        await onDeleteDeal(id);
      } else {
        const token = localStorage.getItem('verdictgrid_auth_token') || localStorage.getItem('token');
        const res = await fetch(`${API_BASE_URL}/api/cases/${id}`, {
          method: 'DELETE',
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (!res.ok && res.status !== 404) {
          throw new Error(`Failed to delete case (${res.status})`);
        }
      }
      setDeletedIds((prev) => new Set(prev).add(id));
    } catch (err) {
      console.error('Delete failed:', err);
      alert(`Could not delete "${deal.name}": ${err.message}`);
    } finally {
      setDeletingId(null);
    }
  };

  // Enrich completedCases with parsed fields & hide locally deleted ones
  const enriched = completedCases
    .filter((c) => !deletedIds.has(c._id || c.id))
    .map((c) => {
      const id = c._id || c.id;
      const score = c.score ?? c.verdict?.score ?? 0;
      return {
        ...c,
        id,
        score,
        name: c.startupName || c.name || parseCompanyName(c.idea),
        sector: c.sector || parseSector(c.idea),
        stage: c.stage || 'Seed / Series A',
        raise: c.targetRaise || c.raise || parseRaise(c.idea),
        status: c.status && c.status !== 'done' ? c.status : getRecommendationLabel(c.verdict),
        badgeColor: c.badgeColor || getScoreBg(score),
      };
    });

  const filtered = enriched.filter((deal) => {
    const matchesSearch =
      deal.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      deal.summary?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      deal.verdict?.cardSummary?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      deal.idea?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      deal.sector?.toLowerCase().includes(searchQuery.toLowerCase());

    const score = parseFloat(deal.score);
    const matchesScore =
      filterScore === 'All' ||
      (filterScore === '8+: High Conviction' && score >= 8) ||
      (filterScore === '6-8: Med Conviction' && score >= 6 && score < 8) ||
      (filterScore === 'Under 6: Low Conviction' && score < 6);

    return matchesSearch && matchesScore;
  });

  const showPendingCard =
    pendingCase &&
    !enriched.some((c) => c.id === pendingCase.id) &&
    filterScore === 'All';

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between border-b border-slate-200 dark:border-white/10 pb-4 gap-3">
        <div>
          <div className="font-telemetry-sm text-[11px] font-bold text-cyan-600 dark:text-cyan-400 uppercase tracking-wider mb-1 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-cyan-500 animate-pulse"></span> Your Deals
          </div>
          <h2 className="font-headline-lg text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Deal Flow Pipeline
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-telemetry-sm mt-1">
            Every pitch you analyse in the War Room is automatically tracked here.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-telemetry-sm text-xs text-slate-500 dark:text-slate-400">
            <span className="font-bold text-slate-900 dark:text-white">{enriched.length} active cases</span>
            {enriched.length > 0 && (
              <> · avg score <span className="font-bold text-emerald-600 dark:text-emerald-400">
                {(enriched.reduce((s, c) => s + parseFloat(c.score || 0), 0) / enriched.length).toFixed(1)}
              </span></>
            )}
          </span>
          {onGoToCompare && (
            <button
              type="button"
              onClick={onGoToCompare}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-white dark:bg-white/5 hover:bg-slate-50 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-white/15 text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer"
            >
              <Swords className="w-3.5 h-3.5 text-indigo-500 dark:text-cyan-400" />
              <span>Deal Battle</span>
            </button>
          )}
          <button
            type="button"
            onClick={onStartNew}
            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-indigo-600 to-cyan-600 hover:from-indigo-500 hover:to-cyan-500 text-white text-xs font-bold rounded-xl shadow-md transition-all cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            New Analysis
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white dark:bg-[#060b19] p-4 rounded-2xl border border-slate-200 dark:border-white/10 shadow-sm">
        <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-2 sm:pb-0">
          {SCORE_FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilterScore(f)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold font-telemetry-sm transition-all cursor-pointer whitespace-nowrap ${
                filterScore === f
                  ? 'bg-slate-900 dark:bg-white/15 text-white shadow-sm border border-slate-700 dark:border-cyan-400/40'
                  : 'bg-slate-50 dark:bg-white/5 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-white/10'
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-2.5 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search deals, sector, keywords..."
            className="w-full bg-slate-50 dark:bg-black/50 border border-slate-200 dark:border-white/15 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:focus:ring-cyan-400 focus:bg-white dark:focus:bg-black/80 transition-all"
          />
        </div>
      </div>

      {/* Empty State */}
      {enriched.length === 0 && !showPendingCard && (
        <div className="flex flex-col items-center justify-center py-20 space-y-5 text-center">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-indigo-100 to-cyan-100 dark:from-indigo-950/60 dark:to-cyan-950/40 flex items-center justify-center shadow-inner">
            <TrendingUp className="w-8 h-8 text-indigo-500 dark:text-cyan-400" />
          </div>
          <div className="space-y-1.5">
            <h3 className="font-headline-sm text-lg font-bold text-slate-900 dark:text-white">No deals yet</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm font-sans">
              Run your first analysis in the War Room — every completed pitch is automatically added to your pipeline here.
            </p>
          </div>
          <button
            type="button"
            onClick={onStartNew}
            className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-indigo-600 to-cyan-600 text-white font-bold text-sm rounded-xl shadow-md hover:opacity-90 transition-all cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            Analyse Your First Pitch
          </button>
        </div>
      )}

      {/* No results for filter */}
      {enriched.length > 0 && filtered.length === 0 && !showPendingCard && (
        <div className="text-center py-12 text-slate-500 dark:text-slate-400 text-sm">
          No deals match your filter.{' '}
          <button
            onClick={() => { setSearchQuery(''); setFilterScore('All'); }}
            className="text-indigo-600 dark:text-cyan-400 font-semibold cursor-pointer"
          >
            Clear filters
          </button>
        </div>
      )}

      {/* Deal Pipeline Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        {/* Pending / Synthesizing Card */}
        {showPendingCard && (
          <div className="h-full bg-white dark:bg-[#060b19] border-2 border-dashed border-indigo-400/60 dark:border-cyan-500/50 rounded-2xl p-6 shadow-sm flex flex-col justify-between space-y-4 animate-pulse">
            <div className="flex-1 flex flex-col space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-headline-sm text-base font-bold text-slate-900 dark:text-white truncate">
                      {pendingCase.name}
                    </h3>
                    <span className="text-[10px] font-telemetry-sm font-extrabold px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-cyan-950/60 text-indigo-700 dark:text-cyan-300 border border-indigo-200 dark:border-cyan-500/30 shrink-0">
                      Synthesizing
                    </span>
                  </div>
                  <span className="text-xs font-telemetry-sm text-indigo-600 dark:text-cyan-400 font-semibold">
                    {pendingCase.sector}
                  </span>
                </div>
                <Loader2 className="w-6 h-6 animate-spin text-indigo-500 dark:text-cyan-400 shrink-0" />
              </div>

              <div className="flex-1 min-h-[4.875rem]">
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-4">
                  {pendingCase.idea}
                </p>
              </div>

              <div className="flex items-center gap-2 pt-1">
                {['market', 'competitor', 'financial', 'risk'].map((key) => {
                  const done = pendingCase.agentStates?.[key]?.status === 'done';
                  return (
                    <div
                      key={key}
                      className={`flex-1 h-1.5 rounded-full ${done ? 'bg-emerald-500' : 'bg-indigo-300/60 dark:bg-cyan-500/40'}`}
                    />
                  );
                })}
                <span className="text-[10px] font-telemetry-sm text-slate-400 ml-1 whitespace-nowrap">
                  {pendingCase.agentsDone}/4
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-white/5 flex items-center justify-between font-telemetry-sm text-xs">
              <span className="text-indigo-600 dark:text-cyan-400 font-bold flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" />
                Generating verdict<AnimatedDots />
              </span>
            </div>
          </div>
        )}

        {/* Completed Deal Cards */}
        {filtered.map((deal) => {
          const scoreColor = getScoreColor(deal.score);
          const agentsDone = getAgentDoneCount(deal);

          return (
            <div
              key={deal.id}
              onClick={() => onSelectDeal(deal)}
              className="h-full bg-white dark:bg-[#060b19] border border-slate-200 dark:border-white/10 hover:border-indigo-300 dark:hover:border-cyan-500/40 rounded-2xl p-6 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-4 relative overflow-hidden group cursor-pointer"
            >
              {/* Card Header & Body */}
              <div className="flex-1 flex flex-col space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-headline-sm text-base font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-cyan-400 transition-colors truncate">
                        {deal.name}
                      </h3>
                      <span className="text-[10px] font-telemetry-sm font-extrabold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-white/10 shrink-0">
                        {deal.stage}
                      </span>
                    </div>
                    <span className="text-xs font-telemetry-sm text-indigo-600 dark:text-cyan-400 font-semibold">{deal.sector}</span>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="flex items-baseline justify-end gap-0.5">
                      <span className={`font-headline-lg text-2xl font-black ${scoreColor}`}>{deal.score}</span>
                      <span className="font-telemetry-sm text-[10px] text-slate-400">/ 10</span>
                    </div>
                    <span className={`text-[9px] font-telemetry-sm font-bold uppercase px-2 py-0.5 rounded-md border ${deal.badgeColor}`}>
                      {deal.status}
                    </span>
                  </div>
                </div>

                {/* 4-line floor with hard 4-line ceiling so cards stay aligned */}
                <div className="flex-1 min-h-[4.875rem]">
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-4">
                    {deal.verdict?.cardSummary || deal.idea || deal.summary}
                  </p>
                </div>

                {/* Agent Quick Stats */}
                <div className="flex items-center gap-2 pt-1">
                  {['market', 'competitor', 'financial', 'risk'].map((key) => {
                    const done = isAgentDone(deal, key);
                    return (
                      <div
                        key={key}
                        className={`flex-1 h-1.5 rounded-full ${done ? 'bg-emerald-500' : 'bg-slate-200 dark:bg-white/10'}`}
                        title={`${key} agent: ${done ? 'complete' : 'pending'}`}
                      />
                    );
                  })}
                  <span className="text-[10px] font-telemetry-sm text-slate-400 ml-1 whitespace-nowrap">{agentsDone}/4</span>
                </div>

                {/* Metadata */}
                <div className="grid grid-cols-2 gap-2 pt-1 text-[11px] font-telemetry-sm border-t border-slate-100 dark:border-white/5">
                  <div>
                    <span className="text-slate-400 dark:text-slate-500 block text-[10px]">Target Raise:</span>
                    <span className="font-bold text-slate-800 dark:text-slate-200">{deal.raise}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 dark:text-slate-500 block text-[10px]">Recommendation:</span>
                    <span className="font-semibold text-indigo-600 dark:text-cyan-400 truncate block">
                      {deal.verdict?.recommendation || 'Analysed'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Bottom Actions */}
              <div className="pt-3 border-t border-slate-100 dark:border-white/5 flex items-center justify-between font-telemetry-sm text-xs gap-2">
                <span className="text-cyan-700 dark:text-cyan-400 text-[11px] font-semibold flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" />
                  {agentsDone}/4 Agents Validated
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={(e) => handleDelete(e, deal)}
                    disabled={deletingId === deal.id}
                    className="p-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/70 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30 transition-colors cursor-pointer disabled:opacity-50"
                    title="Delete deal"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectDeal(deal);
                    }}
                    className="bg-gradient-to-r from-cyan-500 to-indigo-600 hover:opacity-90 text-white px-3.5 py-1.5 rounded-xl text-[11px] font-bold tracking-wide uppercase flex items-center gap-1.5 shadow-sm cursor-pointer transition-all"
                  >
                    <span>Full Dossier</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}