"use strict";

// Run with node tests/live-worlds.cjs. No network access or game code needed.
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const { setImmediate: tick } = require("node:timers/promises");
const vm = require("node:vm");
const { inputs, audit } = require("../scripts/live-worlds.cjs");
const data = inputs();

test("every live build has independent source, permission and attribution records", () => {
  assert.equal(audit(data), data.lineup.length);
  const paused = structuredClone(data);
  paused.lineup[0].disabled = true;
  assert.equal(audit(paused), data.lineup.length);
});

test("membership, file and privilege checks fail closed, even for paused games", () => {
  function rejects(change, reason) {
    const copy = structuredClone(data);
    const record = copy.inventory[0];
    const game = copy.lineup.find(g => g.id === record.id);
    const world = copy.worlds.find(w => w.id === record.id);
    change(copy, record, game, world);
    assert.throws(() => audit(copy), reason);
  }
  rejects(d => d.lineup.push({id: "0123456789ab", disabled: true}), /reviewed inventory/);
  rejects((d, r, g) => { g.files[0][1] = "0".repeat(40); }, /build differs/);
  rejects((d, r, g) => { g.files[0][0] = r.files[0][0] = "../index.html"; }, /unsafe file path/);
  rejects((d, r, g) => {
    const dependency = ["test.js", "1".repeat(40), "example/test", "main"];
    g.files.push(dependency);
    r.files.push(dependency);
  }, /mutable dependency/);
  rejects((d, r) => r.sandbox.push("allow-same-origin"), /unexpected privileges/);
  rejects((d, r, g, w) => { w.unconfirmed = true; }, /uncertain launch/);
  rejects((d, r, g, w) => { delete w.license; }, /code license/);
  rejects((d, r) => { d.credits = d.credits.replaceAll(r.notice, ""); }, /missing notice/);
  rejects((d, r) => { d.credits = d.credits.replaceAll(r.assetEvidence[0], ""); }, /missing asset/);
});

const player = readFileSync(require.resolve("../src/player.js"), "utf8");
const origin = "https://tabtourist.com";
const html = "<html><head></head><body>Test world</body></html>";
const fixtureId = "a4355fd2b36c97da9b4647bb0046744bb92f2520";
function element() {
  return {
    addEventListener(type, fn) { this[type] = fn; },
    setAttribute(key, value) { this[key] = value; },
    classList: { add() {}, remove() {} },
    focus() {},
  };
}

// Keep each build's actual paths, mirrors, adapter and iframe creation.
// Only substitute fixture bytes and their Git blob ID in a private player.
async function mount(record) {
  const window = element(), ui = {}, requests = [];
  const get = id => (ui[id] ??= element());
  const modal = get("player");
  modal.showModal = () => { modal.open = true; };
  modal.close = () => { modal.open = false; };
  const screen = get("screen");
  screen.replaceChildren = frame => { screen.frame = frame; };
  const document = {
    ...element(),
    body: {},
    createElement(tag) {
      assert.equal(tag, "iframe");
      return { ...element(), contentWindow: {} };
    },
  };
  document.activeElement = document.body;
  const api = vm.runInNewContext(player + "\nLiveTour", {
    window, document, crypto, btoa, AbortController, Blob, TextDecoder, location: { origin },
    setInterval() {}, setTimeout() {}, clearTimeout() {},
    async fetch(url, opts) {
      if (url === "/api/world-health") return {ok:true,json:async()=>({paused:[],manual:[]})};
      requests.push({ url, opts });
      // A bad primary response must force a verified retry on the other host.
      const bytes = new TextEncoder().encode(url.startsWith("https://cdn.jsdelivr.net/") ? html : "");
      return { ok: true, arrayBuffer: async () => bytes.buffer };
    },
  });
  const game = api.lineup.find(g => g.id === record.id);
  game.disabled = false;
  for (const file of game.files) file[1] = fixtureId;
  const tour = api.create(new Map(data.worlds.map(w => [w.id, w])), get);
  tour.start(record.id);
  const deadline = Date.now() + 2000;
  while (!screen.frame && ui.retry?.hidden && Date.now() < deadline) await tick();
  assert(screen.frame, "fixture did not mount");
  const expected = record.files.flatMap(([path, , repo = record.repo, ref = record.ref]) => [
    "/_worlds/" + fixtureId + ".bin",
    `https://raw.githubusercontent.com/${repo}/${ref}/${path}`,
    `https://cdn.jsdelivr.net/gh/${repo}@${ref}/${path}`,
  ]);
  assert.deepEqual(requests.map(r => r.url).sort(), expected.sort());
  for (const { opts } of requests) {
    assert.equal(opts.credentials, "omit");
    assert.equal(opts.referrerPolicy, "no-referrer");
  }
  assert.equal(ui.original.href, record.url);
  assert.equal(ui.credits.href, "https://github.com/IshanGoyal/world-index/blob/main/TOUR.md#" + record.credit);
  return { window, ui, frame: screen.frame };
}

function policy(text) {
  return text.split(";").filter(s => s.trim()).map(s => {
    const [directive, ...values] = s.trim().split(/\s+/);
    return [directive, ...values.sort()];
  }).sort();
}
const reviewed = policy(`
  default-src 'none'; base-uri 'none'; form-action 'none';
  script-src 'unsafe-inline' data:; style-src 'unsafe-inline'; font-src data:;
  img-src data: blob:; media-src data: blob:; worker-src data: blob:; connect-src data: blob:
`);

// Execute only the player's relay inside the synthetic page, before any game.
function relayKey(srcdoc) {
  const window = element(), sent = [];
  const script = srcdoc.match(/<script>([\s\S]*?)<\/script>/)[1];
  vm.runInNewContext(script, {
    window, document: element(), matchMedia: () => ({ matches: false }),
    parent: { postMessage(data, target) { sent.push({ data, target }); } },
  });
  window.keydown({ key: "Tab", isTrusted: true, preventDefault() {}, stopImmediatePropagation() {} });
  assert.equal(sent.length, 1);
  const [{ data, target }] = sent;
  assert.equal(target, origin);
  assert.equal(data.action, "next");
  assert(data.key);
  return data.key;
}

for (const record of data.inventory) {
  test(record.name + " loads verified files in its restricted frame and binds its relay", async () => {
    const { window, ui, frame } = await mount(record);
    assert.deepEqual(frame.sandbox.split(/\s+/).sort(), [...record.sandbox].sort());
    assert.equal(frame.referrerPolicy, "no-referrer");
    assert.equal(frame.src, undefined);
    assert.equal(frame.allow, undefined);
    const head = frame.srcdoc.split("<script>")[0];
    const csp = head.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/i);
    assert(csp, "CSP required before the first script");
    assert.deepEqual(policy(csp[1]), reviewed);
    assert.match(head, /<meta name="referrer" content="no-referrer">/i);

    const key = relayKey(frame.srcdoc);
    const message = { source: frame.contentWindow, origin: "null" };
    for (const action of ["ready", "next", "error", "exit"]) {
      const valid = { ...message, data: { key, action } };
      window.message({ ...valid, source: {} });
      window.message({ ...valid, origin });
      window.message({ ...valid, data: { key: "wrong", action } });
      window.message({ ...valid, data: null });
      assert.equal(ui.screen.frame, frame);
      assert.equal(ui.loading.hidden, false);
      assert.equal(ui.player.open, true);
    }
    window.message({ ...message, data: { key, action: "ready" } });
    assert.equal(ui.loading.hidden, true);
    window.message({ ...message, data: { key, action: "exit" } });
    assert.equal(ui.player.open, false);
    assert.equal(ui.screen.frame, undefined);
  });
}
