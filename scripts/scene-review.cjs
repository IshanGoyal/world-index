"use strict";
const {publicCatalog,retired}=require("./world-export.cjs");
const {worlds}=require("./world-links.cjs").worldLinks(publicCatalog(),retired);
const game=require("../src/hosted.js");
const art=require("../play/art.js");
const batch=Number(process.argv[2]);
const items=worlds.filter(w=>!art.path(w,publicCatalog().featured)&&!w.contentAdvisory&&!w.interstitial&&!w.unconfirmed&&!game.unavailable(w.url)&&(!w.status||w.status==="published")).filter((w,i)=>i%10===batch).map(w=>({id:w.id,url:w.url,probe:false,missing:true,slow:true}));
require("./capture.cjs").capture(items,645000).catch(()=>{process.exitCode=1});
