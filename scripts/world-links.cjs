"use strict";

const assert = require("node:assert/strict");
const {writeFileSync} = require("node:fs");
const {resolve} = require("node:path");
const {extend} = require("../src/hosted.js");
const {slugs: pins} = require("../play/travel.js");
const saved = require("../data/world-slugs.json");

// Keep old addresses reserved even if a listing is removed. Never let a
// generated route shadow a real top-level directory or deployment endpoint.
const reserved = ["api", "assets", "data", "play", "src", "index", "catalog", "robots", "sitemap", "llms", "wp-admin", "phpmyadmin"];
function normalize(text) {
  return (text || "").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 72).replace(/-$/, "");
}

function assignSlugs(rows, registry = saved) {
  const used = new Set(reserved);
  for (const [id, slug] of Object.entries(registry)) {
    assert.match(id, /^[a-f0-9]{12}$/);
    assert.match(slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert(!used.has(slug), "Duplicate or reserved world path: " + slug);
    used.add(slug);
  }
  const slugs = {};
  for (const {id, name, maker} of [...rows].sort((a,b)=>a.id.localeCompare(b.id,"en"))) {
    assert.match(id, /^[a-f0-9]{12}$/);
    assert(!Object.hasOwn(slugs, id), "Duplicate world ID " + id);
    if (registry[id]) {
      slugs[id] = registry[id];
      continue;
    }
    const base = normalize(name) || "world-" + id;
    let slug = base;
    if (used.has(slug) && normalize(maker)) slug = base + "-" + normalize(maker);
    if (used.has(slug)) slug = base + "-" + id;
    assert(!used.has(slug), "Save a unique alias for " + id);
    slugs[id] = slug;
    used.add(slug);
  }
  return slugs;
}

// The player merges validated supplements into the catalog. Include the same
// entries after their review expires so a link can still show the original
// listing. This table grants no playback permission or device qualification.
function worldLinks(catalog, retired) {
  const rows = catalog.worlds.slice();
  extend(rows, Date.now(), true);
  const worlds = rows.filter(w => !retired.has(w.id));
  const slugs = assignSlugs(worlds);
  for (const [id, path] of Object.entries(pins))
    if (slugs[id]) assert.equal(slugs[id],path,"A pinned URL changed");
  return {worlds, slugs};
}

module.exports = {worldLinks, assignSlugs};

// Freeze newly added aliases at intake. Builds work for new entries even
// before a freeze, and previously assigned names survive title changes.
if (require.main === module) {
  const {publicCatalog, retired} = require("./world-export.cjs");
  const {slugs} = worldLinks(publicCatalog(), retired);
  const merged = Object.entries({...saved, ...slugs}).sort(([a],[b])=>a.localeCompare(b,"en"));
  // Keep the repository snapshot useful, but always generate the deployed
  // sitemap from the exact set of pages being written to dist.
  const {pages,sitemap} = require("./link-cards.cjs");
  writeFileSync(resolve(__dirname, "../sitemap.xml"), sitemap(pages()));
  writeFileSync(resolve(__dirname, "../data/world-slugs.json"), JSON.stringify(Object.fromEntries(merged), null, 2) + "\n");
}
