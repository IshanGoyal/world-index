"use strict";
const {test} = require("node:test");
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {createHash} = require("node:crypto");
const {roster, hash, validate, merge, passed, pack, unpack, update} = require("../scripts/renew.cjs");

const now = Date.parse("2026-12-27T20:00:00Z"), start = now - 35*60000;
const prev = start - 7*86400000;
const [A,B,C,D] = ["a","b","c","d"].map(s=>s.repeat(12));
const approvals = [A,B,C,D].map(id=>({id,hostedUrl:"https://game.example/"+id,controls:"Hold to walk"}));
const picks = {desktop:[A,B],touch:[A,C],arcade:[D]};
const games = roster(approvals,picks);
const empty = {version:1,lastRun:"",worlds:{}};
const run="45291088371", first="45291088370", sha="f".repeat(40), blob="7".repeat(40), head="9".repeat(40);
const ok = (device,id) => ({device,id,http:200,colors:87,ms:3456,outcome:"interaction-confirmed",
  proof:{action:"Held forward.",result:"The player crossed the bridge.",controls:"Hold forward to walk."}});
const pair = () => ({desktop:[ok("desktop",A),ok("desktop",B)],touch:[ok("touch",A),ok("touch",C)]});
const state = merge(empty,pair(),first,prev,games,true);

test("static approval hashes match the exact records the device verifier receives",()=>{
  const reviews = require("../src/hosted-list.js"), current = require("../src/tour-picks.js");
  const expected = new Map(reviews.filter(a=>current.desktop.includes(a.id)||current.touch.includes(a.id))
    .map(a=>[a.id,{hash:createHash("sha256").update(JSON.stringify(a)).digest("hex"),
      desktop:current.desktop.includes(a.id),touch:current.touch.includes(a.id),
      ...(a.mirrorOnly?{mirrorOnly:true,mirrorSha256:a.mirrorSha256}:{})}]));
  assert.deepEqual(roster(),expected);
  assert.equal(games.size,3);
  assert(!games.has(D));
  assert.throws(()=>roster([...approvals,approvals[0]],picks));
  assert.throws(()=>roster(approvals,{...picks,touch:[A,A]}));
});

test("only an exact offline mirror check renews a mirror-only approval",()=>{
  const source="8".repeat(64);
  const target={...approvals[0],mirrorOnly:true,mirrorSha256:source};
  const pinned=roster([target],{desktop:[A],touch:[A]});
  const game=pinned.get(A);
  assert.equal(game.hash,hash(target));
  const offline={...ok("desktop",A),delivery:"mirror",source};
  delete offline.http;
  assert(passed(offline,game));
  assert(!passed(offline,games.get(A)));
  assert(!passed({...offline,http:200},games.get(A)));
  assert(!passed({...offline,delivery:"creator"},games.get(A)));
  assert(!passed(ok("desktop",A),game));
  for (const change of [{delivery:"creator",http:200},{delivery:undefined,http:200},
    {source:undefined},{source:"1".repeat(64),http:200},{colors:4},{proof:null},
    {outcome:"canvas"},{error:"unavailable"},{ms:0}]) {
    assert(!passed({...offline,...change},game));
  }
  for (const mirrorSha256 of [undefined,"",sha,{}]) {
    assert.throws(()=>roster([{...target,mirrorSha256}],picks));
  }
  const desktop=unpack(pack([offline],"desktop",run,sha,pinned),"desktop",run,sha);
  assert.deepEqual(desktop,[offline]);
  const touch=unpack(pack([ok("touch",A)],"touch",run,sha,pinned),"touch",run,sha);
  const next=merge(empty,{desktop,touch},run,start,pinned,true);
  assert.deepEqual(next.worlds[A],{hash:hash(target),desktop:start});
  const revised=roster([{...target,mirrorSha256:"9".repeat(64)}],picks);
  assert.notEqual(revised.get(A).hash,game.hash);
  assert.deepEqual(merge(next,{desktop,touch},"45291088372",now,revised,true).worlds,{});
});

test("each device advances only on its own successful control check",()=>{
  const reports = pair();
  reports.desktop[0].outcome = "canvas";
  reports.touch[1].outcome = "timeout";
  const next = merge(state,reports,run,start,games,true);
  assert.deepEqual(next.worlds[A],{hash:hash(approvals[0]),desktop:prev,touch:start});
  assert.deepEqual(next.worlds[B],{hash:hash(approvals[1]),desktop:start});
  assert.deepEqual(next.worlds[C],{hash:hash(approvals[2]),touch:prev});
  assert.equal(state.worlds[A].touch,prev);
  assert.equal(next.lastRun,run);
  assert.strictEqual(merge(next,pair(),run,start+10,games,true),next);
  assert.strictEqual(merge(next,pair(),first,start+11,games,true),next);
  const sparse=merge(empty,{desktop:[ok("desktop",B)],touch:[]},run,start,games);
  assert.deepEqual(Object.keys(sparse.worlds),[B]);
  assert.throws(()=>merge(empty,{desktop:[],touch:[]},run,start,games,true));
});

