// The ranked accounts. A round is one UTC hour: everyone starts it with $10,000 and the board is wiped when it ends.
// The server prices every order itself, a moment after it came in, so a faster price feed does not help.
import { createHash } from "node:crypto";
import { RUDE } from "./group.js";
export const START = 1e4, HOUR = 36e5, roundOf = ms => Math.floor(ms / HOUR);
export const uid = secret => createHash("sha256").update("metaperp:" + secret).digest("hex").slice(0, 16);
export const cleanName = s => { const n = String(s || "").replace(/[^\p{L}\p{N}_ .-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 16); return n.length >= 2 && !RUDE.test(n) ? n : ""; };
const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
export function isWallet(s) { if (typeof s !== "string" || !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s)) return false; let n = 0n; for (const c of s) n = n * 58n + BigInt(B58.indexOf(c)); const zeros = s.match(/^1*/)[0].length, h = n.toString(16); return n > 0n && zeros + Math.ceil(h.length / 2) === 32; }
const num = (v, a, b) => { const n = +v; return Number.isFinite(n) && n >= a && n <= b ? n : null; };
// Returns a small safe order, or null. The fill price is added by the server afterwards.
export function parse(b) {
  if (!b || typeof b.secret !== "string" || b.secret.length < 20 || b.secret.length > 80) return null; const u = uid(b.secret), k = /^[a-z0-9]{6,14}$/.test(b.k || "") ? b.k : null, i = typeof b.id === "string" && /^[\p{L}\p{N}-]{1,60}$/u.test(b.id) ? b.id : null;
  if (b.op === "name") { const n = cleanName(b.name), w = isWallet(b.wallet) ? b.wallet : ""; return n && (w || !b.wallet) ? { u, o: "n", n, w } : null; }
  if (b.op === "close") return k && i ? { u, o: "c", k, i } : null;
  if (b.op !== "open" || !k || !i) return null;
  const m = num(b.mar, 1, 1e7), l = num(b.lev, 1, 10); if (m == null || l == null || !Number.isInteger(l)) return null;
  return { u, o: "o", k, i, s: b.side > 0 ? 1 : -1, m: Math.floor(m), l, t: num(b.tp, .001, 100) || 0, x: num(b.sl, .001, 1) || 0 };
}
const gain = (p, v) => Math.max(-1, p.s * (v / p.e - 1) * p.l) * p.mar;
export const equity = (a, at) => a.cash + a.pos.reduce((n, p) => n + gain(p, at(p)), 0);
// orders: [{...order, v: fill price, ls: listing it was priced on, at: when it was priced}]
export function settleBoard(old, orders, metas, closed, now) {
  const rd = roundOf(now), by = new Map(metas.map(m => [m.id, m])), before = old?.round != null && old.round < rd; let users = old?.users || {}, rounds = old?.rounds || [];
  const live = p => { const m = by.get(p.id); return m && m.listed === p.listed ? m.level : null; }, at = p => live(p) ?? closed.find(c => c.id === p.id && c.listed === p.listed)?.level ?? p.last;
  const end = (a, p, v) => { a.cash += gain(p, v); a.pos.splice(a.pos.indexOf(p), 1); a.done++; };
  const rules = () => { for (const a of Object.values(users)) for (const p of [...a.pos]) {
    const v = live(p); if (v == null) { end(a, p, at(p)); continue; } p.last = v;
    const L = p.l === 1 && p.s > 0 ? 0 : p.e * (1 - p.s / p.l), under = x => p.s > 0 ? v <= x : v >= x;
    if (p.sl && under(p.sl)) end(a, p, v); else if (L && under(L)) end(a, p, L); else if (p.tp && (p.s > 0 ? v >= p.tp : v <= p.tp)) end(a, p, p.tp);
  } };
  const apply = l => { for (const o of l) {
    const a = users[o.u] ||= { n: "", w: "", cash: START, pos: [], done: 0 }; a.seen = rd;
    if (o.o === "n") { a.n = o.n; if (o.w) a.w = o.w; }
    else if (o.o === "c") { const p = a.pos.find(p => p.k === o.k); if (p) end(a, p, o.i === p.id && o.ls === p.listed && o.v > 0 ? o.v : at(p)); }
    else { const m = by.get(o.i); if (!m || a.pos.length >= 12 || a.pos.some(p => p.k === o.k)) continue; const free = a.cash - a.pos.reduce((n, p) => n + p.mar, 0) + Math.min(0, a.pos.reduce((n, p) => n + gain(p, at(p)), 0)), mar = Math.min(o.m, Math.floor(free)); if (mar < 1) continue; const e = o.v > 0 && o.ls === m.listed ? o.v : m.level;
      a.pos.push({ k: o.k, id: m.id, listed: m.listed, s: o.s, l: o.l, mar, e, last: m.level, tp: o.t && o.t * o.s > -1 ? e * (1 + o.s * o.t) : 0, sl: o.x ? e * (1 - o.s * o.x) : 0 }); }
  } };
  const table = () => Object.entries(users).filter(([, a]) => a.n && (a.done || a.pos.length)).map(([u, a]) => { const e = equity(a, at); return { u: u.slice(0, 6), n: a.n, w: a.w || "", e: Math.round(e), r: +((e / START - 1) * 100).toFixed(2), done: a.done, open: a.pos.slice(0, 4).map(p => [by.get(p.id)?.label || p.id, p.s, p.l]) }; }).sort((a, b) => b.r - a.r);
  rules(); const late = before ? orders.filter(o => (o.at || now) < rd * HOUR) : []; apply(late);
  if (before) { // the round is over: freeze the table, then everyone starts again
    rounds = [{ r: old.round, top: table().slice(0, 40).map(({ u, n, w, e, r }) => ({ u, n, w, e, r })) }, ...rounds].slice(0, 6);
    users = Object.fromEntries(Object.entries(users).filter(([, a]) => rd - (a.seen || 0) < 48).map(([u, a]) => [u, { n: a.n, w: a.w, cash: START, pos: [], done: 0, seen: a.seen }]));
  }
  apply(orders.filter(o => !late.includes(o)));
  const crowd = {}; for (const a of Object.values(users)) for (const p of a.pos) { const c = crowd[p.id] ||= [0, 0]; c[p.s > 0 ? 0 : 1]++; }
  const t = table(); return { at: now, round: rd, rounds, users, crowd, top: t.slice(0, 25), players: Object.values(users).filter(a => a.done || a.pos.length).length };
}
