// deno test supabase/functions/chat/guard_test.ts
import { clientIp, hashIp, isAllowedOrigin } from "./guard.ts";

const eq = (a: unknown, b: unknown) => {
  if (a !== b) throw new Error(`expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
};

Deno.test("origin: only the site's own origins", () => {
  eq(isAllowedOrigin("https://hackday.butwalhacks.com"), true);
  eq(isAllowedOrigin("http://localhost:8080"), true);
  eq(isAllowedOrigin(null), false);
  eq(isAllowedOrigin(""), false);
  eq(isAllowedOrigin("https://evil.example"), false);
  eq(isAllowedOrigin("https://hackday.butwalhacks.com.evil.example"), false);
});

Deno.test("client IP from proxy headers", () => {
  eq(clientIp(new Headers({ "cf-connecting-ip": "1.2.3.4", "x-forwarded-for": "9.9.9.9" })), "1.2.3.4");
  eq(clientIp(new Headers({ "x-forwarded-for": " 5.6.7.8 , 10.0.0.1" })), "5.6.7.8");
  eq(clientIp(new Headers()), "unknown");
});

Deno.test("IP hash is stable hex and hides the IP", async () => {
  const h = await hashIp("1.2.3.4");
  eq(h, await hashIp("1.2.3.4"));
  eq(/^[0-9a-f]{64}$/.test(h), true);
  eq(h === (await hashIp("1.2.3.5")), false);
});
