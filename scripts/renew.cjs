"use strict";
// The writer reads only the committed JSON literals and the two results from
// this run. Never load a browser, import player code or check out tour-health.
const fs = require("node:fs");
const {createHash} = require("node:crypto");
const {isDeepStrictEqual} = require("node:util");
const {deflateRawSync, inflateRawSync} = require("node:zlib");
const repo = "IshanGoyal/world-index";
const devices = ["desktop", "touch"];
const idPattern = /^[0-9a-f]{12}$/;
const shaPattern = /^[0-9a-f]{40}$/;
const digestPattern = /^[0-9a-f]{64}$/;
const runPattern = /^[1-9]\d{0,19}$/;
const stateLimit = 256 * 1024;
const reportLimit = 2 * 1024 * 1024;
const outputLimit = 110 * 1024; // below the per-variable Linux exec limit
const maxRunAge = 2 * 60 * 60 * 1000;
const hash = a => createHash("sha256").update(JSON.stringify(a)).digest("hex");
const matches = (v, re) => typeof v === "string" && re.test(v);
const object = v => v !== null && typeof v === "object" && !Array.isArray(v);
const time = at => Number.isSafeInteger(at) && at > 0;
const empty = () => ({version:1, lastRun:"", worlds:{}});
function check(ok) {
  if (!ok) throw Error("Invalid renewal data or workflow context");
}
function literal(file, variable) {
  const source = fs.readFileSync(require.resolve("../src/" + file + ".js"), "utf8");
  const match = source.match(new RegExp("^const " + variable + " = ([\\s\\S]+?);\\r?\\nif \\(typeof module", "m"));
  check(match);
  return JSON.parse(match[1]);
}
function roster(approvals = literal("hosted-list", "HostedList"), picks = literal("tour-picks", "TourPicks")) {
  const games = new Map(), ids = new Set();
  const sets = devices.map(device => {
    const list = picks[device];
    check(Array.isArray(list) && list.every(id => matches(id,idPattern)) && new Set(list).size === list.length);
    return new Set(list);
  });
  check(Array.isArray(approvals));
  for (const a of approvals) {
    check(matches(a.id,idPattern) && !ids.has(a.id) &&
      typeof a.hostedUrl === "string" && a.hostedUrl.startsWith("https://"));
    ids.add(a.id);
    const desktop = sets[0].has(a.id), touch = sets[1].has(a.id);
    if (!desktop && !touch) continue;
    check(!picks.arcade?.includes(a.id));
    // The complete approval includes the pinned byte digest. A changed
    // mirror therefore invalidates any previously successful device check.
    check(a.mirrorOnly === undefined || typeof a.mirrorOnly === "boolean");
    if (a.mirrorOnly) check(matches(a.mirrorSha256,digestPattern));
    else check(a.mirrorSha256 === undefined);
    games.set(a.id, {hash:hash(a), desktop, touch,
      ...(a.mirrorOnly ? {mirrorOnly:true,mirrorSha256:a.mirrorSha256} : {})});
  }
  return games;
}

function validate(state, now = Date.now()) {
  check(object(state) && Object.keys(state).length === 3 && state.version === 1 &&
    (state.lastRun === "" || matches(state.lastRun,runPattern)) && object(state.worlds));
  for (const [id,entry] of Object.entries(state.worlds)) {
    check(matches(id,idPattern) && object(entry) && matches(entry.hash,digestPattern));
    check(Object.keys(entry).every(k => k === "hash" || devices.includes(k)) &&
      devices.some(d => Object.hasOwn(entry,d)));
    for (const d of devices) {
      if (Object.hasOwn(entry,d)) check(time(entry[d]) && entry[d] <= now);
    }
  }
  check(Buffer.byteLength(JSON.stringify(state)) <= stateLimit);
  return state;
}

