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
  const customersMatch = text.match(/(\d[\d,]*)\s+(?:paying\s+)?(?:shippers|customers|clients|enterprises|accounts)/i);
  const gmMatch = text.match(/([\d.]+)\s*%\s*gross\s*margin/i);
  const churnMatch = text.match(/([\d.]+)\s*%\s*monthly\s*(?:logo\s*)?churn/i);
  const cacMatch = text.match(/(?:₹|\$|€)\s*([\d,.]+)\s*(Cr|L|lakhs?|M|K)?\s*(?:blended\s*)?CAC/i);

  const arr = arrMatch ? parseMoneyToBase(arrMatch[1], arrMatch[2], currency) : null;
  const preMoney = valMatch ? parseMoneyToBase(valMatch[1], valMatch[2], currency) : null;
  const customers = customersMatch ? parseInt(customersMatch[1].replace(/,/g, ''), 10) : null;
  const gm = gmMatch ? parseFloat(gmMatch[1]) / 100 : null;
  const monthlyChurn = churnMatch ? parseFloat(churnMatch[1]) / 100 : null;
  const cac = cacMatch ? parseMoneyToBase(cacMatch[1], cacMatch[2], currency) : null;

  const lines = [];
  if (arr && preMoney) {
    lines.push(`- Exact Pre-Money / ARR Multiple: ${(preMoney / arr).toFixed(1)}x (MUST use this exact number, do NOT recalculate)`);
  }
  if (arr && customers && customers > 0) {
    const acv = arr / customers;
    const mrrPerCust = acv / 12;
    lines.push(`- Implied ACV per customer: ${sym}${Math.round(acv).toLocaleString()} (${sym}${Math.round(mrrPerCust).toLocaleString()}/mo MRR)`);
    if (gm) {
      const monthlyGP = mrrPerCust * gm;
      lines.push(`- Monthly Gross Profit per customer: ${sym}${Math.round(monthlyGP).toLocaleString()}`);
      if (cac) {
        lines.push(`- Recalculated CAC Payback: ${(cac / monthlyGP).toFixed(1)} months`);
      }
      if (monthlyChurn && monthlyChurn > 0) {
        const ltv = monthlyGP / monthlyChurn;
        lines.push(`- Implied LTV: ${sym}${Math.round(ltv).toLocaleString()}`);
        if (cac) {
          lines.push(`- Implied LTV/CAC: ${(ltv / cac).toFixed(1)}x`);
        }
      }
    }
  }

  if (lines.length === 0) return '';
  return `\n\nDETERMINISTIC VERIFIED MATH (use these exact figures — do NOT invent or approximate your own division):\n${lines.join('\n')}`;
}