import type { NextConfig } from "next";

// Content-Security-Policy is NOT here — it's nonce-based and set per-request
// in src/proxy.ts instead, since Next.js needs a fresh nonce per response to
// allow its own inline hydration scripts under a strict script-src. See the
// comment in proxy.ts for why a static CSP here breaks the app.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  async headers() {
    // Dev mode (Turbopack HMR, React DevTools, etc.) doesn't need — and could
    // conflict with — a locked-down CSP. Only enforce these in production.
    if (process.env.NODE_ENV !== "production") return [];
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
