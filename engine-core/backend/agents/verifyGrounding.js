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
    .replace(
      /\s+(?=\*\*(?:Market Size|Growth Rate|Customer Pain|Market Timing|Bottom Line|Direct Competitors|Key Differentiator|Moat|Incumbent Weakness|Why Customers Switch|Gross Margins|LTV\/CAC Ratio|Runway|Risk Flag|Raise Adequacy|Regulatory Risk|Hardware Supply-Chain Risk|Key-Person Risk|Market Adoption Risk|Financial\s*\/?\s*Cash-Runway Risk)[^*]*:\*\*)/gi,
      '\n'
    )
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([.,;:!?])/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const sanitizedOutput =
    agentOutput && typeof agentOutput === 'object'
      ? {
          ...agentOutput,
          finding: cleanedFinding,
          verdictTag: agentOutput.verdictTag || 'Cautiously Optimistic',
          confidence: agentOutput.confidence || 'medium',
        }
      : {
          finding: cleanedFinding,
          verdictTag: 'Cautiously Optimistic',
          confidence: 'medium',
          evidence: [],
        };

  if (!Array.isArray(sanitizedOutput.evidence)) {
    return {
      ...sanitizedOutput,
      groundingFailed: true,
      sources,
    };
  }

  const validSet = new Set(validRetrievedIds);
  const ungrounded = sanitizedOutput.evidence.filter((id) => !validSet.has(id));

  if (ungrounded.length > 0 && validRetrievedIds.length > 0) {
    console.warn(`[Grounding Warning] Hallucinated IDs detected: ${ungrounded.join(', ')}`);
    return {
      ...sanitizedOutput,
      groundingFailed: true,
      evidence: sanitizedOutput.evidence.filter((id) => validSet.has(id)),
      sources,
    };
  }

  return {
    ...sanitizedOutput,
    groundingFailed: false,
    sources,
  };
}