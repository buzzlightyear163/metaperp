// Hero, scroll scenes, phone and the list of metas.
const still = matchMedia("(prefers-reduced-motion:reduce)").matches, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t), seg = (p, a, b) => ease(clamp((p - a) / (b - a)));
const fit = c => { const d = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight; if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); } const x = c.getContext("2d"); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h); return [x, w, h]; };
const seen = el => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; }, through = el => { const r = el.getBoundingClientRect(); return clamp(-r.top / (r.height - innerHeight)); };
const mob = () => innerWidth <= 900;

/* Logos on canvas are cut to circles once and reused. */
const bank = new Map();
function coin(x, c, X, Y, R, ring) {
  let b = bank.get(c.mint);
  if (!b) { bank.set(c.mint, b = {}); const urls = pics(c), next = () => { const u = urls.shift(); if (!u) return; const i = new Image(); i.onload = () => { const k = document.createElement("canvas"); k.width = k.height = 160; const g = k.getContext("2d"), s = Math.min(i.naturalWidth, i.naturalHeight) || 1; g.beginPath(); g.arc(80, 80, 80, 0, 7); g.clip(); g.fillStyle = "#fff"; g.fillRect(0, 0, 160, 160); g.drawImage(i, (i.naturalWidth - s) / 2, (i.naturalHeight - s) / 2, s, s, 0, 0, 160, 160); b.c = k; }; i.onerror = next; i.src = u; }; next(); }
  if (b.c) x.drawImage(b.c, X - R, Y - R, R * 2, R * 2);
  else { x.fillStyle = tint(c.mint); x.beginPath(); x.arc(X, Y, R, 0, 7); x.fill(); if (R > 9) { x.fillStyle = "#fff"; x.font = `700 ${R * .6}px Arch`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(c.sym.slice(0, 3), X, Y); x.textAlign = "left"; } }
  if (ring) { x.strokeStyle = ring; x.lineWidth = Math.max(1.5, R * .07); x.beginPath(); x.arc(X, Y, R, 0, 7); x.stroke(); }
}

