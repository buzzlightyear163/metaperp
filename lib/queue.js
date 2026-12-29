// Orders are stored as empty files whose name is the order itself, so reading the queue is one list call.
import { put, list, del } from "@vercel/blob";
const P = "orders/";
export const add = o => put(`${P}${Date.now()}_${Math.random().toString(36).slice(2, 8)}_${Buffer.from(JSON.stringify(o)).toString("base64url")}`, "1", { access: "public", addRandomSuffix: false, contentType: "text/plain" });
export async function pending() {
  try { const { blobs } = await list({ prefix: P, limit: 1000 }); return blobs.sort((a, b) => a.pathname < b.pathname ? -1 : 1).map(b => { try { return { url: b.url, o: JSON.parse(Buffer.from(b.pathname.split("_").slice(2).join("_"), "base64url")) }; } catch { return { url: b.url, o: null }; } }); } catch (e) { console.error(e); return []; }
}
export const clear = urls => urls.length ? del(urls) : null;
