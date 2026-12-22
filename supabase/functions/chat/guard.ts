export const ALLOWED_ORIGINS = new Set([
  "https://hackday.butwalhacks.com",
  "https://hackday-butwal.pages.dev",
  "https://hackday-navy.vercel.app",
  "http://localhost:8080",
  "http://127.0.0.1:8080",
]);

/** Browsers always send Origin on this cross-origin POST, so a missing one means a script. */
export const isAllowedOrigin = (origin: string | null): boolean =>
  !!origin && ALLOWED_ORIGINS.has(origin);

// shortcut: trusts the first x-forwarded-for hop, which a script can try to spoof;
// the site-wide daily cap in chat_rate_limit() still bounds spend. Upgrade to Turnstile if abused.
export const clientIp = (headers: Headers): string =>
  headers.get("cf-connecting-ip")?.trim() ||
  headers.get("x-forwarded-for")?.split(",")[0].trim() ||
  "unknown";

/** Store a hash, not the raw IP. */
export const hashIp = async (ip: string): Promise<string> => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
};
