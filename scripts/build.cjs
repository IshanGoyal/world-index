"use strict";

// Vercel runs the offline suite before this step. Export only the public site.
// A failed test or an absent file leaves the previous production site in place.
const { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync, lstatSync, constants } = require("node:fs");
const { dirname, join, resolve } = require("node:path");
const assert = require("node:assert/strict");
process.chdir(resolve(__dirname, ".."));
const output = "dist";
mkdirSync(output);
function publish(path) {
  assert(lstatSync(path).isFile(), "Expected a regular public file");
  copyFileSync(path, join(output, path), constants.COPYFILE_EXCL);
}

for (const path of ["world.svg", "README.md", "SOURCES.md", "TOUR.md",
                    "CHANGELOG.md", "CONTRIBUTING.md"]) publish(path);
for (const [dir, allowed] of [
  ["src", /^[\w-]+\.(?:css|js)$/],
  ["play", /^(?:play\.css|(?:redirect|travel|art|play)\.js)$/],
  ["play/art", /^(?:[a-f0-9]{12}\.webp|bay-evening\.webp|brand\.webp|runner\.png)$/],
  ["assets/tour", /^[a-f0-9]{12}\.webp$/],
  ["data", /^(?:catalog\.js|x-views\.json)$/],
  ["assets", /^[\w-]+\.(?:webp|svg|png|jpe?g|avif|woff2)$/],
]) {
  const stat = lstatSync(dir);
  assert(stat.isDirectory(), "Expected a real public directory");
  mkdirSync(join(output, dir), {recursive:true});
  for (const file of readdirSync(dir)) {
    if (allowed.test(file)) publish(join(dir, file));
  }
}

publish("play/README.md");

// Link readers do not need JavaScript, a cookie or a running game.
const { pages } = require("./link-cards.cjs");
const { playerCatalog } = require("./player-catalog.cjs");
const { home } = require("./opening-hint.cjs");
const slim = playerCatalog(readFileSync("data/catalog.js", "utf8"));
writeFileSync(join(output, "data/play-catalog.js"), slim, {flag:"wx"});
for (const { file, html, image } of pages()) {
  assert(lstatSync(join(output, image)).isFile(), "Missing published preview " + image);
  const path = join(output, file);
  mkdirSync(dirname(path), { recursive:true });
  // Keep the full reporting dataset on the detailed catalog route.
  const body = file === "catalog.html" ? html : html.replace("data/catalog.js", "data/play-catalog.js");
  writeFileSync(path, file === "index.html" ? home(body,slim) : body, {flag:"wx"});
}
console.log("Published the static site without tests, workflows or operations scripts.");

// Local builds remain offline unless explicitly opted in. On Vercel, set
// WORLD_MIRROR=0 to serve only the original, integrity-checked fallback.
const { enabled, mirror } = require("./mirror.cjs");
if (enabled(process.env)) {
  mirror(output).then(async report => {
    console.log("Reviewed world mirror:",report);
    console.log("Creator mirrors:",JSON.stringify(await require("./creator-mirror.cjs").mirrorCreators(output)));
  })
    .catch(error => { console.error(error); process.exitCode = 1; });
}