/* Hero: every row of ice blocks is one meta, every block is fifteen minutes of its index. */
const COLS = 24, born = performance.now(), city = { rows: [], hot: -1, mx: -1, my: -1, h: [] };
function cityData() {
  city.rows = S.metas.slice(0, mob() ? 6 : 12).map(m => { const s = [...m.spark.slice(0, -1), m.level], a = Math.min(...s), z = Math.max(...s), pad = Array(Math.max(0, COLS - s.length)).fill(null); return { id: m.id, label: m.label, h1: m.h1, top: m.coins[0], v: [...pad, ...s.slice(-COLS)].map(v => v == null ? null : (v - a) / (z - a || 1)) }; });
}
function drawCity(now) {
  const [x, W, H] = fit($("#city")), n = city.rows.length; if (!n) return; const p = clamp(scrollY / H), small = mob(), k = small ? 1.25 : 1.45, cx = .866, cy = .5, u = clamp((small ? W * .98 : W * .5) / ((COLS + n * k + 8.5) * cx), 8, 27), g = u * k;
  const left = small ? W * .01 : W * .49, ox = left + n * g * cx, up = (small ? 70 : H * .2) * (1 - p * .75), deep = (COLS * u + n * g) * cy, oy = small ? H - deep - 24 - u * 4 : H * .54 - deep / 2 + H * .05, P = (i, j, z) => [ox + (i * u - j * g) * cx, oy + (i * u + j * g) * cy - z - p * 60];
  let hot = -1; if (city.mx >= 0) { const dx = (city.mx - ox) / cx, dy = (city.my + p * 60 - oy) / cy, i = (dx + dy) / 2 / u, j = (dy - dx) / 2 / g; if (i > -1 && i < COLS + 6 && j > -.2 && j < n) hot = Math.floor(j); } city.hot = hot;
  const sweep = still ? -9 : (now / 90) % (COLS + 34) - 6, f = (a, c) => { x.fillStyle = c; x.beginPath(); a.forEach((q, k) => k ? x.lineTo(...q) : x.moveTo(...q)); x.closePath(); x.fill(); };
  for (let d = 0; d < COLS + n; d++) for (let j = 0; j < n; j++) {
    const i = d - j; if (i < 0 || i >= COLS) continue; const r = city.rows[j], v = r.v[i]; if (v == null) continue;
    const grow = still ? 1 : ease(clamp((now - born - 250 - i * 26 - j * 45) / 900)), key = j * 99 + i, want = (6 + v * up) * grow; city.h[key] = city.h[key] == null ? want : mix(city.h[key], want, .12); const z = city.h[key];
    const rise = i === 0 || r.v[i - 1] == null || v >= r.v[i - 1], lit = Math.max(0, 1 - Math.abs(i - sweep) / 3) * .35 + (hot === j ? .35 : 0), age = .32 + .68 * (i / (COLS - 1)), dim = hot >= 0 && hot !== j ? .5 : 1;
    const c = (k, a = 1) => { const b = rise ? [143, 214, 250] : [93, 114, 131], q = k * age * dim * (1 + lit), bg = [11, 17, 23]; return `rgb(${b.map((e, y) => Math.round(clamp(mix(bg[y], e, q), 0, 255) + lit * 26 * a)).join()})`; };
    const w = .84, e = .8, a0 = P(i, j, z), a1 = P(i + w, j, z), a2 = P(i + w, j + e, z), a3 = P(i, j + e, z), b1 = P(i + w, j, 0), b2 = P(i + w, j + e, 0), b3 = P(i, j + e, 0);
    f([a3, a2, b2, b3], c(.42)); f([a1, a2, b2, b1], c(.2)); f([a0, a1, a2, a3], c(1));
  }
  city.rows.forEach((r, j) => { const z = city.h[j * 99 + COLS - 1]; if (z == null) return; const [lx, ly] = P(COLS - 1 + .42, j + .4, z), R = u * (small ? .95 : .82), a = still ? 1 : ease(clamp((now - born - 1100 - j * 60) / 500)); x.globalAlpha = a * (hot >= 0 && hot !== j ? .35 : 1); coin(x, r.top, lx, ly - R * 1.15 - (still ? 0 : Math.sin(now / 700 + j) * 3) - (1 - a) * 60, R); }); x.globalAlpha = 1;
  x.textBaseline = "middle"; x.font = `650 ${small ? 11 : clamp(u * .68, 13, 20)}px Arch`;
  city.rows.forEach((r, j) => { const [lx, ly] = P(COLS + .5, j + .42, 0), a = still ? 1 : clamp((now - born - 1300 - j * 45) / 500); x.save(); x.transform(cx, cy, -cx, cy, lx, ly); x.globalAlpha = a * (hot >= 0 && hot !== j ? .35 : 1); x.fillStyle = "#EAF3F9"; x.fillText(r.label, 0, 0); const w = x.measureText(r.label + " ").width; x.fillStyle = r.h1 >= 0 ? "#8FD6FA" : "#A9B9C5"; x.fillText(pct(r.h1), w, 0); x.restore(); });
}
$("#hero").onpointermove = e => { if (e.pointerType !== "mouse") return; const r = $("#hero").getBoundingClientRect(); city.mx = e.clientX - r.left; city.my = e.clientY - r.top; $("#hero").style.cursor = city.hot >= 0 && !e.target.closest("a") ? "pointer" : ""; }; $("#hero").onpointerleave = () => city.mx = -1;
$("#hero").onclick = e => { if (!e.target.closest("a") && city.hot >= 0) { pick(city.rows[city.hot].id); $("#terminal").scrollIntoView(); } };

