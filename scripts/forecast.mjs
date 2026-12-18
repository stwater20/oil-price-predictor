// Approximate the marginal increase in each CPC tier, not the official base price.
// https://vipmbr.cpc.com.tw/mbwebs/showpriceajust.aspx
export function forecast(prices, rawDelta) {
  const recent = prices.slice(-9);
  const current = recent.at(-1);
  if (!Number.isFinite(rawDelta) || !recent.length || recent.some(x=>!Number.isFinite(x) || x<=0))
    throw Error('Missing price data');
  let increase = rawDelta;
  if (increase > 0) {
    for (const threshold of [32.5,35,37.5]) {
      increase -= .25 * Math.max(0,current + rawDelta - Math.max(current,threshold));
    }
  }
  const unchanged = recent.slice(1).filter((v,i)=>v===recent[i]).length;
  // Only damp in a persistent flat-price regime. Retain the unadjusted signal for comparison.
  const weight = recent.length===9 && unchanged>=6 ? (8-unchanged)/8 : 1;
  const predDelta = +(increase*weight).toFixed(2);
  return { rawDelta, weight, unchanged, predDelta, predictedA95:Math.round((current+predDelta)*10)/10 };
}
