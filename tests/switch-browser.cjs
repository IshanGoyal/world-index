"use strict";

// Pair real switches on the same CI host. Keep the same control checks and
// explicit inputs as the production tour, with no wait for a prepared frame.
const {chromium}=require("playwright");
const {readFileSync,appendFileSync}=require("node:fs");
const assert=require("node:assert/strict");
const {play}=require("./browser.cjs");
const {lineup}=require("../src/player.js");
const device=process.argv[2];
assert(["desktop","touch"].includes(device));
const mobile=device==="touch", previous=readFileSync(process.argv[3]);

async function run(build){
  const browser=await chromium.launch({args:["--use-angle=swiftshader"]});
  try {
    const comparison={player:build==="base" ? previous : null,exercises:[]};
    const result={rows:[],comparison};
    await play(browser,mobile,result);
    const jumps=result.rows.filter(r=>r.entry==="next");
    assert.deepEqual(jumps.map(r=>r.id),lineup.filter(g=>!g.disabled).slice(1).map(g=>g.id));
    assert.equal(comparison.exercises.length,jumps.length);
    return jumps.map((row,i)=>{
      assert.equal(row.outcome,"passed");
      assert(Number.isFinite(row.playerMs) && Number.isFinite(row.controlsMs));
      const measured={...row,exerciseMs:comparison.exercises[i]};
      assert(Number.isFinite(measured.exerciseMs) && measured.exerciseMs>=row.controlsMs);
      console.log("SWITCH",device,build,JSON.stringify(measured));
      return measured;
    });
  } finally { await browser.close(); }
}

(async()=>{
  const pair={};
  for(const build of mobile ? ["pr","base"] : ["base","pr"]) pair[build]=await run(build);
  const lines=["### Immediate pin switches · "+device,"",
    "Fresh Chromium processes, local mirror and software rendering. The timer starts before each Tab or tap. No wait for priming.",
    "Times in ms. Player measures the in-page signal. Controls includes visibility and geometry checks. Exercise includes the full input script. Some touch checks only verify tap delivery.","",
    "| World | Build | Path | Player | Controls | Exercise |",
    "|---|---|---|---:|---:|---:|"];
  for(let i=0;i<pair.base.length;i++)for(const build of ["base","pr"]){
    const r=pair[build][i];
    lines.push("| "+[r.name,build,r.path,r.playerMs,r.controlsMs,r.exerciseMs].join(" | ")+" |");
  }
  if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,lines.join("\n")+"\n");
})().catch(error=>{console.error(error);process.exitCode=1;});
