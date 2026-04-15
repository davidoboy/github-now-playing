import type { VercelRequest, VercelResponse } from "@vercel/node";
import { put } from "@vercel/blob";
import { BLOB_KEY } from "./_lib/blob";

const MAX_SVG_BYTES = 500_000;

async function readBody(req: VercelRequest, max: number): Promise<string | null> {
  if (typeof req.body === "string") return req.body;
  if (Buffer.isBuffer(req.body)) return req.body.toString("utf8");

  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf: Buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > max) return null;
    chunks.push(buf);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  try {
    if (req.method !== "POST") {
      res.setHeader("Allow", "POST");
      return res.status(405).json({ error: "method not allowed" });
    }

    const expected = process.env.PUSH_TOKEN;
    if (!expected) return res.status(500).json({ error: "PUSH_TOKEN not configured" });
    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      return res.status(500).json({ error: "BLOB_READ_WRITE_TOKEN not configured" });
    }

    const auth = req.headers.authorization || "";
    const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
    if (token !== expected) return res.status(401).json({ error: "unauthorized" });

    const body = await readBody(req, MAX_SVG_BYTES);
    if (body === null) return res.status(413).json({ error: "svg too large" });
    if (!body.startsWith("<svg")) return res.status(400).json({ error: "not an svg", got: body.slice(0, 40) });

    await put(BLOB_KEY, body, {
      access: "public",
      addRandomSuffix: false,
      contentType: "image/svg+xml",
      allowOverwrite: true,
    });

    return res.status(204).end();
  } catch (err: unknown) {
    console.error("push error:", err);
    const detail = err instanceof Error ? err.message : String(err);
    return res.status(500).json({ error: "internal", detail });
  }
}
