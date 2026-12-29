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
function host({ random = Math.random, storage, localStorage, eligible = 3, disabled = [], site = origin, boot, ...options } = {}) {
  const window = target(),
    deadlines = new Set(),
    requests = [],
    timers = new Set();
  window.sessionStorage = storage;
  window.localStorage = localStorage;
  const document = {
    ...target(),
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
    Math: Object.assign(Object.create(Math), { random }),
    performance: { now: () => window.now ?? 0 },
    crypto,
    Blob,
    AbortController,
    TextDecoder,
    location: { origin: site, hostname: new URL(site).hostname, replace(url){window.redirect = url;} },
    setInterval(fn) { window.refresh = fn; },
    setTimeout(fn, ms) {
      fn.delayMs = ms;
      (ms === 5000 ? deadlines : timers).add(fn);
      return fn;
    },
    clearTimeout(fn) {
      timers.delete(fn);
      deadlines.delete(fn);
    },
    fetch(url, opts) {
      const { promise, resolve, reject } = Promise.withResolvers();
      requests.push({
        url,
        ...opts,
        reject, resolve,
        respond(body = documentHTML) {
          resolve({ ok: true, arrayBuffer: () => bytes(body) });
        },
      });
      return promise;
    },
  };
  const games = ["one", "two", "three", "mismatch"].map((id) => ({
    id,
    disabled: disabled.includes(id),
    repo: "sample/" + id,
    ref: "a".repeat(40),
    files: [["index.html", blobId]],
    credit: id,
  }));
  let playerCode = readFileSync(playerFile, "utf8");
  if (boot) {
    window.now=60;
    document.currentScript = {hasAttribute: key=>key==="data-launch"};
    context.Travel = {...require("../play/travel.js"),isFeatured:id=>games.some(g=>g.id===id)};
    Object.assign(context.location, {hash:boot.hash||"", pathname:"/"});
    if (boot.mirror) {
      context.HostedList=[{id:"creator"}];
      context.CreatorMirror={prime:id=>boot.mirror.push(id)};
      context.Travel.isFeatured=id=>id==="creator";
    }
    if (boot.cargo) {
      games[0].credit = "oakland";
      context.matchMedia = () => ({matches:boot.phone});
      playerCode = playerCode.replaceAll(require(playerFile).cargo.original, blobId);
    }
    if (boot.transfers) {
      context.DecompressionStream=DecompressionStream;
      context.PinTransfers=boot.transfers;
    }
    context.fixtures = games;
    playerCode = playerCode.replace("let opening =", "lineup.splice(0,lineup.length,...fixtures); let opening =");
  }
  const api = vm.runInNewContext(playerCode + "\nLiveTour", context);
  if (!boot) api.lineup.splice(0, api.lineup.length, ...games);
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
  for (const { id } of games.slice(eligible, -1)) catalog.delete(id);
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
  return { ui, dialog, screen, document, window, player, requests, timers, deadlines, press, api, context };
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
    assert.equal(dest, h.context.location.origin);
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

test("a random entry rotates the entire reviewed order once and keeps retries in place", () => {
  const names = ["one", "two", "three"];
  for (const [offset, sample] of [0, 0.5, 0.999999].entries()) {
    let draws = 0;
    const h = host({ random: () => (draws++, sample) });
    h.player.start();
    h.player.start(); // Starting again while the modal is open must do nothing.
    for (let i = 0; i <= names.length; i++) {
      assert.equal(h.ui.liveTitle.textContent, names[(offset + i) % names.length]);
      assert.equal(h.ui.liveCount.textContent, `${(i % names.length) + 1} / 3`);
      if (i < names.length) h.ui.liveNext.onclick();
    }
    h.ui.livePrev.onclick();
    h.ui.retry.onclick();
    assert.equal(h.ui.liveTitle.textContent, names[(offset + 2) % names.length]);
    assert.equal(h.ui.liveCount.textContent, "3 / 3");
    h.ui.leave.onclick();
    h.player.start("two");
    assert.equal(h.ui.liveTitle.textContent, "two");
    assert.equal(h.ui.liveCount.textContent, "2 / 3");
    h.ui.liveNext.onclick();
    assert.equal(h.ui.liveTitle.textContent, "three");
    assert.equal(draws, 1);
    h.ui.leave.onclick();
  }
});

function store() {
  const memory = new Map();
  return {
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => memory.set(key, value),
  };
}

test("fresh tabs draw every opener once per cycle, including across manual travel", () => {
  const localStorage = store();
  const titles = [];
  for (let i = 0; i < 6; i++) {
    const h = host({ preview: true, localStorage, storage: store(), random: () => 0.999999 });
    h.player.start();
    titles.push(h.ui.liveTitle.textContent);
    if (i === 2) {
      h.player.advance();
      assert.equal(h.ui.liveTitle.textContent, "two");
      h.ui.retry.onclick();
    }
    h.ui.leave.onclick();
  }
  assert.deepEqual(titles, ["three", "two", "one", "three", "two", "one"]);
  // At a cycle boundary, drawing the first item must still skip the last opener.
  const next = host({ localStorage, storage: store(), random: () => 0 });
  next.player.start();
  assert.equal(next.ui.liveTitle.textContent, "two");
  next.ui.leave.onclick();
});

test("sampling each equal-probability branch covers all six three-world permutations", () => {
  const orders = new Set();
  for (const a of [0, 0.5, 0.999999]) for (const b of [0, 0.999999]) {
    const storage = store(), titles = [];
    for (const draw of [a, b, 0]) {
      const h = host({ storage, random: () => draw });
      h.player.start();
      titles.push(h.ui.liveTitle.textContent);
      h.ui.leave.onclick();
    }
    assert.equal(new Set(titles).size, 3);
    orders.add(titles.join());
  }
  assert.equal(orders.size, 6);
});

test("a shared tour draw must still match an eligible pin or creator", () => {
  for(const choice of ["three","creator","unapproved","two","one","mismatch",undefined]){
    const draws=[], launches=[];
    const h=host({
      preview:true, disabled:["two"], random:()=>0.25,
      automatic:id=>id!=="one",
      creatorIds:()=>["creator"],
      startCreator(id){launches.push(id);return true;},
      tourOpener(sample){draws.push(sample);return choice;},
      onMenu(){launches.push("menu");}
    });
    h.player.start();
    assert.deepEqual(draws,[0.25]);
    if(choice==="three"){
      assert.equal(h.ui.liveTitle.textContent,choice);
      assert.deepEqual(launches,[]);
      h.ui.leave.onclick();
    } else {
      assert.deepEqual(launches,[choice==="creator"?"creator":"menu"]);
      assert(!h.dialog.open);
      assert.equal(h.requests.length,0);
    }
  }
});

test("manual visits do not consume a draw or skip the last unseen opener", () => {
  const storage = store();
  const initial = host({ storage, random: () => 0 });
  initial.player.start();
  initial.ui.liveNext.onclick();
  assert.equal(initial.ui.liveTitle.textContent, "two");
  initial.ui.leave.onclick();
  const reload = host({ storage, random: () => 0.49 });
  reload.player.start();
  assert.equal(reload.ui.liveTitle.textContent, "three");
  reload.ui.leave.onclick();
  reload.player.start("two");
  assert.equal(reload.ui.liveTitle.textContent, "two");
  reload.ui.leave.onclick();
  reload.player.start();
  assert.equal(reload.ui.liveTitle.textContent, "two");
  reload.ui.livePrev.onclick(); // Last visited one, but last automatic opener two.
  reload.ui.leave.onclick();
  reload.player.start();
  assert.equal(reload.ui.liveTitle.textContent, "three");
  reload.ui.leave.onclick();
});

test("malformed storage cannot inject, duplicate or enable a disabled opener", () => {
  for (const raw of ["{", "null", '{"last":"one","seen":"one"}',
    '{"last":"one","seen":["mismatch","two","one","one","unreviewed"]}']) {
    const localStorage = store();
    localStorage.setItem("tab-tourist.openers.v1", raw);
    const h = host({ localStorage, disabled: ["two"], random: () => 0 });
    h.player.start();
    const first = h.ui.liveTitle.textContent;
    h.ui.leave.onclick();
    h.player.start();
    assert.deepEqual([first, h.ui.liveTitle.textContent].sort(), ["one", "three"]);
    h.ui.leave.onclick();
  }
});

test("an unwritable local store cannot shadow the session shuffle across reloads", () => {
  const localStorage = { getItem: () => null, setItem() { throw new Error("quota"); } };
  const storage = store();
  for (const expected of ["one", "two", "three", "one"]) {
    const h = host({ storage, localStorage, random: () => 0 });
    h.player.start();
    assert.equal(h.ui.liveTitle.textContent, expected);
    h.ui.leave.onclick();
  }
});

test("blocked storage still avoids consecutive starts on the same page", () => {
  const blocked = () => {
    throw new Error("storage disabled");
  };
  const storage = { getItem: blocked, setItem: blocked };
  const h = host({ storage, localStorage: storage, random: () => 0 });
  for (const expected of ["one", "two", "three", "one"]) {
    h.player.start();
    assert.equal(h.ui.liveTitle.textContent, expected);
    h.ui.leave.onclick();
  }
});

test("a single eligible game can repeat and an unavailable request never opens another", () => {
  const h = host({ eligible: 1 });
  h.player.start("mismatch");
  assert(!h.dialog.open);
  for (let i = 0; i < 2; i++) {
    h.player.start();
    assert.equal(h.ui.liveTitle.textContent, "one");
    assert.equal(h.ui.liveCount.textContent, "1 / 1");
    h.ui.leave.onclick();
  }
  const empty = host({ eligible: 0 });
  empty.player.start();
  assert(!empty.dialog.open);
  assert.equal(empty.requests.length, 0);
});

test("reviewed disables apply to direct launches, automatic navigation and prefetch", async () => {
  const h = host({ disabled: ["two"], random: () => 0 });
  assert(h.player.available && !h.player.has("two"));
  h.player.start("two");
  assert(!h.dialog.open && !h.requests.length);
  h.window.matchMedia = () => ({ matches: true });
  h.player.start();
  const first = await mount(h);
  first("ready");
  assert.equal(h.ui.liveCount.textContent, "1 / 2");
  assert.match(h.requests[1].url, /\/sample\/three\//);
  first("next");
  assert.equal(h.ui.liveTitle.textContent, "three");
  h.ui.livePrev.onclick();
  assert.equal(h.ui.liveTitle.textContent, "one");
  h.ui.leave.onclick();
  assert(!h.requests.some((request) => request.url.includes("/sample/two/")));

  const empty = host({ disabled: ["one", "two", "three"] });
  assert(!empty.player.available);
  empty.player.start();
  empty.player.start("one");
  empty.ui.liveNext.onclick();
  empty.ui.retry.onclick();
  assert(!empty.dialog.open && !empty.requests.length && !empty.timers.size);
});

function timeOut(h) {
  assert.equal(h.timers.size, 1);
  const [timeout] = h.timers;
  timeout();
}

test("two faults pause only that title, then rotation and warmup recover on expiry", async () => {
  const h = host({ random: () => 0.5 });
  h.player.start("two");
  timeOut(h);
  h.ui.livePrev.onclick();
  assert(h.press("Tab"));
  assert.equal(h.ui.liveTitle.textContent, "two", "one timeout does not pause a game");
  const broken = await mount(h);
  broken("error");
  broken("ready");
  assert.match(h.ui.loadText.textContent, /temporarily paused/);
  assert.equal(h.ui.original.href, "https://world.example/two");
  assert(!h.ui.retry.hidden && !h.timers.size);
  h.ui.livePrev.onclick();
  h.ui.leave.onclick();
  h.player.start();
  assert.equal(h.ui.liveTitle.textContent, "three", "avoid both last and paused");
  assert.equal(h.ui.liveCount.textContent, "1 / 3");
  h.ui.livePrev.onclick();
  assert.equal(h.ui.liveTitle.textContent, "one");
  h.window.matchMedia = () => ({ matches: true });
  const first = await mount(h);
  first("ready");
  const warm = h.requests.at(-1);
  assert.match(warm.url, /\/sample\/three\//);
  first("next");
  assert.equal(h.ui.liveTitle.textContent, "three");
  assert(!warm.signal.aborted);
  assert(h.press("Tab"));
  assert.equal(h.ui.liveTitle.textContent, "one");
  (await mount(h))("ready");
  const stale = h.requests.at(-1);
  h.window.now = 300000;
  h.ui.liveNext.onclick();
  assert(stale.signal.aborted);
  assert.equal(h.ui.liveTitle.textContent, "two");
  assert.match(h.requests.at(-1).url, /\/sample\/two\//);
  h.ui.livePrev.onclick();
  (await mount(h))("ready");
  assert.match(h.requests.at(-1).url, /\/sample\/two\//);
  h.ui.leave.onclick();
});

test("a direct launch bypasses a local pause and ready clears the fault history", async () => {
  const h = host();
  h.player.start("two");
  timeOut(h);
  h.ui.retry.onclick();
  timeOut(h);
  h.ui.leave.onclick();
  assert(h.player.has("two"));
  h.player.start("two");
  const send = await mount(h);
  send("ready");
  send("error"); // A recoverable runtime error is not a startup failure.
  send("exit");
  h.player.start("two");
  timeOut(h);
  h.ui.livePrev.onclick();
  h.ui.liveNext.onclick();
  assert.equal(h.ui.liveTitle.textContent, "two");
  h.ui.leave.onclick();
});

test("offline, hidden, stale and deliberately skipped attempts do not pause a title", () => {
  const h = host();
  h.player.start("two");
  timeOut(h);
  h.window.now = 300001;
  h.ui.retry.onclick();
  h.window.navigator = { onLine: false };
  timeOut(h);
  h.window.navigator.onLine = true;
  h.document.hidden = true;
  h.ui.retry.onclick();
  timeOut(h);
  h.document.hidden = false;
  h.ui.retry.onclick();
  const [stale] = h.timers;
  h.ui.livePrev.onclick();
  stale();
  h.ui.liveNext.onclick();
  assert.equal(h.ui.liveTitle.textContent, "two");
  timeOut(h);
  h.ui.livePrev.onclick();
  h.ui.liveNext.onclick();
  assert.equal(h.ui.liveTitle.textContent, "two");
  h.ui.leave.onclick();
});

test("a failed prefetch does not count as a failed launch", async () => {
  const h = observedHost();
  h.window.matchMedia = () => ({ matches: true });
  h.player.start("one");
  const one = await mount(h);
  one("ready");
  h.requests.at(-1).reject(new Error("warmup failed"));
  await until(() => h.requests.length === 3, "expected mirror warmup");
  h.requests.at(-1).reject(new Error("warmup mirror failed"));
  await tick();
  assert.equal(h.events.length, 2);
  one("next");
  await until(() => h.requests.length === 4, "expected uncached launch");
  timeOut(h);
  h.ui.livePrev.onclick();
  h.ui.liveNext.onclick();
  assert.equal(h.ui.liveTitle.textContent, "two");
  assert.match(h.requests.at(-1).url, /\/sample\/two\//);
  h.ui.leave.onclick();
});

test("all paused stops offer originals and retry without automatic requests or metrics", async () => {
  const h = observedHost({ eligible: 2 });
  h.window.matchMedia = () => ({ matches: true });
  h.player.start("one");
  for (const title of ["one", "two"]) {
    assert.equal(h.ui.liveTitle.textContent, title);
    timeOut(h);
    h.ui.retry.onclick();
    timeOut(h);
    assert(h.press("Tab"));
  }
  assert(h.press("Escape"));
  h.player.start();
  assert(!h.ui.retry.hidden);
  assert.equal(h.ui.original.href, "https://world.example/one");
  h.ui.livePrev.onclick();
  assert.equal(h.ui.original.href, "https://world.example/two");
  assert(!h.timers.size && !h.screen.frame);
  assert.equal(h.requests.length, 4);
  assert.equal(h.events.length, 8);
  h.ui.retry.onclick();
  assert.deepEqual(h.events.at(-1), ["load", "two", "retry"]);
  const recovered = await mount(h);
  recovered("ready");
  recovered("next");
  assert.equal(h.requests.length, 5, "never prefetch or replace the only playable game");
  assert.equal(h.screen.frame.title, "two");
  recovered("exit");
  h.player.start();
  assert.equal(h.ui.liveTitle.textContent, "two", "the only playable game can repeat");
  assert.equal(h.requests.length, 6);
  assert(h.press("Escape"));
  assert(!h.timers.size && h.requests.at(-1).signal.aborted);
});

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
  h.player.start("one");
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
  h.player.start("one");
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
  const h = host({ random: () => 0.99 });
  h.window.matchMedia = () => ({ matches: true });
  h.player.start();
  const first = await mount(h);
  assert.equal(h.requests.length, 1);
  first("ready");
  assert.equal(h.requests.length, 2);
  assert.equal(h.screen.frame.title, "three");
  assert.match(h.requests[1].url, /\/sample\/one\//);
  first("next");
  assert.equal(h.requests.length, 2);
  assert(!h.requests[1].signal.aborted);
  const second = await mount(h);
  assert.equal(h.screen.frame.title, "one");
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

function observedHost(options) {
  const h = host(options);
  h.events = [];
  h.window.TourStats = {
    load: (...args) => h.events.push(["load", ...args]),
    result: (...args) => h.events.push(["result", ...args]),
    crash: (...args) => h.events.push(["crash", ...args]),
  };
  return h;
}

test("telemetry counts each deliberate request once and excludes prefetch", async () => {
  const h = observedHost();
  h.window.matchMedia = () => ({ matches: true });
  h.window.now = 200;
  h.player.start("one");
  h.player.start();
  const first = await mount(h);
  h.window.now = 290;
  first("ready");
  first("ready");
  assert.equal(h.requests.length, 2);
  assert.deepEqual(h.events, [
    ["load", "one", "start"],
    ["result", "one", "ready", 90],
  ]);
  h.window.now = 900;
  first("next");
  const second = await mount(h);
  first("error");
  second("ready", { source: {} });
  h.window.now = 920;
  h.ui.livePrev.onclick();
  second("ready");
  h.window.now = 955;
  h.press("Escape");
  assert.deepEqual(h.events.slice(2), [
    ["load", "two", "next"],
    ["result", "two", "skipped", 20],
    ["load", "one", "previous"],
    ["result", "one", "skipped", 35],
  ]);
});

test("metrics distinguish both timeout phases, failures, retries and runtime errors", async () => {
  const h = observedHost();
  h.player.start("one");
  const [timeout] = h.timers;
  timeout();
  h.ui.retry.onclick();
  timeout(); // Old timeout cannot terminate this retry.
  h.requests.at(-1).reject(new Error("offline"));
  await until(() => h.requests.length === 3, "mirror was not tried");
  h.requests.at(-1).reject(new Error("offline"));
  await until(() => !h.ui.retry.hidden, "retry did not appear");
  h.ui.retry.onclick();
  const delayed = await mount(h);
  [...h.timers][0]();
  delayed("ready");
  h.ui.retry.onclick();
  const failed = await mount(h);
  failed("error");
  failed("error");
  h.ui.retry.onclick();
  const running = await mount(h);
  running("ready");
  running("error");
  running("error");
  running("exit");
  assert.deepEqual(h.events, [
    ["load", "one", "start"],
    ["result", "one", "download_timeout", 0],
    ["load", "one", "retry"],
    ["result", "one", "download_error", 0],
    ["load", "one", "retry"],
    ["result", "one", "graphics_timeout", 0],
    ["load", "one", "retry"],
    ["result", "one", "startup_error", 0],
    ["load", "one", "retry"],
    ["result", "one", "ready", 0],
    ["crash", "one"],
  ]);
});

test("the child forwards only the first late error and metrics failures do not block play", async () => {
  const actions = [];
  const frame = child(page({}, [documentHTML], "key", origin), (d) => actions.push(d.action));
  frame.window.load();
  frame.step();
  frame.step();
  frame.window.error();
  frame.window.error();
  assert.deepEqual(actions, ["ready", "error"]);
  const h = host();
  const broken = () => {
    throw new Error("unavailable");
  };
  h.window.TourStats = { load: broken, result: broken, crash: broken };
  h.player.start();
  const send = await mount(h);
  send("ready");
  send("error");
  assert(h.ui.loading.hidden && h.screen.frame);
  send("exit");
  assert(!h.dialog.open && !h.screen.frame);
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

test("Escape stays in the shell between frame creation and the ready handshake", async () => {
  let browsing = false;
  const h = host({preview:true, canFocus:()=>!browsing, onMenu(){
    browsing = true;
    h.ui.leave.focus();
  }});
  h.player.start("one");
  const ready = await mount(h);
  assert.equal(h.document.activeElement, h.ui.liveNext);
  assert(h.press("Escape"));
  assert(browsing);
  ready("ready");
  assert.equal(h.document.activeElement, h.ui.leave);
  browsing = false;
  h.player.focus();
  assert.equal(h.document.activeElement, h.screen.frame);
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

test("directory jumps, stamps, warmup and metrics share a rotated opener", async () => {
  const ready = [], failed = [];
  const h = observedHost({
    preview: true, order: ["one", "two", "three"], random: () => 0.5,
    onReady: (w) => ready.push(w.id), onFail: (w) => failed.push(w.id),
  });
  h.window.matchMedia = () => ({ matches: true });
  h.player.start();
  assert.equal(h.ui.liveTitle.textContent, "two");
  assert.equal(h.ui.liveCount.textContent, "1 / 3");
  const first = await mount(h);
  first("ready");
  first("error");
  first("error");
  const warm = h.requests[1];
  assert.match(warm.url, /\/sample\/three\//);
  h.player.open("one");
  assert(warm.signal.aborted);
  assert.equal(h.ui.liveTitle.textContent, "one");
  assert.equal(h.ui.liveCount.textContent, "3 / 3");
  const second = await mount(h);
  second("ready");
  h.player.open("one");
  assert.equal(h.requests.length, 3, "reopening a running game only focuses it");
  second("previous");
  await until(() => h.screen.frame?.title === "two", "expected cached opener");
  assert.equal(h.ui.liveCount.textContent, "1 / 3");
  timeOut(h);
  assert.deepEqual(ready, ["two", "one"]);
  assert.deepEqual(failed, ["two"]);
  assert.deepEqual(h.events, [
    ["load", "two", "start"], ["result", "two", "ready", 0], ["crash", "two"],
    ["load", "one", "start"], ["result", "one", "ready", 0],
    ["load", "two", "previous"], ["result", "two", "graphics_timeout", 0],
  ]);
});

test("history skips paused worlds while explicit retries can recover them and disables always apply", () => {
  const h = observedHost({
    preview: true, order: ["two", "one", "three"], disabled: ["one"], random: () => 0.99,
  });
  h.player.start();
  h.player.open("one");
  assert(!h.player.has("one"));
  assert.equal(h.ui.liveTitle.textContent, "three");
  assert.equal(h.ui.liveCount.textContent, "1 / 2");
  h.player.advance();
  timeOut(h);
  h.ui.retry.onclick();
  timeOut(h);
  h.player.advance();
  assert.equal(h.ui.liveTitle.textContent, "three");
  const requests = h.requests.length;
  h.player.previous();
  assert.equal(h.requests.length, requests, "back must not request a paused title");
  h.player.open("two");
  assert.equal(h.ui.liveTitle.textContent, "two");
  assert.equal(h.requests.length, requests + 1, "manual selection should still work");
  assert.equal(h.ui.liveCount.textContent, "2 / 2");
  assert(!h.requests.some((request) => request.url.includes("/sample/one/")));
});

test("the directory suspends only ready pins and never wakes an outgoing scene", async () => {
  const h = host({ preview: true, onScene() {} });
  h.player.start("one");
  const send = await mount(h);
  const frame = h.screen.frame, messages = [];
  frame.contentWindow.postMessage = data => messages.push(data.action);
  h.player.setBrowsing(true);
  assert.deepEqual(messages, []);
  assert([...h.timers].some(t => t.delayMs === 90000), "keep graphics deadline during startup");
  send("ready");
  h.player.setBrowsing(true);
  h.player.capture();
  h.player.focus();
  assert.notEqual(h.document.activeElement, frame);
  assert.deepEqual(messages, ["suspend", "capture"]);
  assert.equal(h.timers.size, 0);
  h.player.setBrowsing(false);
  h.player.setBrowsing(false);
  h.player.focus();
  assert.equal(h.document.activeElement, frame);
  assert.equal(h.screen.frame, frame);
  assert.equal(h.requests.length, 1);
  h.player.setBrowsing(true);
  h.player.setBrowsing(false, false);
  h.player.visit("two", "start");
  const next = await mount(h);
  next("ready");
  assert.deepEqual(messages, ["suspend", "capture", "resume", "suspend"]);
  assert.equal(h.document.activeElement, h.screen.frame);
});

test("a smaller viewport drops the staged desktop but reuses verified files", async () => {
  const changes = [];
  const h = host({preview:true, prepare:true, onChange:(w,action,primed)=>changes.push([w.id,primed])});
  h.window.navigator = {hardwareConcurrency:8,deviceMemory:8};
  h.window.matchMedia = () => ({matches:true});
  const create = h.document.createElement;
  let slot, removed = false;
  h.screen.before = node => {slot = node;};
  h.document.createElement = tag => tag === "div" ? {
    setAttribute(){}, append(frame){this.frame = frame;}, remove(){removed = true;},
  } : create(tag);
  h.player.open("one");
  const send = await mount(h);
  send("ready");
  h.requests[1].respond();
  await until(() => h.timers.size === 1, "expected delayed standby");
  const delay = [...h.timers][0];
  h.timers.delete(delay);
  delay();
  assert.equal(slot.id, "standby");
  h.window.matchMedia = () => ({matches:false});
  h.player.advance();
  await until(() => h.screen.frame?.title === "two", "expected a responsive frame");
  assert(removed);
  assert.notEqual(slot.frame, h.screen.frame);
  assert.deepEqual(changes.at(-1), ["two",false]);
  assert.equal(h.requests.length,2);
});

test("Oakland on touch waits for the active bay, then reports ready once", () => {
  const sent = [];
  const frame = child(page({start:"playShift"}, [documentHTML], "s", origin, true),
    d=>sent.push(d.action));
  frame.document.documentElement = { classList: { contains: name=>name==="touch" } };
  const cover={hidden:false};
  frame.document.getElementById = id => id==="startTouch" ? frame.button : id==="touchLoad" ? cover : null;
  frame.button.disabled = false;
  frame.window.load();
  frame.step();
  frame.window.__touch = { ready:true };
  frame.window.__game = { screen:"home" };
  frame.step();
  assert.deepEqual(sent,[]);
  frame.window.__game.screen = "play";
  frame.step();
  assert.deepEqual(sent,[],"loading overlay is still intercepting input");
  cover.hidden=true;
  frame.step();
  assert.deepEqual(sent,["ready"]);
  assert.equal(frame.button.clicks,1);
});

test("a lost Cargo renderer fails during standby or an active phone start",()=>{
  for(const standby of [false,true]){
    const actions=[];
    const frame=child(page({start:"playShift"},[documentHTML],"s",origin,true),
      msg=>actions.push(msg.action));
    frame.document.documentElement={classList:{contains:name=>name==="touch"}};
    frame.document.getElementById=id=>id==="startTouch"?frame.button:null;
    frame.button.disabled=standby;
    frame.window.__touch={lost:standby};
    frame.window.load();
    if(!standby){
      frame.window.__touch.lost=true;
      frame.step();
    }
    assert.deepEqual(actions,["error"]);
    assert.equal(frame.button.clicks,Number(!standby));
  }
});

test("unsupported renderer does not get a stamp", () => {
  const sent = [];
  const frame = child(page({start:"free"}, [documentHTML], "s", origin, true),
    d=>sent.push(d.action));
  frame.document.querySelector = ()=>frame.button;
  frame.button.disabled=false;
  frame.document.body={dataset:{mode:"unsupported"}};
  frame.window.load();
  frame.step();
  assert.deepEqual(sent,["error"]);
});

for (const mode of ["no fence","gpu complete","travel during compilation","before load","disabled title"])
test("a primed document only plays after matching activation, " + mode, () => {
  const html = page({start:"go"}, [documentHTML], "secret", origin, true, true);
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const raf = new Map(), messages = [], events = new Map();
  let id = 0, clicks = 0, ticks = 0, disabled = mode==="disabled title";
  const parent = {postMessage(msg, dest) { assert.equal(dest,origin); messages.push(msg.action); }};
  const window = {
    document:{ addEventListener(){}, querySelectorAll(){return [];}, getElementById(id) {
      return id === "go" ? {disabled, getClientRects:()=>[1], click(){clicks++;}} : {hidden:true};
    }},
    parent,
    requestAnimationFrame(fn) { raf.set(++id,fn); return id; },
    cancelAnimationFrame(i) { raf.delete(i); },
    addEventListener(type, fn) {
      if(!events.has(type))events.set(type,new Set());
      events.get(type).add(fn);
    },
    removeEventListener(type, fn) {events.get(type)?.delete(fn);},
  };
  window.window = window;
  const send = (name, e) => { for (const f of [...events.get(name)]) f(e); };
  let waiting = true, deleted = 0, flushed = 0;
  const gl = {
    fenceSync:()=>({}), TIMEOUT_EXPIRED:1, WAIT_FAILED:2,
    clientWaitSync(sync, flags, timeout) {
      assert.equal(timeout,0);
      return waiting ? 1 : 3;
    },
    flush(){flushed++;}, deleteSync(){deleted++;}, isContextLost:()=>false,
  };
  const proto = { getContext:()=>gl };
  if(mode!=="no fence")window.HTMLCanvasElement = {prototype:proto};
  const original = proto.getContext;
  vm.runInNewContext(script,window);
  proto.getContext("webgl2");
  window.requestAnimationFrame(()=>ticks++);
  if (mode==="before load" || disabled) {
    const event={source:parent,origin,data:{key:"secret",action:"activate"}};
    if (disabled) send("load");
    send("message",event);
    send("message",event);
    assert.equal(clicks,0);
    assert.deepEqual(messages,[]);
    if (disabled) {
      disabled=false;
      for (const [n,f] of [...raf]) if (raf.delete(n)) f(50);
    } else send("load");
    assert.equal(clicks,1);
    assert.equal(flushed,0);
    assert.deepEqual(messages,[]);
    for (const f of [...raf.values()]) f(100);
    assert.equal(ticks,1);
    assert.deepEqual(messages,["ready"]);
    return;
  }
  // Even before the title is present, an untrusted message must not play it.
  send("message",{source:{},origin,data:{key:"secret",action:"activate"}});
  send("message",{source:parent,origin,data:{key:"wrong",action:"activate"}});
  send("load");
  assert.equal(proto.getContext,original);
  if(mode!=="no fence"){
    assert.equal(flushed,1);
    assert.deepEqual(messages,[]);
    assert.equal(raf.size,1);
    if(mode==="gpu complete"){
      waiting=false;
      const [ticket,notify]=[...raf.entries()][0];
      raf.delete(ticket);
      notify(10);
    }
  }
  const ignored = window.requestAnimationFrame(()=>ticks+=100);
  window.cancelAnimationFrame(ignored);
  const early=mode==="travel during compilation";
  assert.equal(raf.size,early?1:0);
  assert.deepEqual(messages,early?[]:["primed"]);
  const good={source:parent,origin,data:{action:"activate",key:"secret"}};
  for(const bad of [{source:{}},{origin:"https://other.example"},{data:{action:"activate",key:"stale"}}])
    send("message",{...good,...bad});
  assert.equal(clicks,0);
  send("message",good);
  send("message",good);
  assert.equal(clicks,1);
  for(const f of [...raf.values()])f(100);
  assert.equal(ticks,1);
  assert.equal(deleted,mode==="no fence"?0:1);
  assert.deepEqual(messages,early?["ready"]:["primed","ready"]);
});

test("mirror corruption, stalls and cancellation do not run unverified code or leak deadlines", async () => {
  const h = host({site: "http://127.0.0.1:8023"});
  h.player.start("one");
  assert.equal(h.requests[0].url, "/_worlds/" + blobId + ".bin");
  h.requests[0].respond("corrupt");
  await until(() => h.requests.length === 2);
  assert.match(h.requests[1].url, /^https:\/\/raw\.github/);
  const primary = h.requests[1];
  primary.signal.addEventListener("abort", () => primary.reject(Error("timeout")));
  [...h.deadlines][0]();
  await until(()=>h.requests.length === 3);
  assert.match(h.requests[2].url, /^https:\/\/cdn\.jsdelivr/);
  assert.equal(h.screen.frame, undefined);
  h.ui.leave.onclick();
  assert(h.requests[2].signal.aborted);
  assert.equal(h.deadlines.size, 0);
});

test("remote pauses cannot add titles, bypass a manual hold or mount a paused deep link", async () => {
  const h = host({site:"https://tabtourist.com", preview:true, random:()=>0});
  assert.equal(h.requests[0].url,"/api/world-health");
  h.player.start("one");
  h.requests[1].respond();
  await tick();
  assert(!h.screen.frame);
  const reply=(paused,manual=[])=>({ok:true,json:async()=>({paused,manual})});
  h.requests[0].resolve(reply(["one","extra"],["one"]));
  await h.api.healthReady;
  assert.deepEqual([...h.api.paused()],["one"]);
  assert.deepEqual([...h.api.manual()],["one"]);
  for (const data of [{paused:[]},{paused:[],manual:["one"]}]) {
    const invalid=h.window.refresh();
    h.requests.at(-1).resolve({ok:true,json:async()=>data});
    await invalid;
    assert.deepEqual([...h.api.manual()],["one"]);
    assert.deepEqual([...h.api.paused()],["one"]);
  }
  assert.equal(h.player.has("one"),false);
  assert(!h.screen.frame && h.ui.retry.hidden);
  assert.equal(h.ui.original.href, "https://world.example/one");
  h.ui.retry.onclick();
  assert.equal(h.requests.length,4);
  h.player.advance();
  assert.equal(h.ui.liveTitle.textContent,"two");
  const check=h.window.refresh();
  h.requests.at(-1).resolve(reply(["one","two","three"]));
  await check;
  assert(!h.player.available);
  assert.equal(h.window.redirect, "/catalog.html");
  assert(!h.dialog.open);
  const stale=h.window.refresh();
  h.requests.at(-1).reject(Error("network"));
  await stale;
  assert(!h.player.available);
  const recovery=h.window.refresh();
  h.requests.at(-1).resolve(reply([]));
  await recovery;
  assert(h.player.available && h.player.has("one"));
});

test("a paused random opener rotates, and an unreachable health service leaves the tour usable", async () => {
  for (const valid of [true,false]) {
    const h=host({site:"https://tabtourist.com",random:()=>0});
    h.player.start();
    if(valid) h.requests[0].resolve({ok:true,json:async()=>({paused:["one"],manual:[]})});
    else h.requests[0].reject(Error("offline"));
    await h.api.healthReady;
    assert.equal(h.ui.liveTitle.textContent,valid?"two":"one");
    assert.equal(h.ui.liveCount.textContent,"1 / 3");
    h.requests.at(-1).resolve(new Response(documentHTML));
    await until(()=>h.screen.frame,"mirror did not mount");
    assert.equal(h.screen.frame.sandbox,"allow-scripts");
    h.ui.leave.onclick();
  }
});

test("a late health hold replaces a pending opener without losing the prior draw", async () => {
  const localStorage = store(), storage = store();
  const tab = () => host({ localStorage, storage, preview: true, random: () => 0 });
  const first = tab();
  first.player.start();
  assert.equal(first.ui.liveTitle.textContent, "one");
  first.player.advance();
  first.ui.leave.onclick();

  const h = host({ site:"https://tabtourist.com", preview:true, localStorage, storage, random:()=>0 });
  h.player.start();
  assert.equal(h.ui.liveTitle.textContent, "three", "avoid the previous opener and last visit");
  h.requests[0].resolve({ ok:true, json:async()=>({paused:["three"],manual:["three"]}) });
  await h.api.healthReady;
  assert(h.requests[1].signal.aborted);
  assert.equal(h.ui.liveTitle.textContent, "two");
  assert.equal(h.ui.liveCount.textContent, "1 / 3");
  assert(h.press("Tab", {shiftKey:true}));
  assert.equal(h.ui.liveTitle.textContent, "one", "Back must skip the paused opener");
  h.ui.leave.onclick();

  const recovered = tab();
  recovered.player.start();
  assert.equal(recovered.ui.liveTitle.textContent, "three", "the blocked opener remains unseen");
  recovered.ui.leave.onclick();
});

test("late health after Shift+Tab back to the opener must not start a second shuffle", async () => {
  const localStorage = store();
  let draws = 0;
  const h = host({ site:"https://tabtourist.com", localStorage, preview:true, random:()=> (draws++,0) });
  h.player.start();
  const state = localStorage.getItem("tab-tourist.openers.v1");
  assert(h.press("Tab"));
  assert.equal(h.ui.liveTitle.textContent, "two");
  assert(h.press("Tab", {shiftKey:true}));
  assert.equal(h.ui.liveTitle.textContent, "one");
  h.requests[0].resolve({ok:true,json:async()=>({paused:["one"],manual:[]})});
  await h.api.healthReady;
  assert.equal(h.ui.liveTitle.textContent, "two");
  assert.equal(draws, 1);
  assert.equal(localStorage.getItem("tab-tourist.openers.v1"),state);
  h.ui.leave.onclick();
});

test("an all-paused response releases a provisional opener without undoing another tab", async () => {
  for (const otherTab of [false, true]) {
    const localStorage = store();
    const h = host({ site:"https://tabtourist.com", localStorage, preview:true, random:()=>0 });
    h.player.start();
    if (otherTab) {
      const newer = host({ localStorage, random:()=>0 });
      newer.player.start();
      assert.equal(newer.ui.liveTitle.textContent,"two");
      newer.ui.leave.onclick();
    }
    h.requests[0].resolve({ok:true,json:async()=>({paused:["one","two","three"],manual:[]})});
    await h.api.healthReady;
    assert(!h.dialog.open);
    const next = host({ localStorage, random:()=>0 });
    next.player.start();
    assert.equal(next.ui.liveTitle.textContent, otherTab ? "three" : "one");
    next.ui.leave.onclick();
  }
});

test("campus renders only standby titles, preserving lighting on hardware and requiring gameplay frames", async () => {
  const game = lineup.find(g => g.credit === "harbin");
  // Exercise the substitutions against a synthetic scene only.
  const fixture = `<head></head><script id="fixture">(async function(){
    const t=this.renderer, qc=1, oa=0, e=async()=>{}, Xp=()=>null;
    class Ja {fromEquirectangular(){return {texture:"environment"}} dispose(){}}
    t.toneMappingExposure=1,t.shadowMap.enabled=!0,t.shadowMap.type=qc;
    this.intro={t:0,dur:1.9,fromPos:this.camera.position.clone(),fromQuat:this.camera.quaternion.clone()};
    const i=new Ja(t),s=Xp();this.envRT=i.fromEquirectangular(s),this.scene.environment=this.envRT.texture,i.dispose(),await e(0);
    this.veg.update(.016,0,oa),this.renderer.render(this.scene,this.camera),await e(1,"done");
    this.loop=()=>{this.update(t),this.renderer.render(this.scene,this.camera)};
    this.scale=()=>{ const t=2,e=true; this.renderer.setPixelRatio(Math.min(t,e?1.75:1.15)); };
    Object.assign(this,{setQuality(e){this.save.quality=e}});
  })</script>`;
  const build=(staged, input=fixture, current=game) => page(current,[input],"key",origin,true,staged);
  for (const staged of [false,true]) for (const gpu of ["Hardware","SwiftShader",null]) {
    const hidden={castShadow:true,material:{colorWrite:false,depthWrite:false}};
    const visible={castShadow:true,material:{colorWrite:true,depthWrite:false}};
    let draws=0;
    const renderer={shadowMap:{},setPixelRatio(n){this.scale=n},render(){draws++},getContext(){
      return {getExtension:()=>gpu && {},getParameter:()=>gpu};
    }};
    const light={intensity:0,visible:true}, room={position:{x:0,z:-100},visible:true};
    const interiors={defs:[{lights:[{light}]}],root:{children:[room]}};
    const world={scene:{},save:{},interiors,px:0,py:0, renderer, veg:{root:{children:[hidden,visible]},update(){}},update(){}};
    const source=build(staged).split('<script id="fixture">')[1].split('</script>')[0];
    await vm.runInNewContext(source,{window:{innerWidth:1000,innerHeight:960}}).call(world);
    world.scale();
    const cpu = gpu==="SwiftShader";
    assert.equal(world.save.quality,cpu ? "standard" : undefined);
    assert.equal(world.intro,null);
    assert.equal(renderer.scale,cpu ? .5 : 1.75);
    assert.equal(room.visible,!cpu);
    assert.equal(light.visible,false);
    world.setQuality("high");
    world.scale();
    assert.equal(renderer.scale,1.75);
    assert.equal(world.save.quality,"high");
    assert.equal(draws,Number(staged));
    assert.equal(renderer.shadowMap.enabled,gpu!=="SwiftShader");
    assert.equal(world.scene.environment,gpu==="SwiftShader"?undefined:"environment");
    assert.equal(hidden.visible===false,gpu==="SwiftShader");
    assert.notEqual(visible.visible,false);
    world.state="title";
    world.loop();
    assert.equal(world.tourDrawn,false);
    world.py=100; light.intensity=.1;
    world.state="playing";
    world.loop();
    assert.equal(world.tourDrawn,true);
    assert(room.visible && light.visible);
    world.py=0; light.intensity=0;
    world.loop();
    assert.equal(room.visible,!cpu);
    assert.equal(light.visible,false);
  }
  assert(!build(false,fixture.replace("type=qc","type=1")).includes("let tourCPU"));
  assert(!build(false,fixture,{...game,ref:"0".repeat(40)}).includes("let tourCPU"));
});

function campusFixture(code, staged=false) {
  const game = lineup.find(g => g.credit === "harbin");
  const html = `<head></head><script id="sample">(()=>{${code}})()</script>
    t.toneMappingExposure=1,t.shadowMap.enabled=!0,t.shadowMap.type=qc
    const i=new Ja(t),s=Xp();this.envRT=i.fromEquirectangular(s),this.scene.environment=this.envRT.texture,i.dispose(),
    this.veg.update(.016,0,oa),this.renderer.render(this.scene,this.camera),await e(1,
    this.update(t),this.renderer.render(this.scene,this.camera)`;
  return page(game,[html],"key",origin,true,staged).split('<script id="sample">')[1].split('</script>')[0];
}

test("campus grid preserves rotated buildings across cell edges and falls back for extra padding", () => {
  const fixture = `
    let calls=0;
    const f=[{x:-32,y:0,w:28,d:7},{x:35,y:32,w:7,d:4},{x:98,y:-33,w:56,d:2}];
    function ta(x,y,k,pad){
      calls++;
      const dx=x-k.x,dy=y-k.y;
      return Math.abs(.8*dx+.6*dy)<=k.w/2+pad && Math.abs(.8*dy-.6*dx)<=k.d/2+pad;
    }
    function M(F,V,se={}){const{allowOutside:ve=0,roadPad:me=2.25,buildPad:Be=2.4,treeRadius:De=0}=se;
      for(const ke of f)if(ta(F,V,ke,Be+De))return false;
      return true;
    }
    function shrub(F,V){for(const St of f)if(ta(F,V,St,.5))return false;return true}
    function leaf(qe,ke){for(const St of f)if(ta(qe,ke,St,-.2))return false;return true}
    return {M,shrub,leaf,calls:()=>calls};`;
  const a=vm.runInNewContext("(()=>{"+fixture+"})()");
  const b=vm.runInNewContext(campusFixture(fixture));
  for (let x=-96;x<=160;x+=2) for(let y=-80;y<=80;y+=2) {
    for(const buildPad of [.5,3,4,48]) assert.equal(b.M(x,y,{buildPad}),a.M(x,y,{buildPad}));
    assert.equal(b.shrub(x,y),a.shrub(x,y));
    assert.equal(b.leaf(x,y),a.leaf(x,y));
  }
  assert(b.calls()<a.calls()/2);
});

test("campus saplings require a mature neighbour inside the radius while spacing counts every tree", () => {
  const code=campusFixture(`
    const R=5,_=[{x:-1,y:-1,scaleFactor:.6},{x:0,y:0,scaleFactor:.84}];
    const N=new Map([[0,[1]],[(-73856093)^(-19349663),[0]]]);
    function G(F,V,se){const ve=Math.floor(F/R),me=Math.floor(V/R),Be=Math.ceil(se/R);
      for(let x=ve-Be;x<=ve+Be;x++)for(let y=me-Be;y<=me+Be;y++){
        for(const idx of N.get(x*73856093^y*19349663)||[]){
          const rt=_[idx];if(Math.hypot(rt.x-F,rt.y-V)<se)return!0
        }
      }
      return false
    }
    function mature(se,ve){
      for(const point of [0]){
        let me=!1;for(const De of _)if(De.scaleFactor>=.84&&Math.hypot(De.x-se,De.y-ve)<8){me=!0;break}if(!me)continue;
        return true
      }
      return false
    }
    return {G,mature};
  `);
  assert(code.includes("G(se,ve,8,true)"));
  const {G,mature}=vm.runInNewContext(code);
  assert(G(-1,-1,.1));
  assert(!mature(-8,0));
  assert(mature(-7.99,0));
});

test("campus water samples wrap at both edges and use one evaluation per pixel", () => {
  const fixture = `
    const jr=()=>null;
    let calls=0;
    function Np(){const e=jr("water-a",8),s=(x,y)=>{calls++;return ((x&255)+3*(y&255))%241},
      o=new Uint8Array(256*256*4);for(let a=0;a<256;a++)for(let l=0;l<256;l++){const c=s(l-1,a),h=s(l+1,a),d=s(l,a-1),f=s(l,a+1);
        o.set([c,h,d,f],4*(a*256+l));
      }return o
    }
    return {data:Np(),calls};`;
  const a=vm.runInNewContext("(()=>{"+fixture+"})()");
  const b=vm.runInNewContext(campusFixture(fixture,true));
  assert.equal(b.calls,256*256);
  assert.deepEqual(Buffer.from(a.data),Buffer.from(b.data));
});

test("campus fence transforms preserve coordinates, normals, UVs and wide indices", () => {
  const fixture = `
    const e={playBoundary:[],fountains:[]};
    class Ut {constructor(array,size){this.array=array;this.count=array.length/size}}
    class Pt {setIndex(a){this.index=a}setAttribute(name,a){this[name]=a}}
    class et {constructor(){
      this.attributes={position:new Ut([.5,-.5,.5,-.5,.5,-.5],3),normal:new Ut([1,0,0,0,0,-1],3),uv:new Ut([0,1,1,0],2)};
      this.index=new Ut([0,1,0],1);
    }}
    const ue=[],we=[],Re=[],Je=[],je=e.playBoundary,P=je.length;
    for(let i=0;i<32769;i++) Pn(ue,2,4,6,4,5,6,Math.PI/2);
    Pn(we,1,1,1,0,0,0);Pn(Re,1,1,1,0,0,0);Pn(Je,1,1,1,0,0,0);
    const result=[en(ue),en(we),en(Re),en(Je)];
    const T=e.fountains[0],B=null;
    return result;`;
  const [wide,small]=vm.runInNewContext(campusFixture(fixture));
  assert.deepEqual(Array.from(wide.position.array.slice(0,6)),[7,3,5,1,7,7]);
  assert.deepEqual(Array.from(wide.normal.array.slice(0,6),v=>Math.round(v)||0),[0,0,-1,-1,0,0]);
  assert.deepEqual(Array.from(wide.uv.array.slice(-4)),[0,1,1,0]);
  assert.deepEqual(Array.from(wide.index.array.slice(-3)),[65536,65537,65536]);
  assert.equal(small.index.array.BYTES_PER_ELEMENT,2);
  assert.deepEqual(Array.from(small.position.array),[.5,-.5,.5,-.5,.5,-.5]);
  assert(!campusFixture(fixture.replace("en(Je)","other(Je)")).includes("tourFence"));
});

test("campus obstacle bounds preserve padded boundary tests and avoid distant polygon work", () => {
  const game = lineup.find(g => g.credit === "harbin");
  const input=`<head></head><script id="bounds">(()=>{
    const f=[{x:0,y:0,w:8,d:6}],u=[[[20,20],[30,30]]],m=[{poly:[[40,40],[50,50]]}];
    let checks=0;
    function K(F){let V=1/0,se=-1/0;return {minX:F[0][0],minY:F[0][1],maxX:F[1][0],maxY:F[1][1]}}
    function ta(x,y,k,pad){ checks++; return Math.abs(x-k.x)<=k.w/2+pad && Math.abs(y-k.y)<=k.d/2+pad }
    function Ui(x,y,k){checks++;return x>=k[0][0]&&x<=k[1][0]&&y>=k[0][1]&&y<=k[1][1]}
    function zc(x,y,k){return Math.hypot(Math.max(k[0][0]-x,0,x-k[1][0]),Math.max(k[0][1]-y,0,y-k[1][1]))}
    function M(F,V,se={}){const{allowOutside:ve=0,roadPad:me=2.25,buildPad:Be=2.4,treeRadius:De=0}=se;
      for(const ke of f)if(ta(F,V,ke,Be+De))return false;
      for(const ke of u)if(Ui(F,V,ke)||zc(F,V,ke)<2.6+De)return false;
      for(const ke of m)if(Ui(F,V,ke.poly)||zc(F,V,ke.poly)<2+De)return false;
      return true;
    }
    return {M,count:()=>checks};
  })()</script>
  t.toneMappingExposure=1,t.shadowMap.enabled=!0,t.shadowMap.type=qc
  const i=new Ja(t),s=Xp();this.envRT=i.fromEquirectangular(s),this.scene.environment=this.envRT.texture,i.dispose(),
  this.veg.update(.016,0,oa),this.renderer.render(this.scene,this.camera),await e(1,
  this.update(t),this.renderer.render(this.scene,this.camera)`;
  const run = html=>vm.runInNewContext(html.split('<script id="bounds">')[1].split('</script>')[0]);
  const a=run(input), b=run(page(game,[input],"key",origin,true,false));
  for(let x=-12;x<=64;x+=1) for(let y=-5;y<=60;y+=2) for(const treeRadius of [0,.75,1.2])
    assert.equal(a.M(x,y,{treeRadius}),b.M(x,y,{treeRadius}));
  assert(b.count()<a.count()/3);
});

test("Oakland skips only redundant title work, keeping the real job draw and staged cab", () => {
  const game = lineup.find(g => g.credit === "oakland");
  const html = [
    ',ae(),We("loading").remove(),requestAnimationFrame(Xe)',
    'function z(E){if(N)return;if(r()||i.hidden||!o)return E();',
    'await n.loaded,u?!1:(n.frame(),Xe(0),N=!0,!0)',
    'fe(!0),await new Promise(B=>requestAnimationFrame(()=>requestAnimationFrame(B))),!await oe()',
    'k.reset(c),o="play",O=0,T=U=j="",Ve(),n.frame(),ke(),Xe(0),fe(!1)',
    'e.setQuality(an[o])',
    'function fe(ae){Ve=ae,P.configure(ae),z.configure(ae),qe()}',
    'r.render(t,l),U&&(O.visible=!0,j.needsUpdate=Y)',
  ].join("\n");
  const render = (g, preview, staged) => page(g, [html], "test", origin, preview, staged);
  const cold = render(game, true, false);
  assert(cold.includes('l==="title"||ae()'));
  assert(cold.includes('ttFirst=false;return E()'));
  assert(cold.includes('fe(!0),!await oe()'));
  assert(cold.includes('await n.loaded,u?!1:(N=!0,!0)'));
  assert(cold.includes('Ve(),n.frame(),ke(),Xe(0),fe(!1)'));
  assert(cold.includes('e.setQuality(n==="auto"&&e.software?'));
  assert(cold.includes('o.shadowMap.enabled=!ae.ttLite'));
  assert(cold.includes('r.shadowMap.enabled&&r.render(t,l)'));
  assert(render(game, true, true).includes('q.setCamera("cab");q.draw('));
  assert.equal(render(game, false, false), html);
  assert.equal(render({...game, ref:"unreviewed"}, true, false), html);
});

test("isolating the crane renderer preserves its complete surrounding media and notices",()=>{
  const game=lineup.find(g=>g.credit==="oakland");
  const before='<script type="text/plain">Notices</script><script>const maps="before";</script>';
  const after='<!-- touch ready --><script>const maps="after";</script><template>title</template>';
  const renderer='<script>,ae(),We("loading").remove(),requestAnimationFrame(Xe);e.setQuality(an[o])</script>';
  for (const staged of [false,true]) {
    const adapt=html=>page(game,[html],"token",origin,true,staged);
    assert.notEqual(adapt(renderer),renderer);
    assert.equal(adapt(before+renderer+after),before+adapt(renderer)+after);
  }
});

test("direct campus construction yields without waiting for paint and standby stays paced",()=>{
  const game=lineup.find(g=>g.credit==="harbin");
  const html='this.hud.setProgress(h,d),await Rc(),await Rc()';
  const render=(g, staged)=>page(g,[html],"token",origin,true,staged);
  assert.match(render(game,false),/globalThis\.scheduler\?\.yield\?\.\(\)\?\?Rc\(\)/);
  assert.equal(render(game,true),'this.hud.setProgress(h,d),await Rc()');
  assert.equal(render({...game,ref:"another"},false),render(game,true));
});

test("direct Free Dig generates one level without forcing a second draw",()=>{
  const game=lineup.find(g=>g.credit==="san-francisco");
  const html='function ys(e,{title}){let i=e,s=re.load(i,{});return s}ys(wf,{title:true});ys("free",{});ys("free",{});';
  for (const staged of [false,true]) {
    const built=page(game,[html],"token",origin,true,staged);
    const loaded=[],paint=[];
    vm.runInNewContext(built,{
      eb:true,xl:new Map(),Ja:()=>({}),wf:"title",re:{load(i){loaded.push(i);return this.state={};}},
      c1:()=>true,Ee:{draw(){paint.push("draw");}},
    });
    assert.deepEqual(loaded,["free","free"],"a second visit should build a fresh level");
    assert.equal(paint.length,Number(staged));
  }
  assert.equal(page({...game,ref:"another"},[html],"k",origin,true,false),html);
});

test("Street caps software drawing and shadow cost only on its reviewed renderer", () => {
  const game = lineup.find(g => g.credit === "san-francisco");
  const head = 'let o=new Qh({canvas:e,context:i,...n}),s=Om(714)';
  const draw = 'o.shadowMap.enabled=!0;let x=A5(u,d.uniforms),g=new P0;o.setPixelRatio(Math.min(1.5,window.devicePixelRatio||1))';
  const render = (g, html) => page(g, [html], "test", origin, true, false);
  const html = head + ",r=Om(984,!0);" + draw;
  const actual = render(game, html);
  assert(actual.includes('o.shadowMap.enabled=!ttCPU'));
  assert(actual.includes('ttCPU?{light(){},time(){}}:A5(u,d.uniforms)'));
  assert(actual.includes('ttCPU?0.68:1.5'));
  assert.equal(render(game, draw), draw);
  assert.equal(render({...game, ref:"unreviewed"}, html), html);
});

test("Roadster paints its plan once and pre-renders only a staged chase view", () => {
  const game = lineup.find(g => g.credit === "madrid");
  const html = `<html><head></head><body>
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
(function env() {})();
sun.shadow.mapSize.set(2048, 2048);
const PW = maxT >= 4096 ? 4096 : 2048;
setStyle(true);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(paintPlan);
</body></html>`;
  const render = (g, staged) => page(g, [html, ""], "key", origin, true, staged);
  const cold = render(game, false);
  assert.match(cold, /ttSoftware \? 512 : 2048/);
  assert.match(cold, /if \(ttSoftware\) return;/);
  assert.match(cold, /!ttSoftware && maxT >= 4096/);
  assert.doesNotMatch(cold, /then\(paintPlan\)|updateCamera\(0,0\)/);
  assert.match(render(game, true), /updateCamera\(0,0\);\s*renderer.render\(scene,camExt\);/);
  assert.doesNotMatch(render({...game,ref:"new"}, true), /ttSoftware|updateCamera\(0,0\)/);
});

test("Night Patrol shares repeated textures and prepares the first teammate light without starting AI", () => {
  const game = lineup.find(g => g.credit === "hong-kong");
  const html = '<html><head></head><body><script type="importmap"></script><script type="module" src="./game.js"></script></body></html>';
  const script = `function glowSprite(){const tex=canvasTex(128,128,draw);}
function signTex(text,color,vertical){return canvasTex();}
function startGame(){
  if(!city.ready)return;
}
function frame(){
  requestAnimationFrame(frame);
}
scene.add(l);neonLights.push(l);
loadCity().then(()=>{});
updateHUD();
frame();`;
  const render = (g, staged) => page(g, [html, script, "", "{}"], "key", origin, true, staged);
  const cold = render(game, false);
  assert.match(cold, /ttHalo \?\?= canvasTex/);
  assert.match(cold, /ttSigns\.get\(id\)/);
  assert.match(cold, /if\(!degraded\)\{scene.add\(l\)/);
  assert.match(cold, /updateHUD\(\);\s*requestAnimationFrame\(frame\)/);
  assert.doesNotMatch(cold, /ttFill/);
  const standby = render(game, true);
  assert.match(standby, /scene.add\(ttFill\);\s*post.draw\(renderer,scene,camera,0,0\);\s*scene.remove\(ttFill\);/);
  assert.doesNotMatch(standby, /spawnMate\(/);
  assert.doesNotMatch(render({...game,ref:"new"}, true), /ttHalo|ttSigns|ttFill/);
});

test("streamed chunks preserve Unicode and split boundaries before verifying the complete byte sequence", async () => {
  const h=host({site:"http://127.0.0.1:8023"});
  const source=documentHTML.replace("Test world","Montréal · 東京");
  const data=Buffer.from(source);
  const blob=require("node:crypto").createHash("sha1").update("blob "+data.length+"\0").update(data).digest("hex");
  h.api.lineup[0].files[0][1]=blob;
  h.player.start("one");
  h.requests[0].resolve(new Response(new ReadableStream({start(c){
    for(const value of data)c.enqueue(new Uint8Array([value]));
    c.close();
  }})));
  await until(()=>h.screen.frame,"streamed file did not mount");
  assert(h.screen.frame.srcdoc.includes("Montréal · 東京"));
  assert.equal(h.requests.length,1);
  assert.equal(h.deadlines.size,0);
  h.ui.leave.onclick();
});

test("unknown memory allows one standby only after fast play on a capable desktop",async()=>{
  for(const [memory,elapsed,expected] of [[undefined,300,true],[undefined,2400,false],[4,240,false]]){
    const h=host({preview:true,prepare:true});
    h.window.navigator={hardwareConcurrency:8,deviceMemory:memory};
    h.window.matchMedia=()=>({matches:true});
    h.player.start("one");
    const send=await mount(h);
    h.window.now=elapsed;
    send("ready");
    h.requests[1].respond();
    await until(()=>h.requests[1].signal.aborted,"completed fetch");
    await tick();
    assert.equal(h.timers.size,Number(expected));
    h.ui.leave.onclick();
  }
});

test("campus paints interiors on first use and preserves physical shaders with smaller CPU textures", () => {
  const campus = lineup.find(g=>g.credit==="harbin");
  const html = `<head></head><script id="campus">(function(){
    const qn={standard:{uniforms:{}},lambert:{vertexShader:ft.meshlambert_vert,fragmentShader:ft.meshlambert_frag}};
    qn.physical={uniforms:dn([qn.standard.uniforms,{}]),vertexShader:"lit",fragmentShader:"physical"};
    function Kt(n,e){return {width:n,height:e,getContext(){return {scale(){}}}}}
    function Jt(data,options){return {source:{data},options}}
    function Xt(n,e,t,i={}){const s=Kt(n,e),o=s.getContext("2d");return t(o,n,e),Jt(s,{repeat:i.repeat===!0,anisotropy:8})}
    function Pp(){const e=Kt(1024,1024);return e}
    const t={shadowMap:{},getContext:()=>({getExtension:()=>({}),getParameter:()=>gpu})},qc=1;
    t.toneMappingExposure=1,t.shadowMap.enabled=!0,t.shadowMap.type=qc;
    return {room:Xt(1024,640,paint),ground:Pp(),shader:qn.physical};
  }).call({save:{}})</script>
  this.hud.setProgress(h,d),await Rc(),await Rc()
  const i=new Ja(t),s=Xp();this.envRT=i.fromEquirectangular(s),this.scene.environment=this.envRT.texture,i.dispose(),
  this.veg.update(.016,0,oa),this.renderer.render(this.scene,this.camera),await e(1,
  this.update(t),this.renderer.render(this.scene,this.camera)`;
  const build = staged=>page(campus,[html],"key",origin,true,staged);
  assert.match(build(false), /scheduler\?\.yield/);
  assert.doesNotMatch(build(true), /scheduler\?\.yield/);
  for (const gpu of ["Apple", "SwiftShader"]) {
    let paints=0;
    const source=build(false).split('<script id="campus">')[1].split('</script>')[0];
    const {room,ground,shader}=vm.runInNewContext(source,{
      gpu, dn:()=>({}), ft:{meshlambert_vert:"lite",meshlambert_frag:"diffuse"},
      paint(ctx,w,h){paints++;assert.equal(w,1024);assert.equal(h,640)}
    });
    assert.equal(paints,0);
    assert.equal(ground.width,gpu==="Apple"?1024:512);
    assert.equal(shader.fragmentShader,"physical");
    assert.equal(shader.vertexShader,"lit");
    assert.equal(room.source.data.width,1024);
    assert.equal(room.source.data.height,640);
    assert.equal(paints,1);
  }
});

test("both city adapters emit correctly wound textured walls and roofs, preserving each vertical offset", () => {
  const input='<head></head><script id="build">renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));\nconst sh = new THREE.Shape();\nsh.moveTo(b.pts[0], -b.pts[1]);\nconst ng = g.index ? g.toNonIndexed() : g;\ntin.push(ta); inf.push(ia);\n      g.dispose();</script>';
  const game = lineup.find(g=>g.credit==="madrid");
  const result = page(game,[input,""],"key",origin,true,false);
  const helper = result.split("function ttFootprint(")[1].split("const ng = ttFootprint")[0];
  const build = vm.runInNewContext("(function ttFootprint("+helper+")");
  class Point { constructor(x,y) {this.x=x;this.y=y;} equals(b){return this.x===b.x&&this.y===b.y;} }
  const THREE={Vector2:Point, ShapeUtils:{
    isClockWise:p=>p[0].y===0,
    triangulateShape:p=>[[0,2,1],[0,3,2]]
  }};
  for(const [pts,base] of [[[0,0,4,0,4,6,0,6,0,0],0], [[[0,6],[4,6],[4,0],[0,0]],8]]) {
    const {position,normal}=build(THREE,pts,base,8).attributes;
    assert.equal(position.count,36);
    const P=position.array,N=normal.array;
    for(let i=0;i<P.length;i+=9) {
      assert(P[i+1]===base||P[i+1]===base+8);
      const x=P[i+3]-P[i],y=P[i+4]-P[i+1],z=P[i+5]-P[i+2];
      const u=P[i+6]-P[i],v=P[i+7]-P[i+1],w=P[i+8]-P[i+2];
      assert((y*w-z*v)*N[i]+(z*u-x*w)*N[i+1]+(x*v-y*u)*N[i+2]>0);
      assert((P[i]-2)*N[i]+(P[i+1]-base-4)*N[i+1]+(P[i+2]-3)*N[i+2]>0);
    }
  }
});

test("Roadster defers the outline mesh and keeps native surface materials on a hardware renderer", () => {
  const game=lineup.find(g=>g.credit==="madrid");
  const source=`renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.shadowMap.enabled = true;
const paint = new THREE.MeshPhysicalMaterial({color:"car",metalness:0.7,clearcoat:1});
let cityMesh, cityEdges;
cityEdges = new THREE.LineSegments();
scene.add(cityEdges);
function setStyle(real){cityEdges.visible = !real;}
setStyle(true);
({paint,setStyle});`;
  const patched=page(game,[source,""],"key",origin,true,false);
  function surface(opts) {return opts;}
  for(const software of [false,true]) {
    const added=[];
    const renderer={shadowMap:{},getContext:()=>({getExtension:()=>({}),getParameter:()=>software?"SwiftShader":"GPU"}),setPixelRatio(){}};
    const state=vm.runInNewContext(patched,{renderer, THREE:{MeshPhysicalMaterial:surface,MeshLambertMaterial:surface,LineSegments:class{}}, scene:{add:c=>added.push(c)},innerWidth:900,innerHeight:700,window:{devicePixelRatio:2}});
    assert.equal(renderer.shadowMap.enabled,!software);
    assert.equal(state.paint.color,"car");
    assert.equal(state.paint.metalness,software?undefined:0.7);
    assert.equal(added.length,0);
    state.setStyle(false);state.setStyle(true);
    assert.equal(added.length,1);
    assert.equal(added[0].visible,false);
  }
});

test("Cargo discards unseen title images, retaining all cab assets for desktop and standby", () => {
  const game = lineup.find(g => g.credit==="oakland");
  const html = [
    "if(override==='1'||media.matches)return useTouch();",
    'function x2(e,t,r){let i=document.getElementById("hero");i.decode()}var q2="oakland.daily.v1.";',
    'function Xe(pe){if(s)return;pe>=ze',
    'if(!document.documentElement.classList.contains("touch")){const {bakes,cabLines,...maps}=more}delete window.__berthAssets;',
    '<picture id="hero" hidden aria-hidden="true"><img src="example"></picture>',
  ].join("\n");
  const render = staged=>page(game,[html],"test",origin,true,staged);
  const old = globalThis.matchMedia;
  try {
    globalThis.matchMedia = () => ({matches:false});
    const desktop=render(false);
    assert(desktop.includes("cabLines,...maps"));
    assert(!desktop.includes("i.decode()"));
    assert(!desktop.includes("example"));
    assert(desktop.includes("ttOpening&&"));
    globalThis.matchMedia = () => ({matches:true});
    assert(render(true).includes("cabLines,...maps"));
    const phone=render(false);
    assert(!phone.includes("cabLines,...maps"));
    assert(!phone.includes("example"));
    assert(phone.includes("return useTouch();"));
    assert(phone.includes("delete window.__berthAssets;"));
  } finally {
    if (old) globalThis.matchMedia=old;
    else delete globalThis.matchMedia;
  }
});

test("Street initial Free Dig state is reused only by its own first button", () => {
  const game = lineup.find(g => g.credit==="san-francisco");
  const html = 's=re.load(i,{});ys(wf,{title:eb})';
  const result=page(game,[html],"test",origin,true,false);
  assert(result.includes('ttLevel===re.state'));
  assert(result.includes('e==="free"&&ttLevel'));
  assert(result.includes('ttLevel=null,re.state'));
  assert(result.includes('if(eb){ys("free",{title:true'));
  assert.equal(page(game,[html],"test",origin,false,false),html);
});

test("an early verified opener issues one request and keeps transfer time in the cold sample", async () => {
  for (const direct of [true,false]) {
    let draws=0,timing;
    const h=host({site:"http://127.0.0.1:8023",boot:{hash:direct?"#world=two":"#play"},
      random:()=>{draws++;return 0.4},preview:true,prepare:true,onReady:(w,t)=>timing=t});
    assert.equal(h.requests.length,1);
    assert(!h.screen.frame);
    h.window.now=160;
    h.player.start(direct?"two":undefined);
    assert.equal(h.ui.liveTitle.textContent,"two");
    assert.equal(h.requests.length,1);
    const send=await mount(h);
    h.window.now=550;
    send("ready");
    assert.equal(timing.path,"cold");
    assert.equal(timing.total,550);
    assert.equal(timing.handoff,60);
    assert.equal(timing.download,100);
    assert.equal(draws,Number(!direct));
    h.ui.leave.onclick();
  }
});

test("the opener respects catalog redirects, health changes and cancellation", async () => {
  const site="http://127.0.0.1:8023";
  assert.equal(host({site,preview:true,boot:{hash:"#map"}}).requests.length,0);
  assert.equal(host({site,preview:true,boot:{hash:""}}).requests.length,0,"globe must not preload a game");
  const h=host({site,boot:{hash:"#world=two"},preview:true});
  h.player.start("two");
  h.player.advance();
  assert(h.requests[0].signal.aborted);
  assert.equal(h.requests.length,2);
  const paused=host({site:"https://tabtourist.com",random:()=>0,boot:{hash:"#play"},preview:true});
  assert.equal(paused.requests.length,2);
  paused.requests[0].resolve({ok:true,json:async()=>({paused:["one"],manual:[]})});
  await paused.api.healthReady;
  paused.player.start();
  assert.equal(paused.ui.liveTitle.textContent,"two");
  assert(paused.requests[1].signal.aborted);
  await mount(paused);
  assert.equal(paused.requests.length,3);
});

test("machine adapters keep shader selection paired with the original material defines", () => {
  for (const [credit, selector] of [
    ["oakland", "if(W){let Ke=Xi[W];"],
    ["san-francisco", "if(O){let Te=hs[O];"],
  ]) {
    const game = lineup.find(g=>g.credit===credit);
    const input = 'let o=new Qh({canvas:e,context:i,...n}),s=Om(714),r=Om(984,!0);o.shadowMap.enabled=!0;' + selector;
    for (const staged of [true,false]) {
      const actual=page(game,[input],"test",origin,true,staged);
      assert(actual.includes(selector));
      assert(!actual.includes(".ttDiffuse"));
    }
  }
});

test("preparing an opener preserves the shuffle cycle and honors last-minute changes in another tab", () => {
  const key="tab-tourist.openers.v1", localStorage=store();
  const settings={site:"http://127.0.0.1:8023",boot:{hash:"#play"},preview:true,random:()=>0,localStorage};
  const first=host(settings);
  assert.equal(localStorage.getItem(key),null);
  first.player.start();
  assert.equal(first.ui.liveTitle.textContent,"one");
  const next=host(settings);
  assert.deepEqual(JSON.parse(localStorage.getItem(key)).seen,["one"]);
  const secondTab=host(settings);
  secondTab.player.start();
  assert.equal(secondTab.ui.liveTitle.textContent,"two");
  next.player.start();
  assert.equal(next.ui.liveTitle.textContent,"three");
  assert(next.requests[0].signal.aborted);
  assert.deepEqual(JSON.parse(localStorage.getItem(key)).seen,["one","two","three"]);
});

test("a missing or corrupt small Cargo file falls back to the pinned full mirror", async () => {
  for (const phone of [false,true]) {
    const h=host({site:"http://127.0.0.1:8023",preview:true,boot:{cargo:true,phone,hash:"#world=one"}});
    const expected=phone?h.api.cargo.phone:h.api.cargo.desktop;
    assert.equal(h.requests[0].url,"/_worlds/"+expected+".bin");
    h.player.start("one");
    if (phone) h.requests[0].resolve({ok:false});
    else h.requests[0].respond("modified bytes");
    await until(()=>h.requests.length===2,"expected the original verified Cargo file");
    assert.equal(h.requests[1].url,"/_worlds/"+blobId+".bin");
    assert.equal(h.screen.frame,undefined);
    await mount(h);
    assert.equal(h.requests.length,2);
  }
});

function stallTransfer(h) {
  const request = h.requests.at(-1);
  request.signal.addEventListener("abort", () => request.reject(Error("timeout")), {once:true});
  assert.equal(h.deadlines.size, 1);
  const [idle] = h.deadlines;
  h.window.now = (h.window.now ?? 0) + idle.delayMs;
  idle();
  assert(request.signal.aborted);
}

test("a stalled Cargo mirror spends one idle window before switching hosts", async () => {
  const {cargo} = require(playerFile);
  const transfers = {[cargo.desktop]:"d".repeat(40), [blobId]:"f".repeat(40)};
  const h = host({site:"http://127.0.0.1:8023", preview:true, boot:{cargo:true, transfers, hash:"#world=one"}});
  h.player.start("one");
  const start = h.window.now;
  assert.equal(h.requests[0].url, "/_worlds/" + transfers[cargo.desktop] + ".bin");
  stallTransfer(h);
  await until(() => h.requests.length === 2);
  const upstream = h.requests[1];
  assert.match(upstream.url, /^https:\/\/raw\.githubusercontent\.com\/sample\/one\//);
  assert.equal(h.window.now - start, 5000);
  assert.equal(upstream.credentials, "omit");
  assert.equal(upstream.redirect, "error");
  assert.equal(upstream.referrerPolicy, "no-referrer");
  upstream.respond("corrupt");
  await until(() => h.requests.length === 3);
  assert.match(h.requests[2].url, /^https:\/\/cdn\.jsdelivr\.net\//);
  assert(!h.screen.frame);
  h.requests[2].resolve({ok:false});
  await until(() => h.requests.length === 4);
  assert.equal(h.requests[3].url, "/_worlds/" + cargo.desktop + ".bin");
  h.requests[3].resolve({ok:false});
  await until(() => h.requests.length === 5);
  assert.equal(h.requests[4].url, "/_worlds/" + transfers[blobId] + ".bin");
  h.requests[4].resolve({ok:false});
  await until(() => h.requests.length === 6);
  assert.equal(h.requests[5].url, "/_worlds/" + blobId + ".bin");
  await mount(h);
  assert.equal(h.deadlines.size, 0);
});

test("a stalled Cargo prefetch waits for a foreground visit before changing hosts", async () => {
  const {cargo} = require(playerFile);
  for (const inFlight of [true, false]) {
    const transfers = {[cargo.phone]:"d".repeat(40), [blobId]:"f".repeat(40)};
    const h = host({site:"http://127.0.0.1:8023", preview:true, prepare:true,
      nextId:() => "one", canPrepare:() => true, boot:{cargo:true, phone:true, transfers}});
    h.window.matchMedia = () => ({matches:true});
    h.player.park();
    h.player.prepare();
    assert.equal(h.requests[0].url, "/_worlds/" + transfers[cargo.phone] + ".bin");
    assert.equal(h.requests[0].priority, "low");
    if (inFlight) h.player.visit("one", "next");
    stallTransfer(h);
    if (!inFlight) {
      await tick();
      assert.equal(h.requests.length, 1, "no second speculative transfer after a stall");
      h.player.visit("one", "next");
    }
    await until(() => h.requests.length === 2);
    assert.match(h.requests[1].url, /^https:\/\/raw\.githubusercontent\.com\/sample\/one\//);
    assert.equal(h.requests[1].priority, "high");
    if (inFlight) {
      await mount(h);
      assert.equal(h.screen.frame.title, "one");
    } else {
      h.ui.leave.onclick();
      assert(h.requests[1].signal.aborted);
      h.requests[1].respond();
      await tick();
      assert(!h.screen.frame);
      h.player.start("one");
      assert.equal(h.requests[2].url, h.requests[0].url, "new visits start locally again");
    }
    h.ui.leave.onclick();
    assert.equal(h.deadlines.size, 0);
  }
});

test("overlap the next verified transfer with graphics but keep speculation bounded",async()=>{
  for(const {memory,slow,expected} of [{memory:8,expected:true},{memory:2,expected:false},{memory:8,slow:true,expected:false}]) {
    const h=host({site:"http://127.0.0.1:8023",preview:true,prepare:true,nextId:()=>"two"});
    h.api.lineup[1].credit="madrid";
    h.window.navigator={hardwareConcurrency:8,deviceMemory:memory,connection:{effectiveType:slow?"3g":"4g"}};
    h.window.matchMedia=q=>({matches:q.includes("coarse")});
    h.player.start("one");
    const send=await mount(h);
    assert.equal(h.requests[0].cache,"force-cache");
    assert.equal(h.requests.length,expected?2:1);
    if(expected) {
      h.requests[1].respond();
      await until(()=>h.requests[1].signal.aborted,"completed background transfer");
      await tick();
      assert.equal(h.timers.size,1,"only foreground timeout while graphics are loading");
    }
    h.window.now=300;
    send("ready");
    await tick();
    assert.equal(h.timers.size,Number(expected),"stage only on capable touch after first usable frame");
    h.ui.leave.onclick();
    assert.equal(h.timers.size,0);
  }
});

test("a missing Harbin variant cannot bypass verification of the original",async()=>{
  const h=host({site:"http://127.0.0.1:8023",preview:true});
  h.api.lineup[0].files=[["index.html",h.api.harbin.original]];
  h.player.start("one");
  assert.equal(h.requests[0].url,"/_worlds/"+h.api.harbin.variant+".bin");
  h.requests[0].respond("bad derivative");
  await until(()=>h.requests.length===2,"original requested");
  assert.equal(h.requests[1].url,"/_worlds/"+h.api.harbin.original+".bin");
  assert(!h.screen.frame);
  h.ui.leave.onclick();
});

test("distant signs fill progressively after play while near signs appear immediately",async()=>{
  const input='<head></head><script type="importmap"></script><script type="module" src="./game.js"></script>';
  const fixture=`
    let state="menu";
    const city={spawn:{set(){}}}, data={spawn:[0,0]}, propGroup={}, rand=()=>8;
    const clock={getDelta(){return 0}};
    const shown=[];
    const neonSignInto=(g,t,c,x)=>shown.push(x);
    async function loadCity(){
      const txt="",col=0,c={h:8},faceZ=0,rot=0,w=2,h=5,vertical=true;
      for (const bx of [260,0,145,170,240,180,200]){
        const s=neonSignInto(propGroup,txt,col,bx,rand(4.6,Math.min(14,c.h-1)),faceZ,rot,w,h,vertical);
      }
      city.spawn.set(data.spawn[0],0,data.spawn[1]);
    }
    function frame(){const dt=Math.min(clock.getDelta(),0.05);}
    return {loadCity,frame,play(){state="play"},shown};
  `;
  const game=lineup.find(g=>g.credit==="hong-kong");
  const code=page(game,[input,fixture,"","{}"],"k",origin,true,false).split('<script type="module">')[1].split("</script>")[0];
  const api=vm.runInNewContext("(()=>{"+code+"})()",{performance:{now:()=>0}});
  await api.loadCity();
  api.frame();api.frame();api.frame();api.play();api.frame();api.frame();
  assert.deepEqual([...api.shown],[0,145]);
  api.frame();
  assert.deepEqual([...api.shown],[0,145,170,180,200,240]);
  api.frame();
  assert.equal(api.shown.at(-1),260);
});

test("browsing parks animation tickets, preserving activation, cancellation and optional capture", () => {
  const script = page({start:"go"}, [documentHTML], "k", origin, true, true)
    .match(/<script>([\s\S]*?)<\/script>/)[1];
  const frames = new Map(), listeners = new Set(), posted = [], draws = [];
  let ticket = 0, load;
  const canvas = {width:400, height:225, hasAttribute:()=>true, getClientRects:()=>[1]};
  const pixels = new Uint8ClampedArray(400 * 225 * 4).fill(100);
  for (let i = 3; i < pixels.length; i += 4) pixels[i] = 255;
  const scope = {
    document:{
      addEventListener(){}, querySelectorAll: selector => selector === "canvas" ? [canvas] : [],
      activeElement:canvas,
      createElement:() => ({
        getContext:() => ({drawImage(){}, getImageData:() => ({data:pixels})}),
        toDataURL:() => "data:image/webp;base64," + "a".repeat(1900),
      }),
      getElementById:id=>id==="go" ? {getClientRects:()=>[1],click(){}} : {hidden:true},
    },
    requestAnimationFrame(fn){frames.set(++ticket, fn); return ticket;},
    cancelAnimationFrame(id){frames.delete(id);},
    parent:{postMessage:m => posted.push(m.action)},
    addEventListener(type, fn) {
      if (type === "message") listeners.add(fn);
      if (type === "load") load = fn;
    },
    removeEventListener(type, fn){listeners.delete(fn);},
  };
  scope.window = scope;
  const send = (action, overrides = {}) => {
    for (const fn of listeners) fn({source:scope.parent, origin, data:{key:"k", action}, ...overrides});
  };
  const flush = t => {for (const [id, fn] of [...frames]) if (frames.delete(id)) fn(t);};
  vm.runInNewContext(script, scope);
  load();
  send("resume");
  flush(0);
  assert.deepEqual(posted, ["primed"], "resume cannot activate a staged title");
  send("activate");
  send("suspend");
  flush(16);
  assert.deepEqual(posted, ["primed", "ready"], "suspend cannot delay readiness");
  const first = scope.requestAnimationFrame(() => draws.push("cancelled"));
  scope.requestAnimationFrame(() => draws.push("before"));
  send("suspend", {source:{}});
  send("suspend", {origin:"https://elsewhere.example"});
  send("suspend", {data:{key:"wrong", action:"suspend"}});
  assert.equal(frames.size, 2);
  send("suspend");
  send("suspend");
  scope.cancelAnimationFrame(first);
  const other = scope.requestAnimationFrame(() => draws.push("cancelled"));
  scope.requestAnimationFrame(() => draws.push("during"));
  assert.equal(frames.size, 0, "no polling while browsing");
  send("capture");
  flush(2000);
  assert.deepEqual(posted, ["primed", "ready", "scene"]);
  assert.deepEqual(draws, []);
  send("resume");
  send("resume");
  scope.cancelAnimationFrame(other);
  assert.equal(frames.size, 2);
  flush(6000);
  assert.deepEqual(draws, ["before", "during"]);
  scope.requestAnimationFrame(() => draws.push("retired"));
  send("suspend");
  send("retire");
  send("resume");
  assert.equal(frames.size, 0);
});

for(const profile of ["hardware","sw","stalled","error"]) {
  test("live renderer keeps input responsive and cancellation intact on "+profile,()=>{
    const script=page({start:"go"},[documentHTML],"k",origin,true,false).match(/<script>([\s\S]*?)<\/script>/)[1];
    const frames=new Map(), listeners={}, posted=[];
    let ticket=0, ticks=0, polls=0, fences=0, complete=false;
    const gl={
      TIMEOUT_EXPIRED:1, WAIT_FAILED:2, SYNC_GPU_COMMANDS_COMPLETE:3,
      getExtension:()=>({}),getParameter:()=>profile==="hardware"?"hardware":"SwiftShader",
      fenceSync(){fences++;return {};},flush(){},deleteSync(){},
      clientWaitSync(f,flags,delay){
        polls++;
        assert.equal(delay,0);
        return profile==="error"?2:complete?0:1;
      }
    };
    const canvas={getContext:()=>gl};
    const original=canvas.getContext;
    const scope={
      document:{addEventListener(){},querySelectorAll(){return [];},hasFocus:()=>true,
        getElementById:id=>id==="go"?{getClientRects:()=>[1],click(){}}:{hidden:true}},
      HTMLCanvasElement:{prototype:canvas},performance:{now:()=>310},
      requestAnimationFrame(fn){frames.set(++ticket,fn);return ticket;},
      cancelAnimationFrame(n){frames.delete(n);},
      parent:{postMessage:m=>posted.push(m.action)},
      addEventListener(k,fn){listeners[k]=fn;}
    };
    scope.window=scope;
    const flush=t=>{for(const [id,fn] of [...frames])if(frames.delete(id))fn(t);};
    vm.runInNewContext(script,scope);
    canvas.getContext("webgl2");
    listeners.load();
    flush(0);
    assert.deepEqual(posted,["ready"]);
    assert.equal(canvas.getContext,original);
    const ignored=scope.requestAnimationFrame(()=>ticks+=100);
    scope.requestAnimationFrame(()=>ticks++);
    flush(16);
    scope.cancelAnimationFrame(ignored);
    if(profile==="hardware"||profile==="error") {
      assert.equal(ticks,101);
      assert.equal(fences,profile==="hardware"?0:1);
    } else {
      assert.equal(ticks,0);
      assert.equal(polls,1);
      complete=profile!=="stalled";
      flush(300);
      assert.equal(ticks,1);
      assert.equal(fences,profile==="stalled"?1:2);
    }
    const before=ticks;
    listeners.keydown({key:"Tab",isTrusted:true,preventDefault(){},stopImmediatePropagation(){}});
    assert.equal(posted.at(-1),"next");
    scope.requestAnimationFrame(()=>ticks++);
    flush(330);
    assert.equal(ticks,before);
    flush(400);
    assert.equal(ticks,before+1,"ignored navigation must resume the game");
    if(profile==="stalled"){
      assert.equal(fences,2);
      scope.requestAnimationFrame(()=>ticks++);
      flush(416);
      assert.equal(ticks,before+1,"a transient stall must not disable pacing");
      assert.equal(polls,3);
    }
    scope.requestAnimationFrame(()=>ticks++);
    listeners.message({source:scope.parent,origin,data:{action:"retire",key:"k"}});
    flush(800);
    assert.equal(ticks,before+1);
  });
}

test("a staged chase begins at live time and only reuses an unchanged camera once",()=>{
  const game=lineup.find(g=>g.credit==="madrid");
  const html=`<html><head></head><body><script id="race">
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    function updateHUD(dt, speed){hud++}
    function start(){S.running = true; $('start').hidden = true;}
    function frame(now){const raw = (now - last) / 1000; last = now; tick++}
    setStyle(true);
  </script></body></html>`;
  const render=staged=>page(game,[html,""],"k",origin,true,staged).split('<script id="race">')[1].split('</script>')[0];
  assert.doesNotMatch(render(false),/ttStartView/);
  for(const cause of ["stable","resize","move","key","lost","context"]){
    const events={};
    const record=(name,fn)=>events[name]=fn;
    const test={scene:{},S:{pos:{x:1,y:0,z:2},yaw:0,cam:"ext"},window:{devicePixelRatio:1},
      performance:{now:()=>10000},last:10,hudAcc:0,tick:0,hud:0,innerWidth:500,innerHeight:400,
      renderer:{setPixelRatio(){},getContext:()=>({isContextLost:()=>cause==="lost"}),
        domElement:{height:400},render(){test.renders++}},renders:0,camExt:{position:{set(){}},fov:40},
      canvas:{width:500,height:400,addEventListener:record},addEventListener:record,
      pMat:{uniforms:{uScale:{}}},setStyle(){},updateCamera(){},$:()=>({})};
    vm.runInNewContext(render(true),test);
    assert.equal(test.renders,1);
    test.start();
    assert.equal(test.last,10000);
    if(cause==="resize")events.resize();
    if(cause==="move")test.S.pos.x++;
    if(cause==="key")events.keydown();
    if(cause==="context")events.webglcontextlost();
    test.frame(10016);
    assert.equal(test.hud,Number(cause==="stable"));
    test.frame(10032);
    assert.equal(test.tick,cause==="stable"?1:2);
  }
});

test("Free Dig accounts for the synchronous draw once and restores normal frame depth",()=>{
  const game=lineup.find(g=>g.credit==="san-francisco");
  const html=`<html><head></head><body><script id="dig">
    function ready(){if(!i||t.length<2)return!0;if(e.isContextLost())return false;return false}
    function enter(){let s=re.load(i,{});return Ks=performance.now(),lo=!0,No(),s}
    function animate(){ready()&&Tf.submitted(e)}
    ys(wf,{});
  </script></body></html>`;
  const build=staged=>page(game,[html],"k",origin,true,staged).split('<script id="dig">')[1].split('</script>')[0];
  for(const staged of [false,true]){
    const t=[],test={t,i:1,e:{isContextLost:()=>false},eb:false,ys(){},wf:"",re:{load:()=>1},
      Nt:"play",performance:{now:()=>120},No(){},Tf:{submitted:v=>t.push(v)}};
    vm.runInNewContext(build(staged),test);
    test.enter();test.enter();
    assert.deepEqual(t,[120]);
    assert.equal(test.ready(),false);
    t.shift();
    test.animate();
    assert.equal(test.ready(),true);
  }
});

async function samplingHost(cores=4, memory=8, fromPin=false) {
  let frame, idle, stages=0;
  const h=host({preview:true,prepare:true,canPrepare:()=>!h.menu,nextId:()=>"two"});
  const {window:w}=h;
  w.navigator={hardwareConcurrency:cores,deviceMemory:memory};
  w.matchMedia=()=>({matches:!h.touch});
  w.requestAnimationFrame=fn=>{assert(!frame);frame=fn;return 1;};
  w.cancelAnimationFrame=()=>{frame=null;};
  w.requestIdleCallback=fn=>{assert(!idle);idle=fn;return 2;};
  w.cancelIdleCallback=()=>{idle=null;};
  const create=h.document.createElement;
  h.document.createElement=tag=>tag==="div"?{
    setAttribute(){},append(){},remove(){stages--;},
  }:create(tag);
  h.screen.before=()=>stages++;
  w.now=3200;
  if(fromPin){
    h.player.start("one");
    const send=await mount(h);
    w.now+=5000;
    send("ready");
  }else{
    h.player.park();
    h.player.prepare();
  }
  const request=h.requests.at(-1);
  request.respond();
  await until(()=>request.signal.aborted,"download not finished");
  await tick();
  assert(!h.player.canPrime());
  return Object.assign(h,{
    state:()=>[!!frame,!!idle,stages],
    sample(count=40,interval=16){
      for(let i=0;i<count && frame;i++){
        w.now+=interval;
        const f=frame;frame=null;f();
      }
    },
    finish(ms=14){const f=idle;idle=null;f({timeRemaining:()=>ms});},
  });
}

test("a reserved pin on a midrange desktop needs 600ms of smooth host frames and idle time",async()=>{
  for(const [cores,fromPin] of [[4,false],[7,true]]){
    const h=await samplingHost(cores,8,fromPin);
    h.sample(37);
    assert.deepEqual(h.state(),[true,false,0]);
    h.sample(3);
    assert.deepEqual(h.state(),[false,true,0]);
    h.finish();
    assert.deepEqual(h.state(),[false,false,1]);
    assert(h.player.canPrime());
    h.player.prepare();
    assert.deepEqual(h.state(),[false,false,1]);
    h.player.park();
    assert.deepEqual(h.state(),[false,false,0]);
    assert.equal(h.timers.size,0);
  }
});

test("sampling aborts on pressure, interruptions and resource restrictions",async()=>{
  for(const why of ["jank","slow","menu","hidden","timeout","touch","saver","network","idle","late","skip"]){
    const h=await samplingHost();
    h.sample(4);
    if(why==="jank")h.sample(1,34);
    if(why==="slow")h.sample(40,23);
    if(why==="menu")h.menu=true;
    if(why==="hidden"){h.document.hidden=true;h.document.visibilitychange();}
    if(why==="timeout")[...h.timers][0]();
    if(why==="touch")h.touch=true;
    if(why==="saver")h.window.navigator.connection={saveData:true};
    if(why==="network")h.window.navigator.connection={effectiveType:"3g"};
    if(why==="skip")h.player.park();
    h.sample();
    if(why==="idle")h.finish(4);
    if(why==="late"){h.window.now+=80;h.finish();}
    assert.deepEqual(h.state(),[false,false,0],why);
    assert.equal(h.timers.size,0,why);
  }
  for(const [cores,memory] of [[4,4],[6,null],[3,8]]){
    const h=await samplingHost(cores,memory);
    assert.deepEqual(h.state(),[false,true,0],"only inert text may be prepared");
    h.finish();
    assert.deepEqual(h.state(),[false,false,0]);
  }
});

test("parked prefetch waits for the current creator, rearms after the menu and promotes on exit", async()=>{
  let allowed=false, slot, primed, frames=0;
  const h=host({preview:true,prepare:true,canPrepare:()=>allowed,nextId:()=>"two",
    onChange:(_w,_action,prepared)=>primed=prepared});
  h.window.navigator={hardwareConcurrency:8,deviceMemory:8};
  h.window.matchMedia=()=>({matches:true});
  const create=h.document.createElement;
  h.document.createElement=tag=>tag==="div"?{
    setAttribute(k,v){this[k]=v;},removeAttribute(k){delete this[k];},
    append(frame){this.frame=frame;}, remove(){this.removed=true;}
  }:(frames++,create(tag));
  h.screen.before=s=>{slot=s;};
  h.player.park();
  assert(h.player.canPrime());
  h.player.prepare();
  assert.equal(h.requests.length,0);
  allowed=true;
  h.player.prepare();
  h.player.park();
  assert(h.requests[0].signal.aborted);
  h.document.visibilitychange();
  assert.equal(h.requests.length,1,"visibility must not start work during the next creator load");
  h.player.prepare();
  h.player.prepare();
  assert.equal(h.requests.length,2);
  h.requests[1].respond();
  const runTimer=async(menuOpen=false)=>{
    await until(()=>h.timers.size===1,"single standby timer");
    const [timer]=h.timers;
    h.timers.delete(timer);
    if (menuOpen) allowed=false;
    timer();
  };
  await runTimer(true);
  assert.equal(frames,0);
  allowed=true;
  h.player.prepare();
  h.player.prepare();
  await runTimer();
  assert.equal(frames,1);
  const frame=slot.frame;
  const key=frame.srcdoc.match(/"https:\/\/tour.example","([a-f0-9-]+)"/)?.[1];
  assert(key);
  h.window.message({origin:"null",source:frame.contentWindow,data:{action:"primed",key}});
  allowed=false;
  h.player.visit("two","next");
  await until(()=>slot.id==="screen","creator exit dropped a prepared pin");
  assert(primed);
  assert.equal(frames,1);
  assert.equal(h.requests.length,2);
  assert.equal(slot.frame,frame);
  assert(!slot.removed);
});

test("touch preparation measures graphics separately from the initial transfer and respects device limits",async()=>{
  for(const [cores,memory,graphics,permit] of [[8,8,240,true],[8,8,1000,false],[6,8,100,false],[8,4,100,false]]){
    const h=host({preview:true,prepare:true,nextId:()=>"two"});
    h.api.lineup[1].credit="harbin";
    h.window.navigator={hardwareConcurrency:cores,deviceMemory:memory,connection:{effectiveType:"4g"}};
    h.window.matchMedia=h.context.matchMedia=q=>({matches:q.includes("pointer: coarse")});
    h.window.now=0;
    h.player.start("one");
    h.window.now=3100;
    const ready=await mount(h);
    h.window.now+=graphics;
    ready("ready");
    assert.equal(h.player.canPrime(),permit);
    h.ui.leave.onclick();
  }
});

test("touch standby keeps the game controls and never assumes a desktop layout on promotion",async()=>{
  for(const credit of ["harbin","hong-kong"]){
    let slot, phone=true;
    const h=host({preview:true,prepare:true,nextId:()=>"two"});
    h.api.lineup[1].credit=credit;
    if(credit==="hong-kong"){
      h.api.lineup[1].files=Array(4).fill(["source",blobId]);
      h.context.btoa=btoa;
    }
    h.window.navigator={hardwareConcurrency:8,deviceMemory:8,connection:{effectiveType:"4g"}};
    h.window.matchMedia=h.context.matchMedia=q=>({matches:q.includes(phone?"pointer: coarse":"pointer: fine")});
    const create=h.document.createElement;
    h.screen.before=node=>{slot=node};
    h.document.createElement=tag=>tag==="div"?{
      setAttribute(){},append(frame){this.frame=frame},remove(){this.removed=true}
    }:create(tag);
    h.window.now=0;
    h.player.start("one");
    const ready=await mount(h);
    for(const request of h.requests.slice(1))request.respond();
    h.window.now=300;
    ready("ready");
    await until(()=>h.timers.size===1,"missing touch reservation");
    const [mountScene]=h.timers;
    h.timers.delete(mountScene);
    mountScene();
    assert(slot?.inert,credit);
    if(credit==="harbin")assert.match(slot.frame.srcdoc,/function campusTouch/);
    phone=false;
    h.player.visit("two","next");
    await until(()=>h.screen.frame?.title==="two","did not recover from a pointer change");
    assert(slot.removed);
    assert.notEqual(h.screen.frame,slot.frame);
    assert.equal(h.requests.length,1+h.api.lineup[1].files.length);
    h.ui.leave.onclick();
  }
});

test("Night Patrol preserves the phone layout and all point lights while linking one loop",()=>{
  const game=lineup.find(g=>g.credit==="hong-kong");
  const html='<head></head><script type="importmap"></script><script type="module" src="./game.js"></script>';
  const script="const isTouch=('ontouchstart' in window)||navigator.maxTouchPoints>0;renderer.outputColorSpace=THREE.SRGBColorSpace;";
  const build=(mobile,src=script)=>page(game,[html,src,"","{}"],"key",origin,true,true,mobile)
    .split('<script type="module">')[1].split('</script>')[0];
  assert.match(build(false),/const isTouch=false/);
  assert.match(build(true),/const isTouch=true/);
  const point="for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {getPointLightInfo( pointLight );}";
  const loop="#pragma unroll_loop_start\n\t"+point+"\n\t#pragma unroll_loop_end";
  const spot=loop.replace("POINT","SPOT");
  for(const [webgl2,shadows,expected] of [[true,false,"\n\t"+point+"\n\t"],[false,false,loop],[true,true,loop]]){
    const chunk={lights_fragment_begin:loop+spot};
    const ctx={renderer:{capabilities:{isWebGL2:webgl2},shadowMap:{enabled:shadows}},THREE:{ShaderChunk:chunk}};
    vm.runInNewContext(build(true),ctx);
    assert.equal(chunk.lights_fragment_begin,expected+spot);
  }
});

test("a touch prefetch adapts only text while idle and binds a fresh key per visit",async()=>{
  const h=host({preview:true,prepare:true,nextId:()=>"two"});
  h.window.navigator={hardwareConcurrency:8,deviceMemory:4,connection:{effectiveType:"4g"}};
  h.window.matchMedia=()=>({matches:false});
  let idle, frames=0, adaptations=0;
  const create=h.document.createElement;
  h.document.createElement=tag=>{frames++;return create(tag);};
  h.window.requestIdleCallback=fn=>{idle=fn;return 12;};
  h.player.start("one");
  const first=await mount(h);
  first("ready");
  const target=h.api.lineup[1];
  Object.defineProperty(target,"ref",{get(){adaptations++;return "a".repeat(40);}});
  target.credit="oakland";
  h.requests[1].respond();
  await until(()=>idle,"expected speculative text-only transformation");
  assert.equal(adaptations,0);
  idle({timeRemaining:()=>36});
  assert(adaptations>0);
  const prepared=adaptations;
  assert.equal(frames,1,"idle stage must not create a second frame");
  h.player.visit("two","next");
  await until(()=>h.screen.frame?.title==="two","touch visit failed");
  const html=h.screen.frame.srcdoc;
  assert.match(html,/Content-Security-Policy/);
  h.player.visit("one","previous");
  await until(()=>h.screen.frame?.title==="one","cached first visit failed");
  h.player.visit("two","next");
  await until(()=>h.screen.frame?.title==="two","cached touch replay failed");
  assert.notEqual(h.screen.frame.srcdoc,html);
  assert.equal(adaptations,prepared);
  assert.equal(h.requests.length,2);
  h.ui.leave.onclick();
});

test("pinned switches overlap the download with retirement but never allocate a third scene", async () => {
  const h = host({preview:true, prepare:true});
  h.window.navigator = {hardwareConcurrency:8, deviceMemory:8};
  h.window.matchMedia = () => ({matches:true});
  const create = h.document.createElement;
  const slots = [h.screen];
  function slot(node) {
    node.before = child => slots.push(child);
    node.remove = () => slots.splice(slots.indexOf(node),1);
    return node;
  }
  slot(h.screen);
  h.document.createElement = tag => tag === "div" ? slot({
    setAttribute(k,v){this[k]=v;}, removeAttribute(k){delete this[k];},
    append(frame){this.frame=frame;},
  }) : create(tag);
  async function runTimer(ms) {
    await until(()=>[...h.timers].some(fn=>fn.delayMs===ms),"expected "+ms+" ms timer");
    const timer = [...h.timers].find(fn=>fn.delayMs===ms);
    h.timers.delete(timer);
    timer();
  }
  h.player.open("one");
  const send = await mount(h);
  send("ready");
  h.window.now = 600;
  h.requests[1].respond();
  await runTimer(0); // the download already covered the foreground grace period
  const next = slots[1].frame;
  const key = next.srcdoc.match(/"https:\/\/tour.example","([a-f0-9-]+)"/)?.[1];
  assert(key);
  const relay = action => h.window.message({origin:"null", source:next.contentWindow, data:{action,key}});
  relay("primed");
  h.player.advance();
  assert.equal(slots[1].id,"screen");
  assert.equal(slots[0].id,"retiring");
  assert.equal(h.ui.loading.hidden,false);
  send("ready");
  assert.equal(h.ui.loading.hidden,false,"the retired game cannot confirm the new one");
  relay("ready");
  assert.equal(h.ui.loading.hidden,true);
  assert.equal(h.requests.length,3,"start fetching before releasing the old GPU slot");
  h.requests[2].respond();
  await tick();
  assert.equal(slots.length,2);
  assert.deepEqual([...h.timers].map(fn=>fn.delayMs),[150]);
  h.window.now += 150;
  await runTimer(150);
  assert.equal(slots.length,1);
  await runTimer(0);
  assert.equal(slots.length,2);
  assert.equal(slots[1].frame.title,"three");
  assert.equal(h.requests.length,3);
});

test("switching to the phone Cargo entry reports a download despite a cached desktop visit", async () => {
  const boot = {cargo:true, phone:false, hash:"#world=one"};
  let timing;
  const h = host({site:"http://127.0.0.1:8023", preview:true, boot, onReady:(_, t)=>timing=t});
  h.window.navigator = {connection:{saveData:true}};
  h.player.start("one");
  h.requests[0].resolve({ok:false});
  await until(()=>h.requests.length===2);
  (await mount(h))("ready");
  h.player.visit("two","next");
  (await mount(h))("ready");
  boot.phone = true;
  h.player.visit("one","previous");
  assert.equal(h.requests.at(-1).url,"/_worlds/"+h.api.cargo.phone+".bin");
  h.requests.at(-1).resolve({ok:false});
  await until(()=>h.requests.length===5);
  timing = null;
  (await mount(h))("ready");
  assert.equal(timing.path,"cold");
  h.ui.leave.onclick();
});

test("a screen change while Cargo downloads does not cache the phone rewrite for Back",async()=>{
  const h=host({preview:true,prepare:true});
  h.window.navigator={connection:{saveData:true}};
  let narrow=false,passes=0;
  h.context.matchMedia=()=>({matches:narrow});
  const game=h.api.lineup[0];
  game.credit="oakland";
  Object.defineProperty(game,"ref",{get(){passes++;return "a".repeat(40);}});
  h.player.open("one");
  narrow=true;
  const first=await mount(h);
  first("ready");
  const before=passes;
  assert(before>0);
  h.player.visit("two","start");
  const second=await mount(h);
  second("ready");
  narrow=false;
  h.player.visit("one","previous");
  await until(()=>h.screen.frame?.title==="one","cached source missing");
  assert(passes>before,"desktop must rebuild the document");
  assert.equal(h.requests.length,2);
  h.ui.leave.onclick();
});

test("a manual revisit reuses inert markup and rotates the session key", async () => {
  const h=host({preview:true,prepare:true});
  h.window.navigator={connection:{saveData:true}};
  h.player.open("one");
  const game=h.api.lineup[0];
  game.credit="madrid";
  let passes=0;
  Object.defineProperty(game,"ref",{get(){passes++;return "a".repeat(40);}});
  const first=await mount(h);
  first("ready");
  const html=h.screen.frame.srcdoc, initial=passes;
  assert(initial>0);
  h.player.visit("two","start");
  const second=await mount(h);
  second("ready");
  h.player.visit("one","previous");
  await until(()=>h.screen.frame?.title==="one","cached document missing");
  assert.equal(passes,initial);
  assert.equal(h.requests.length,2);
  assert.notEqual(h.screen.frame.srcdoc,html);
  first("ready");
  assert(!h.ui.loading.hidden);
});

test("the opener uses one packed transfer before catalog evaluation and rejects bad variants", async () => {
  const {gzipSync}=require("node:zlib");
  const {cargo}=require(playerFile);
  const hint="d".repeat(40);
  for (const variant of [false,true]) {
    const transfers={[variant?cargo.desktop:blobId]:hint};
    const h=host({site:"http://127.0.0.1:8023",preview:true,boot:{cargo:variant,transfers,hash:"#world=one"}});
    assert.equal(h.context.PlayTransfers,undefined);
    assert.equal(h.requests[0].url,"/_worlds/"+hint+".bin");
    h.player.start("one");
    assert.equal(h.requests.length,1);
    h.requests[0].resolve(new Response(gzipSync(documentHTML)));
    if (variant) {
      // The original document does not match the more specific variant hash.
      await until(()=>h.requests.length===2,"missing plain variant fallback");
      assert.equal(h.requests[1].url,"/_worlds/"+cargo.desktop+".bin");
      assert(!h.screen.frame);
    } else await until(()=>h.screen.frame,"packed opener did not mount");
    h.ui.leave.onclick();
  }
});

test("compressed pin transport preserves verification and falls back on a damaged response", async () => {
  const { gzipSync }=require("node:zlib");
  const hint="d".repeat(40);
  for (const body of [gzipSync(documentHTML), gzipSync("wrong bytes"), Buffer.from("not gzip")]) {
    const h=host({site:"http://127.0.0.1:8023"});
    h.context.DecompressionStream=DecompressionStream;
    h.context.PlayTransfers={[blobId]:hint};
    h.player.start("one");
    assert.equal(h.requests[0].url,"/_worlds/"+hint+".bin");
    h.requests[0].resolve(new Response(body));
    if(!body.equals(gzipSync(documentHTML))) {
      await until(()=>h.requests.length===2,"plain fallback was not attempted");
      assert.equal(h.requests[1].url,"/_worlds/"+blobId+".bin");
      assert(!h.screen.frame);
      h.requests[1].respond();
    }
    await until(()=>h.screen.frame,"failed to mount the original");
    assert.equal(h.deadlines.size,0);
    h.ui.leave.onclick();
  }
  const h=host({site:"http://127.0.0.1:8023"});
  h.context.DecompressionStream=DecompressionStream;
  h.context.PlayTransfers={[blobId]:"../outside"};
  h.player.start("one");
  assert.equal(h.requests[0].url,"/_worlds/"+blobId+".bin");
  h.ui.leave.onclick();
});

test("touch without network hints prepares one local pin only after foreground readiness",async()=>{
  for(const mode of ["fast","slow","private","low","reduced","offline","failed"]){
    const h=host({site:"http://127.0.0.1:8023",preview:true,prepare:true,nextId:()=>"two"});
    h.window.navigator={hardwareConcurrency:mode==="low"?4:6,globalPrivacyControl:mode==="private",onLine:mode!=="offline"};
    h.window.matchMedia=q=>({matches:q.includes("pointer: coarse") || (q.includes("reduced-data") && mode==="reduced")});
    h.player.start("one");
    const send=await mount(h);
    assert.equal(h.requests[0].priority,"high");
    assert.equal(h.requests.length,1,"no competition during startup");
    h.window.now=mode==="slow"?2000:450;
    send("ready");
    const ok=mode==="fast" || mode==="failed";
    assert.equal(h.requests.length,ok?2:1,mode);
    if(ok){
      assert.equal(h.requests[1].priority,"low");
      assert.match(h.requests[1].url,/^\/_worlds\//);
      h.requests[1].respond(mode==="failed"?"invalid":documentHTML);
      await until(()=>h.requests[1].signal.aborted,"background read completed");
      await tick();
      assert.equal(h.requests.length,2,"no speculative request to an external origin");
      assert(!h.player.canPrime());
      h.player.visit("two","next");
      if(mode==="failed"){
        await until(()=>h.requests.length===3,"foreground retry");
        assert.equal(h.requests[2].priority,"high");
        h.requests[2].respond();
      }
      await until(()=>h.screen.frame?.title==="two","verified visit");
      assert.equal(h.requests.length,mode==="failed"?3:2);
    }
    h.ui.leave.onclick();
  }
});

test("campus defers distant static meshes while collisions, lights and nearby rooms are immediately available", async()=>{
  const game=lineup.find(g=>g.credit==="harbin");
  const html=`<head></head><script id="rooms">(async function(){
    const t=this.renderer, qc=1, oa=0, e=async()=>{};
    t.toneMappingExposure=1,t.shadowMap.enabled=!0,t.shadowMap.type=qc;
    const i=new Ja(t),s=Xp();this.envRT=i.fromEquirectangular(s),this.scene.environment=this.envRT.texture,i.dispose(),await e(0);
    class Dm {
      constructor(mgr,s,x){this.mgr=mgr;this.group={position:{x,z:0},faces:[]};this.buckets=new Map([["wood",[]]])}
      add(mat,x){this.buckets.get(mat).push(x)}
      box(x){this.add("wood",x)}
      seg(){this.mgr.collisions++}
      finish(){for(const[e,t]of this.buckets)this.group.faces.push(...t);this.mgr.root.add(this.group)}
    }
    const setup=function(s,o){const r=new Dm(this,s,o);s.build(r),s.ext&&s.ext(r),r.finish();};
    for(const x of [10,180,500])setup.call(this.interiors,{
      build(r){r.seg();for(let i=0;i<80;i++)r.box(i)},
      ext(r){r.add("wood",80)}
    },x);
    this.veg.update(.016,0,oa),this.renderer.render(this.scene,this.camera),await e(1,"done");
    this.loop=()=>{this.update(t),this.renderer.render(this.scene,this.camera)};
  })</script>`;
  for(const staged of [false,true]){
    const source=page(game,[html],"key",origin,true,staged).split('<script id="rooms">')[1].split('</script>')[0];
    const root={children:[],add(room){room.parent=this;this.children.push(room)}};
    const light={intensity:1};
    const gameState={renderer:{shadowMap:{},getContext(){return {getExtension(){return {}},getParameter(){return "SwiftShader"}}},render(){}},
      veg:{root:{children:[]},update(){}},save:{},camera:{position:{x:0,z:0}},
      interiors:{root,defs:[{lights:[{light}]}],collisions:0},px:0,py:0,update(){}};
    await vm.runInNewContext(source).call(gameState);
    const [hall,near,far]=root.children;
    const faces=Array.from({length:81},(_,i)=>i);
    assert.equal(gameState.interiors.collisions,3);
    assert.equal(light.visible,true);
    assert.deepEqual([...hall.faces],faces);
    assert.equal(near.faces.length,0);
    gameState.state="playing";
    for(let i=0;i<3;i++)gameState.loop();
    assert.equal(near.faces.length,0);
    gameState.loop();
    assert.deepEqual([...near.faces],faces);
    assert.equal(far.faces.length,0);
    gameState.px=500;
    gameState.loop();
    assert.deepEqual([...far.faces],faces);
    assert.equal(far.visible,true);
    assert.equal(root.children.length,3);
    assert.equal(far.ttBuild,undefined);
  }
});

test("Roadster builds traffic and body lines once on the first outline view",()=>{
  const game=lineup.find(g=>g.credit==="madrid");
  const html=`
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    const lineObjs = [];
    function outline(mesh, mat, angle) { const l = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, angle || 20), mat || lineMat); mesh.add(l); lineObjs.push(l); return mesh; }
    function toggle(real){for (const l of lineObjs) l.visible = !real;}
    const original = outline(target, "paint", 35);
    toggle(true);
    ({toggle,original});`;
  const lines=[],target={geometry:"car",add:l=>lines.push(l)};
  const THREE={EdgesGeometry:class{constructor(g,a){this.g=g;this.a=a}},LineSegments:class{constructor(e,m){this.e=e;this.m=m}}};
  const result=vm.runInNewContext(page(game,[html,""],"key",origin,true,false),{window:{devicePixelRatio:1},renderer:{setPixelRatio(){}},THREE,target});
  assert.equal(result.original,target);
  assert.equal(lines.length,0);
  result.toggle(false);
  assert.equal(lines[0].visible,true);
  assert.equal(lines[0].e.g,"car");
  assert.equal(lines[0].e.a,35);
  assert.equal(lines[0].m,"paint");
  result.toggle(true);result.toggle(false);result.toggle(true);
  assert.equal(lines.length,1);
  assert.equal(lines[0].visible,false);
});

test("only an exact creator link or the selected creator draw can request an early local copy",()=>{
  for(const hash of ["","#play","#world=creator","#world=unknown","#directory","#map"]){
    const mirror=[];
    host({site:"http://127.0.0.1:8023",boot:{hash,mirror},preview:true});
    assert.deepEqual(mirror,["#play","#world=creator"].includes(hash)?["creator"]:[],hash);
  }
});
