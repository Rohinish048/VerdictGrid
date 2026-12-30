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

export async function runRiskAssessor(idea, emitStep = () => {}) {
  const details = parsePitchDetails(idea);

  emitStep('planning', `Red-teaming the key risks for ${details.companyName}...`);
  await sleep(400);

  let { chunks, averageDistance } = await retrieveChunks(`${details.sector} regulatory compliance risks startup failures`, 'risk');
  let retrievedIds = chunks.map((c) => c.id);

  if (chunks.length === 0 || averageDistance > 0.75) {
    emitStep('fallback', 'Checking regulatory databases and startup failure mode patterns...');
    await sleep(500);
    const webResults = await searchTavilyFallback(`${details.sector} startup risks regulatory compliance failure modes 2026`);
    chunks = [...chunks, ...webResults];
    retrievedIds = chunks.map((c) => c.id);
  }

  emitStep('reasoning', `Scoring risk exposure and building a downside protection checklist...`);
  await sleep(600);

  const apiKey = process.env.GROQ_API_KEY;
  if (apiKey && apiKey.trim().length > 10) {
    try {
      const groq = new Groq({ apiKey });
      const contextStr = chunks.map((c) => ` ${c.text}`).join('\n\n');
      const verifiedMath = extractExactMetrics(idea);

      const reasoningResponse = await createGroqChatCompletion(groq, {
        messages: [
          {
            role: 'system',
            content: `You are the Chief Risk Officer and Red Team Partner at a top VC fund. Your job is to find what can go wrong — and be specific.

NEVER return a single summary paragraph. You MUST return 4-5 newline-separated bullets inside "finding", where each bullet:
- Starts with a bold label like **Regulatory & Data-Residency Risk:**, **Customer Concentration Risk:**, **Unit Economics & Deck-Math Risk:**, **Market / Competitive Risk:**, **Cash-Runway & Execution Risk:**
- Explicitly flags ANY pitch-disclosed red flags (e.g., >50% ARR concentration in 1–3 accounts, non-exclusive renewals, active DPDP/UAE/HIPAA/GDPR data-residency violations, negative gross margins, <6 months runway, or payback claims that contradict DETERMINISTIC VERIFIED MATH)
- References REAL regulatory frameworks, laws, or named examples of startups that failed due to similar risks
- Only cites specific fine amounts, shutdown dates, or enforcement penalties if they appear in the Risk Research Evidence below; otherwise describe the regulatory framework and compliance risk without inventing specific penalty figures
- Assigns a specific risk score from 1–10 for each risk category (1 = very low, 10 = critical)
- Recommends one concrete mitigation action investors should demand before wiring capital

Do NOT sanitize or soften risks to make the pitch look better.
Do NOT use internal IDs or source references in the output text.
${AGENT_JSON_SCHEMA_INSTRUCTION}`,
          },
          {
            role: 'user',
            content: `Startup: ${details.companyName}\nSector: ${details.sector}\nStage: ${details.stage}\nTarget Raise: ${details.targetRaise}\n\nFounder's Pitch:\n${idea}${verifiedMath}\n\nExternal Risk Research Evidence:\n${contextStr}`,
          },
        ],
        response_format: { type: 'json_object' },
        temperature: 0,
      });

      const parsed = JSON.parse(reasoningResponse.choices[0].message.content);
      return verifyGrounding(parsed, retrievedIds, chunks);
    } catch (err) {
      console.warn('[Risk Assessor Groq Fallback]:', err.message);
    }
  }

  const simulatedFinding = {
    finding: `**Live Model Unavailable:** Automated risk assessment could not reach the LLM for ${details.companyName} (${details.sector}).\n**Next Step:** Manually audit regulatory/data-residency compliance, customer concentration, and cash runway before making any investment decision.`,
    confidence: 'low',
    evidence: [],
    verdictTag: 'Needs Manual Review',
  };

  return verifyGrounding(simulatedFinding, []);
}