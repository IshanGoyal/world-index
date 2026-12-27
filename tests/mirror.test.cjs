"use strict";

// No network or third-party game bytes. Exercise the real inventory audit with
// fixture Git IDs, retaining the reviewed revisions, paths and asset evidence.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { inputs } = require("../scripts/live-worlds.cjs");
const { enabled, mirror } = require("../scripts/mirror.cjs");

const cap = { file: 128, world: 512, total: 1024, attemptMs: 200, totalMs: 1500 };

function fixture(t, credits = ["oakland", "hong-kong"]) {
  const root = mkdtempSync(join(tmpdir(), "world-mirror-test-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const dist = join(root, "dist");
  mkdirSync(dist);
  const target = join(dist, "_worlds");
  const data = structuredClone(inputs());
  data.inventory = data.inventory.filter(r => credits.includes(r.credit));
  data.lineup = data.lineup.filter(g => credits.includes(g.credit));
  assert.equal(credits.length, data.lineup.length);
  writeFileSync(join(dist, "TOUR.md"), data.credits);
  const files = new Map(), expected = {};
  for (const r of data.inventory) {
    expected[r.id] = r.files.map(file => {
      const [path, , repo = r.repo, ref = r.ref] = file;
      const bytes = Buffer.from(`<script>throw 1</script>\r\n\0${path} · ${r.credit}`);
      const hash = createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex");
      file[1] = hash;
      files.set(`https://raw.githubusercontent.com/${repo}/${ref}/${path}`, bytes);
      files.set(`https://cdn.jsdelivr.net/gh/${repo}@${ref}/${path}`, bytes);
      return { hash, bytes: bytes.length };
    });
    const game = data.lineup.find(g => g.id === r.id);
    game.disabled = false; // fixture only, leave the live pause flags untouched
    game.files = structuredClone(r.files);
  }
  const manifest = () => JSON.parse(readFileSync(join(target, "manifest.json"), "utf8"));
  const run = (request, limits = {}) => mirror(dist, { data, request, cap: { ...cap, ...limits } });
  return { data, dist, target, files, expected, manifest, run };
}

test("offline default, Vercel opt-in and explicit kill switch", () => {
  assert.equal(enabled({}), false);
  assert.equal(enabled({ VERCEL: "1" }), true);
  assert.equal(enabled({ WORLD_MIRROR: "1" }), true);
  assert.equal(enabled({ WORLD_MIRROR: "0", VERCEL: "1" }), false);
});

test("reject missing review evidence or missing exported notices before network I/O", async t => {
  const { data, dist, run } = fixture(t);
  let attempts = 0;
  const request = () => { attempts++; };
  const assets = data.inventory[0].assetEvidence;
  data.inventory[0].assetEvidence = [];
  await assert.rejects(run(request), /asset evidence/);
  data.inventory[0].assetEvidence = assets;
  writeFileSync(join(dist, "TOUR.md"), "");
  await assert.rejects(run(request), /release notices/);
  assert.equal(attempts, 0);
  assert.deepEqual(readdirSync(dist), ["TOUR.md"]);
});

test("skip disabled titles and revisions lacking a separate hosting review", async t => {
  const { data, dist, run, manifest } = fixture(t);
  data.lineup[0].disabled = true;
  const record = data.inventory[1];
  data.credits = data.credits.replaceAll(record.ref, "f".repeat(40));
  writeFileSync(join(dist, "TOUR.md"), data.credits);
  data.lineup[1].ref = record.ref = "f".repeat(40);
  let attempts = 0;
  await run(() => { attempts++; });
  assert.equal(attempts, 0);
  assert.deepEqual(manifest(), { worlds: {} });
});

test("retry corrupted bytes, publish only verified .bin files and sizes", async t => {
  const { files, target, expected, run, manifest } = fixture(t);
  const calls = [];
  const report = await run((url, opts) => {
    calls.push({ url, opts });
    return new Response(url.startsWith("https://cdn.jsdelivr.net/") ? files.get(url) : "wrong");
  });
  assert.equal(report.worlds, 2);
  assert.equal(report.files, 5);
  assert.deepEqual(calls.map(c => c.url).sort(), [...files.keys()].sort());
  for (const { opts } of calls) {
    assert.equal(opts.redirect, "error");
    assert.equal(opts.credentials, "omit");
    assert.equal(opts.referrerPolicy, "no-referrer");
  }
  assert.deepEqual(manifest(), { worlds: expected });
  const blobs = Object.values(expected).flat();
  assert.equal(report.bytes, blobs.reduce((sum, f) => sum + f.bytes, 0));
  assert.deepEqual(readdirSync(target).sort(), ["manifest.json", ...blobs.map(f => f.hash + ".bin")].sort());
  for (const { hash } of blobs) {
    const bytes = readFileSync(join(target, hash + ".bin"));
    assert([...files.values()].some(entry => entry.equals(bytes)));
  }
  await assert.rejects(run(() => {}), /fresh static export/);
});

test("a failed final file omits its whole build, preserving other complete worlds", async t => {
  const { data, files, target, expected, run, manifest } = fixture(t);
  const report = await run(url => url.endsWith("/map.json")
    ? new Response("no", { status: 404 }) : new Response(files.get(url)));
  const failed = data.inventory.find(r => r.credit === "hong-kong").id;
  assert.deepEqual(report.unavailable, [failed]);
  delete expected[failed];
  assert.deepEqual(manifest(), { worlds: expected });
  assert.equal(readdirSync(target).length, 2);
});

test("enforce streamed file, aggregate world and shared download budgets", async t => {
  for (const limits of [{file: 5}, {world: 75}, {total: 80}]) {
    const { files, run, target, manifest } = fixture(t, ["hong-kong"]);
    const r = await run(url => new Response(files.get(url), { headers: { "Content-Length": "1" } }), limits);
    assert.equal(r.files, 0);
    assert.deepEqual(manifest(), { worlds: {} });
    assert.deepEqual(readdirSync(target), ["manifest.json"]);
  }
});

test("a stalled primary is aborted, leaving time for a verified fallback", { timeout: 3000 }, async t => {
  const { files, run } = fixture(t, ["oakland"]);
  let primary;
  const report = await run((url, { signal }) => {
    if (url.startsWith("https://cdn.jsdelivr.net/")) return new Response(files.get(url));
    primary = signal;
    return new Promise(() => {});
  }, { attemptMs: 25 });
  assert(primary.aborted);
  assert.equal(report.files, 1);
});

test("the total deadline bounds stalled bodies across all workers", { timeout: 3000 }, async t => {
  const { run, manifest } = fixture(t);
  const signals = [];
  const report = await run((url, { signal }) => {
    signals.push(signal);
    return new Response(new ReadableStream({ start() {} }));
  }, { totalMs: 30, attemptMs: 10000 });
  assert.equal(report.worlds, 0);
  assert.equal(report.unavailable.length, 2);
  assert(signals.length > 0 && signals.every(s => s.aborted));
  assert.deepEqual(manifest(), { worlds: {} });
});

test("only worthwhile compressed variants get their own immutable transport URL",()=>{
  const {pack}=require("../scripts/mirror.cjs");
  const {gunzipSync}=require("node:zlib");
  const bytes=Buffer.from("recover every original byte\r\n".repeat(3000));
  const {id,data}=pack(bytes);
  assert(data.length<bytes.length*0.9);
  assert.equal(id,createHash("sha1").update("blob "+data.length+"\0").update(data).digest("hex"));
  assert.deepEqual(gunzipSync(data),bytes);
  assert.equal(pack(bytes.subarray(0,100)),null);
});

test("a production export advertises packed bytes only beside the verified original",async t=>{
  const {data,dist,target,run,manifest}=fixture(t,["oakland"]);
  const bytes=Buffer.from("<html>Game</html>".repeat(1000));
  const hash=createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex");
  data.inventory[0].files[0][1]=data.lineup[0].files[0][1]=hash;
  const travel=join(dist,"play","travel.js");
  mkdirSync(join(dist,"play"));
  writeFileSync(travel,readFileSync(require.resolve("../play/travel.js")));
  await run(()=>new Response(bytes),{file:20000,world:21000,total:22000});
  assert.deepEqual(manifest().worlds[data.inventory[0].id],[{hash,bytes:bytes.length}]);
  const packed=JSON.parse(readFileSync(travel,"utf8").split("const PinTransfers = ")[1].trim().slice(0,-1));
  assert.match(packed[hash],/^[0-9a-f]{40}$/);
  assert.deepEqual(readFileSync(join(target,hash+".bin")),bytes);
  assert.deepEqual(require("node:zlib").gunzipSync(readFileSync(join(target,packed[hash]+".bin"))),bytes);
});

test("Cargo entry copies remove only omitted media and keep notices and code", () => {
  const {cargoEntries} = require("../scripts/mirror.cjs");
  const desktop = 'if(!document.documentElement.classList.contains("touch")){const {bakes,cabLines,...maps}=';
  const apply = ';Object.assign(window.__berthAssets.bakes,bakes);';
  const fixture = '<picture id="hero" hidden aria-hidden="true"><img src="title"></picture>© notice\n' +
    desktop + 'desktopMaps' + apply + '}delete window.__berthAssets;';
  const small=cargoEntries(fixture);
  assert.equal(small.desktop,fixture.replace('<img src="title">',''));
  assert.equal(small.phone,small.desktop.replace('desktopMaps','{bakes:{},cabLines:{}}'));
  assert.throws(()=>cargoEntries(fixture.replace('id="hero"','id="unsupported"')));
  assert.throws(()=>cargoEntries(fixture.replace(apply,'unknown')));
});
