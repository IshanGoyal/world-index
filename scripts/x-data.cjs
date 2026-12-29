"use strict";

const day=86400000, tolerance=1800000;
const integer=n=>Number.isSafeInteger(n) && n>=0;
const post=url=>/^https:\/\/(?:www\.)?(?:x|twitter)\.com\/\w+\/status\/(\d{14,21})$/.exec(url)?.[1];

function gain(latest,prior,now) {
  if(!latest?.at || !prior?.at || latest.at>now || now-latest.at>=day+tolerance ||
     Math.abs(latest.at-prior.at-day)>tolerance || latest.total<prior.total)return null;
  return latest.total-prior.total;
}

// Validate the whole public file before replacing a known good snapshot.
// Discard unrecognized fields and expire deltas even if the collector missed a day.
function read(text,now=Date.now(),keepPair=false){
  if(text.length>512*1024)throw Error("Oversized X snapshot");
  const rows=JSON.parse(text), out={};
  if(!rows || typeof rows!=="object" || Array.isArray(rows) || !Object.keys(rows).length)
    throw Error("Missing X snapshot");
  for(const [id,r] of Object.entries(rows)){
    if(!/^[a-f0-9]{12}$/.test(id) || typeof r?.post!=="string" || !/^\d{14,21}$/.test(r.post) ||
       !integer(r.total) || (r.at!==null && (!integer(r.at) || !r.at || r.at>now)) ||
       (r.day!==null && (!r.at || !integer(r.day) || r.day>r.total)))throw Error("Invalid X snapshot");
    out[id]={post:r.post,total:r.total,day:now-r.at<day+tolerance?r.day:null,at:r.at};
    // Only the collector and the private merge step need yesterday's observation.
    const base=r.previous;
    if(keepPair && base?.post===r.post && integer(base.at) && base.at>0 && base.at<r.at &&
       integer(base.total) && r.at-base.at<=2*day+tolerance)
      out[id].previous={post:r.post,total:base.total,at:base.at};
  }
  return out;
}
module.exports={day,tolerance,post,gain,read};
