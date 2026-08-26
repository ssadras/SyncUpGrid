"use client";

import { useEffect, useState } from "react";

/**
 * Renders a locale-formatted timestamp, but only after mount. Formatting on
 * the server risks a locale/timezone mismatch with the browser, which React
 * flags as a hydration error — safer to render a stable placeholder first.
 */
export default function Timestamp({ iso }: { iso: string }) {
  const [text, setText] = useState<string | null>(null);

  useEffect(() => {
    // Formatting after mount (rather than during render) avoids an SSR/CSR
    // hydration mismatch when server and browser locales/timezones differ.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setText(new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }));
  }, [iso]);

  return <span>{text ?? "…"}</span>;
}
