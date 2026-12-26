"use strict";
// Offline checks for the live player. No game downloads or browser required.
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const { setImmediate: tick } = require("node:timers/promises");
const vm = require("node:vm");
const playerFile = require.resolve("../src/player.js");
const { matches, page, lineup } = require(playerFile);
const origin = "https://tour.example";
const documentHTML = "<html><head></head><body>Test world</body></html>";
const blobId = "a4355fd2b36c97da9b4647bb0046744bb92f2520";
const bytes = (s) => new TextEncoder().encode(s).buffer;

test("reviewed builds have a matching catalog repository and a pinned blob for every file", () => {
  const source = readFileSync(require.resolve("../data/catalog.js"), "utf8");
  const { worlds } = JSON.parse(source.split("const catalog = ")[1].trim().replace(/;$/, ""));
  assert.equal(new Set(lineup.map((g) => g.id)).size, lineup.length);
  assert(lineup.length > 1);
  for (const game of lineup) {
    const world = worlds.find((w) => w.id === game.id);
    assert.equal(world?.repo, "https://github.com/" + game.repo);
    assert(world.license?.spdx);
    assert.match(game.ref, /^[a-f0-9]{40}$/);
    assert(game.files.length);
    for (const [file, id] of game.files) assert.match(id, /^[a-f0-9]{40}$/, file);
  }
});

test("Git blob ids distinguish exact bytes, line endings and empty content", async () => {
  assert(await matches(bytes(""), "e69de29bb2d1d6434b8b29ae775ad8c2e48c5391"));
  const hello = "ce013625030ba8dba906f756967f9e9ca394464a";
  assert(await matches(bytes("hello\n"), hello));
  assert(!(await matches(bytes("hello\r\n"), hello)));
  assert(await matches(bytes(documentHTML), blobId));
  assert(!(await matches(bytes(documentHTML.replace("Test", "test")), blobId)));
});

function target() {
  return {
    addEventListener(type, listener, options) {
      this[type] = listener;
      if (type === "keydown") this.capture = options === true || !!options?.capture;
    },
  };
}

// Execute only the relay inserted into a synthetic page. Model trusted and
// untrusted key events separately. Actual browser focus is outside this test.
function child(html, postMessage) {
  const window = target(),
    document = target(),
    frames = [];
  const button = {
    disabled: true,
    clicks: 0,
    getClientRects: () => [1],
    click() {
      this.clicks++;
    },
  };
  document.querySelectorAll = () => [];
  document.querySelector = () => null;
  document.hasFocus = () => true;
  document.getElementById = (id) => (id === "start" ? button : null);
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  vm.runInNewContext(script, {
    window,
    document,
    parent: { postMessage },
    KeyboardEvent: class {
      constructor(type, options) {
        this.type = type;
        Object.assign(this, options);
      }
    },
    performance: { now: () => 0 },
    requestAnimationFrame: (fn) => frames.push(fn),
  });
  function press(key, options = {}) {
    let cancelled = false,
      stopped = false;
    window.keydown({
      type: "keydown",
      key,
      isTrusted: true,
      ...options,
      preventDefault() {
        cancelled = true;
      },
      stopImmediatePropagation() {
        stopped = true;
      },
    });
    assert.equal(stopped, cancelled);
    return cancelled;
  }
  return { window, document, button, press, step: () => frames.shift()() };
}

test("the relay reserves plain Tab and Escape, leaving game keys and modified shortcuts alone", () => {
  const html = page({ start: "start" }, [documentHTML], "session", origin);
  assert.match(html, /Content-Security-Policy[^>]*default-src 'none'/);
  const sent = [];
  const frame = child(html, (data, destination) => {
    assert.equal(destination, origin);
    assert.equal(data.key, "session");
    sent.push(data.action);
  });
  assert(frame.window.capture, "listen before a game's own key handlers");
  for (const key of ["w", "ArrowRight", "Enter", " "]) assert(!frame.press(key));
  for (const modifier of ["shiftKey", "ctrlKey", "metaKey", "altKey", "isComposing"])
    assert(!frame.press("Tab", { [modifier]: true }));
  assert(!frame.press("Escape", { keyCode: 229 }));
  frame.press("Tab", { isTrusted: false });
  frame.press("Escape", { repeat: true });
  assert.deepEqual(sent, []);
  frame.window.load();
  frame.step();
  assert.equal(frame.button.clicks, 0);
  frame.button.disabled = false;
  frame.step();
  assert.equal(frame.button.clicks, 1);
  assert.deepEqual(sent, []);
  frame.step();
  assert(frame.press("Tab"));
  assert(frame.press("Escape"));
  assert.deepEqual(sent, ["ready", "next", "exit"]);
});

