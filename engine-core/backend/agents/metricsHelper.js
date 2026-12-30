// backend/agents/metricsHelper.js
function parseMoneyToBase(amountStr, unitStr = '', currency = 'INR') {
  const n = parseFloat(String(amountStr).replace(/,/g, ''));
  if (!Number.isFinite(n)) return null;
  const u = String(unitStr || '').toLowerCase().trim();
  if (currency === 'INR') {
    if (u === 'cr' || u === 'crore' || u === 'crores') return n * 1e7;
    if (u === 'l' || u === 'lac' || u === 'lakh' || u === 'lakhs') return n * 1e5;
    if (u === 'k') return n * 1e3;
    return n;
  }
  if (u === 'b' || u === 'bn' || u === 'billion') return n * 1e9;
  if (u === 'm' || u === 'mn' || u === 'million') return n * 1e6;
  if (u === 'k') return n * 1e3;
  return n;
}

export function extractExactMetrics(idea = '') {
  const text = String(idea || '');
  const isINR = /₹|\binr\b|\bcr\b|\blakh/i.test(text);
  const currency = isINR ? 'INR' : /€|\beur\b/i.test(text) ? 'EUR' : 'USD';
  const sym = currency === 'INR' ? '₹' : currency === 'EUR' ? '€' : '$';

  const arrMatch = text.match(/(?:₹|\$|€)\s*([\d,.]+)\s*(Cr|crores?|L|lakhs?|M|K|B)?\s*ARR/i);
  const valMatch = text.match(/(?:₹|\$|€)\s*([\d,.]+)\s*(Cr|crores?|L|lakhs?|M|K|B)?\s*(?:pre-money|valuation|cap)/i);
  const customersMatch = text.match(
    /(\d[\d,]*)\s+(?:paying\s+|active\s+)?(?:shippers|customers|clients|enterprises|accounts|finance\s+teams|teams|merchants|brands)/i
  );

  // Matches both "82% software gross margins", "-14% gross margin", and "gross margins are 86%"
  const gmMatch =
    text.match(/(-?[\d.]+)\s*%\s*(?:software\s+|net\s+|blended\s+)?gross\s*margins?/i) ||
    text.match(/gross\s*margins?(?:\s+(?:is|are|of|at|=|:))?\s*(-?[\d.]+)\s*%/i);

  // Matches both "0.7% monthly logo churn" and "monthly logo churn is 0.7%"
  const churnMatch =
    text.match(/([\d.]+)\s*%\s*monthly\s*(?:logo\s+|customer\s+)?churn/i) ||
    text.match(/monthly\s*(?:logo\s+|customer\s+)?churn(?:\s+(?:is|of|at|=|:))?\s*([\d.]+)\s*%/i);

  // Matches both "$42K blended CAC" and "Blended CAC is $42K"
  const cacMatch =
    text.match(/(?:₹|\$|€)\s*([\d,.]+)\s*(Cr|L|lakhs?|M|K)?\s*(?:blended\s+)?\bCAC\b/i) ||
    text.match(/(?:blended\s+)?\bCAC\b(?:\s+(?:is|of|at|=|:|around|approx\.?))?\s*(?:₹|\$|€)\s*([\d,.]+)\s*(Cr|L|lakhs?|M|K)?/i);

  // Matches explicit ACV (e.g., "average annual contract value (ACV) across smaller clinics is $14K" or "$14K ACV")
  const acvMatch =
    text.match(/(?:₹|\$|€)\s*([\d,.]+)\s*(Cr|crores?|L|lakhs?|M|K)?\s*(?:average\s+)?(?:annual\s+contract\s+value|\bACV\b)/i) ||
    text.match(/(?:annual\s+contract\s+value|\bACV\b)[^.\n;]{0,50}?(?:₹|\$|€)\s*([\d,.]+)\s*(Cr|crores?|L|lakhs?|M|K)?/i);

  const arr = arrMatch ? parseMoneyToBase(arrMatch[1], arrMatch[2], currency) : null;
  const preMoney = valMatch ? parseMoneyToBase(valMatch[1], valMatch[2], currency) : null;
  const customers = customersMatch ? parseInt(customersMatch[1].replace(/,/g, ''), 10) : null;
  const gm = gmMatch ? parseFloat(gmMatch[1]) / 100 : null;
  const monthlyChurn = churnMatch ? parseFloat(churnMatch[1]) / 100 : null;
  const cac = cacMatch ? parseMoneyToBase(cacMatch[1], cacMatch[2], currency) : null;
  const explicitAcv = acvMatch ? parseMoneyToBase(acvMatch[1], acvMatch[2], currency) : null;

  const lines = [];

  if (arr && preMoney) {
    lines.push(
      `- Exact Pre-Money / ARR Multiple: ${(preMoney / arr).toFixed(1)}x (MUST use this exact number, do NOT recalculate)`
    );
  }

  if (gm !== null && gm <= 0) {
    lines.push(
      `- Negative Gross Margin (${(gm * 100).toFixed(1)}%): Company loses money on every unit/order; unit economics are structurally broken.`
    );
  }

  const acv = explicitAcv || (arr && customers && customers > 0 ? arr / customers : null);
  const acvLabel = explicitAcv ? 'Stated ACV' : 'Implied ACV per customer';

  if (acv && acv > 0) {
    const mrrPerCust = acv / 12;
    lines.push(
      `- ${acvLabel}: ${sym}${Math.round(acv).toLocaleString()} (${sym}${Math.round(mrrPerCust).toLocaleString()}/mo MRR)`
    );

    if (gm && gm > 0) {
      const monthlyGP = mrrPerCust * gm;
      lines.push(`- Monthly Gross Profit per customer: ${sym}${Math.round(monthlyGP).toLocaleString()}`);

      if (cac && monthlyGP > 0) {
        const paybackMonths = cac / monthlyGP;
        lines.push(
          `- Recalculated CAC Payback: ${paybackMonths.toFixed(1)} months (MUST use this exact figure — flag any founder deck claim that contradicts it)`
        );
      }

      if (monthlyChurn && monthlyChurn > 0) {
        const ltv = monthlyGP / monthlyChurn;
        lines.push(`- Implied LTV: ${sym}${Math.round(ltv).toLocaleString()}`);
        if (cac && cac > 0) {
          lines.push(`- Implied LTV/CAC: ${(ltv / cac).toFixed(1)}x (MUST use this exact figure)`);
        }
      }
    }
  }

  if (lines.length === 0) return '';
  return `\n\nDETERMINISTIC VERIFIED MATH (use these exact figures for the startup — NEVER pull another company's LTV/CAC or payback from benchmarks/RAG):\n${lines.join('\n')}`;
}