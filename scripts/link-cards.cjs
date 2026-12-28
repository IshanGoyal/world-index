"use strict";

const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const travel = require("../play/travel.js");
const { inputs } = require("./live-worlds.cjs");
const origin = "https://tabtourist.com";
const read = path => readFileSync(resolve(__dirname, "..", path), "utf8");
const escape = str => str.replaceAll("&", "&amp;").replaceAll('"', "&quot;")
  .replaceAll("<", "&lt;").replaceAll(">", "&gt;");

const destinations = {
  "roadster-thrust": ["Take a spin down Madrid’s Gran Vía.", "A white roadster on a sunlit Madrid street"],
  "cargo-crane": ["Work the cranes at the Port of Oakland.", "Container cranes above a ship in Oakland at sunset"],
  "nefu-campus": ["Take a stroll through campus in Harbin.", "The NEFU clock tower above the autumn trees in Harbin"],
  "under-the-street": ["Dig beneath the streets of San Francisco.", "A San Francisco cable car above a cutaway of the tunnels below"],
  "night-patrol": ["Patrol Hong Kong after dark.", "A rainy night patrol on the streets of Hong Kong"],
};

// Generate the initial response for each link. The player can change worlds
// in place later. A messaging client only sees the HTML for the shared URL.
function page(template, file, pathname, world) {
  const slug = world && travel.slugs[world.id];
  const url = origin + pathname;
  const source = template.match(/<meta name="description" content="([^"]+)">\s*<title>([^<]+)<\/title>/);
  assert(source, "Missing description or title in " + file);
  const title = world ? travel.tabTitle(world) : source[2];
  const [description, alt] = world ? destinations[slug] : [
    pathname === "/" ? "Explore playable worlds on a globe. Drive through Madrid, run the cranes in Oakland or press Tab to jump to another city." : source[1], "The pink Tab Tourist mascot running across the hills by the Golden Gate Bridge",
  ];
  const image = "assets/share-" + (slug || "tab-tourist") + "-1.jpg";
  const imageURL = origin + "/" + image;
  const tags = [
    `<title>${escape(title)}</title>`,
    `<link rel="canonical" href="${url}">`,
    `<meta name="description" content="${escape(description)}">`,
  ];
  if (world) tags.push(`<meta name="author" content="${escape(world.maker)}">`);
  for (const [key, value] of Object.entries({
    "og:site_name": "Tab Tourist",
    "og:type": "website",
    "og:title": title,
    "og:description": description,
    "og:url": url,
    "og:image": imageURL,
    "og:image:type": "image/jpeg",
    "og:image:width": "1200",
    "og:image:height": "630",
    "og:image:alt": alt,
    "twitter:card": "summary_large_image",
    "twitter:title": title,
    "twitter:description": description,
    "twitter:image": imageURL,
    "twitter:image:alt": alt,
  })) {
    const attribute = key.startsWith("og:") ? "property" : "name";
    tags.push(`<meta ${attribute}="${key}" content="${escape(value)}">`);
  }
  const site = { "@type": "WebSite", name: "Tab Tourist", url: origin + "/" };
  const schema = {
    "@context": "https://schema.org",
    "@type": pathname === "/catalog.html" ? "CollectionPage" : "WebPage",
    name: title, description, url, image: imageURL, isPartOf: site,
  };
  // Prevent HTML from terminating the JSON block, including in creator-supplied titles.
  const json = JSON.stringify(schema).replaceAll("<", "\\u003c");
  tags.push(`<script type="application/ld+json">${json}</script>`);
  return { file, image, html: template.replace(source[0], () => tags.join("\n  ")) };
}

function pages() {
  const template = read("index.html");
  const player = template.replace(/\b(src|href)="(?=(?:play|src|data|assets)\/|catalog\.html)/g, '$1="/');
  const result = [
    page(template, "index.html", "/"),
    page(read("catalog.html"), "catalog.html", "/catalog.html"),
    page(read("play/index.html"), "play/index.html", "/"),
  ];
  const { worlds, lineup } = inputs();
  for (const game of lineup.filter(g => !g.disabled)) {
    const slug = travel.slugs[game.id];
    assert(slug && /^[a-z0-9-]+$/.test(slug), "Missing safe share route for " + game.id);
    const w = worlds.find(world => world.id === game.id);
    assert(w && destinations[slug], "Missing link preview for " + slug);
    result.push(page(player, slug + "/index.html", "/" + slug, w));
  }
  return result;
}

module.exports = { pages };
