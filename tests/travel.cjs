"use strict";

// Offline. Run with node --test tests/travel.cjs.
const assert = require("node:assert/strict");
const { test } = require("node:test");
const { readFileSync } = require("node:fs");
const vm = require("node:vm");
const Travel = require("../play/travel.js");
const WorldSearch = require("../src/search.js");
const ids = ["a", "b", "c"];

test("deep links preserve map views, rankings and catalog queries separately from the player", () => {
  for (const hash of ["#map", "#map=new-york-city", "#map&q=SF", "#open=1", "#rank=visits", "#q=SF&open=1", "#index"])
    assert(Travel.catalogRoute(hash));
  for (const hash of ["", "#play", "#world=b", "#maple", "#q", "#world=b&rank=1"])
    assert(!Travel.catalogRoute(hash));
  assert.equal(Travel.sharedId(ids,"#world=b"),"b");
  for (const hash of ["", "#play", "#world=z", "#world=b&extra=1"])
    assert.equal(Travel.sharedId(ids,hash),undefined);
});

test("each world gets the same share of the random range, including the endpoints", () => {
  const counts = new Map(ids.map((id) => [id, 0]));
  for (let n = 0; n < 300; n++) {
    const id = Travel.startId(ids, "", () => n / 300);
    counts.set(id, counts.get(id) + 1);
  }
  assert.deepEqual([...counts.values()], [100, 100, 100]);
  assert.equal(Travel.startId([], "#world=b"), null);
  for (const hash of ["#world=", "#world=d", "#a", "#world=%", "#world=a&world=b", "world=b"]) {
    assert.equal(Travel.startId(ids, hash, () => 0.99999), "c");
  }
});

test("share links keep the page and only the chosen world, without rolling a new one", () => {
  const href = "https://user:pass@tour.example:444/play/?tracking=1#world=old";
  assert.equal(Travel.link(href, "b"), "https://tour.example:444/play/#world=b");
  const id = "a+# &/海";
  const hash = new URL(Travel.link(href, id)).hash;
  assert.equal(Travel.startId([...ids, id], hash, assert.fail), id);
  const source = readFileSync(require.resolve("../play/travel.js"), "utf8");
  const location = { href: "https://tour.example/play/" };
  const browser = vm.runInNewContext(source + "\nTravel", { URL, URLSearchParams, location });
  assert.equal(browser.link(".", "a"), location.href + "#world=a");
});

test("passport saves known visits once, most recent first, and clears only its own data", () => {
  const data = new Map([["other", "kept"]]);
  const storage = {
    getItem: (key) => data.get(key),
    setItem: (key, val) => data.set(key, val),
    removeItem: (key) => data.delete(key),
  };
  const book = Travel.passport(ids, storage);
  assert.equal(book.stamp("unknown"), false);
  assert.equal(data.size, 1);
  assert.equal(book.stamp("a"), true);
  assert.equal(book.stamp("a"), false);
  assert.equal(book.stamp("b"), true);
  assert.deepEqual(book.visited(), ["b", "a"]);
  assert.equal(book.stamp("a"), false);
  book.visited().pop();
  assert.deepEqual(book.visited(), ["a", "b"]);
  assert.deepEqual(Travel.passport(ids, storage).visited(), ["a", "b"]);
  assert.deepEqual(Travel.passport(["b"], storage).visited(), ["b"]);
  book.clear();
  assert.deepEqual(book.visited(), []);
  assert.deepEqual([...data], [["other", "kept"]]);
});

test("disabled storage, failed writes and tampered entries do not prevent session play", () => {
  const blocked = () => { throw new Error("storage disabled"); };
  for (const storage of [
    undefined,
    { getItem: blocked, setItem: blocked, removeItem: blocked },
    { getItem: () => "not JSON", setItem: blocked },
    { getItem: () => "{}" },
  ]) {
    const book = Travel.passport(ids, storage);
    assert.deepEqual(book.visited(), []);
    assert.equal(book.stamp("b"), true);
    assert.deepEqual(book.visited(), ["b"]);
    book.clear();
    assert.deepEqual(book.visited(), []);
  }
  const book = Travel.passport(ids, { getItem: () => '["c","fake",null,"c",7,"a"]' });
  assert.deepEqual(book.visited(), ["c", "a"]);
});

test("search ranks titles first, supports natural requests and filters before typo recovery", () => {
  const a = { name: "Harbor", place: "San Francisco", modes: ["Drive"], maker: "Ari Sun" };
  const b = { name: "Harbour", place: "Kyoto", modes: ["Walk"], maker: "Bo", summary: "Tokyo" };
  const c = { name: "Tokyo", place: "Tokyo", modes: ["Cycle"], maker: "Jo" };
  const worlds = [a, b, c];
  const search = Travel.search(worlds, WorldSearch);
  assert.deepEqual(search("  ", [c, b]), [c, b]);
  assert.deepEqual(search("tokyo"), [c, b]);
  assert.deepEqual(search("San Fra"), [a]);
  assert.deepEqual(search("creator: Ari Sun"), [a]);
  assert.deepEqual(search("games made by Ari Sun"), [a]);
  assert.deepEqual(search("Please take me to Kyoto"), [b]);
  assert.deepEqual(search("I want to ride a bicycle in Tokyo"), [c]);
  assert.deepEqual(search("kytoo"), [b]);
  assert.deepEqual(search("harbor", [b]), [b]);
  assert.deepEqual(search("Tokyo", [a]), []);
  assert.deepEqual(search("Tokyo", []), []);
  assert.deepEqual(search("qzx9999"), []);
  assert.deepEqual(worlds, [a, b, c]);
});
