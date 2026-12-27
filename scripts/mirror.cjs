"use strict";

// Only mirror revisions whose code AND bundled assets have redistribution
// evidence in TOUR.md. Adding a live player does not opt a build into hosting.
// Keep originals and optional reduced copies as inert, hash-addressed .bin files.
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { gzipSync } = require("node:zlib");
const { appendFileSync } = require("node:fs");
const { existsSync, lstatSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const { inputs, audit } = require("./live-worlds.cjs");

const releases = new Map([
  // MIT + OSM (ODbL), with dependency notices in TOUR.md.
  ["josemingorance/roadster-thrust", "883c945be82dd6646456d1fab8532ccd1c35237f"],
  ["mwth666/nefu-campus-explorer", "a82d82b9c3828b111ec33c560c84d3c1a4b4d946"],
  ["linxichen/sdu-night-patrol", "c5b28da63e86dee634e307f328340d35e6268fd2"],
  // MIT + CC BY 4.0 assets, preserve all embedded notices.
  ["snowmaker/cargo-crane-operator", "46200dbe5c43427e8b366e7fe9eacf3779ebcd76"],
  ["snowmaker/under-the-street", "a8bfd728ce18a61726455ac066bbdab09cd51c81"],
]);
const MiB = 1024 * 1024;
const limits = { file: 24 * MiB, world: 32 * MiB, total: 96 * MiB, attemptMs: 8000, totalMs: 30000 };

function enabled(env) {
  return env.WORLD_MIRROR === "1" || (env.WORLD_MIRROR === undefined && env.VERCEL === "1");
}

async function download(url, blob, remaining, budget, request, signal) {
  const res = await request(url, {
    signal, redirect: "error", credentials: "omit", referrerPolicy: "no-referrer",
  });
  signal.throwIfAborted();
  if (res.status !== 200 || !res.body || Number(res.headers.get("content-length")) > Math.min(remaining, budget.bytes))
    throw Error("Source unavailable or too large");
  const chunks = [];
  let size = 0;
  // Limit decoded data even if Content-Length is absent, compressed or wrong.
  for await (const chunk of res.body) {
    signal.throwIfAborted();
    if (performance.now() >= budget.until) throw Error("Mirror deadline");
    budget.bytes -= chunk.length;
    size += chunk.length;
    if (size > remaining || budget.bytes < 0) throw Error("Mirror byte limit");
    chunks.push(chunk);
  }
  signal.throwIfAborted();
  const data = Buffer.concat(chunks, size);
  const actual = createHash("sha1").update(`blob ${size}\0`).update(data).digest("hex");
  if (actual !== blob) throw Error("Unverified file");
  return data;
}

async function source(record, tuple, remaining, budget, request, cap) {
  const [path, blob, repo = record.repo, ref = record.ref] = tuple;
  for (const url of [
    `https://raw.githubusercontent.com/${repo}/${ref}/${path}`,
    `https://cdn.jsdelivr.net/gh/${repo}@${ref}/${path}`,
  ]) {
    const ms = Math.min(cap.attemptMs, budget.until - performance.now());
    if (ms <= 0 || remaining <= 0 || budget.bytes <= 0) break;
    const controller = new AbortController();
    let timer;
    try {
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => { controller.abort(); reject(Error("Mirror timeout")); }, ms);
      });
      return await Promise.race([
        download(url, blob, Math.min(remaining, cap.file), budget, request, controller.signal),
        timeout,
      ]);
    } catch {
      // Retry the same reviewed bytes on the alternate host, then omit this build.
    } finally {
      clearTimeout(timer);
      controller.abort();
    }
  }
  return null;
}

// Vercel serves these immutable attachments as application/octet-stream.
// Give browsers with DecompressionStream a smaller transport representation
// under the same inert-file policy. Preserve the original byte-for-byte.
function pack(bytes) {
  if (bytes.length < 8192) return null;
  const data = gzipSync(bytes);
  if (data.length >= bytes.length * 0.9) return null;
  const id = createHash("sha1").update("blob " + data.length + "\0").update(data).digest("hex");
  return {id, data};
}

// Remove two large asset literals. Keep all code, attribution, and the
// complete original mirror. A marker mismatch or wrong output hash must
// never cause a different build to be served as a reviewed derivative.
function cargoEntries(html) {
  function strip(source, start, end, replacement) {
    const index = source.indexOf(start);
    const stop = source.indexOf(end,index+start.length);
    assert(index >= 0 && stop > index + start.length && index === source.lastIndexOf(start));
    return source.slice(0,index+start.length) + replacement + source.slice(stop);
  }
  const desktop = strip(html,'<picture id="hero" hidden aria-hidden="true">','</picture>',"");
  const phone = strip(desktop,
    'if(!document.documentElement.classList.contains("touch")){const {bakes,cabLines,...maps}=',
    ';Object.assign(window.__berthAssets.bakes,bakes);','{bakes:{},cabLines:{}}');
  return {desktop,phone};
}

