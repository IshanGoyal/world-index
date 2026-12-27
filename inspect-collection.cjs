"use strict";
const fs=require('node:fs'),T=require('./play/travel.js'),a=require('./play/art.js'),c=require('./scripts/capture.cjs').parseCatalog(fs.readFileSync('data/catalog.js','utf8')),h=require('./src/hosted.js'),p=require('./src/device-passes.js'),pins=require('./src/player.js').lineup.filter(g=>!g.disabled),live=new Set([...h.approvals,...pins].map(w=>w.id)); h.extend(c.worlds);const all=c.worlds, here=all.filter(w=>live.has(w.id)),out=all.filter(w=>!live.has(w.id)),cover=w=>a.path(w,c.featured);const count=xs=>xs.reduce((q,x)=>(q[x]=(q[x]||0)+1,q),{});
const n=Number(process.argv[2]);
const missing=w=>!cover(w)&&!w.interstitial&&!w.contentAdvisory&&!w.unconfirmed&&!w.status;
const older=out.filter(w=>missing(w)&&w.added!==c.latest);
const rotate=list=>list.filter((_,i)=>i%8===n);
const batch=rotate([...here.filter(missing),
 ...older.filter(w=>w.phone==="touch"),
 ...older.filter(w=>w.phone!=="touch").filter((_,j)=>j%10===0),...out.filter(w=>missing(w)&&w.added===c.latest).filter((_,j)=>j%12===0)]);
require("./scripts/capture.cjs").capture(batch.map(w=>({id:w.id,url:w.url,missing:true,known:live.has(w.id),slow:live.has(w.id)||w.phone==="touch"})),490000);
