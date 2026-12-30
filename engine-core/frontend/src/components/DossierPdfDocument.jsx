import React from 'react';
import {
  Document,
  Page,
  View,
  Text,
  Link,
  StyleSheet,
  pdf,
} from '@react-pdf/renderer';

// Clean leaked internal citation IDs/brackets and markdown markers
function cleanText(text = '') {
  return String(text)
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(
      /\s*(?:\[\[?|【|［|〔|〖)\s*(?:tavily|chunk|src|source|doc|cite|ref|rag)[_\s:-]*[\w.-]*\s*(?:\]\]?|】|］|〕|〗)/gi,
      ''
    )
    .replace(/\s*\(\s*Source:\s*tavily_[^)]+\)/gi, '')
    .replace(/\btavily_\d+_\d+\b/gi, '')
    .replace(/\s*(?:【\s*】|\[\s*\]|［\s*］|〔\s*〕|〖\s*〗)/g, '')
    .replace(/\s*\[?\d*†[^\s\]】)]*[\]】)]?/g, '')
    .replace(/₹\s*/g, 'INR ')
    .replace(/\s+([.,;:!?])/g, '$1')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

// Match War Room & Dossier hostname labels 1:1
function formatSourceLabel(src) {
  const url = src?.url || '';
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return (src?.label && src.label.trim()) || url || 'Source';
  }
}

// Render **bold** inline segments cleanly inside @react-pdf/renderer <Text>
function RichText({ text = '', style = {} }) {
  const cleaned = cleanText(text);
  const parts = cleaned.split(/(\*\*[^*]+\*\*)/g);
  return (
    <Text style={style}>
      {parts.map((part, i) =>
        part.startsWith('**') && part.endsWith('**') ? (
          <Text key={i} style={styles.bold}>
            {part.slice(2, -2)}
          </Text>
        ) : (
          <Text key={i}>{part}</Text>
        )
      )}
    </Text>
  );
}

