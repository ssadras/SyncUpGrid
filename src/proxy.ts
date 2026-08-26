import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Content-Security-Policy is set here (nonce-based) rather than as a static
// header in next.config.ts. Next.js injects small inline <script> tags on
// every page for RSC/hydration data — without a nonce those get silently
// blocked by the browser under a strict `script-src 'self'`, and the app
// never hydrates (buttons/forms fall back to native, JS-free HTML behavior
// with no client-side validation or error messages). 'unsafe-inline' would
// "fix" that too, but it defeats the point of having a CSP at all — see
// node_modules/next/dist/docs/01-app/02-guides/content-security-policy.md.
//
// Only enforced in production, matching the other security headers in
// next.config.ts — dev mode is left alone so Turbopack HMR etc. keep working.
export function proxy(request: NextRequest) {
  const requestHeaders = new Headers(request.headers);

  if (process.env.NODE_ENV !== "production") {
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
    // Inline style *attributes* (the grid's dynamic column layout, see
    // AvailabilityGrid.tsx) aren't covered by nonces — CSP nonces only gate
    // <style> elements, not the style="" attribute — so this stays
    // 'unsafe-inline' regardless.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");

  // Set on the forwarded request too: Next.js reads the nonce back out of
  // the request's own CSP header during SSR to auto-apply it to the
  // framework/page scripts it injects (see the docs link above).
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    {
      source: "/((?!api|_next/static|_next/image|favicon.ico).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