test("a revised approval, missing pick or failed first check cannot inherit a date",()=>{
  const replacement = approvals.map(a=>a.id===A?{...a,controls:"Changed instructions"}:a);
  const nextGames = roster(replacement,{desktop:[A,B],touch:[A]});
  const next = merge(state,{desktop:[{device:"desktop",id:A},ok("desktop",B)],touch:[ok("touch",A)]},
    run,start,nextGames,true);
  assert.deepEqual(next.worlds[A],{hash:hash(replacement[0]),touch:start});
  assert(!next.worlds[C]);
  const failed=pair();
  for(const row of [...failed.desktop,...failed.touch])row.outcome="blocked";
  assert.strictEqual(merge(state,failed,run,start,games,true),state);
  assert.strictEqual(merge(empty,failed,run,start,games,true),empty);
});

test("blank, redirected, blocked or unproven interactions leave prior evidence untouched",()=>{
  const good=ok("touch",C);
  assert(passed(good));
  for(const change of [{http:302},{colors:4},{colors:60000},{ms:0},{ms:1.5},{guard:true},{block:true},
    {hold:true},{error:"timeout"},{document:false},{proof:null},{proof:{...good.proof,result:""}},
    {proof:{...good.proof,controls:" "}}, {proof:{...good.proof,result:good.proof.action}},
    {proof:{...good.proof,action:"\n::error::"}},{outcome:"canvas"}]){
    const bad={...good,...change};
    assert.equal(passed(bad),false);
    const reports=pair();
    reports.touch[1]=bad;
    assert.equal(merge(state,reports,run,start,games,true).worlds[C].touch,prev);
  }
});

test("reject duplicate, extra or wrong-device results and corrupt state",()=>{
  for(const edit of [r=>r.desktop.reverse().pop(),r=>r.touch[0].id=B,r=>r.desktop[0].id=D,
    r=>r.touch[0].id=C,r=>r.touch[0].device="desktop",r=>r.desktop.push(r.desktop[0])]){
    const rows=pair();edit(rows);
    assert.throws(()=>merge(empty,rows,run,start,games,true));
  }
  assert.equal(validate(state,now),state);
  for(const edit of [s=>s.version=9,s=>s.lastRun="bogus",s=>s.extra=1,s=>s.worlds[A].desktop=now+1,
    s=>s.worlds[A].url="untrusted",s=>s.worlds[A].hash=sha,s=>s.worlds[A].touch="2027",
    s=>delete s.worlds[C].touch,s=>s.worlds["../path"]=s.worlds[A]]){
    const bad=structuredClone(state);edit(bad);
    assert.throws(()=>validate(bad,now));
  }
});

test("report transport strips incidental fields and binds the run, commit and profile",()=>{
  const rows=pair().desktop;
  rows[0].url="not transferred";rows[1].proof=null;
  const value=pack(rows,"desktop",run,sha,games);
  assert.match(value,/^[a-zA-Z0-9+/=]+$/);
  assert.deepEqual(unpack(value,"desktop",run,sha),[ok("desktop",A),{id:B,device:"desktop",outcome:"unverified"}]);
  for(const args of [[value,"touch",run,sha],[value,"desktop",first,sha],[value,"desktop",run,blob],
    [value+"\n","desktop",run,sha],["a".repeat(120000),"desktop",run,sha]])
    assert.throws(()=>unpack(...args));
  assert.throws(()=>pack(rows.slice(0,1),"desktop",run,sha,games));
});

// All GitHub traffic is simulated and asserted. No repository or network I/O.
function fixture({prior=state,results=pair(),main=sha,meta={},fail=false}={}){
  const env={GITHUB_REPOSITORY:"IshanGoyal/world-index",GITHUB_RUN_ID:run,GITHUB_SHA:sha,
    GITHUB_EVENT_NAME:"schedule",GITHUB_RUN_ATTEMPT:"1",GITHUB_REF:"refs/heads/main",GITHUB_TOKEN:"fixture-only",
    DESKTOP_RESULT:pack(results.desktop,"desktop",run,sha,games),
    TOUCH_RESULT:pack(results.touch,"touch",run,sha,games)};
  const writes=[];
  const request=async(url,init)=>{
    const prefix="https://api.github.com/repos/IshanGoyal/world-index/";
    assert(url.startsWith(prefix));
    const path=url.slice(prefix.length);
    assert.equal(init.redirect,"error");
    assert.equal(init.headers.Authorization,"Bearer fixture-only");
    if(init.method==="PUT"){
      assert.equal(path,"contents/renewals.json");
      writes.push(JSON.parse(init.body));
      return {ok:!fail,status:fail?409:200,json:async()=>({})};
    }
    assert.equal(init.method,"GET");
    const data={
      ["actions/runs/"+run]:{event:"schedule",path:".github/workflows/renew.yml",head_branch:"main",
        head_sha:sha,created_at:new Date(start).toISOString(),run_attempt:1,...meta},
      "git/ref/heads/main":{object:{sha:main}},
      "git/ref/heads/tour-health":{object:{sha:head}},
      ["contents/renewals.json?ref="+head]:prior?{type:"file",sha:blob,encoding:"base64",
        content:Buffer.from(JSON.stringify(prior)).toString("base64")}:null
    };
    assert(Object.hasOwn(data,path));
    return {ok:!!data[path],status:data[path]?200:404,json:async()=>data[path]};
  };
  return {writes,env,run:()=>update(env,request,games,now)};
}

