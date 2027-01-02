"use strict";

// The review is manual. CI checks that the reviewed links travel with each entry.
const project = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/i;
const status = /^https:\/\/(?:x|twitter)\.com\/\w+\/status\/\d+$/;
const linkedIn = /^https:\/\/www\.linkedin\.com\/posts\/[\w-]+-activity-\d+-[\w-]+$/;
const showcase =
  /^https:\/\/(?:developers\.openai\.com\/showcase\/|astra-games\.ycombinator\.com\/g\/)[\w-]+\/?$/;
const acceptedLicenses = new Set(["MIT", "Apache-2.0", "GPL-3.0", "AGPL-3.0"]);

// A creator site or Reddit thread belongs to one reviewed project. A
// different game, author, URL or path on those hosts needs its own review.
const reviewed = new Map([
  ["4c720bde1589",["post","Luxembourg City in 3D","u/Background-Adagio143","https://luxembourgin3d.lu/","https://www.reddit.com/r/playmygame/comments/1yxbuqv/luxembourg_city_in_3d_free_browser_drive_and_race/"]],
  ["5da81328a78a",["showcase","UT Austin in 3D","Synk","https://synk.today/UT","https://synk.today/"]],
  ["a885dce02baf",["showcase","US Road Trip","Xaplore","https://us-road-trip.xaplore.dev/","https://xaplore.itch.io/us-road-trip"]],
  ["c3d1798965c1", ["showcase", "Fengyuan", "3-mmc", "https://opencities.dev/fengyuan", "https://opencities.dev/contributors/3-mmc/85"]],
  ["6935ed82df9d", ["showcase", "Pelagos", "WASD.fly (alexz006)", "https://pelagos.wasd.fly/?demo", "https://wasd.fly/pelagos/"]],
  ["a2c2ecb70bbe", ["post", "Voltane", "u/MacXou34", "https://playvoltane.com/", "https://www.reddit.com/r/threejs/comments/1ya6nc2/voltane_an_rc_racing_game_built_on_threejs_webgpu/"]],
  ["3b0cecf47eb1", ["showcase", "Paʻa the Eel: The Pacific Chronicles", "James Eldridge", "https://paa.authorjameseldridge.com/", "https://www.authorjameseldridge.com/"]],
  ["a549f4bad4f4", ["post", "Cinderwake", "u/Affectionate_Bid6719", "https://cinderwake.io/", "https://www.reddit.com/r/playmygame/comments/1xgzlto/game_title_cinderwake_a_free_survivorsstyle_arpg/"]],
  ["e6d305b251ab", ["post", "World Night Ride", "u/Zestyclose_Score4262", "https://world-night-ride.pages.dev/", "https://www.reddit.com/r/ClaudeAI/comments/1yt8zb4/i_built_a_browser_motorcycle_game_with_claude/"]],
  ["9bdb01baa255", ["post", "Santísima Trinidad", "u/bimbimejia93", "https://playtierrafirme.com/trinidad/", "https://www.reddit.com/r/aigamedev/comments/1yk4271/"]],
]);
function matchesProject(w, kind, source) {
  const expected = reviewed.get(w.id);
  return !!expected && expected[0] === kind && expected[1] === w.name &&
    expected[2] === w.maker && expected[3] === w.url && expected[4] === source;
}

// Roam Here records have independent provenance. They never count as
// creator reviews, open-source licenses or authorization to embed a game.
function directoryEntry(w, link) {
  const {source,records}=require("../review/roam-here.json");
  const base="https://github.com/ivo/roamhere/blob/"+source+"/worlds/";
  if(!link.startsWith(base)||!link.endsWith(".json")||w.license)return false;
  const key=link.slice(base.length,-5);
  if(!Object.hasOwn(records,key))return false;
  const [id,digest]=records[key];
  const fields=[w.id,w.url,w.name,w.maker,w.checked,w.post,w.repo];
  return w.id===id && digest===require("node:crypto").createHash("sha256")
    .update(JSON.stringify(fields)).digest("hex");
}

function evidence(w) {
  const fail = (why) => {
    throw Error((w.name || w.id) + " — " + why);
  };
  if (!w.maker?.trim() || w.unconfirmed || w.interstitial)
    fail("missing credit or uncertain launch");
  const { kind, url } = w.evidence || {};
  if (!url || !w.sources?.includes(url) || url === w.url) fail("missing public evidence");
  if (
    w.repo &&
    (!project.test(w.repo) || /\/zz85\/slop-cities$/i.test(w.repo) || !w.sources.includes(w.repo))
  )
    fail("expected project repository");
  if (w.post && ((!status.test(w.post) && !linkedIn.test(w.post) && !matchesProject(w, "post", w.post)) || !w.sources.includes(w.post)))
    fail("expected specific post");
  if (!(
    (kind === "directory" && directoryEntry(w, url)) ||
    (kind === "repo" && url === w.repo) ||
    (kind === "post" && url === w.post) ||
    (kind === "showcase" && (showcase.test(url) || matchesProject(w, "showcase", url)))
  ))
    fail("source does not match evidence");
  if (w.license) {
    const { spdx, url: file } = w.license;
    if (
      !w.repo ||
      !acceptedLicenses.has(spdx) ||
      !file?.startsWith(w.repo + "/blob/") ||
      !/\/(?:LICENSE(?:\.[\w]+)?|README\.md#L\d+)$/.test(file) ||
      new URL(file).pathname !== file.slice("https://github.com".length).split("#")[0]
    )
      fail("missing project code license");
  }
  return kind;
}

function audit(worlds) {
  const types = worlds.map(evidence);
  return {
    total: worlds.length,
    labels: new Set(worlds.map((w) => w.maker)).size,
    byEvidence: Object.fromEntries(
      ["repo", "post", "showcase", "directory"].map((kind) => [kind, types.filter((t) => t === kind).length]),
    ),
    withRepo: worlds.filter((w) => w.repo).length,
    withPost: worlds.filter((w) => w.post).length,
    withBoth: worlds.filter((w) => w.post && w.repo).length,
    openSource: worlds.filter((w) => w.license).length,
  };
}
module.exports = { audit, evidence };

if (require.main === module) {
  const file = require("node:path").join(__dirname, "..", "data", "catalog.js");
  const source = require("node:fs").readFileSync(file, "utf8");
  const { worlds } = JSON.parse(source.split("const catalog = ")[1].trim().replace(/;$/, ""));
  console.log(JSON.stringify(audit(worlds), null, 2));
}
