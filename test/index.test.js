import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
import { weigh, basket, value, accept, addPoint, backfill } from "../lib/index.js"; import { tick, view } from "../lib/refresh.js"; import { findMetas } from "../lib/metas.js";
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} vs ${b}`);
test("weights add up and respect the cap", () => { for (const c of [[1700, 47, 24], [5, 5, 5], [900, 800, 10, 1], [1, 1, 1, 1, 1, 1000]]) { const w = weigh(c); near(w.reduce((a, b) => a + b), 1); assert.ok(Math.max(...w) <= .4 + 1e-9, w.join()); } });
test("a rebalance never moves the index", () => { const c = [{ mint: "a", p: 2, k: 900 }, { mint: "b", p: .01, k: 50 }, { mint: "c", p: 7, k: 40 }]; near(value(basket(c, 137), { a: 2, b: .01, c: 7 }), 137); });
test("one odd price is held back, a repeated one counts", () => { const l = { a: 1 }, p = {}; assert.equal(accept(l, p, "a", 50), 1); assert.equal(accept(l, p, "a", 1.1), 1.1); assert.equal(accept(l, p, "a", .1), 1.1); assert.equal(accept(l, p, "a", .1), .1); });
test("candles", () => { const c = []; addPoint(c, 100, 10); addPoint(c, 101, 12); addPoint(c, 104, 9); addPoint(c, 105, 11); assert.deepEqual(c, [[100, 10, 12, 9, 9], [105, 9, 11, 9, 11]]); });
test("backfill ends at 100 and follows the coins", () => { const now = 1e6 * 6e4, f = k => Array.from({ length: 60 }, (_, i) => [1e6 - 300 + i * 5, k * (1 + i / 59)]), b = backfill([{ mint: "a", p: 2, k: 100 }, { mint: "b", p: 4, k: 100 }], { a: f(1), b: f(2) }, now); near(b.at(-1)[4], 100, .01); near(b[0][4], 50, 3); });
test("tick: list, move, delist", async () => {
  const coins = ["a", "b", "c"].map(m => ({ mint: m, name: m, sym: m, icon: "" })), found = [{ id: "x", label: "X", count: 9, v1h: 5, v24h: 9, new1h: 1, coins }]; let k = 1;
  const Q = async ms => Object.fromEntries(ms.map(m => [m, { p: k, mc: 1e5, v24: 1e5, h1: 0 }])), F = async () => []; let s = {}, t = 6e4 * 1e6;
  s = await tick(s, found, t, Q, F); assert.equal(s.metas[0].level, 100); k = 1.1; s = await tick(s, found, t += 6e4, Q, F); near(s.metas[0].level, 110); assert.equal(view(s).metas[0].h1, 10);
  for (let i = 0; i < 180; i++) s = await tick(s, [], t += 6e4, Q, F); assert.equal(s.metas.length, 0); near(s.closed[0].level, 110);
});

import { parse, settleBoard, equity, cleanName, isWallet, HOUR } from "../lib/board.js";
const S1 = "a".repeat(32), S2 = "b".repeat(32), W = "7LubgB7rdnMA8FJv4EjTmcXNz1KCP2j73i5327ZaucXM", W2 = "GeCEtpJFQ97pkHtCAkjZQTNxDZvqxQjxmTxSez6H6GKd", M = v => [{ id: "x", label: "X", listed: 5, level: v }], T = 500000 * HOUR + 6e4;
const op = (x, k = "abc123", secret = S1) => ({ ...parse({ secret, op: "open", k, id: "x", side: 1, mar: 500, lev: 5, ...x }), at: T }), shut = (v, k = "abc123") => ({ ...parse({ secret: S1, op: "close", k, id: "x" }), v, ls: 5, at: T });
test("orders and wallets are checked", () => { const ok = { secret: S1, op: "open", k: "abc123", id: "x", side: 1, mar: 500, lev: 5 }; assert.ok(parse(ok)); for (const bad of [{ lev: 50 }, { lev: 2.5 }, { mar: -1 }, { mar: "1e99" }, { k: "../x" }, { id: "a/b" }, { secret: "x" }, { op: "give" }]) assert.equal(parse({ ...ok, ...bad }), null); assert.equal(cleanName("<b>Al</b>"), "bAlb"); assert.equal(cleanName("x"), "");
  assert.ok(isWallet(W)); assert.ok(isWallet(W2)); for (const w of ["", "0x71C7656EC7ab88b098defB751B7401B5f6d8976F", W + "1", "11111111111111111111111111111111", "l".repeat(40)]) assert.ok(!isWallet(w), w); assert.equal(parse({ secret: S1, op: "name", name: "Liam", wallet: "nope" }), null); assert.equal(parse({ secret: S1, op: "name", name: "Liam", wallet: W }).w, W); });
test("board: server fill, profit, crowd, close", () => {
  let b = settleBoard(null, [{ ...op(), v: 100, ls: 5 }, parse({ secret: S1, op: "name", name: "Liam", wallet: W })], M(103), [], T); assert.deepEqual(b.crowd.x, [1, 0]); b = settleBoard(b, [op()], M(110), [], T + 6e4); assert.equal(b.top[0].e, 10250); assert.equal(b.crowd.x[0], 1);
  b = settleBoard(b, [shut(112)], M(90), [], T + 12e4); assert.equal(b.users[Object.keys(b.users)[0]].done, 1); assert.equal(b.top[0].r, 3); });
test("board: closes at the price in the order, never at another meta's price", () => { const b = settleBoard(null, [{ ...op(), v: 100, ls: 5 }], M(100), [], T); assert.equal(settleBoard(structuredClone(b), [shut(112)], M(108), [], T).users[Object.keys(b.users)[0]].cash, 10300); assert.equal(settleBoard(structuredClone(b), [{ ...shut(9000), i: "y" }], M(108), [], T).users[Object.keys(b.users)[0]].cash, 10200); });
test("board: liquidation, stop loss, delisting, margin limit", () => {
  const f = (x, k) => op({ mar: 6000, ...x }, k), eq = b => Math.round(equity(Object.values(b.users)[0], p => p.last));
  assert.equal(eq(settleBoard(settleBoard(null, [f({})], M(100), [], T), [], M(70), [], T)), 4000); assert.equal(eq(settleBoard(settleBoard(null, [f({ sl: .1 })], M(100), [], T), [], M(90), [], T)), 7000);
  assert.equal(eq(settleBoard(settleBoard(null, [f({})], M(100), [], T), [], [], [{ id: "x", listed: 5, level: 104 }], T)), 11200); const u = Object.values(settleBoard(null, [f({}), f({}, "zzz999")], M(100), [], T).users)[0]; assert.deepEqual(u.pos.map(p => p.mar), [6000, 4000]);
});
test("a round ends on the hour, late orders count for it, then everyone starts again", () => {
  let b = settleBoard(null, [{ ...op(), v: 100, ls: 5 }, parse({ secret: S1, op: "name", name: "Liam", wallet: W })], M(100), [], T); const next = 500001 * HOUR + 3e4;
  b = settleBoard(b, [{ ...shut(120), at: next - 6e4 }, { ...op({}, "newone"), v: 121, ls: 5, at: next - 1e3 }], M(118), [], next); assert.equal(b.rounds[0].r, 500000); assert.deepEqual(b.rounds[0].top[0], { u: b.top[0].u, n: "Liam", w: W, e: 10500, r: 5 }); assert.equal(b.top[0].done, 0); assert.equal(b.top[0].open.length, 1); assert.equal(Object.values(b.users)[0].cash, 10000);
});

import { pay, winners, _blob, KEEP } from "../lib/pay.js";
test("winners: profit only, one place per wallet, skips who does not qualify, keeps the split", async () => {
  const t = [{ n: "a", w: W, r: 50 }, { n: "b", w: W, r: 40 }, { n: "c", w: "", r: 30 }, { n: "d", w: "bad", r: 20 }, { n: "e", w: W2, r: 10 }, { n: "f", w: "z", r: 0 }]; const w = await winners(t, 1e9, async x => x !== "bad");
  assert.deepEqual(w.map(x => [x.n, x.lamports]), [["a", 5e8], ["e", 3e8]]); assert.deepEqual(await winners([{ n: "x", w: W, r: -1 }], 1e9, async () => true), []); });
test("a round is paid once, whatever happens to the transaction", async () => {
  const disk = new Map(), now = 500001 * HOUR + 5 * 6e4; process.env.PAYOUT_SECRET = "x"; let sent = [], status = "waiting", bal = 1e9 + KEEP;
  Object.assign(_blob, { read: async n => n === "board2.json" ? { rounds: [{ r: 500000, top: [{ n: "a", w: W, r: 9 }, { n: "b", w: W2, r: 5 }] }] } : disk.get(n) && JSON.parse(disk.get(n)), write: async (n, d) => disk.set(n, JSON.stringify(d)), put: async (n, d) => { if (disk.has(n)) throw new Error("exists"); disk.set(n, d); }, list: async ({ prefix }) => ({ blobs: [...disk].filter(([n]) => n.startsWith(prefix)).map(([pathname, data]) => ({ pathname, data })), hasMore: false }) });
  const io = { chain: () => ({ me: "me", balance: async () => bal, holds: async () => 1e9, canReceive: async () => true, sign: async w => ({ sig: "s" + (sent.length + 1), wire: "w", lvbh: 1, w }), send: async () => sent.push(1), settle: async () => status }) };
  await pay(now, io); assert.equal(sent.length, 1); await pay(now + 6e4, io); assert.equal(sent.length, 1, "still waiting, nothing new is sent"); status = "expired"; let n = 0; const wait = io.chain; io.chain = () => ({ ...wait(), settle: async () => n++ ? "paid" : "expired" }); await pay(now + 12e4, io); assert.equal(sent.length, 2);
  status = "paid"; io.chain = wait; const r = await pay(now + 18e4, io); assert.equal(sent.length, 2); assert.equal(r.past.length, 1); assert.deepEqual(r.past[0].win.map(w => w.sol), [.5, .3]); assert.equal(r.sum, .8);
  assert.equal((await pay(now + 18e4 + 1e3, io)).note, "busy"); delete process.env.PAYOUT_SECRET;
});
