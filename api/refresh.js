import { refresh } from "../lib/refresh.js";
// Called by the cron every minute. Open to call, but it does nothing if the last run is under 45 seconds old.
export default async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  try { const { data, ...info } = await refresh(); res.json(info); } catch (e) { console.error(e); res.status(500).json({ error: "Refresh failed" }); }
};
