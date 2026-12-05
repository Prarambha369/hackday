#!/usr/bin/env node
// Build-time prerender (static generation) for the Cloudflare Pages build.
//
// `npm run build` first runs the normal client build (dist/) and an SSR build
// of src/entry-server.tsx (dist-ssr/). This script then renders each page to
// HTML and writes it into a copy of dist/index.html, so crawlers get the real
// headings and text instead of an empty <div id="root">. In the browser,
// src/main.tsx hydrates that HTML, so the look and behaviour are unchanged.
//
//   dist/index.html  ->  /       (home)
//   dist/cod.html    ->  /cod    (Pages serves /cod from cod.html, no redirect)
//   dist/404.html    ->  any other path, with HTTP status 404
//
// Each page also gets its own <title>, meta description, canonical and
// Open Graph / Twitter tags from src/data/seo.ts.

import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const ssrDir = path.join(root, "dist-ssr");

const { render, PAGES, SITE_URL } = await import(pathToFileURL(path.join(ssrDir, "entry-server.js")).href);
const template = readFileSync(path.join(dist, "index.html"), "utf8");

const escapeAttr = (s) =>
  s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Replaces one tag in the template; fails the build if the tag is missing. */
function replaceOnce(html, pattern, replacement, what) {
  if (!pattern.test(html)) throw new Error(`prerender: ${what} not found in dist/index.html`);
  return html.replace(pattern, replacement);
}

function withHead(html, { title, description, url, noindex }) {
  const t = escapeAttr(title);
  const d = escapeAttr(description);
  html = replaceOnce(html, /<title>[\s\S]*?<\/title>/, `<title>${t}</title>`, "<title>");
  html = replaceOnce(html, /<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${d}" />`, "meta description");
  html = replaceOnce(html, /<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${t}" />`, "og:title");
  html = replaceOnce(html, /<meta property="og:description" content="[^"]*" \/>/, `<meta property="og:description" content="${d}" />`, "og:description");
  html = replaceOnce(html, /<meta name="twitter:title" content="[^"]*" \/>/, `<meta name="twitter:title" content="${t}" />`, "twitter:title");
  html = replaceOnce(html, /<meta name="twitter:description" content="[^"]*" \/>/, `<meta name="twitter:description" content="${d}" />`, "twitter:description");
  if (noindex) {
    html = replaceOnce(html, /\s*<link rel="canonical" href="[^"]*" \/>/, "", "canonical");
    html = replaceOnce(html, /<meta property="og:url" content="[^"]*" \/>/, `<meta name="robots" content="noindex" />`, "og:url");
  } else {
    html = replaceOnce(html, /<link rel="canonical" href="[^"]*" \/>/, `<link rel="canonical" href="${url}" />`, "canonical");
    html = replaceOnce(html, /<meta property="og:url" content="[^"]*" \/>/, `<meta property="og:url" content="${url}" />`, "og:url");
  }
  return html;
}

function page(route, head, file) {
  const body = render(route);
  if (!body) throw new Error(`prerender: ${route} rendered empty`);
  let html = withHead(template, head);
  html = replaceOnce(html, /<div id="root"><\/div>/, `<div id="root">${body}</div>`, '<div id="root">');
  writeFileSync(path.join(dist, file), html);
  console.log(`prerender: ${route} -> dist/${file} (${html.length} bytes)`);
}

for (const meta of [PAGES.home, PAGES.cod]) {
  const url = meta.path === "/" ? `${SITE_URL}/` : `${SITE_URL}${meta.path}`;
  page(meta.path, { ...meta, url }, meta.path === "/" ? "index.html" : `${meta.path.slice(1)}.html`);
}
page(
  "/404",
  {
    title: "Page not found | HackDay Butwal",
    description: "This page does not exist on the HackDay Butwal site. Go back to the home page for the event recap, schedule, challenges and FAQ.",
    noindex: true,
  },
  "404.html",
);

rmSync(ssrDir, { recursive: true, force: true });
