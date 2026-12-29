import { parse, uid } from "../lib/board.js";
import { add } from "../lib/queue.js";
const seen = new Map(); // a light brake per visitor, per running instance
export default async (req, res) => {
  res.setHeader("Cache-Control", "no-store"); if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0], now = Date.now(), l = (seen.get(ip) || []).filter(t => now - t < 6e4); if (l.length >= 30) return res.status(429).json({ error: "Too many orders. Wait a minute." }); l.push(now); seen.set(ip, l); if (seen.size > 5000) seen.clear();
  let b = req.body; if (typeof b === "string") try { b = JSON.parse(b); } catch { b = null; }
  const o = parse(b); if (!o) return res.status(400).json({ error: "That order is not valid" });
  try { await add(o); res.json({ ok: true, u: uid(b.secret).slice(0, 6), name: o.n }); } catch (e) { console.error(e); res.status(500).json({ error: "Could not save that" }); }
};
