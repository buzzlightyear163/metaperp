// The ranked accounts. Orders wait in a queue and fill at the first index value computed after they came in,
// so nobody can trade on a price feed that is faster than the board.
import { createHash } from "node:crypto";
import { RUDE } from "./group.js";
export const START = 1e4, DAY = 1440;
export const uid = secret => createHash("sha256").update("metaperp:" + secret).digest("hex").slice(0, 16);
export const cleanName = s => { const n = String(s || "").replace(/[^\p{L}\p{N}_ .-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 16); return n.length >= 2 && !RUDE.test(n) ? n : ""; };
const num = (v, a, b) => { const n = +v; return Number.isFinite(n) && n >= a && n <= b ? n : null; };
// Returns a small safe order, or null.
export function parse(b) {
  if (!b || typeof b.secret !== "string" || b.secret.length < 20 || b.secret.length > 80) return null; const u = uid(b.secret), k = /^[a-z0-9]{6,14}$/.test(b.k || "") ? b.k : null;
  if (b.op === "name") { const n = cleanName(b.name); return n ? { u, o: "n", n } : null; }
  if (b.op === "close") return k ? { u, o: "c", k } : null;
  if (b.op !== "open" || !k || typeof b.id !== "string" || !/^[\p{L}\p{N}-]{1,60}$/u.test(b.id)) return null;
  const m = num(b.mar, 1, 1e7), l = num(b.lev, 1, 10); if (m == null || l == null || !Number.isInteger(l)) return null;
  return { u, o: "o", k, i: b.id, s: b.side > 0 ? 1 : -1, m: Math.floor(m), l, t: num(b.tp, .001, 100) || 0, x: num(b.sl, .001, 1) || 0 };
}
const gain = (p, v) => Math.max(-1, p.s * (v / p.e - 1) * p.l) * p.mar;
export const equity = (a, at) => a.cash + a.pos.reduce((n, p) => n + gain(p, at(p)), 0);
const week = min => Math.floor((min - 4 * DAY) / (7 * DAY)); // weeks turn over on Monday, UTC
export function settleBoard(old, orders, metas, closed, now) {
  const min = Math.floor(now / 6e4), wk = week(min), users = old?.users || {}, by = new Map(metas.map(m => [m.id, m]));
  const live = p => { const m = by.get(p.id); return m && m.listed === p.listed ? m.level : null; }, at = p => live(p) ?? closed.find(c => c.id === p.id && c.listed === p.listed)?.level ?? p.last;
  const end = (a, p, v) => { a.cash += gain(p, v); a.pos.splice(a.pos.indexOf(p), 1); a.done++; };
  for (const a of Object.values(users)) for (const p of [...a.pos]) {
    const v = live(p); if (v == null) { end(a, p, at(p)); continue; } p.last = v;
    const L = p.l === 1 && p.s > 0 ? 0 : p.e * (1 - p.s / p.l), under = x => p.s > 0 ? v <= x : v >= x;
    if (p.sl && under(p.sl)) end(a, p, v); else if (L && under(L)) end(a, p, L); else if (p.tp && (p.s > 0 ? v >= p.tp : v <= p.tp)) end(a, p, p.tp);
  }
  for (const o of orders) {
    const a = users[o.u] ||= { n: "", cash: START, pos: [], done: 0, wk, base: START }; a.seen = min;
    if (o.o === "n") a.n = o.n;
    else if (o.o === "c") { const p = a.pos.find(p => p.k === o.k); if (p) end(a, p, at(p)); }
    else { const m = by.get(o.i); if (!m || a.pos.length >= 12 || a.pos.some(p => p.k === o.k)) continue; const free = a.cash - a.pos.reduce((n, p) => n + p.mar, 0) + Math.min(0, a.pos.reduce((n, p) => n + gain(p, at(p)), 0)), mar = Math.min(o.m, Math.floor(free)); if (mar < 1) continue;
      a.pos.push({ k: o.k, id: m.id, listed: m.listed, s: o.s, l: o.l, mar, e: m.level, last: m.level, tp: o.t && o.t * o.s > -1 ? m.level * (1 + o.s * o.t) : 0, sl: o.x ? m.level * (1 - o.s * o.x) : 0 }); }
  }
  for (const [u, a] of Object.entries(users)) { if (a.wk !== wk) { a.base = Math.max(1, equity(a, at)); a.wk = wk; a.done = 0; } if (!a.pos.length && min - (a.seen || 0) > 21 * DAY) delete users[u]; }
  const crowd = {}; for (const a of Object.values(users)) for (const p of a.pos) { const c = crowd[p.id] ||= [0, 0]; c[p.s > 0 ? 0 : 1]++; }
  const top = Object.entries(users).filter(([, a]) => a.n && (a.done || a.pos.length)).map(([u, a]) => { const e = equity(a, at); return { u: u.slice(0, 6), n: a.n, e: Math.round(e), r: +((e / a.base - 1) * 100).toFixed(1), done: a.done, open: a.pos.slice(0, 4).map(p => [by.get(p.id)?.label || p.id, p.s, p.l]) }; }).sort((a, b) => b.r - a.r).slice(0, 25);
  return { at: now, users, crowd, top, players: Object.keys(users).length };
}