const styles = StyleSheet.create({
  page: {
    paddingTop: 34,
    paddingBottom: 34,
    paddingHorizontal: 34,
    backgroundColor: '#FFFFFF',
    fontFamily: 'Helvetica',
    color: '#0F172A',
    fontSize: 9,
    lineHeight: 1.45,
  },
  bold: {
    fontFamily: 'Helvetica-Bold',
    color: '#0F172A',
  },
  masthead: {
    borderBottomWidth: 1.5,
    borderBottomColor: '#0F172A',
    paddingBottom: 8,
    marginBottom: 14,
  },
  mastheadMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    fontSize: 7,
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 3,
  },
  mastheadTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  mastheadTitle: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 15,
    color: '#020617',
    textTransform: 'uppercase',
  },
  mastheadDate: {
    fontSize: 8,
    color: '#475569',
    fontFamily: 'Helvetica-Bold',
  },
  overviewBox: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 6,
    padding: 12,
    backgroundColor: '#F8FAFC',
    marginBottom: 14,
  },
  overviewTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  companyBlock: {
    flex: 1,
    paddingRight: 12,
  },
  labelMicro: {
    fontSize: 7,
    fontFamily: 'Helvetica-Bold',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 4,
  },
  companyName: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 18,
    lineHeight: 1.35,
    color: '#0F172A',
    marginBottom: 6,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    fontSize: 8.5,
    lineHeight: 1.4,
    color: '#334155',
    marginTop: 4,
  },
  scoreBox: {
    borderWidth: 1.5,
    borderColor: '#0F172A',
    borderRadius: 6,
    paddingVertical: 9,
    paddingHorizontal: 10,
    minWidth: 96,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  scoreValue: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 18,
    lineHeight: 1.3,
    color: '#0F172A',
    marginTop: 2,
    marginBottom: 6,
  },
  scoreOutOf: {
    fontFamily: 'Helvetica',
    fontSize: 9,
    color: '#64748B',
  },
  scoreBadge: {
    fontSize: 6.5,
    fontFamily: 'Helvetica-Bold',
    backgroundColor: '#F1F5F9',
    color: '#1E293B',
    borderWidth: 0.75,
    borderColor: '#CBD5E1',
    borderRadius: 3,
    paddingVertical: 3,
    paddingHorizontal: 6,
    textTransform: 'uppercase',
  },
  subScoreGrid: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 0.75,
    borderTopColor: '#E2E8F0',
  },
  subScoreCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 0.75,
    borderColor: '#E2E8F0',
    borderRadius: 4,
    paddingVertical: 4,
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  subScoreLabel: {
    fontSize: 6.5,
    color: '#64748B',
    textTransform: 'uppercase',
  },
  subScoreVal: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 9.5,
    color: '#0F172A',
    marginTop: 1,
  },
  recSection: {
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 0.75,
    borderTopColor: '#E2E8F0',
  },
  recHeader: {
    fontSize: 8.5,
    fontFamily: 'Helvetica-Bold',
    color: '#0F172A',
    marginBottom: 3,
  },
  recReasoning: {
    fontSize: 8.5,
    color: '#334155',
    fontFamily: 'Helvetica-Oblique',
    lineHeight: 1.4,
  },
  sectionHeading: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 9.5,
    color: '#0F172A',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    borderBottomWidth: 1.25,
    borderBottomColor: '#0F172A',
    paddingBottom: 3,
    marginBottom: 8,
  },
  pitchBox: {
    borderWidth: 0.75,
    borderColor: '#E2E8F0',
    borderRadius: 5,
    padding: 9,
    backgroundColor: '#FFFFFF',
    fontSize: 8.5,
    color: '#334155',
    lineHeight: 1.45,
    marginBottom: 14,
  },
  twoCol: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  matrixCard: {
    flex: 1,
    borderWidth: 0.75,
    borderColor: '#CBD5E1',
    borderRadius: 6,
    padding: 10,
    backgroundColor: '#FFFFFF',
  },
  bullTitle: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 8,
    color: '#065F46',
    textTransform: 'uppercase',
    borderBottomWidth: 0.75,
    borderBottomColor: '#E2E8F0',
    paddingBottom: 4,
    marginBottom: 6,
  },
  bearTitle: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 8,
    color: '#9F1239',
    textTransform: 'uppercase',
    borderBottomWidth: 0.75,
    borderBottomColor: '#E2E8F0',
    paddingBottom: 4,
    marginBottom: 6,
  },
  bulletItem: {
    flexDirection: 'row',
    marginBottom: 4,
    fontSize: 8,
    color: '#334155',
    lineHeight: 1.4,
  },
  bulletDot: {
    width: 9,
    fontFamily: 'Helvetica-Bold',
  },
  agentCard: {
    borderWidth: 0.75,
    borderColor: '#CBD5E1',
    borderRadius: 6,
    padding: 10,
    marginBottom: 10,
    backgroundColor: '#FFFFFF',
  },
  agentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 0.75,
    borderBottomColor: '#F1F5F9',
    paddingBottom: 5,
    marginBottom: 6,
  },
  agentTitle: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 8.5,
    color: '#0F172A',
    textTransform: 'uppercase',
  },
  agentSub: {
    fontSize: 7,
    color: '#64748B',
    textTransform: 'uppercase',
    marginTop: 1,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 4,
    alignItems: 'center',
  },
  sourceCountBadge: {
    fontSize: 6.5,
    fontFamily: 'Helvetica-Bold',
    color: '#0369A1',
    backgroundColor: '#F0F9FF',
    borderWidth: 0.75,
    borderColor: '#BAE6FD',
    borderRadius: 3,
    paddingVertical: 2,
    paddingHorizontal: 5,
    textTransform: 'uppercase',
  },
  verdictBadgeNeutral: {
    fontSize: 6.5,
    fontFamily: 'Helvetica-Bold',
    color: '#334155',
    backgroundColor: '#F1F5F9',
    borderWidth: 0.75,
    borderColor: '#CBD5E1',
    borderRadius: 3,
    paddingVertical: 2,
    paddingHorizontal: 5,
    textTransform: 'uppercase',
  },
  verdictBadgeBull: {
    fontSize: 6.5,
    fontFamily: 'Helvetica-Bold',
    color: '#065F46',
    backgroundColor: '#ECFDF5',
    borderWidth: 0.75,
    borderColor: '#A7F3D0',
    borderRadius: 3,
    paddingVertical: 2,
    paddingHorizontal: 5,
    textTransform: 'uppercase',
  },
  verdictBadgeBear: {
    fontSize: 6.5,
    fontFamily: 'Helvetica-Bold',
    color: '#9F1239',
    backgroundColor: '#FFF1F2',
    borderWidth: 0.75,
    borderColor: '#FECDD3',
    borderRadius: 3,
    paddingVertical: 2,
    paddingHorizontal: 5,
    textTransform: 'uppercase',
  },
  findingLine: {
    fontSize: 8.2,
    color: '#334155',
    lineHeight: 1.42,
    marginBottom: 4,
  },
  sourcesStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 4,
    marginTop: 5,
    paddingTop: 5,
    borderTopWidth: 0.75,
    borderTopColor: '#F1F5F9',
  },
  sourcesLabel: {
    fontSize: 7,
    fontFamily: 'Helvetica-Bold',
    color: '#94A3B8',
    textTransform: 'uppercase',
    marginRight: 2,
  },
  sourceLink: {
    fontSize: 7,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
    borderWidth: 0.75,
    borderColor: '#E2E8F0',
    borderRadius: 3,
    paddingVertical: 2,
    paddingHorizontal: 5,
    textDecoration: 'none',
  },
  table: {
    borderWidth: 0.75,
    borderColor: '#CBD5E1',
    borderRadius: 5,
    overflow: 'hidden',
    marginBottom: 14,
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderBottomWidth: 0.75,
    borderBottomColor: '#CBD5E1',
    paddingVertical: 5,
    paddingHorizontal: 8,
    fontFamily: 'Helvetica-Bold',
    fontSize: 7.5,
    color: '#334155',
    textTransform: 'uppercase',
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 0.75,
    borderBottomColor: '#E2E8F0',
    paddingVertical: 6,
    paddingHorizontal: 8,
    fontSize: 8,
  },
  colDim: { width: '24%', paddingRight: 6 },
  colAlign: { width: '16%', paddingRight: 6 },
  colNote: { width: '60%' },
  consensusText: { fontFamily: 'Helvetica-Bold', color: '#047857', fontSize: 7.5, textTransform: 'uppercase' },
  tensionText: { fontFamily: 'Helvetica-Bold', color: '#BE123C', fontSize: 7.5, textTransform: 'uppercase' },
  disclaimer: {
    borderTopWidth: 0.75,
    borderTopColor: '#CBD5E1',
    paddingTop: 8,
    marginTop: 6,
    fontSize: 7.2,
    color: '#64748B',
    lineHeight: 1.35,
  },
  disclaimerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    fontFamily: 'Helvetica-Bold',
    color: '#334155',
    textTransform: 'uppercase',
    marginBottom: 3,
  },
});

