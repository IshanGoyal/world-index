"use strict";

// NEFU Campus Explorer, MIT, see TOUR.md. The source revision, attribution,
// shaders, random draws and final geometry are unchanged. Only the decisions
// whether to admit each procedural planting candidate are precomputed.
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const original = "cfc05273aabeb4a102dc03e83012914c0edd9a4c";
const blob = bytes => createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex");

// Installation operates on the pinned game as text. No game runs on the
// build machine. Reuse the same instrumentation for offline recording.
function install(html, payload, record=false) {
  const entry = "function t3(n,e,t,i,s={}){";
  const begin = html.indexOf(entry), end = html.indexOf("const n3=Math.PI/180;",begin);
  if (begin < 0 || end <= begin) return html;
  let body = html.slice(begin,end);
  const blocked = "!rt&&(C(F,V,yt)||G(F,V,Be)||!St&&!M(F,V,{allowOutside:De,roadPad:qe,buildPad:ke})||!w(F,V)&&S(F,V)>De)";
  const tree = "if("+blocked+")return!1;";
  const lawn = "M(F,V,{roadPad:.55,buildPad:.6,treeRadius:0})&&(C(F,V,-5)||(";
  const shrub = "function Z(F,V,se=1,ve=null,me=0){if(U.length>=J)return!1;";
  const start = body.indexOf(shrub)+shrub.length, stop = body.indexOf("const De=1.4,qe=Math.floor(F/De)",start);
  if (start < shrub.length || stop <= start || !body.includes(tree) || !body.includes(lawn)) return html;
  const predicate = (kind,expr) => record
    ? `tourRecord(${kind},F,V,${expr})`
    : `(tourTape?tourTape(${kind},F,V):${expr})`;
  const clearance = "(()=>{"+body.slice(start,stop)+"return true})()";
  body = body.slice(0,start) +
    "if(!"+predicate(1,clearance)+")return false;" + body.slice(stop);
  body = body
    .replace(entry,"function tourPlant(n,e,t,i,s,tourTape){")
    .replace(tree,"if(!"+predicate(0,"!("+blocked+")")+")return false;")
    .replace(lawn,predicate(2,"M(F,V,{roadPad:.55,buildPad:.6,treeRadius:0})&&!C(F,V,-5)")+"&&((");
  return html.slice(0,begin)+payload+body+html.slice(end);
}

// This function is embedded in the verified, sandboxed game only. Delay
// attaching meshes or adding colliders until the full candidate sequence
// matches. A different quality, seed, browser rounding or decode error uses
// the native generator. Neither the save nor the scene changes on a miss.
function t3(n,e,t,i,s={}) {
  const plan = s.quality==="high" && s.density===1 ? tourPlan.high :
    s.quality==="standard" && s.density===.62 ? tourPlan.standard : null;
  if (plan) {
    let cursor=0, hash=0, result;
    const circles=[];
    try {
      const buffer=atob(plan.bits);
      result=tourPlant({add(){}},e,t,{addCircle(...args){circles.push(args)}},s,(kind,x,y)=>{
        if(cursor>=plan.count) throw Error("Unexpected planting candidate");
        const keep=buffer.charCodeAt(cursor>>3)>>(cursor&7)&1;
        cursor++;
        hash=Math.imul(hash^Math.round(x*1000),31);
        hash=Math.imul(hash^Math.round(y*1000),31);
        hash=Math.imul(hash^((kind<<1)|keep),31);
        return keep;
      });
    } catch {}
    if (result && cursor===plan.count && hash===plan.hash) {
      n.add(result.root);
      for (const args of circles) i.addCircle(...args);
      return result;
    }
  }
  return tourPlant(n,e,t,i,s);
}

function variant(bytes,plan=require("./harbin.json")) {
  assert.equal(blob(bytes),original);
  const payload = "const tourPlan="+JSON.stringify(plan)+";"+t3.toString().replaceAll("\r\n","\n");
  const html = bytes.toString("utf8");
  const result = install(html,payload);
  assert.notEqual(result,html,"Harbin instrumentation missing");
  return Buffer.from(result);
}

module.exports = { install, original, blob, variant, replay:t3 };