/* One scene: loose coins, metas, a basket, its chart, and the chart inside a phone. It follows one real meta all the way. */
let dots = [], G = [], M = null, flow = 0, last = 0; const rnd = s => { const v = Math.sin(s * 127.1) * 43758.5453; return v - Math.floor(v); };
function sceneData() {
  const top = S.metas.slice(0, 10), keep = M && top.find(m => m.id === M.id); M = keep || top.filter(m => m.spark.length > 11).sort((a, b) => Math.min(6, b.coins.length) - Math.min(6, a.coins.length))[0] || top[0]; if (!M) return;
  G = [M, ...top.filter(m => m !== M)].slice(0, 6); const used = new Set(), out = []; let s = 0;
  G.forEach((m, g) => m.coins.slice(0, g ? 6 : 7).forEach((c, k) => { if (!used.has(c.mint)) { used.add(c.mint); out.push({ g, k, c, s: hue(c.mint) % 9973 }); } }));
  S.feed.filter(c => !used.has(c.mint)).slice(0, mob() ? 14 : 34).forEach(c => out.push({ g: -1, k: 0, c, s: hue(c.mint) % 9973 })); dots = out; [...dots].sort((a, b) => a.s - b.s).forEach((d, i) => { d.x = (.5 + i * .7548777) % 1; d.f = (.5 + i * .5698403) % 1; });
  dots.forEach(d => d.r = clamp(13 + Math.log10(Math.max(1, d.c.mc / 1e4)) * 10, 17, 41));
  const up = M.h1 >= 0, e = M.level / (1 + M.h1 / 100), n = esc(M.label); M.side = up ? 1 : -1; M.from = e; M.g = Math.max(-1, M.side * (M.level / e - 1) * 5) * 500;
  put($("#s2"), `Names and tickers are matched every minute. Right now ${M.count} coins tell the ${n} story, copies included.`);
  put($("#s4"), `${n} is at ${num(M.level)}, ${pct(M.h1)} in the last hour. One line instead of ${M.count} charts.`);
  put($("#s5"), `Long if the story has legs, short if it is over. Works the same on your phone.`);
  put($("#app"), `<div class="hdr"><div class="ls3">${M.coins.slice(0, 3).map(logo).join("")}</div>${n}</div><div class="big" id="run"></div><p class="sub" id="runs"></p><div class="slot" id="slot"></div><div class="lb">Margin<b>$500</b></div><div class="lb" style="margin:0">Leverage<b>5x</b></div><div class="lb" style="margin:6px 0 0">Entry<b>${num(e)}</b></div><div class="go tap${up ? "" : " s"}" id="tap"></div>`);
}
function candles(x, m, l, t, w, h, n) { const s = [...m.spark.slice(0, -1), m.level], a = Math.min(...s), z = Math.max(...s), cw = w / (s.length - 1), y = v => t + h - (v - a) / (z - a || 1) * h; for (let i = 1; i < s.length && i < n; i++) { const k = clamp(n - i), o = y(s[i - 1]), c = mix(o, y(s[i]), k); x.fillStyle = s[i] >= s[i - 1] ? "#8FD6FA" : "#6E8798"; x.beginPath(); x.roundRect(l + (i - 1) * cw + cw * .14, Math.min(o, c), cw * .72, Math.max(3, Math.abs(c - o)), Math.min(3, cw * .2)); x.fill(); } return s.length; }
function scene(now) {
  const [x, W, H] = fit($("#sky")), raw = through($("#how")), p = still ? [.05, .3, .5, .69, 1][Math.min(4, Math.floor(raw * 5))] : raw, small = mob(), cut = [0, .16, .38, .58, .76, 1], at = Math.max(0, cut.findLastIndex(c => p >= c && c < 1));
  document.querySelectorAll("#steps li").forEach((l, i) => { l.classList.toggle("at", i === at); l.style.setProperty("--f", clamp((p - cut[i]) / (cut[i + 1] - cut[i]))); });
  const S1 = seg(p, .1, .25), S2 = seg(p, .34, .47), S3 = seg(p, .54, .67), S4 = seg(p, .73, .85), S5 = seg(p, .89, .98), L = small ? 0 : W * .37, w = W - L - (small ? 0 : 20), top = small ? 64 : 76, h = (small ? H - 190 : H - 24) - top; if (!M) return;
  flow += Math.min(60, now - last) * (1 - S1) * (still ? 0 : 1); last = now;
  const nc = small ? 2 : 3, nr = Math.ceil(G.length / nc), cw = w / nc, ch = h / nr, cell = Math.min(cw, ch), mid = g => [L + cw * (g % nc + .5), top + ch * (Math.floor(g / nc) + .5) - (small ? 8 : 12)];
  G.forEach((m, g) => { const [cx, cy] = mid(g), a = S1 * (1 - S2), R = cell * (small ? .39 : .43) * mix(.7, 1, S1); if (a <= .01) return; x.globalAlpha = a; x.fillStyle = g ? "#163549" : "#1D4760"; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fill(); x.textAlign = "center"; x.textBaseline = "alphabetic"; x.font = `700 ${small ? 15 : 21}px Arch`; const t = m.label + "  ", q = pct(m.h1), tw = x.measureText(t).width, qw = x.measureText(q).width; x.textAlign = "left"; x.fillStyle = "#EAF3F9"; x.fillText(t, cx - (tw + qw) / 2, cy + R + (small ? 17 : 27)); x.fillStyle = m.h1 >= 0 ? "#8FD6FA" : "#A9B9C5"; x.fillText(q, cx - (tw + qw) / 2 + tw, cy + R + (small ? 17 : 27)); });
  x.globalAlpha = 1;
  const own = dots.filter(d => d.g === 0), bw = Math.min(w * .74, 640), bx = L + (w - bw) / 2, bt = top + h * (small ? .1 : .14), bh = h * .8, gap = 6, mn = small ? 34 : 46, sum = own.reduce((n, d) => n + d.c.w, 0) || 1, spare = Math.max(0, bh - own.length * (mn + gap)); let y0 = bt;
  own.forEach(d => { d.y = y0; d.h = mn + d.c.w / sum * spare; y0 += d.h + gap; });
  const title = (a, s) => { x.globalAlpha = a; x.textAlign = "left"; x.textBaseline = "alphabetic"; x.fillStyle = "#EAF3F9"; x.font = `700 ${small ? 21 : 34}px Arch`; x.fillText(s, bx, bt - (small ? 12 : 20)); x.globalAlpha = 1; };
  if (S2 > 0 && S3 < 1) { title(S2 * (1 - S3), `${M.label} basket`); own.forEach(d => { const a = S2 * (1 - S3); x.globalAlpha = a; x.fillStyle = `rgba(143,214,250,${.16 + d.c.w / 100 * 1.5})`; x.beginPath(); x.roundRect(bx, d.y + (d.h * (1 - S2)) / 2, bw * mix(.2, 1, S2), Math.max(2, d.h * S2), 10); x.fill(); const dark = d.c.w > 34; x.fillStyle = dark ? "#07141C" : "#EAF3F9"; x.textBaseline = "middle"; x.textAlign = "left"; x.font = `700 ${small ? 15 : 20}px Arch`; x.fillText(d.c.name.slice(0, small ? 15 : 26), bx + (small ? 48 : 76), d.y + d.h / 2); x.textAlign = "right"; x.fillText(d.c.w < 1 ? "<1%" : Math.round(d.c.w) + "%", bx + bw - 18, d.y + d.h / 2); }); x.globalAlpha = 1; }
  // The chart is drawn on the stage first and then moves into the phone.
  const dev = $("#device"); dev.style.transform = `translate(-50%,${mix(75, -50, S4)}%) rotate(${(1 - S4) * 7}deg)`; dev.style.visibility = S4 > 0 ? "visible" : "hidden";
  if (S3 > 0) { let l = bx, t = bt + h * .1, cw2 = bw, h2 = h * .62; if (S4 > 0) { const c = $("#sky").getBoundingClientRect(), r = $("#slot").getBoundingClientRect(); l = mix(l, r.left - c.left, S4); t = mix(t, r.top - c.top, S4); cw2 = mix(cw2, r.width, S4); h2 = mix(h2, r.height, S4); } candles(x, M, l, t, cw2, h2, S3 * (M.spark.length + 1)); }
  if (S3 > 0 && S4 < 1) { x.globalAlpha = S3 * (1 - S4); x.textAlign = "left"; x.textBaseline = "middle"; x.font = `700 ${small ? 22 : 38}px Arch`; const o = own.length * (small ? 19 : 30) + (small ? 24 : 34), Y = bt - (small ? 8 : 14); x.fillStyle = "#EAF3F9"; x.fillText(M.label, bx + o, Y); const q = x.measureText(M.label + "  ").width; x.fillStyle = M.h1 >= 0 ? "#8FD6FA" : "#A9B9C5"; x.fillText(num(M.level), bx + o + q, Y); x.globalAlpha = 1; }
  for (const d of [...dots].reverse()) {
    const R0 = d.r * (small ? .66 : .95), fy = ((d.f - flow * .000035) % 1 + 1) % 1; let X = L + w * (.05 + d.x * .9), Y = -60 + fy * ((small ? H - 130 : H + 60) + 60), R = R0, a = 1;
    if (d.g < 0) { a = 1 - S1; Y -= S1 * 200; } else {
      const n = dots.filter(e => e.g === d.g).length, [cx, cy] = mid(d.g), ang = d.k / n * 6.283 + d.g + (still ? 0 : now / 9000), rr = n < 2 ? 0 : cell * (small ? .2 : .235), rc = Math.min(R0 * 1.15, n > 1 ? rr * Math.sin(Math.PI / n) * .95 : 99, cell * .15); X = mix(X, cx + Math.cos(ang) * rr, S1); Y = mix(Y, cy + Math.sin(ang) * rr, S1); R = mix(R, rc, S1);
      if (d.g) a = 1 - S2; else { const rb = Math.min(small ? 14 : 23, d.h * .4), i = own.indexOf(d), rh = small ? 13 : 21; X = mix(X, bx + (small ? 25 : 40), S2); Y = mix(Y, d.y + d.h / 2, S2); R = mix(R, rb, S2); X = mix(X, bx + rh + i * (small ? 19 : 30), S3); Y = mix(Y, bt - (small ? 8 : 14), S3); R = mix(R, rh, S3); a = 1 - S4; }
    }
    if (a <= .01) continue; x.globalAlpha = a; coin(x, d.c, X, Y, R, S3 > .5 ? "#10283A" : null);
    if (S1 < .5 && R > 15) { x.globalAlpha = a * (1 - S1 * 2); x.font = `650 ${small ? 11 : 14}px Arch`; x.textAlign = "center"; x.textBaseline = "top"; x.fillStyle = "#EAF3F9"; x.fillText("$" + d.c.sym, X, Y + R + 5); }
  }
  x.globalAlpha = 1; const on = p > .9, run = $("#run"); if (run) { $("#tap").style.setProperty("--t", clamp(1 - Math.abs(p - .895) / .02) * .5); $("#tap").textContent = on ? "Close position" : `${M.side > 0 ? "Long" : "Short"} ${M.label}`; run.textContent = on ? usd(M.g * S5, 1) : num(M.from); run.className = "big" + (on ? " u" : ""); $("#runs").textContent = on ? `Example: ${M.side > 0 ? "long" : "short"} 5x opened an hour ago` : "One hour ago"; }
}
$("#steps").onclick = e => { const i = [...document.querySelectorAll("#steps button")].indexOf(e.target); if (i >= 0) { const s = $("#how"); scrollTo({ top: s.getBoundingClientRect().top + scrollY + (s.offsetHeight - innerHeight) * [.03, .29, .49, .69, .97][i] }); } };

