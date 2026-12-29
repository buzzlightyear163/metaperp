// Turns a flat coin list into themes. Prefers few, certain themes over many loose ones.
export const STOP = new Set(("the a an of and or to in on for with by at is it its this that my your our we you i me he she his her they be are was not no yes all one just new get go got from out up will can do dont im " +
  "coin coins token tokens meme memes memecoin crypto sol solana pump pumpfun fun bonk bags official real og cto community inu cat dog frog pepe wif hat baby mini big little super mega king god lord mr dr first last next best good bad world " +
  "ai agent bot app xyz com io net www http https usd usdc btc eth bitcoin ethereum finance capital protocol labs network dao swap trade trader trading market money cash rich moon launch launched live day time man boy girl guy american america china chinese usa " +
  "stock tokenized share shares inc corp test asd merry happy bull bear wolf monkey star classic pulse echo luna neon digital wrapped engine play framework multiplayer brain rail year years worth golden fluffy").split(" "));
export const norm = s => (s || "").normalize("NFKD").toLowerCase().replace(/[\u0300-\u036f$]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
export const words = s => norm(s).split(" ").filter(w => w.length > 3 && !STOP.has(w) && !/^\d{1,3}$/.test(w));
const squash = s => norm(s).replace(/ /g, "");
const img = u => { const m = /(Qm[1-9A-HJ-NP-Za-km-z]{44}|baf[a-z2-7]{50,})/.exec(u || ""); return m ? m[1] : ""; };
const H = 36e5, sum = (a, f) => a.reduce((n, c) => n + (f(c) || 0), 0);
const hasX = c => /(?:x|twitter)\.com\//i.test(c.x), hasWeb = c => !!c.web && !/(?:x|twitter|t|tiktok|instagram|youtube|reddit)\.(?:com|me)/i.test(c.web);

// Alive: a real market cap, and not a sliver of what the biggest well-held coin in the theme is worth.
// Copies that one deployer fills to migration with its own wallets all look alike: stuck at the migration price,
// traded for little more than it took to fill the curve, usually with about 200 holders.
export const isSelfMade = (c, now) => now - c.created < 24 * H && c.mcap >= 2e4 && c.mcap <= 28e3 && (c.v24h < 35e3 || (c.holders >= 170 && c.holders <= 270 && c.v24h < 6e4));
const FLOOR = 5000, bestCap = coins => Math.max(0, ...coins.filter(c => c.holders >= 100 && !c.selfMade).map(c => c.mcap || 0));
const isAlive = (c, best) => !c.selfMade && (c.mcap || 0) >= Math.max(FLOOR, best * 0.1);

// Most holders, earliest launch, biggest cap, own site and X, most traded. A dead coin never beats a living one.
export function rankOriginal(coins) {
  const top = f => Math.max(1, ...coins.map(c => f(c) || 0)), mh = top(c => c.holders), mv = top(c => c.v24h), best = bestCap(coins), mc = Math.max(1, best), byAge = [...coins].sort((a, b) => a.created - b.created);
  return coins.map(c => ({ c, s: 0.4 * Math.sqrt((c.holders || 0) / mh) + 0.2 * (1 - byAge.indexOf(c) / Math.max(1, coins.length - 1)) + 0.15 * Math.sqrt(Math.min(1, (c.mcap || 0) / mc)) + 0.05 * Math.sqrt((c.v24h || 0) / mv) + (hasWeb(c) ? 0.08 : 0) + (hasX(c) ? 0.07 : 0) + (c.migrated ? 0.05 : 0) - (isAlive(c, best) ? 0 : 1) }))
    .sort((a, b) => b.s - a.s);
}
export const RUDE = /nigg|faggot|retard|\brape|hitler|\bkkk\b|pedo|\bcunt/i;

// A few holders cannot carry a big market cap, and a big cap that hardly trades is not a price: both come from a near-empty pool.
// A coin under a day old cannot be worth far more than everything ever traded in it.
export const fakeCap = (c, now) => (c.mcap > 2e4 && now - c.created < 24 * H && c.v24h < c.mcap * 0.35) || c.holders != null && ((c.mcap > 5e5 && c.mcap / Math.max(1, c.holders) > 2e4) || (c.mcap > 2e4 && c.mcap <= 5e5 && c.mcap / Math.max(1, c.holders) > 5e3)) || (c.mcap > 1e6 && c.v24h < c.mcap * 0.002);
// Volume that a handful of wallets trade back and forth says nothing about a theme.
export const wash = c => c.holders != null && c.holders < 50 && c.v24h > 5e4 && c.v24h / Math.max(1, c.holders) > 1e4;

// In a word theme every coin must share more with the original than that one word.
const same = (a, b) => { const x = new Set(words(a.name)), y = new Set(words(b.name)), hit = [...y].filter(w => x.has(w)).length; return squash(a.name) === squash(b.name) || squash(a.sym) === squash(b.sym) || (img(a.icon) && img(a.icon) === img(b.icon)) || hit >= 2 || (hit === 1 && x.size === 1 && y.size === 1); };

export function group(coins, now = Date.now(), min = 3) {
  coins = coins.map(c => fakeCap(c, now) ? { ...c, mcap: null } : isSelfMade(c, now) ? { ...c, selfMade: true } : c);
  const live = coins.filter(c => c.name && c.sym && !RUDE.test(c.name + " " + c.sym)), buckets = new Map();
  const put = (k, kind, label, c) => { if (!k || k.length < 3) return; const id = kind + ":" + k; let b = buckets.get(id); if (!b) buckets.set(id, b = { kind, key: k, set: new Set(), labels: new Map() }); b.set.add(c); b.labels.set(label, (b.labels.get(label) || 0) + 1 + Math.log10(1 + (c.holders || 0))); };
  for (const c of live) {
    const n = squash(c.name), s = squash(c.sym);
    if (!STOP.has(n)) put(n, "name", c.name, c);
    if (!STOP.has(s)) put(s, "ticker", c.name, c);
    const w = words(c.name); new Set(w).forEach(x => put(x, "word", x, c));
    for (let i = 0; i + 1 < w.length; i++) put(w[i] + w[i + 1], "name", w[i] + " " + w[i + 1], c);
    put(img(c.icon), "image", c.name, c);
  }
  // Word themes need more evidence than exact names, because a shared word can be chance.
  const list = [...buckets.values()].filter(b => b.set.size >= (b.kind === "word" ? min + 1 : min));
  const weight = { name: 1.25, image: 1.2, ticker: 1.1, word: 1 };
  list.sort((a, b) => b.set.size * weight[b.kind] - a.set.size * weight[a.kind]);
  const themes = [], home = new Map();
  for (const b of list) {
    const free = [...b.set].filter(c => !home.has(c)), taken = new Map();
    b.set.forEach(c => { const t = home.get(c); if (t) taken.set(t, (taken.get(t) || 0) + 1); });
    const top = [...taken].sort((x, y) => y[1] - x[1])[0];
    if (top && top[1] / b.set.size >= 0.4) { if (b.kind !== "word") free.forEach(c => { top[0].coins.push(c); home.set(c, top[0]); }); continue; }
    if (free.length < (b.kind === "word" ? min + 1 : min)) continue;
    const t = { kind: b.kind, key: b.key, coins: free, labels: b.labels }; free.forEach(c => home.set(c, t)); themes.push(t);
  }
  return themes.map(t => shape(t, now, min)).filter(t => t && t.v1h > 500 && (t.v24h > 25000 || t.v1h > 5000)).sort((a, b) => b.v1h - a.v1h || b.v24h - a.v24h);
}

function shape(t, now, min) {
  let rank = rankOriginal(t.coins);
  if (t.kind === "word") { t = { ...t, coins: t.coins.filter(c => same(rank[0].c, c)) }; rank = rankOriginal(t.coins);
    // Different coins on one subject are not copies: at least three must carry the very same name or ticker.
    const l = rank[0].c; if (t.coins.filter(c => squash(c.name) === squash(l.name) || squash(c.sym) === squash(l.sym)).length < min) return null; }
  const o = rank[0].c, known = t.coins.filter(c => c.holders != null).length, best = bestCap(t.coins), others = t.coins.filter(c => c !== o && c.holders >= 100 && isAlive(c, best));
  // Nobody holds the best coin, or it is dead: that is a bot launching copies, not a theme.
  if (o.holders != null && (o.holders < 50 || !isAlive(o, best))) return null;
  // A copy about as big or bigger, or a well-held coin that came first, means the call is open.
  const rival = others.filter(c => (c.holders > o.holders * 0.7 && c.mcap > o.mcap * 0.5) || c.mcap > o.mcap * 2).sort((a, b) => b.holders - a.holders)[0];
  const older = t.coins.filter(c => c !== o && c.holders >= 100 && !c.selfMade && c.created < o.created - 6e4).sort((a, b) => b.mcap - a.mcap)[0], first = !older;
  const sure = o.holders >= 200 && o.mcap >= 1e4 && first && !rival && known >= Math.min(3, t.coins.length) && rank[0].s - (rank[1]?.s ?? 0) > 0.1;
  const real = t.coins.filter(c => !wash(c)), v1h = sum(real, c => c.v1h), v6h = sum(real, c => c.v6h), v24h = sum(real, c => c.v24h);
  const born = (a, b) => t.coins.filter(c => now - c.created >= a * H && now - c.created < b * H).length;
  const new1h = born(0, 1), prev = born(1, 6) / 5, age = Math.min(6, Math.max(1, (now - Math.min(...t.coins.map(c => c.created))) / H));
  const pace = v6h > 0 ? v1h / (v6h / age) : 0; // this hour against the average hour of the last six
  const trend = pace >= 1.15 || (pace >= 0.85 && new1h >= 3 && new1h > prev * 1.5) ? "up" : pace < 0.85 ? "down" : "flat";
  // A shared word is named after its original when that name is itself copied, otherwise after the word.
  const twin = t.coins.filter(c => squash(c.name) === squash(o.name)).length > 1;
  const label = t.kind === "word" ? (twin ? o.name : t.key[0].toUpperCase() + t.key.slice(1)) : ([...t.labels].filter(l => !/^\S{30,}$/.test(l[0])).sort((a, b) => b[1] - a[1])[0]?.[0] || o.name);
  const coins = [o, ...t.coins.filter(c => c !== o).sort((a, b) => b.v24h - a.v24h || b.mcap - a.mcap)];
  return { id: t.key.replace(/ /g, "-"), kind: t.kind, label, count: coins.length, migrated: coins.filter(c => c.migrated).length, v1h, v6h, v24h, pace, trend, new1h, new24h: born(0, 24), sure, rival: (rival || (older?.mcap >= FLOOR ? older : null))?.mint || null, original: o.mint, coins };
}
