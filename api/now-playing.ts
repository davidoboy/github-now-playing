import type { VercelRequest, VercelResponse } from "@vercel/node";
import { head } from "@vercel/blob";
import { BLOB_KEY } from "./_lib/blob";

const IDLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="130" viewBox="0 0 420 130">
  <rect width="420" height="130" fill="#0b0b0d"/>
  <rect x="8" y="8" width="404" height="114" rx="16" fill="#16161a" stroke="#26262b"/>
  <text x="210" y="70" fill="#8a8a92" text-anchor="middle" font-family="-apple-system, system-ui" font-size="13" font-weight="500">Waiting for first push…</text>
</svg>`;

function setSvgHeaders(res: VercelResponse) {
  res.setHeader("Content-Type", "image/svg+xml; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=1, s-maxage=1, stale-while-revalidate=30");
}

export default async function handler(_req: VercelRequest, res: VercelResponse) {
  try {
    const info = await head(BLOB_KEY);
    const url = `${info.url}?_=${info.uploadedAt ? new Date(info.uploadedAt).getTime() : Date.now()}`;
    const r = await fetch(url, { cache: "no-store" });
    if (!r.ok) throw new Error(`blob fetch ${r.status}`);
    const body = await r.text();
    setSvgHeaders(res);
    return res.status(200).send(body);
  } catch {
    setSvgHeaders(res);
    return res.status(200).send(IDLE_SVG);
  }
}