function getVerdictStyle(tag = '') {
  const t = tag.toLowerCase();
  if (t.includes('critical') || t.includes('high risk') || t.includes('bear') || t.includes('red') || t.includes('pass')) {
    return styles.verdictBadgeBear;
  }
  if (t.includes('optimistic') || t.includes('strong') || t.includes('bull') || t.includes('low risk')) {
    return styles.verdictBadgeBull;
  }
  return styles.verdictBadgeNeutral;
}

function PdfAgentCard({ title, agentName, findingObj }) {
  if (!findingObj?.finding) return null;
  const sources = Array.isArray(findingObj.sources) ? findingObj.sources.filter((s) => s?.url) : [];
  const verdictTag = findingObj.verdictTag && findingObj.verdictTag !== 'Pending' ? findingObj.verdictTag : null;
  const lines = cleanText(findingObj.finding).split('\n').filter(Boolean);
  const leading = lines.slice(0, -1);
  const lastLine = lines[lines.length - 1] || '';

  return (
    <View style={styles.agentCard}>
      {/* Keep header glued to first paragraph */}
      <View wrap={false}>
        <View style={styles.agentHeader}>
          <View>
            <Text style={styles.agentTitle}>{title}</Text>
            <Text style={styles.agentSub}>Agent: {agentName}</Text>
          </View>
          <View style={styles.badgeRow}>
            {sources.length > 0 && (
              <Text style={styles.sourceCountBadge}>
                {sources.length} {sources.length === 1 ? 'Source' : 'Sources'}
              </Text>
            )}
            {verdictTag && <Text style={getVerdictStyle(verdictTag)}>{verdictTag}</Text>}
          </View>
        </View>
        {leading[0] && <RichText text={leading[0]} style={styles.findingLine} />}
      </View>

      {leading.slice(1).map((line, i) => (
        <View key={i} wrap={false}>
          <RichText text={line} style={styles.findingLine} />
        </View>
      ))}

      {/* Glue final paragraph to clickable Sources strip */}
      <View wrap={false}>
        {lastLine ? <RichText text={lastLine} style={styles.findingLine} /> : null}
        {sources.length > 0 && (
          <View style={styles.sourcesStrip}>
            <Text style={styles.sourcesLabel}>Sources:</Text>
            {sources.map((src, i) => (
              <Link key={i} src={src.url} style={styles.sourceLink}>
                [{i + 1}] {formatSourceLabel(src)}
              </Link>
            ))}
          </View>
        )}
      </View>
    </View>
  );
}

