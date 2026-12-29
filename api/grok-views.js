"use strict";
const {createHmac,timingSafeEqual}=require("node:crypto");
const {manifest,ingest,missing}=require("../scripts/grok-history.cjs");
const store=require("../scripts/grok-store.cjs");
const seed=require("../data/x-views.json");

const hex=/^[a-f0-9]{64}$/;
function same(a,b){
  return typeof a==="string" && hex.test(a) && timingSafeEqual(Buffer.from(a),Buffer.from(b));
}
function handler(storage,secret,clock=Date.now){
  return async (req,res)=>{
    res.setHeader("Content-Type","application/json; charset=utf-8");
    res.setHeader("Cache-Control","private, no-store");
    res.setHeader("Vercel-CDN-Cache-Control","no-store");
    res.setHeader("X-Robots-Tag","noindex, nofollow");
    const hidden=()=>{res.statusCode=404;res.end();};
    const send=(code,data={})=>{
      res.statusCode=code;
      res.end(req.method==="HEAD"?undefined:JSON.stringify(data));
    };
    try{
      const reading=req.method==="GET"||req.method==="HEAD";
      const query=new URL(req.url,"https://tabtourist.com").searchParams;
      // There is no web setup flow. Only the private collector can read its queue.
      if(query.has("setup")||(!reading && req.method!=="POST"))return hidden();
      const auth=/^Bearer ([a-f0-9]{64})(?:\.([a-f0-9]{64}))?$/.exec(req.headers?.authorization||"");
      const unauthorized=()=>reading?hidden():send(401);
      if(!auth)return unauthorized();
      const [deadline,key]=(secret||"").split(".");
      if(!hex.test(key)||!/^\d{13}$/.test(deadline)||!storage.configured())
        return reading?hidden():send(503);
      const mac=text=>createHmac("sha256",key).update(text).digest("hex");
      const now=clock(),pairing=!auth[2];
      if(pairing ? now>=Number(deadline)||!same(auth[1],mac("pair:"+deadline)) :
        !same(auth[2],mac("write:"+auth[1])))return unauthorized();

      if(reading){
        const {state}=await storage.load();
        // Before enrollment, the expiring code permits the source test only.
        // Once paired, every read must use the bound writer token.
        if(pairing ? state.owner || query.has("status") || query.has("missing") :
          !same(state.owner,mac("owner:"+auth[1])))return hidden();
        if(req.method==="HEAD")return send(200);
        if(query.get("missing")==="1"){
          const worlds=missing();
          return send(200,{total:worlds.length,worlds});
        }
        const rows=await storage.daily().catch(()=>seed);
        const result=manifest(state,rows,now);
        if(query.get("status")==="1")delete result.targets;
        result.enabled=true;
        return send(200,result);
      }
      if(!/^application\/json(?:;|$)/i.test(req.headers["content-type"]||""))return send(415);
      if(Number(req.headers["content-length"])>98304)return send(413);
      let body;
      try{
        body=typeof req.body==="string"?JSON.parse(req.body):req.body;
        if(!body || typeof body!=="object" || Array.isArray(body))return send(400);
        if(Buffer.byteLength(JSON.stringify(body))>98304)return send(413);
      }catch{return send(400);}
      if(pairing && (body.action!=="pair"||typeof body.nonce!=="string"||!hex.test(body.nonce)))return send(400);
      const nonce=pairing?body.nonce:auth[1];
      const owner=mac("owner:"+nonce);
      const {state,etag}=await storage.load();
      let reply;
      if(pairing){
        reply={token:nonce+"."+mac("write:"+nonce)};
        if(state.owner)return same(state.owner,owner)?send(200,reply):send(409);
        state.owner=owner;
      }else{
        if(!same(state.owner,owner))return send(403);
        let accepted;
        try{accepted=ingest(state,body.items,now);}catch{return send(400,{error:"Invalid readings"});}
        if(!accepted)return send(200,{accepted:0});
        reply={accepted,at:now};
      }
      // Conditional create or update. A concurrent writer must re-read and retry.
      try{await storage.save(state,etag);}catch{return send(503,{error:"Retry this batch"});}
      return send(200,reply);
    }catch{return send(503,{error:"Collector unavailable"});}
  };
}
module.exports=handler(store,process.env.TOURIST_GROK_KEY);
module.exports.handler=handler;
