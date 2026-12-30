function coerceFindingToString(value) {
  if (!value) return '';
  if (typeof value === 'string') return value.trim();
  if (Array.isArray(value)) {
    return value
      .map((item) => (typeof item === 'string' ? item.trim() : JSON.stringify(item)))
      .filter(Boolean)
      .join('\n');
  }
  if (typeof value === 'object') {
    if (typeof value.finding === 'string') return value.finding.trim();
    if (typeof value.summary === 'string') return value.summary.trim();
    if (typeof value.analysis === 'string') return value.analysis.trim();
    return Object.entries(value)
      .map(([k, v]) => `**${k}:** ${typeof v === 'string' ? v : JSON.stringify(v)}`)
      .join('\n');
  }
  return String(value).trim();
}

export function verifyGrounding(agentOutput, validRetrievedIds = [], chunks = []) {
  // Build verified clickable sources directly from real retrieved chunks (Tavily / Chroma)
  const seenUrls = new Set();
  const sources = [];
  if (Array.isArray(chunks)) {
    for (const c of chunks) {
      const rawUrl = c?.url || c?.source || c?.metadata?.url || c?.metadata?.source || '';
      if (typeof rawUrl !== 'string') continue;
      const cleanUrl = rawUrl.trim();
      if (!/^https?:\/\//i.test(cleanUrl) || seenUrls.has(cleanUrl)) continue;
      seenUrls.add(cleanUrl);
      let label = c?.title || c?.metadata?.title || '';
      if (!label) {
        try {
          label = new URL(cleanUrl).hostname.replace(/^www\./, '');
        } catch {
          label = cleanUrl;
        }
      }
      if (label && label.length > 28) {
        label = label.slice(0, 25).trim() + '…';
      }
      sources.push({ url: cleanUrl, label, verified: true });
    }
  }

  // Coerce finding text from any shape Groq might return (string, array, nested object, summary/analysis)
  const rawFinding =
    agentOutput && typeof agentOutput === 'object'
      ? coerceFindingToString(
          agentOutput.finding ?? agentOutput.analysis ?? agentOutput.summary ?? agentOutput.bullets
        )
      : '';

  if (!rawFinding) {
    console.warn('[verifyGrounding] Empty finding returned by model:', JSON.stringify(agentOutput));
  }

  const cleanedFinding = rawFinding
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s*[\(\[]\s*(?:tavily|chunk)_[a-zA-Z0-9_]+\s*[\)\]]/gi, '')
    .replace(/\s*【[^】]*】/g, '')
    .replace(/\s*［\s*］/g, '')
    .replace(/\s*\[\s*\]/g, '')
    .replace(/\s*\(\s*\)/g, '')
    .replace(/\s*\{\s*\}/g, '')
    .replace(/\s*\[?\d*†[^\s\]】)]*[\]】)]?/g, '')
    .replace(/\s*\]+\]/gi, '')
    // Ensure any inline bold bullet label starts on its own line
    .replace(/(?<=[^\n])\s+(?=\*\*[A-Z][^*\n]{2,55}:\*\*)/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([.,;:!?])/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  // Keep clean human-readable evidence strings while stripping raw internal chunk/tavily IDs
  const cleanEvidence = Array.isArray(agentOutput?.evidence)
    ? agentOutput.evidence
        .map((e) => String(e || '').trim())
        .filter((e) => e.length > 0 && !/^(?:tavily|chunk)_[a-zA-Z0-9_]+$/i.test(e))
    : [];

  const sanitizedOutput =
    agentOutput && typeof agentOutput === 'object'
      ? {
          ...agentOutput,
          finding: cleanedFinding,
          evidence: cleanEvidence,
          verdictTag: agentOutput.verdictTag || 'Cautiously Optimistic',
          confidence: agentOutput.confidence || 'medium',
        }
      : {
          finding: cleanedFinding,
          evidence: [],
          verdictTag: 'Cautiously Optimistic',
          confidence: 'medium',
        };

  return {
    ...sanitizedOutput,
    groundingFailed: !cleanedFinding,
    sources,
  };
}