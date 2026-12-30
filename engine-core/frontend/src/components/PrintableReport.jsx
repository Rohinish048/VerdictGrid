import React from 'react';

// Formats **bold** markdown cleanly and strips any leaked internal citation IDs/brackets
function BoldText({ text = '' }) {
  if (!text) return null;
  const cleaned = text
    // Strip ASCII [tavily_...], lenticular 【tavily_...】, full-width ［...］, 〔...〕, 〖...〗 citation leaks
    .replace(
      /\s*(?:\[\[?|【|［|〔|〖)\s*(?:tavily|chunk|src|source|doc|cite|ref|rag)[_\s:-]*[\w.-]*\s*(?:\]\]?|】|］|〕|〗)/gi,
      ''
    )
    // Strip any stray empty brackets left behind
    .replace(/\s*(?:【\s*】|\[\s*\]|［\s*］|〔\s*〕|〖\s*〗)/g, '')
    // Clean up extra spaces before punctuation
    .replace(/\s+([.,;:!?])/g, '$1')
    .replace(/\s{2,}/g, ' ');

  const parts = cleaned.split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((part, i) =>
        part.startsWith('**') && part.endsWith('**') ? (
          <strong key={i} className="font-bold text-slate-900">
            {part.slice(2, -2)}
          </strong>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </>
  );
}

// Extract clean domain label to match the War Room cards & live dossier 1:1
function formatSourceLabel(src) {
  const url = src?.url || '';
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return (src?.label && src.label.trim()) || url || 'Source';
  }
}

// Compact verdict tag styling for print
function getVerdictBadgeClass(tag = '') {
  const t = tag.toLowerCase();
  if (t.includes('critical') || t.includes('high risk') || t.includes('bear') || t.includes('red') || t.includes('pass')) {
    return 'bg-rose-50 text-rose-800 border-rose-200';
  }
  if (t.includes('optimistic') || t.includes('strong') || t.includes('bull') || t.includes('low risk')) {
    return 'bg-emerald-50 text-emerald-800 border-emerald-200';
  }
  return 'bg-slate-100 text-slate-700 border-slate-300';
}