test("a failed WebGL setup reports an error before the game starts", () => {
  const sent = [];
  const frame = child(page({}, [documentHTML], "session", origin), (d) => sent.push(d.action));
  frame.document.webglcontextcreationerror();
  assert.deepEqual(sent, ["error"]);
});

// Each host gets a private module instance and three one-file fixtures.
// A fetch stays pending until the test responds, even after cancellation.
function host(options) {
  const window = target(),
    requests = [],
    timers = new Set();
  const document = {
    body: {},
    createElement(tag) {
      assert.equal(tag, "iframe");
      return { ...element(), contentWindow: {} };
    },
  };
  document.activeElement = document.body;
  function element() {
    return {
      ...target(),
      classList: { add() {}, remove() {} },
      focus() {
        document.activeElement = this;
      },
      setAttribute(name, value) {
        this[name] = value;
      },
    };
  }
  const ui = {};
  const get = (id) => (ui[id] ??= element());
  const dialog = get("player");
  dialog.showModal = () => {
    dialog.open = true;
  };
  dialog.close = () => {
    dialog.open = false;
  };
  const screen = get("screen");
  screen.replaceChildren = (frame) => {
    screen.frame = frame;
  };
  const context = {
    window,
    document,
    crypto,
    Blob,
    AbortController,
    TextDecoder,
    location: { origin },
    setTimeout(fn) {
      timers.add(fn);
      return fn;
    },
    clearTimeout(fn) {
      timers.delete(fn);
    },
    fetch(url, opts) {
      const { promise, resolve, reject } = Promise.withResolvers();
      requests.push({
        url,
        ...opts,
        reject,
        respond(body = documentHTML) {
          resolve({ ok: true, arrayBuffer: () => bytes(body) });
        },
      });
      return promise;
    },
  };
  const api = vm.runInNewContext(readFileSync(playerFile, "utf8") + "\nLiveTour", context);
  const games = ["one", "two", "three", "mismatch"].map((id) => ({
    id,
    repo: "sample/" + id,
    ref: "a".repeat(40),
    files: [["index.html", blobId]],
    credit: id,
  }));
  api.lineup.splice(0, api.lineup.length, ...games);
  const catalog = new Map(
    games.map(({ id, repo }) => [
      id,
      {
        id,
        name: id,
        repo: "https://github.com/" + repo,
        url: "https://world.example/" + id,
        place: "Test",
        maker: "Fixture",
      },
    ]),
  );
  catalog.get("mismatch").repo = "https://github.com/example/different-project";
  const player = api.create(catalog, get, options);
  assert(!player.has("mismatch"));
  function press(key, options = {}) {
    let cancelled = false;
    player.keydown({
      key,
      target: document.activeElement,
      ...options,
      preventDefault() {
        cancelled = true;
      },
    });
    return cancelled;
  }
  return { ui, dialog, screen, document, window, player, requests, timers, press };
}

async function until(predicate, label) {
  const end = performance.now() + 3000;
  while (!predicate()) {
    assert(performance.now() < end, label);
    await tick();
  }
}

async function mount(h) {
  h.requests.at(-1).respond();
  await until(() => h.screen.frame, "expected a mounted frame");
  const frame = h.screen.frame;
  assert.equal(frame.sandbox, "allow-scripts");
  assert.equal(frame.referrerPolicy, "no-referrer");
  const messages = [];
  const relay = child(frame.srcdoc, (data, dest) => {
    assert.equal(dest, origin);
    messages.push({ origin: "null", source: frame.contentWindow, data });
  });
  relay.window.load();
  relay.step();
  relay.step();
  const ready = messages.shift();
  assert.equal(ready.data.action, "ready");
  return (action, overrides = {}) =>
    h.window.message({
      ...ready,
      data: { ...ready.data, action },
      ...overrides,
    });
}