/* Map: tile size is volume, colour is the last hour. */
function squares(items, X, Y, W, H, out = []) {
  if (!items.length) return out; if (items.length === 1) { out.push([items[0], X, Y, W, H]); return out; }
  const tot = items.reduce((n, i) => n + i.v, 0); let a = 0, k = 0; while (k < items.length - 1 && (k === 0 || a + items[k].v / 2 < tot / 2)) a += items[k++].v; const f = a / tot;
  if (W > H) { squares(items.slice(0, k), X, Y, W * f, H, out); squares(items.slice(k), X + W * f, Y, W * (1 - f), H, out); } else { squares(items.slice(0, k), X, Y, W, H * f, out); squares(items.slice(k), X, Y + H * f, W, H * (1 - f), out); } return out;
}
const shade = v => { const t = clamp(Math.abs(v) / 25); const m = (a, b) => `rgb(${a.map((e, i) => Math.round(mix(e, b[i], t))).join()})`; return v >= 0 ? [m([45, 98, 128], [143, 214, 250]), t > .35 ? "#07141C" : "#fff"] : [m([36, 50, 62], [58, 74, 87]), "#EAF3F9"]; };
function tiles() {
  $("#scan").textContent = `${(S.scanned || 0).toLocaleString("en-US")} coins scanned. Size is volume, colour is the last hour.`; const box = $("#tiles"), W = box.clientWidth, H = box.clientHeight, mx = Math.max(...S.metas.map(m => m.v24h));
  const t = squares([...S.metas].sort((a, b) => b.v24h - a.v24h).map(m => ({ m, v: Math.max(Math.sqrt(m.v24h), Math.sqrt(mx) * (mob() ? .42 : .3)) })), 0, 0, W, H);
  put(box, t.map(([{ m }, x, y, w, h]) => { const [b, f] = shade(m.h1); return `<article class="tile" style="left:${(x / W * 100).toFixed(2)}%;top:${(y / H * 100).toFixed(2)}%;width:${(w / W * 100).toFixed(2)}%;height:${(h / H * 100).toFixed(2)}%;--b:${b};--f:${f}"><div><svg viewBox="0 0 200 60" preserveAspectRatio="none" aria-hidden="true"><path d="${line([...m.spark.slice(0, -1), m.level], 200, 60, 4)}V60H0Z" fill="currentColor" opacity=".5"/></svg><h3>${esc(m.label)}</h3><strong>${pct(m.h1)}</strong><div class="ft"><div class="ls3">${m.coins.slice(0, w > 260 ? 5 : 3).map(logo).join("")}</div>${w > 210 ? `<span>${kk(m.v24h)} vol</span>` : ""}</div><div class="ac"><button data-i="${esc(m.id)}" data-s="1" aria-label="Long ${esc(m.label)}">Long</button><button data-i="${esc(m.id)}" data-s="-1" aria-label="Short ${esc(m.label)}">Short</button></div></div></article>`; }).join(""));
}
$("#tiles").onclick = e => { const { i, s } = e.target.dataset; if (i) { pick(i, +s); $("#terminal").scrollIntoView(); } }; addEventListener("resize", () => S.metas.length && tiles());

