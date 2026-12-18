import type { NextRequest } from "next/server";

/**
 * Reads a JSON request body with a size cap. Returns null for invalid JSON
 * *and* for oversized bodies, so callers' existing "bad body" 400 paths cover
 * both — same shape as the `req.json().catch(() => null)` this replaces.
 *
 * Content-Length is checked first to reject honest oversized requests without
 * reading anything, but chunked bodies have no Content-Length (and the header
 * can lie), so the stream is also counted and aborted once it passes the cap.
 */
// Typed `any` (like the req.json() it replaces) because routes validate fields individually.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function readJsonBody(req: NextRequest, maxBytes = 64 * 1024): Promise<any> {
  const declared = Number(req.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) return null;
  if (!req.body) return null;

  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      received += value.byteLength;
      if (received > maxBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    return null;
  }
}
