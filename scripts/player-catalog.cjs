"use strict";

// The player needs all searchable fields, title identity and launch guards.
// Keep source lists, maps, ranking inputs and full license metadata on the
// detailed catalog route. The hosted list still provides independent review.
function playerCatalog(source) {
  const {latest, featured, worlds} = JSON.parse(source.split("const catalog = ")[1].trim().replace(/;$/, ""));
  const rows = worlds.map(w => {
    const {id, name, url, maker, repo, post, terms, country, place, modes, phone, multi,
      model, modelCredit, summary, controls, added, status, unconfirmed, interstitial, contentAdvisory} = w;
    const evidence = w.evidence?.url;
    return {id, name, url, maker, repo, post, creatorPosts:w.creatorPosts, terms, country, place, modes, phone, multi,
      model, modelCredit, summary, controls, added, status, unconfirmed, interstitial, contentAdvisory,
      imageSource:w.imageSource ? true : undefined,
      center:w.center,
      license: w.license ? {spdx:w.license.spdx} : undefined,
      evidence: evidence && ![url,repo,post].includes(evidence) ? {url:evidence} : undefined};
  });
  return "const catalog = " + JSON.stringify({latest, featured, worlds:rows}) + ";\n";
}

module.exports = { playerCatalog };
