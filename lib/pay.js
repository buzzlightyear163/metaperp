// Pays the top three of the round that just ended, out of the pot wallet, in one transaction.
// The signed transaction is stored under a name that can only be created once before it is sent, so a round can't be paid twice.
import { list, put } from "@vercel/blob";
import { read, write } from "./store.js";
import { roundOf } from "./board.js";
import { MINT, HOLD, SPLIT, SHARE } from "./coin.js";
export const KEEP = 10_000_000, MIN = 30_000_000, SOL = 1e9; // lamports left for network fees, smallest pot worth paying
// One wallet can win once, a winner has to be in profit, and `ok` says if the wallet qualifies (holds the coin, can receive SOL).
export async function winners(top, pot, ok) {
  const out = [], seen = new Set();
  for (const t of top) { if (out.length === SPLIT.length) break; if (!(t.r > 0)) break; if (!t.w || seen.has(t.w)) continue; seen.add(t.w); if (await ok(t.w)) out.push({ n: t.n, w: t.w, r: t.r, lamports: Math.floor(pot * SPLIT[out.length] / 100) }); }
  return out;
}
const blob = { list, put, read, write };
const once = (name, data) => blob.put(name, JSON.stringify(data), { access: "public", addRandomSuffix: false, allowOverwrite: false, contentType: "application/json" });
const files = async prefix => { const out = []; let cursor; do { const l = await blob.list({ prefix, limit: 1000, cursor }); out.push(...l.blobs); cursor = l.hasMore ? l.cursor : null; } while (cursor); return out.sort((a, b) => a.pathname < b.pathname ? -1 : 1); };
export const _blob = blob;
const load = async b => { if (b.data) return JSON.parse(b.data); const r = await fetch(b.url, { cache: "no-store", signal: AbortSignal.timeout(6000) }); if (!r.ok) throw new Error("could not read " + b.pathname); return r.json(); };
const history = async () => Promise.all((await files("paid/")).slice(-12).reverse().map(load));

export async function pay(now = Date.now(), io = {}) {
  const raw = process.env.PAYOUT_SECRET?.trim(); if (!raw) return { note: "no pot wallet yet" };
  const lock = await blob.read("paylock.json"); if (lock?.at > now - 40e3) return { note: "busy" }; await blob.write("paylock.json", { at: now });
  const c = io.chain ? io.chain(raw) : (await import("./chain.cjs")).default.chain(raw), rd = roundOf(now), notes = [];
  const board = await blob.read("board2.json"), R = board?.rounds?.find(x => x.r === rd - 1); let past = await history();
  const due = R && !past.some(p => p.r === R.r);
  // creator fees sit in pump.fun's vault until someone asks for them to be split
  let fees = null; if (MINT) try { fees = await c.split(MINT, due || Math.floor(now / 6e4) % 5 === 0); if (fees.note) notes.push(fees.note); } catch (e) { notes.push("fees: " + String(e.message || e).slice(0, 140)); }
  if (due) {
    const done = async d => { const x = { r: R.r, at: Date.now(), win: [], ...d }; x.sum = (past[0]?.sum || 0) + x.win.reduce((n, w) => n + w.lamports, 0); await once(`paid/${R.r}.json`, x); past = [x, ...past]; notes.push(x.sig ? "paid " + x.sig : x.note); };
    const tries = await files(`pay/${R.r}-`), last = tries.length ? await load(tries.at(-1)) : null; let st = last ? await c.settle(last, 1) : "none";
    if (st === "paid") await done({ sig: last.sig, win: last.win });
    else if (st !== "waiting" && tries.length < 6) {
      const pot = await c.balance() - KEEP;
      if (pot < MIN) await done({ note: "The pot was too small and moved to the next round." });
      else {
        const win = await winners(R.top, pot, async w => w !== c.me && (!MINT || await c.holds(w, MINT) >= HOLD) && await c.canReceive(w));
        if (!win.length) await done({ note: "Nobody qualified, so the pot moved to the next round." });
        else { const tx = await c.sign(win), rec = { ...tx, win }; await once(`pay/${R.r}-${tries.length + 1}.json`, rec); await c.send(tx.wire); st = await c.settle(rec, 16); notes.push(st); if (st === "paid") await done({ sig: tx.sig, win }); }
      }
    } else notes.push(st);
  }
  const bal = Math.max(0, await c.balance() - KEEP), pot = { at: Date.now(), wallet: c.me, sol: +((bal + (fees?.waiting || 0)) / SOL).toFixed(4), locked: !!fees?.ours, share: fees?.ours || SHARE, sum: +((past[0]?.sum || 0) / SOL).toFixed(3), past: past.slice(0, 8).map(p => ({ r: p.r, at: p.at, sig: p.sig || "", note: p.note || "", win: p.win.map(w => ({ n: w.n, w: w.w, r: w.r, sol: +(w.lamports / SOL).toFixed(4) })) })) };
  await blob.write("pot.json", pot); return { ...pot, notes };
}
