"use strict";

// Offline. Run with node --test tests/travel.cjs.
const assert = require("node:assert/strict");
const { test } = require("node:test");
const { readFileSync } = require("node:fs");
const vm = require("node:vm");
const Travel = require("../play/travel.js");
const WorldSearch = require("../src/search.js");
const ids = ["a", "b", "c"];

test("reserving a draw is stable until an approval expires",()=>{
  let roster=ids.slice(), draws=0;
  const trip=Travel.deck(()=>roster,()=>{draws++;return 0.6;});
  trip.arrive("c","start");
  assert.equal(trip.peek(),"b");
  assert.equal(trip.peek(),"b");
  assert.equal(draws,1);
  roster=["a","c"];
  assert.equal(trip.peek(),"a");
  assert.equal(draws,2);
});

test("a device change can invalidate a plan without dropping a direct destination from Back",()=>{
  let roster=ids;
  const trip=Travel.deck(()=>roster,()=>0,()=>ids);
  trip.arrive("c","start");
  assert.equal(trip.peek(),"a");
  roster=["b"];
  assert.equal(trip.peek(),"b");
  trip.arrive("b","next");
  assert.equal(trip.peek(),undefined);
  assert.equal(trip.back(),"c");
  trip.arrive("c","previous");
  assert.equal(trip.peek(),"b");
});

test("deep links preserve map views, rankings and catalog queries separately from the player", () => {
  for (const hash of ["#map", "#map=new-york-city", "#map&q=SF", "#open=1", "#model=Claude", "#rank=visits", "#q=SF&open=1", "#index"])
    assert(Travel.catalogRoute(hash));
  for (const hash of ["", "#play", "#world=b", "#maple", "#q", "#world=b&rank=1"])
    assert(!Travel.catalogRoute(hash));
  assert.equal(Travel.sharedId(ids,"#world=b"),"b");
  for (const hash of ["", "#play", "#world=z", "#world=b&extra=1"])
    assert.equal(Travel.sharedId(ids,hash),undefined);
});

function matches(path, method, accept = "text/html") {
  return require("../vercel.json").routes.filter(r =>
    (!r.methods || r.methods.includes(method)) && new RegExp("^" + r.src + "$").test(path) &&
    (!r.has || r.has.every(h => h.type === "header" && h.key === "accept" && new RegExp(h.value).test(accept))));
}

test("only explicit Markdown requests to the globe use the short guide", () => {
  for (const method of ["GET", "HEAD"]) {
    const cases = [
      ["text/markdown", true], ["text/markdown, text/html;q=0.5", true],
      ["text/html", false], ["*/*", false], ["text/markdown;q=0", false],
      ["text/html, text/markdown;q=0.8", false],
    ];
    for (const [accept, markdown] of cases) {
      const routes = matches("/", method, accept);
      const headers = Object.assign({}, ...routes.map(r => r.headers));
      assert.match(headers.Link, /<\/llms\.txt>; rel="describedby"/);
      assert.equal(headers.Vary, "Accept");
      assert.deepEqual(routes.filter(r => r.dest).map(r => r.dest), markdown ? ["/llms.txt"] : []);
      assert.equal(headers["Content-Type"], markdown ? "text/markdown; charset=utf-8" : undefined);
    }
  }
  for (const path of ["/strada", "/catalog.html", "/play/", "/api/world-health"])
    assert(!matches(path, "GET", "text/markdown").some(r => r.dest === "/llms.txt"));
});

