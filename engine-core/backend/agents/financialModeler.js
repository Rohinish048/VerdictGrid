import Groq from 'groq-sdk';
import { createGroqChatCompletion } from '../config/models.js';
import { retrieveChunks } from '../rag/retrieve.js';
import { searchTavilyFallback } from '../rag/tavilyFallback.js';
import { AGENT_JSON_SCHEMA_INSTRUCTION } from './schema.js';
import { verifyGrounding } from './verifyGrounding.js';
import { parsePitchDetails } from './parsePitchDetails.js';
import { extractExactMetrics } from './metricsHelper.js';
import dotenv from 'dotenv';
dotenv.config();

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function runFinancialModeler(idea, emitStep = () => {}) {
  const details = parsePitchDetails(idea);

  emitStep('planning', `Stress-testing the business model and unit economics for ${details.companyName}...`);
  await sleep(400);

  let { chunks, averageDistance } = await retrieveChunks(`${details.sector} gross margin unit economics benchmark`, 'financial');
  let retrievedIds = chunks.map((c) => c.id);

  if (chunks.length === 0 || averageDistance > 0.75) {
    emitStep('fallback', 'Pulling industry financial benchmarks and comparable company data...');
    await sleep(500);
    const webResults = await searchTavilyFallback(`${details.sector} startup gross margin LTV CAC payback period benchmark 2026`);
    chunks = [...chunks, ...webResults];
    retrievedIds = chunks.map((c) => c.id);
  }

  emitStep('reasoning', `Modeling revenue trajectory and runway sensitivity...`);
  await sleep(600);

  const apiKey = process.env.GROQ_API_KEY;
  if (apiKey && apiKey.trim().length > 10) {
    try {
      const groq = new Groq({ apiKey });
      const contextStr = chunks.map((c) => ` ${c.text}`).join('\n\n');
      const verifiedMath = extractExactMetrics(idea);

      const response = await createGroqChatCompletion(groq, {
        messages: [
          {
            role: 'system',
            content: `You are a Principal Financial Modeler at a leading VC fund. Evaluate this startup's financial model rigorously.

STRICT DATA ISOLATION RULES (CRITICAL):
- The startup's own numbers come EXCLUSIVELY from "Founder's Pitch" and "DETERMINISTIC VERIFIED MATH".
- "External Industry Benchmarks" are ONLY for sector comparison. NEVER attribute any LTV/CAC, payback period, margin, churn, or revenue figure from External Industry Benchmarks to ${details.companyName}, and NEVER call external benchmarks "internal data".
- If a startup metric (e.g., LTV/CAC or churn) is not in the Founder's Pitch or DETERMINISTIC VERIFIED MATH, explicitly say "Not disclosed in pitch" instead of borrowing a benchmark number.
- If a DETERMINISTIC VERIFIED MATH block is provided, you MUST use those exact figures and must NOT invent or approximate your own division.
- If the founder's deck claim (e.g., "9-month payback") contradicts the recalculated CAC payback in DETERMINISTIC VERIFIED MATH, explicitly call out the discrepancy as a red flag.

Write your finding as 4-5 bullet points. Each bullet MUST:
- Start with a bold label like **Gross Margins:**, **CAC Payback & LTV/CAC:**, **Valuation Multiple:**, **Runway & Raise:**, **Risk Flag:**
- Compare the startup's actual pitch numbers against real industry benchmarks from External Industry Benchmarks
- Explain what the numbers mean in plain English
- Specifically address the requested raise of ${details.targetRaise} — is it enough to reach the next milestone?

Do NOT use internal IDs or source references in the output text.
${AGENT_JSON_SCHEMA_INSTRUCTION}`,
          },
          {
            role: 'user',
            content: `Startup: ${details.companyName}\nSector: ${details.sector}\nTarget Raise: ${details.targetRaise}\nStage: ${details.stage}\n\nFounder's Pitch:\n${idea}${verifiedMath}\n\nExternal Industry Benchmarks (FOR COMPARISON ONLY — NOT ${details.companyName}'s OWN DATA):\n${contextStr}`,
          },
        ],
        response_format: { type: 'json_object' },
        temperature: 0,
      });

      const parsed = JSON.parse(response.choices[0].message.content);
      return verifyGrounding(parsed, retrievedIds, chunks);
    } catch (err) {
      console.warn('[Financial Modeler Groq Fallback]:', err.message);
    }
  }

  const verifiedMath = extractExactMetrics(idea);
  const simulatedFinding = {
    finding: `**Live Model Unavailable:** Automated financial modeling could not reach the LLM for ${details.companyName} (${details.stage}, ${details.sector}).\n**Target Raise:** Stated raise is ${details.targetRaise}. Verify burn rate, gross margins, and 18-month runway directly from the founder's data room.\n${verifiedMath ? `**Verified Pitch Math:** ${verifiedMath.replace(/\n+/g, ' ').trim()}` : '**Unit Economics:** Audit CAC payback, gross margin, and customer retention directly before term-sheet issuance.'}`,
    confidence: 'low',
    evidence: [],
    verdictTag: 'Needs Manual Review',
  };

  return verifyGrounding(simulatedFinding, []);
}