function passed(row, game) {
  const p = row.proof;
  const text = (s, max) => typeof s === "string" && s.trim().length >= 3 &&
    s.length <= max && !/[\p{Cc}<>]/u.test(s);
  // Offline mirrors have no creator document response. Proof from their
  // exact reviewed bytes must never renew the origin, or vice versa.
  const delivery = game?.mirrorOnly === true
    ? row.delivery === "mirror" && matches(game.mirrorSha256,digestPattern) && row.source === game.mirrorSha256
    : (row.delivery === undefined || row.delivery === "creator") && row.http === 200;
  return row.outcome === "interaction-confirmed" && delivery &&
    row.document !== false && !row.error && !row.guard && !row.block && !row.hold &&
    Number.isInteger(row.colors) && row.colors > 4 && row.colors <= 1536 &&
    Number.isSafeInteger(row.ms) && row.ms > 0 && row.ms <= 200000 &&
    object(p) && text(p.action,1200) && text(p.result,1200) && text(p.controls,300) &&
    p.action.trim() !== p.result.trim();
}
function checkedRows(rows, device, games, complete) {
  check(devices.includes(device) && Array.isArray(rows) && rows.length <= games.size);
  const seen = new Set(), good = new Set();
  for (const row of rows) {
    check(object(row) && row.device === device && matches(row.id,idPattern) &&
      games.get(row.id)?.[device] && !seen.has(row.id));
    seen.add(row.id);
    if (passed(row,games.get(row.id))) good.add(row.id);
  }
  if (complete) {
    for (const [id,g] of games) if (g[device]) check(seen.has(id));
  }
  return good;
}

// Manual seed generation can use sparse review records. Publication requires
// complete coverage for both devices, even when many games are inconclusive.
function merge(state, reports, run, at, games = roster(), complete = false) {
  check(matches(run,runPattern) && time(at));
  validate(state,at);
  if (state.lastRun && BigInt(run) <= BigInt(state.lastRun)) return state;
  const successes = {};
  for (const d of devices) successes[d] = checkedRows(reports[d],d,games,complete);
  const worlds = {};
  for (const [id,game] of games) {
    const previous = state.worlds[id];
    const entry = {hash:game.hash};
    for (const d of devices) {
      if (!game[d]) continue;
      // A failure never advances the clock. Missing evidence leaves the
      // original approval's expiry in force. The reader checks expiry.
      if (successes[d].has(id)) entry[d] = at;
      else if (previous?.hash === game.hash && previous[d]) entry[d] = previous[d];
    }
    if (entry.desktop || entry.touch) worlds[id] = entry;
  }
  if (isDeepStrictEqual(worlds,state.worlds)) return state;
  return validate({version:1,lastRun:run,worlds},at);
}

// Send a bounded, single-line result per matrix profile. No untrusted
// filenames, scripts, browser artifacts or URLs enter the publishing job.
// The publisher independently checks the evidence and exact roster.
function pack(rows,device,run,sha,games = roster()) {
  check(matches(run,runPattern) && matches(sha,shaPattern));
  const good = checkedRows(rows,device,games,true);
  const clean = rows.map(row => {
    const {id,ms,http,colors,proof} = row;
    if (!good.has(id)) return {id,device,outcome:"unverified"};
    const {action,result,controls} = proof;
    const route = row.delivery === "mirror" ? {delivery:"mirror",source:row.source} : {http};
    return {id,device,outcome:"interaction-confirmed",ms,...route,colors,proof:{action,result,controls}};
  });
  const raw = JSON.stringify({device,run,sha,rows:clean});
  check(Buffer.byteLength(raw) <= reportLimit);
  const data = deflateRawSync(raw).toString("base64");
  check(data.length <= outputLimit);
  return data;
}
function unpack(data,device,run,sha) {
  check(typeof data === "string" && data.length <= outputLimit && /^[A-Za-z0-9+/]+={0,2}$/.test(data));
  const record = JSON.parse(inflateRawSync(Buffer.from(data,"base64"), {maxOutputLength:reportLimit}).toString("utf8"));
  check(record.device === device && record.run === run && record.sha === sha);
  return record.rows;
}
function report(env) {
  const stat = fs.lstatSync(env.REPORT);
  check(stat.isFile() && stat.size <= reportLimit);
  const rows = JSON.parse(fs.readFileSync(env.REPORT,"utf8"));
  const games = roster();
  const result = pack(rows,env.DEVICE,env.GITHUB_RUN_ID,env.GITHUB_SHA,games);
  fs.appendFileSync(env.GITHUB_OUTPUT,env.DEVICE + "=" + result + "\n");
  const count=rows.filter(r=>passed(r,games.get(r.id))).length;
  console.log(env.DEVICE,count,"confirmed controls out of",rows.length);
  const missed=rows.filter(r=>!passed(r,games.get(r.id))).map(r=>r.id);
  if(missed.length)console.log("::warning::Unconfirmed "+env.DEVICE+" checks retain their last successful dates. Review these IDs before expiry. "+missed.join(", "));
}