test("one compact branch-only write, for both initial creation and comparison by prior SHA",async()=>{
  for(const prior of [null,state]){
    const fx=fixture({prior});
    await fx.run();
    assert.equal(fx.writes.length,1);
    const body=fx.writes[0];
    assert.equal(body.branch,"tour-health");
    assert.equal(body.sha,prior?blob:undefined);
    const raw=Buffer.from(body.content,"base64").toString();
    assert.equal(raw,JSON.stringify(merge(prior||empty,pair(),run,start,games,true)));
    assert.doesNotMatch(raw,/https|controls|action|fixture-only/);
  }
});

test("superseded, repeated, stale or unauthorized runs never overwrite evidence",async()=>{
  for(const options of [{main:blob},{meta:{created_at:new Date(now-3*3600000).toISOString()}},
    {prior:{...state,lastRun:run}}]){
    const fx=fixture(options);await fx.run();
    assert.equal(fx.writes.length,0);
  }
  const rerun=fixture();rerun.env.GITHUB_RUN_ATTEMPT="2";
  await rerun.run();assert.equal(rerun.writes.length,0);
  for(const edit of [{GITHUB_REPOSITORY:"fork/world-index"},{GITHUB_REF:"refs/heads/new"},
    {GITHUB_EVENT_NAME:"pull_request"},{TOUCH_RESULT:""}]){
    const fx=fixture();Object.assign(fx.env,edit);
    await assert.rejects(fx.run());assert.equal(fx.writes.length,0);
  }
  for(const meta of [{path:"another.yml"},{event:"pull_request"},{head_sha:blob},{run_attempt:2}]){
    const fx=fixture({meta});await assert.rejects(fx.run());assert.equal(fx.writes.length,0);
  }
  const conflict=fixture({fail:true});await assert.rejects(conflict.run());
  assert.equal(conflict.writes.length,1);
});

test("scheduled recovery rotates missing devices without renewing, counting Arcade or testing a mirror origin",()=>{
  const {gaps}=require("../scripts/review-gaps.cjs");
  const pool=[...approvals,{id:A},{id:"mirror",mirrorOnly:true},{id:"held",unconfirmed:true},
    ...Array.from({length:32},(_,i)=>({id:String(i)}))];
  const when=Date.UTC(2026,11,29);
  for(const device of ["desktop","touch"]){
    const rows=gaps(pool,picks,device,when).map(r=>r.id);
    assert.equal(rows[0],device==="desktop"?C:B);
    assert.equal(rows.length,12);
    assert.equal(new Set(rows).size,12);
    assert(!rows.some(id=>picks[device].includes(id)||[D,"mirror","held"].includes(id)));
    const next=gaps(pool,picks,device,when+604800000).map(r=>r.id);
    assert.equal(next.filter(id=>rows.includes(id)).length,1);
  }
  assert.deepEqual(gaps([],picks,"touch",when),[]);
});

test("one weekly trigger isolates the writer from the browser jobs",{skip:!!process.env.VERCEL && !require("node:fs").existsSync(".github/workflows/renew.yml")},()=>{
  const yaml=readFileSync(require.resolve("../.github/workflows/renew.yml"),"utf8");
  const [browser,writer]=yaml.split("\n  publish:\n");
  assert.equal((yaml.match(/- cron:/g)||[]).length,1);
  assert.doesNotMatch(yaml,/\n  (?:push|pull_request|workflow_run|status):/);
  assert.match(browser,/contents: read/);
  assert.doesNotMatch(browser,/contents: write|GITHUB_TOKEN|github\.token/);
  assert.match(browser,/device: \[desktop, touch\]/);
  assert.match(browser,/RENEW_ONLY: '1'/);
  assert.match(browser,/timeout-minutes: 80/);
  assert.match(writer,/needs: review/);
  assert.match(writer,/group: tab-tourist-health-writer/);
  assert.match(writer,/contents: write/);
  assert.match(writer,/actions: read/);
  assert.match(writer,/node scripts\/renew\.cjs publish/);
  assert.doesNotMatch(writer,/npm|playwright|verify-playable/);
  assert.equal((yaml.match(/persist-credentials: false/g)||[]).length,2);
});

test("scheduled recovery can reach every current public listing and leaves archived replays alone",()=>{
  const {targets}=require("../scripts/review-gaps.cjs");
  const replay={targets:["historical"]};
  const arcade=new Set(require("../src/tour-picks.js").arcade);
  const catalog=require("../scripts/live-worlds.cjs").inputs().worlds;
  const ids=targets(replay,true);
  assert.deepEqual(ids,catalog.filter(w=>!arcade.has(w.id)).map(w=>w.id));
  assert.equal(ids.length,new Set(ids).size);
  assert.deepEqual(targets(replay,false),["historical"]);
});
