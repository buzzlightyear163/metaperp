import { read } from "../lib/store.js";
// Coin logos from our own address, so a share card can be saved as an image. Only two known picture hosts are used.
const OK = new Set(["static.datapi.jup.ag", "dd.dexscreener.com"]);
export default async (req, res) => {
  const m = String(req.query.m || ""); if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(m)) return res.status(400).end();
  const d = await read("book4.json"), c = [...(d?.metas || []).flatMap(x => x.coins), ...(d?.feed || [])].find(c => c.mint === m), urls = [c?.icon, `https://dd.dexscreener.com/ds-data/tokens/solana/${m}.png?size=lg`].filter(Boolean);
  for (const u of urls) try {
    if (!OK.has(new URL(u).hostname)) continue; const r = await fetch(u, { signal: AbortSignal.timeout(6000), redirect: "error" }), t = (r.headers.get("content-type") || "").split(";")[0]; if (!r.ok || !/^image\/(png|jpe?g|webp|gif|avif)$/.test(t)) continue;
    const b = Buffer.from(await r.arrayBuffer()); if (b.length > 4e6) continue; res.setHeader("Content-Type", t); res.setHeader("X-Content-Type-Options", "nosniff"); res.setHeader("Cache-Control", "public, max-age=86400, s-maxage=604800"); return res.end(b);
  } catch {}
  res.setHeader("Cache-Control", "public, max-age=600"); res.status(404).end();
};
