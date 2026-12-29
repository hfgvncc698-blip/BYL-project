import assert from "node:assert/strict";
import { SEO_ROUTES, SITE_URL, publicIndexTarget, getSeoForPath, seoUrlForPath } from "../src/seo/seoConfig.js";

for (const route of Object.keys(SEO_ROUTES)) {
  const canonical = seoUrlForPath(route);
  const alias = new URL(canonical + "index.html?utm_source=test#section");
  const target = new URL(publicIndexTarget(alias), SITE_URL);
  assert.equal(target.href, canonical + "?utm_source=test#section");
  assert.equal(publicIndexTarget(target), null);
  const seo = getSeoForPath(target.pathname);
  assert.equal(seo.robots, "index,follow");
  assert.equal(seoUrlForPath(seo.canonicalPath), canonical);
}
for (const pathname of ["/admin/index.html", "/login/index.html", "/unknown/index.html", "//index.html", "/about//index.html"]) {
  assert.equal(publicIndexTarget({pathname, search: "", hash: ""}), null);
}
console.log("PASS public index aliases, canonical URLs, parameters and excluded paths");
