import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SEO_ROUTES, NOINDEX_STATIC_ROUTES, seoUrlForPath, seoRelatedLinks } from "../src/seo/seoConfig.js";

const read = route => readFileSync(`dist${route === "/" ? "" : route}/index.html`, "utf8");
let count = 0;
for (const [route, seo] of Object.entries(SEO_ROUTES)) {
  const html = read(route);
  assert.equal(html.match(/<link rel="canonical"/g)?.length, 1, route);
  assert.ok(html.includes(`rel="canonical" href="${seoUrlForPath(route)}"`), route);
  assert.equal(html.match(/id="app-boot-shell"/g)?.length, 1);
  assert.equal(html.includes('id="seo-preview"'), !!seo.preview, route);
  if (!seo.preview) continue;
  count++;
  assert.equal(html.match(/<h1>/g)?.length, 1);
  assert.ok(html.includes(`<h1>${seo.preview.title}</h1>`), route);
  assert.equal(seoRelatedLinks(route).length, 3);
  for (const { href } of seoRelatedLinks(route)) {
    assert.ok(SEO_ROUTES[href] && href !== route && html.includes(`href="${href}/"`), href);
  }
}
assert.equal(count, 8);
assert.ok(!read("/").includes("seo-preview"));
for (const route of NOINDEX_STATIC_ROUTES) {
  const html = read(route);
  assert.match(html, /name="robots" content="noindex/);
  assert.ok(!html.includes("seo-preview"), route);
}
console.log("PASS public previews, related links, canonical URLs and private shells");
