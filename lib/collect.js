// Reads Jupiter and DexScreener and returns one flat list of young launchpad coins.
import { words, norm, STOP, group } from "./group.js";
const JUP = "https://lite-api.jup.ag/tokens/v2", DEX = "https://api.dexscreener.com";
const DAY = 864e5, MAX_AGE = 7 * DAY;
const PADS = /pump|bonk|bags|launchlab|met-dbc|meteora|stonk|moonshot|believe|boop/i;

async function get(url, log) {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(7000), headers: { accept: "application/json" } });
    if (!r.ok) { log.push(`${r.status} ${url.slice(0, 90)}`); return null; }
    return await r.json();
  } catch (e) { log.push(`${e.name} ${url.slice(0, 90)}`); return null; }
}
async function pool(items, n, fn) {
  const out = []; let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]); } }));
  return out;
}
// Jupiter's free tier allows a handful of calls per ten seconds, so its calls go through one paced queue.
let gate = Promise.resolve();
const jup = (path, log) => { const run = gate.then(() => get(`${JUP}/${path}`, log)); gate = run.then(() => new Promise(r => setTimeout(r, 2100))); return run; };
const vol = s => s ? (s.buyVolume || 0) + (s.sellVolume || 0) : 0;
function fromJup(t) {
  const created = Date.parse(t.firstPool?.createdAt || t.createdAt || "") || 0;
  return {
    mint: t.id, name: (t.name || "").trim(), sym: (t.symbol || "").trim(), icon: t.icon || "", x: t.twitter || "", web: t.website || "",
    pad: t.launchpad || "", created, migrated: !!(t.graduatedPool || t.graduatedAt), curve: t.bondingCurve ?? null,
    holders: t.holderCount || 0, mcap: t.mcap || t.fdv || 0, liq: t.liquidity || 0, dev: t.dev || "",
    v5m: vol(t.stats5m), v1h: vol(t.stats1h), v6h: vol(t.stats6h), v24h: vol(t.stats24h), p1h: t.stats1h?.priceChange ?? null, traders1h: t.stats1h?.numTraders || 0
  };
}
const CURVE = { pumpfun: "pump.fun", launchlab: "raydium-launchlab", meteoradbc: "met-dbc", moonshot: "moonshot", letsbonk: "letsbonk.fun", bags: "bags.fun" };
// One coin from all its DexScreener pairs: volumes add up, market cap comes from the deepest pair.
function fromDex(pairs) {
  const p = [...pairs].sort((a, b) => (b.liquidity?.usd || 0) - (a.liquidity?.usd || 0) || (b.volume?.h24 || 0) - (a.volume?.h24 || 0))[0], info = pairs.find(q => q.info)?.info || {};
  const curve = pairs.find(q => CURVE[q.dexId]), out = pairs.some(q => !CURVE[q.dexId]), add = k => pairs.reduce((n, q) => n + (q.volume?.[k] || 0), 0), m = p.baseToken.address;
  return {
    mint: m, name: (p.baseToken.name || "").trim(), sym: (p.baseToken.symbol || "").trim(), icon: info.imageUrl || "", x: info.socials?.find(s => s.type === "twitter")?.url || "", web: info.websites?.[0]?.url || "",
    pad: curve ? CURVE[curve.dexId] : /pump$/.test(m) ? "pump.fun" : /bonk$/.test(m) ? "letsbonk.fun" : /BAGS$/.test(m) ? "bags.fun" : "",
    created: Math.min(...pairs.map(q => q.pairCreatedAt || Infinity)), migrated: out, curve: null, holders: null, mcap: p.marketCap || p.fdv || 0, liq: p.liquidity?.usd || 0, dev: "",
    v5m: add("m5"), v1h: add("h1"), v6h: add("h6"), v24h: add("h24"), p1h: p.priceChange?.h1 ?? null, traders1h: 0
  };
}
const young = c => c.created > 0 && Number.isFinite(c.created) && Date.now() - c.created < MAX_AGE;
const isPad = c => PADS.test(c.pad) || /(pump|bonk|BAGS)$/.test(c.mint);

