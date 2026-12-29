// Every price here is a market cap. Supply does not change, so it moves exactly like the price and is comparable between sources.
import { collect } from "./collect.js";
import { findMetas } from "./metas.js";
import { RUDE, fakeCap, isSelfMade, wash } from "./group.js";
import { read, write } from "./store.js";
import { settleBoard } from "./board.js";
import { pending, clear } from "./queue.js";
import { basket, value, accept, addPoint, backfill, weigh, REBALANCE, BASE } from "./index.js";
const MAX = 14, QUIET = 180, get = async u => { try { const r = await fetch(u, { signal: AbortSignal.timeout(7000), headers: { accept: "application/json" } }); return r.ok ? await r.json() : (console.warn(r.status, u.slice(0, 80)), null); } catch (e) { console.warn(e.name, u.slice(0, 80)); return null; } };

// DexScreener answers with at most about 30 pairs per call, and a busy coin has many, so packs are small and a coin that is left out is asked for alone.
export async function quotes(mints) {
  const out = {}, take = l => { for (const q of l || []) {
    const m = q.baseToken?.address, p = q.marketCap || q.fdv || 0, liq = q.liquidity?.usd || 0; if (!m || !(p > 0)) continue;
    const o = out[m] ||= { p, liq: -1, mc: 0, v24: 0 }; o.v24 += q.volume?.h24 || 0;
    if (liq > o.liq) Object.assign(o, { p, liq, mc: p, h1: q.priceChange?.h1 ?? null });
  } };
  const ask = async packs => { for (let i = 0; i < packs.length; i += 10) (await Promise.all(packs.slice(i, i + 10).map(p => get(`https://api.dexscreener.com/tokens/v1/solana/${p.join(",")}`)))).forEach(take); };
  const packs = []; for (let i = 0; i < mints.length; i += 6) packs.push(mints.slice(i, i + 6));
  await ask(packs); await ask(mints.filter(m => !out[m]).slice(0, 30).map(m => [m]));
  return out;
}
const chart = async (m, now) => { const d = await get(`https://datapi.jup.ag/v2/charts/${m}?interval=5_MINUTE&to=${now}&candles=150&type=price&quote=usd`); return (d?.candles || []).map(c => [Math.round(c.time / 60), c.close]); };
// Living coins only: a real market cap, real volume, not in free fall, and at most two that share a name.
const FLOOR = 8e3, SIZE = 1e5, TURNOVER = 1e5, WEAK = 5e4;
const pickCoins = (list, q) => list.filter(c => q[c.mint]?.p && q[c.mint].mc >= FLOOR && q[c.mint].v24 >= 1e4 && !(q[c.mint].h1 < -75)).sort((a, b) => q[b.mint].v24 - q[a.mint].v24).filter((c, i, l) => l.slice(0, i).filter(x => x.name.toLowerCase() === c.name.toLowerCase()).length < 2).slice(0, 10).map(c => ({ mint: c.mint, name: c.name, sym: c.sym, icon: c.icon, p: q[c.mint].p, mc: q[c.mint].mc, k: Math.max(1, q[c.mint].v24) }));
const slim = (c, w, q) => ({ mint: c.mint, name: c.name.slice(0, 40), sym: c.sym.slice(0, 16), icon: c.icon, w: +(w * 100).toFixed(1), mc: Math.round(q?.mc || c.mc), v24: Math.round(q?.v24 || 0), h1: q?.h1 ?? null });

