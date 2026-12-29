// Data, paper account and terminal.
const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"']/g, c => "&#" + c.charCodeAt() + ";"),
  usd = (n, s) => (Math.round(n) < 0 ? "−" : s && Math.round(n) > 0 ? "+" : "") + "$" + Math.abs(Math.round(n)).toLocaleString("en-US"),
  pct = n => (n >= 0 ? "+" : "−") + Math.abs(n).toFixed(1) + "%", kk = v => v >= 1e6 ? "$" + (v / 1e6).toFixed(1) + "M" : v >= 1e3 ? "$" + Math.round(v / 1e3) + "K" : "$" + Math.round(v), cls = n => n >= 0 ? "u" : "d",
  num = n => n >= 1000 ? Math.round(n).toLocaleString("en-US") : n >= 10 ? n.toFixed(1) : n.toFixed(2);
// Coin logos: the coin's own picture, then DexScreener's copy of it, then its first letters.
const pics = c => { const d = `https://dd.dexscreener.com/ds-data/tokens/solana/${c.mint}.png?size=lg`, i = /^https:/.test(c.icon || "") ? c.icon : ""; return i && !/ipfs|arweave|irys/.test(i) ? [i, d] : [d, i].filter(Boolean); };
const hue = m => [...m.slice(0, 6)].reduce((n, c) => n * 31 + c.charCodeAt() | 0, 7) >>> 0, tint = m => ["#2E6E93", "#3E8FB8", "#4B6275", "#5FA9CC", "#35505F"][hue(m) % 5];
const logo = c => { const [a, b = ""] = pics(c); return `<span class="cl" style="--c:${tint(c.mint)}" data-l="${esc((c.sym || "?").slice(0, 2))}"><img src="${esc(a)}" data-b="${esc(b)}" alt="" loading="lazy" decoding="async"></span>`; };
document.addEventListener("error", e => { const i = e.target; if (i.tagName !== "IMG" || !i.closest(".cl")) return; if (i.dataset.b) { i.src = i.dataset.b; i.dataset.b = ""; } else i.remove(); }, true);
const S = { rules: { hold: 1e5, share: 70, split: [50, 30, 20] }, pot: null, last: null, crowd: {}, top: [], players: 0, feed: [], metas: [], closed: [], candles: {}, cur: null, side: 1, lev: 5, agg: 3, hov: null, kind: "c", bars: 0, pan: 0, find: "", sort: "vol", plan: false, tab: "open", px: {}, scanned: 0 };
const KEY = "metaperp1"; let A = { cash: 1e4, pos: [], done: [] };
try { const a = JSON.parse(localStorage.getItem(KEY)); if (a && Array.isArray(a.pos) && Array.isArray(a.done) && Number.isFinite(a.cash)) A = a; } catch {}
const put = (el, h) => { if (el._h !== h) { el._h = h; el.innerHTML = h; } };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(A)); } catch {} };
const meta = id => S.metas.find(m => m.id === id), cur = () => meta(S.cur) || S.metas[0];
const mark = p => { const m = meta(p.id); return m && m.listed === p.listed ? m.level : p.last; };
const pnl = (p, v = mark(p)) => Math.max(-1, p.s * (v / p.e - 1) * p.l) * p.mar, liq = (e, s, l) => e * (1 - s / l), used = () => A.pos.reduce((a, p) => a + p.mar, 0), open = () => A.pos.reduce((a, p) => a + pnl(p), 0);
const free = () => Math.max(0, Math.floor(A.cash - used() + Math.min(0, open()))), margin = () => Math.min(free(), +$("#mar").value.replace(/\D/g, "") || 0);
function finish(p, v, why) { const g = pnl(p, v); A.cash += g; A.pos.splice(A.pos.indexOf(p), 1); A.done.unshift({ label: p.label, s: p.s, l: p.l, mar: p.mar, e: p.e, x: v, g, why, t: Date.now(), id: p.id, spark: (meta(p.id)?.spark || []).slice(-24), coins: (meta(p.id)?.coins || []).slice(0, 5).map(c => ({ mint: c.mint, sym: c.sym, icon: c.icon })) }); A.done.length = Math.min(A.done.length, 50); }
// Which rule closes a position when the index touches hi and lo. The bad outcome wins when both are touched.
function stopped(p, hi, lo) {
  const L = p.l === 1 && p.s > 0 ? 0 : liq(p.e, p.s, p.l), under = v => p.s > 0 ? lo <= v : hi >= v, over = v => p.s > 0 ? hi >= v : lo <= v;
  if (p.sl && under(p.sl)) return [p.sl, "Stop loss"]; if (L && under(L)) return [L, "Liquidated"]; if (p.tp && over(p.tp)) return [p.tp, "Take profit"]; return null;
}
// A round is one hour. When it ends, open positions settle and the account starts over at $10,000.
const HOUR = 36e5, hourNow = () => Math.floor(Date.now() / HOUR);
function turn() { if (A.rd === hourNow()) return false; const had = A.rd != null && (A.pos.length || A.cash !== 1e4); while (A.pos.length) finish(A.pos[0], mark(A.pos[0]), "Round over"); const g = A.cash - 1e4; A.cash = 1e4; A.rd = hourNow(); A.quick = null; save(); if (had) note(`Round over. You finished ${usd(g, 1)}. Everyone starts again at $10,000.`); return true; }
function settle() {
  let hit = turn();
  for (const p of [...A.pos]) {
    const m = meta(p.id);
    if (!m || m.listed !== p.listed) { const c = S.closed.find(c => c.id === p.id && c.listed === p.listed); finish(p, c?.level ?? p.last, "Delisted"); hit = true; continue; }
    p.last = m.level;
const h = stopped(p, m.level, m.level); if (h) { finish(p, ...h); hit = true; }
  }
  save(); return hit;
}
// A position can be liquidated while the page is closed, so the candles since it was opened are checked on the way back in.
async function catchUp() {
  if (turn()) draw();
  for (const id of new Set(A.pos.map(p => p.id))) {
    await loadCandles(id); const c = S.candles[id]; if (!c) continue;
for (const p of A.pos.filter(p => p.id === id)) for (const k of c) if (k[0] * 6e4 > p.t) { const h = stopped(p, k[2], k[3]); if (h) { finish(p, ...h); break; } }
  }
  save(); draw();
}
async function json(u) { const r = await fetch(u, { signal: AbortSignal.timeout(9000) }); if (!r.ok) throw Error(r.status); return r.json(); }
async function loadCandles(id) { try { S.candles[id] = (await json("/api/markets?id=" + encodeURIComponent(id))).candles; } catch {} }
function relevel(m) { let v = 0; for (const [x, u] of Object.entries(m.units)) { const q = S.px[x]; v += u * (q && Date.now() - q.t < 25e3 ? q.p : m.last[x]); } if (v > 0) { const c = m.level; m.level = v; m.h1 = ((1 + m.h1 / 100) * v / c - 1) * 100; m.h6 = ((1 + m.h6 / 100) * v / c - 1) * 100; } }
let first = true;
async function load() {
  try {
    const d = await json("/api/markets"); S.metas = d.metas; S.closed = d.closed || []; S.scanned = d.scanned; S.feed = d.feed || []; S.crowd = d.crowd || {}; S.top = d.top || []; S.players = d.players || 0; S.pot = d.pot; S.last = d.last; S.rules = d.rules || S.rules; S.metas.forEach(relevel); if (!meta(S.cur)) S.cur = S.metas[0]?.id;
    const old = Date.now() - d.at > 3e5; $("#st").textContent = old ? "Prices are a few minutes behind" : "Live"; $("#st").classList.toggle("ok", !old);
    if (S.cur) await loadCandles(S.cur); settle(); draw(); dispatchEvent(new CustomEvent("metas", { detail: first })); if (first) { first = false; catchUp(); quick(); }
  } catch { $("#st").textContent = "No contact with the markets. Trying again."; $("#st").classList.remove("ok"); if (first) draw(); }
}
// Between server updates the coins in view are priced straight from DexScreener.
async function quick() {
  if (document.hidden || !S.metas.length) return;
  const ids = [...new Set([S.cur, quickId(), ...A.pos.map(p => p.id)].filter(Boolean))], mints = [...new Set(ids.flatMap(i => Object.keys(meta(i)?.units || {})))].slice(0, 48);
  try {
    for (let i = 0; i < mints.length; i += 8) { const best = {}; for (const q of await json("https://api.dexscreener.com/tokens/v1/solana/" + mints.slice(i, i + 8).join(","))) { const m = q.baseToken.address, l = q.liquidity?.usd || 0; const p = q.marketCap || q.fdv; if (p > 0 && !(best[m]?.l > l)) best[m] = { l, p }; }
      for (const m in best) { const ref = S.px[m]?.p || S.metas.find(x => x.last[m])?.last[m]; if (ref && best[m].p < ref * 3 && best[m].p > ref / 3) S.px[m] = { p: best[m].p, t: Date.now() }; } }
    ids.map(meta).filter(Boolean).forEach(relevel); settle(); draw();
  } catch {}
}
const line = (c, w, h, p = 2) => { const a = Math.min(...c), z = Math.max(...c); return "M" + c.map((v, i) => (i / Math.max(1, c.length - 1) * w).toFixed(1) + " " + (h - p - (v - a) / (z - a || 1) * (h - 2 * p)).toFixed(1)).join("L"); };
const spark = (m, w = 58, h = 24) => `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><path d="${line([...m.spark.slice(0, -1), m.level], w, h)}" fill="none" stroke="var(--${m.h1 >= 0 ? "up" : "dn"})" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>`;
function bars() {
  const m = cur(), k = (S.candles[m.id] || []).map(c => [...c]), o = []; if (!k.length) return o;
  const l = k.at(-1); l[4] = m.level; l[2] = Math.max(l[2], m.level); l[3] = Math.min(l[3], m.level); const g = S.agg * 5;
  for (const c of k) { const t = Math.floor(c[0] / g) * g, b = o.at(-1); if (b && b.t === t) { b.h = Math.max(b.h, c[2]); b.l = Math.min(b.l, c[3]); b.c = c[4]; } else o.push({ t, o: c[1], h: c[2], l: c[3], c: c[4] }); }
  return o;
}
const tm = t => new Date(t * 6e4).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
function chart() {
  const m = cur(); if (!m) return; const W = $("#ch").clientWidth, H = $("#ch").clientHeight, ax = 62, R = W - ax; let D = bars(); if (!D.length || W < 10) { $("#svg").innerHTML = ""; return; }
  const most = Math.min(D.length, Math.floor((R - 26) / 5)), n = Math.max(Math.min(12, D.length), Math.min(most, S.bars || most)); S.seen = n; S.most = most; S.pan = Math.max(0, Math.min(D.length - n, S.pan)); const cut = Math.round(S.pan); D = D.slice(D.length - n - cut, D.length - cut); $("#reset").hidden = !cut && n === most; const st = Math.min(26, (R - 26) / D.length), x = i => R - 14 - (D.length - 1 - i) * st - st / 2, mine = A.pos.filter(p => p.id === m.id && p.listed === m.listed);
  S.st = st; const pl = S.plan && margin() ? plan(m) : null, ext = [...mine.map(p => p.e), ...(pl ? [pl.L, pl.tp, pl.sl].filter(v => v > 0) : [])], lo = Math.min(...D.map(c => c.l), ...ext), hi = Math.max(...D.map(c => c.h), ...ext, lo * 1.01), t = 50, b = H - 46, y = v => b - (v - lo) / (hi - lo) * (b - t), bw = Math.max(2.5, st * .66);
  let s = ""; const raw = (hi - lo) / 5, mg = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 5, 10].map(n => n * mg).find(n => n >= raw), dp = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) s += `<path d="M0 ${y(v)}H${R}" stroke="var(--ln)"/><text x="${R + 9}" y="${y(v) + 4}" fill="var(--mid)">${v.toFixed(dp)}</text>`;
  const ev = Math.ceil(84 / st), li = D.findIndex(c => c.t + S.agg * 5 > m.listed);
  if (li > 0) { const X = x(li) - st / 2; s += `<path d="M${X} ${t - 8}V${H - 28}" stroke="var(--mid)" stroke-dasharray="2 4" opacity=".7"/><text x="${X - 7}" y="${H - 38}" text-anchor="end" fill="var(--mid)">Listed at 100</text>`; }
  if (S.kind === "l") { const q = "M" + D.map((c, i) => `${x(i).toFixed(1)} ${y(c.c).toFixed(1)}`).join("L"); s += `<path d="${q}V${H - 28}H${x(0)}Z" fill="var(--up)" opacity=".09"/><path d="${q}" fill="none" stroke="var(--up)" stroke-width="2" stroke-linejoin="round"/>`; }
  D.forEach((c, i) => { const f = c.c >= c.o ? "var(--up)" : "var(--dn)", X = x(i); if ((D.length - 1 - i) % ev === 0 && X > 30) s += `<text x="${Math.min(X, R - 18)}" y="${H - 9}" text-anchor="middle" fill="var(--mid)">${tm(c.t)}</text>`;
    if (S.kind === "c") s += `<path d="M${X} ${y(c.h)}V${y(c.l)}" stroke="${f}" stroke-width="1.3"/><rect x="${X - bw / 2}" y="${y(Math.max(c.o, c.c))}" width="${bw}" height="${Math.max(1.5, Math.abs(y(c.o) - y(c.c)))}" fill="${f}"/>`; });
  s += `<path d="M${R} 0V${H}M0 ${H - 28}H${W}" stroke="var(--ln)"/>`;
  mine.forEach(p => { const Y = y(p.e), l = `${p.s > 0 ? "Long" : "Short"} ${p.l}x  ${usd(pnl(p), 1)}`; s += `<path d="M0 ${Y}H${R}" stroke="var(--ink)" stroke-dasharray="4 4" opacity=".6"/><rect x="12" y="${Y - 11}" width="${l.length * 6.5 + 16}" height="22" rx="5" fill="var(--hi)" stroke="var(--ln)"/><text x="20" y="${Y + 4}" fill="var(--ink)">${l}</text>`; });
  if (pl) [["Liquidation", pl.L], ["Take profit", pl.tp], ["Stop loss", pl.sl]].forEach(([n, v]) => { if (!(v > 0)) return; const Y = y(v); s += `<path d="M0 ${Y}H${R}" stroke="var(--dnt)" stroke-dasharray="6 5"/><text x="${R - 10}" y="${Y - 7}" text-anchor="end" fill="var(--dnt)">${n} ${num(v)}</text>`; });
  const Y = Math.max(12, Math.min(H - 40, y(m.level))); s += `<path d="M0 ${Y}H${R}" stroke="var(--up)" stroke-dasharray="2 3"/><rect x="${R + 1}" y="${Y - 11}" width="${ax - 1}" height="22" fill="var(--up)"/><text x="${R + 9}" y="${Y + 4}" fill="var(--on)" style="font-weight:700">${num(m.level)}</text>`;
  let h = D.at(-1); if (S.hov) { const i = Math.max(0, Math.min(D.length - 1, Math.round((S.hov[0] - x(0)) / st))); h = D[i]; s += `<path d="M${x(i)} 0V${H - 28}M0 ${S.hov[1]}H${R}" stroke="var(--mid)" stroke-dasharray="3 3"/>`; }
  $("#svg").innerHTML = s; $("#svg").setAttribute("aria-label", `${m.label} index candles, now ${num(m.level)}`);
  document.querySelectorAll("#tf [data-a]").forEach(b => b.setAttribute("aria-pressed", +b.dataset.a === S.agg)); document.querySelectorAll("#tf [data-k]").forEach(b => b.setAttribute("aria-pressed", b.dataset.k === S.kind));
  $("#ohlc").innerHTML = `O<b>${num(h.o)}</b>H<b>${num(h.h)}</b>L<b>${num(h.l)}</b>C<b>${num(h.c)}</b>`;
}
const pc = id => { const v = parseFloat($(id).value.replace(",", ".")); return v > 0 ? v / 100 : 0; };
function plan(m) { const t = pc("#tp"), l = pc("#sl"), e = m.level; return { L: S.lev === 1 && S.side > 0 ? 0 : liq(e, S.side, S.lev), tp: t && t * S.side > -1 ? e * (1 + S.side * t) : 0, sl: l ? e * (1 - S.side * l) : 0 }; }
const crowdText = id => { const [l, s] = S.crowd[id] || [0, 0], n = l + s; return !n ? "" : n < 5 ? `${l} long, ${s} short` : l >= s ? `${Math.round(l / n * 100)}% are long` : `${Math.round(s / n * 100)}% are short`; };
function ticket() {
  const m = cur(), g = margin(), go = $("#go"); $("#av").textContent = usd(free()) + " free"; $("#lv").textContent = S.lev + "x"; document.querySelectorAll("#ls button").forEach(b => b.setAttribute("aria-pressed", +b.dataset.s === S.side));
  const cw = m && S.crowd[m.id], ct = m && crowdText(m.id); put($("#crowd"), ct ? `<div><span>Traders here</span><b>${ct}</b></div><i style="--l:${cw[0] / (cw[0] + cw[1]) * 100}"></i>` : "");
  go.disabled = !m || g < 1; go.className = "go" + (S.side < 0 ? " s" : ""); if (!m) { go.textContent = "Waiting for markets"; $("#sum").innerHTML = ""; return; }
  go.textContent = free() < 1 ? "No free margin" : g < 1 ? "Enter a margin" : `${S.side > 0 ? "Long" : "Short"} ${m.label}`;
  const pl = plan(m); $("#sum").innerHTML = [["Position size", usd(g * S.lev)], ["Entry", num(m.level)], ["Liquidation", S.lev === 1 && S.side > 0 ? "None" : num(liq(m.level, S.side, S.lev))], [`If ${m.label} ${S.side > 0 ? "gains" : "drops"} 10%`, usd(g * S.lev * .1, 1)], ...(pl.tp > 0 ? [["Take profit at " + num(pl.tp), usd(pnl({ s: S.side, e: m.level, l: S.lev, mar: g }, pl.tp), 1)]] : []), ...(pl.sl > 0 ? [["Stop loss at " + num(pl.sl), usd(pnl({ s: S.side, e: m.level, l: S.lev, mar: g }, pl.sl), 1)]] : [])].map(a => `<div><span>${esc(a[0])}</span><b>${a[1]}</b></div>`).join("");
}
let held = false, late = false; addEventListener("pointerdown", () => held = true, true); ["pointerup", "pointercancel"].forEach(n => addEventListener(n, () => { held = false; if (late) { late = false; setTimeout(draw, 0); } }, true));
function listed() { const q = S.find.toLowerCase(), l = S.metas.filter(m => !q || [m.label, ...m.coins.flatMap(c => [c.name, c.sym, c.mint])].some(x => x.toLowerCase().includes(q))); return S.sort === "vol" ? l : [...l].sort((a, b) => S.sort === "up" ? b.h1 - a.h1 : a.h1 - b.h1); }
function draw() {
  if (held) { late = true; return; }
  hero(); countdown();
  $("#eq").textContent = usd(A.cash + open()); $("#fr").textContent = usd(free()); const m = cur();
  if (!m) { put($("#mk"), `<div class="hd"><span>Meta</span></div><p class="none">The first metas show up here as soon as they are listed.</p>`); $("#bar").innerHTML = ""; ticket(); positions(); return; }
  const at = $("#mk").scrollTop, ax = $("#mk").scrollLeft;
  const L = listed(); put($("#mk"), `<div class="hd"><span>Meta</span><span>Last hour</span></div>` + (L.length ? "" : `<p class="none">No meta matches that.</p>`) + L.map(q => `<button class="m" data-i="${esc(q.id)}" aria-pressed="${q === m}">${logo(q.coins[0])}<div><b>${esc(q.label)}</b><small>${kk(q.v24h)} vol</small></div>${spark(q)}<div>${num(q.level)}<br><span class="${cls(q.h1)}">${pct(q.h1)}</span></div></button>`).join("")); $("#mk").scrollTop = at; $("#mk").scrollLeft = ax;
  $("#bar").innerHTML = `<div class="ls3">${m.coins.slice(0, 3).map(logo).join("")}</div><h3>${esc(m.label)}</h3><span class="px ${cls(m.h1)}">${num(m.level)}</span><dl>` + [["Last hour", `<span class="${cls(m.h1)}">${pct(m.h1)}</span>`], ["Six hours", `<span class="${cls(m.h6)}">${pct(m.h6)}</span>`], ["Volume, 24h", kk(m.v24h)], ["Coins found", m.count], ["New this hour", m.new1h]].map(a => `<div><dt>${a[0]}</dt><dd>${a[1]}</dd></div>`).join("") + "</dl>";
  put($("#bk"), `<div class="hd"><span>What the index holds</span></div><div class="r h"><span class="n">Coin</span><span>Mcap</span><span>Weight</span></div>` + m.coins.map(c => `<a class="r" href="https://dexscreener.com/solana/${esc(c.mint)}" target="_blank" rel="noopener"><i style="width:${Math.min(100, c.w * 1.6)}%"></i><span class="n">${logo(c)}${esc(c.name)}<em>${esc(c.mint.slice(0, 4))}</em></span><span>${kk(c.mc)}</span><span>${c.w < 1 ? "&lt;1" : Math.round(c.w)}%</span></a>`).join(""));
  ticket(); positions(); chart();
}
function positions() {
  const t = S.tab === "open"; let h = `<div class="tabs"><button data-t="open" aria-pressed="${t}">Positions ${A.pos.length}</button><button data-t="done" aria-pressed="${S.tab === "done"}">Closed ${A.done.length}</button><button data-t="coins" aria-pressed="${S.tab === "coins"}">Coins in ${esc(cur()?.label || "index")}</button></div>`;
  const row = c => "<tr>" + c.map((x, i) => `<td${x[1] ? ` class="${x[1]}"` : ""}>${x[0]}</td>`).join("") + "</tr>", side = p => [`${p.s > 0 ? "Long" : "Short"} ${p.l}x`, cls(p.s)];
  if (t) h += A.pos.length ? `<table><tr><th>Meta</th><th>Side</th><th>Size</th><th>Entry</th><th>Now</th><th>Liquidation</th><th>TP / SL</th><th>PnL</th><th></th></tr>` + A.pos.map((p, i) => { const g = pnl(p); return row([[esc(p.label)], side(p), [usd(p.mar * p.l)], [num(p.e)], [num(mark(p))], [p.l === 1 && p.s > 0 ? "None" : num(liq(p.e, p.s, p.l))], [`${p.tp ? num(p.tp) : "–"} / ${p.sl ? num(p.sl) : "–"}`], [`${usd(g, 1)} (${pct(g / p.mar * 100)})`, cls(g)], [`<button data-x="${i}">Close</button>`]]); }).join("") + "</table>" : `<p class="none">No open positions. Pick a meta, choose a side and open your first one.</p>`;
  else if (S.tab === "coins") { const m = cur(); h += m ? `<table><tr><th>Coin</th><th>Last hour</th><th>Volume, 24h</th><th>Mcap</th><th>Weight</th></tr>` + m.coins.map(c => row([[`<a href="https://dexscreener.com/solana/${esc(c.mint)}" target="_blank" rel="noopener">${logo(c)}${esc(c.name)}</a>`], [c.h1 == null ? "–" : pct(c.h1), c.h1 == null ? "" : cls(c.h1)], [kk(c.v24)], [kk(c.mc)], [c.w < 1 ? "&lt;1%" : Math.round(c.w) + "%"]])).join("") + "</table>" : ""; }
  else h += A.done.length ? `<table><tr><th>Meta</th><th>Side</th><th>Size</th><th>Entry</th><th>Exit</th><th>How</th><th>PnL</th><th></th></tr>` + A.done.map((p, i) => row([[esc(p.label)], side(p), [usd(p.mar * p.l)], [num(p.e)], [num(p.x)], [p.why], [usd(p.g, 1), cls(p.g)], [`<button data-y="${i}">Share</button>`]])).join("") + "</table>" : `<p class="none">Trades you close show up here.</p>`;
  put($("#pos"), h);
}
async function pick(id, side) { S.cur = id; S.hov = null; S.pan = 0; S.bars = 0; if (side) S.side = side; draw(); await loadCandles(id); draw(); quick(); }
let nt; const note = t => { $("#fine").textContent = t; clearTimeout(nt); nt = setTimeout(() => $("#fine").textContent = "Paper money. Real SOL for the top three.", 5000); };
$("#mk").onclick = e => { const b = e.target.closest(".m"); if (b) pick(b.dataset.i); };
$("#ls").onclick = e => { if (e.target.dataset.s) { S.side = +e.target.dataset.s; ticket(); } };
$("#mar").oninput = ticket; $("#lev").oninput = e => { S.lev = +e.target.value; ticket(); };
$("#q").onclick = e => { if (e.target.dataset.p) { $("#mar").value = Math.floor(free() * e.target.dataset.p); ticket(); } };
const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), b => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
if (!A.secret) { A.secret = rid() + rid() + rid(); save(); }
const send = o => fetch("/api/order", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ secret: A.secret, ...o }), keepalive: true }).then(async r => ({ ok: r.ok, ...await r.json() })).catch(() => ({ ok: false }));
// The server prices the order a moment later. The account here then takes over that price, so it matches the board.
let sending = Promise.resolve(); const order = o => sending = sending.then(() => send(o)).then(r => { if (r.u) A.uid = r.u; if (!r.ok) note(r.error ? r.error + ". This trade is not on the board." : "No contact with the board. This trade is not on it."); return r; });
function enter(m, s, mar, l, tp = 0, sl = 0) {
  turn(); const at = (p, e) => Object.assign(p, { e, tp: tp && tp * s > -1 ? e * (1 + s * tp) : 0, sl: sl ? e * (1 - s * sl) : 0 }), p = at({ k: rid(), id: m.id, listed: m.listed, label: m.label, s, mar, l, last: m.level, t: Date.now() }, m.level); A.pos.unshift(p); S.tab = "open"; save();
  order({ op: "open", k: p.k, id: m.id, side: s, mar, lev: l, tp, sl }).then(r => { if (r.v && r.ls === p.listed && A.pos.includes(p)) { at(p, r.v); save(); draw(); } }); draw(); quick(); return p;
}
function leave(p) {
  if (!A.pos.includes(p)) return; const rd = A.rd; finish(p, mark(p), "Closed"); const d = A.done[0]; save(); draw(); share(d);
  if (p.k) order({ op: "close", k: p.k, id: p.id }).then(r => { if (!r.v || r.ls !== p.listed || rd !== A.rd) return; const g = pnl(p, r.v); A.cash += g - d.g; Object.assign(d, { g, x: r.v, e: p.e }); save(); draw(); if (cur1 === d) paint(d); });
}
$("#go").onclick = () => { const m = cur(), g = margin(); if (!m || g < 1) return; const p = enter(m, S.side, g, S.lev, pc("#tp"), pc("#sl")); note(`Opened ${p.s > 0 ? "long" : "short"} ${p.label} ${p.l}x at ${num(p.e)}.`); };
$("#pos").onclick = e => { const { x, t, y } = e.target.dataset; if (t) { S.tab = t; positions(); } else if (x) leave(A.pos[+x]); else if (y) share(A.done[+y]); };
$("#tf").onclick = e => { const { a, k, z } = e.target.dataset; if (a) { S.agg = +a; S.pan = S.bars = 0; } if (k) S.kind = k; if (z) { if (+z) S.bars = Math.max(12, Math.min(S.most, Math.round(S.seen / (z > 0 ? 1.5 : 1 / 1.5)))); else S.bars = S.pan = 0; } chart(); };
let grip = null; const spot = e => { const r = $("#svg").getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
$("#svg").onpointerdown = e => { grip = { x: e.clientX, pan: S.pan }; $("#svg").setPointerCapture(e.pointerId); $("#ch").classList.add("drag"); };
$("#svg").onpointermove = e => { S.hov = spot(e); if (grip && e.buttons) S.pan = grip.pan + (e.clientX - grip.x) / (S.st || 10); chart(); };
$("#svg").onpointerup = $("#svg").onpointercancel = () => { grip = null; $("#ch").classList.remove("drag"); }; $("#svg").onpointerleave = () => { S.hov = null; chart(); }; $("#svg").ondblclick = () => { S.bars = S.pan = 0; chart(); };
$("#find").oninput = e => { S.find = e.target.value.trim(); draw(); }; $("#find").onkeydown = e => { if (e.key === "Enter") { const m = listed()[0]; if (m) { pick(m.id); e.target.blur(); } } };
$("#sort").onclick = e => { if (!e.target.dataset.o) return; S.sort = e.target.dataset.o; document.querySelectorAll("#sort button").forEach(b => b.setAttribute("aria-pressed", b === e.target)); draw(); };
const tk = $(".tk"), show = v => () => { S.plan = v || tk.contains(document.activeElement) && document.activeElement.tagName === "INPUT"; chart(); }; tk.onpointerenter = show(true); tk.onpointerleave = show(false); tk.addEventListener("focusin", show(true)); tk.addEventListener("focusout", () => setTimeout(show(false), 0));
["#tp", "#sl", "#mar", "#lev"].forEach(i => $(i).addEventListener("input", () => { ticket(); chart(); })); $("#ls").addEventListener("click", chart);
const full = on => { $("#frame").classList.toggle("full", on); document.documentElement.style.overflow = on ? "hidden" : ""; $("#full").textContent = on ? "Exit full screen" : "Full screen"; $("#full").setAttribute("aria-pressed", on); chart(); }; $("#full").onclick = () => full(!$("#frame").classList.contains("full"));
addEventListener("keydown", e => { if (e.key === "Escape") return full(false); if (/INPUT|TEXTAREA/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return; const r = $("#frame").getBoundingClientRect(); if (r.top > innerHeight * .5 || r.bottom < innerHeight * .5) return; const k = e.key.toLowerCase(); if (k === "l" || k === "s") { S.side = k === "l" ? 1 : -1; ticket(); chart(); } else if (k === "/") { e.preventDefault(); $("#find").focus(); } });
addEventListener("resize", chart); document.fonts.ready.then(chart); 
/* Hero: one tap to be in a trade. */
let qi = null, qs = 0, shown = 0; const qp = () => A.pos.find(p => p.k && p.k === A.quick);
const quickId = () => qp()?.id || qi; window.quickId = quickId;
function hottest() { const l = S.metas.filter(m => m.spark.length > 8 && !m.quiet && m.h1 < 400), up = l.filter(m => m.h1 > 0).sort((a, b) => b.h1 - a.h1), rest = l.filter(m => m.h1 <= 0).sort((a, b) => b.v24h - a.v24h); return [...up, ...rest, ...S.metas.filter(m => !l.includes(m))]; }
function hero() {
  const p = qp(), el = $("#quick"); if (p) { const m = meta(p.id); put(el, `<p class="qh"><span class="ls3">${(m?.coins || []).slice(0, 3).map(logo).join("")}</span>You’re ${p.s > 0 ? "long" : "short"} ${esc(p.label)} ${p.l}x from ${num(p.e)}</p><div class="run" id="qrun"></div><div class="qb"><button data-q="close">Close it</button><button class="g" data-q="term">See the chart</button></div>`); return; }
  const l = hottest(); if (!l.length) return; let m = l.find(m => m.id === qi); if (!m) { m = l[0]; qi = m.id; }
  const mar = Math.min(500, free()); put(el, `<p class="qh"><span class="ls3">${m.coins.slice(0, 3).map(logo).join("")}</span><span>${esc(m.label)} is <span class="${cls(m.h1)}">${m.h1 >= 0 ? "up" : "down"} ${Math.abs(m.h1).toFixed(1)}%</span> this hour. Your call?</span></p>` + (mar < 1 ? `<div class="qb"><button data-q="term">Open terminal</button></div>` : `<div class="qb"><button data-q="1">Long</button><button class="s" data-q="-1">Short</button></div>`) + `<p class="qf">${usd(mar)} at 5x on paper. Round ends in <b class="left"></b>. <button data-q="next">Show another meta</button></p>`);
}
function quickRun() { const p = qp(), el = $("#qrun"); if (!p || !el) { shown = 0; return; } const g = pnl(p); shown += (g - shown) * .08; if (Math.abs(g - shown) < .005) shown = g; const t = (shown < -.004 ? "−" : shown > .004 ? "+" : "") + "$" + Math.abs(shown).toFixed(2); if (el.textContent !== t) { el.textContent = t; el.className = "run " + (Math.abs(shown) < .005 ? "" : cls(shown)); } }
$("#quick").onclick = e => { e.stopPropagation(); const q = e.target.dataset.q; if (!q) return; if (q === "next") { const l = hottest(); qs = l.findIndex(m => m.id === qi); qi = l[(qs + 1) % l.length].id; hero(); } else if (q === "term") { const id = quickId(); if (id) pick(id); $("#terminal").scrollIntoView(); } else if (q === "close") leave(qp()); else { const m = meta(qi), g = Math.min(500, free()); if (!m || g < 1) return; const p = enter(m, +q, g, 5); A.quick = p.k; save(); S.cur = m.id; loadCandles(m.id).then(draw); hero(); } };

/* Rounds and prizes */
const sol = n => (n >= 100 ? n.toFixed(1) : n >= 1 ? n.toFixed(2) : n.toFixed(3)) + " SOL", clock = r => new Date((r + 1) * HOUR).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }), short = w => w.slice(0, 4) + "…" + w.slice(-4);
function board() {
  const me = A.uid, P = S.pot, on = P && P.sol > 0, win = []; const seen = new Set(); S.top.forEach((t, i) => { if (win.length < 3 && t.w && t.r > 0 && !seen.has(t.w)) { win.push(i); seen.add(t.w); } });
  $("#pl").textContent = P ? "In the pot" : "Goes to the pot"; $("#pv").textContent = P ? sol(P.sol) : S.rules.share + "%"; put($("#pn"), P ? `${P.locked ? `${P.share}% of creator fees, locked in pump.fun’s fee sharing.` : `${S.rules.share}% of creator fees.`} <a href="https://solscan.io/account/${esc(P.wallet)}" target="_blank" rel="noopener">See the pot wallet</a>${P.sum ? `. ${sol(P.sum)} paid so far` : ""}` : "Of all creator fees from $METAPERP. Paid in SOL, straight to the winners’ wallets.");
  put($("#rank"), S.top.length ? S.top.slice(0, 10).map((t, i) => { const w = win.indexOf(i), cash = w >= 0 && on ? sol(P.sol * S.rules.split[w] / 100) : ""; return `<li class="${t.u === me ? "me" : ""}"><b>${i + 1}</b><strong>${esc(t.n)}<small>${t.open.length ? t.open.map(o => `${o[1] > 0 ? "Long" : "Short"} ${esc(o[0])} ${o[2]}x`).join(", ") : `${t.done} ${t.done === 1 ? "trade" : "trades"} closed`}</small></strong><span>${cash ? `<i>${cash}</i>` : t.w ? usd(t.e) : "No wallet yet"}</span><em class="${cls(t.r)}">${pct(t.r)}</em></li>`; }).join("") : `<li class="empty"><b>First place is open.</b>Make a trade, add your name and wallet, and hold it until the hour is up.</li>`);
  const past = (P?.past || []).filter(p => p.win.length).slice(0, 4), L = S.last?.top.filter(t => t.r > 0) || [];
  put($("#past"), past.length ? `<h3>Paid out</h3><ul>` + past.map(p => `<li><b>${clock(p.r)}</b><span>${p.win.map(w => `${esc(w.n)} <i>${sol(w.sol)}</i>`).join(", ")}</span><a href="https://solscan.io/tx/${esc(p.sig)}" target="_blank" rel="noopener">See payment</a></li>`).join("") + "</ul>" : L.length ? `<h3>Last hour</h3><ul>` + `<li><b>${clock(S.last.r)}</b><span>${L.map(t => `${esc(t.n)} <i>${pct(t.r)}</i>`).join(", ")}</span></li></ul>` : "");
  for (const [i, v] of [["#nick", A.name], ["#wal", A.wallet]]) if (v && !$(i).value && document.activeElement !== $(i)) $(i).value = v; if (A.name) $("#join button").textContent = "Save";
}
function countdown() { const s = Math.ceil((HOUR - Date.now() % HOUR) / 1e3), t = String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0"); document.querySelectorAll(".left").forEach(e => { e.textContent = t; e.classList.toggle("hot", s <= 300); }); }
function tickRound() { countdown(); if (S.metas.length && turn()) draw(); }
setInterval(tickRound, 1e3);
$("#join").onsubmit = async e => {
  e.preventDefault(); const say = t => $("#jn").textContent = t, name = $("#nick").value.trim(), wallet = $("#wal").value.trim(); if (name.length < 2) return say("The name needs at least two characters."); if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(wallet)) return say("That is not a Solana address. Copy it from your wallet and paste it here.");
  say("Saving"); const r = await send({ op: "name", name, wallet }); if (!r.ok) return say(r.error === "That order is not valid" ? "Check the name and the address. Names can use letters, numbers, spaces, dots and dashes." : "That didn’t save. Try again in a minute.");
  Object.assign(A, { name: r.name, wallet, uid: r.u }); save(); board(); say(A.pos.length ? `You’re in as ${r.name}. Prizes go to ${short(wallet)}.` : `Saved. Open a trade to show up on the board. Prizes go to ${short(wallet)}.`);
};

