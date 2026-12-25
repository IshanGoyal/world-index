"use strict";
const fs = require("node:fs"),
  assert = require("node:assert/strict"),
  vm = require("node:vm");
const path = require("node:path");
process.chdir(path.resolve(__dirname, ".."));
const read = (file) => fs.readFileSync(file, "utf8");
const html = read("index.html");
const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
assert.deepEqual(scripts, ["data/catalog.js", "src/search.js", "src/engine.js", "src/app.js"]);

// Validate the data as JSON before evaluating any of the browser scripts.
const [source, search, engine, app] = scripts.map(read);
const data = JSON.parse(source.split("const catalog = ")[1].trim().replace(/;$/, ""));
const pics = Object.fromEntries(
  fs
    .readdirSync("assets")
    .filter((f) => f.endsWith(".webp"))
    .map((f) => [f.slice(0, -5), fs.readFileSync("assets/" + f)]),
);
const { worlds: orig } = data;
const { audit, evidence } = require("../scripts/credits.cjs");
const summary = audit(orig);
assert.deepEqual(summary.byEvidence, { repo: 163, post: 65, showcase: 29 });
assert.equal(summary.total, 257);
assert.equal(summary.openSource, 102);
const licensed = orig.find((w) => w.license);
for (const override of [
  { maker: "" },
  { unconfirmed: true },
  { interstitial: true },
  { evidence: null },
  { repo: "https://github.com/zz85/slop-cities" },
  { repo: undefined },
  { license: { spdx: "MIT", url: licensed.repo } },
  { license: { ...licensed.license, spdx: "Personal use" } },
  { license: { ...licensed.license, url: "https://github.com/other/project/blob/main/LICENSE" } },
  { post: "https://x.com/account" },
  {
    evidence: { kind: "showcase", url: "https://roamhere.org/" },
    sources: ["https://roamhere.org/"],
  },
])
  assert.throws(() => evidence({ ...licensed, ...override }));
require("./search.cjs");
const E = require("../src/engine.js");
const worlds = E.prepare(orig),
  N = worlds.length;
