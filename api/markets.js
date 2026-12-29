import { HOLD, SHARE, SPLIT } from "../lib/coin.js";
import { read } from "../lib/store.js";
import { view } from "../lib/refresh.js";
// Every listed meta, or the five-minute candles of one meta when ?id= is given.
export default async (req, res) => {
  const d = await read("book4.json"), id = typeof req.query.id === "string" ? req.query.id.slice(0, 80) : "";
  if (!d) { res.setHeader("Cache-Control", "no-store"); return res.status(503).json({ error: "No markets yet" }); }
  res.setHeader("Cache-Control", "public, max-age=0, s-maxage=10, stale-while-revalidate=30");
  if (!id) { const [b, pot] = await Promise.all([read("board2.json"), read("pot.json")]); return res.json({ ...view(d), crowd: b?.crowd || {}, top: b?.top || [], players: b?.players || 0, round: b?.round || 0, last: b?.rounds?.[0] ? { r: b.rounds[0].r, top: b.rounds[0].top.slice(0, 3) } : null, pot, rules: { hold: HOLD, share: SHARE, split: SPLIT } }); }
  const m = d.metas.find(x => x.id === id); if (!m) return res.status(404).json({ error: "That meta is not listed" });
  res.json({ at: d.at, id, listed: m.listed, candles: m.candles });
};