function writeEntries(stage, verified, manifest, compress) {
  const { cargo, harbin } = require("../src/player.js");
  if (verified.has(harbin.original)) {
    const { variant, blob } = require("./harbin.cjs");
    const bytes = variant(verified.get(harbin.original));
    const hash = blob(bytes);
    assert.equal(hash, harbin.variant, "Unreviewed Harbin variant");
    writeFileSync(join(stage, hash + ".bin"), bytes, {flag:"wx"});
    manifest.variants = { [harbin.original]:{ planting:{ hash, bytes:bytes.length } } };
  }
  if (!verified.has(cargo.original)) return;
  const entries = cargoEntries(verified.get(cargo.original).toString("utf8"));
  const metadata = {};
  for (const [name, source] of Object.entries(entries)) {
    const bytes = Buffer.from(source);
    const hash = createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex");
    assert.equal(hash, cargo[name], "Unreviewed Cargo variant");
    writeFileSync(join(stage, hash + ".bin"), bytes, {flag:"wx"});
    compress(hash, bytes);
    metadata[name] = {hash,bytes:bytes.length};
  }
  manifest.variants = { ...manifest.variants, [cargo.original]:metadata };
}

async function mirror(output, { data = inputs(), request = fetch, cap = limits } = {}) {
  // Review failures are fatal. A network failure only removes the affected
  // world from this optional cache. The player's verified source fallback stays.
  audit(data);
  const credits = join(output, "TOUR.md");
  assert(lstatSync(output).isDirectory() && lstatSync(credits).isFile());
  assert.equal(readFileSync(credits, "utf8").replaceAll("\r\n", "\n"), data.credits, "Missing release notices");
  const target = join(output, "_worlds");
  assert(!existsSync(target), "Expected a fresh static export");
  const budget = { bytes: cap.total, until: performance.now() + cap.totalMs };
  const enabledIds = new Set(data.lineup.filter(g => !g.disabled).map(g => g.id));
  const queue = data.inventory.filter(r => enabledIds.has(r.id) && releases.get(r.repo) === r.ref);
  const report = { worlds: 0, files: 0, bytes: 0, unavailable: [] };
  const manifest = { worlds: {} };
  const verified = new Map();
  async function worker() {
    while (queue.length) {
      const record = queue.shift();
      const build = new Map();
      let remaining = cap.world;
      for (const file of record.files) {
        if (build.has(file[1])) continue;
        const bytes = await source(record, file, remaining, budget, request, cap);
        if (!bytes) break;
        remaining -= bytes.length;
        build.set(file[1], bytes);
      }
      if (!record.files.every(([, blob]) => build.has(blob))) {
        report.unavailable.push(record.id);
        continue;
      }
      manifest.worlds[record.id] = Array.from(build, ([hash, data]) => ({ hash, bytes: data.length }));
      for (const [blob, bytes] of build) verified.set(blob, bytes);
      report.worlds++;
    }
  }
  await Promise.all(Array.from({ length: 3 }, worker));
  // A single atomic rename keeps incomplete writes out of the public tree.
  const stage = mkdtempSync(join(output, "..", ".worlds-"));
  try {
    const travel = join(output, "play/travel.js");
    const packed = {};
    const compact = existsSync(travel) && lstatSync(travel).isFile();
    function compress(blob, bytes) {
      const alt = compact && pack(bytes);
      if (alt) {
        writeFileSync(join(stage, alt.id + ".bin"), alt.data, {flag:"wx"});
        packed[blob] = alt.id;
      }
    }
    for (const [blob, bytes] of verified) {
      compress(blob, bytes);
      writeFileSync(join(stage, blob + ".bin"), bytes, { flag: "wx" });
      report.files++;
      report.bytes += bytes.length;
    }
    writeEntries(stage, verified, manifest, compress);
    writeFileSync(join(stage, "manifest.json"), JSON.stringify(manifest) + "\n", { flag: "wx" });
    renameSync(stage, target);
    if (Object.keys(packed).length) {
      // Travel is already fetched before player.js on every launch route.
      // Only hash pairs move ahead of begin(); the player still verifies
      // all decoded bytes against its own pinned inventory.
      appendFileSync(travel, "\nconst PinTransfers = " + JSON.stringify(packed) + ";\n");
    }
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
  return report;
}

module.exports = { enabled, mirror, pack, cargoEntries, source };