function AgentFindingCard({ title, agentName, findingObj }) {
  if (!findingObj?.finding) return null;

  const sources = Array.isArray(findingObj.sources) ? findingObj.sources.filter((s) => s?.url) : [];
  const verdictTag = findingObj.verdictTag && findingObj.verdictTag !== 'Pending' ? findingObj.verdictTag : null;

  return (
    <div className="border border-slate-300 rounded-lg p-3.5 bg-white">
      <div className="print-card-header flex flex-wrap justify-between items-center gap-2 mb-1.5 border-b border-slate-100 pb-1.5">
        <div>
          <h5 className="text-[11px] font-bold text-slate-900 uppercase font-mono">
            {title}
          </h5>
          <span className="text-[9px] font-mono text-slate-500 uppercase">
            Agent: {agentName}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {sources.length > 0 && (
            <span className="text-[9px] font-mono uppercase font-semibold px-1.5 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200">
              {sources.length} {sources.length === 1 ? 'Source' : 'Sources'}
            </span>
          )}
          {verdictTag && (
            <span
              className={`text-[9px] font-mono uppercase font-bold px-1.5 py-0.5 rounded border ${getVerdictBadgeClass(verdictTag)}`}
            >
              {verdictTag}
            </span>
          )}
        </div>
      </div>

      <div className="text-[10.5px] text-slate-700 leading-relaxed space-y-1">
        {(() => {
          const lines = findingObj.finding.split('\n').filter(Boolean);
          if (lines.length === 0) return null;
          const leading = lines.slice(0, -1);
          const lastLine = lines[lines.length - 1];

          return (
            <>
              {leading.map((line, i) => (
                <p key={i} className="break-inside-avoid">
                  <BoldText text={line} />
                </p>
              ))}

              {/* Glue the final paragraph to the Sources strip so Sources never orphans alone */}
              <div className="break-inside-avoid">
                <p>
                  <BoldText text={lastLine} />
                </p>
                {sources.length > 0 && (
                  <div className="mt-2.5 pt-2 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
                    <span className="text-[9px] font-mono uppercase font-bold text-slate-400 mr-0.5">
                      Sources:
                    </span>
                    {sources.map((src, i) => (
                      <a
                        key={i}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[9px] font-mono text-slate-700 bg-slate-50 border border-slate-200 rounded px-1.5 py-0.5 no-underline"
                      >
                        [{i + 1}] {formatSourceLabel(src)}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </>
          );
        })()}
      </div>
    </div>
  );
}

export function PrintableReport({
  companyName = 'Investment Opportunity',
  sector = 'Technology & AI',
  stage = 'Seed / Series A',
  raise = 'Not specified',
  score = '0.0',
  verdict = {},
  debatePoints = [],
  agentStates = {},
  idea = '',
}) {
  const parsedScore = parseFloat(score);
  const scoreNum = Number.isFinite(parsedScore) ? parsedScore : 0;
  const recommendation = verdict?.recommendation || 'Pending Review';
  const reasoning = verdict?.reasoning || 'Autonomous multi-agent diligence completed.';
  const subScores = verdict?.subScores || null;

  const isHighConviction = scoreNum >= 7.5;
  const isConditional = scoreNum >= 6.0 && scoreNum < 7.5;
  const isHold = scoreNum >= 4.5 && scoreNum < 6.0;

  const convictionLabel = isHighConviction
    ? 'HIGH CONVICTION — PROCEED TO TERM SHEET'
    : isConditional
      ? 'CONDITIONAL — VERIFY DILIGENCE GATES'
      : isHold
        ? 'HOLD — MORE DILIGENCE REQUIRED'
        : 'LOW CONVICTION — PASS';

  const currentDate = new Date().toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const agreementPoints = debatePoints.filter((p) => p.agreement);
  const tensionPoints = debatePoints.filter((p) => !p.agreement);

  const subScoreItems = subScores
    ? [
      { label: 'Market Sizing', value: subScores.market },
      { label: 'Moat Strength', value: subScores.moat },
      { label: 'Unit Economics', value: subScores.unitEconomics },
      { label: 'Risk Profile', value: subScores.riskSafety },
    ].filter((item) => typeof item.value === 'number')
    : [];

  return (
    <div className="hidden print:block print-report font-sans text-slate-900 bg-white w-full max-w-none mx-auto leading-normal">
      <table className="print-layout-table w-full">
        <thead>
          <tr>
            <td><div className="print-page-spacer-top" /></td>
          </tr>
        </thead>

        <tbody>
          <tr>
            <td>
              {/* ── PAGE 1: MASTHEAD + DEAL OVERVIEW + PITCH + CATALYSTS/RISKS ── */}
              <div className="print-section">
                {/* Masthead */}
                <div className="border-b-2 border-slate-900 pb-2.5 mb-5">
                  <div className="flex justify-between items-center text-[10px] font-mono uppercase tracking-widest text-slate-500 mb-1">
                    <span>VerdictGrid Autonomous Intelligence Engine</span>
                    <span>Confidential &amp; Proprietary</span>
                  </div>
                  <div className="flex justify-between items-baseline">
                    <h1 className="text-xl font-black tracking-tight text-slate-950 uppercase font-mono">
                      Investment Committee Memorandum
                    </h1>
                    <span className="text-[11px] font-mono text-slate-600 font-semibold">{currentDate}</span>
                  </div>
                </div>

                {/* Deal Overview & Conviction Score */}
                <div className="mb-5 border border-slate-300 rounded-lg p-4 bg-slate-50/60 break-inside-avoid">
                  <div className="flex justify-between items-start gap-4">
                    <div className="space-y-1 flex-1">
                      <div className="text-[10px] font-mono uppercase text-slate-500 font-semibold tracking-wider">
                        Target Company
                      </div>
                      <h2 className="text-2xl font-bold text-slate-900 leading-tight">
                        {companyName}
                      </h2>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 pt-1 font-medium">
                        <span><strong>Sector:</strong> {sector}</span>
                        <span><strong>Round Stage:</strong> {stage}</span>
                        <span><strong>Target Raise:</strong> {raise}</span>
                      </div>
                    </div>

                    <div className="border-2 border-slate-900 rounded-lg px-3 py-2.5 text-center min-w-[132px] bg-white shrink-0">
                      <div className="text-[9px] font-mono uppercase font-bold text-slate-500 tracking-wider">
                        Conviction Score
                      </div>
                      <div className="text-2xl font-black text-slate-900 my-0.5">
                        {scoreNum.toFixed(1)} <span className="text-xs font-normal text-slate-500">/ 10</span>
                      </div>
                      <div className="text-[9px] font-mono uppercase font-extrabold px-1.5 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-300">
                        {isHighConviction ? 'INVEST' : isConditional ? 'CONDITIONAL' : isHold ? 'HOLD' : 'PASS'}
                      </div>
                    </div>
                  </div>

                  {subScoreItems.length > 0 && (
                    <div className="mt-3 pt-2.5 border-t border-slate-200 grid grid-cols-4 gap-2">
                      {subScoreItems.map((item) => (
                        <div key={item.label} className="bg-white border border-slate-200 rounded px-2.5 py-1.5 text-center">
                          <div className="text-[8.5px] font-mono uppercase text-slate-500">{item.label}</div>
                          <div className="text-[12px] font-mono font-bold text-slate-900">{item.value.toFixed(1)} / 10</div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="mt-3 pt-3 border-t border-slate-200">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mb-1">
                      <span className="text-[10px] font-mono uppercase font-bold text-slate-600">Committee Recommendation:</span>
                      <span className="text-[11px] font-bold text-slate-900 uppercase tracking-wide">
                        {recommendation} ({convictionLabel})
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-700 leading-relaxed italic">
                      "<BoldText text={reasoning} />"
                    </p>
                  </div>
                </div>

                {/* Executive Thesis & Problem Statement */}
                {idea && (
                  <div className="mb-5 break-inside-avoid">
                    <h3 className="print-heading text-[11px] font-mono uppercase font-bold tracking-wider text-slate-900 border-b border-slate-300 pb-1 mb-2">
                      1. Pitch &amp; Core Value Proposition
                    </h3>
                    <p className="text-[11px] text-slate-700 leading-relaxed whitespace-pre-line bg-white p-3 border border-slate-200 rounded-md">
                      {idea}
                    </p>
                  </div>
                )}

                {/* Strengths & Risks Matrix */}
                <div className="mb-4 grid grid-cols-2 gap-3.5 break-inside-avoid">
                  <div className="border border-slate-300 rounded-lg p-3.5 bg-white">
                    <h4 className="print-heading text-[10px] font-mono uppercase font-bold text-emerald-800 border-b border-slate-200 pb-1 mb-2 flex items-center gap-1.5">
                      <span>●</span> Key Investment Catalysts (Bull Case)
                    </h4>
                    <ul className="text-[10.5px] text-slate-700 space-y-1.5 list-disc pl-4 leading-relaxed">
                      {agreementPoints.length > 0 ? (
                        agreementPoints.map((pt, i) => (
                          <li key={i}>
                            <strong>{pt.topic}:</strong> <BoldText text={pt.note || 'Validated across agent consensus.'} />
                          </li>
                        ))
                      ) : (
                        <>
                          <li>Significant defensibility potential via specialized proprietary domain data.</li>
                          <li>Favorable customer unit economics with scalable recurring revenue profile.</li>
                          <li>Expansion opportunities into adjacent regulated or high-value enterprise markets.</li>
                        </>
                      )}
                    </ul>
                  </div>

                  <div className="border border-slate-300 rounded-lg p-3.5 bg-white">
                    <h4 className="print-heading text-[10px] font-mono uppercase font-bold text-rose-800 border-b border-slate-200 pb-1 mb-2 flex items-center gap-1.5">
                      <span>▲</span> Downside Risks &amp; Critical Vulnerabilities
                    </h4>
                    <ul className="text-[10.5px] text-slate-700 space-y-1.5 list-disc pl-4 leading-relaxed">
                      {tensionPoints.length > 0 ? (
                        tensionPoints.map((pt, i) => (
                          <li key={i}>
                            <strong>{pt.topic}:</strong> <BoldText text={pt.note || 'Identified as a critical point of friction during review.'} />
                          </li>
                        ))
                      ) : (
                        <>
                          <li>Aggressive retaliatory pricing from incumbent market leaders.</li>
                          <li>Execution friction and elongated enterprise sales procurement cycles.</li>
                          <li>Underestimated customer acquisition costs prior to achieving scale.</li>
                        </>
                      )}
                    </ul>
                  </div>
                </div>
              </div>

              {/* ── PAGE 2+: DETAILED SPECIALIST AGENT FINDINGS ── */}
              <div className="print-page-break mb-6 space-y-4">
                <h3 className="print-heading text-[11px] font-mono uppercase font-bold tracking-wider text-slate-900 border-b-2 border-slate-900 pb-1.5 mb-3">
                  2. Autonomous Specialist Due Diligence Findings
                </h3>

                <AgentFindingCard
                  title="A. Market Sizing & Competitive Moat"
                  agentName="MarketAnalyst"
                  findingObj={agentStates.market?.finding}
                />

                <AgentFindingCard
                  title="B. Competitive Landscape & Barriers to Entry"
                  agentName="CompetitorScout"
                  findingObj={agentStates.competitor?.finding}
                />

                <AgentFindingCard
                  title="C. Financial Model, Unit Economics & Runway"
                  agentName="FinancialModeler"
                  findingObj={agentStates.financial?.finding}
                />

                <AgentFindingCard
                  title="D. Devil's Advocate Critique & Vulnerability Audit"
                  agentName="DevilsAdvocate"
                  findingObj={agentStates.risk?.finding}
                />
              </div>

              {/* ── COMMITTEE DEBATE LOG + SIGN-OFF ── */}
              {debatePoints.length > 0 && (
                <div className="mb-5 break-inside-avoid">
                  <h3 className="print-heading text-[11px] font-mono uppercase font-bold tracking-wider text-slate-900 border-b-2 border-slate-900 pb-1 mb-2.5">
                    3. Multi-Agent Debate &amp; Arbitration Record
                  </h3>
                  <div className="border border-slate-300 rounded-lg overflow-hidden text-[10.5px]">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-100 border-b border-slate-300 text-slate-700 font-mono text-[9.5px] uppercase">
                          <th className="py-2 px-3 w-[22%]">Dimension</th>
                          <th className="py-2 px-3 w-[16%]">Alignment</th>
                          <th className="py-2 px-3">Deliberation &amp; Resolution</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {debatePoints.map((pt, i) => (
                          <tr key={i}>
                            <td className="py-2 px-3 align-top">
                              <div className="font-semibold text-slate-900">{pt.topic}</div>
                              {Array.isArray(pt.agentsInvolved) && pt.agentsInvolved.length > 0 && (
                                <div className="text-[8.5px] font-mono uppercase text-slate-500 mt-0.5">
                                  {pt.agentsInvolved.join(', ')}
                                </div>
                              )}
                            </td>
                            <td className="py-2 px-3 font-mono text-[9.5px] align-top">
                              {pt.agreement ? (
                                <span className="text-emerald-700 font-bold uppercase">Consensus</span>
                              ) : (
                                <span className="text-rose-700 font-bold uppercase">Tension</span>
                              )}
                            </td>
                            <td className="py-2 px-3 text-slate-700 leading-relaxed">
                              <BoldText text={pt.note || 'Synthesized across agent findings.'} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Sign-off & Disclaimer */}
              <div className="pt-3 border-t border-slate-300 text-[9.5px] text-slate-500 space-y-1 font-mono break-inside-avoid">
                <div className="flex justify-between items-center font-bold text-slate-700 uppercase">
                  <span>Prepared by VerdictGrid IC Engine v4.0</span>
                  <span>Security Classification: Strictly Confidential</span>
                </div>
                <p>
                  Disclaimer: This memorandum is generated autonomously by autonomous intelligence agents for institutional due diligence and internal analysis only. It does not constitute a public offer or financial solicitation.
                </p>
              </div>
            </td>
          </tr>
        </tbody>

        <tfoot>
          <tr>
            <td><div className="print-page-spacer-bottom" /></td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}