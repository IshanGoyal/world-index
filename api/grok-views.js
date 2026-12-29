"use strict";
const {createHmac,timingSafeEqual}=require("node:crypto");
const {initial,manifest,ingest,missing}=require("../scripts/grok-history.cjs");
const store=require("../scripts/grok-store.cjs");
const seed=require("../data/x-views.json");

const prompt="Set up or update just one routine called Tab Tourist views. Read my private Tab-Tourist-Views-Setup.txt from the Tab Tourist — Grok Inbox folder in Drive. If you cannot read it there, ask me for the private setup file. Keep credentials private. Test exact post views with your native X search, pair only with https://tabtourist.com/api/grok-views and verify an accepted batch. Schedule one run daily at 23:21 UTC only after the test succeeds. Replace any earlier views schedule. Cover trending, shuffle, nonplayable and tabFriendly without duplicate readings. No X API or paid overages. Preserve daily discovery. Use /api/grok-views?missing=1 for 12 unsearched worlds there. Save confirmed original posts with evidence to the private review inbox only. Report accepted counts and the schedule, or the specific blocker, once.";
const setup=`<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Tab Tourist · Set up Grok Bot</title>
<style>body{max-width:34rem;margin:12vh auto;padding:0 1.25rem;font:17px/1.55 system-ui;color:#17211e}
a{display:inline-block;padding:.7rem 1.1rem;background:#14634e;color:white;border-radius:.6rem;text-decoration:none}
blockquote{margin:0;padding:1rem;border-radius:.6rem;background:#f1f5f3;font-size:.94rem}</style>
<main><h1>Set up daily X views</h1><p>Open your primary bot with an empty message box. Review the message and press Send once. The bot needs the private setup file. It will test a batch before scheduling one run per day at 23:21 UTC.</p>
<a href="grokbot://app/v1/prompt?text=${encodeURIComponent(prompt)}">Open Grok Bot</a>
<p>If the app doesn't open, paste this message into Grok Bot.</p><blockquote>${prompt}</blockquote></main></html>`;

const hex=/^[a-f0-9]{64}$/;
function same(a,b){
  return typeof a==="string" && hex.test(a) && timingSafeEqual(Buffer.from(a),Buffer.from(b));
}
function handler(storage,secret,clock=Date.now){
  return async (req,res)=>{
    res.setHeader("Content-Type","application/json; charset=utf-8");
    res.setHeader("Cache-Control","private, no-store");
    const send=(code,data={})=>{
      res.statusCode=code;
      res.end(req.method==="HEAD"?undefined:JSON.stringify(data));
    };
    try{
      if(req.method==="GET"||req.method==="HEAD"){
        const query=new URL(req.url,"https://tabtourist.com").searchParams;
        if(query.get("setup")==="1"){
          res.setHeader("Content-Type","text/html; charset=utf-8");
          res.setHeader("X-Robots-Tag","noindex");
          res.statusCode=200;
          return res.end(req.method==="HEAD"?undefined:setup);
        }
        if(query.get("missing")==="1"){
          res.setHeader("X-Robots-Tag","noindex");
          res.setHeader("Vercel-CDN-Cache-Control","public, s-maxage=300");
          const worlds=missing();
          return send(200,{total:worlds.length,worlds});
        }
        const [record,rows]=await Promise.all([storage.configured()?storage.load():{state:initial()},
          storage.daily().catch(()=>seed)]);
        const result=manifest(record.state,rows,clock());
        if(query.get("status")==="1")delete result.targets;
        result.enabled=storage.configured();
        res.setHeader("Vercel-CDN-Cache-Control","public, s-maxage=60");
        return send(200,result);
      }
      if(req.method!=="POST"){
        res.setHeader("Allow","GET, HEAD, POST");
        return send(405);
      }
      const [deadline,key]=(secret||"").split(".");
      if(!storage.configured() || !hex.test(key) || !/^\d{13}$/.test(deadline))return send(503);
      const mac=text=>createHmac("sha256",key).update(text).digest("hex");
      const auth=/^Bearer ([a-f0-9]{64})(?:\.([a-f0-9]{64}))?$/.exec(req.headers.authorization||"");
      if(!auth)return send(401);
      const now=clock(),pairing=!auth[2];
      if(pairing ? now>=Number(deadline)||!same(auth[1],mac("pair:"+deadline)) :
        !same(auth[2],mac("write:"+auth[1])))return send(401);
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
