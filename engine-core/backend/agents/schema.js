export const AGENT_JSON_SCHEMA_INSTRUCTION = `
You must reply ONLY in valid JSON matching this exact structure. Do NOT include any markdown, code fences, or explanation outside the JSON.
CRITICAL CURRENCY & UNIT RULE: Always preserve the exact original currency symbols and units from the founder's pitch verbatim (e.g., if the pitch uses ₹, Cr, or L, keep ₹, Cr, or L — never convert ₹ to $ or vice versa unless the pitch itself states the converted figure).
{
  "finding": "A direct, plain-English analysis written in 3-5 bullet points. Each bullet must start with a bold label (e.g., **Market Size:**) followed by a specific, real-world fact or data point. Use actual company names, real percentage figures, and named industry reports where possible. Avoid vague claims. Write as if explaining to a smart non-technical founder.",
  "confidence": "high",
  "evidence": ["Source label 1", "Source label 2"],
  "verdictTag": "One of: Strong Positive | Cautiously Optimistic | High Risk | Critical Flaw"
}
`;

export const SYNTHESIZER_JSON_SCHEMA_INSTRUCTION = `
You must reply ONLY in valid JSON matching this exact structure. Do NOT include any markdown, code fences, or explanation outside the JSON.
CRITICAL CURRENCY & UNIT RULE: Always preserve the exact original currency symbols and units from the founder's pitch and agent findings verbatim (e.g., keep ₹, $, Cr, L, M, K exactly as stated — never convert currencies). Keep all figures (runway, margins, target raise, valuation) strictly consistent with the agent findings and DETERMINISTIC VERIFIED MATH provided.
{
  "debatePoints": [
    {
      "topic": "Short title of the consensus or conflict (e.g. 'Revenue Model Viability')",
      "agreement": true,
      "agentsInvolved": ["market", "financial"],
      "note": "One specific, actionable sentence summarizing what agents agreed or disagreed on — include real numbers or named factors."
    }
  ],
  "subScores": {
    "market": "<number 1.0 to 9.5>",
    "moat": "<number 1.0 to 9.5>",
    "unitEconomics": "<number 1.0 to 9.5>",
    "riskSafety": "<number 1.0 to 9.5>"
  },
  "verdict": {
    "recommendation": "Invest / Invest — Conditional / Hold — More Diligence / Pass",
    "reasoning": "3-5 sentences of plain-English executive summary. Reference specific agent findings (market size, margins, risks). Give a clear action for investors. Avoid jargon.",
    "cardSummary": "2 punchy sentences (220-260 chars) summarizing stage, product, key metrics, and raise."
  }
}
`;