test("only the active frame and current session can switch worlds or exit", async () => {
  const h = host();
  h.player.start("two");
  assert.equal(h.ui.liveCount.textContent, "2 / 3");
  assert.equal(h.ui.original.href, "https://world.example/two");
  const old = await mount(h);
  old("ready", { origin: "https://other.example" });
  old("ready", { source: {} });
  old("ready", { data: { key: "wrong", action: "ready" } });
  assert(!h.ui.loading.hidden);
  old("ready");
  assert(h.ui.loading.hidden);
  assert.equal(h.timers.size, 0);
  old("next");
  assert.equal(h.screen.frame, undefined);
  assert(h.requests[0].signal.aborted);
  const active = await mount(h);
  for (const action of ["ready", "next", "exit", "error"]) old(action);
  assert(h.dialog.open && !h.ui.loading.hidden);
  assert.equal(h.ui.liveCount.textContent, "3 / 3");
  active("ready");
  active("exit");
  assert(!h.dialog.open);
  assert.equal(h.document.activeElement, h.ui.skip);
  assert.equal(h.screen.frame, undefined);
});

test("rapid skips abort pending downloads and ignore late responses", async () => {
  const h = host();
  h.player.start();
  assert(!h.press("Tab", { shiftKey: true }));
  assert(h.press("Tab", { repeat: true }));
  assert.equal(h.requests.length, 1);
  const late = h.ui.liveNext.onclick();
  assert(h.press("Tab"));
  assert(h.requests[0].signal.aborted && h.requests[1].signal.aborted);
  const current = await mount(h);
  const frame = h.screen.frame;
  h.requests[0].reject(new Error("offline"));
  h.requests[1].respond();
  await late; // Wait for the old successful response to finish verification.
  assert.equal(h.screen.frame, frame);
  assert.equal(frame.title, "three");
  assert.equal(h.requests.length, 3);
  current("next");
  assert.equal(h.ui.liveCount.textContent, "1 / 3");
  assert(h.press("Escape"));
  assert(h.requests.at(-1).signal.aborted);
  assert.equal(h.timers.size, 0);
});

