"use strict";

// A link is a lead. The person sharing a world can be different from its author.
// Count the evidence people can inspect without inferring ownership from handles.
function evidence(world) {
  const links = [...world.sources, world.post].filter(Boolean).map((s) => new URL(s));
  const post = links.some(
    (u) => /^(x|twitter)\.com$/.test(u.hostname) && /^\/[^/]+\/status\/\d+/.test(u.pathname),
  );
  // Slop Cities is an index that lists multiple projects.
  const repo = links.some(
    (u) =>
      u.hostname === "github.com" &&
      /^\/[^/]+\/[^/]+\/?$/.test(u.pathname) &&
      !/^\/zz85\/slop-cities\/?$/.test(u.pathname),
  );
  return { post, repo };
}

function audit(worlds) {
  const rows = worlds.map((w) => ({ ...evidence(w), maker: w.maker }));
  const credited = rows.filter((w) => w.maker);
  const withLinks = credited.filter((w) => w.post || w.repo);
  return {
    total: worlds.length,
    credited: credited.length,
    labels: new Set(credited.map((w) => w.maker)).size,
    creditedWithLink: withLinks.length,
    withRepo: withLinks.filter((w) => w.repo).length,
    withPost: withLinks.filter((w) => w.post).length,
    withBoth: withLinks.filter((w) => w.post && w.repo).length,
    creditedFromOtherSources: credited.length - withLinks.length,
    missing: worlds.filter((w) => !w.maker).map((w) => w.name),
    unconfirmed: worlds.filter((w) => w.unconfirmed).length,
    intermediate: worlds.filter((w) => w.interstitial).length,
  };
}

module.exports = { audit, evidence };

if (require.main === module) {
  const file = require("node:path").join(__dirname, "..", "data", "catalog.js");
  const source = require("node:fs").readFileSync(file, "utf8");
  const { worlds } = JSON.parse(source.split("const catalog = ")[1].trim().replace(/;$/, ""));
  console.log(JSON.stringify(audit(worlds), null, 2));
}
