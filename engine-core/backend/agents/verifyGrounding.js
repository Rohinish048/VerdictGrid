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

  // Strip leaked internal chunk IDs, normalize literal escaped newlines (\n, \r),
  // and force newlines before inline bold section headings
  const sanitizedOutput =
    agentOutput && typeof agentOutput === 'object'
      ? {
          ...agentOutput,
          finding:
            typeof agentOutput.finding === 'string'
              ? agentOutput.finding
                  .replace(/\\n/g, '\n')
                  .replace(/\\r/g, '')
                  // Strip BOTH (tavily_...) and [tavily_...] / [chunk_...] /
                  .replace(/\s*[\(\[]\s*(?:tavily|chunk)_[a-zA-Z0-9_]+\s*[\)\]]/gi, '')
                  .replace(/\s*\]+\]/gi, '')
                  // Force a newline before inline bold section labels like "**Growth Rate:**"
                  .replace(
                    /\s+(?=\*\*(?:Market Size|Growth Rate|Customer Pain|Market Timing|Bottom Line|Direct Competitors|Key Differentiator|Moat|Incumbent Weakness|Why Customers Switch|Gross Margins|LTV\/CAC Ratio|Runway|Risk Flag|Raise Adequacy|Regulatory Risk|Hardware Supply-Chain Risk|Key-Person Risk|Market Adoption Risk|Financial\s*\/?\s*Cash-Runway Risk)[^*]*:\*\*)/gi,
                    '\n'
                  )
                  .replace(/\n{3,}/g, '\n\n')
                  .trim()
              : agentOutput.finding,
        }
      : agentOutput;

  if (!sanitizedOutput || !Array.isArray(sanitizedOutput.evidence)) {
    return {
      ...sanitizedOutput,
      confidence: sanitizedOutput?.confidence || 'medium',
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
      // Keep original confidence intact instead of slamming every agent to 'low' (5.0)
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