function tape() { const seen = new Set(), l = [...S.metas.flatMap(m => m.coins.slice(0, 3)), ...S.feed].filter(c => c.h1 != null && !seen.has(c.mint) && seen.add(c.mint)).slice(0, 34), h = l.map(c => `<span class="t">${logo(c)}$${esc(c.sym)}<span class="${cls(c.h1)}">${pct(c.h1)}</span></span>`).join(""); $("#tape>div").innerHTML = h + h; }

/* End: the coins fall into a pile you can throw around. */
let balls = [], grab = null, dropped = false;
function drop() { const W = $("#pile").clientWidth, seen = new Set(), l = [...S.metas.flatMap(m => m.coins.slice(0, 4)), ...S.feed].filter(c => !seen.has(c.mint) && seen.add(c.mint)).slice(0, mob() ? 26 : 52), k = mob() ? .62 : 1; balls = l.map((c, i) => { const r = (26 + rnd(i + 3) * 34 + (i < 6 ? 16 : 0)) * k; return { c, r, x: r + rnd(i + 1) * (W - 2 * r), y: -r - i * 34, px: 0, py: 0, a: 0 }; }); balls.forEach(b => { b.px = b.x + (rnd(b.r) - .5) * 4; b.py = b.y; }); }
function pile() {
  const [x, W, H] = fit($("#pile")); if (!dropped) { if (!S.metas.length || $("#end").getBoundingClientRect().top > innerHeight * .65) return; dropped = true; drop(); if (still) for (let i = 0; i < 500; i++) step(W, H); }
  step(W, H); for (const b of balls) { x.save(); x.translate(b.x, b.y); x.rotate(b.a); coin(x, b.c, 0, 0, b.r, "#07141C"); x.restore(); }
}
function step(W, H) {
  for (const b of balls) { if (b === grab) continue; const vx = (b.x - b.px) * .992, vy = (b.y - b.py) * .992; b.px = b.x; b.py = b.y; b.x += clamp(vx, -40, 40); b.y += clamp(vy, -40, 40) + .55; b.a += vx / b.r; }
  for (let n = 0; n < 5; n++) { for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) { const a = balls[i], b = balls[j], dx = b.x - a.x, dy = b.y - a.y, m = a.r + b.r, q = dx * dx + dy * dy; if (q >= m * m || !q) continue; const d = Math.sqrt(q), o = (m - d) / d * .5, wa = a === grab ? 0 : b === grab ? 2 : 1, wb = 2 - wa; a.x -= dx * o * wa * .9; a.y -= dy * o * wa * .9; b.x += dx * o * wb * .9; b.y += dy * o * wb * .9; }
    for (const b of balls) { if (b.x < b.r) b.x = b.r; if (b.x > W - b.r) b.x = W - b.r; if (b.y > H - b.r) { b.y = H - b.r; b.px += (b.x - b.px) * .06; } } }
}
const at = e => { const r = $("#pile").getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
$("#pile").onpointerdown = e => { const [X, Y] = at(e); grab = balls.find(b => Math.hypot(b.x - X, b.y - Y) < b.r) || null; if (grab) { $("#pile").setPointerCapture(e.pointerId); $("#pile").style.cursor = "grabbing"; } };
$("#pile").onpointermove = e => { if (!grab) return; const [X, Y] = at(e); grab.px = grab.x; grab.py = grab.y; grab.x = X; grab.y = Y; }; $("#pile").onpointerup = $("#pile").onpointercancel = () => { grab = null; $("#pile").style.cursor = ""; };

let filled = 0; addEventListener("metas", () => { cityData(); sceneData(); tiles(); if (Date.now() - filled > 3e5 || !filled) { tape(); filled = S.metas.length ? Date.now() : 0; } });
const links = [...document.querySelectorAll(".nav nav a")];
function frame(now) {
  $("#nav").classList.toggle("on", scrollY > 40); if (seen($("#hero"))) drawCity(now); if (seen($("#how"))) scene(now); if (seen($("#end"))) pile();
  if (seen($("#terminal")) && !still && !mob()) { const t = ease(clamp(1 - ($("#terminal").getBoundingClientRect().top - 40) / (innerHeight * .8))); $("#frame").style.transform = t > .999 ? "none" : `rotateX(${(1 - t) * 24}deg) scale(${mix(.88, 1, t)})`; }
  let at = null; links.forEach(a => { if ($(a.hash).getBoundingClientRect().top < innerHeight * .4) at = a; }); links.forEach(a => a.classList.toggle("at", a === at)); requestAnimationFrame(frame);
}
const tick = () => $("#clock").textContent = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false }); tick(); setInterval(tick, 2e4);
if (CFG.x) { $("#xl").href = CFG.x; $("#xl").hidden = false; }
if (CFG.ca) { $("#ca").innerHTML = `<button aria-label="Copy contract address"><b>$METAPERP</b><span>${esc(CFG.ca)}</span></button>`; $("#ca button").onclick = async () => { try { await navigator.clipboard.writeText(CFG.ca); $("#ca span").textContent = "Copied"; setTimeout(() => $("#ca span").textContent = CFG.ca, 1500); } catch {} }; }
requestAnimationFrame(frame);