// Never write to main. Use the current blob SHA so concurrent edits fail
// closed, including a concurrent first creation of renewals.json.
async function update(env, request = fetch, games = roster(), now = Date.now()) {
  const {GITHUB_RUN_ID:run,GITHUB_SHA:sha,GITHUB_EVENT_NAME:event} = env;
  check(env.GITHUB_REPOSITORY === repo && env.GITHUB_REF === "refs/heads/main" &&
    matches(run,runPattern) && matches(sha,shaPattern) && env.GITHUB_TOKEN &&
    ["schedule","workflow_dispatch"].includes(event));
  if (env.GITHUB_RUN_ATTEMPT !== "1") return "Ignored rerun.";
  if(!env.DESKTOP_RESULT || !env.TOUCH_RESULT){
    if(require.main===module)console.error("::error::Missing a device report. Check the two runner outputs. No dates were updated.");
    throw Error("Missing device report");
  }
  const reports = {
    desktop:unpack(env.DESKTOP_RESULT,"desktop",run,sha),
    touch:unpack(env.TOUCH_RESULT,"touch",run,sha)
  };
  async function api(path,body,optional=false) {
    const response = await request("https://api.github.com/repos/" + repo + "/" + path, {
      method:body?"PUT":"GET", redirect:"error", signal:AbortSignal.timeout(15000),
      headers:{Authorization:"Bearer " + env.GITHUB_TOKEN, Accept:"application/vnd.github+json",
        "Content-Type":"application/json"},
      body:body && JSON.stringify(body)
    });
    if (optional && response.status === 404) return null;
    check(response.ok);
    return response.json();
  }
  const meta = await api("actions/runs/" + run);
  const at = Date.parse(meta.created_at);
  check(meta.head_sha === sha && meta.event === event && meta.head_branch === "main" &&
    meta.path === ".github/workflows/renew.yml" && meta.run_attempt === 1 && time(at) && at <= now);
  if (now - at > maxRunAge) return "Ignored stale review.";
  const head = await api("git/ref/heads/tour-health");
  check(matches(head.object?.sha,shaPattern));
  const file = await api("contents/renewals.json?ref=" + head.object.sha,undefined,true);
  let prior = empty();
  if (file !== null) {
    check(file.type === "file" && file.encoding === "base64" && matches(file.sha,shaPattern) &&
      typeof file.content === "string" && file.content.length <= stateLimit*2);
    const decoded = Buffer.from(file.content,"base64");
    check(decoded.length <= stateLimit);
    prior = validate(JSON.parse(decoded.toString("utf8")),now);
    if (prior.lastRun && BigInt(prior.lastRun) >= BigInt(run)) return "Ignored an older review.";
  }
  const next = merge(prior,reports,run,at,games,true);
  if (next === prior) return "No change to successful checks.";
  const main = await api("git/ref/heads/main");
  if (main.object?.sha !== sha) return "Ignored a superseded review.";
  await api("contents/renewals.json", {
    branch:"tour-health", ...(file ? {sha:file.sha} : {}),
    message:"Refresh device control checks from run " + run,
    content:Buffer.from(JSON.stringify(next)).toString("base64")
  });
  return "Recorded successful control checks on tour-health.";
}

module.exports = {roster,hash,validate,merge,update,pack,unpack,passed};
if (require.main === module) (async () => {
  if (process.argv[2] === "report") return report(process.env);
  check(process.argv[2] === "publish");
  const status=await update(process.env);
  console.log((status.startsWith("Ignored")?"::warning::":"")+status);
})().catch(() => {
  console.error("Could not validate or publish the weekly control checks.");
  process.exitCode = 1;
});
