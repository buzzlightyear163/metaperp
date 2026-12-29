// The index maths. An index is a basket: a fixed number of units of each coin, reset every hour by market cap with a 40% cap.
export const CAP = 0.4, BASE = 100, STEP = 5, KEEP = 288, REBALANCE = 60;
export function weigh(caps) {
  const n = caps.length, cap = n === 2 ? 0.6 : Math.max(CAP, 1 / n), t = caps.reduce((a, b) => a + b, 0); if (!t) return caps.map(() => 1 / n);
  let w = caps.map(c => c / t); const fixed = new Set();
  for (let k = 0; k < n; k++) {
    const over = w.findIndex((x, i) => !fixed.has(i) && x > cap + 1e-12); if (over < 0) break;
    w.forEach((x, i) => x > cap + 1e-12 && fixed.add(i));
    const left = 1 - fixed.size * cap, open = caps.reduce((a, c, i) => a + (fixed.has(i) ? 0 : c), 0);
    w = w.map((x, i) => fixed.has(i) ? cap : open ? caps[i] / open * left : x);
  }
  return w;
}
// coins: [{mint, p, mc}] -> units per mint worth `level` in total
export const basket = (coins, level) => { const w = weigh(coins.map(c => c.mc)); return Object.fromEntries(coins.map((c, i) => [c.mint, level * w[i] / c.p])); };
export const value = (units, price) => Object.entries(units).reduce((n, [m, u]) => n + u * (price[m] || 0), 0);

// A price that jumps more than 4x in a minute has to show up twice before it counts.
export function accept(last, pend, mint, p) {
  const old = last[mint]; if (!p) return old;
  if (!old || (p < old * 4 && p > old / 4)) { delete pend[mint]; return last[mint] = p; }
  const seen = pend[mint]; if (seen && p < seen * 1.6 && p > seen / 1.6) { delete pend[mint]; return last[mint] = p; }
  pend[mint] = p; return old;
}
export function addPoint(candles, min, v) {
  const t = Math.floor(min / STEP) * STEP, l = candles.at(-1), r = +v.toPrecision(6);
  if (l && l[0] === t) { l[2] = Math.max(l[2], r); l[3] = Math.min(l[3], r); l[4] = r; }
  else { const o = l ? l[4] : r; candles.push([t, o, Math.max(o, r), Math.min(o, r), r]); }
  while (candles.length > KEEP) candles.shift();
  return candles;
}
// Rebuilds the hours before a listing from the coins' own candles, then scales it so the last value is 100.
// feeds: {mint: [[minute, close], ...]}, coins: [{mint, p, mc}]
export function backfill(coins, feeds, now) {
  const end = Math.floor(now / 6e4 / STEP) * STEP, start = end - 12 * 60, supply = Object.fromEntries(coins.map(c => [c.mint, c.mc / c.p]));
  const maps = coins.map(c => { const f = (feeds[c.mint] || []).slice(2); return { mint: c.mint, m: new Map(f), from: f[0]?.[0] ?? Infinity }; });
  const price = {}, out = []; let units = null, level = BASE, held = 0, at = 0;
  for (let t = start; t < end; t += STEP) {
    for (const f of maps) { const v = f.m.get(t); if (v > 0) price[f.mint] = v; }
    const live = maps.filter(f => price[f.mint] && f.from <= t); if (live.length < Math.min(2, coins.length)) continue;
    const o = level; if (units) level = value(units, price) || level;
    if (!units || live.length !== held || t - at >= REBALANCE) { units = basket(live.map(f => ({ mint: f.mint, p: price[f.mint], mc: price[f.mint] * supply[f.mint] })), level); held = live.length; at = t; }
    out.push([t, o, Math.max(o, level), Math.min(o, level), level]);
  }
  const k = BASE / level; return out.map(([t, ...v]) => [t, ...v.map(x => +(x * k).toPrecision(6))]);
}
