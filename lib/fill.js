// What an order fills at: the index, priced by the server a moment after the order came in.
import { read } from "./store.js";
import { quotes } from "./refresh.js";
const kept = new Map(), sleep = ms => new Promise(r => setTimeout(r, ms));
export async function fill(id, wait = 2500) {
  await sleep(wait); const now = Date.now(), c = kept.get(id); if (c && now - c.t < 1500) return c.f;
  const m = (await read("book4.json"))?.metas.find(x => x.id === id); if (!m) return null;
  const q = await quotes(Object.keys(m.units)); let v = 0;
  for (const [x, u] of Object.entries(m.units)) { const p = q[x]?.p, l = m.last[x]; v += u * (p && p < l * 4 && p > l / 4 ? p : l); }
  const f = { v: +(v || m.level).toPrecision(8), ls: m.listed }; kept.set(id, { t: Date.now(), f }); return f;
}
