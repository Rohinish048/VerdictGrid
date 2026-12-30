import mongoose from 'mongoose';

const SourceSubSchema = new mongoose.Schema(
  {
    id: { type: String, default: '' },
    agent: { type: String, default: '' },
    url: { type: String, required: true },
    label: { type: String, default: '' },
    verified: { type: Boolean, default: true },
  },
  { _id: false }
);

const FindingSubSchema = new mongoose.Schema(
  {
    finding: { type: String, default: '' },
    confidence: { type: String, enum: ['high', 'medium', 'low'], default: 'medium' },
    evidence: [{ type: String }],
    verdictTag: { type: String, default: 'Neutral' },
    traceability: { type: String, enum: ['verified', 'unverified'], default: 'unverified' },
    groundingFailed: { type: Boolean, default: false },
    sources: { type: [SourceSubSchema], default: [] },
  },
  { _id: false }
);

const SubScoresSchema = new mongoose.Schema(
  {
    market: { type: Number, min: 0, max: 10, default: null },
    moat: { type: Number, min: 0, max: 10, default: null },
    unitEconomics: { type: Number, min: 0, max: 10, default: null },
    riskSafety: { type: Number, min: 0, max: 10, default: null },
  },
  { _id: false }
);

const RiskFlagsSchema = new mongoose.Schema(
  {
    hasSevereConcentration: { type: Boolean, default: false },
    hasActiveRegulatoryBreach: { type: Boolean, default: false },
    hasImminentInsolvency: { type: Boolean, default: false },
    hasNegativeGrossMargin: { type: Boolean, default: false },
    hasMisleadingDeckMath: { type: Boolean, default: false },
    hasSteepValuation: { type: Boolean, default: false },
  },
  { _id: false }
);

const CaseSchema = new mongoose.Schema(
  {
    userId: { type: String, default: null, index: true }, // tracks which user ran this analysis
    idea: { type: String, required: true },
    startupName: { type: String, default: null },
    sector: { type: String, default: null },
    stage: { type: String, default: null },
    targetRaise: { type: String, default: null },
    score: { type: Number, min: 0, max: 10, default: null },
    status: {
      type: String,
      enum: ['pending', 'running', 'done', 'failed'],
      default: 'pending',
    },
    findings: {
      market: { type: FindingSubSchema, default: () => ({}) },
      competitor: { type: FindingSubSchema, default: () => ({}) },
      financial: { type: FindingSubSchema, default: () => ({}) },
      risk: { type: FindingSubSchema, default: () => ({}) },
    },
    sources: { type: [SourceSubSchema], default: [] },
    debatePoints: [
      {
        topic: String,
        agreement: Boolean,
        agentsInvolved: [String],
        note: String,
      },
    ],
    verdict: {
      score: { type: Number, min: 0, max: 10, default: null },
      subScores: { type: SubScoresSchema, default: null },
      riskFlags: { type: RiskFlagsSchema, default: null },
      recommendation: { type: String, default: null },
      reasoning: { type: String, default: null },
      cardSummary: { type: String, default: null },
    },
    metrics: {
      retrievalRelevanceAvg: Number,
      fallbackRate: Number,
      latencyMs: Number,
      sourcesCount: Number,
    },
  },
  { timestamps: true }
);

CaseSchema.index({ userId: 1, createdAt: -1 });

export default mongoose.models.Case || mongoose.model('Case', CaseSchema);