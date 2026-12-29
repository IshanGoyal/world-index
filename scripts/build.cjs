"use strict";

// Vercel runs the offline suite before this step. Export only the public site.
// A failed test or an absent file leaves the previous production site in place.
const { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync, lstatSync, constants } = require("node:fs");
const { dirname, join, resolve } = require("node:path");
const assert = require("node:assert/strict");
process.chdir(resolve(__dirname, ".."));
const output = "dist";
// Keep historical reviews in source control only. Filter before constructing
// either directory, the hint or the bundles, including directly served files.
const {retired,publicFiles}=require("./world-export.cjs");
const exportsByPath=publicFiles();
mkdirSync(output);
function publish(path) {
  assert(lstatSync(path).isFile(), "Expected a regular public file");
  if(exportsByPath.has(path))return writeFileSync(join(output,path),exportsByPath.get(path),{flag:"wx"});
  copyFileSync(path, join(output, path), constants.COPYFILE_EXCL);
}

for (const path of ["robots.txt", "llms.txt", "world.svg", "README.md", "SOURCES.md", "TOUR.md",
                    "CHANGELOG.md", "CONTRIBUTING.md"]) publish(path);
for (const [dir, allowed] of [
  ["src", /^[\w-]+\.(?:css|js)$/],
  ["play", /^(?:play\.css|(?:redirect|travel|art|play)\.js)$/],
  ["play/art", /^(?:[a-f0-9]{12}\.webp|bay-evening\.webp|brand\.webp|runner\.png)$/],
  ["assets/tour", /^[a-f0-9]{12}\.webp$/],
  ["data", /^(?:catalog\.js|trending\.json|x-views\.json)$/],
  ["assets", /^[\w-]+\.(?:webp|svg|png|jpe?g|avif|woff2)$/],
]) {
  const stat = lstatSync(dir);
  assert(stat.isDirectory(), "Expected a real public directory");
  mkdirSync(join(output, dir), {recursive:true});
  for (const file of readdirSync(dir)) {
    if (allowed.test(file) && !retired.has(file.split(".")[0])) publish(join(dir, file));
  }
}

publish("play/README.md");
// Public IndexNow ownership file. Keep the bytes identical to the filename stem.
publish("41197f768bb01252197ed9cd795a4a65.txt");

// Link readers do not need JavaScript, a cookie or a running game.
const { pages, sitemap } = require("./link-cards.cjs");
const { playerCatalog } = require("./player-catalog.cjs");
const { home } = require("./opening-hint.cjs");
const slim = playerCatalog(exportsByPath.get("data/catalog.js"));
writeFileSync(join(output, "data/play-catalog.js"), slim, {flag:"wx"});
// Finish the mirrored hash tables before computing content-addressed URLs.
async function finish() {
  const { enabled, mirror } = require("./mirror.cjs");
  if (enabled(process.env)) {
    console.log("Reviewed world mirror:",await mirror(output));
    console.log("Creator mirrors:",JSON.stringify(await require("./creator-mirror.cjs").mirrorCreators(output,{
      exclude:retired,lunarProof:require("../review/regolith-controls.json")
    })));
  }
  const {files,render}=require("./launch-assets.cjs").assets(path=>readFileSync(join(output,path),"utf8"));
  for(const [file,source] of files) {
    const path=join(output,file);
    mkdirSync(dirname(path),{recursive:true});
    writeFileSync(path,source,{flag:"wx"});
  }
  const entries = pages();
  writeFileSync(join(output,"sitemap.xml"), sitemap(entries), {flag:"wx"});
  for (const {file,html,image} of entries) {
    assert(lstatSync(join(output,image)).isFile(), "Missing published preview " + image);
    const path=join(output,file);
    mkdirSync(dirname(path),{recursive:true});
    const body=file==="index.html" || file.endsWith("/index.html") && file!=="play/index.html"
      ? render(html) : html;
    writeFileSync(path,file==="index.html"?home(body,slim):body,{flag:"wx"});
  }
  console.log("Published the static site without tests, workflows or operations scripts.");
}
finish().catch(error=>{console.error(error);process.exitCode=1;});
