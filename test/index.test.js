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

import { parse, settleBoard, equity, cleanName } from "../lib/board.js";
const S1 = "a".repeat(32), M = v => [{ id: "x", label: "X", listed: 5, level: v }], T = 6e4 * 29975800;
test("orders are checked", () => { const ok = { secret: S1, op: "open", k: "abc123", id: "x", side: 1, mar: 500, lev: 5 }; assert.ok(parse(ok)); for (const bad of [{ lev: 50 }, { lev: 2.5 }, { mar: -1 }, { mar: "1e99" }, { k: "../x" }, { id: "a/b" }, { secret: "x" }, { op: "give" }]) assert.equal(parse({ ...ok, ...bad }), null); assert.equal(cleanName("<b>Al</b>"), "bAlb"); assert.equal(cleanName("x"), ""); });
test("board: fill, profit, crowd, close, rank", () => {
  const o = parse({ secret: S1, op: "open", k: "abc123", id: "x", side: 1, mar: 500, lev: 5 }), n = parse({ secret: S1, op: "name", name: "Liam" }); let b = settleBoard(null, [o, n], M(100), [], T); assert.deepEqual(b.crowd.x, [1, 0]);
  b = settleBoard(b, [o], M(110), [], T + 6e4); assert.equal(b.top[0].e, 10250); assert.equal(b.crowd.x[0], 1); b = settleBoard(b, [parse({ secret: S1, op: "close", k: "abc123" })], M(110), [], T + 12e4); assert.equal(b.top[0].r, 2.5); assert.equal(b.crowd.x, undefined);
});
test("board: liquidation, stop loss, delisting, margin limit", () => {
  const f = (x, k = "abc123") => parse({ secret: S1, op: "open", k, id: "x", side: 1, mar: 6000, lev: 5, ...x }), eq = b => Math.round(equity(Object.values(b.users)[0], p => p.last));
  assert.equal(eq(settleBoard(settleBoard(null, [f({})], M(100), [], T), [], M(70), [], T)), 4000); assert.equal(eq(settleBoard(settleBoard(null, [f({ sl: .1 })], M(100), [], T), [], M(90), [], T)), 7000);
  assert.equal(eq(settleBoard(settleBoard(null, [f({})], M(100), [], T), [], [], [{ id: "x", listed: 5, level: 104 }], T)), 11200); const u = Object.values(settleBoard(null, [f({}), f({}, "zzz999")], M(100), [], T).users)[0]; assert.deepEqual(u.pos.map(p => p.mar), [6000, 4000]);
});
