"use strict";

// The review is manual. CI checks that the reviewed links travel with each entry.
const project = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/i;
const status = /^https:\/\/(?:x|twitter)\.com\/\w+\/status\/\d+$/;
const linkedIn = /^https:\/\/www\.linkedin\.com\/posts\/[\w-]+-activity-\d+-[\w-]+$/;
const showcase =
  /^https:\/\/(?:developers\.openai\.com\/showcase\/|astra-games\.ycombinator\.com\/g\/)[\w-]+\/?$/;
const acceptedLicenses = new Set(["MIT", "Apache-2.0", "GPL-3.0", "AGPL-3.0"]);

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
  if (w.post && ((!status.test(w.post) && !linkedIn.test(w.post)) || !w.sources.includes(w.post)))
    fail("expected specific post");
  if (!(
    (kind === "repo" && url === w.repo) ||
    (kind === "post" && url === w.post) ||
    (kind === "showcase" && showcase.test(url))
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
