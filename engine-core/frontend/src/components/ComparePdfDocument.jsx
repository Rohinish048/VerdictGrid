import React from 'react';
import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  pdf,
} from '@react-pdf/renderer';

function cleanText(text = '') {
  return String(text)
    .replace(/\\n/g, ' ')
    .replace(/\(?\s*Source:\s*tavily_[^)]+\)?/gi, '')
    .replace(/\(?\s*tavily_[a-zA-Z0-9_]+\s*\)?/gi, '')
    .replace(/\s*【[^】]*】/g, '')
    .replace(/\*\*/g, '')
    .replace(/₹\s*/g, 'INR ')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function trimAtSentence(text = '', maxLen = 290) {
  const clean = cleanText(text);
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen);
  const matches = [...sliced.matchAll(/(?<!\d)[.!?](?=\s|$)|(?<=\d)[.!?](?!\d)(?=\s|$)/g)];
  const last = matches.length > 0 ? matches[matches.length - 1] : null;
  if (last && last.index >= 80) {
    return sliced.slice(0, last.index + 1).trim();
  }
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace >= 80 ? sliced.slice(0, lastSpace) : sliced).replace(/[,;:\s]+$/, '')}.`;
}

function shortLabel(name = '') {
  const clean = cleanText(name);
  if (!clean) return 'Deal';
  if (clean.length <= 13) return clean;
  const firstWord = clean.split(/\s+/)[0];
  if (firstWord && firstWord.length <= 13) return firstWord;
  return clean.slice(0, 11);
}

const styles = StyleSheet.create({
  page: {
    fontFamily: 'Helvetica',
    fontSize: 8.5,
    lineHeight: 1.4,
    color: '#1E293B',
    paddingTop: 28,
    paddingBottom: 28,
    paddingHorizontal: 30,
    backgroundColor: '#FFFFFF',
  },
  bold: {
    fontFamily: 'Helvetica-Bold',
  },

  // Masthead
  masthead: {
    borderBottomWidth: 1.5,
    borderBottomColor: '#0F172A',
    paddingBottom: 8,
    marginBottom: 14,
  },
  mastheadMicroRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    fontSize: 7,
    fontFamily: 'Helvetica-Bold',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    marginBottom: 4,
  },
  mastheadTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  mastheadTitle: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 15,
    lineHeight: 1.25,
    color: '#0F172A',
  },
  mastheadDate: {
    fontSize: 8,
    color: '#475569',
  },

  // Contender Cards Row — clean neutral borders + subtle institutional top bar
  contendersRow: {
    flexDirection: 'row',
    marginBottom: 14,
  },
  contenderCardA: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderTopWidth: 3,
    borderTopColor: '#1E3A8A',
    borderRadius: 5,
    padding: 10,
    backgroundColor: '#FFFFFF',
    marginRight: 10,
  },
  contenderCardB: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderTopWidth: 3,
    borderTopColor: '#475569',
    borderRadius: 5,
    padding: 10,
    backgroundColor: '#FFFFFF',
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 6,
  },
  cardInfoBlock: {
    flex: 1,
    paddingRight: 8,
  },
  badgeA: {
    fontSize: 6.5,
    fontFamily: 'Helvetica-Bold',
    color: '#1E3A8A',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 3,
  },
  badgeB: {
    fontSize: 6.5,
    fontFamily: 'Helvetica-Bold',
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 3,
  },
  companyName: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 13,
    lineHeight: 1.3,
    color: '#0F172A',
    marginBottom: 3,
  },
  metaText: {
    fontSize: 7.5,
    lineHeight: 1.35,
    color: '#475569',
  },
  scoreBox: {
    borderWidth: 1,
    borderColor: '#0F172A',
    borderRadius: 4,
    paddingVertical: 5,
    paddingHorizontal: 7,
    minWidth: 52,
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
  },
  scoreValue: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 14,
    lineHeight: 1.2,
    color: '#0F172A',
  },
  scoreSub: {
    fontSize: 6.5,
    color: '#64748B',
    marginTop: 1,
  },
  reasoningText: {
    fontSize: 7.5,
    lineHeight: 1.38,
    color: '#334155',
    borderTopWidth: 0.75,
    borderTopColor: '#E2E8F0',
    paddingTop: 6,
    marginTop: 4,
    fontFamily: 'Helvetica-Oblique',
  },

  // IC Arbiter Banner
  arbiterBox: {
    backgroundColor: '#0F172A',
    borderRadius: 6,
    padding: 12,
    marginBottom: 14,
    color: '#FFFFFF',
  },
  arbiterTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 0.75,
    borderBottomColor: '#334155',
    paddingBottom: 8,
    marginBottom: 8,
  },
  arbiterLabel: {
    fontSize: 7,
    fontFamily: 'Helvetica-Bold',
    color: '#CBD5E1',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    marginBottom: 3,
  },
  arbiterHeadline: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 13,
    lineHeight: 1.25,
    color: '#FFFFFF',
  },
  allocBox: {
    flexDirection: 'row',
    backgroundColor: '#1E293B',
    borderRadius: 5,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderWidth: 0.75,
    borderColor: '#475569',
  },
  allocItem: {
    alignItems: 'center',
    minWidth: 58,
  },
  allocDivider: {
    width: 0.75,
    backgroundColor: '#475569',
    marginHorizontal: 8,
  },
  allocNameA: {
    fontSize: 6.5,
    fontFamily: 'Helvetica-Bold',
    color: '#93C5FD',
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  allocNameB: {
    fontSize: 6.5,
    fontFamily: 'Helvetica-Bold',
    color: '#CBD5E1',
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  allocPctA: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 13,
    color: '#60A5FA',
  },
  allocPctB: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 13,
    color: '#E2E8F0',
  },
  bulletsRow: {
    flexDirection: 'row',
  },
  bulletsColA: {
    flex: 1,
    paddingRight: 10,
  },
  bulletsColB: {
    flex: 1,
  },
  bulletColTitleA: {
    fontSize: 7,
    fontFamily: 'Helvetica-Bold',
    color: '#93C5FD',
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  bulletColTitleB: {
    fontSize: 7,
    fontFamily: 'Helvetica-Bold',
    color: '#CBD5E1',
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  bulletItem: {
    fontSize: 7.5,
    lineHeight: 1.35,
    color: '#E2E8F0',
    marginBottom: 3,
  },

  // Section Titles
  sectionHeader: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 9.5,
    color: '#0F172A',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    borderBottomWidth: 1,
    borderBottomColor: '#CBD5E1',
    paddingBottom: 3,
    marginBottom: 7,
  },

  // Dimension Table
  table: {
    borderWidth: 0.75,
    borderColor: '#CBD5E1',
    borderRadius: 4,
    marginBottom: 12,
    overflow: 'hidden',
  },
  tableHeaderRow: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderBottomWidth: 0.75,
    borderBottomColor: '#CBD5E1',
    paddingVertical: 5,
    paddingHorizontal: 8,
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 0.5,
    borderBottomColor: '#E2E8F0',
    paddingVertical: 5,
    paddingHorizontal: 8,
  },
  colDim: {
    width: '26%',
    fontSize: 7.5,
    fontFamily: 'Helvetica-Bold',
    color: '#475569',
    textTransform: 'uppercase',
  },
  colVal: {
    width: '37%',
    fontSize: 8,
    color: '#0F172A',
    paddingRight: 6,
  },
  colHeaderText: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 7.5,
    color: '#0F172A',
    textTransform: 'uppercase',
  },

  // Moat / Risk 2-Col Blocks
  twoColBlock: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  summaryBoxLeft: {
    flex: 1,
    borderWidth: 0.75,
    borderColor: '#CBD5E1',
    borderRadius: 5,
    padding: 8,
    marginRight: 10,
    backgroundColor: '#F8FAFC',
  },
  summaryBoxRight: {
    flex: 1,
    borderWidth: 0.75,
    borderColor: '#CBD5E1',
    borderRadius: 5,
    padding: 8,
    backgroundColor: '#F8FAFC',
  },
  summaryTitle: {
    fontSize: 7.5,
    fontFamily: 'Helvetica-Bold',
    color: '#0F172A',
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  summaryText: {
    fontSize: 7.5,
    lineHeight: 1.38,
    color: '#334155',
    marginBottom: 3,
  },

  // Axis Scores Strip
  axisStrip: {
    flexDirection: 'row',
    marginBottom: 14,
  },
  axisCell: {
    flex: 1,
    borderWidth: 0.75,
    borderColor: '#CBD5E1',
    borderRadius: 4,
    paddingVertical: 5,
    paddingHorizontal: 6,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    marginRight: 6,
  },
  axisCellLast: {
    flex: 1,
    borderWidth: 0.75,
    borderColor: '#CBD5E1',
    borderRadius: 4,
    paddingVertical: 5,
    paddingHorizontal: 6,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  axisLabel: {
    fontSize: 6.5,
    fontFamily: 'Helvetica-Bold',
    color: '#64748B',
    textTransform: 'uppercase',
    marginBottom: 3,
  },
  axisScoreLine: {
    fontSize: 8.5,
    fontFamily: 'Helvetica-Bold',
    color: '#0F172A',
  },

  // Footer
  footer: {
    borderTopWidth: 1,
    borderTopColor: '#CBD5E1',
    paddingTop: 7,
    marginTop: 'auto',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    fontSize: 6.5,
    fontFamily: 'Helvetica-Bold',
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 3,
  },
  disclaimer: {
    fontSize: 6.5,
    lineHeight: 1.3,
    color: '#64748B',
  },
});

export function ComparePdfDocument({ dealA, dealB, allocA, allocB, winner, isATie }) {
  const dateStr = new Date().toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const scoreA = Number(dealA?.score || 0).toFixed(1);
  const scoreB = Number(dealB?.score || 0).toFixed(1);

  const axisItems = [
    { label: 'Market', a: dealA?.radar?.market || 0, b: dealB?.radar?.market || 0 },
    { label: 'Moat', a: dealA?.radar?.moat || 0, b: dealB?.radar?.moat || 0 },
    { label: 'Economics', a: dealA?.radar?.economics || 0, b: dealB?.radar?.economics || 0 },
    { label: 'Risk', a: dealA?.radar?.risk || 0, b: dealB?.radar?.risk || 0 },
    { label: 'Conviction', a: dealA?.radar?.conviction || 0, b: dealB?.radar?.conviction || 0 },
  ];

  return (
    <Document title={`${dealA?.name} vs ${dealB?.name} — IC Comparison Brief`}>
      <Page size="A4" style={styles.page}>
        {/* Masthead */}
        <View style={styles.masthead} wrap={false}>
          <View style={styles.mastheadMicroRow}>
            <Text>VERDICTGRID AUTONOMOUS INTELLIGENCE ENGINE</Text>
            <Text>CONFIDENTIAL & PROPRIETARY</Text>
          </View>
          <View style={styles.mastheadTitleRow}>
            <Text style={styles.mastheadTitle}>HEAD-TO-HEAD INVESTMENT COMPARISON</Text>
            <Text style={styles.mastheadDate}>{dateStr}</Text>
          </View>
        </View>

        {/* Contender A vs B Cards */}
        <View style={styles.contendersRow} wrap={false}>
          <View style={styles.contenderCardA}>
            <View style={styles.cardTopRow}>
              <View style={styles.cardInfoBlock}>
                <Text style={styles.badgeA}>CONTENDER A</Text>
                <Text style={styles.companyName}>{cleanText(dealA?.name)}</Text>
                <Text style={styles.metaText}>{cleanText(dealA?.sector)} · {cleanText(dealA?.stage)}</Text>
                <Text style={styles.metaText}>Raise: {cleanText(dealA?.raise)}</Text>
              </View>
              <View style={styles.scoreBox}>
                <Text style={styles.scoreValue}>{scoreA}</Text>
                <Text style={styles.scoreSub}>/ 10.0</Text>
              </View>
            </View>
            <Text style={styles.reasoningText}>
              "{trimAtSentence(dealA?.verdict?.reasoning, 300)}"
            </Text>
          </View>

          <View style={styles.contenderCardB}>
            <View style={styles.cardTopRow}>
              <View style={styles.cardInfoBlock}>
                <Text style={styles.badgeB}>CONTENDER B</Text>
                <Text style={styles.companyName}>{cleanText(dealB?.name)}</Text>
                <Text style={styles.metaText}>{cleanText(dealB?.sector)} · {cleanText(dealB?.stage)}</Text>
                <Text style={styles.metaText}>Raise: {cleanText(dealB?.raise)}</Text>
              </View>
              <View style={styles.scoreBox}>
                <Text style={styles.scoreValue}>{scoreB}</Text>
                <Text style={styles.scoreSub}>/ 10.0</Text>
              </View>
            </View>
            <Text style={styles.reasoningText}>
              "{trimAtSentence(dealB?.verdict?.reasoning, 300)}"
            </Text>
          </View>
        </View>

        {/* IC Arbiter Banner */}
        <View style={styles.arbiterBox} wrap={false}>
          <View style={styles.arbiterTopRow}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={styles.arbiterLabel}>IC ARBITER — CAPITAL ALLOCATION</Text>
              <Text style={styles.arbiterHeadline}>
                {isATie ? 'Close Call — Equal Conviction' : `Primary Allocation to ${cleanText(winner?.name)}`}
              </Text>
            </View>
            <View style={styles.allocBox}>
              <View style={styles.allocItem}>
                <Text style={styles.allocNameA}>{shortLabel(dealA?.name)}</Text>
                <Text style={styles.allocPctA}>{allocA}%</Text>
              </View>
              <View style={styles.allocDivider} />
              <View style={styles.allocItem}>
                <Text style={styles.allocNameB}>{shortLabel(dealB?.name)}</Text>
                <Text style={styles.allocPctB}>{allocB}%</Text>
              </View>
            </View>
          </View>

          <View style={styles.bulletsRow}>
            <View style={styles.bulletsColA}>
              <Text style={styles.bulletColTitleA}>{cleanText(dealA?.name)}</Text>
              {(dealA?.pros || []).slice(0, 3).map((pro, i) => (
                <Text key={i} style={styles.bulletItem}>• {cleanText(pro)}</Text>
              ))}
            </View>
            <View style={styles.bulletsColB}>
              <Text style={styles.bulletColTitleB}>{cleanText(dealB?.name)}</Text>
              {(dealB?.pros || []).slice(0, 3).map((pro, i) => (
                <Text key={i} style={styles.bulletItem}>• {cleanText(pro)}</Text>
              ))}
            </View>
          </View>
        </View>

        {/* Dimension Breakdown Table */}
        <View wrap={false}>
          <Text style={styles.sectionHeader}>1. SIDE-BY-SIDE DIMENSION AUDIT</Text>
          <View style={styles.table}>
            <View style={styles.tableHeaderRow}>
              <Text style={[styles.colDim, styles.colHeaderText]}>Dimension</Text>
              <Text style={[styles.colVal, styles.colHeaderText]}>{cleanText(dealA?.name)}</Text>
              <Text style={[styles.colVal, styles.colHeaderText]}>{cleanText(dealB?.name)}</Text>
            </View>
            {[
              { label: 'Target Raise', a: cleanText(dealA?.raise), b: cleanText(dealB?.raise) },
              { label: 'Market TAM', a: cleanText(dealA?.metrics?.tam), b: cleanText(dealB?.metrics?.tam) },
              { label: 'Gross Margin', a: cleanText(dealA?.metrics?.grossMargin), b: cleanText(dealB?.metrics?.grossMargin) },
              { label: 'Runway', a: cleanText(dealA?.metrics?.runway), b: cleanText(dealB?.metrics?.runway) },
            ].map((row) => (
              <View key={row.label} style={styles.tableRow}>
                <Text style={styles.colDim}>{row.label}</Text>
                <Text style={styles.colVal}>{row.a || 'Not stated'}</Text>
                <Text style={styles.colVal}>{row.b || 'Not stated'}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Moat & Primary Risk */}
        <View style={styles.twoColBlock} wrap={false}>
          <View style={styles.summaryBoxLeft}>
            <Text style={styles.summaryTitle}>MOAT & DIFFERENTIATION</Text>
            <Text style={styles.summaryText}>
              <Text style={styles.bold}>{cleanText(dealA?.name)}: </Text>
              {cleanText(dealA?.metrics?.moatSummary)}
            </Text>
            <Text style={styles.summaryText}>
              <Text style={styles.bold}>{cleanText(dealB?.name)}: </Text>
              {cleanText(dealB?.metrics?.moatSummary)}
            </Text>
          </View>
          <View style={styles.summaryBoxRight}>
            <Text style={styles.summaryTitle}>PRIMARY RISK EXPOSURE</Text>
            <Text style={styles.summaryText}>
              <Text style={styles.bold}>{cleanText(dealA?.name)}: </Text>
              {cleanText(dealA?.metrics?.primaryRisk)}
            </Text>
            <Text style={styles.summaryText}>
              <Text style={styles.bold}>{cleanText(dealB?.name)}: </Text>
              {cleanText(dealB?.metrics?.primaryRisk)}
            </Text>
          </View>
        </View>

        {/* Multi-Axis Score Strip */}
        <View wrap={false}>
          <Text style={styles.sectionHeader}>2. MULTI-AXIS BENCHMARK SCORES (OUT OF 100)</Text>
          <View style={styles.axisStrip}>
            {axisItems.map((item, idx) => (
              <View key={item.label} style={idx === axisItems.length - 1 ? styles.axisCellLast : styles.axisCell}>
                <Text style={styles.axisLabel}>{item.label}</Text>
                <Text style={styles.axisScoreLine}>
                  <Text style={{ color: '#1E3A8A' }}>{item.a}</Text>
                  <Text style={{ color: '#94A3B8' }}> / </Text>
                  <Text style={{ color: '#475569' }}>{item.b}</Text>
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* Footer */}
        <View style={styles.footer} wrap={false}>
          <View style={styles.footerRow}>
            <Text>PREPARED BY VERDICTGRID IC ENGINE V4.0</Text>
            <Text>SECURITY CLASSIFICATION: STRICTLY CONFIDENTIAL</Text>
          </View>
          <Text style={styles.disclaimer}>
            Disclaimer: This 1-page head-to-head comparison brief is generated autonomously by intelligence agents for institutional due diligence and internal analysis only. It does not constitute a public offer or financial solicitation.
          </Text>
        </View>
      </Page>
    </Document>
  );
}

// One-click PDF export with native "Save As" dialog (graceful fallback for Firefox/Safari)
export async function downloadComparePdf(props) {
  const blob = await pdf(<ComparePdfDocument {...props} />).toBlob();
  const safeA = String(props.dealA?.name || 'DealA').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '');
  const safeB = String(props.dealB?.name || 'DealB').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '');
  const fileName = `${safeA}-vs-${safeB}-IC-Comparison.pdf`;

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
      if (err?.name === 'AbortError') return;
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}