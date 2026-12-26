"use strict";

// Vercel runs the offline suite before this step. Export only the public site.
// A failed test or an absent file leaves the previous production site in place.
const { copyFileSync, mkdirSync, readdirSync, lstatSync, constants } = require("node:fs");
const { join, resolve } = require("node:path");
const assert = require("node:assert/strict");
process.chdir(resolve(__dirname, ".."));
const output = "dist";
mkdirSync(output);
function publish(path) {
  assert(lstatSync(path).isFile(), "Expected a regular public file");
  copyFileSync(path, join(output, path), constants.COPYFILE_EXCL);
}

for (const path of ["index.html", "world.svg", "README.md", "SOURCES.md", "TOUR.md",
                    "CHANGELOG.md", "CONTRIBUTING.md"]) publish(path);
for (const [dir, allowed] of [
  ["src", /^[\w-]+\.(?:css|js)$/],
  ["data", /^catalog\.js$/],
  ["assets", /^[\w-]+\.(?:webp|svg|png|jpe?g|avif|woff2)$/],
]) {
  const stat = lstatSync(dir);
  assert(stat.isDirectory(), "Expected a real public directory");
  mkdirSync(join(output, dir));
  for (const file of readdirSync(dir)) {
    if (allowed.test(file)) publish(join(dir, file));
  }
}
console.log("Published the static site without tests, workflows or operations scripts.");
