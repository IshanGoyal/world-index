"use strict";
const fs = require("node:fs"),
  assert = require("node:assert/strict"),
  vm = require("node:vm");
const path = require("node:path");
process.chdir(path.resolve(__dirname, ".."));
const read = (file) => fs.readFileSync(file, "utf8");
const html = read("catalog.html");
const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
assert.deepEqual(scripts, [
  "data/catalog.js",
  "src/search.js",
  "src/models.js",
  "src/engine.js",
  "src/tour.js",
  "src/telemetry.js",
  "src/tour-picks.js",
  "src/device-passes.js",
  "play/travel.js",
  "src/player.js",
  "src/places.js",
  "src/map.js",
  "play/art.js",
  "src/app.js",
]);

// Validate the data as JSON before evaluating any of the browser scripts.
const [
  source,
  search,
  modelSource,
  engine,
  tourSource,
  telemetrySource,
  picksSource,
  passesSource,
  travelSource,
  playerSource,
  placesSource,
  mapSource,
  artSource,
  app,
] = scripts.map(read);
const data = JSON.parse(source.split("const catalog = ")[1].trim().replace(/;$/, ""));
const pics = Object.fromEntries(
  fs
    .readdirSync("assets")
    .filter((f) => f.endsWith(".webp"))
    .map((f) => [f.slice(0, -5), fs.readFileSync("assets/" + f)]),
);
const { worlds: orig } = data;
// Exact device and rotation permissions for the December 30 and 31 launches.
const deviceReviews = {
  "4c720bde1589": [["desktop","touch"],[]],
  "b00637256788": [["desktop","touch"],[]],
  "181e28ddcdab": [["desktop","touch"],[]],
  "31c6bf91cda6": [["desktop","touch"],[]],
  "879b2c0155f9": [["desktop","touch"],[]],
  "ee06f1d768b8": [["desktop","touch"],[]],
  "0141ca29acd7": [["desktop","touch"],[]],
  "c1df30c5d899": [["desktop","touch"],[]],
  "5da81328a78a": [["desktop","touch"],[]],
  "a885dce02baf": [["desktop","touch"],[]],
  "2589f502a79d": [["desktop","touch"],[]],
  "2d40b9666a4a": [["desktop","touch"],[]],
  "cb05ecd8b423": [["desktop","touch"],[]],
  "0266c9a69d23": [["desktop","touch"],[]],
  "450cf757e48e": [["desktop","touch"],[]],
  "609b0d9a670f": [["desktop","touch"],[]],
  "bdf76f46d3be": [["desktop","touch"],[]],
  "7f85a9972cbb": [["desktop","touch"],[]],
  "365d995ebbde": [["desktop","touch"],[]],
  "cb25ccf05756": [["desktop","touch"],[]],
  "6f43ded91e09": [["desktop","touch"],[]],
  "1e28af8cd505": [["desktop"],[]],
  "aece2fef3ef0": [["desktop"],["desktop"]],
  "382ddf124054": [["desktop","touch"],[]],
  "d4f517b6ede3": [["desktop","touch"],["desktop","touch"]],
  "cd8eef31130d": [["desktop","touch"],[]],
  "34fa81b7157e": [["desktop","touch"],[]],
  "0b64fd140b3d": [["desktop","touch"],["desktop","touch"]],
  "4bb229b39be3": [["desktop"],["desktop"]],
  "a4672603bf1b": [["desktop","touch"],["desktop"]],
  "b355451d5341": [["desktop"],[]],
  "f0d49be23ca3": [["desktop","touch"],[]],
  "ce5024797aeb": [["desktop"],["desktop"]],
  "b9fd45fd18db": [["desktop","touch"],["desktop"]],
  "a5d08545b3fb": [["desktop","touch"],[]],
  "c9b5fd1392b8": [["desktop","touch"],["desktop","touch"]],
  "2630e0506057": [["desktop","touch"],["desktop","touch"]],
  "e557de159b6f": [["desktop","touch"],["desktop","touch"]],
  "f6c5f1a781e5": [["desktop","touch"],["desktop","touch"]],
  "c33562c1a9c8": [["desktop","touch"],["touch"]],
  "da8ae17f9379": [["desktop","touch"],[]],
  "fd23aec03027": [["desktop","touch"],[]],
  "fe11e65fe0a4": [["desktop","touch"],[]],
  "12eae5f42d95": [["desktop","touch"],[]],
  "ec957178ccbc": [["desktop","touch"],[]],
  "60fb23e81ce1": [["desktop","touch"],["desktop"]],
  "60be8578b235": [["desktop","touch"],["desktop","touch"]],
  "5a1a40cd9805": [["desktop","touch"],[]],
  "db2878fcdcfc": [["desktop","touch"],["touch"]],
  "67419d3d8fa2": [["desktop","touch"],[]],
  "606d9f719d46": [["desktop","touch"],[]],
  "785aa1f6ee9e": [["desktop","touch"],["desktop","touch"]],
  "2a8a80ce762d": [["desktop","touch"],[]],
  "17544f23f456": [["desktop"],[]],
  "70d39f307ac1": [["desktop","touch"],[]],
  "ac82e8411cce": [["desktop"],[]],
  "19c397af12d4": [["desktop","touch"],[]]
};

const { audit, evidence } = require("../scripts/credits.cjs");
const summary = audit(orig);
assert.deepEqual(summary.byEvidence, { repo: 254, post: 370, showcase: 49, directory: 465 });
assert.equal(summary.total, 1138);
assert.equal(summary.openSource, 127);
// A directory submission never grants a device pass. Check the original
// public launch and primary creator record together, independently of views.
{
  const additions = [
    ["fe11e65fe0a4", "https://nuevaromareda3d.ebarea87.workers.dev/", "https://x.com/ebarea_zgz/status/2137943561371038070"],
    ["e425284fa80f", "https://bartsimulator.com/", null],
    ["12eae5f42d95", "https://scheuvels.grunn.cc/", "https://x.com/Duro_NL/status/2136596299743199549"],
    ["ec957178ccbc", "https://ktwvai.sakura.ne.jp/ekisanpo/takatsuki/", "https://x.com/AppdevBeginner/status/2135736839789277482"],
    ["60fb23e81ce1", "https://1337-campus.benkhattab.com/", "https://x.com/mobenkhattab/status/2138028028219555927"],
    ["60be8578b235", "https://istanbul.ofd.works/", "https://x.com/omerfrkdemiral/status/2136811900998431149"],
    ["ad30666a92d0", "https://bighouse.gridironhqsystems.com/", "https://x.com/TheGridironHQ/status/2136301401567351294"],
    ["5a1a40cd9805", "https://abac.auxiaoyou.com/", "https://x.com/hellotravisss/status/2137275075271516626"],
    ["b14b4034670b", "https://spokaneintime.com/", "https://x.com/PaulTakisaki/status/2138109731084578843"],
    ["db2878fcdcfc", "https://iubsimulator.com/", "https://x.com/rishabhkio/status/2138075246913892571"],
    ["67419d3d8fa2", "https://ulowellsimulator.vercel.app/", null],
    ["606d9f719d46", "https://kth-simulator.vercel.app/", null],
    ["785aa1f6ee9e", "https://lite-lo.devsoc.club/", null],
    ["2a8a80ce762d", "https://bareilly.prahladsingh.in/", null],
    ["17544f23f456", "https://ilopezluna.github.io/premia-de-mar/", null],
    ["70d39f307ac1", "https://emnakyz.github.io/istanbul-two-sides/", null],
    ["ac82e8411cce", "https://karachicrimes.com/", "https://x.com/abdur_rehman26/status/2137973971253702811"],
    ["19c397af12d4", "https://leuven1494.zenjoy.be/en", "https://x.com/dedene/status/2138008366635217299"],
    ["6ab7a407635d", "https://tome-gamma-nine.vercel.app/", "https://x.com/korodesign/status/2138112187659088327"]
  ];
  const viewTargets = new Map(require("../scripts/x-targets.cjs")().map(w => [w.world_id, w.post_url]));
  const knownModes = new Set(orig.filter(w => w.added < "2026-12-30").flatMap(w => w.modes));
  for (const [id, launch, creatorPost] of additions) {
    const matches = orig.filter(w => w.id === id);
    assert.equal(matches.length, 1);
    const [game] = matches;
    assert.equal(game.url, launch);
    assert(game.modes.every(mode => knownModes.has(mode)), game.name);
    assert(game.country && game.place && game.center?.length === 2);
    assert.equal(evidence(game), creatorPost ? "post" : "repo");
    assert.equal(game.post || null, creatorPost);
    if (creatorPost) assert.equal(viewTargets.get(id), creatorPost);
    for (const profile of ["desktop", "touch"]) {
      const [approved,automatic]=deviceReviews[id] || [[],[]];
      assert.equal(require("../src/tour-picks.js")[profile].includes(id),automatic.includes(profile));
      assert.equal(require("../src/device-passes.js")[profile][id],approved.includes(profile) ? "creator" : undefined);
    }
  }
}

