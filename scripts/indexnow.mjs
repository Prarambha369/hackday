#!/usr/bin/env node
// IndexNow submitter for hackday.butwalhacks.com (no dependencies).
//
//   node scripts/indexnow.mjs changed --base <sha> --head <sha> [--dry-run]
//     Submits URLs that are new or changed between two commits: new <loc>s or
//     changed <lastmod>s in public/sitemap.xml, plus pages whose source files
//     changed (see PAGE_RULES).
//   node scripts/indexnow.mjs all [--dry-run]
//     Submits every <loc> in the live sitemap.
//   node scripts/indexnow.mjs key
//     Prints the IndexNow key (from public/<32 hex>.txt).
//
// Before submitting, it waits until the live key file returns exactly the key.
// Checking the body, not just the status, guards against a fallback page
// (Pages once answered any missing path with index.html and status 200).

import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";

const HOST = "hackday.butwalhacks.com";
const ORIGIN = `https://${HOST}`;
const ENDPOINT = "https://api.indexnow.org/indexnow";
const SITEMAP_PATH = "public/sitemap.xml";
const POLL_TIMEOUT_MS = 10 * 60 * 1000;
const POLL_INTERVAL_MS = 15 * 1000;

// Which pages a changed file affects. First match wins. "*" means every URL in
// the sitemap. Files that match nothing (workflows, docs, lockfile...) affect
// no page.
const PAGE_RULES = [
  [/^public\/([0-9a-f]{32}\.txt|robots\.txt|sitemap\.xml|_headers|_redirects)$/, []],
  [/^src\/(pages|components)\/CodeOfConduct\.tsx$/, ["/cod"]],
  [/^src\/pages\/NotFound\.tsx$/, []],
  [/^src\/pages\/Index\.tsx$/, ["/"]],
  [/^src\/components\/(Navbar|Footer|ThemeToggle)\.tsx$/, ["*"]],
  [/^src\/components\/ui\//, ["*"]],
  [/^(src\/(data\/seo\.ts|AppShell\.tsx|entry-server\.tsx|main\.tsx)|scripts\/prerender\.mjs)$/, ["*"]],
  [/^src\/(components|data|assets)\//, ["/"]],
  [/^(src\/|public\/|index\.html$|tailwind\.config\.|postcss\.config\.|vite\.config\.)/, ["*"]],
];

const args = process.argv.slice(2);
const mode = args[0];
const flag = (name) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? undefined : args[i + 1];
};
const dryRun = args.includes("--dry-run");

function readKey() {
  const files = readdirSync("public").filter((f) => /^[0-9a-f]{32}\.txt$/.test(f));
  if (files.length !== 1) throw new Error(`expected one public/<32 hex>.txt key file, found ${files.length}`);
  const key = readFileSync(`public/${files[0]}`, "utf8").trim();
  if (`${key}.txt` !== files[0]) throw new Error(`key file ${files[0]} does not contain its own name`);
  return key;
}

function parseSitemap(xml) {
  const map = new Map();
  for (const [, body] of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const loc = body.match(/<loc>\s*([^<\s]+)\s*<\/loc>/)?.[1];
    const lastmod = body.match(/<lastmod>\s*([^<\s]+)\s*<\/lastmod>/)?.[1] ?? "";
    // IndexNow rejects URLs on any other host.
    if (loc && loc.startsWith(`${ORIGIN}/`)) map.set(loc, lastmod);
  }
  return map;
}

const git = (...a) => execFileSync("git", a, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const isZero = (sha) => !sha || /^0+$/.test(sha);

function sitemapAt(sha) {
  if (isZero(sha)) return new Map();
  try {
    return parseSitemap(git("show", `${sha}:${SITEMAP_PATH}`));
  } catch {
    return new Map();
  }
}

function changedUrls(base, head) {
  const before = sitemapAt(base);
  const after = sitemapAt(head);
  const all = [...after.keys()];
  const urls = new Set();

  for (const [loc, lastmod] of after) {
    if (!before.has(loc) || before.get(loc) !== lastmod) urls.add(loc);
  }

  const files = isZero(base)
    ? git("ls-tree", "-r", "--name-only", head).split("\n")
    : git("diff", "--name-only", base, head).split("\n");
  for (const file of files.filter(Boolean)) {
    const rule = PAGE_RULES.find(([re]) => re.test(file));
    if (!rule) continue;
    for (const path of rule[1]) {
      if (path === "*") all.forEach((u) => urls.add(u));
      else if (after.has(ORIGIN + path)) urls.add(ORIGIN + path);
    }
  }
  return [...urls];
}

async function fetchText(url) {
  const res = await fetch(`${url}?nocache=${Date.now()}`, {
    headers: { "Cache-Control": "no-cache" },
    redirect: "manual",
  });
  return { status: res.status, text: await res.text() };
}

async function waitForKey(key) {
  const url = `${ORIGIN}/${key}.txt`;
  const deadline = Date.now() + POLL_TIMEOUT_MS;
  for (;;) {
    try {
      const { status, text } = await fetchText(url);
      if (status === 200 && text.trim() === key) return;
      console.log(`key file not live yet (HTTP ${status}), retrying`);
    } catch (err) {
      console.log(`key file fetch failed (${err.message}), retrying`);
    }
    if (Date.now() > deadline) throw new Error(`${url} did not serve the key within ${POLL_TIMEOUT_MS / 60000} min`);
    await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
  }
}

async function submit(key, urlList) {
  const body = { host: HOST, key, keyLocation: `${ORIGIN}/${key}.txt`, urlList };
  console.log(JSON.stringify(body, null, 2));
  if (dryRun) {
    console.log("dry run: not submitting");
    return;
  }
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  console.log(`IndexNow responded HTTP ${res.status} ${text}`);
  if (res.status !== 200 && res.status !== 202) process.exit(1);
}

async function main() {
  const key = readKey();
  if (mode === "key") {
    console.log(key);
    return;
  }

  let urls;
  if (mode === "changed") {
    const base = flag("base");
    const head = flag("head") ?? "HEAD";
    urls = changedUrls(base, head);
    console.log(`changed URLs between ${base || "(none)"} and ${head}: ${urls.length}`);
  } else if (mode === "all") {
    urls = null; // read from the live sitemap after the key is live
  } else {
    console.error("usage: indexnow.mjs changed --base <sha> --head <sha> | all | key  [--dry-run]");
    process.exit(2);
  }

  if (urls && urls.length === 0) {
    console.log("nothing to submit");
    return;
  }

  if (!dryRun) await waitForKey(key);

  if (urls === null) {
    const { status, text } = await fetchText(`${ORIGIN}/sitemap.xml`);
    urls = [...parseSitemap(text).keys()];
    if (status !== 200 || urls.length === 0) throw new Error(`live sitemap unusable (HTTP ${status}, ${urls.length} URLs)`);
  }

  await submit(key, urls);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
