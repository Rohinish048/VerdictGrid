export function parsePitchDetails(rawText = '') {
  if (!rawText || typeof rawText !== 'string') {
    return {
      companyName: 'Startup Case',
      stage: 'Seed / Series A',
      targetRaise: 'Not specified',
      sector: 'Technology & Software',
      cleanSummary: 'Early-stage venture opportunity under diligence review.',
    };
  }

  const text = rawText.trim();
  const nextLabel = '(?=\\s+(?:Company|Startup|Name|Stage|Round|Sector|Industry|Category|Target\\s+Raise|Raise):|\\r|\\n|$)';

  // Extract Company Name
  let companyName = 'Startup Venture';
  const explicitMatch = text.match(new RegExp(`(?:Company|Startup|Name):\\s*([^,\\r\\n]+?)${nextLabel}`, 'i'));
  const calledMatch = text.match(/\b(?:called|named)\s+([A-Z][A-Za-z0-9.\s&-]{1,32}?)(?=[:.,\n]|$)/i);

  if (explicitMatch?.[1]) {
    companyName = explicitMatch[1].trim();
  } else if (calledMatch?.[1]) {
    companyName = calledMatch[1].trim();
  } else {
    const firstLine = text.split('\n')[0].trim();
    if (firstLine.length > 3 && firstLine.length < 50 && !firstLine.includes('.')) {
      companyName = firstLine.replace(/^(Company|Startup|Name):\s*/i, '').trim();
    } else {
      companyName = text.slice(0, 32).split(/[\n,.]/)[0].trim() || 'Startup Venture';
    }
  }

  // Extract Stage (strip trailing raise/valuation parentheticals like "($6.0M at $38M pre-money)")
  let stage = 'Seed / Series A';
  const stageMatch = text.match(new RegExp(`(?:Stage|Round):\\s*([^\\r\\n]+?)${nextLabel}`, 'i'));
  if (stageMatch?.[1]) {
    stage = stageMatch[1].split(/\s*\(|\s+at\s+/i)[0].trim();
  } else if (/pre[-\s]?seed/i.test(text)) {
    stage = 'Pre-Seed';
  } else if (/series\s+[a-d]/i.test(text)) {
    const s = text.match(/series\s+[a-d]/i);
    stage = s ? s[0].replace(/\b\w/g, (c) => c.toUpperCase()) : 'Series A';
  } else if (/\bseed\b/i.test(text)) {
    stage = 'Seed Round';
  }

  // Extract Target Raise (prioritizes explicit Raise label, Stage parenthetical, and "raising X" before generic currency)
  let targetRaise = 'Not specified';
  const explicitRaiseMatch = text.match(new RegExp(`(?:Target\\s+)?Raise\\s*:\\s*([^\\r\\n]+?)${nextLabel}`, 'i'));
  const stageParenRaiseMatch = text.match(
    /(?:Pre[-\s]?Seed|Seed|Series\s+[A-D])\s*\(\s*([$₹€]\s*[0-9.,]+\s*(?:M|K|B|Cr|L|million|crore|lakhs?)?)/i
  );
  const raisingMatch = text.match(
    /rais(?:ing|e)\s+(?:[$₹€]|USD|INR|EUR)?\s*([0-9.,]+\s*(?:M|K|B|Cr|L|million|crore|lakhs?)?)/i
  );
  const currencyMatch = text.match(/(?:[$₹€]\s*[0-9.,]+\s*(?:M|K|B|Cr|L|million|crore|lakhs?)?)/i);

  if (explicitRaiseMatch?.[1]) {
    targetRaise = explicitRaiseMatch[1].split(/\s+(?:at|pre-money|valuation)\b|\(/i)[0].trim();
  } else if (stageParenRaiseMatch?.[1]) {
    targetRaise = stageParenRaiseMatch[1].trim();
  } else if (raisingMatch?.[0]) {
    targetRaise = raisingMatch[0].replace(/rais(?:ing|e)\s+/i, '').trim();
  } else if (currencyMatch?.[0]) {
    targetRaise = currencyMatch[0].trim();
  }

  // Extract Sector
  let sector = 'Technology & Software';
  const sectorMatch = text.match(new RegExp(`(?:Sector|Industry|Category):\\s*([^\\r\\n]+?)${nextLabel}`, 'i'));
  if (sectorMatch?.[1]) {
    sector = sectorMatch[1].trim();
  } else if (/climate|solar|battery|energy|carbon|green|sustainability/i.test(text)) {
    sector = 'Climate Tech & Energy';
  } else if (/health|ehr|hipaa|medical|clinical/i.test(text)) {
    sector = 'Healthcare & AI Medicine';
  } else if (/supply chain|logistics|freight|fleet/i.test(text)) {
    sector = 'Supply Chain & Fleet Intelligence';
  } else if (/crypto|identity|zero-knowledge|kyc|web3/i.test(text)) {
    sector = 'Identity & Compliance';
  } else if (/gpu|compute|cloud|infrastructure/i.test(text)) {
    sector = 'AI Infrastructure & Cloud';
  } else if (/fintech|payment|fx|treasury|bank|gst|invoice/i.test(text)) {
    sector = 'Fintech & Payments';
  } else if (/edtech|learning|education/i.test(text)) {
    sector = 'EdTech & Learning';
  } else if (/saas|software|b2b/i.test(text)) {
    sector = 'B2B SaaS';
  }

  // Clean full summary (no truncation)
  const cleanSummary = text.replace(/^(Company|Stage|Sector|Target Raise):[^\n]*\n?/gim, '').trim();

  return {
    companyName,
    stage,
    targetRaise,
    sector,
    cleanSummary,
  };
}