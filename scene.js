// Hero, scroll scenes, phone and the list of metas.
const still = matchMedia("(prefers-reduced-motion:reduce)").matches, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t), seg = (p, a, b) => ease(clamp((p - a) / (b - a)));
const fit = c => { const d = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight; if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); } const x = c.getContext("2d"); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h); return [x, w, h]; };
const seen = el => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; }, through = el => { const r = el.getBoundingClientRect(); return clamp(-r.top / (r.height - innerHeight)); };
const mob = () => innerWidth <= 900;

/* Hero: every row of ice blocks is one meta, every block is fifteen minutes of its index. */
const COLS = 24, born = performance.now(), city = { rows: [], hot: -1, mx: -1, my: -1, h: [] };
function cityData() {
  city.rows = S.metas.slice(0, mob() ? 6 : 12).map(m => { const s = [...m.spark.slice(0, -1), m.level], a = Math.min(...s), z = Math.max(...s), pad = Array(Math.max(0, COLS - s.length)).fill(null); return { id: m.id, label: m.label, h1: m.h1, v: [...pad, ...s.slice(-COLS)].map(v => v == null ? null : (v - a) / (z - a || 1)) }; });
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
  x.textBaseline = "middle"; x.font = `650 ${small ? 11 : clamp(u * .68, 13, 20)}px Arch`;
  city.rows.forEach((r, j) => { const [lx, ly] = P(COLS + .5, j + .42, 0), a = still ? 1 : clamp((now - born - 1300 - j * 45) / 500); x.save(); x.transform(cx, cy, -cx, cy, lx, ly); x.globalAlpha = a * (hot >= 0 && hot !== j ? .35 : 1); x.fillStyle = "#EAF3F9"; x.fillText(r.label, 0, 0); const w = x.measureText(r.label + " ").width; x.fillStyle = r.h1 >= 0 ? "#8FD6FA" : "#A9B9C5"; x.fillText(pct(r.h1), w, 0); x.restore(); });
}
$("#hero").onpointermove = e => { if (e.pointerType !== "mouse") return; const r = $("#hero").getBoundingClientRect(); city.mx = e.clientX - r.left; city.my = e.clientY - r.top; $("#hero").style.cursor = city.hot >= 0 && !e.target.closest("a") ? "pointer" : ""; }; $("#hero").onpointerleave = () => city.mx = -1;
$("#hero").onclick = e => { if (!e.target.closest("a") && city.hot >= 0) { pick(city.rows[city.hot].id); $("#terminal").scrollIntoView(); } };

