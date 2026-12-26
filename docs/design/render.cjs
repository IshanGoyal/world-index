"use strict";

// Run with Node 24 and sharp 0.35.6. Only the design reference uses sharp.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const sharp = require("sharp");
const root = path.resolve(__dirname, "../..");
const catalog = fs.readFileSync(path.join(root, "data/catalog.js"), "utf8");
const { worlds } = JSON.parse(catalog.split("const catalog = ")[1].trim().replace(/;$/, ""));
const png = (bytes) => "data:image/png;base64," + bytes.toString("base64");
// Keep the original artboard dimensions to preserve subpixel alignment.
// Only the header rows are stored. The empty area is clipped before display.
async function header(kind, artboardHeight) {
  const image = sharp(path.join(__dirname, kind + "-header.png"));
  const { height } = await image.metadata();
  return png(await image.extend({
    top: 0, right: 0, bottom: artboardHeight - height, left: 0,
    background: "#0b0b10",
  }).png().toBuffer());
}

async function capture(id, touch = false) {
  const entry = worlds.find((item) => item.id === id);
  assert(entry?.imageSource, "Missing catalog capture for " + id);
  if (touch) assert.equal(entry.phone, "touch");
  const file = ["assets/tour", "assets"]
    .map((dir) => path.join(root, dir, id + ".webp"))
    .find((file) => fs.existsSync(file));
  assert(file, "Missing WebP for " + entry.name);
  const source = sharp(file);
  const { width, height } = await source.metadata();
  assert.deepEqual([width, height], [1000, 563], "Review the viewport for " + entry.name);
  return png(await source.png().toBuffer());
}

async function render() {
  const desktop = await capture("5a7bf1eb690e"); // Ride Around SF
  const mobile = await capture("a68536ab70a0", true); // Slopwater
  const layout = `<svg width="1356" height="648" viewBox="0 0 1356 648"
      xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
    <defs>
      <clipPath id="wide"><rect width="1000" height="613" rx="13"/></clipPath>
      <clipPath id="narrow"><rect width="304" height="613" rx="25"/></clipPath>
      <clipPath id="bar"><rect width="1000" height="50"/></clipPath>
      <clipPath id="mobilebar"><rect width="304" height="36"/></clipPath>
    </defs>
    <rect width="1356" height="648" fill="#dfd6f0"/>
    <g transform="translate(17 17)" clip-path="url(#wide)">
      <rect width="1000" height="613" fill="#0b0b10"/>
      <g clip-path="url(#bar)">
        <image xlink:href="${await header("desktop", 992)}" width="1000" height="625.473"/>
      </g>
      <image xlink:href="${desktop}" width="1000" height="563" y="50"/>
    </g>
    <g transform="translate(1035 17)" clip-path="url(#narrow)">
      <rect width="304" height="613" fill="#0b0b10"/>
      <g clip-path="url(#mobilebar)">
        <image xlink:href="${await header("mobile", 1750)}" width="304" height="591.7686"/>
      </g>
      <image xlink:href="${mobile}" x="-360.435" y="36" width="1024.87" height="577"/>
    </g>
  </svg>`;
  const file = path.join(__dirname, "Tab-Tourist-Index.png");
  const result = await sharp(Buffer.from(layout)).png().toBuffer();
  if (process.argv.includes("--check")) {
    const pixels = (input) => sharp(input).ensureAlpha().raw().toBuffer();
    const [before, after] = await Promise.all([pixels(file), pixels(result)]);
    assert(before.equals(after), "Catalog or header changed. Review the new render.");
    console.log("Design reference matches.");
  } else {
    fs.writeFileSync(file, result);
  }
}

render().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