const basic = { q: "", sort: "visits", dir: -1 };
const run = (params, saved = new Set()) => E.find(worlds, { ...basic, ...params }, saved);
const unique = (field) => assert.equal(new Set(worlds.map((w) => w[field])).size, N, field);
unique("url");
unique("id");
assert.equal(data.featured.length, 3);
assert.equal(new Set(data.featured).size, 3);
for (const id of data.featured) assert(pics[id]);
for (const w of worlds) {
  assert(w.name && w.place && w.modes.length && (w.sources?.length || w.post), w.name);
  assert.match(w.id, /^[a-f0-9]{12}$/);
  if (w.phone) assert(["limited", "desktop", "touch"].includes(w.phone), w.name);
  for (const u of [
    w.url,
    w.evidence.url,
    w.repo,
    w.license?.url,
    w.report?.source,
    w.imageSource,
    ...w.sources,
    w.post,
    ...Object.values(w.signals || {}).map((v) => v.source),
  ].filter(Boolean)) {
    const target = new URL(u);
    assert.equal(target.protocol, "https:", u);
    assert.equal(target.username + target.password, "", u);
    for (const key of target.searchParams.keys())
      assert(!/secret|token|auth|signature|password|api.?key/i.test(key), w.name);
    assert(!/[\s<>"]/.test(u), u);
  }
  if (w.center) assert(Math.abs(w.center[0]) <= 90 && Math.abs(w.center[1]) <= 180, w.name);
  assert.equal(!!w.imageSource, !!pics[w.id], w.name);
}
// Check every public evidence link, including those shared with tracking parameters.
let references = 0;
for (const w of worlds) {
  for (const q of new Set([w.evidence.url, w.repo, w.post].filter(Boolean))) {
    assert(run({ q, sort: "relevance" }).rows.includes(w), q);
    references++;
  }
}
console.log(`${references} public evidence lookups passed.`);
let probes = 0;
for (const key of ["name", "place", "maker", "url"]) {
  for (const item of worlds)
    if (item[key]) {
      assert(run({ q: item[key] }).rows.includes(item), item[key]);
      if (key === "url") assert.equal(run({ q: item.url, sort: "relevance" }).rows[0], item);
      probes++;
    }
}
for (const [query, hit] of [
  ["sf", "Ride Around SF"],
  ["黄金", ""],
  ["NYC", "Bike Around NYC"],
  ["Kōenji", "Kōenji Station"],
  ["Koenji", "Kōenji Station"],
  ["lombard st", "Ride Around SF"],
  ["Shibuya", "Shibuya Three.js"],
  ["西瓜xyz009988", ""],
  ["Singapore", "Fly Around SG"],
  ["Bay Area", "Ride Around SF"],
  ["Westminster", "Boris Bikes"],
  ["Anmol Tukrel", "Bike Around NYC"],
  ["Golden Gate Bridge", "Road Zipper: Golden Gate Bridge"],
  ["koenij", "Kōenji Station"],
  ["sna francisco", "Ride Around SF"],
  ["München", "Trudering open world"],
  ["Juneau no such world", ""],
  ["서울", "Sweet Roam"],
  ["東京", "Kōenji Station"],
  ["Сan’t find this", ""],
]) {
  const { rows } = run({ q: query });
  assert(hit ? rows.some((w) => w.name === hit) : rows.length === 0, query);
}
assert(run({ q: "LA" }).rows.every((w) => w.place === "Los Angeles"));
assert(run({ q: "UK" }).rows.every((w) => w.country === "United Kingdom"));
assert(run({ country: "Singapore" }).rows.length >= 5);
assert(
  run({ country: "United States", activity: "Cycle", device: "limited" }).rows.some(
    (w) => w.name === "Bike Around NYC",
  ),
);
assert(run({ device: "touch", q: "bikearoundnyc" }).rows.length === 0);
assert(run({ device: "touch", q: "Bike Around NYC" }).rows.every((w) => w.phone === "touch"));
assert.deepEqual(
  run({ openSource: true }).rows,
  run({}).rows.filter((w) => w.license),
);
assert.deepEqual(run({ q: "open source" }).rows, run({ openSource: true }).rows);
assert(run({ q: "LA walk" }).rows.every((w) => w.place === "Los Angeles"));
for (const [q, first] of [
  ["london biek", "Boris Bikes"],
  ["koenj", "Kōenji Station"],
  ["sf scooter", "Ride Around SF"],
  ["cargo ship simulator", "Bay Pilot"],
  ["steer a cargo ship under the Golden Gate Bridge", "Bay Pilot"],
  ["explore London by bicycle", "Boris Bikes"],
  ["https://github.com/norio/tokyo-platform", "Kōenji Station"],
  ["https://x.com/altantutar/status/2135851152570749261?s=20", "Boris Bikes"],
  ["Golden gate brdge", "Road Zipper: Golden Gate Bridge"],
  ["nyc bik", "Bike Around NYC"],
  ["Asadbek", "Ride Around SF"],
])
  assert.equal(run({ q, sort: "relevance" }).rows[0]?.name, first, q);
assert.deepEqual(
  run({})
    .rows.slice(0, 3)
    .map((w) => w.name),
  ["Swingverse", "Sete Colinas", "Teleoperator"],
);
assert.equal(run({ sort: "load", dir: 1 }).rows[0].name, "Ruhrside");
assert.equal(run({ sort: "daily" }).rows[1].name, "Bike Around NYC");
for (const [sort, count] of Object.entries({
  visits: 24,
  plays: 7,
  players: 7,
  load: 20,
  weight: 18,
  rating: 11,
  phone: 77,
}))
  assert.equal(run({ sort }).ranked, count, sort);
assert.equal(run({ saved: true }, new Set(data.featured)).rows.length, 3);
assert.equal(run({ saved: true }).rows.length, 0);
// A source may have recorded no visits. That's more information than a blank.
const sample = E.prepare(
  [0, 4, 4, undefined].map((visits, i) => ({
    name: "Sample " + i,
    id: String(i),
    place: "Sample",
    modes: [],
    signals: { "Neon Gamewall": { visits } },
  })),
);
assert.deepEqual(E.find(sample, basic, new Set()).ranks, [1, 1, 3, null]);
assert.deepEqual(E.find(sample, { ...basic, dir: 1 }, new Set()).ranks, [1, 2, 2, null]);
assert.equal(E.find(sample, { ...basic, measured: true }, new Set()).rows.length, 3);

const bridge = run({ q: "Golden Gate Bridge" }).rows;
assert.equal(bridge.find((w) => w.url === "https://sfroadzipper.com/").phone, "touch");
assert.equal(bridge.find((w) => w.url === "https://cargoshipcaptain.com/").phone, "limited");
let sorts = 0;
for (const key of Object.keys(E.sortTypes).filter((k) => k !== "relevance"))
  for (const dir of [1, -1])
    for (const filter of [
      {},
      { q: "Tokyo" },
      { q: "New York" },
      { device: "touch" },
      { multiple: true },
      { openSource: true },
      { activity: "Drive" },
      { country: "United States" },
      { measured: true },
      { q: "no-such-world-fakeabcd1234" },
    ]) {
      const { rows, ranked, ranks } = run({ sort: key, dir, ...filter });
      assert.equal(rows.length, ranks.length);
      if (filter.measured) assert.equal(ranked, rows.length);
      for (let i = 0; i < rows.length; i++) {
        const val = E.value(rows[i], key);
        assert.equal(val == null, i >= ranked, "missing metric order");
        if (i >= ranked) {
          assert.equal(ranks[i], null);
          continue;
        }
        if (i > 0 && typeof val === "number") {
          const prev = E.value(rows[i - 1], key);
          assert((val - prev) * dir >= 0, key);
          if (val === prev) assert.equal(ranks[i], ranks[i - 1]);
        }
      }
      sorts++;
    }
console.log(
  `${N} worlds, ${probes} exact lookups, ${sorts} sort/filter combinations, special searches, tie and null handling passed`,
);
// Exercise the pure HTML renderers in a unit harness with detached element stubs.
const el = (id) => ({
  id,
  append(child) {
    child.parentElement = this;
  },
  dataset: {},
  style: {},
  value: "",
  hidden: false,
  innerHTML: "",
  textContent: "",
  children: [],
  classList: { add() {}, toggle() {}, remove() {} },
  attrs: {},
  addEventListener(name, fn) {
    this[name] = fn;
  },
  setAttribute(k, v) {
    this.attrs[k] = v;
  },
  focus() {},
  select() {},
  scrollIntoView() {},
  showModal() {
    this.open = true;
  },
  close() {
    this.open = false;
  },
});
const elements = Object.fromEntries(
  [...html.matchAll(/\sid="([\w-]+)"/g)].map(([, key]) => [key, el(key)]),
);
elements.filterArea.hidden = true;
for (const k of ["measured", "multiple"]) elements[k].type = "checkbox";
let mem = new Map(),
  launches = 0;
const ctx = vm.createContext({
  document: {
    body: el("body"),
    getElementById: (id) => {
      assert(elements[id], id);
      return elements[id];
    },
    querySelectorAll() {
      return [];
    },
    querySelector(key) {
      if (key === "#results .worldLink")
        return {
          click() {
            launches++;
          },
        };
      return null;
    },
    addEventListener(name, fn) {
      this[name] = fn;
    },
  },
  localStorage: { getItem: (k) => mem.get(k), setItem: (k, v) => mem.set(k, v) },
  window: { scrollTo() {}, addEventListener() {} },
  console,
  URL,
  URLSearchParams,
  location: new URL("https://example.org/world-index/"),
  history: {
    replaceState(_, title, url) {
      ctx.location = new URL(url, ctx.location);
    },
  },
  setTimeout() {},
  clearTimeout() {},
});
const evaluate = (code) => vm.runInContext(code, ctx);
evaluate(source);
evaluate(search);
evaluate(engine);
evaluate(app);
const results = () => elements.results.innerHTML;
const itemCount = () => results().match(/data-row="/g)?.length || 0;
assert.equal(itemCount(), 30);
assert.equal(elements.count.textContent, String(N));
assert.equal(elements.featured.innerHTML.match(/<article/g).length, 3);
assert(results().includes("7,850"));
assert(results().includes("Swingverse"));
function checkLinks(markup, count) {
  const links = markup.match(/<a [^>]+class="worldLink"[^>]*>/g) || [];
  assert.equal(links.length, count);
  for (const link of links) assert.match(link, /target="_blank" rel="noopener noreferrer"/);
  assert.equal((markup.match(/data-open="/g) || []).length, count);
}
checkLinks(elements.featured.innerHTML, 3);
checkLinks(results(), 30);
assert(!results().includes("undefined"));
elements.more.onclick();
assert.equal(itemCount(), 60);
elements.grid.onclick();
checkLinks(results(), 60);
assert(results().includes('class="gallery"'));
assert.equal(itemCount(), 60);
elements.list.onclick();
assert(results().includes("<table>"));
elements.q.input({ target: { value: "Kōenji" } });
assert(results().includes("Kōenji Station"));
assert(elements.featured.hidden);
elements.q.input({ target: { value: "unfindablebeepboopxyz" } });
assert(results().includes("No matches"));
elements.clear.onclick();
assert.equal(itemCount(), 30);
elements.filters.onclick();
assert(!elements.filterArea.hidden);
elements.country.onchange({ target: { value: "Singapore" } });
assert(results().includes("Fly Around SG"));
elements.resetFilters.onclick();
assert.equal(itemCount(), 30);
elements.home.onclick();
for (const key of Object.keys(E.sortTypes).filter((k) => k !== "relevance")) {
  elements.sort.onchange({ target: { value: key } });
  assert(!results().includes("undefined"));
  assert.equal((results().match(/aria-sort=/g) || []).length, 1, key);
  assert.equal((results().match(/class="metric col-\d activeMobile/g) || []).length, 31, key);
  evaluate(`selectSort('${key}',true)`);
  assert.equal(itemCount(), 30);
}
elements.home.onclick();
elements.saved.onclick();
assert(results().includes("No saved worlds yet"));
evaluate("persistSave(featured[0])");
assert.equal(itemCount(), 1);
assert(results().includes("Ride Around SF"));
assert.equal([...mem.values()][0], JSON.stringify([data.featured[0]]));
evaluate("persistSave(featured[0])");
assert.equal(itemCount(), 0);
assert.equal([...mem.values()][0], "[]");
elements.home.onclick();
elements.about.onclick();
assert(elements.panel.innerHTML.includes("About the rankings"));
elements.dismiss.onclick();
assert(!elements.dialog.open);
for (let i = 0; i < worlds.length; i++) {
  const w = worlds[i];
  evaluate("detail(worlds[" + i + "])");
  const page = elements.panel.innerHTML;
  assert(!page.includes("undefined") && !page.includes("[object Object]"), w.name);
  assert(page.includes('id="panelTitle"'));
  assert.equal(page.includes("Creator unconfirmed"), !w.maker);
  assert(page.includes(w.url.replaceAll("&", "&amp;")), w.name);
  assert(page.includes(w.evidence.url), w.name);
  if (w.license) assert(page.includes(w.license.url) && page.includes(w.license.spdx + " license"));
  assert.equal(page.includes("<h3>Open source</h3>"), !!w.license);
  assert.equal(page.includes("could not be verified"), !!w.unconfirmed);
  if (w.signals?.["Neon Gamewall"]) assert(page.includes("Arcade visits"));
  if (w.signals?.VibeGameBox) assert(page.includes("VibeGameBox"));
  if (w.name === "Lagos Life") assert(page.includes("across 3 cities"));
  if (w.name === "Swingverse")
    assert(page.includes("Unique devices") && !page.includes("500,000 players"));
}
console.log(
  `Passed unit tests for the HTML of all ${N} detail panels, saving, filters, search, zero results, sort controls and both layouts.`,
);
for (const [id, b] of Object.entries(pics)) {
  assert(worlds.some((w) => w.id === id));

  assert.equal(b.toString("ascii", 0, 4), "RIFF");
  assert.equal(b.toString("ascii", 8, 12), "WEBP");
  assert.equal(b.readUInt32LE(4) + 8, b.length);
}
console.log(Object.keys(pics).length, "preview image headers and lengths validated");

// Exercise the same links that appear in the README.
ctx.location.hash = "#q=Golden+Gate+Bridge";
evaluate("readSearchLink()");
assert.equal(elements.q.value, "Golden Gate Bridge");
assert(results().includes("Road Zipper"));
assert(results().includes("Bay Pilot"));
elements.device.onchange({ target: { value: "touch" } });
assert(results().includes("Road Zipper") && !results().includes("Bay Pilot"));
elements.home.onclick();
assert.equal(ctx.location.hash, "");
// Keyboard navigation to the results must not prevent sharing the next search.
ctx.location.hash = "#index";
elements.q.input({ target: { value: "東京" } });
assert.equal(new URLSearchParams(ctx.location.hash.slice(1)).get("q"), "東京");
// The first Enter accepts a Japanese conversion. Only the second opens the world.
elements.dismiss.onclick();
for (const event of [{ isComposing: true }, { keyCode: 229 }]) {
  elements.q.keydown({ key: "Enter", ...event });
  ctx.document.keydown({ key: "Escape", ...event });
  assert(!elements.dialog.open);
  assert.equal(evaluate("state.q"), "東京");
}
elements.q.keydown({ key: "Enter", preventDefault() {} });
assert.equal(launches, 1);
assert(!elements.dialog.open);
elements.dismiss.onclick();
elements.q.input({ target: { value: "Kōenji & 多摩" } });
assert.equal(new URLSearchParams(ctx.location.hash.slice(1)).get("q"), "Kōenji & 多摩");
elements.saved.onclick();
elements.q.input({ target: { value: "private search" } });
assert.equal(ctx.location.hash, "");
elements.home.onclick();
ctx.localStorage.setItem = () => {
  throw Error("Storage unavailable");
};
evaluate("persistSave(featured[1])");
assert.match(elements.notice.textContent, /unavailable/);
assert(evaluate("saved.has(featured[1])"));
console.log("Shared links, limited touch and in-memory bookmarks passed.");
evaluate("detail(worlds[0]);persistSave(worlds[0].id)");
assert.equal(elements.notice.parentElement, elements.dialog);
assert.deepEqual(run({ q: "multiplayer" }).rows, run({ multiple: true }).rows);
const touchTokyo = run({ q: "Tokyo", sort: "phone", device: "touch" }).rows;
assert(touchTokyo.length && touchTokyo.every((w) => w.phone === "touch"));
elements.home.onclick();
elements.openSource.onclick();
assert.equal(ctx.location.hash, "#open=1");
assert.equal(elements.count.textContent, String(summary.openSource));
elements.q.input({ target: { value: "london biek" } });
assert.equal(ctx.location.hash, "#q=london+biek&open=1");
assert.equal(elements.sort.value, "relevance");
assert.match(elements.correction.textContent, /london bike/);
elements.correction.onclick();
assert.equal(elements.q.value, "london bike");
assert(elements.correction.hidden);
evaluate("readSearchLink()");
assert.equal(elements.openSource.attrs["aria-pressed"], "true");
assert(results().includes("Boris Bikes"));
elements.sort.onchange({ target: { value: "rating" } });
elements.q.input({ target: { value: "london" } });
assert.equal(elements.sort.value, "rating");
elements.resetFilters.onclick();
assert.equal(elements.openSource.attrs["aria-pressed"], "false");
assert.equal(ctx.location.hash, "#q=london");
console.log("Modal storage warning, multiplayer search and device ordering passed.");
