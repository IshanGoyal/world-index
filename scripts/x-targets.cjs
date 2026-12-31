"use strict";
const fs=require("node:fs");
const {approvals,extend}=require("../src/hosted.js");
const {worlds}=JSON.parse(fs.readFileSync("data/catalog.js","utf8").split("const catalog = ")[1].trim().replace(/;$/,""));
extend(worlds);
const verified=require("../tracking/verified-posts.json");
const references=require("../tracking/reference-posts.json");
const pattern=/^https:\/\/(?:www\.)?(?:twitter|x)\.com\/(?:\w+|i\/web)\/status\/(\d+)/;
function targets(seed={}) {
  return worlds.map(w=>{
    const a=approvals.find(a=>a.id===w.id);
    // Extra credit links may describe a different release of the same project.
    const sources=(w.sources||[]).filter(url=>url!==references[w.id] && !w.modelSources?.includes(url));
    const links=[w.post,w.evidence?.url,...sources,a?.creatorSource,a?.proof?.source];
    const urls=links.filter(l=>pattern.test(l));
    const post_url=verified[w.id]||urls.find(url=>seed[url.match(pattern)[1]])||urls[0]||"";
    return {world_id:w.id,title:w.name,maker:w.maker,launch_url:w.url,post_url};
  });
}
module.exports=targets;