export async function tick(old, found, now, fetchQuotes = quotes, fetchChart = chart, coins = []) {
  const min = Math.floor(now / 6e4), byId = new Map(found.map(m => [m.id, m])), live = old.metas || [], closed = (old.closed || []).filter(c => min - c.t < 7 * 1440);
  const fresh = found.filter(m => !live.some(l => l.id === m.id)).slice(0, 16), mints = new Set();
  live.forEach(m => { Object.keys(m.units).forEach(x => mints.add(x)); byId.get(m.id)?.coins.forEach(c => mints.add(c.mint)); }); fresh.forEach(m => m.coins.forEach(c => mints.add(c.mint)));
  const q = await fetchQuotes([...mints]), metas = [], miss = [...mints].filter(m => !q[m]).length, backup = new Map(coins.map(c => [c.mint, c]));
  for (const m of mints) { const c = !q[m] && backup.get(m); if (c?.mcap > 0) q[m] = { p: c.mcap, mc: c.mcap, v24: c.v24h, h1: c.p1h ?? null }; }
  for (const m of live) {
    const f = byId.get(m.id); m.pend ||= {};
    for (const x of Object.keys(m.units)) accept(m.last, m.pend, x, q[x]?.p);
    m.level = value(m.units, m.last) || m.level; addPoint(m.candles, min, m.level);
    if (f) { Object.assign(m, { quiet: 0, count: f.count, v1h: f.v1h, v24h: f.v24h, new1h: f.new1h }); } else { m.quiet = (m.quiet || 0) + 1; }
    const c = f ? pickCoins(f.coins, q) : [];
    if (min - m.reb >= REBALANCE && c.length >= 2 && !Object.keys(m.pend).length) { m.units = basket(c, m.level); m.last = Object.fromEntries(c.map(x => [x.mint, x.p])); m.info = c; m.reb = min; }
    const tot = m.level || 1; m.coins = m.info.map(x => slim(x, m.units[x.mint] * m.last[x.mint] / tot, q[x.mint])).sort((a, b) => b.w - a.w);
    m.weak = m.info.reduce((n, x) => n + (q[x.mint]?.mc ?? m.last[x.mint] ?? 0), 0) < WEAK ? (m.weak || 0) + 1 : 0;
    if (m.quiet >= QUIET || m.weak >= 15 || m.level < 1) closed.push({ id: m.id, listed: m.listed, label: m.label, level: +m.level.toPrecision(6), t: min }); else metas.push(m);
  }
  const room = fresh.slice(0, Math.max(0, MAX - metas.length));
  for (const f of room) {
    const c = pickCoins(f.coins, q); if (c.length < 2 || c.reduce((n, x) => n + x.mc, 0) < SIZE || c.reduce((n, x) => n + x.k, 0) < TURNOVER) continue;
    const feeds = Object.fromEntries(await Promise.all(c.map(async x => [x.mint, await fetchChart(x.mint, now)]))), candles = backfill(c, feeds, now), units = basket(c, BASE), w = weigh(c.map(x => x.k));
    const hour = candles.findLast(k => k[0] <= min - 60); if (hour && (hour[4] > BASE * 2.5 || hour[4] < BASE / 6)) continue; // already crashed, or still in its first pump
    addPoint(candles, min, BASE);
    metas.push({ id: f.id, label: f.label, listed: min, level: BASE, units, last: Object.fromEntries(c.map(x => [x.mint, x.p])), pend: {}, reb: min, info: c, quiet: 0, count: f.count, v1h: f.v1h, v24h: f.v24h, new1h: f.new1h, candles, coins: c.map((x, i) => slim(x, w[i], q[x.mint])) });
  }
  metas.sort((a, b) => b.v24h - a.v24h);
  return { at: now, metas, closed, asked: mints.size, miss, skipped: found.filter(f => !metas.some(m => m.id === f.id)).map(f => `${f.label}: ${f.coins.map(c => `${c.mint.slice(0, 6)} ${c.mcap}>${Math.round(q[c.mint]?.mc || 0)} v${Math.round(c.v24h)} liq${Math.round(q[c.mint]?.liq || 0)}`).join(", ")}`) };
}
const ago = (m, n) => { const now = m.candles.at(-1)[0], c = m.candles.findLast(x => x[0] <= now - n), from = c ? c[4] : m.candles[0][1]; return +((m.level / from - 1) * 100).toFixed(1); };
export const view = s => ({ at: s.at, scanned: s.scanned, feed: s.feed || [], closed: s.closed, metas: s.metas.map(m => ({ id: m.id, label: m.label, listed: m.listed, level: +m.level.toPrecision(6), h1: ago(m, 60), h6: ago(m, 360), count: m.count, new1h: m.new1h, v1h: Math.round(m.v1h), v24h: Math.round(m.v24h), quiet: m.quiet > 5, coins: m.coins, units: m.units, last: m.last, spark: m.candles.slice(-72).filter((c, i, a) => (a.length - 1 - i) % 3 === 0).map(c => c[4]) })) });

// The busiest coins of the hour, for the tape and the scroll scene.
const feed = (l, now) => l.filter(c => c.icon && c.sym && c.mcap >= 1e4 && c.holders >= 150 && c.v1h >= 1500 && !RUDE.test(`${c.name} ${c.sym}`) && !fakeCap(c, now) && !isSelfMade(c, now) && !wash(c) && !(c.p1h < -80) && !/^(eth|hype|bnb|xrp|zec|xmr)$/i.test(c.sym)).sort((a, b) => b.v1h - a.v1h).filter((c, i, l) => l.findIndex(x => x.sym.toLowerCase() === c.sym.toLowerCase()) === i).slice(0, 44).map(c => ({ mint: c.mint, sym: c.sym.slice(0, 14), icon: c.icon, mc: Math.round(c.mcap), h1: c.p1h == null ? null : +c.p1h.toFixed(1) }));
export async function refresh() {
  const state = await read("state.json") || {}, now = Date.now();
  const lock = await read("lock.json"); if (Math.max(state.at || 0, lock?.at || 0) > now - 45e3) return { skipped: true }; await write("lock.json", { at: now });
  const d = await collect(state), found = findMetas(d.coins, d.at, d.wide), old = await read("book4.json") || {};
  const queue = await pending(); // read before the prices are
  const next = { ...await tick(old, found, Date.now(), quotes, chart, [...d.coins, ...d.wide]), scanned: d.coins.length + d.wide.length, feed: feed([...d.coins, ...d.wide], d.at) };
  if (d.log.length) console.warn(d.log.length, d.log.slice(0, 5).join("\n"));
  const board = settleBoard(await read("board1.json"), queue.map(x => x.o).filter(Boolean), next.metas, next.closed, Date.now()); await write("board1.json", board); await clear(queue.map(x => x.url));
  await Promise.all([write("book4.json", next), write("state.json", d.state)]);
  return { data: next, metas: next.metas.map(m => `${m.label} ${m.level.toFixed(1)} ${m.coins.length}/${m.count} candles ${m.candles.length}`), found: found.length, orders: queue.length, players: board.players, asked: next.asked, miss: next.miss, skipped: next.skipped, log: d.log.length, scanned: next.scanned, ms: Date.now() - now };
}
