"use strict";
const ranking=require("../src/ranking.js");
const {snapshot}=require("../scripts/grok-store.cjs");

module.exports=async function handler(req,res){
  res.setHeader("Content-Type","application/json; charset=utf-8");
  res.setHeader("Cache-Control","no-store");
  if(req.method!=="GET" && req.method!=="HEAD"){
    res.setHeader("Allow","GET, HEAD");
    res.statusCode=405;
    return res.end();
  }
  try {
    const body=JSON.stringify(ranking.prepare(await snapshot()));
    res.setHeader("Vercel-CDN-Cache-Control","public, s-maxage=90, stale-while-revalidate=30");
    res.statusCode=200;
    res.end(req.method==="HEAD"?undefined:body);
  } catch {
    res.statusCode=503;
    res.end(req.method==="HEAD"?undefined:"{}");
  }
};
