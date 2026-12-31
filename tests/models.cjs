"use strict";
const assert = require("node:assert/strict");
const { test } = require("node:test");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");
const M = require("../src/models.js");

test("unreviewed mentions, URLs and generic AI claims cannot supply build credits", () => {
  for (const model of [null, undefined, 42, "", "Codex review", "Claude Code compatible", "#ChatGPT", "ChatGPT site", "Qwen3", "SPIRITT",
    "AI agents", "AI assistance, model not stated", "Built without GPT-6.3 Astra"]) {
    const w = { model, maker:"Claude", technologies:["Gemini"], url:"https://astra-games.ycombinator.com/" };
    assert.equal(M.label(w), "");
    assert.equal(M.source(w), "");
    assert(M.matches(w, "unknown"));
    assert(!M.matches(w, "known"));
    assert(!M.matches(w, "gpt"));
  }
});

test("tools count in family filters and named models supersede the corresponding tool", () => {
  for (const [model,key] of [["Codex","gpt"],["ChatGPT","gpt"],["Claude Code","claude"],["Grok Build","grok"]]) {
    const w = {model};
    assert.equal(M.label(w),model);
    assert.deepEqual(M.inferred(w),[key]);
    assert.equal(M.tool(w,key),model);
    assert.deepEqual(M.keys(w),[key]);
    assert(M.matches(w,key) && M.matches(w,"known") && !M.matches(w,"unknown"));
  }
  const mixed = { model: "Codex (GPT-6.3 Astra), Claude Code" };
  assert.equal(M.label(mixed), "GPT-6.3 Astra + Claude Code");
  assert.deepEqual(M.inferred(mixed),["claude"]);
  assert.deepEqual(M.keys(mixed),["gpt","claude"]);
  assert.deepEqual(M.inferred({model:"Codex, GPT-6.3 Astra, Claude Code, Opus 5.5"}),[]);
  assert.deepEqual(M.keys({model:"Codex, Codex, Claude Code"}),["gpt","claude"]);
  assert.deepEqual(M.keys({model:"DeepSeek V4.1 Flash, GLM 5.3"}),["deepseek","glm"]);
  assert.equal(M.label({ model: "Claude Code, Opus 5.5" }), "Claude Opus 5.5");
  assert.equal(M.label({ model: "Claude and Codex" }), "Claude + Codex");
});

test("model aliases and multiple credits keep the versions and match all named families", () => {
  const w = { model: "Claude Opus 5.6, GPT-6.3 Astra" };
  assert.equal(M.label(w), "Claude Opus 5.6 + GPT-6.3 Astra");
  assert.deepEqual(M.keys(w), ["claude","gpt"]);
  for (const key of ["","known","claude","gpt"]) assert(M.matches(w,key));
  for (const key of ["unknown","gemini","unrecognized"]) assert(!M.matches(w,key));
  assert.equal(M.label({model:"Claude Opus"}),"Claude Opus");
  assert.equal(M.label({model:"Claude Opus, Claude Sonnet, Claude Code"}),"Claude Opus + Sonnet");
  assert.deepEqual(M.keys({model:"Gemini TTS, Grok Build"}),["gemini","grok"]);
  assert.equal(M.label({model:"Gemini Neon + GPT Astra + GPT Sol"}),"Gemini Neon + GPT Astra + GPT Sol");
  assert.equal(M.label({model:"Astra 6.3"}), "GPT-6.3 Astra");
  assert.equal(M.label({model:"Claude Opus 5.6 + Sonnet 5.6 + Fable 5.2"}),
    "Claude Opus 5.6 + Sonnet 5.6 + Fable 5.2");
  assert.equal(M.label({model:"Opus 5.6 + Claude Opus 5.6"}), "Claude Opus 5.6");
  assert.deepEqual(M.keys({model:"Claude and Gemini"}),["claude","gemini"]);
  assert.deepEqual(M.keys({model:"Claude Haiku 5.5, Gemini 4 Neon, Qwen-Image 2.1"}),["claude","gemini","qwen"]);
});

test("credits preserve source context and count each family only once", () => {
  for (const [model,keys] of [
    ["Claude Haiku",["claude"]],["GPT",["gpt"]],
    ["Gemini Helium, Nano Banana, Grok Imagine",["gemini","grok"]],
    ["Claude, Gemini, Codex",["claude","gemini","gpt"]],
    ["Codex, Claude, Grok",["claude","grok","gpt"]],
  ]) assert.deepEqual(M.keys({model}),keys);
  assert.equal(M.label({model:"Gemini",modelCredit:"content"}),"Gemini (content only)");
  assert.equal(M.label({model:"Gemini",modelCredit:"reported"}),"Gemini (reported)");
  assert.equal(M.label({model:"Gemini"}),"Gemini");
  assert.equal(M.label({modelCredit:"reported"}),"");
  assert(!M.matches({modelCredit:"content"},"known"));
});

