// Small JSON files in Vercel Blob. One run writes them each minute, every visitor reads them.
import { put } from "@vercel/blob";
const base = () => { const id = (process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN?.split("_")[3] || "").replace(/^store_/, "").toLowerCase(); return id && `https://${id}.public.blob.vercel-storage.com`; };
export async function read(name) {
  if (!base()) return null;
  try { const r = await fetch(`${base()}/${name}?t=${Math.floor(Date.now() / 1e4)}`, { cache: "no-store", signal: AbortSignal.timeout(5000) }); return r.ok ? await r.json() : null; } catch { return null; }
}
export const write = (name, data) => put(name, JSON.stringify(data), { access: "public", allowOverwrite: true, addRandomSuffix: false, contentType: "application/json", cacheControlMaxAge: 60 });
