"use strict";

// Vercel runs the offline suite before this step. Export only the public site.
// A failed test or an absent file leaves the previous production site in place.
const { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync, lstatSync, constants } = require("node:fs");
const { join, resolve } = require("node:path");
const assert = require("node:assert/strict");
process.chdir(resolve(__dirname, ".."));
const output = "dist";
mkdirSync(output);
function publish(path) {
  assert(lstatSync(path).isFile(), "Expected a regular public file");
  copyFileSync(path, join(output, path), constants.COPYFILE_EXCL);
}

for (const path of ["index.html", "catalog.html", "world.svg", "README.md", "SOURCES.md", "TOUR.md",
                    "CHANGELOG.md", "CONTRIBUTING.md"]) publish(path);
for (const [dir, allowed] of [
  ["src", /^[\w-]+\.(?:css|js)$/],
  ["play", /^(?:index\.html|play\.css|(?:redirect|travel|art|play)\.js)$/],
  ["play/art", /^(?:[a-f0-9]{12}\.webp|brand\.webp|runner\.png)$/],
  ["assets/tour", /^[a-f0-9]{12}\.webp$/],
  ["data", /^catalog\.js$/],
  ["assets", /^[\w-]+\.(?:webp|svg|png|jpe?g|avif|woff2)$/],
]) {
  const stat = lstatSync(dir);
  assert(stat.isDirectory(), "Expected a real public directory");
  mkdirSync(join(output, dir), {recursive:true});
  for (const file of readdirSync(dir)) {
    if (allowed.test(file)) publish(join(dir, file));
  }
}
// A shared link serves the actual player, with a distinct title and reviewed
// image for link readers that never run JavaScript. The player script still
// enforces the live roster, health checks and verified file inventory.
const travel = require("../play/travel.js");
const { worlds, lineup } = require("./live-worlds.cjs").inputs();
const player = readFileSync(join(output, "index.html"), "utf8")
  .replace(/\b(src|href)="(?=(?:play|src|data|assets)\/|catalog\.html)/g, '$1="/');
const escapeHTML = value => value.replaceAll("&", "&amp;").replaceAll('"', "&quot;")
  .replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const origin = "https://tabtourist.com";
for (const game of lineup.filter(g => !g.disabled)) {
  const slug = travel.slugs[game.id];
  assert(slug && /^[a-z0-9-]+$/.test(slug), "Missing safe share route for " + game.id);
  const w = worlds.find(world => world.id === game.id);
  const title = escapeHTML(w.name + " · Tab Tourist");
  const description = escapeHTML("Play " + w.name + " in " + w.place + " by " + w.maker + ". Press Tab to visit another world.");
  const url = travel.link(origin, game.id);
  const image = "/play/art/" + game.id + ".webp";
  assert(lstatSync(join(output, image)).isFile(), "Missing reviewed share image");
  const metadata = [
    '<title>' + title + '</title>',
    '<link rel="canonical" href="' + url + '">',
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="Tab Tourist">',
    '<meta property="og:url" content="' + url + '">',
    '<meta property="og:title" content="' + title + '">',
    '<meta property="og:description" content="' + description + '">',
    '<meta property="og:image" content="' + origin + image + '">',
    '<meta property="og:image:alt" content="' + escapeHTML(w.name + " in " + w.place) + '">',
    '<meta name="twitter:card" content="summary_large_image">',
  ].join("\n  ");
  const html = player.replace("<title>Tab Tourist</title>", () => metadata)
    .replace(/<meta name="description" content="[^"]*">/, () => '<meta name="description" content="' + description + '">');
  assert(html.includes(metadata), "Player title template changed");
  mkdirSync(join(output, slug));
  writeFileSync(join(output, slug, "index.html"), html, {flag:"wx"});
}
console.log("Published the static site without tests, workflows or operations scripts.");

// Local builds remain offline unless explicitly opted in. On Vercel, set
// WORLD_MIRROR=0 to serve only the original, integrity-checked fallback.
const { enabled, mirror } = require("./mirror.cjs");
if (enabled(process.env)) {
  mirror(output).then(report => console.log("Reviewed world mirror:", report))
    .catch(error => { console.error(error); process.exitCode = 1; });
}