export function DossierPdfDocument({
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
    <Document title={`${companyName} - Investment Committee Memorandum`}>
      {/* Page 1: Executive Overview */}
      <Page size="A4" style={styles.page}>
        <View style={styles.masthead}>
          <View style={styles.mastheadMeta}>
            <Text>VerdictGrid Autonomous Intelligence Engine</Text>
            <Text>Confidential &amp; Proprietary</Text>
          </View>
          <View style={styles.mastheadTitleRow}>
            <Text style={styles.mastheadTitle}>Investment Committee Memorandum</Text>
            <Text style={styles.mastheadDate}>{currentDate}</Text>
          </View>
        </View>

        <View style={styles.overviewBox} wrap={false}>
          <View style={styles.overviewTop}>
            <View style={styles.companyBlock}>
              <Text style={styles.labelMicro}>Target Company</Text>
              <Text style={styles.companyName}>{companyName}</Text>
              <View style={styles.metaRow}>
                <Text style={{ marginRight: 10 }}><Text style={styles.bold}>Sector:</Text> {sector}</Text>
                <Text style={{ marginRight: 10 }}><Text style={styles.bold}>Stage:</Text> {stage}</Text>
                <Text><Text style={styles.bold}>Target Raise:</Text> {raise}</Text>
              </View>
            </View>
            <View style={styles.scoreBox}>
              <Text style={styles.labelMicro}>Conviction Score</Text>
              <Text style={styles.scoreValue}>
                {scoreNum.toFixed(1)} <Text style={styles.scoreOutOf}>/ 10</Text>
              </Text>
              <Text style={styles.scoreBadge}>
                {isHighConviction ? 'INVEST' : isConditional ? 'CONDITIONAL' : isHold ? 'HOLD' : 'PASS'}
              </Text>
            </View>
          </View>

          {subScoreItems.length > 0 && (
            <View style={styles.subScoreGrid}>
              {subScoreItems.map((item) => (
                <View key={item.label} style={styles.subScoreCard}>
                  <Text style={styles.subScoreLabel}>{item.label}</Text>
                  <Text style={styles.subScoreVal}>{item.value.toFixed(1)} / 10</Text>
                </View>
              ))}
            </View>
          )}

          <View style={styles.recSection}>
            <Text style={styles.recHeader}>
              COMMITTEE RECOMMENDATION: {recommendation.toUpperCase()} ({convictionLabel})
            </Text>
            <Text style={styles.recReasoning}>"{cleanText(reasoning)}"</Text>
          </View>
        </View>

        {idea ? (
          <View wrap={false}>
            <Text style={styles.sectionHeading}>1. Pitch &amp; Core Value Proposition</Text>
            <View style={styles.pitchBox}>
              <Text>{cleanText(idea)}</Text>
            </View>
          </View>
        ) : null}

        <View style={styles.twoCol} wrap={false}>
          <View style={styles.matrixCard}>
            <Text style={styles.bullTitle}>Key Investment Catalysts (Bull Case)</Text>
            {(agreementPoints.length > 0
              ? agreementPoints
              : [{ topic: 'Consensus', note: 'Strong market and unit-economics signals across agents.' }]
            ).map((pt, i) => (
              <View key={i} style={styles.bulletItem}>
                <Text style={styles.bulletDot}>•</Text>
                <RichText
                  text={`**${pt.topic}:** ${pt.note || 'Validated across agent consensus.'}`}
                  style={{ flex: 1 }}
                />
              </View>
            ))}
          </View>

          <View style={styles.matrixCard}>
            <Text style={styles.bearTitle}>Downside Risks &amp; Vulnerabilities</Text>
            {(tensionPoints.length > 0
              ? tensionPoints
              : [{ topic: 'Execution', note: 'Monitor competitive pricing and sales cycle friction.' }]
            ).map((pt, i) => (
              <View key={i} style={styles.bulletItem}>
                <Text style={styles.bulletDot}>•</Text>
                <RichText
                  text={`**${pt.topic}:** ${pt.note || 'Identified as a critical friction point.'}`}
                  style={{ flex: 1 }}
                />
              </View>
            ))}
          </View>
        </View>
      </Page>

      {/* Page 2+: Agent Findings + Debate Table + Sign-off */}
      <Page size="A4" style={styles.page}>
        <Text style={styles.sectionHeading}>2. Autonomous Specialist Due Diligence Findings</Text>

        <PdfAgentCard
          title="A. Market Sizing & Competitive Moat"
          agentName="MarketAnalyst"
          findingObj={agentStates.market?.finding}
        />
        <PdfAgentCard
          title="B. Competitive Landscape & Barriers to Entry"
          agentName="CompetitorScout"
          findingObj={agentStates.competitor?.finding}
        />
        <PdfAgentCard
          title="C. Financial Model, Unit Economics & Runway"
          agentName="FinancialModeler"
          findingObj={agentStates.financial?.finding}
        />
        <PdfAgentCard
          title="D. Devil's Advocate Critique & Vulnerability Audit"
          agentName="DevilsAdvocate"
          findingObj={agentStates.risk?.finding}
        />

        {debatePoints.length > 0 && (
          <View wrap={false}>
            <Text style={styles.sectionHeading}>3. Multi-Agent Debate &amp; Arbitration Record</Text>
            <View style={styles.table}>
              <View style={styles.tableHeader}>
                <Text style={styles.colDim}>Dimension</Text>
                <Text style={styles.colAlign}>Alignment</Text>
                <Text style={styles.colNote}>Deliberation &amp; Resolution</Text>
              </View>
              {debatePoints.map((pt, i) => (
                <View key={i} style={styles.tableRow} wrap={false}>
                  <View style={styles.colDim}>
                    <Text style={styles.bold}>{pt.topic}</Text>
                    {Array.isArray(pt.agentsInvolved) && pt.agentsInvolved.length > 0 && (
                      <Text style={{ fontSize: 6.5, color: '#64748B', marginTop: 2 }}>
                        {pt.agentsInvolved.join(', ').toUpperCase()}
                      </Text>
                    )}
                  </View>
                  <View style={styles.colAlign}>
                    <Text style={pt.agreement ? styles.consensusText : styles.tensionText}>
                      {pt.agreement ? 'Consensus' : 'Tension'}
                    </Text>
                  </View>
                  <View style={styles.colNote}>
                    <RichText text={pt.note || 'Synthesized across agent findings.'} />
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}

        <View style={styles.disclaimer} wrap={false}>
          <View style={styles.disclaimerTop}>
            <Text>Prepared by VerdictGrid IC Engine v4.0</Text>
            <Text>Security Classification: Strictly Confidential</Text>
          </View>
          <Text>
            Disclaimer: This memorandum is generated autonomously by intelligence agents for institutional due diligence and internal analysis only. It does not constitute a public offer or financial solicitation.
          </Text>
        </View>
      </Page>
    </Document>
  );
}

// One-click PDF export with native "Save As" dialog (graceful fallback for Firefox/Safari)
export async function downloadDossierPdf(props) {
  const blob = await pdf(<DossierPdfDocument {...props} />).toBlob();
  const safeName = String(props.companyName || 'dossier')
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/^-|-$/g, '');
  const fileName = `${safeName}-IC-Memo.pdf`;

  // Use native Save As picker when supported (Chrome, Edge, Brave)
  if (typeof window.showSaveFilePicker === 'function') {
    try {
      const handle = await window.showSaveFilePicker({
        suggestedName: fileName,
        types: [
          {
            description: 'PDF Document',
            accept: { 'application/pdf': ['.pdf'] },
          },
        ],
      });
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
      return;
    } catch (err) {
      // User clicked Cancel in the Save As dialog — exit silently
      if (err?.name === 'AbortError') return;
      // Any other unexpected error falls through to standard download
    }
  }

  // Fallback for browsers without showSaveFilePicker (Firefox, Safari, mobile)
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}