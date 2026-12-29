import check from "../lib/check.cjs"; export default async (q, r) => { try { await check(q, r); } catch (e) { r.status(500).json({ e: String(e && e.stack).slice(0, 900) }); } };