for (const [id, launch, post] of [
  ["4c720bde1589","https://luxembourgin3d.lu/","https://www.reddit.com/r/playmygame/comments/1yxbuqv/luxembourg_city_in_3d_free_browser_drive_and_race/"],
  ["b00637256788","https://turbo-habibi.pages.dev/","https://x.com/wjptak/status/2138545360788423049"],
  ["181e28ddcdab","https://www.dollegrieze.nl/en/","https://x.com/Levioo9/status/2139115419671683333"],
  ["31c6bf91cda6","https://ochanomizu-c004.vercel.app/","https://x.com/chaolabs_AI/status/2138253335388172335"],
  ["879b2c0155f9","https://saigonbyscooter.com/","https://x.com/LeTyson131994/status/2139178426099503239"],
  ["ee06f1d768b8","https://barcelonaopencity.com/","https://x.com/HGongra/status/2137656193359237396"],
  ["0141ca29acd7","https://tanzanite69.github.io/poznan-jetpack/","https://x.com/iva_matz/status/2138316718548328610"],
  ["c1df30c5d899","https://kedarnath-walk.vercel.app/","https://x.com/AparnaSoneja/status/2137878861341970575"],
  ["5da81328a78a","https://synk.today/UT",null],
  ["a885dce02baf","https://us-road-trip.xaplore.dev/",null],
  ["2589f502a79d","https://nagoya-sky-view.pages.dev/","https://x.com/tatsu_studio/status/2138506345787871439"],
  ["2d40b9666a4a","https://nederlive.nl/","https://x.com/guidsen/status/2137587285465989378"],
  ["cb05ecd8b423","https://curvaciega.heyanabelle.com/","https://x.com/heyanabelle/status/2138486379655115063"],
  ["0266c9a69d23","https://stade.rutagengwa.work/","https://x.com/rutage_eric/status/2138310726397907067"],
  ["450cf757e48e","https://ridearoundsurat.vercel.app/","https://x.com/aniketaslaliya3/status/2137238824845779433"],
  ["609b0d9a670f","https://bhopal-auto-wala.vercel.app/","https://x.com/harsh0675/status/2137414904101691640"],
  ["bdf76f46d3be","https://gta-delhi-one.vercel.app/","https://x.com/Orendrasingh/status/2137566327367999568"],
  ["7f85a9972cbb","https://meter-haki.pradeept.dev/","https://x.com/0x0btoo/status/2137467719037731205"],
  ["365d995ebbde","https://machilens-nakano.pages.dev/","https://x.com/mikankun_/status/2138631854299414798"],
  ["cb25ccf05756","https://lpu-simulator.embarko.app/","https://x.com/Arjun8401043496/status/2138701527053488168"],
  ["6f43ded91e09","https://indore-gully-diaries-ii.beigelapis1024.chatgpt.site/","https://x.com/Ganeshp40964304/status/2138345204914827504"],
  ["1e28af8cd505","https://raghav4.github.io/dilli-open-world/","https://x.com/rghvsh/status/2137810110999326863"],
  ["0b64fd140b3d","https://jongno-walk.kimtammi.chatgpt.site/","https://x.com/tammixxxxx/status/2132064577164853659"],
  ["4bb229b39be3","https://vancouver.webly.site","https://x.com/tokifyi/status/2120020272153764172"],
  ["f9b758f53965","https://taj-agra-walk.vercel.app","https://x.com/smit_golakiya/status/2134970665623322876"],
  ["a4672603bf1b","https://karachi-zabardast.hi-740.workers.dev/","https://x.com/mustafahoda/status/2137428977937510876"],
  ["b355451d5341","https://davidhurtadoai.github.io/tu-barrio-street-racing/","https://x.com/dhtoran/status/2132729711939768725"],
  ["f0d49be23ca3","https://poznajwolsztyn.pages.dev/?jezyk=en","https://x.com/patrikso493/status/2135712607604543958"],
  ["ce5024797aeb","https://margalla-descent-pink.vercel.app","https://x.com/MUmairMustafa/status/2135615534880452824"],
  ["b9fd45fd18db","https://venezia1495.david-aldama.workers.dev/","https://x.com/DavidAldamaNa/status/2134855550806687877"],
  ["c3d1798965c1","https://opencities.dev/fengyuan",null],
  ["4268e35e14bc","https://playthe6ix.com/","https://x.com/rami__maalouf/status/2137945323712516116"],
  ["a5d08545b3fb","https://jstoppa.com/chongqing/","https://x.com/juanstoppa/status/2137927119439011902"],
  ["08c52881ed72","https://iompar.fyi/3d/pearse","https://x.com/ciaran_lee/status/2138310814041768210"],
  ["2f3db4bfdd01","https://voo-lisboa.pages.dev/","https://x.com/jmiehau/status/2138187801703411808"],
  ["f08db9b1ab8b","https://meshy.land/games/pvg24","https://x.com/andrewsun74/status/2138170721381847351"],
  ["aece2fef3ef0","https://minna-rail-solo.cocoa-fern-2679.chatgpt.site/","https://x.com/doparity/status/2138215052163633330"],
  ["382ddf124054","https://aryamangodara.github.io/porta-nigra-driving-simulator/","https://x.com/GodaraAryaman/status/2138302826254377119"],
  ["d4f517b6ede3","https://tusharv01.github.io/nit-srinagar-3d/","https://x.com/tusharverma_/status/2138273242238644607"],
  ["cd8eef31130d","https://ridehanoi.pages.dev/","https://x.com/tomnguyen_v/status/2138206455216193769"],
  ["34fa81b7157e","https://aroundvizag.click/","https://x.com/imnitishk/status/2138195186161439115"],
  ["da8ae17f9379","https://iuchampion.iucat.net/my-hometown/stroll","https://x.com/shihchiehlee/status/2138227206304448866"],
  ["fd23aec03027","https://thebeat.dev/arcade/madride/play.html","https://x.com/agrande/status/2138311657692733625"]
]) {
  const w = orig.find(w => w.id === id);
  assert.equal(w.url, launch);
  assert(w.country && w.place && w.center.length === 2);
  assert.equal(w.post || null, post);
  assert.equal(evidence(w), post ? "post" : "showcase");
  for (const device of ["desktop","touch"]) {
    const [approved,automatic]=deviceReviews[id] || [[],[]];
    assert.equal(require("../src/tour-picks.js")[device].includes(id),automatic.includes(device));
    assert.equal(require("../src/device-passes.js")[device][id],approved.includes(device) ? "creator" : undefined);
  }
}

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
require("./rankings.cjs");
const E = require("../src/engine.js");
const models = require("../src/models.js");
const art = require("../play/art.js");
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
const checkWebP = (bytes, file) => {
  assert.equal(bytes.toString("ascii", 0, 4), "RIFF", file);
  assert.equal(bytes.toString("ascii", 8, 12), "WEBP", file);
  assert.equal(bytes.readUInt32LE(4) + 8, bytes.length, file);
};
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

// Every illustrated world gets one stop, irrespective of its rank.
const deck = require("../src/tour.js").create(worlds, data.featured);
const illustrated = worlds.filter((w) => w.imageSource);
const stops = [];
assert.equal(illustrated.length, 32);
deck.filter(worlds);
for (const [i] of illustrated.entries()) {
  const stop = deck.current();
  assert.equal(stop.index, i);
  assert.equal(stop.total, illustrated.length);
  assert(stop.caption?.trim(), stop.world.name);
  const file = deck.photo(stop.world);
  const folder = data.featured.includes(stop.world.id) ? "assets" : "assets/tour";
  assert.equal(file, `${folder}/${stop.world.id}.webp`);
  checkWebP(fs.readFileSync(file), file);
  stops.push(stop.world);
  assert.equal(deck.step(1).world, stop.next);
}
assert.deepEqual(new Set(stops), new Set(illustrated));
assert.deepEqual(
  stops.slice(0, 3).map((w) => w.id),
  data.featured,
);
assert.equal(deck.current().world, stops[0]);
assert.equal(deck.step(-1).world, stops.at(-1));
assert.equal(deck.filter([...worlds].reverse()).world, stops.at(-1));
assert.equal(deck.filter(worlds, true).world, stops[0]);
assert.equal(deck.filter([stops[2], stops[2]]).total, 1);
assert.equal(deck.step(-1).world, stops[2]);
assert.equal(deck.filter(worlds.filter((w) => !w.imageSource)).total, 0);
assert.equal(deck.step(1).world, undefined);
assert.equal(deck.filter(worlds).world, stops[0]);
console.log(stops.length, "distinct tour stops, captions and local images validated.");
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
  ["Sunwind Cycling (Aurelia)", "Sunwind"],
  ["Egret Harbor", "Egret Pier 071"],
  ["Manhattan", "Manhattan"],
  ["Neon street shooter", "Blackout District"],
  ["CDMX Roam", "CDMX Roam"],
  ["SLOP HEAVEN", "SLOP HEAVEN: ASCENSION"],
  ["GUTSTOMPER", "GUTSTOMPER"],
  ["Soulgate", "Soulgate"],
  ["Sorato", "Sorato"],
  ["IRON MAW", "IRON MAW"],
  ["Boston Drive", "Boston Drive"],
  ["OpenKFC (KaiFeng City)", "OpenKFC"],
  ["Cold Tires", "Cold Tires"],
  ["Kopala City (Copper City Drive)","Kopala City"],
  ["Kansas City 1916 to Today","The Ewing Marion Kauffman Story"],
  ["Castle Siege","Castle Siege"],
  ["Steel Crawlers","Steel Crawlers"],
  ["Honk Saigon","Honk Saigon"],
  ["Super Dario: The Crown Conduit","Super Dario: The Crown Conduit"],
  ["Break the Dam","Break the Dam"],
  ["No Fly Zone","No Fly Zone"],
  ["MAP.RACING","MAP.RACING"],
  ["Junk Car","Junk Car"],
  ["Super Mario 3D","Super Dario: The Crown Conduit"],
  ["https://iron-maw.vercel.app/?track=frost", "IRON MAW"],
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
  phone: 430,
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
assert.equal(bridge.find((w) => w.url === "https://cargoshipcaptain.com/").phone, "touch");
let sorts = 0;
const collator = new Intl.Collator("en", { sensitivity: "base", numeric: true });
for (const key of Object.keys(E.sortTypes).filter((k) => k !== "relevance"))
  for (const dir of [1, -1])
    for (const filter of [
      {},
      { q: "Tokyo" },
      { q: "New York" },
      { device: "touch" },
      { multiple: true },
      { openSource: true },
      { model: "unknown" },
      { model: "claude", openSource: true },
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
        if (i > 0 && typeof val === "string")
          assert(collator.compare(val, E.value(rows[i - 1], key)) * dir >= 0, key);
      }
      sorts++;
    }