// seen: young coins met in earlier runs. facts: the last Jupiter answer per coin, so a skipped refresh keeps its holders.
export async function collect(state = {}) {
  const seen = new Map(state.seen || []), facts = new Map(state.facts || []);
  const log = [], now = Date.now(), jc = new Map();
  const learn = l => Array.isArray(l) && l.forEach(t => { const c = fromJup(t); if (c.mint) { jc.set(c.mint, c); facts.set(c.mint, { c, at: now }); } });
  const [profiles] = await Promise.all([
    Promise.all(["token-profiles/latest/v1", "token-boosts/latest/v1", "token-boosts/top/v1"].map(p => get(`${DEX}/${p}`, log))),
    ...["recent", "toptrending/1h?limit=100", "toptrending/24h?limit=100", "toptraded/24h?limit=100", "toporganicscore/6h?limit=100"].map(p => jup(p, log).then(learn))
  ]);
  const byMint = new Map();
  const takePairs = ps => (ps || []).forEach(p => { if (p?.chainId !== "solana" || !p.baseToken) return; const m = p.baseToken.address; let e = byMint.get(m); if (!e) byMint.set(m, e = new Map()); e.set(p.pairAddress, p); });
  const boosted = [...new Set(profiles.flatMap(l => Array.isArray(l) ? l : []).filter(p => p.chainId === "solana").map(p => p.tokenAddress))], packs = [];
  for (let i = 0; i < boosted.length; i += 30) packs.push(boosted.slice(i, i + 30));
  (await pool(packs, 4, c => get(`${DEX}/tokens/v1/solana/${c.join(",")}`, log))).forEach(takePairs);

  // Which words are worth a search: shared by several coins, or carried by one busy coin.
  const note = c => young(c) && isPad(c) && seen.set(c.mint, { name: c.name, sym: c.sym, created: c.created, v: c.v1h });
  jc.forEach(note); byMint.forEach(m => note(fromDex([...m.values()])));
  for (const [m, s] of seen) if (now - s.created > DAY * 3 || seen.size > 5000) seen.delete(m);
  const score = new Map(), bump = (k, n) => k.length > 2 && !STOP.has(k) && score.set(k, (score.get(k) || 0) + n);
  for (const s of seen.values()) {
    const heat = 1 + Math.log10(1 + (s.v || 0));
    new Set([norm(s.name), norm(s.sym), ...words(s.name)]).forEach(k => bump(k, heat));
  }
  const queries = [...score].sort((a, b) => b[1] - a[1]).slice(0, 90).map(x => x[0]);
  (await pool(queries, 15, q => get(`${DEX}/latest/dex/search?q=${encodeURIComponent(q)}`, log))).forEach(f => takePairs(f?.pairs));

  // Search returns a different slice each time, so well-held coins from earlier runs are asked for by address.
  const lost = [...facts.values()].map(f => f.c).filter(c => c.holders >= 50 && young(c) && isPad(c) && !byMint.has(c.mint) && !jc.has(c.mint)).sort((a, b) => b.v24h - a.v24h).slice(0, 450).map(c => c.mint), again = [];
  for (let i = 0; i < lost.length; i += 30) again.push(lost.slice(i, i + 30));
  (await pool(again, 5, c => get(`${DEX}/tokens/v1/solana/${c.join(",")}`, log))).forEach(takePairs);

  const dex = [...byMint.values()].map(m => fromDex([...m.values()])).filter(young);
  const rough = group([...new Map([...[...jc.values()].filter(c => young(c) && isPad(c)), ...dex.filter(isPad)].map(c => [c.mint, c])).values()], now);
  // Holders matter most inside themes, so those coins are asked for first.
  const want = [...new Set([...rough.flatMap(t => t.coins.map(c => c.mint)), ...dex.filter(c => !isPad(c) && c.v24h > 1000).map(c => c.mint)])].filter(m => !jc.has(m)).sort((a, b) => (facts.get(a)?.at || 0) - (facts.get(b)?.at || 0));
  const chunks = []; for (let i = 0; i < want.length && chunks.length < 6; i += 100) chunks.push(want.slice(i, i + 100));
  await Promise.all(chunks.map(c => jup(`search?query=${c.join(",")}`, log).then(learn)));

  const coins = new Map();
  for (const c of jc.values()) coins.set(c.mint, c);
  for (const c of dex) {
    const j = jc.get(c.mint) || facts.get(c.mint)?.c;
    // When a fresh Jupiter cap and the DexScreener cap are far apart, one of them reads an odd pool: the lower one is the safe one.
    const fresh = now - (facts.get(c.mint)?.at || 0) < 6e5, fj = fresh ? j?.mcap || 0 : 0, odd = fj && c.mcap && Math.max(fj, c.mcap) > 3 * Math.min(fj, c.mcap);
    coins.set(c.mint, j ? { ...c, ...j, icon: j.icon || c.icon, x: j.x || c.x, web: j.web || c.web, pad: j.pad || c.pad, mcap: odd ? Math.min(fj, c.mcap) : c.mcap || j.mcap, migrated: j.migrated || (c.migrated && isPad(c)), v1h: fresh ? Math.max(c.v1h, j.v1h) : c.v1h, v6h: fresh ? Math.max(c.v6h, j.v6h) : c.v6h, v24h: Math.max(c.v24h, j.v24h) } : c);
  }
  for (const [m, f] of facts) if (now - f.at > DAY / 4) facts.delete(m);
  // Older coins count too when they are trending or heavily traded right now, but not wrapped, staked or dollar tokens.
  const plain = c => !/wrapped|staked|xstock|\busd|usd\b|\blst\b|tokenized|ondo|prestock|backpack sec/i.test(`${c.name} ${c.sym}`) && !/^(sol|jlp|jup|ray|jto|pyth|usdc|usdt|wbtc|cbbtc|weth|xmr|zec|wif|bonk|trump)$/i.test(c.sym) && c.mcap < 3e8 && c.v24h >= 1e5 && c.v24h > c.mcap * 0.1;
  return { coins: [...coins.values()].filter(c => young(c) && isPad(c)), wide: [...jc.values()].filter(c => plain(c) && !(young(c) && isPad(c))), queries, log, at: now, state: { at: now, seen: [...seen].slice(-4000), facts: [...facts] } };
}
