"use strict";

const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const travel = require("../play/travel.js");
const {publicCatalog, retired} = require("./world-export.cjs");
const {worldLinks} = require("./world-links.cjs");
const {unavailable} = require("../src/hosted.js");
const art = require("../play/art.js");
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

const homeArt = {
  image: "assets/share-midnight-atlas-1.jpg",
  alt: "The pink Tab Tourist mascot runs across a globe at sunset between the Golden Gate Bridge and the Hong Kong skyline",
};
const fallbackArt = {
  image: "assets/share-tab-tourist-1.jpg",
  alt: "The pink Tab Tourist mascot running across the hills by the Golden Gate Bridge",
};
function describe(world) {
  if (world.summary?.trim()) return world.summary.trim();
  const where = [...new Set([world.place, world.country].filter(Boolean))].join(", ");
  const credit = world.maker && world.maker !== world.name ? " by " + world.maker : "";
  return world.name + credit + (where ? " · " + where : "") + " on Tab Tourist.";
}

// Include the same title, maker and original destination for readers without
// scripts. Only the catalog supplies the URL, never the path or fragment.
function fallback(world, description) {
  const url = new URL(world.url);
  const source = url.protocol === "https:" && !url.username && !url.password &&
    !world.unconfirmed && !world.interstitial && (!world.status || world.status === "published") &&
    !unavailable(world.url) ? `<a href="${escape(world.url)}" rel="noopener noreferrer">Open original</a> · ` : "";
  return `<noscript><h1>${escape(world.name)}</h1><p>${escape(world.maker)}</p>` +
    `<p>${escape(description)}</p><p>Enable JavaScript to explore Tab Tourist.</p>` +
    `<p>${source}<a href="/catalog.html">World catalog</a></p></noscript>`;
}

// Generate the initial response for each link. The player can change worlds
// in place later. A messaging client only sees the HTML for the shared URL.
function page(template, file, pathname, world, featured, disambiguate = false) {
  const slug = world && pathname.slice(1);
  const url = origin + pathname;
  const source = template.match(/<meta name="description" content="([^"]+)">\s*<title>([^<]+)<\/title>/);
  assert(source, "Missing description or title in " + file);
  const title = world
    ? travel.tabTitle(world) + (disambiguate ? " by " + world.maker : "")
    : source[2];
  const card = world && Object.hasOwn(destinations, slug) && destinations[slug];
  const description = world ? (card ? card[0] : describe(world)) :
    pathname === "/" ? "Explore playable worlds on a globe. Drive through Madrid, run the cranes in Oakland or press Tab to jump to another city." : source[1];
  const cover = world && !card && art.path(world, featured);
  const brand = pathname === "/" ? homeArt : fallbackArt;
  const image = cover || (card ? "assets/share-" + slug + "-1.jpg" : brand.image);
  const alt = card ? card[1] : cover ? world.name + " by " + world.maker : brand.alt;
  const imageURL = origin + "/" + image;
  const tags = [
    `<title>${escape(file === "index.html" ? "Tab Tourist | Explore Playable Worlds" :
      file === "catalog.html" ? "World Catalog | Tab Tourist" : title)}</title>`,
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
    "og:image:type": cover ? "image/webp" : "image/jpeg",
    ...(!cover && {"og:image:width": "1200", "og:image:height": "630"}),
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
  if (world) schema.about = {
    "@type": "CreativeWork", name: world.name, creator: world.maker, description,
  };
  // Prevent HTML from terminating the JSON block, including in creator-supplied titles.
  const json = JSON.stringify(schema).replaceAll("<", "\\u003c");
  tags.push(`<script type="application/ld+json">${json}</script>`);
  let html = template.replace(source[0], () => tags.join("\n  "));
  if (world) {
    // IDs are catalog keys. Neither an asset URL nor a launch permission
    // comes from these attributes.
    html = html.replace('<html lang="en">', `<html lang="en" data-world-id="${world.id}" data-world-slug="${slug}">`)
      .replace(/<noscript>.*?<\/noscript>/, () => fallback(world, description));
  }
  return { file, image, html, url };
}

function pages() {
  const template = read("index.html");
  const player = template.replace(/\b(src|href)="(?=(?:play|src|data|assets)\/|catalog\.html)/g, '$1="/');
  const result = [
    page(template, "index.html", "/"),
    page(read("catalog.html"), "catalog.html", "/catalog.html"),
    page(read("play/index.html"), "play/index.html", "/"),
  ];
  const catalog = publicCatalog();
  const {worlds, slugs} = worldLinks(catalog, retired);
  const titles = new Map();
  for (const world of worlds) {
    const title = travel.tabTitle(world);
    titles.set(title, (titles.get(title) || 0) + 1);
  }
  for (const world of worlds) {
    const slug = slugs[world.id];
    const duplicate = titles.get(travel.tabTitle(world)) > 1;
    result.push(page(player, slug + "/index.html", "/" + slug, world, catalog.featured, duplicate));
  }
  return result;
}

function sitemap(entries) {
  const urls = new Set(entries.map(page=>page.url));
  return '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    Array.from(urls).sort().map(url=>`  <url><loc>${escape(url)}</loc></url>\n`).join("") +
    '</urlset>\n';
}

module.exports = { pages, sitemap };
