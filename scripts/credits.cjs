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
      ["repo", "post", "showcase"].map((kind) => [kind, types.filter((t) => t === kind).length]),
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
