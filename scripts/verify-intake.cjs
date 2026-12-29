"use strict";
// Read-only intake. Only a committed creator approval can select a control
// probe. Neither the submission nor a browser result can change the roster.
const fs=require("node:fs");
const {createHash}=require("node:crypto");
const {urlFor,parseCatalog,cdns,resolveHost}=require("./capture.cjs");
const {scan}=require("./creator-review.cjs");
const catalog=parseCatalog(fs.readFileSync("data/catalog.js","utf8"));
const hosted=require("../src/hosted-list.js");
const maxGames=24, maxBytes=32768;
const digest=s=>createHash("sha256").update(s).digest("hex").slice(0,12);
const profiles=["desktop","touch"];
class IntakeError extends Error {}

function plan(text,worlds=catalog.worlds,approvals=hosted){
 if(typeof text!=="string"||Buffer.byteLength(text)>maxBytes)throw new IntakeError("Expected at most 32 KiB of text");
 const targets=new Map(),ids=new Map(),jobs=new Map();
 for(const w of worlds){
   const game={id:w.id,url:new URL(w.url).href,lead:true};
   targets.set(game.url,game);
   ids.set(w.id,game);
 }
 for(const a of approvals){
   const game={...a,url:new URL(a.hostedUrl).href,known:true};
   targets.set(new URL(a.url).href,game);
   targets.set(game.url,game);
   ids.set(a.id,game);
 }
 let duplicates=0,posts=0;
 function add(raw,line){
   let url;
   try{
     url=urlFor(raw);
     if(/(^|\.)(x\.com|twitter\.com|t\.co)$/.test(url.hostname)){posts++;return false}
     if(cdns.includes(url.hostname)||/(^|\.)tabtourist\.com$/.test(url.hostname))throw Error();
   }catch{throw new IntakeError("Unsupported launch address on line "+line)}
   const game=targets.get(url.href)||{id:digest(url.href),url:url.href,lead:true};
   if(jobs.has(game.url)){duplicates++;jobs.get(game.url).lines.push(line)}
   else jobs.set(game.url,{game,lines:[line]});
   if(jobs.size>maxGames)throw new IntakeError("Split submissions into at most "+maxGames+" unique games");
   return true;
 }
 for(const [i,raw] of text.split(/\r?\n/).entries()){
   const line=raw.trim();
   if(!line||/^world adder:?$/i.test(line))continue;
   const id=ids.get(line);
   if(id){add(id.url,i+1);continue}
   let seen=false;
   for(const [link] of line.matchAll(/\b[a-z][a-z\d+.-]*:\/\/[^\s|<>"]+/gi)){
     if(add(link,i+1))seen=true;
   }
   if(!seen)throw new IntakeError("No supported game URL or known world ID on line "+(i+1));
 }
 if(!jobs.size)throw new IntakeError("No submitted games");
 return {jobs:[...jobs.values()],duplicates,posts};
}

function outcome(r){
 if(r.http>=300&&r.http<400)return "redirect";
 if(r.http>=400)return "http-error";
 if(r.refused&&r.policy&&!r.document)return "frame-policy";
 if(r.state==="dns")return "dns";
 if(r.timedOut)return "timeout";
 if(r.incomplete||!r.document||!r.http)return "inconclusive";
 if(r.state==="scene")return r.input==="confirmed"?"control-confirmed":"scene-only";
 return r.state;
}

async function verify(batch,device,rules,emit,visit=scan){
 if(!profiles.includes(device))throw new IntakeError("Choose desktop or touch");
 let next=0;
 async function worker(){
   while(next<batch.jobs.length){
     const {game,lines}=batch.jobs[next++];
     for(let attempt=1;attempt<=2;attempt++){
       const row={id:game.id,lines,device,known:!!game.known,state:"setup",attempt};
       try{await visit(game,device==="touch",rules,null,row)}
       catch{row.incomplete=true}
       row.outcome=outcome(row);
       // Retry startup failures once. Never repeat an input or a refusal.
       if(attempt===1 && !row.document && !row.http && ["dns","timeout","inconclusive"].includes(row.outcome))continue;
       emit(row);
       break;
     }
   }
 }
 await Promise.all([worker(),worker()]);
}

function input(){
 if(process.env.INTAKE_TEXT!==undefined)return process.env.INTAKE_TEXT;
 if(process.env.GITHUB_EVENT_NAME==="workflow_dispatch"){
   return JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH,"utf8")).inputs?.batch;
 }
 const path="review/intake.txt",file=fs.lstatSync(path);
 if(!file.isFile()||file.size>maxBytes)throw new IntakeError("Expected a regular intake file of at most 32 KiB");
 return fs.readFileSync(path,"utf8");
}

async function main(){
 const batch=plan(input()),device=process.argv[2];
 if(!profiles.includes(device))throw new IntakeError("Choose desktop or touch");
 const path="test-results/intake-"+device+".jsonl";
 fs.mkdirSync("test-results",{recursive:true});
 fs.writeFileSync(path,"");
 const rules=await Promise.all(cdns.map(resolveHost));
 const counts=new Map();
 console.log("Checking",batch.jobs.length,"unique destinations,",batch.duplicates,"duplicates,",batch.posts,"social links ignored");
 await verify(batch,device,rules,row=>{
   const line=JSON.stringify(row);
   fs.appendFileSync(path,line+"\n");
   console.log("INTAKE "+line);
   counts.set(row.outcome,(counts.get(row.outcome)||0)+1);
 });
 if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,
   "### "+device+" intake\n\n"+batch.jobs.length+" unique destinations checked. "+batch.duplicates+
   " duplicate submissions and "+batch.posts+" social links excluded.\n\n"+
   [...counts].map(([outcome,n])=>"- "+outcome+" • "+n).join("\n")+"\n");
 if(counts.get("inconclusive")===batch.jobs.length)throw new IntakeError("Every check was inconclusive. Inspect browser setup and retry.");
}
module.exports={plan,outcome,verify};
if(require.main===module)main().then(()=>require("../tests/alhambra-review.cjs")).catch(err=>{
 // Never print a submitted URL, browser exception or file contents.
 console.error(err instanceof IntakeError?err.message:"Intake failed. Check the input file, runner and dependencies.");
 process.exitCode=1;
});