test("every reviewed world has a distinct, stable address and an exact GET and HEAD route", () => {
  const lineup = require("../src/player.js").lineup;
  const liveIds = lineup.filter(g=>!g.disabled).map(g=>g.id);
  assert.equal(Object.keys(Travel.slugs).length, new Set(Object.values(Travel.slugs)).size);
  for(const id of liveIds){
    const slug = Travel.slugs[id];
    assert.match(slug,/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    const canonical = "https://tour.example:444/" + slug;
    assert.equal(Travel.link("https://user:pass@tour.example:444/play/?ref=ignored#world=abc",id),canonical);
    assert.equal(Travel.sharedId(liveIds, "#world="+id),id);
    for(const path of ["/"+slug, "/"+slug+"/"]){
      assert.equal(Travel.sharedId(liveIds,"",path),id);
      assert.equal(Travel.sharedId(liveIds.filter(k=>k!==id),"",path),undefined);
      for(const method of ["GET","HEAD"]){
        const rewrites = matches(path,method).filter(r=>r.dest);
        assert.equal(rewrites.length,1);
        const route = rewrites[0];
        const dest = path.replace(new RegExp("^"+route.src+"$"),route.dest);
        assert.equal(dest, "/"+slug+"/index.html");
        assert.equal(Travel.sharedId(liveIds,"",dest),id);
      }
      for(const method of ["POST","PATCH","PUT","DELETE"]){
        assert(!matches(path,method).some(r=>r.dest));
        assert(matches(path,method).some(r=>r.mitigate?.action==="deny"));
      }
    }
  }
  // A syntactically valid but missing slug may only reach a missing
  // static file. It must not fall through to the globe or any live route.
  assert.equal(Travel.sharedId(liveIds,"","/fake"),undefined);
  const [missing]=matches("/fake","GET").filter(r=>r.dest);
  assert.equal("/fake".replace(new RegExp("^"+missing.src+"$"),missing.dest),"/fake/index.html");
  assert(!require("../scripts/link-cards.cjs").pages().some(page=>page.file==="fake/index.html"));
  for (const path of ["/", "/catalog.html", "/api", "/play/", "/src", "/assets", "/night-patrol/a", "/night-patrol//", "/%6Eight-patrol", "/api/world-health"]) {
    assert.equal(Travel.sharedId(liveIds,"",path),undefined);
    assert(!matches(path,"GET").some(r=>r.dest));
  }
});

test("only a trip started from a shared address tracks later destinations", () => {
  const origin="https://tabtourist.com";
  const madrid="578a079f09ec", hk="573e980c10b0";
  const old=origin+"/#world="+madrid;
  assert.equal(Travel.address(origin+"/",madrid,true), undefined);
  assert.equal(Travel.address(origin+"/",hk,false), undefined);
  assert.equal(Travel.address(old,madrid,true),undefined);
  assert.equal(Travel.address(old,hk,false),origin+"/night-patrol");
  assert.equal(Travel.address(origin+"/night-patrol/",hk,true),origin+"/night-patrol");
  assert.equal(Travel.address(origin+"/night-patrol",hk,true),undefined);
  assert.equal(Travel.address(origin+"/night-patrol",madrid,false),origin+"/roadster-thrust");
  assert.equal(Travel.address("file:///night-patrol/",hk,false),undefined);
  assert.equal(Travel.sharedId([madrid,hk],"#world="+hk,"/roadster-thrust"),hk);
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

test("tabs share stamps and respect clears even before a storage event arrives", () => {
  const data = new Map();
  const storage = {
    getItem: (key) => data.get(key),
    setItem: (key, val) => data.set(key, val),
    removeItem: (key) => data.delete(key),
  };
  const first = Travel.passport(ids, storage);
  const second = Travel.passport(ids, storage);
  first.stamp("a");
  second.stamp("b");
  assert.equal(first.refresh("unrelated"), false);
  assert.equal(first.refresh("tabtourist.passport.v1"), true);
  assert.deepEqual(first.visited(), ["b", "a"]);
  first.clear();
  second.stamp("c");
  assert.deepEqual(first.visited(), ["c"]);
  assert.equal(first.refresh("tabtourist.passport.v1"), false);
  data.clear();
  assert.equal(second.refresh(null), true);
  assert.deepEqual(second.visited(), []);
});

test("a failed storage write never rolls back a new stamp or a clear", () => {
  const blocked = () => { throw new Error("quota"); };
  const storage = { getItem: () => '["a"]', setItem: blocked, removeItem: blocked };
  const first = Travel.passport(ids, storage);
  first.stamp("b");
  assert.deepEqual(first.visited(), ["b", "a"]);
  first.stamp("c");
  assert.deepEqual(first.visited(), ["c", "b", "a"]);
  const second = Travel.passport(ids, storage);
  second.clear();
  assert.deepEqual(second.visited(), []);
  second.stamp("c");
  assert.deepEqual(second.visited(), ["c"]);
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

test("startup and empty filters skip indexing, then queries reuse one index", () => {
  let builds = 0;
  const worlds = [{id:"A"}];
  const find = Travel.search(worlds, {build(list){
    assert.equal(list, worlds);
    builds++;
    return { query: () => ({ scores: new Map([[worlds[0], 1]]) }) };
  }});
  assert.deepEqual(find(" "), worlds);
  assert.deepEqual(find("paris", []), []);
  assert.equal(builds, 0);
  assert.deepEqual(find("sf"), worlds);
  assert.deepEqual(find("tokyo"), worlds);
  assert.equal(builds, 1);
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

test("hinting Back neither consumes history nor changes the reserved shuffle",()=>{
  let available=ids;
  const trip=Travel.deck(()=>ids,()=>0,()=>available);
  for (const id of ids) trip.arrive(id,"next");
  const planned=trip.peek();
  assert.equal(trip.peekBack(),"b");
  available=["a","c"];
  assert.equal(trip.peekBack(),"a");
  available=ids;
  assert.equal(trip.peekBack(),"b");
  assert.equal(trip.peek(),planned);
  assert.equal(trip.back(),"b");
  assert.equal(trip.back(),"a");
  assert.equal(trip.peekBack(),undefined);
});

test("gallery rotates first five across visits, includes arrivals and preserves filtered order",()=>{
  const store=new Map();
  const storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
  const campus={id:"d732d04c8f02"};
  const worlds=[campus,...Array.from({length:14},(_,i)=>({id:String(i),added:i<5?"today":"before"}))];
  const byId=items=>items.map(w=>w.id);
  const original=byId(worlds);
  let last=[];
  for(let visit=0;visit<32;visit++){
    const gallery=Travel.gallery(storage,"today",()=>0.25);
    const prior=store.get("tabtourist.gallery.v1.desktop");
    gallery("desktop",[campus,worlds[1]],true);
    assert.equal(store.get("tabtourist.gallery.v1.desktop"),prior);
    const all=gallery("desktop",worlds);
    assert.deepEqual(new Set(all),new Set(worlds));
    assert.equal(all.length,worlds.length);
    const first=all.slice(0,5);
    assert(!first.includes(campus));
    assert(first.every(w=>!last.includes(w)));
    assert(first.some(w=>w.added==="today") || worlds.every(w=>w.added!=="today" || last.includes(w)));
    const subset=worlds.filter((_,i)=>i%2);
    assert.deepEqual(gallery("desktop",subset),all.filter(w=>subset.includes(w)));
    assert.deepEqual(gallery("desktop",worlds),all);
    assert.deepEqual(byId(worlds),original);
    last=first;
  }
});

test("gallery handles tiny touch lists, unavailable storage and changed approvals",()=>{
  const worlds=ids.map(id=>({id}));
  const denied={getItem(){throw Error("blocked")},setItem(){throw Error("blocked")}};
  const gallery=Travel.gallery(denied,"today",()=>0);
  assert.deepEqual(gallery("touch",[]),[]);
  assert.deepEqual(gallery("touch",[worlds[0]]),[worlds[0]]);
  assert.deepEqual(gallery("touch",worlds.slice(1)),worlds.slice(1));
  const saved=new Map();
  const storage={getItem:k=>saved.get(k)??"broken",setItem:(k,v)=>saved.set(k,v)};
  const first=Travel.gallery(storage,"today",()=>0)("touch",worlds);
  const next=Travel.gallery(storage,"today",()=>0)("touch",worlds);
  assert.notEqual(first[0],next[0]);
  assert.equal(saved.size,1);
  assert.deepEqual(Travel.gallery(storage,"today",()=>0)("desktop",worlds),first);
});

test("no destination is deferred or promoted based on its identity",()=>{
  const pool=["d732d04c8f02","a","b","c","d","e","f"];
  const trip=Travel.deck(()=>pool,()=>0);
  for(const expected of pool){
    assert.equal(trip.peek(),expected);
    trip.arrive(expected,"next");
  }
  assert.equal(trip.peek(),pool[0]);
});

test("compact player catalog preserves identity, search fields, artwork and launch guards",()=>{
  const source=readFileSync(require.resolve("../data/catalog.js"),"utf8");
  const slim=require("../scripts/player-catalog.cjs").playerCatalog(source);
  const parse=s=>JSON.parse(s.split("const catalog = ")[1].trim().replace(/;$/,""));
  const full=parse(source), small=parse(slim);
  assert.deepEqual(small.featured,full.featured);
  assert.equal(small.latest,full.latest);
  assert.equal(small.worlds.length,full.worlds.length);
  assert(Buffer.byteLength(slim)<0.70*Buffer.byteLength(source));
  const addresses=w=>new Set([w.url,w.repo,w.post,w.evidence?.url].filter(Boolean));
  for(const [i,w] of full.worlds.entries()){
    const row=small.worlds[i];
    for(const field of ["id","name","maker","place","url","repo","post","modes","terms","country","phone","multi",
      "model","summary","controls","status","added","unconfirmed","interstitial","contentAdvisory"])
      assert.deepEqual(row[field],w[field],w.id+" "+field);
    assert.equal(!!row.imageSource,!!w.imageSource);
    assert.equal(!!row.license,!!w.license);
    assert.equal(row.license?.spdx,w.license?.spdx);
    assert.deepEqual(addresses(row),addresses(w));
  }
});

test("playtime and behavioral scores cannot personalize either shuffle",()=>{
  assert.equal(Travel.preferences, undefined);
  const score = () => assert.fail("The shuffle requested behavioral data");
  const byId = new Map(ids.map(id=>[id,{id}]));
  const trip = Travel.deck(()=>ids,()=>0.30,undefined,{affinity:score});
  assert.equal(trip.peek(),"a");
  const gallery = Travel.gallery(null,"today",()=>0.5,score);
  assert.equal(gallery("desktop",[...byId.values()]).length,ids.length);
});

test("manual stops and Back do not restart a partially completed lap",()=>{
  const trip=Travel.deck(()=>ids,()=>0,()=>[...ids,"direct"]);
  trip.arrive("a","start");
  trip.arrive("direct","start");
  assert.equal(trip.peek(),"b");
  trip.arrive("b","start");
  assert.equal(trip.back(),"direct");
  trip.arrive("direct","previous");
  assert.equal(trip.back(),"a");
  trip.arrive("a","previous");
  assert.equal(trip.peek(),"c");
});

test("new campus previews stay discoverable below five alternatives",()=>{
  const games=[{id:"cmu",terms:["Campus"]},{id:"psu",terms:["College"]},
    {id:"d732d04c8f02"},...Array.from("abcde",id=>({id}))];
  const gallery=Travel.gallery(null,"today",()=>0.5);
  const result=gallery("desktop",games);
  assert.deepEqual(result.slice(0,5).map(w=>w.id).sort(),Array.from("abcde"));
  assert.equal(new Set(result).size,games.length);
  assert.equal(gallery("desktop",[games[0]],true)[0],games[0]);
});

test("activity and compact browsing cover the whole directory with no duplicates",()=>{
  const rows=require("../scripts/collection.cjs").collection();
  const groups=Travel.byActivity(rows);
  const covered=new Set();
  for(const [label,items] of groups){
    if(label)for(const w of items)covered.add(w.id);
    assert.equal(new Set(items).size,items.length);
    const blocks=Travel.sections(items.filter(w=>w.preview),items.filter(w=>!w.preview));
    const visible=blocks.flatMap(b=>b.items);
    assert.equal(visible.length,items.length);
    assert.deepEqual(new Set(visible),new Set(items));
  }
  assert.equal(covered.size,rows.length);
  const modes=[...new Set(rows.flatMap(w=>w.modes))];
  for(const tag of modes)assert([...Travel.byActivity([{modes:[tag]}])].some(([k,items])=>k && items.length),tag);
  assert.equal(Travel.byActivity([{modes:["Drive","Race"]}]).get("Driving").length,1);
  assert.equal(Travel.modeLabel({modes:["Walk","Drive"]},"Driving"),"Drive");
});

test("opening history reuses the lap read without another draw or storage call",()=>{
  for(const [raw,expected] of [[null,"empty"],["broken","unknown"],
    [JSON.stringify({seen:["a"],last:"a"}),"saved"]]){
    let reads=0,draws=0;
    const storage={getItem:()=>{reads++;return raw;}};
    const trip=Travel.deck(()=>ids,()=>{draws++;return 0;},undefined,{storage});
    assert.equal(trip.history(),"unknown");
    assert.equal(trip.peek(),expected==="saved"?"b":"a");
    assert.equal(trip.history(),expected);
    assert.equal(reads,1);
    assert.equal(draws,1);
  }
  const denied=Travel.deck(()=>ids,()=>0,undefined,{storage:{getItem(){throw Error("denied");}}});
  denied.peek();
  assert.equal(denied.history(),"unknown");
});