test("per-model scopes stay separate and never leak between worlds with the same model string", () => {
  const model = "Qwen3-TTS, Claude Opus 5.6";
  const w = {model, modelCredit: {"Qwen3-TTS":"content", "Claude Opus 5.6":"reported"}};
  assert.equal(M.label(w), "Qwen3-TTS (content only) + Claude Opus 5.6 (reported)");
  assert.equal(M.label({model}), "Qwen3-TTS + Claude Opus 5.6");
  assert.deepEqual(M.keys(w), ["qwen","claude"]);
  assert.deepEqual(M.keys({model:"Gemini 3.8, DeepSeek V4.1 Flash, Claude Opus 5.5"}), ["gemini","deepseek","claude"]);
  assert.deepEqual(M.keys({model:"Qwen, Qwen3-TTS"}), ["qwen"]);
  assert.equal(M.label({model:"Claude Mythos 5.5"}), "Claude Mythos 5.5");
});

test("compact directory and detailed index expose identical filter results", () => {
  const source=require("../scripts/world-export.cjs").publicFiles().get("data/catalog.js");
  const {playerCatalog}=require("../scripts/player-catalog.cjs");
  const full=runInNewContext(source+";catalog.worlds");
  const compact=runInNewContext(playerCatalog(source)+";catalog.worlds");
  assert.equal(full.length,compact.length);
  for(const [i,w] of full.entries()){
    assert.equal(w.id,compact[i].id);
    assert.equal(M.label(compact[i]),M.label(w),w.name);
    if(w.modelCredit){
      const mixed=typeof w.modelCredit==="object";
      const scopes=mixed ? Object.values(w.modelCredit) : [w.modelCredit];
      if(mixed){
        assert.deepEqual(Object.keys(w.modelCredit).sort(),w.model.split(", ").sort(),w.name);
        assert(M.sources(w).length>=scopes.length,w.name);
      }
      assert(scopes.every(scope=>["content","reported",...(mixed?["development"]:[])].includes(scope)));
      if(scopes.includes("content"))assert(w.modelNote,w.name);
      assert(M.source(w),w.name);
    }
  }
  for(const {key} of M.filters){
    const ids=rows=>Array.from(rows).filter(w=>M.matches(w,key)).map(w=>w.id);
    assert.deepEqual(ids(compact),ids(full),key);
  }
});

test("browser and Node agree on every credited world and retain its project source", () => {
  const source = readFileSync(require.resolve("../src/models.js"), "utf8");
  const browser = runInNewContext(source + "\nWorldModels");
  const catalog = readFileSync(require.resolve("../data/catalog.js"), "utf8");
  const { worlds } = JSON.parse(catalog.split("const catalog = ")[1].trim().replace(/;$/, ""));
  const keys = new Set(M.filters.map(f => f.key));
  assert.equal(keys.size, M.filters.length);
  for (const w of worlds) {
    assert.equal(browser.label(w), M.label(w));
    assert.notEqual(M.matches(w,"known"),M.matches(w,"unknown"));
    if (M.label(w)) {
      assert(M.keys(w).every(k => keys.has(k)) && M.keys(w).length > 0);
      assert.equal(M.source(w),w.modelSource ?? w.evidence.url);
      assert.deepEqual(M.sources(w),[M.source(w),...(w.modelSources || [])], w.name);
    }
  }
  assert.equal(M.source({model:"Claude",evidence:{url:"javascript:alert()"},sources:["javascript:alert()"]}),"");
  assert.equal(M.source({model:"Claude",evidence:{url:"https://unlisted.test"},sources:[]}),"");
  assert.equal(M.label(worlds.find(w => w.name === "Sete Colinas")), "Claude + Gemini");
  const imported=worlds.find(w=>w.name==="Cracow Ride");
  assert.deepEqual(M.keys(imported),["claude","gpt","gemini"]);
  assert.match(M.source(imported),/\/ivo\/roamhere\/blob\/[a-f0-9]{40}\/worlds\/cracow-ride\.json$/);
});

test("creator additions receive reviewed credits only at export",()=>{
  const approved=require("../src/hosted-list.js");
  const credits=require("../tracking/hosted-models.json");
  const files=require("../scripts/world-export.cjs").publicFiles();
  const player=runInNewContext([files.get("src/tour-picks.js"),files.get("src/hosted-list.js"),
    readFileSync(require.resolve("../src/hosted.js"),"utf8"),"HostedPlayer"].join("\n"),{URL});
  const catalog=runInNewContext(files.get("data/catalog.js")+";catalog");
  const published=new Map(catalog.worlds.map(w=>[w.id,w]));
  assert.equal(published.size,catalog.worlds.length);
  const shipped=[];
  player.extend(shipped,Math.max(...player.approvals.map(a=>player.validity(a).checked)),true);
  for(const w of shipped){
    const row=published.get(w.id);
    assert.equal(row.url,w.url);
    assert(row.sources.includes(row.evidence.url));
    assert.equal(M.label(row),M.label(w));
    assert.equal(M.source(row),M.source(w));
    assert.deepEqual(M.sources(row),M.sources(w));
    assert.equal(row.modelCredit,w.modelCredit);
    assert.equal(row.modelNote,w.modelNote);
  }
  for(const [id,credit] of Object.entries(credits)){
    const w=shipped.find(row=>row.id===id);
    assert(w && M.label(w),id);
    assert.equal(w.url,credit.url);
    assert.equal(M.source(w),credit.source);
    assert.equal(approved.find(row=>row.id===id).supplement.modelSource,undefined);
    assert.equal(player.approvals.find(row=>row.id===id).supplement.modelSource,undefined);
  }
});
