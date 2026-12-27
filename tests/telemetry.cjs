"use strict";
const assert = require("node:assert/strict");
const test = require("node:test");
const vm = require("node:vm");
const fs = require("node:fs");
const source = fs.readFileSync(require.resolve("../src/telemetry.js"), "utf8");
const root = "https://tabtourist.com/";
function visit({ url = root + "?key=private#q=private", preferences = {}, sample = 1,
                 blocked = false } = {}) {
  const window = {}, scripts = [];
  const context = vm.createContext({
    window, navigator: preferences, location: new URL(url), Math: { random: () => sample },
    catalog: { worlds: [{ id: "demo", name: "Test World" }, {id:"elsewhere", name:"Second"}] },
    document: {
      createElement: () => ({ dataset: {} }),
      head: { appendChild(script) {
        if (blocked) throw new Error("blocked");
        scripts.push(script);
      } },
    },
  });
  const run = () => vm.runInContext(source, context);
  run();
  return { window, scripts, run, stats: window.TourStats };
}

test("creator frame events stay separate from ready, never count as gameplay", () => {
  const {stats, window}=visit();
  stats.frame("demo",1999.7);
  stats.frame("elsewhere",2000);
  stats.frame("unknown",1);
  stats.frame("demo",-1);
  const events=Array.from(window.vaq.slice(2),([,v])=>v);
  assert.deepEqual(events.map(e=>e.name),["creator_frame_load","creator_frame_load"]);
  assert.deepEqual(events.map(e=>e.data.elapsed),["under_2s","2s+"]);
  assert(!JSON.stringify(events).includes("arrival"));
});

test("one sanitized page view per document and sampled performance", () => {
  const { window, scripts, run } = visit({ sample: 0.05 });
  run();
  assert.deepEqual(scripts.map((s) => s.src),
    ["/_vercel/insights/script.js", "/_vercel/speed-insights/script.js"]);
  assert.equal(scripts[0].dataset.disableAutoTrack, "1");
  assert.equal(scripts[1].dataset.softNavs, "false");
  for (const q of [window.vaq, window.siq]) {
    assert.equal(q[0][0], "beforeSend");
    assert.equal(q[0][1]({ url: root + "?key=private#q=private" }).url, root);
  }
  assert.equal(window.vaq.length, 2);
  assert.equal(window.vaq[1][0], "pageview");
  assert.equal(window.vaq[1][1].path, "/");
  assert.equal(visit().scripts.length, 1);
});

test("prepared switches use bounded existing results, and only distinct arrivals count", () => {
  const {stats, window} = visit();
  const timing = {action:"next",path:"primed",download:0,graphics:211.25, url:"private"};
  stats.result("demo","skipped",50,timing);
  stats.result("demo","ready",211.25,timing);
  stats.result("demo","ready",211.25,timing);
  stats.result("elsewhere","ready",211.25,timing);
  stats.result("demo","ready",211.25,timing);
  stats.result("demo","ready",100,{...timing,path:"private"});
  const events = window.vaq.slice(2).map(([,v])=>v.data);
  assert.equal(events.length,6);
  assert.deepEqual(Array.from(events,v=>v.arrival),[undefined,"first",undefined,"second",undefined,undefined]);
  assert.equal(events[1].graphics,"100-500ms");
  assert.equal(events[1].transfer,"under_100ms");
  assert.equal(events[1].action,"next");
  assert.equal(events[5].path,undefined);
  assert(!/private|211\.25/.test(JSON.stringify(events)));
});

test("no script on previews, file copies, test browsers or opted-out visits", () => {
  for (const url of ["http://localhost:8080/", "https://tabtourist.com.example.org/",
                     "https://preview.vercel.app/", "file:///site/index.html"])
    assert.equal(visit({ url }).scripts.length, 0);
  for (const preferences of [{ webdriver: true }, { globalPrivacyControl: true }, { doNotTrack: "1" }])
    assert.equal(visit({ preferences }).scripts.length, 0);
});

test("only known IDs, fixed labels and aggregate buckets can enter events", () => {
  const { stats, window } = visit();
  stats.search(0, false);
  stats.search(23, "private correction");
  stats.open("demo");
  stats.load("demo", "start");
  stats.result("demo", "ready", 4300);
  stats.crash("demo");
  stats.open("private");
  stats.search("private");
  stats.load("demo", "private");
  stats.result("demo", "private", 450);
  stats.crash("private");
  const events = JSON.parse(JSON.stringify(window.vaq.slice(2)));
  assert.equal(JSON.stringify(events).includes("private"), false);
  assert.deepEqual(events.map(([, v]) => v.data), [
    { results: "0", corrected: false }, { results: "11+", corrected: true },
    { world: "demo", title: "Test World" }, { world: "demo", title: "Test World", action: "start" },
    { world: "demo", title: "Test World", outcome: "ready", elapsed: "2-5s" }, { world: "demo", title: "Test World" },
  ]);
});

test("a blocked or broken SDK cannot interrupt the app or grow a queue forever", () => {
  assert.equal(visit({ blocked: true }).stats, undefined);
  const { stats, scripts, window } = visit();
  for (let i = 0; i < 500; i++) stats.open("demo");
  assert.equal(window.vaq.length, 102);
  scripts[0].onerror();
  assert.equal(window.vaq.length, 0);
  const broken = visit();
  broken.window.va = () => { throw new Error("unavailable"); };
  broken.stats.load("demo", "next");
});

test("edge rules leave site reads, well-known paths and Vercel collectors available", () => {
  const { routes } = require("../vercel.json");
  const denied = (path, method = "GET") => routes.some((rule) =>
    rule.mitigate?.action === "deny" && (!rule.methods || rule.methods.includes(method)) &&
    new RegExp("^" + rule.src + "$").test(path));
  for (const path of ["/", "/src/app.js", "/assets/example.webp", "/catalog.html", "/play/play.css", "/play/art/brand.webp", "/data/catalog.js"]) {
    assert(!denied(path));
    assert(!denied(path, "HEAD"));
    assert(denied(path, "POST"));
  }
  for (const path of ["/_vercel/insights/view", "/_vercel/insights/event", "/_vercel/speed-insights/vitals"])
    assert(!denied(path, "POST"));
  assert(!denied("/.well-known/acme-challenge/demo"));
  for (const path of ["/.git/config", "/.env.local", "/wp-login.php", "/xmlrpc.php"])
    assert(denied(path));
});