/* Story: loose coins, then groups, then one basket, then a chart. */
let dots = []; const rnd = s => { const v = Math.sin(s * 127.1) * 43758.5453; return v - Math.floor(v); };
function storyData() {
  const top = S.metas.slice(0, 9), lead = top.filter(m => m.spark.length > 11).sort((a, b) => Math.min(5, b.coins.length) - Math.min(5, a.coins.length))[0] || top[0], ms = [lead, ...top.filter(m => m !== lead)].filter(Boolean).slice(0, 6); dots = []; ms.forEach((m, g) => m.coins.slice(0, 8).forEach((c, k) => dots.push({ g, k, c, s: g * 17 + k * 5 + 3, r: clamp(9 + Math.log10(Math.max(1, c.mc / 5e3)) * 13, 11, 44) }))); dots.groups = ms;
}
function drawStory(now) {
  const [x, W, H] = fit($("#sky")), p = still ? Math.round(through($("#how")) * 3) / 3 : through($("#how")), small = mob(), L = small ? 0 : W * .42, w = W - L, top = small ? 66 : 70, h = (small ? H * .60 : H) - top, S1 = seg(p, .14, .36), S2 = seg(p, .42, .60), S3 = seg(p, .68, .92), sc = small ? .68 : 1, G = dots.groups || [];
  document.querySelectorAll("#steps li").forEach((l, i) => { const c = [0, .34, .64, .9][i], d = Math.abs(p - c), a = i === 3 && p > .9 || i === 0 && p < 0 ? 1 : clamp(1.75 - d / .1); l.style.opacity = a; l.style.visibility = a > .01 ? "visible" : "hidden"; l.style.translate = `0 ${still ? 0 : (c - p) * 260}px`; });
  if (!G.length) return; const c = small ? 2 : 3, r = Math.ceil(G.length / c), cell = Math.min(w / c, h / r); const spot = g => { return [L + w * ((g % c) + .5) / c, top + h * (Math.floor(g / c) + .5) / r]; };
  G.forEach((m, g) => { const [cx, cy] = spot(g), a = S1 * (1 - S2); if (a <= 0) return; x.globalAlpha = a; const R = cell * (small ? .36 : .41); x.strokeStyle = "#1E2B37"; x.lineWidth = 1.5; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.stroke(); x.fillStyle = "#EAF3F9"; x.font = `700 ${small ? 14 : 19}px Arch`; x.textAlign = "center"; x.fillText(m.label, cx, cy + R + (small ? 15 : 24)); });
  x.globalAlpha = 1; const M = G[0], bx = L + w * .5 - (small ? 60 : 95), bw = small ? 120 : 190, bh = h * .74, by = top + h * .13; let acc = 0; const slots = M.coins.map(c => { const y = by + acc / 100 * bh, q = c.w / 100 * bh; acc += c.w; return [y, q]; });
  const t = still ? 0 : now / 1000;
  if (S1 < 1) { x.globalAlpha = 1 - S1; x.fillStyle = "rgba(143,214,250,.28)"; for (let i = 0; i < 90; i++) { x.beginPath(); x.arc(L + w * (.02 + rnd(i + 400) * .96) + Math.sin(t * .4 + i) * 7, top + h * (.03 + rnd(i + 700) * .94) + Math.cos(t * .3 + i) * 7, 1.6 + rnd(i + 900) * 4, 0, 7); x.fill(); } x.globalAlpha = 1; }
  for (const d of dots) {
    const ax = L + w * (.06 + rnd(d.s) * .88) + Math.sin(t * .5 + d.s) * 9, ay = top + h * (.05 + rnd(d.s + 9) * .88) + Math.cos(t * .4 + d.s * 2) * 9, [cx, cy] = spot(d.g), n = dots.filter(e => e.g === d.g).length, ang = d.k / n * 6.283 + d.g + t * .08, rr = n < 2 ? 0 : cell * (small ? .2 : .25), gx = cx + Math.cos(ang) * rr, gy = cy + Math.sin(ang) * rr;
    let X = mix(ax, gx, S1), Y = mix(ay, gy, S1), R = mix(d.r * sc, Math.min(d.r * sc * .85, n > 1 ? rr * Math.sin(Math.PI / n) * .94 : 99), S1), a = 1; const main = d.g === 0 && slots[d.k];
    if (d.g) a = 1 - S2; else if (!main) a = 1 - S2; if (a <= 0) continue; x.globalAlpha = a;
    if (main && S2 > 0) { const [sy, q] = slots[d.k], B = (1 - S3), rw = mix(R * 2, bw, S2), rh = Math.max(1, mix(R * 2, q - 3, S2)), px = mix(X - R, bx, S2) + S3 * 0, py = mix(Y - R, sy, S2); x.globalAlpha = B; x.fillStyle = `rgba(143,214,250,${mix(.2, clamp(.25 + d.c.w / 60), S2)})`; x.beginPath(); x.roundRect(px, py, rw, rh, mix(R, 5, S2) > rh / 2 ? rh / 2 : mix(R, 5, S2)); x.fill(); x.globalAlpha = S2 * B; if (rh > 13) { x.textAlign = "left"; x.textBaseline = "middle"; x.font = `600 ${small ? 12 : 16}px Arch`; x.fillStyle = "#EAF3F9"; x.fillText(`${d.c.name.slice(0, small ? 13 : 24)}  ${Math.round(d.c.w)}%`, px + rw + 14, py + rh / 2); } }
    else { x.fillStyle = "rgba(143,214,250,.13)"; x.strokeStyle = "rgba(143,214,250,.55)"; x.lineWidth = 1.3; x.beginPath(); x.arc(X, Y, R, 0, 7); x.fill(); x.stroke(); x.font = `600 ${clamp(R * .5, 9, 14)}px Arch`; const tag = [9, 5, 4].map(n => d.c.sym.slice(0, n)).find(s => x.measureText(s).width < R * 1.85); if (R > 11 && tag) { x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#EAF3F9"; x.fillText(tag, X, Y); } }
  }
  x.textBaseline = "alphabetic"; x.textAlign = "left";
  if (S2 > 0 && S3 < 1) { x.globalAlpha = S2 * (1 - S3); x.fillStyle = "#EAF3F9"; x.font = `700 ${small ? 17 : 26}px Arch`; x.fillText(`${M.label} index`, bx, by - 16); }
  if (S3 > 0) { const s = [...M.spark.slice(0, -1), M.level], a = Math.min(...s), z = Math.max(...s), l = L + (small ? 18 : 10), r = W - (small ? 18 : 60), cw = (r - l) / s.length, y = v => top + h * .86 - (v - a) / (z - a || 1) * h * .62, n = S3 * s.length; x.globalAlpha = 1;
    for (let i = 1; i < s.length && i < n; i++) { const k = clamp(n - i), o = y(s[i - 1]), c = mix(o, y(s[i]), k); x.fillStyle = s[i] >= s[i - 1] ? "#8FD6FA" : "#5D7283"; x.fillRect(l + i * cw + cw * .14, Math.min(o, c), cw * .72, Math.max(3, Math.abs(c - o))); }
    x.globalAlpha = seg(S3, .55, 1); x.fillStyle = "#EAF3F9"; x.font = `700 ${small ? 20 : 34}px Arch`; x.fillText(M.label, l, top + h * .11); x.fillStyle = M.h1 >= 0 ? "#8FD6FA" : "#A9B9C5"; const q = x.measureText(M.label + " ").width; x.fillText(`${num(M.level)}  ${pct(M.h1)} last hour`, l + q, top + h * .11); }
  x.globalAlpha = 1;
}

/* Phone */
let best = null;
function phoneData() {
  const L = S.metas.slice(0, 8); if (!L.length) return; best = (L.some(m => m.spark.length > 11) ? L.filter(m => m.spark.length > 11) : [...L]).sort((a, b) => Math.abs(b.h1) - Math.abs(a.h1))[0]; const s = best.h1 >= 0 ? 1 : -1, e = best.level / (1 + best.h1 / 100), g = Math.max(-1, s * (best.level / e - 1) * 5) * 500; best.g = g;
  $("#p1").innerHTML = `<h4>Metas</h4><p class="sub">Last hour</p>` + L.map(m => `<div class="pl"><div><b>${esc(m.label)}</b><small>${kk(m.v24h)} vol</small></div>${spark(m)}<div>${num(m.level)}<br><span class="${cls(m.h1)}">${pct(m.h1)}</span></div></div>`).join("");
  const c = [...best.spark.slice(0, -1), best.level], ar = `<div class="pc"><svg viewBox="0 0 300 120" preserveAspectRatio="none"><path d="${line(c, 300, 120, 8)}V120H0Z" fill="#8FD6FA" opacity=".1"/><path d="${line(c, 300, 120, 8)}" fill="none" stroke="#8FD6FA" stroke-width="2.4" vector-effect="non-scaling-stroke"/></svg></div>`, word = s > 0 ? "Long" : "Short";
  $("#p2").innerHTML = `<h4>${esc(best.label)}</h4><div class="big">${num(e)}</div>${ar}<div class="ls"><span data-s="1" aria-pressed="${s > 0}">Long</span><span data-s="-1" aria-pressed="${s < 0}">Short</span></div><div class="lb">Margin<b>$500</b></div><div class="lb" style="margin:0 0 6px">Leverage<b>5x</b></div><div class="lb" style="margin:0 0 10px">Liquidation<b>${num(liq(e, s, 5))}</b></div><div class="go tap${s < 0 ? " s" : ""}" id="tap">${word} ${esc(best.label)}</div>`;
  $("#p3").innerHTML = `<h4>${word} ${esc(best.label)} 5x</h4><p class="sub">Example: opened one hour ago with $500</p><div class="big u" id="run">$0</div>${ar}<div class="lb">Entry<b>${num(e)}</b></div><div class="lb" style="margin-top:0">Now<b>${num(best.level)}</b></div><div class="lb" style="margin:0 0 10px">Size<b>$2,500</b></div><div class="go">Close position</div>`;
}
function phone() {
  const p = through($("#phone")), s = seg(p, .2, .4) + seg(p, .62, .8); $("#track").style.transform = `translateX(${-s * 33.3333}%)`; $("#tap")?.style.setProperty("--t", clamp(1 - Math.abs(p - .59) / .05) * .5); if (best && $("#run")) $("#run").textContent = usd(best.g * seg(p, .78, .95), 1);
  document.querySelectorAll("#psteps li").forEach((l, i) => { const a = i === (p < .3 ? 0 : p < .71 ? 1 : 2); l.classList.toggle("at", a); });
  const r = $("#phone").getBoundingClientRect(), en = clamp(1 - r.top / innerHeight); if (!still) $("#device").style.transform = `translateY(${(1 - ease(en)) * 90}px) rotateY(${mix(-24, 14, p)}deg) rotateX(${mix(9, 2, p)}deg)`;
}

function rows() {
  $("#scan").textContent = `${(S.scanned || 0).toLocaleString("en-US")} coins scanned, ${S.metas.length} metas listed`; $("#key").textContent = "Each row is a meta. Each block is 15 minutes of its index.";
  $("#rows").innerHTML = S.metas.map(m => `<article class="row"><h3>${esc(m.label)}</h3>${spark(m, 200, 44)}<span>${m.count} coins<br>${kk(m.v24h)} vol</span><strong class="${cls(m.h1)}">${pct(m.h1)}</strong><div><button data-i="${esc(m.id)}" data-s="1" aria-label="Long ${esc(m.label)}">Long</button><button data-i="${esc(m.id)}" data-s="-1" aria-label="Short ${esc(m.label)}">Short</button></div></article>`).join("");
}
$("#rows").onclick = e => { const { i, s } = e.target.dataset; if (i) { pick(i, +s); $("#terminal").scrollIntoView(); } };
let filled = 0; addEventListener("metas", () => { cityData(); storyData(); rows(); if (Date.now() - filled > 6e4 || !best) { phoneData(); filled = Date.now(); } });
const links = [...document.querySelectorAll(".nav nav a")];
function frame(now) {
  $("#nav").classList.toggle("on", scrollY > 40); if (seen($("#hero"))) drawCity(now); if (seen($("#how"))) drawStory(now); if (seen($("#phone"))) phone();
  if (seen($("#terminal")) && !still && !mob()) { const t = ease(clamp(1 - ($("#terminal").getBoundingClientRect().top - 40) / (innerHeight * .8))); $("#frame").style.transform = t > .999 ? "none" : `rotateX(${(1 - t) * 24}deg) scale(${mix(.88, 1, t)})`; }
  let at = null; links.forEach(a => { if ($(a.hash).getBoundingClientRect().top < innerHeight * .4) at = a; }); links.forEach(a => a.classList.toggle("at", a === at)); requestAnimationFrame(frame);
}
const tick = () => $("#clock").textContent = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false }); tick(); setInterval(tick, 2e4);
if (CFG.x) { $("#xl").href = CFG.x; $("#xl").hidden = false; }
if (CFG.ca) { $("#ca").innerHTML = `<button aria-label="Copy contract address"><b>$METAPERP</b><span>${esc(CFG.ca)}</span></button>`; $("#ca button").onclick = async () => { try { await navigator.clipboard.writeText(CFG.ca); $("#ca span").textContent = "Copied"; setTimeout(() => $("#ca span").textContent = CFG.ca, 1500); } catch {} }; }
requestAnimationFrame(frame);
