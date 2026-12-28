"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { pages } = require("../scripts/link-cards.cjs");
const { inputs } = require("../scripts/live-worlds.cjs");
const { slugs, tabTitle } = require("../play/travel.js");
const asset = file => readFileSync(resolve(__dirname, "..", file));

test("every first response has one short title, canonical link and static card", () => {
  const entries = pages();
  const { lineup, worlds } = inputs();
  const expected = new Map([
    ["index.html", ["/", "Tab Tourist"]],
    ["catalog.html", ["/catalog.html", "Worlds"]],
    ["play/index.html", ["/", "Tab Tourist"]],
  ]);
  for (const { id } of lineup.filter(g => !g.disabled)) {
    const slug = slugs[id];
    expected.set(slug + "/index.html", ["/" + slug, tabTitle(worlds.find(w => w.id === id))]);
  }
  assert.equal(entries.length, expected.size);
  const images = new Set();
  for (const { html, file, image } of entries) {
    const [path, title] = expected.get(file);
    expected.delete(file);
    const head = html.split("</head>")[0];
    const canonical = "https://tabtourist.com" + path;
    const single = (key, value) => {
      const matches = [...head.matchAll(/<meta (?:name|property)="([^"]+)" content="([^"]+)">/g)]
        .filter(m => m[1] === key);
      assert.equal(matches.length, 1, file + " " + key);
      if (value) assert.equal(matches[0][2], value);
      return matches[0][2];
    };
    assert.deepEqual([...head.matchAll(/<title>(.*?)<\/title>/g)].map(m => m[1]), [title]);
    assert.doesNotMatch(title, / · Tab Tourist/);
    assert.deepEqual([...head.matchAll(/<link rel="canonical" href="([^"]+)">/g)].map(m => m[1]), [canonical]);
    single("og:url", canonical);
    single("og:site_name", "Tab Tourist");
    single("og:title", title);
    single("og:description", single("description"));
    single("og:image", "https://tabtourist.com/" + image);
    single("og:image:width", "1200");
    single("og:image:height", "630");
    single("og:image:type", "image/jpeg");
    single("twitter:card", "summary_large_image");
    single("twitter:title", title);
    single("twitter:image", single("og:image"));
    single("twitter:image:alt", single("og:image:alt"));
    assert(!html.split("</head>")[1].includes(image), "cards should not load with the player");
    if (path !== "/" && path !== "/catalog.html") {
      single("author");
      assert(!images.has(image), "world reuses another destination's preview");
      assert(head.includes('href="/assets/tab.svg"'));
    }
    images.add(image);
  }
  assert.equal(expected.size, 0);
});

test("messaging assets are complete 1200 by 630 JPEGs", () => {
  for (const file of new Set(pages().map(p => p.image))) {
    const bytes = asset(file);
    assert.equal(bytes.readUInt16BE(0), 0xffd8);
    assert.equal(bytes.readUInt16BE(bytes.length - 2), 0xffd9);
    let offset = 2;
    while (offset < bytes.length - 9 && ![0xffc0,0xffc2].includes(bytes.readUInt16BE(offset))) {
      assert.equal(bytes[offset], 0xff);
      offset += 2 + bytes.readUInt16BE(offset + 2);
    }
    assert(offset < bytes.length - 9, "no JPEG frame header");
    assert.equal(bytes.readUInt16BE(offset+5), 630);
    assert.equal(bytes.readUInt16BE(offset+7), 1200);
  }
});

test("the transparent favicon and touch icon remain available", () => {
  for (const size of [32, 180]) {
    const file = `assets/tab-${size}.png`;
    const png = asset(file);
    assert.equal(png.readUInt32BE(0), 0x89504e47);
    assert.equal(png.readUInt32BE(16), size);
    assert.equal(png.readUInt32BE(20), size);
    if (size === 32) assert.equal(png[25], 6, "RGBA icon required");
    for (const {html} of pages()) assert(html.split("</head>")[0].includes(file));
  }
  assert.match(asset("assets/tab.svg").toString(), /viewBox="0 0 32 32"/);
});

test("discovery files cover each distinct canonical URL once", () => {
  const canonical = new Set();
  for (const { html } of pages()) {
    const url = html.match(/<link rel="canonical" href="([^"]+)">/)[1];
    canonical.add(url);
    const schema = JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1]);
    assert.equal(schema.url, url);
    assert.equal(schema.isPartOf.url, "https://tabtourist.com/");
  }
  const links = Array.from(asset("sitemap.xml").toString().matchAll(/<loc>([^<]+)<\/loc>/g), m => m[1]);
  assert.deepEqual(new Set(links), canonical);
  assert.equal(links.length, canonical.size);
  assert(asset("robots.txt").toString().includes("Sitemap: https://tabtourist.com/sitemap.xml"));
  const key = "41197f768bb01252197ed9cd795a4a65";
  assert.equal(asset(key + ".txt").toString(), key);
});
