"use strict";
// Tuesday discovery only. A recovery result never extends an existing
// approval or admits a new device. Never test a mirror via its creator URL.
function gaps(batch,picks,device,now=Date.now()) {
  if(device!=="desktop"&&device!=="touch")throw Error("Unknown device");
  const done=new Set([...picks[device],...picks.arcade]);
  const peer=new Set(picks[device==="desktop"?"touch":"desktop"]);
  const unique=new Set();
  const candidates=batch.filter(g=>{
    if(done.has(g.id)||unique.has(g.id)||g.mirrorOnly||g.contentAdvisory||g.interstitial||
       g.unconfirmed||(g.status&&g.status!=="published"))return false;
    unique.add(g.id);
    return true;
  });
  const week=Math.floor((now-Date.UTC(2026,11,28))/(7*86400000));
  const rotate=(rows,count)=>Array.from({length:Math.min(count,rows.length)},(_,i)=>
    rows[((week*count+i)%rows.length+rows.length)%rows.length]);
  const missing=candidates.filter(g=>peer.has(g.id));
  const priority=new Set(["53ac7d8265f4","302c9c35d3fc","5691341cf20c","90cc0756c607","e3cc09811c2c","271b31f767ed"]);
  const more=candidates.filter(g=>!peer.has(g.id)).sort((a,b)=>Number(priority.has(b.id))-Number(priority.has(a.id)));
  const selected=rotate(missing,6);
  return selected.concat(rotate(more,12-selected.length));
}
// Keep historical replay inputs stable. Scheduled recovery reads the same
// public list as the site. Names and launch URLs still come from the catalog.
function targets(queue,live=process.env.RECOVER_ONLY==="1"){
  if(!live)return queue.targets;
  return require("./world-export.cjs").publicCatalog().worlds.map(w=>w.id);
}
module.exports={gaps,targets};