console.log(
  `${N} worlds, ${probes} exact lookups, ${sorts} sort/filter combinations, special searches, tie and null handling passed`,
);
// Exercise the pure HTML renderers in a unit harness with detached element stubs.
const el = (id, tag = "body") => ({
  id,
  tagName: tag.toUpperCase(),
  replaceChildren(...children) {
    this.children = children;
  },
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
    this[name === "blur" ? "onBlur" : name] = fn;
  },
  setAttribute(k, v) {
    this.attrs[k] = v;
  },
  focus() {
    const old = ctx.document.activeElement;
    if (old !== this) old?.onBlur?.();
    ctx.document.activeElement = this;
  },
  blur() {
    if (this === ctx.document.activeElement) ctx.document.body.focus();
  },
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
  [...html.matchAll(/<([\w-]+)\b[^>]*\sid="([\w-]+)"/g)].map(([, tag, key]) => [key, el(key, tag)]),
);
for (const id of [
  "filterArea", "filters", "activity", "device", "country", "sort", "measured", "multiple",
  "resetFilters", "saved", "nSaved", "asOf", "more", "popular", "trending",
])
  assert(!elements[id], `Obsolete control #${id}`);
const tourLaunches = [];
elements.enter.click = () => tourLaunches.push(elements.enter.href);
let selection = "",
  mem = new Map([["worldindex.saved.1", JSON.stringify(data.featured)]]),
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
  window: {
    scrollY: 0,
    scrollTo(x, y) {
      this.scrollY = typeof x === "object" ? x.top : y;
    },
    getSelection: () => selection,
    addEventListener(name, fn) {
      this[name] = fn;
    },
  },
  console,
  AbortController,
  fetch: () => new Promise(() => {}),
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
ctx.document.activeElement = ctx.document.body;
const evaluate = (code) => vm.runInContext(code, ctx);
evaluate(source);
evaluate(search);
evaluate(modelSource);
evaluate(engine);
evaluate(tourSource);
evaluate(telemetrySource);
evaluate(picksSource);
evaluate(passesSource);
evaluate(travelSource);
evaluate(playerSource);
evaluate(placesSource);
evaluate(mapSource);
evaluate(artSource);
evaluate(app);
const results = () => elements.results.innerHTML;
const rowIds = () => [...results().matchAll(/data-row="([^"]+)"/g)].map((m) => m[1]);
const itemCount = () => rowIds().length;
const expectedIds = (options) => run(options).rows.map((w) => w.id);
assert.deepEqual(rowIds(), expectedIds({}));
assert.equal(elements.count.textContent, N.toLocaleString("en-US"));
assert(!elements.featured.hidden);
assert.match(html, /<a\b[^>]*id="enter"[^>]*target="_blank"[^>]*rel="noopener noreferrer"/);
assert(results().includes("7,850"));
assert(results().includes("Swingverse"));
function checkLinks(markup, count) {
  const links = markup.match(/<a [^>]+class="worldLink"[^>]*>/g) || [];
  assert.equal(links.length, count);
  for (const link of links) assert.match(link, /target="_blank" rel="noopener noreferrer"/);
  assert.equal((markup.match(/data-open="/g) || []).length, count);
}
function checkDirectory() {
  checkLinks(results(), N);
  assert.doesNotMatch(results(), /[·•—]/);
  const rows = run({}).rows;
  assert.deepEqual(rowIds(), rows.map((w) => w.id));
  assert(!/data-save=|class="placeholder|Show \d+ more|Load time|Rating|Device|Dec 25/i.test(results()));
  const images = [...results().matchAll(/<img [^>]*src="([^"]+)"[^>]*>/g)];
  assert.deepEqual(images.map((m) => m[1]), rows.map((w) => art.path(w, data.featured)).filter(Boolean));
  for (const [img] of images) assert.match(img, /loading="lazy"/);
  const credits = [...results().matchAll(/<button [^>]*data-open="([^"]+)"[^>]*>([^<]+)<\/button>/g)];
  assert.deepEqual(credits.map((m) => m[1]), rowIds());
}
checkLinks(elements.scene.innerHTML, 1);
checkDirectory();
const modelCells = [...results().matchAll(/<td class="model">(.+?)<\/td>/g)];
assert.equal(modelCells.length, N);
for (const [i, w] of run({}).rows.entries()) {
  const label = models.label(w);
  if (label) assert.equal(modelCells[i][1], label, w.name);
  else assert.match(modelCells[i][1], /aria-label="Not reported"/, w.name);
}
let removed = false;
ctx.document.error({
  target: {
    matches: (selector) => selector === "img.preview",
    remove() { removed = true; },
  },
});
assert(removed, "A missing preview should leave only the world’s text");
assert(!results().includes("undefined"));

// Simulate keydown and focus changes, leaving native Tab traversal to browser checks.
function key(key, options = {}) {
  let intercepted = false;
  ctx.document.keydown({
    key,
    target: ctx.document.activeElement,
    ...options,
    preventDefault() {
      intercepted = true;
    },
  });
  return intercepted;
}
const stage = elements.featured;
function expectStop(index) {
  const w = stops[index];
  const next = stops[(index + 1) % stops.length];
  assert(!stage.hidden);
  assert.equal(elements.enter.href, w.url);
  assert.equal(elements.enter.attrs["aria-label"], `Enter ${w.name} in a new tab`);
  assert.equal(
    elements.step.textContent,
    `${String(index + 1).padStart(2, "0")} / ${stops.length}`,
  );
  assert(elements.announce.textContent.includes(`${w.name} by ${w.maker}`));
  assert(elements.scene.innerHTML.includes(`src="${deck.photo(w)}"`));
  assert(elements.scene.innerHTML.includes(`href="${w.url.replaceAll("&", "&amp;")}"`));
  assert(elements.scene.innerHTML.includes(`data-open="${w.id}"`));
  assert(!elements.scene.innerHTML.includes("data-save="));
  assert(elements.preload.innerHTML.includes(`src="${deck.photo(next)}"`));
  const previous = stops[(index + stops.length - 1) % stops.length];
  assert(elements.preload.innerHTML.includes('src="' + deck.photo(previous) + '"'));
  assert.equal((elements.preload.innerHTML.match(/<img /g) || []).length, 2);
}

// Real downloads are covered separately. Here a slow request never resolves.
// Even while loading, Tab must advance the player and leave the previews alone.
const initialResults = results();
expectStop(0);
assert.equal(ctx.document.activeElement, ctx.document.body);
const enabled = require("../src/player.js").lineup.filter((game) => !game.disabled);
const curated = enabled.filter(game => require("../src/tour-picks.js").desktop.includes(game.id));
const liveNames = curated.map((game) => orig.find((w) => w.id === game.id).name);
const totalLive = curated.length;
const hasLive = totalLive > 0;
const firstLive = `1 / ${totalLive}`;
const previousButton = html.match(/<button\b[^>]*id="livePrev"[\s\S]*?<\/button>/)?.[0];
assert.match(previousButton, /aria-keyshortcuts="Shift\+Tab"/);
assert.match(previousButton, /<kbd>Shift \+ Tab<\/kbd>/);
assert.match(html, /id="liveNext"[^>]*aria-keyshortcuts="Tab"/);
assert.equal(!elements.next.disabled, hasLive);
assert.equal(key("Tab"), hasLive);
if (hasLive) {
  assert(elements.player.open);
  assert.equal(ctx.document.activeElement, elements.liveNext);
  const opening = liveNames.indexOf(elements.liveTitle.textContent);
  assert(opening >= 0);
  const liveAt = (offset) => liveNames[(opening + offset + totalLive) % totalLive];
  assert(key("Tab", { repeat: true }));
  assert.equal(elements.liveCount.textContent, firstLive);
  assert(key("Tab"));
  assert.equal(elements.liveTitle.textContent, liveAt(1));
  assert(!key("Tab", { shiftKey: true, target: { tagName: "A", closest: () => elements.credits } }));
  for (const option of ["ctrlKey", "metaKey", "altKey", "isComposing", "defaultPrevented"])
    assert(!key("Tab", { shiftKey: true, [option]: true }), option);
  assert(key("Tab", { shiftKey: true, repeat: true }));
  assert.equal(elements.liveTitle.textContent, liveAt(1));
  assert(key("Tab", { shiftKey: true }));
  assert.equal(elements.liveTitle.textContent, liveAt(0));
  assert.equal(elements.liveCount.textContent, firstLive);
  elements.livePrev.onclick();
  assert.equal(elements.liveTitle.textContent, liveAt(-1));
  assert.equal(elements.liveCount.textContent, `${totalLive} / ${totalLive}`);
  assert(key("Tab"));
  assert.equal(elements.liveTitle.textContent, liveAt(0));
  assert.equal(elements.liveCount.textContent, firstLive);
  assert(key("Escape"));
  assert.equal(ctx.document.activeElement, elements.skip);
}
assert(!elements.player.open);
assert.equal(tourLaunches.length, 0);
expectStop(0);
elements.forward.onclick();
expectStop(1);
assert(key("Enter"));
assert(key("Enter", { repeat: true }));
assert.deepEqual(tourLaunches, [stops[1].url]);
assert(key("ArrowLeft"));
expectStop(0);
assert(key("ArrowLeft"));
expectStop(stops.length - 1);
assert(key("ArrowRight"));
expectStop(0);
for (let i = 1; i <= stops.length; i++) {
  assert(key("ArrowRight"));
  expectStop(i % stops.length);
}
assert.equal(results(), initialResults);
assert.equal(ctx.location.hash, "");
assert(!key("Tab", { shiftKey: true }));
assert(key("Escape"));
assert.equal(ctx.document.activeElement, elements.skip);
assert(!key("Tab"));
assert(!key("Enter"));
assert.equal(tourLaunches.length, 1);

// Preserve native keyboard handling away from the top or inside other controls.
ctx.document.body.focus();
ctx.window.scrollY = 500;
assert(!key("Tab"));
ctx.window.scrollY = 0;
selection = "highlighted text";
assert(!key("Tab"));
selection = "";
for (const option of [
  "shiftKey",
  "metaKey",
  "altKey",
  "ctrlKey",
  "isComposing",
  "defaultPrevented",
])
  assert(!key("Tab", { [option]: true }), option);
assert(!key("Tab", { keyCode: 229 }));
for (const control of [elements.q, elements.model, elements.openSource, elements.enter, elements.next]) {
  control.focus();
  assert(!key("Tab"), control.id);
}
expectStop(0);
function checkLaunch(launch) {
  const prior = elements.liveTitle.textContent;
  launch();
  assert.equal(!!elements.player.open, hasLive);
  if (!hasLive) return;
  assert(liveNames.includes(elements.liveTitle.textContent));
  if (totalLive > 1) assert.notEqual(elements.liveTitle.textContent, prior);
  assert.equal(elements.liveCount.textContent, firstLive);
  elements.leave.onclick();
  assert(!elements.player.open);
}
checkLaunch(elements.next.onclick);
expectStop(0);
elements.forward.onclick();
expectStop(1);
elements.forward.onclick();
expectStop(2);
elements.previous.onclick();
expectStop(1);
assert(key("/"));
assert.equal(ctx.document.activeElement, elements.q);
assert(!key("Tab"));
stage.focus();
assert(!key("Tab")); // Focusing the stage again does not re-arm a cancelled tour.
elements.method.onclick();
assert(elements.dialog.open);
assert(!key("Tab", { target: ctx.document.body }));
assert(!key("Escape"));
elements.dismiss.onclick();
elements.home.onclick();
expectStop(0);

// Swipes should leave vertical scrolling, small movements and controls alone.
function swipe(dx, dy, control = false, cancel = false) {
  stage.touchstart({
    target: { closest: () => control },
    touches: [{ clientX: 100, clientY: 100 }],
  });
  if (cancel) stage.touchcancel();
  stage.touchend({ touches: [], changedTouches: [{ clientX: 100 + dx, clientY: 100 + dy }] });
}
for (const connection of [{saveData:true}, {effectiveType:"3g"}]) {
  ctx.window.navigator = {connection};
  swipe(-90, 4);
  assert.equal(elements.preload.innerHTML, "");
  swipe(90, 5);
  assert.equal(elements.preload.innerHTML, "");
}
delete ctx.window.navigator;
swipe(-90, 4);
expectStop(1);
swipe(90, 5);
swipe(8, 0);
swipe(70, 90);
swipe(-90, 0, true);
swipe(-90, 0, false, true);
expectStop(0);
assert.deepEqual(tourLaunches, [stops[1].url]);
console.log("Tour navigation, launch targets, focus, Escape and touch gestures passed.");

// Model and source filters apply to every view, including the preview carousel.
function selectModel(model) {
  elements.model.value = model;
  elements.model.onchange({ target: elements.model });
}
function clickSort(sort) {
  assert(results().includes(`data-sort="${sort}"`));
  ctx.document.click({
    target: { closest: () => ({ tagName: "BUTTON", dataset: { sort } }) },
  });
}
function ranking(sort, dir, hash) {
  assert.equal(evaluate("state.sort"), sort);
  assert.equal(evaluate("state.dir"), dir);
  assert.equal(ctx.location.hash, hash);
  assert.deepEqual(rowIds(), expectedIds({
    sort, dir, q: evaluate("state.q"), openSource: evaluate("state.openSource"),
  }));
}
selectModel("gemini");
assert.equal(itemCount(), run({}).rows.filter(w => models.matches(w, "gemini")).length);
assert(rowIds().includes("e64ce7920d83"));
const geminiStops = stops.filter(w => models.matches(w, "gemini"));
assert(geminiStops.some(w => w.name === "Sete Colinas"));
assert(geminiStops.some(w => w.name === "Buenos Aires Berreta"));
assert.equal(elements.step.textContent, "01 / " + String(geminiStops.length).padStart(2, "0"));
assert.equal(elements.enter.href, geminiStops[0].url);
assert(elements.preload.innerHTML.includes(deck.photo(geminiStops[1])));
assert.equal(!elements.next.disabled, hasLive);
assert(!elements.previous.disabled && !elements.forward.disabled);
elements.forward.onclick();
assert.equal(elements.enter.href, geminiStops[1].url);
elements.previous.onclick();
assert.equal(elements.enter.href, geminiStops[0].url);
assert.equal(key("Tab", { target: ctx.document.body }), hasLive);
if (hasLive) assert(key("Escape"));
elements.openSource.onclick();
assert.deepEqual(rowIds(), run({}).rows.filter(w => w.license && models.matches(w, "gemini")).map(w => w.id));
assert(rowIds().includes("7d7d0ddbc003")); // Salt Spring World's merged development credits
selectModel("deepseek");
assert(stage.hidden && elements.random.disabled);
assert.equal(itemCount(), 0);
assert(!key("Tab", { target: ctx.document.body }));
elements.openSource.onclick();
assert.deepEqual(
  [...elements.model.innerHTML.matchAll(/value="([^"]*)"/g)].map((m) => m[1]),
  ["", ...models.filters.map((f) => f.key)],
);
for (const { key: model, label } of models.filters) {
  selectModel(model);
  assert.equal(ctx.location.hash, "#model=" + model);
  ctx.window.hashchange();
  assert.equal(elements.modelLabel.textContent, label);
  const matches = run({}).rows.filter((w) => models.matches(w, model));
  assert.deepEqual(rowIds(), matches.map((w) => w.id));
  assert.equal(elements.count.textContent, String(matches.length));
  if (model === "claude" || model === "gpt") assert(results().includes("Sweet Roam"));
  if (model === "claude" || model === "gemini") assert(results().includes("Sete Colinas"));
  elements.openSource.onclick();
  assert.equal(ctx.location.hash, "#open=1&model=" + model);
  ctx.window.hashchange();
  assert.deepEqual(rowIds(), matches.filter((w) => w.license).map((w) => w.id));
  assert.equal(elements.model.value, model);
  elements.openSource.onclick();
}
ctx.location.hash = "#model=made-up";
ctx.window.hashchange();
assert.equal(elements.model.value, "");
assert.equal(itemCount(), N);
elements.home.onclick();
expectStop(0);
assert.equal(elements.model.value, "");
assert.equal(!elements.next.disabled, hasLive);
assert(!elements.previous.disabled && !elements.forward.disabled);

// Existing public ranking URLs still work without adding a second dated column.
ranking("visits", -1, "");
ctx.location.hash = "#index";
clickSort("visits");
ranking("visits", 1, "#rank=visits&asc=1");
ctx.window.hashchange();
assert.equal(evaluate("state.dir"), 1);
clickSort("visits");
ranking("visits", -1, "");
ctx.location.hash = "#rank=trending";
ctx.window.hashchange();
ranking("daily", -1, "#rank=trending");
assert.match(results(), /data-sort="daily"/);
assert(results().includes("1,190") && !results().includes("Dec 25"));
assert.match(results(), /Bike Around NYC[\s\S]+Muterin Jakarta/);
elements.forward.onclick();
expectStop(1);
elements.grid.onclick();
assert(!results().includes("Dec 25"));
elements.list.onclick();
clickSort("daily");
ranking("daily", 1, "#rank=trending&asc=1");
ctx.window.hashchange();
assert.equal(evaluate("state.dir"), 1);
assert.match(results(), /aria-sort="ascending"/);
clickSort("daily");
elements.openSource.onclick();
ranking("daily", -1, "#open=1&rank=trending");
const licensedStops = stops.filter((w) => w.license);
const position = licensedStops.findIndex((w) => w.url === elements.enter.href);
assert(position >= 0);
for (let i = 0; i < licensedStops.length; i++) {
  assert.equal(elements.enter.href, licensedStops[(i + position) % licensedStops.length].url);
  elements.forward.onclick();
}
assert(key("Escape"));
for (const [rank, sort] of [["trending", "daily"], ["visits", "visits"]]) {
  const link = `#q=London&open=1&rank=${rank}`;
  ctx.location.hash = link;
  ctx.window.hashchange();
  assert(stage.hidden);
  assert.equal(elements.q.value, "London");
  assert.equal(elements.openSource.attrs["aria-pressed"], "true");
  ranking(sort, -1, link);
}
elements.clear.onclick();
ranking("visits", -1, "#open=1");
elements.home.onclick();
ranking("visits", -1, "");
expectStop(0);
console.log("Tour filters, model families, legacy rankings and shared sort direction passed.");

checkLaunch(elements.next.onclick);
expectStop(0);
elements.forward.onclick();
expectStop(1);
assert.equal(itemCount(), N);
elements.grid.onclick();
expectStop(1);
checkDirectory();
assert.equal((results().match(/class="tile"/g) || []).length, N);
selectModel("gpt");
assert.deepEqual(new Set(rowIds()), new Set(expectedIds({ model: "gpt" })));
selectModel("");
elements.list.onclick();
assert(results().includes("<table"));
elements.q.input({ target: { value: "Kōenji" } });
assert(results().includes("Kōenji Station"));
assert(elements.featured.hidden);
assert(!key("Tab", { target: ctx.document.body }));
elements.q.input({ target: { value: "unfindablebeepboopxyz" } });
assert(results().includes("No matches"));
assert(stage.hidden && elements.random.disabled);
elements.q.keydown({ key: "Enter" });
assert.equal(launches, 0);
elements.clear.onclick();
expectStop(0);
assert(!elements.random.disabled);
assert.equal(itemCount(), N);

const columns = ["name", "place", "model", "visits"];
assert.deepEqual([...results().matchAll(/data-sort="([^"]+)"/g)].map((m) => m[1]), columns);
assert.equal((results().match(/class="carets"/g) || []).length, columns.length);
for (const sort of columns) {
  const first = E.sortTypes[sort][2];
  for (const dir of [first, -first]) {
    clickSort(sort);
    assert(!results().includes("undefined"));
    assert.equal((results().match(/aria-sort="(?:ascending|descending)"/g) || []).length, 1, sort);
    assert(results().includes(`aria-sort="${dir === 1 ? "ascending" : "descending"}"`));
    assert.deepEqual(rowIds(), expectedIds({ sort, dir }), sort);
    if (sort !== "visits") {
      const link = "#rank=" + sort + (dir === 1 ? "" : "&asc=0");
      assert.equal(ctx.location.hash, link);
      ctx.window.hashchange();
      ranking(sort, dir, link);
    }
  }
}
elements.home.onclick();
elements.method.onclick();
assert(elements.panel.innerHTML.includes("About the rankings"));
elements.dismiss.onclick();
assert(!elements.dialog.open);
for (const w of worlds) {
  ctx.document.click({
    target: { closest: () => ({ tagName: "BUTTON", dataset: { open: w.id } }) },
  });
  assert(elements.dialog.open);
  const page = elements.panel.innerHTML;
  assert(!page.includes("undefined") && !page.includes("[object Object]"), w.name);
  assert(page.includes('id="panelTitle"'));
  assert.doesNotMatch(page, /[·•—]/);
  assert(!page.includes("data-save="), w.name);
  assert.equal(page.includes("Creator unconfirmed"), !w.maker);
  assert(page.includes(w.url.replaceAll("&", "&amp;")), w.name);
  assert(page.includes(w.evidence.url), w.name);
  assert.equal(/(?:model|tool|build) credit/i.test(page), !!models.label(w), w.name);
  assert.equal(/The model was not specified/.test(page), !!models.inferred(w).length, w.name);
  if (models.label(w)) assert(page.includes(models.source(w).replaceAll("&", "&amp;")), w.name);
  if (w.modelCredit==="content") assert(page.includes("Content only") && page.includes(w.modelNote),w.name);
  if (w.model === "Grok Build") assert(page.includes("Grok Build is grouped under Grok"), w.name);
  if (w.model === "ChatGPT") assert(page.includes("ChatGPT is grouped under GPT") && !page.includes("Codex is grouped"), w.name);
  if (w.modelCredit && typeof w.modelCredit === "object") assert(page.includes(models.label(w)), w.name);
  if (w.modelCredit==="reported") assert(page.includes("Reported by a third party"),w.name);
  assert.equal(page.includes(`data-live="${w.id}"`), enabled.some((game) => game.id === w.id));
  if (w.license) assert(page.includes(w.license.url) && page.includes(w.license.spdx + " license"));
  assert.equal(page.includes("<h3>Open source</h3>"), !!w.license);
  assert.equal(page.includes("could not be verified"), !!w.unconfirmed);
  if (w.signals?.["Neon Gamewall"]) assert(page.includes("Arcade visits"));
  if (w.signals?.VibeGameBox) assert(page.includes("VibeGameBox"));
  if (w.name === "Lagos Life") assert(page.includes("across 3 cities"));
  if (w.name === "Swingverse")
    assert(page.includes("Unique devices") && !page.includes("500,000 players"));
  elements.dismiss.onclick();
}
console.log(
  `Passed unit tests for the HTML of all ${N} detail panels, source credits, search, zero results, sort controls and both layouts.`,
);
for (const [id, b] of Object.entries(pics)) {
  assert(worlds.some((w) => w.id === id));
  checkWebP(b, id);
}
console.log(Object.keys(pics).length, "preview image headers and lengths validated");

// Exercise the same links that appear in the README.
ctx.location.hash = "#q=Golden+Gate+Bridge";
evaluate("readSearchLink()");
assert.equal(elements.q.value, "Golden Gate Bridge");
assert(results().includes("Road Zipper"));
assert(results().includes("Bay Pilot"));
selectModel("claude");
assert(!results().includes("Road Zipper") && !results().includes("Bay Pilot"));
selectModel("gpt");
assert(results().includes("Road Zipper") && results().includes("Bay Pilot"));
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
elements.home.onclick();
assert.equal(ctx.location.hash, "");
assert.equal(mem.get("worldindex.saved.1"), JSON.stringify(data.featured));
console.log("Shared links, model filters and legacy storage preservation passed.");
assert.deepEqual(run({ q: "multiplayer" }).rows, run({ multiple: true }).rows);
const touchTokyo = run({ q: "Tokyo", sort: "phone", device: "touch" }).rows;
assert(touchTokyo.length && touchTokyo.every((w) => w.phone === "touch"));
elements.home.onclick();
elements.openSource.onclick();
assert.equal(ctx.location.hash, "#open=1");
assert.equal(elements.count.textContent, String(summary.openSource));
elements.q.input({ target: { value: "london biek" } });
assert.equal(ctx.location.hash, "#q=london+biek&open=1");
assert.equal(evaluate("state.sort"), "relevance");
assert.match(elements.correction.textContent, /london bike/);
elements.correction.onclick();
assert.equal(elements.q.value, "london bike");
assert(elements.correction.hidden);
evaluate("readSearchLink()");
assert.equal(elements.openSource.attrs["aria-pressed"], "true");
assert(results().includes("Boris Bikes"));
clickSort("model");
elements.q.input({ target: { value: "london" } });
assert.equal(evaluate("state.sort"), "model");
elements.openSource.onclick();
assert.equal(elements.openSource.attrs["aria-pressed"], "false");
assert.equal(new URLSearchParams(ctx.location.hash.slice(1)).get("q"), "london");
console.log("Search correction, active sort, multiplayer search and device ordering passed.");

// The map counts settings, once per listing, without borrowing countries from
// ambiguous names or treating matches in the search text as additional pins.
const Places = require("../src/places.js");
const MapView = require("../src/map.js");
const geo = Places.groups(worlds);
assert.equal(geo.places.length, 510);
assert.equal(geo.unmapped.length, 256);
assert.equal(new Set(geo.places.map((p) => p.id)).size, geo.places.length);
assert.deepEqual(
  geo.places.slice(0, 4).map((p) => [p.id, p.worlds.length]),
  [["new-york-city",26],["san-francisco",22],["tokyo",13],["london",12]],
);
assert(geo.unmapped.some((w) => w.name === "CamWalk"));
assert.equal(new Set([...geo.unmapped, ...geo.places.flatMap((p) => p.worlds)]).size, N);
for (const p of geo.places) {
  assert.match(p.id, /^[a-z0-9-]+$/);
  assert(MapView.project(p).every((v) => v >= 0 && v <= 1));
  for (const w of p.worlds)
    assert.deepEqual(MapView.project(Places.groups([w]).places[0]), MapView.project(p));
}
assert.match(read("assets/continents.svg"), /viewBox="0 0 3600 1460"/);
assert(read("src/map.css").includes("#planet"));
elements.home.onclick();
const resultsBeforeMap = elements.results.innerHTML;
let mapRebuilds = 0;
Object.defineProperty(elements.results, "innerHTML", {
  configurable: true,
  get() { return resultsBeforeMap; },
  set() { mapRebuilds++; },
});
elements.mapToggle.onclick();
assert.equal(mapRebuilds, 0, "opening the map must preserve the catalog DOM");
Object.defineProperty(elements.results, "innerHTML", {value: resultsBeforeMap, writable: true});
assert.equal(ctx.location.hash, "#map");
assert(elements.featured.hidden && !elements.worldMap.hidden);
assert.equal(elements.mapTotals.textContent, "882 of 1138 worlds mapped across 510 places");
assert.equal(elements.mapToggle.attrs["aria-pressed"], "true");
assert.equal(elements.unplaced.textContent, "256 unmapped");
const choosePlace = (place) =>
  elements.worldMap.click({
    detail: 1,
    target: { closest: () => ({ dataset: { place } }) },
  });
choosePlace("san-francisco");
assert.equal(ctx.location.hash, "#map=san-francisco");
assert.doesNotMatch(elements.mapFocus.innerHTML + elements.mapItems.innerHTML, /[·•—]/);
assert.equal((elements.mapItems.innerHTML.match(/class="mapWorld"/g) || []).length, 22);
for (const w of geo.places.find((p) => p.id === "san-francisco").worlds) {
  const playable = enabled.some((game) => game.id === w.id);
  assert.equal(elements.mapItems.innerHTML.includes(`data-live="${w.id}"`), playable);
  if (!playable) assert(elements.mapItems.innerHTML.includes(w.url.replaceAll("&", "&amp;")));
}
assert.match(elements.mapItems.innerHTML, /target="_blank" rel="noopener noreferrer"/);
ctx.location.hash = "#map=new-york-city";
ctx.window.hashchange();
assert.match(elements.mapFocus.innerHTML, /New York City/);
assert.equal((elements.mapItems.innerHTML.match(/class="mapWorld"/g) || []).length, 26);
choosePlace("");
elements.unplaced.onclick({ detail: 1 });
assert.match(elements.mapItems.innerHTML, /CamWalk/);
assert.equal(ctx.location.hash, "#map=other");
elements.q.input({ target: { value: "london" } });
assert.equal(ctx.location.hash, "#map&q=london");
assert.match(elements.mapItems.innerHTML, /data-place="london"/);
elements.openSource.onclick();
assert.equal(ctx.location.hash, "#map&q=london&open=1");
assert(elements.mapTotals.textContent.includes("of " + elements.count.textContent + " "));
selectModel("claude");
assert.equal(ctx.location.hash, "#map&q=london&open=1&model=claude");
ctx.window.hashchange();
assert(elements.mapItems.innerHTML.includes('data-place="london"'));
assert(elements.mapTotals.textContent.includes("of " + elements.count.textContent + " "));
elements.home.onclick();
assert.equal(ctx.location.hash, "");
ctx.location.hash = "#map=missing";
ctx.window.hashchange();
assert.equal(ctx.location.hash, "#map");
choosePlace("san-francisco");
const escapeMap = () =>
  ctx.document.keydown({ key: "Escape", target: ctx.document.body, preventDefault() {} });
escapeMap();
assert.equal(ctx.location.hash, "#map");
escapeMap();
assert.equal(ctx.location.hash, "");
assert(!elements.featured.hidden && elements.worldMap.hidden);
console.log("Map settings, pins, filters, shared places and Escape passed.");

// Opening a shared tour must not leave a fragment that breaks later queries.
ctx.location.hash = "#play";
checkLaunch(ctx.window.hashchange);
assert.equal(ctx.location.hash, "");

// Activity should describe a completed search once, without reporting input
// strings, source links or every keystroke.
elements.home.onclick();
const reports = [],
  timers = new Map();
let clock = 0;
ctx.setTimeout = (callback) => {
  timers.set(++clock, callback);
  return clock;
};
ctx.clearTimeout = (id) => timers.delete(id);
ctx.window.TourStats = {
  search: (...args) => reports.push(["search", ...args]),
  open: (id) => reports.push(["open", id]),
};
const follow = (url) =>
  ctx.document.click({
    target: { closest: () => ({ tagName: "A", dataset: {}, getAttribute: () => url }) },
  });
const typeSearch = (value) => elements.q.input({ target: { value } });
typeSearch("Boris");
typeSearch("Boris Bikes");
assert.equal(timers.size, 1);
const bike = orig.find((w) => w.name === "Boris Bikes");
follow(bike.url);
assert.deepEqual(reports, [
  ["search", Number(elements.count.textContent), false],
  ["open", bike.id],
]);
assert.equal(timers.size, 0);
follow("https://example.org/?s=private");
typeSearch("unfindablebeepboopxyz");
for (const timer of timers.values()) timer();
assert.deepEqual(reports.pop(), ["search", 0, false]);
typeSearch("private");
typeSearch("");
assert.equal(timers.size, 0);
typeSearch("private");
elements.home.onclick();
assert.equal(timers.size, 0);
assert.equal(reports.length, 2);
console.log("Search debounce, early launch, cancelled search and outbound link attribution passed.");

// A creator page or third-party forum thread must stay bound to the reviewed
// game. The same domain cannot establish a new project's attribution.
const bound = orig.filter(w => /^(?:https:\/\/(?:synk\.today|xaplore\.itch\.io|wasd\.fly|www\.authorjameseldridge\.com|www\.reddit\.com)\/)/.test(w.evidence.url));
assert.equal(bound.length, 9);
for (const w of bound) {
  assert.equal(evidence(w), w.evidence.kind);
  for (const change of [{ id: "000000000000" }, { maker: "Other" }, { name: "Another game" },
    { url: w.url + "moved" }]) assert.throws(() => evidence({ ...w, ...change }));
  const other = w.evidence.url + "other";
  assert.throws(() => evidence({ ...w, sources: [...w.sources, other],
    post: w.post && other, evidence: { ...w.evidence, url: other } }));
}
for (const [id, country] of [["cambridge", "United States"], ["cambridge-uk", "United Kingdom"]]) {
  const place = geo.places.find(p => p.id === id);
  assert.equal(place.country, country);
  assert.equal(Places.groups(place.worlds).places[0].id, id);
}
const latest = orig.filter(w => w.added === data.latest);
assert.equal(latest.length, 5);
assert.equal(orig.find(w => w.name === "Sunwind").id, "a7597db7f759");
assert.equal(orig.find(w => w.name === "IRON MAW").url, "https://iron-maw.vercel.app/?track=frost");
assert(latest.every(w => w.summary && w.maker && w.evidence && w.checked));
assert.equal(new Set(orig.map(w => new URL(w.url).href)).size, N);
console.log("Latest catalog entries, scoped source checks and both Cambridge links passed.");

// Each submitted post, launch and title resolves to the same stable world.
for (const [id, status] of [
  ["5b0778c13b03","2137169254067965989"],
  ["d18b01a5519a","2136481102969618872"],
  ["d3c11fdd493d","2137278812413206765"],
  ["5008557e3f8b","2136477002526011821"],
  ["a1c7df2d4afc","2136638802605343167"],
  ["77261e753aaa","2136720830235361541"],
  ["7b0d59aed1b4","2137053211634921813"],
  ["581f74d3f631","2136818149823828038"],
  ["5bbfcce0c351","2137184563470168302"],
  ["c50070c28ecf","2136757532991598825"],
  ["11d1db505540","2137173662554026478"],
  ["13fe8cd55dbd","2137214499513917593"],
  ["e1aa32ca10ed","2137058397446906044"],
  ["e47ebf8f04ed","2137245136199299261"],
  ["50b9a7c1a680","2137232069067776314"],
  ["743f723ec069","2137002722973171827"],
  ["630f6f245fd2","2137155506187952407"],
  ["bc8d6705e28c","2137209697837134271"],
  ["901e8ac1ff90","2137495909508558906"],
  ["863dd66df377","2137290510171537578"],
  ["d9048668401b","2137580914502684880"],
  ["898595f3a873","2137152995611869535"],
  ["8e049b226deb","2137130755260289415"],
  ["c00dc1b7f603","2136873907995148299"],
  ["51c53c2b8aef","2137509490672992524"],
  ["4a476d89319a","2137677836668612673"],
  ["d8561311312d","2137739515984744853"],
  ["4017b0c36d32","2137609375770714197"],
  ["4e8339b917d3","2137590241011634329"],
  ["00d0bfcc78f2","2137334612825436258"],
  ["f349517df23e","2137476718332141783"],
  ["c723a3ec19bf","2137673144437526997"],
  ["683d22baa6a5","2137102578684964935"],
  ["88ddf7dde433","2137763227794624909"],
  ["734124fc686d","2137498034741420092"],
  ["c72144138b0d","2137784019005898910"],
  ["c9a831d3cbda","2136938453267066948"],
  ["56a0d55a4e95","2137638354778779838"],
  ["3ff180d1be50","2137634816069652764"],
  ["c3923b647493","2136925867653959919"],
  ["a2d15e6162ac","2137681059793780877"],
  ["dc5f2cb7f15c","2137717495507132764"],
  ["50a9f9d8be83","2137789742272110666"],
  ["cf01ed3fa3aa","2137023434551115813"],
  ["e08cdbddf565","2137675024035111009"],
  ["65c1afaa7db5","2137711946187055234"],
  ["42bf3007f5c6","2137681862512324833"],
  ["de677b9a5ff0","2137719211715666226"],
  ["99f5db9723a4","2137671725211087276"],
  ["0aef835d5dfe","2137750268200775942"],
  ["4e5c47f00860","2137684271816999135"],
  ["318ffb9b617a","2137647678288998643"],
  ["df5d1c5ef625","2137729000009244745"],
  ["c7618a2b773d","2137763632129978629"],
  ["570112918c17","2137781774369591659"],
  ["029fa314e428","2137721877258989643"],
  ["e312de5f508b","2137761390660125049"],
  ["559f809683e0","2137731526691627265"],
  ["c80d062dc32f","2137680966563090801"],
  ["37992d4a3300","2137680613742379403"],
  ["3b21388ef2ba","2137667761920725339"],
  ["348b6df1bb99","2137753098219299151"],
  ["4e1b54bd1ed4","2137748611438162164"],
  ["27e76e581a25","2137772276036546629"],
  ["d44f81fda3a4","2137784680388976703"],
  ["b6fd8c497a58","2137727191148527654"],
  ["57d6ad0399ab","2137792534906826909"],
  ["a71fea7951ea","2137693749920903670"],
  ["171fc73a56d6","2137533775915725279"],
  ["9ddbbce140a7","2137091342950125634"],
  ["c308d009fc00","2137505087778120138"],
  ["a392047e1363","2137483754432258426"],
  ["c11e85af7e8a","2137203694420766735"],
  ["76adf7d9758a","2137231732944392269"],
  ["ab6c6cd00659","2137261596833665385"],
  ["146708fa4cd1","2137232249569280350"],
  ["4894aea67046","2137837840578830344"],
  ["912fedae7c5e","2137707171622379788"],
  ["b4b2fe8d7757","2134012526132179212"],
  ["c25f64856258","2136574521075441679"],
  ["da5b76b72676","2137419174465200637"],
]) {
  const w = worlds.find(row => row.id === id);
  assert(w?.post.endsWith("/status/" + status), id);
  for (const q of [w.url, w.post, w.name])
    assert(run({ q, sort: "relevance" }).rows.includes(w), q);
}

for (const q of ["@_dlazaro", "Alhambra digital twin", "https://alhambra.lazaroes.com/"])
  assert(run({ q, sort: "relevance" }).rows.some(w => w.id === "4a476d89319a"), q);

for (const q of ["Birdwatching at Pallikaranai Marsh", "First Light", "venkatchm"])
  assert(run({ q, sort: "relevance" }).rows.some(w => w.id === "c25f64856258"), q);

for (const q of ["One Bowl", "Todd Goldberg", "toddgoldberg", "Amayo", "ramen"])
  assert(run({ q, sort: "relevance" }).rows.some(w => w.id === "d8561311312d"), q);

for (const q of ["Hogwarts Castle", "Diego Cabezas", "diegocabezas01", "Harry Potter"])
  assert(run({ q, sort: "relevance" }).rows.some(w => w.id === "171fc73a56d6"), q);

for (const [q, id] of [["Shinjuku", "9ddbbce140a7"], ["ぴた氷", "a392047e1363"], ["ironcarbs", "4894aea67046"], ["OKADEN", "c11e85af7e8a"], ["Mong Kok", "76adf7d9758a"]])
  assert(run({ q, sort: "relevance" }).rows.some(w => w.id === id), q);

// A source snapshot maps to one catalog ID per entry, including URL aliases.
{
  const {records} = require("../review/roam-here.json");
  const ids = new Set([...orig, ...require("../src/hosted-list.js")].map(w=>w.id));
  const dest = Object.values(records).map(([id]) => id);
  assert.equal(dest.length, 724);
  assert.equal(new Set(dest).size, dest.length);
  assert(dest.every(id => ids.has(id)));
  const listings = orig.filter(w=>w.evidence.kind==="directory");
  assert.equal(listings.length, 465);
  const sample = listings[0];
  for(const override of [{id:licensed.id},{name:"Different"},{maker:"Other"},{url:licensed.url},
    {license:licensed.license},{evidence:listings[1].evidence,sources:listings[1].sources}])
    assert.throws(() => evidence({...sample,...override}));
}

// Verify the built public catalog as well as the private review inventory.
{
  const files = require("../scripts/world-export.cjs").publicFiles();
  const exported = path => JSON.parse(files.get(path).slice(files.get(path).indexOf(" = ") + 3).trim().slice(0,-1));
  const published = exported("data/catalog.js").worlds;
  const picks = exported("src/tour-picks.js");
  const launches = exported("src/hosted-list.js");
  const passes = exported("src/device-passes.js");
  const ravine = published.find(w => w.id === "396661983eb0");
  assert.equal(ravine.url, "https://ravine.diffusion-0070.chatgpt.site/");
  assert.equal(ravine.phone, "desktop");
  assert.equal(ravine.license.spdx, "MIT");
  assert.equal(launches.some(w => w.id === ravine.id && w.hostedUrl === ravine.url), false);
  for (const profile of ["desktop", "touch"]) {
    assert(!picks[profile].includes(ravine.id));
    assert(!passes[profile][ravine.id]);
  }
  for (const [id, profiles, creatorPosts, verified=profiles] of [
    ["691b916e613f",[],undefined,["desktop","touch"]],
    ["f72262f5abbf",[],undefined,["desktop","touch"]],
    ["4ddb0d2cacfe",[],undefined,["desktop","touch"]],
    ["07066da3db99",[],["https://x.com/vladasanadev/status/2135707728354185355"],["desktop","touch"]],
    ["ca0347100df9",[],["https://x.com/badatalalala/status/2135424985128980805"],["desktop","touch"]],
    ["6e89c2c8b83a",[],["https://x.com/Bharathi19145/status/2136165456126017670"],["desktop","touch"]],
    ["c2a28b8b642f",[],["https://x.com/LinhuaZhouappx/status/2135257077077426354"],["desktop","touch"]],
    ["3568b4caba24",[],["https://x.com/sometimesfunc/status/2115479118888444187"],["desktop","touch"]],
    ["a043cc9692f4",[],undefined,["desktop","touch"]],
    ["f456a3aa619b",[],undefined,["desktop","touch"]],
    ["eed526fb5601",[],undefined,["desktop","touch"]],
    ["b5185cedc086",[],undefined,["desktop","touch"]],
    ["7d22b5252f1c",[],undefined,["desktop","touch"]],
    ["585205411d2a",[],undefined,["desktop","touch"]],
    ["ba5c3ff1aec0",[],undefined,["desktop","touch"]],
    ["1b0c9ed4a7ee",[],undefined,["desktop","touch"]],
    ["0bb31bfc7cbe",[],undefined,["desktop","touch"]],
    ["8b5f346be712",[],undefined,["desktop","touch"]],
    ["d4370735a085",[],undefined,["desktop","touch"]],
    ["89fd306719c3",[],undefined,["desktop","touch"]],
    ["e03a13043e50",[],undefined,["desktop","touch"]],
    ["0e9421702792",[],undefined,["desktop","touch"]],
    ["213a3ab00792",[],undefined,["desktop","touch"]],
    ["f05f23e2523c",[],undefined,["desktop","touch"]],
    ["a52eb576c5a6",[],["https://x.com/gnotnuk/status/2135833765180264732"],["desktop","touch"]],
    ["d6f4f07a7f00",[],undefined,["desktop","touch"]],
    ["46c49cbf5e29",[],undefined,["desktop","touch"]],
    ["900e2bbf3d11",[],undefined,["desktop","touch"]],
    ["019be3908e13",[],["https://x.com/drcollect/status/2136120322961056133"],["desktop","touch"]],
    ["1a3dce7d4e6b",[],undefined,["desktop","touch"]],
    ["690c0019ca0d",[],undefined,["desktop","touch"]],
    ["d7c20c8979bf",[],undefined,["desktop","touch"]],
    ["2c97f431262d",[],undefined,["desktop","touch"]],
    ["47a04973eed3",[],["https://x.com/0xnickonchain/status/2135631146042237223"],["desktop","touch"]],
    ["07d8dcdd5597",[],undefined,["desktop","touch"]],
    ["9fa5655446b9",[],undefined,["desktop","touch"]],
    ["ed5093f09a0a",[],undefined,["desktop","touch"]],
    ["57ba90a091bd",[],undefined,["desktop","touch"]],
    ["8d77a1766df4",[],undefined,["desktop","touch"]],
    ["a3ea7d30007e",[],undefined,["desktop","touch"]],
    ["180c23845367",[],["https://x.com/evanbuilds68/status/2136089128882352142"],["desktop","touch"]],
    ["32d32f46ab24",[],undefined,["desktop","touch"]],
    ["573960fb81d5",[],undefined,["desktop","touch"]],
    ["8050a77c7a3c",[],undefined,["desktop","touch"]],
    ["64508cc949ba",[],undefined,["desktop","touch"]],
    ["731ce3ee2e1d",[],undefined,["desktop","touch"]],
    ["ef0cb26f7dcc",[],undefined,["desktop","touch"]],
    ["d5c6380281f6",[],undefined,["desktop","touch"]],
    ["bb877a4c3ee2",[],undefined,["desktop","touch"]],
    ["8724d18e9b56",[],undefined,["desktop","touch"]],
    ["0136931156ce",[],undefined,["desktop","touch"]],
    ["ad70c660a956",[],undefined,["desktop","touch"]],
    ["5b78854f7917",[],undefined,["desktop","touch"]],
    ["965f971ca369",[],["https://x.com/snowmaker/status/2135866766647754858"],["desktop","touch"]],
    ["8937f5d24ac7",[],undefined,["desktop","touch"]],
    ["488369d3010c",[],undefined,["desktop","touch"]],
    ["af91987f18bc",[],undefined,["desktop","touch"]],
    ["dd1694cb0a91",[],undefined,["desktop","touch"]],
    ["97a099b77dba",[],undefined,["desktop","touch"]],
    ["7d54fcf29953",[],undefined,["desktop","touch"]],
    ["b609652b270b",[],undefined,["desktop","touch"]],
    ["8090e478d1f0",[],undefined,["desktop","touch"]],
    ["28811cec5e85",[],undefined,["desktop","touch"]],
    ["dc131073f600",[],undefined,["desktop","touch"]],
    ["2d3f5b51e71e",[],undefined,["desktop","touch"]],
    ["ff065df8b1c4",[],undefined,["desktop","touch"]],
    ["747b97c5450e",[],undefined,["desktop","touch"]],
    ["ae258cae30af",[],undefined,["desktop","touch"]],
    ["c7f704f99b03",[],["https://x.com/BlurSpline/status/2114222434425745531"],["desktop","touch"]],
    ["52d4ba3b77e4",[],["https://x.com/biko8/status/2114815921403695196","https://x.com/biko8/status/2122778315404836981"],["desktop","touch"]],
    ["7f91fc2258a0",[],undefined,["desktop","touch"]],
    ["bf17b66f68ad",[],["https://x.com/unable0_/status/2113784642406842438"],["desktop","touch"]],
    ["8d519dad6689",[],undefined,["desktop","touch"]],
    ["912ed45ae605",[],undefined,["desktop","touch"]],
    ["45ff74504cdf",[],["https://x.com/jeantimex/status/2106535398990377126"],["desktop","touch"]],
    ["09ba466537a1",[],["https://x.com/heynmodi/status/2137875239321075992"],["desktop","touch"]],
    ["ff759acc25cf",[],["https://x.com/snowmaker/status/2135866764143816881"],["desktop","touch"]],
    ["bce6ef71780f",[],["https://x.com/benevenuto/status/2136786496879292868"],["desktop","touch"]],
    ["dd9828a37dc7",[],undefined,["desktop","touch"]],
    ["dbb33c4d86ac",[],undefined,["desktop","touch"]],
    ["9b7ff359d8b0",[],undefined,["desktop","touch"]],
    ["c24c0c2aa014",[],undefined,["desktop","touch"]],
    ["b8b98973193b",[],["https://x.com/marcus_s_deng/status/2125124884946919550"],["desktop","touch"]],
    ["8ad533607cde",[],undefined,["desktop","touch"]],
    ["f8408d2cb612",[],["https://x.com/TamJohn20765624/status/2131986449931338227"],["desktop","touch"]],
    ["1972c896e01a",[],["https://x.com/realsimontian/status/2052897007707308144"],["desktop","touch"]],
    ["7d7d0ddbc003",[],["https://x.com/meeunier/status/2136637715630415911"],["desktop","touch"]],
    ["d47d13fbdba6",[],undefined,["desktop","touch"]],
    ["0130fef727a6",[],["https://x.com/MaximilianJani/status/2136856729216541172"],["desktop","touch"]],
    ["2bd5bcb02224",[],["https://x.com/almeria3d/status/2136756472101097666"],["desktop","touch"]],
    ["86f7bc25fd5c",[],undefined,["desktop","touch"]],
    ["75236713bbc8",[],undefined,["desktop","touch"]],
    ["e85349608f5d",[],["https://x.com/jonathanroizin/status/2135738434744660329"],["desktop","touch"]],
    ["7e6d76b45638",[],undefined,["desktop","touch"]],
    ["b6c9dd5f47de",[],undefined,["desktop","touch"]],
    ["c62beee7e0c1",[],undefined,["desktop","touch"]],
    ["f53b6b2ec5f7",[],undefined,["desktop","touch"]],
    ["89b299de032a",[],undefined,["desktop","touch"]],
    ["e387c2eff69a",[],undefined,["desktop","touch"]],
    ["44cae64964d4",[],undefined,["desktop","touch"]],
    ["8db998063647",[],undefined,["desktop","touch"]],
    ["8a5f8c85ce3c",[],["https://x.com/nirmalp07/status/2136190854264205633"],["desktop","touch"]],
    ["fbd49154a2b5",[],undefined,["desktop","touch"]],
    ["0c1a0c087bab",[],undefined,["desktop","touch"]],
    ["87649746febe",[],["https://x.com/ParthThaker15/status/2136559385887572244"],["desktop","touch"]],
    ["3cc9ef5da8bd",[],undefined,["desktop","touch"]],
    ["b6366e7abcc4",[],["https://x.com/MarrecoPL/status/2136194773136646470"],["desktop","touch"]],
    ["fdf28d0917da",[],undefined,["desktop","touch"]],
    ["68f4cde5d304",[],undefined,["desktop","touch"]],
    ["5fc8525e1780",[],undefined,["desktop","touch"]],
    ["4983bb542bfc",[],undefined,["desktop","touch"]],
    ["1a84ef8e9fa7",[],["https://x.com/TheLetterEffe/status/2137905847875285303"],["desktop","touch"]],
    ["03bc21bafb21",[],["https://x.com/aayush098763/status/2136141701148516378"],["desktop","touch"]],
    ["a89d3d475979",[],undefined,["desktop","touch"]],
    ["83bfcde5018c",[],undefined,["desktop","touch"]],
    ["2bbf1ff0e0e6",[],["https://x.com/wnsduq67/status/2128293459966447739"],["desktop","touch"]],
    ["be3c100ded72",[],undefined,["desktop","touch"]],
    ["a5094e0be882",[],["https://x.com/Chrisondesk/status/2136061008049569982"],["desktop","touch"]],
    ["3bb16d096a54",[],undefined,["desktop","touch"]],
    ["75e358710e45",[],undefined,["desktop","touch"]],
    ["027229df71a6",[],undefined,["desktop","touch"]],
    ["3cf22bb1f6b0",[],undefined,["desktop","touch"]],
    ["d3286bef41ff",[],["https://x.com/norio/status/2131707015533871262"],["desktop","touch"]],
    ["a244b037aa6e",[],undefined,["desktop","touch"]],
    ["5a7bf1eb690e",[],undefined,["desktop","touch"]],
    ["c8bff650dcd7",[],["https://x.com/DigitaliON/status/2133643819069608301"],["desktop","touch"]],
    ["5f775c78fd1d",[],undefined,["desktop"]],
    ["ee02e6858322",[],undefined,["desktop","touch"]],
    ["df5756ce934a",[],undefined,["desktop","touch"]],
    ["e1aa32ca10ed",["desktop","touch"]],
    ["e47ebf8f04ed",[]],
    ["50b9a7c1a680",["desktop","touch"]],
    ["743f723ec069",[]],
    ["630f6f245fd2",[]],
    ["bc8d6705e28c",["desktop"]],
    ["901e8ac1ff90",[]],
    ["863dd66df377",[]],
    ["d9048668401b",["desktop","touch"]],
    ["898595f3a873",[]],
    ["8e049b226deb",[]],
    ["c00dc1b7f603",[]],
    ["51c53c2b8aef",[]],
    ["4a476d89319a",["desktop"]],
    ["d8561311312d",["desktop","touch"]],
    ["4017b0c36d32",[]],
    ["4e8339b917d3",[]],
    ["00d0bfcc78f2",[]],
    ["f349517df23e",[]],
    ["c723a3ec19bf",["touch"]],
    ["683d22baa6a5",[]],
    ["88ddf7dde433",[]],
    ["734124fc686d",[]],
    ["c72144138b0d",[]],
    ["772975216452",[]],
    ["c9a831d3cbda",[]],
    ["56a0d55a4e95",[]],
    ["3ff180d1be50",[]],
    ["c3923b647493",[]],
    ["a2d15e6162ac",[]],
    ["dc5f2cb7f15c",[]],
    ["50a9f9d8be83",[]],
    ["cf01ed3fa3aa",[]],
    ["e08cdbddf565",[]],
    ["65c1afaa7db5",[]],
    ["42bf3007f5c6",[],undefined,["desktop","touch"]],
    ["de677b9a5ff0",[]],
    ["99f5db9723a4",[]],
    ["0aef835d5dfe",[]],
    ["4e5c47f00860",[],undefined,["desktop","touch"]],
    ["318ffb9b617a",[]],
    ["df5d1c5ef625",[]],
    ["c7618a2b773d",[]],
    ["570112918c17",[]],
    ["029fa314e428",[]],
    ["e312de5f508b",[]],
    ["559f809683e0",[]],
    ["c80d062dc32f",["desktop"]],
    ["37992d4a3300",[],undefined,["desktop","touch"]],
    ["3b21388ef2ba",[]],
    ["348b6df1bb99",[]],
    ["4e1b54bd1ed4",[],undefined,["desktop","touch"]],
    ["27e76e581a25",[]],
    ["d44f81fda3a4",[]],
    ["b6fd8c497a58",[]],
    ["57d6ad0399ab",[]],
    ["a71fea7951ea",[]],
    ["171fc73a56d6",[]],
    ["b3b385d7805b",["desktop","touch"]],
    ["c143d7b5b738",["desktop","touch"]],
    ["1a989ce900b1",["desktop","touch"]],
    ["90e7727538c5",["desktop","touch"]],
    ["3777a86a4851",["desktop","touch"]],
    ["8623c32a6711",["desktop","touch"]],
    ["af7e8862df80",["desktop","touch"]],
    ["34f5c2586c04",["desktop"]],
    ["50ca39ab9498",["desktop","touch"]],
    ["c0846fea469f",["desktop"]],
    ["1273fdf59bda",["desktop"]],
    ["10cdd70d9550",["desktop"],["https://x.com/mikenevermiss/status/2121900977959612500"]],
    ["d06d4ce433ac",["desktop"]],
    ["c33562c1a9c8",["touch"],undefined,["desktop","touch"]],
    ["3290afd0958f",["desktop","touch"]],
    ["1d1260b9b2aa",["desktop","touch"]],
    ["06224794d90c",["desktop","touch"]],
    ["f03510560e17",["touch"]],
    ["e5e9f55d99c4",["desktop"]],
    ["b1eca3d7136c",["desktop","touch"]],
    ["dd515f07fc98",["desktop","touch"]],
    ["bc2867ed3a0e",["desktop","touch"]],
    ["7c9a27a28126",["desktop"]],
    ["b066723d8338",["desktop","touch"]],
    ["b7ebb75b9f8f",["desktop","touch"]],
    ["631f8e479260",["desktop","touch"]],
    ["d29ea26dba42",["desktop"]],
    ["0ec8fb0908ee",["touch"]],
    ["54e0171a71fd",["desktop","touch"]],
    ["eabb2d1d690c",["desktop","touch"]],
    ["04e00bda8966",["desktop","touch"]],
    ["7fd3ccdb4a92",["desktop","touch"]],
    ["3776987bd2b9",["desktop"]],
    ["90b15327a560",["desktop","touch"]],
    ["a1438bc4bc5b",["desktop"]],
    ["a0090068dcd7",["desktop","touch"]],
    ["dba32b26fefc",["desktop","touch"]],
    ["d63eca7eee05",["desktop","touch"]],
    ["fc8b35cb0edf",["desktop","touch"]],
    ["85d29b2ee48b",["desktop","touch"]],
    ["c6b3b8e1337e",["touch"]],
    ["14e9bb029f48",["desktop","touch"]],
    ["5f58be93c141",["desktop","touch"]],
    ["113fcd08e927",["desktop"]],
    ["fc4b78fb8920",["desktop","touch"]],
    ["c465818e4609",["desktop"]],
    ["8871cc0e330a",["touch"]],
    ["0d2d952fc1f9",["desktop","touch"]],
    ["cecccaea3079",["desktop","touch"]],
    ["b23a6d161a3a",["desktop"]],
    ["18370ca6e345",["desktop","touch"]],
    ["80a14c9eb39b",["desktop"]],
    ["bc7c03f3f9d2",["desktop","touch"]],
    ["83e3531ef5eb",["desktop"]],
    ["efa550e6dee2",["desktop"],["https://x.com/shubhgupta/status/2128197580937122063"]],
    ["5e3136b32bba",["desktop","touch"]],
    ["47ff09f0442e",["desktop","touch"]],
    ["97dc97e8cff8",["desktop"]],
    ["46b5cdc8ab6b",["desktop","touch"]],
    ["18ea9b967a8a",["desktop","touch"]],
    ["fba2249afa04",["desktop"]],
    ["080edda15132",["desktop","touch"],["https://x.com/Bro7388/status/2136450902080774455"]],
    ["c9926e956290",["desktop","touch"]],
    ["ec6880e188d6",["desktop","touch"]],
    ["01147744a9dc",["desktop","touch"]],
    ["bb792ee24656",["desktop","touch"]],
    ["9ddbbce140a7",[]],
    ["c308d009fc00",[]],
    ["a392047e1363",["desktop","touch"]],
    ["c11e85af7e8a",[]],
    ["76adf7d9758a",["desktop","touch"]],
    ["ab6c6cd00659",["touch"]],
    ["146708fa4cd1",[]],
    ["4894aea67046",[]],
    ["912fedae7c5e",[]],
    ["b4b2fe8d7757",["desktop","touch"]],
    ["960df9af5540",["desktop","touch"]],
    ["d3c17593b227",["desktop","touch"],["https://x.com/doctorartin/status/2137297563007246553"]],
    ["daae9152e80d",["desktop","touch"],["https://x.com/yasei_no_otoko/status/2136771274382979485"]],
    ["22bbb999fca2",["touch"],[
      "https://x.com/janag0uda/status/2133969947285946820",
      "https://x.com/janag0uda/status/2133969950163243403",
    ]],
    ["ca55b6416e9b",[]],
    ["7e7f7fd7681a",[]],
    ["c25f64856258",["desktop","touch"]],
    ["da5b76b72676",["desktop","touch"]],
  ]) {
    const item = orig.find(w => w.id === id);
    const expected = creatorPosts ? {...item, creatorPosts} : item;
    assert.deepEqual(published.filter(w => w.id === id), [expected]);
    assert.equal(launches.some(w => w.id === id && w.hostedUrl === item.url), verified.length > 0);
    for (const device of ["desktop","touch"]) {
      assert.equal(picks[device].includes(id), profiles.includes(device));
      assert.equal(passes[device][id] === "creator", verified.includes(device));
    }
  }
}