/* Share card: drawn from the trade, saved as a picture. */
let cur1 = null; const pic = c => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = "/api/logo?m=" + c.mint; setTimeout(() => ok(null), 5000); });
async function paint(t) {
  const c = $("#shot"), x = c.getContext("2d"), W = 1200, H = 675, win = t.g >= 0, col = win ? "#8FD6FA" : "#F2868D", r = t.g / t.mar * 100; await document.fonts.load("750 100px Arch");
  const base = im => { const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, "#0B1117"); g.addColorStop(1, win ? "#12344A" : "#3A1B24"); x.fillStyle = g; x.fillRect(0, 0, W, H);
    const s = t.spark?.length > 1 ? [...t.spark, t.x] : [t.e, t.x], a = Math.min(...s, t.e), z = Math.max(...s, t.e), cw = W / (s.length - 1), y = v => H - 40 - (v - a) / (z - a || 1) * 330; for (let i = 1; i < s.length; i++) { const o = y(s[i - 1]), q = y(s[i]); x.fillStyle = s[i] >= s[i - 1] ? "#8FD6FA" : "#D9606B"; x.globalAlpha = .1 + .24 * i / s.length; x.beginPath(); x.roundRect((i - 1) * cw + cw * .12, Math.min(o, q), cw * .76, Math.max(5, Math.abs(q - o)), 5); x.fill(); } x.globalAlpha = 1;
    x.textBaseline = "alphabetic"; x.textAlign = "left"; let lx = 64; (im || []).forEach((p, i) => { const R = 38; x.save(); x.beginPath(); x.arc(lx + R, 118, R, 0, 7); x.fillStyle = tint(t.coins[i].mint); x.fill(); x.clip(); if (p) { const k = Math.min(p.width, p.height); x.drawImage(p, (p.width - k) / 2, (p.height - k) / 2, k, k, lx, 118 - R, R * 2, R * 2); } else { x.fillStyle = "#fff"; x.font = "700 26px Arch"; x.textAlign = "center"; x.fillText(t.coins[i].sym.slice(0, 2), lx + R, 127); } x.restore(); x.strokeStyle = "#0B1117"; x.lineWidth = 5; x.beginPath(); x.arc(lx + R, 118, R, 0, 7); x.stroke(); lx += 54; });
    x.fillStyle = "#EAF3F9"; x.font = "700 52px Arch"; x.fillText(`${t.s > 0 ? "Long" : "Short"} ${t.label} ${t.l}x`, lx + (im?.length ? 42 : 0), 136, W - lx - 100);
    x.fillStyle = col; x.font = "750 220px Arch"; x.letterSpacing = "-9px"; x.fillText((r >= 0 ? "+" : "−") + (Math.abs(r) >= 1000 ? Math.round(Math.abs(r)).toLocaleString("en-US") : Math.abs(r).toFixed(1)) + "%", 52, 380, W - 110); x.letterSpacing = "0px";
    x.fillStyle = "#EAF3F9"; x.font = "600 34px Arch"; x.fillText(`Entry ${num(t.e)}     Exit ${num(t.x)}     ${usd(t.g, 1)} on paper`, 64, 452);
    [[-1, .72, 0], [-.02, .9, 1], [-.56, .4, 1], [-.02, .9, 0], [-1, .72, 0]].forEach(([lo, hi, r], i) => { const S = 56, cx = 64 + (i * .205 + .09) * S, Y = v => 560 + (1.1 - v) / 2.3 * S; x.fillStyle = r ? "#F2737E" : "#8FD6FA"; x.fillRect(cx - 1.2, Y(hi + .2), 2.4, Y(lo - .2) - Y(hi + .2)); x.beginPath(); x.roundRect(cx - 4.7, Y(hi), 9.4, Y(lo) - Y(hi), 1.5); x.fill(); }); x.fillStyle = "#EAF3F9"; x.font = "750 36px Arch"; x.fillText("METAPERP", 134, 603); x.textAlign = "right"; x.fillStyle = "#C5D4DF"; x.font = "550 28px Arch"; x.fillText("Long or short the meta itself", W - 64, 602); };
  base(null); const im = await Promise.all((t.coins || []).map(pic)); if (cur1 === t) base(im);
}
function share(t) { cur1 = t; $("#ct").textContent = ""; $("#card").open || $("#card").showModal(); paint(t); }
const blob = () => new Promise(ok => $("#shot").toBlob(ok, "image/png"));
const words = t => { const r = Math.abs(t.g / t.mar * 100).toFixed(1); return t.g >= 0 ? `${t.s > 0 ? "Longed" : "Shorted"} the whole ${t.label} meta at ${t.l}x. Up ${r}% on paper.` : `${t.s > 0 ? "Longed" : "Shorted"} the whole ${t.label} meta at ${t.l}x. Down ${r}% on paper. Someone take the other side.`; };
const copy = async () => { try { await navigator.clipboard.write([new ClipboardItem({ "image/png": blob() })]); return true; } catch { return false; } };
$("#cx").onclick = async () => { const t = cur1, f = matchMedia("(pointer:coarse)").matches && new File([await blob()], "metaperp.png", { type: "image/png" }); if (f && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], text: words(t) + " " + location.origin }); return; } catch (e) { if (e.name === "AbortError") return; } } const w = window.open("about:blank", "_blank"), ok = await copy(); const u = "https://x.com/intent/post?text=" + encodeURIComponent(words(t)) + "&url=" + encodeURIComponent(location.origin); if (w) { w.opener = null; w.location = u; } else location.href = u; $("#ct").textContent = ok ? "The image is copied. Paste it into the post." : "Save the image and add it to the post."; };
$("#cc").onclick = async () => $("#ct").textContent = await copy() ? "Copied." : "This browser can’t copy images. Save it instead."; $("#cs").onclick = async () => { const l = document.createElement("a"); l.href = URL.createObjectURL(await blob()); l.download = "metaperp.png"; l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 5e3); }; $("#cq").onclick = () => $("#card").close(); $("#card").onclick = e => { if (e.target === $("#card")) $("#card").close(); };
tickRound(); draw(); load(); setInterval(() => document.hidden || load(), 15e3); setInterval(quick, 6e3); document.addEventListener("visibilitychange", () => document.hidden || load());
