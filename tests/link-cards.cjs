"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { pages, sitemap } = require("../scripts/link-cards.cjs");
const { publicCatalog, retired, publicFiles } = require("../scripts/world-export.cjs");
const { worldLinks, assignSlugs } = require("../scripts/world-links.cjs");
const { runInNewContext, Script } = require("node:vm");
const { worlds, slugs } = worldLinks(publicCatalog(),retired);
const { tabTitle } = require("../play/travel.js");
const asset = file => readFileSync(resolve(__dirname, "..", file));

test("every first response has one short title, canonical link and static card", () => {
  const entries = pages();
  const expected = new Map([
    ["index.html", ["/", "Tab Tourist"]],
    ["catalog.html", ["/catalog.html", "Worlds"]],
    ["play/index.html", ["/", "Tab Tourist"]],
  ]);
  for (const world of worlds) {
    const slug = slugs[world.id];
    const title = tabTitle(world);
    const duplicate = worlds.some(w => w.id !== world.id && tabTitle(w) === title);
    expected.set(slug + "/index.html", ["/" + slug, duplicate ? title + " by " + world.maker : title]);
  }
  assert.equal(entries.length, expected.size);
  const images = new Set();
  for (const { html, file, image } of entries) {
    const [path, rawTitle] = expected.get(file);
    const title = rawTitle.replaceAll("&", "&amp;").replaceAll('"',"&quot;").replaceAll("<","&lt;").replaceAll(">","&gt;");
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
    assert.deepEqual([...head.matchAll(/<title>(.*?)<\/title>/g)].map(m => m[1]), [
      file === "index.html" ? "Tab Tourist | Explore Playable Worlds" :
      file === "catalog.html" ? "World Catalog | Tab Tourist" : title,
    ]);
    assert.doesNotMatch(title, / · Tab Tourist/);
    assert.deepEqual([...head.matchAll(/<link rel="canonical" href="([^"]+)">/g)].map(m => m[1]), [canonical]);
    single("og:url", canonical);
    single("og:site_name", "Tab Tourist");
    single("og:title", title);
    single("og:description", single("description"));
    single("og:image", "https://tabtourist.com/" + image);
    assert.equal(image === "assets/share-midnight-atlas-1.jpg", path === "/", file);
    if (path === "/") assert.match(single("og:image:alt"), /globe at sunset/);
    if(image.endsWith(".webp")){
      single("og:image:type", "image/webp");
      assert.equal(asset(image).toString("ascii",8,12),"WEBP");
      assert(!head.includes("og:image:width"));
    }else{
      single("og:image:width", "1200");
      single("og:image:height", "630");
      single("og:image:type", "image/jpeg");
    }
    single("twitter:card", "summary_large_image");
    single("twitter:title", title);
    single("twitter:image", single("og:image"));
    single("twitter:image:alt", single("og:image:alt"));
    assert(!html.split("</head>")[1].includes(image), "cards should not load with the player");
    if (path !== "/" && path !== "/catalog.html") {
      single("author");
      if(image !== "assets/share-tab-tourist-1.jpg")
        assert(!images.has(image), "world reuses another destination's preview");
      assert(html.includes("<noscript><h1>"));
      assert(html.includes('href="/catalog.html"'));
      assert(!html.includes('src="play/'));
      assert(!html.includes('src="assets/'));
      assert(head.includes('href="/assets/tab.svg"'));
    }
    images.add(image);
  }
  assert.equal(expected.size, 0);
});

test("messaging assets are complete 1200 by 630 JPEGs", () => {
  for (const file of new Set(pages().map(p => p.image).filter(p=>p.endsWith(".jpg")))) {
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
    assert.equal(schema.image, html.match(/<meta property="og:image" content="([^"]+)">/)[1]);
    assert.equal(schema.isPartOf.url, "https://tabtourist.com/");
  }
  const links = Array.from(sitemap(pages()).matchAll(/<loc>([^<]+)<\/loc>/g), m => m[1]);
  assert.deepEqual(new Set(links), canonical);
  assert.equal(links.length, canonical.size);
  assert(asset("robots.txt").toString().includes("Sitemap: https://tabtourist.com/sitemap.xml"));
  const key = "41197f768bb01252197ed9cd795a4a65";
  assert.equal(asset(key + ".txt").toString(), key);
});

test("every public URL selects exactly its own record, including creator additions",()=>{
  const entries=pages();
  const startup=publicFiles().get("src/tour-picks.js");
  const TourPicks=runInNewContext(startup+";TourPicks");
  const script=new Script(asset("play/travel.js").toString()+";Travel");
  const all=worlds.map(w=>w.id);
  const known=new Set(Object.values(slugs));
  assert.equal(known.size,all.length);
  assert.equal(slugs["91d6ec148314"],"strada");
  assert.equal(slugs["a3e543f8f832"],"manhattan");
  const common=script.runInNewContext({TourPicks,URL,URLSearchParams});
  for(const {id} of require("../src/hosted-list.js")){
    if(retired.has(id))continue;
    assert.equal(common.link("https://tabtourist.com/",id),"https://tabtourist.com/"+slugs[id]);
  }
  for (const retiredId of retired) {
    assert(!Object.hasOwn(slugs,retiredId));
    assert(!Object.hasOwn(common.slugs,retiredId));
  }
  const routes=require("../vercel.json").routes;
  for(const w of worlds){
    const path="/"+slugs[w.id];
    const page=entries.find(p=>p.file===slugs[w.id]+"/index.html");
    const [,worldId,worldSlug]=page.html.match(/data-world-id="([^"]+)" data-world-slug="([^"]+)"/);
    assert.equal(worldId,w.id);
    assert.equal(worldSlug,slugs[w.id]);
    const document={documentElement:{dataset:{worldId,worldSlug}}};
    const travel=script.runInNewContext({document,TourPicks,URL,URLSearchParams});
    for(const suffix of ["","/","/index.html"]){
      assert.equal(travel.sharedId(all,"",path+suffix),w.id);
      assert.equal(travel.sharedId([],"",path+suffix),undefined);
    }
    for(const suffix of ["","/"]){
      const matches=routes.filter(r=>new RegExp("^"+r.src+"$").test(path+suffix));
      const rewrites=matches.filter(r=>r.dest);
      assert.equal(rewrites.length,1);
      const [route]=rewrites;
      assert.deepEqual(route.methods,["GET","HEAD"]);
      assert.equal((path+suffix).replace(new RegExp("^"+route.src+"$"),route.dest),"/"+page.file);
      assert(matches.some(r=>r.mitigate?.action==="deny"&&["POST","PUT","PATCH","DELETE"].every(m=>r.methods.includes(m))));
    }
    const schema=JSON.parse(page.html.match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1]);
    assert.equal(schema.about.name,w.name);
    assert.equal(schema.about.creator,w.maker);
    const canonical="https://tabtourist.com"+path;
    assert.equal(schema.url,canonical);
    assert.equal(travel.link("https://tabtourist.com/",w.id), canonical);
    if(w.status==="paused")assert(!page.html.includes("Open original</a>"));
  }
});

test("persistent aliases survive collisions, title edits and retired IDs",()=>{
  const held={aaaaaaaaaaaa:"metro",bbbbbbbbbbbb:"original"};
  const rows=[
    {id:"bbbbbbbbbbbb",name:"New title"},
    {id:"cccccccccccc",name:"Métro",maker:"@Amy"},
    {id:"dddddddddddd",name:"Métro",maker:"@Amy"},
    {id:"eeeeeeeeeeee",name:"落花归枝"},
    {id:"ffffffffffff",name:"API"},
  ];
  const expected={bbbbbbbbbbbb:"original",cccccccccccc:"metro-amy",dddddddddddd:"metro-dddddddddddd",
    eeeeeeeeeeee:"world-eeeeeeeeeeee",ffffffffffff:"api-ffffffffffff"};
  assert.deepEqual(assignSlugs(rows,held),expected);
  assert.deepEqual(assignSlugs(rows.reverse(),held),expected);
  for(const bad of ["../unsafe","api","src","UPPER","with space","metro"])
    assert.throws(()=>assignSlugs(rows,{...held,cccccccccccc:bad}));
});
