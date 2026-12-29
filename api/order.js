import { parse, uid } from "../lib/board.js";
import { fill } from "../lib/fill.js";
import { add } from "../lib/queue.js";
const seen = new Map(); // a light brake per visitor, per running instance
export default async (req, res) => {
  res.setHeader("Cache-Control", "no-store"); if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0], now = Date.now(), l = (seen.get(ip) || []).filter(t => now - t < 6e4); if (l.length >= 30) return res.status(429).json({ error: "Too many orders. Wait a minute." }); l.push(now); seen.set(ip, l); if (seen.size > 5000) seen.clear();
  let b = req.body; if (typeof b === "string") try { b = JSON.parse(b); } catch { b = null; }
  const o = parse(b); if (!o) return res.status(400).json({ error: "That order is not valid" });
  try {
    if (o.o !== "n") { const f = await fill(o.i); if (!f) return res.status(409).json({ error: "That meta is not listed" }); Object.assign(o, f); }
    o.at = Date.now(); await add(o); res.json({ ok: true, u: uid(b.secret).slice(0, 6), name: o.n, v: o.v, ls: o.ls, at: o.at });
  } catch (e) { console.error(e); res.status(500).json({ error: "Could not save that" }); }
};