test("changed bytes and a failed mirror show retry, then reload the same stop", async () => {
  const h = host();
  h.player.start();
  const first = h.requests[0];
  assert.equal(first.credentials, "omit");
  assert.equal(first.referrerPolicy, "no-referrer");
  assert.match(first.url, /^https:\/\/raw\.githubusercontent\.com\/sample\/one\//);
  first.respond("wrong build");
  await until(() => h.requests.length === 2, "mirror was not tried");
  assert.match(h.requests[1].url, /^https:\/\/cdn\.jsdelivr\.net\/gh\/sample\/one@/);
  h.requests[1].reject(new Error("offline"));
  await until(() => !h.ui.retry.hidden, "retry did not appear");
  assert.equal(h.screen.frame, undefined);
  assert.equal(h.document.activeElement, h.ui.liveNext);
  assert.equal(h.timers.size, 0);
  h.ui.retry.onclick();
  assert.equal(h.requests[2].url, first.url);
  const send = await mount(h);
  send("ready");
  assert(h.ui.loading.hidden && h.ui.retry.hidden);
  h.ui.leave.onclick();
  assert(!h.dialog.open);
});

test("timeout and cancellation restore keyboard access and release the frame", async () => {
  const h = host();
  h.ui.livePrev.focus();
  h.player.start();
  const delayed = await mount(h);
  const [timeout] = h.timers;
  timeout();
  delayed("ready");
  assert(!h.ui.retry.hidden && !h.ui.loading.hidden);
  assert.equal(h.screen.frame, undefined);
  h.ui.livePrev.onclick();
  assert.equal(h.ui.liveCount.textContent, "3 / 3");
  h.dialog.cancel({ preventDefault() {} });
  assert(!h.dialog.open);
  assert.equal(h.document.activeElement, h.ui.livePrev);
  assert.equal(h.timers.size, 0);
});

test("desktop prefetch never mounts another game and is reused or cancelled", async () => {
  const h = host();
  h.window.matchMedia = () => ({ matches: true });
  h.player.start();
  const first = await mount(h);
  assert.equal(h.requests.length, 1);
  first("ready");
  assert.equal(h.requests.length, 2);
  assert.equal(h.screen.frame.title, "one");
  first("next");
  assert.equal(h.requests.length, 2);
  assert(!h.requests[1].signal.aborted);
  const second = await mount(h);
  second("ready");
  assert.equal(h.requests.length, 3);
  second("exit");
  assert(h.requests[2].signal.aborted);
  assert(!h.screen.frame);
});

test("the crane starts its smaller touch edition on a phone", () => {
  const frame = child(page({ start: "playShift" }, [documentHTML], "session", origin), () => {});
  frame.document.documentElement = { classList: { contains: (name) => name === "touch" } };
  frame.document.getElementById = (id) => (id === "startTouch" ? frame.button : null);
  frame.button.disabled = false;
  frame.window.load();
  frame.step();
  assert.equal(frame.button.clicks, 1);
});

test("preview relay uses Shift+Tab for history, leaves inputs alone and remaps X-ray locally", () => {
  const sent = [];
  const frame = child(page({ start: "free" }, [documentHTML], "session", origin, true),
    (d) => sent.push(d.action));
  for (const target of [{ tagName: "INPUT" }, { tagName: "TEXTAREA" }, { tagName: "SELECT" },
    { isContentEditable: true }]) {
    assert(!frame.press("Tab", { target }));
    assert(!frame.press("Tab", { target, shiftKey: true }));
  }
  assert(frame.press("Tab"));
  assert(frame.press("Tab", { shiftKey: true }));
  assert(frame.press("Tab", { shiftKey: true, repeat: true }));
  assert(frame.press("Escape"));
  assert(!frame.press("Tab", { ctrlKey: true }));
  assert(!frame.press("Tab", { keyCode: 229 }));
  const gameKeys = [];
  const target = {
    dispatchEvent(e) {
      assert.equal(e.key, "Tab");
      assert(e.shiftKey && e.bubbles);
      // The relayed X-ray key must only reach the game.
      frame.window[e.type](e);
      gameKeys.push(e.type);
    },
  };
  assert(frame.press("x", { target, code: "KeyX" }));
  frame.window.keyup({
    target, type: "keyup", code: "KeyX", isTrusted: true,
    preventDefault() {}, stopImmediatePropagation() {},
  });
  assert.deepEqual(gameKeys, ["keydown", "keyup"]);
  assert.deepEqual(sent, ["next", "previous", "exit"]);
});

test("directory blur releases held game keys once and focus restores Tab", () => {
  const sent = [], released = [];
  const frame = child(page({}, [documentHTML], "session", origin, true), (d) => sent.push(d.action));
  const target = {
    tagName: "CANVAS",
    isConnected: true,
    dispatchEvent(e) {
      assert(e.bubbles && e.type === "keyup");
      released.push([e.key, e.code, e.keyCode]);
    },
  };
  frame.press("w", { target, code: "KeyW", keyCode: 87 });
  frame.press("w", { target, code: "KeyW", keyCode: 87, repeat: true });
  frame.press("ArrowUp", { target, code: "ArrowUp", keyCode: 38 });
  frame.press("d", { target, code: "KeyD" });
  frame.window.keyup({ code: "KeyD" });
  frame.press("s", { target: { tagName: "INPUT" }, code: "KeyS" });
  frame.press("Escape", { target });
  frame.document.hasFocus = () => false;
  frame.window.blur();
  frame.press("Tab", { target });
  frame.press("w", { target, code: "KeyW", keyCode: 87 });
  frame.window.blur();
  assert.deepEqual(released, [["w", "KeyW", 87], ["ArrowUp", "ArrowUp", 38]]);
  assert.deepEqual(sent, ["exit"]);
  frame.document.hasFocus = () => true;
  frame.press("Tab", { target });
  assert.deepEqual(sent, ["exit", "next"]);
  const legacy = child(page({}, [documentHTML], "s", origin), () => {});
  assert.equal(legacy.window.blur, undefined);
});

test("preview honors explicit order, real visit history, fast skips and stale messages", async () => {
  const changes = [];
  const h = host({
    preview: true,
    order: ["three", "mismatch", "one", "one", "two", "invalid"],
    onChange: (w) => changes.push(w.id),
  });
  h.player.start("one");
  assert.equal(h.ui.liveCount.textContent, "2 / 3");
  assert.equal(h.document.activeElement, h.ui.liveNext);
  assert.equal(h.player.isPlaying(), false);
  const send = await mount(h);
  send("ready");
  assert.equal(h.player.isPlaying(), true);
  h.player.open("mismatch");
  assert.equal(h.player.isPlaying(), true);
  h.player.open("three");
  assert.equal(h.player.isPlaying(), false);
  assert(h.press("Tab", { shiftKey: true }));
  assert(h.requests[1].signal.aborted);
  assert(h.press("Tab", { repeat: true }));
  assert(!h.press("Tab", { target: { tagName: "INPUT" } }));
  assert(!h.press("Tab", { target: { isContentEditable: true } }));
  assert(!h.press("Tab", { metaKey: true }));
  assert.deepEqual(changes, ["one", "three", "one"]);
  assert.equal(h.requests.length, 2, "previous must reuse verified bytes");
  assert(h.press("Tab"));
  h.requests[1].respond();
  const latest = await mount(h);
  latest("ready");
  send("previous");
  send("exit");
  assert.equal(h.screen.frame.title, "two");
  latest("next");
  assert.equal(h.ui.liveTitle.textContent, "three");
  h.player.previous();
  await until(() => h.screen.frame?.title === "two", "cached world not mounted");
  assert.deepEqual(changes, ["one", "three", "one", "two", "three", "two"]);
  h.player.advance();
  assert.equal(h.ui.liveTitle.textContent, "three");
});

test("preview menu keeps its focus on mount, ready and failure, and the world survives Escape", async () => {
  const events = [];
  let inMenu = false;
  const h = host({
    preview: true,
    canFocus: () => !inMenu,
    onMenu() {
      inMenu = true;
      h.ui.leave.focus();
      events.push("menu");
    },
    onReady: (w) => events.push("ready " + w.id),
    onFail: (w) => events.push("failed " + w.id),
  });
  h.player.open("three");
  assert(h.press("Escape", { repeat: true }));
  assert(!inMenu);
  assert(h.press("Escape"));
  assert(inMenu);
  const send = await mount(h);
  assert.equal(h.document.activeElement, h.ui.leave);
  send("ready");
  send("ready");
  send("next");
  h.player.focus();
  assert(!h.press("Tab"));
  assert.equal(h.document.activeElement, h.ui.leave);
  assert(h.player.isPlaying());
  inMenu = false;
  h.player.focus();
  assert.equal(h.document.activeElement, h.screen.frame);
  send("exit");
  assert(inMenu && h.dialog.open && h.player.isPlaying());
  assert.equal(h.screen.frame.title, "three");
  h.player.advance();
  const [expire] = h.timers;
  expire();
  assert.equal(h.document.activeElement, h.ui.leave);
  assert(!h.player.isPlaying());
  assert.deepEqual(events, ["menu", "ready three", "menu", "failed one"]);
});

test("preview frame history follows jumps, keeps one frame and respects data saver", async () => {
  const h = host({ preview: true });
  h.window.matchMedia = () => ({ matches: true });
  h.window.navigator = { connection: { saveData: true } };
  h.player.open("two");
  const first = await mount(h);
  first("ready");
  const original = h.screen.frame;
  assert.equal(h.requests.length, 1);
  h.player.open("one");
  assert.equal(h.screen.frame, undefined);
  const second = await mount(h);
  second("ready");
  second("previous");
  await until(() => h.screen.frame, "cached previous failed to load");
  assert.equal(h.screen.frame.title, "two");
  assert.notEqual(h.screen.frame, original);
  assert.notEqual(h.screen.frame.srcdoc, original.srcdoc);
  assert.equal(h.requests.length, 2);
});
