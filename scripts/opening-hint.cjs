"use strict";

const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {resolve} = require("node:path");
const {approvals,validate,validity,allowHint} = require("../src/hosted.js");
const {starters} = require("../play/travel.js");
const passes = require("../src/device-passes.js");
const {drawOpener,lineup} = require("../src/player.js");

// Keep source order identical to HostedPlayer. Recheck the catalog join at
// build time. A review is not permission to contact an arbitrary launch URL.
function candidates(slim) {
  const {worlds}=JSON.parse(slim.split("const catalog = ")[1].trim().replace(/;$/,""));
  // Include local games first, in player order. A local draw consumes the
  // same sample without contacting any third-party origin.
  const entries=lineup.filter(g=>!g.disabled).map(({id})=>({
    id,desktop:starters.desktop.includes(id)&&passes.desktop[id]==="pin",
    touch:starters.touch.includes(id)&&passes.touch[id]==="pin"
  })).filter(g=>g.desktop||g.touch);
  for (const a of approvals) {
    const allowed=device=>starters[device].includes(a.id) &&
      passes[device][a.id]===(a.mirrorOnly?"mirror":"creator");
    const desktop=allowed("desktop"),touch=allowed("touch");
    if (!desktop && !touch)continue;
    validate(a,"tabtourist.com");
    const w=worlds.find(row=>row.id===a.id) || a.supplement;
    assert(w && w.id===a.id && w.url===a.url && w.name===a.name && w.maker===a.maker &&
      (w.repo||null)===a.repo && !w.unconfirmed && !w.interstitial && (!w.status || w.status==="published"));
    entries.push({id:a.id,origin:a.mirrorOnly?undefined:new URL(a.hostedUrl).origin,desktop,touch,...validity(a)});
  }
  return entries;
}

// Fetch the homepage's land mask alongside the deferred scripts. On #play,
// only connect anonymously to the predicted destination.
// The player consumes only the random sample and rechecks everything at launch.
function connect(rows) {
  try {
    if(!["/","/index.html"].includes(location.pathname))return;
    if(!location.hash && location.protocol!=="file:"){
      const map=document.createElement("link");
      map.rel="preload";
      map.as="image";
      map.href="/assets/continents.svg";
      document.head.append(map);
      return;
    }
    if(location.origin!=="https://tabtourist.com" || location.hash!=="#play" || !allowHint())return;
    const device=window.matchMedia("(pointer: coarse)").matches?"touch":"desktop";
    const now=Date.now();
    const eligible=rows.filter(row=>row[device] && (row.checked===undefined || (row.checked<=now && now<row.expires)));
    if(!eligible.length)return;
    const sample=Math.random();
    let saved;
    try { saved=window.localStorage?.getItem("tab-tourist.shuffle.v1."+device); } catch {}
    const {game}=drawOpener(saved,eligible,sample,eligible);
    if(!game)return;
    if(!game.origin)return {sample};
    const link=document.createElement("link");
    link.rel="preconnect";
    link.crossOrigin="anonymous";
    link.href=game.origin;
    document.head.append(link);
    return {sample,link};
  } catch {}
}

function home(body,slim) {
  const inline=`const TourOpening=(()=>{"use strict";
${allowHint}
${drawOpener}
return (${connect})(${JSON.stringify(candidates(slim))});})();`;
  const css=readFileSync(resolve(__dirname,"../play/play.css"),"utf8")
    .replaceAll('url("art/','url("/play/art/')
    .replaceAll('url("../assets/','url("/assets/');
  assert(!/<\/script/i.test(inline) && !/<\/style/i.test(css));
  const marker='<link rel="stylesheet" href="play/play.css">';
  assert(body.includes(marker));
  return body.replace(marker,()=>`<script>${inline}</script>\n  <style>${css}</style>`);
}
module.exports={home,candidates};
