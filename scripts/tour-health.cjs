"use strict";

// Only the trusted main workflow runs this writer. Treat the two device
// reports and the health branch as data, and never import the player.
const { readFileSync } = require("node:fs");
const { isDeepStrictEqual } = require("node:util");
const repo = "IshanGoyal/world-index";
const idPattern = /^[a-f0-9]{12}$/;
const shaPattern = /^[a-f0-9]{40}$/;
const runPattern = /^[1-9][0-9]{0,19}$/;
const evidenceWindow = 12 * 60 * 60 * 1000;
const maxAge = 30 * 60 * 1000;
const maxBytes = 65536;

function check(condition) {
  if (!condition) throw Error("Invalid health data or run context");
}
function object(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function exact(value, keys) {
  check(object(value) && isDeepStrictEqual(Object.keys(value).sort(), keys.split(" ").sort()));
}
function valid(value, pattern) {
  return typeof value === "string" && pattern.test(value);
}
function ids(list) {
  check(Array.isArray(list) && list.every(id => valid(id, idPattern)) && new Set(list).size === list.length);
}

// Recognize the static object literals only. Changes to the player format
// must pass the offline parity test before this reader can be used again.
function roster(source = readFileSync(require.resolve("../src/player.js"), "utf8")) {
  const block = source.replaceAll("\r\n", "\n").match(/^  const lineup = \[\n([\s\S]*?)^  \];/m);
  check(block);
  const items = new Map(), seen = new Set();
  for (const [, body] of block[1].matchAll(/^    \{\n([\s\S]*?)^    \},/gm)) {
    const id = body.match(/^      id: "([a-f0-9]{12})",$/m)?.[1];
    const ref = body.match(/^      ref: "([a-f0-9]{40})",$/m)?.[1];
    check(id && ref && !seen.has(id));
    seen.add(id);
    if (/\bdisabled\s*:/.test(body)) {
      check(/^      disabled: (?:true|false),$/m.test(body));
      if (/^      disabled: true,$/m.test(body)) continue;
    }
    items.set(id, ref);
  }
  check(seen.size > 0 && seen.size === block[1].match(/\bid\s*:/g)?.length);
  return items;
}

function validate(state, now) {
  exact(state, "version manual automatic lastRun");
  check(state.version === 1 && object(state.automatic));
  check(state.lastRun === "" || valid(state.lastRun, runPattern));
  ids(state.manual);
  for (const [id, entry] of Object.entries(state.automatic)) {
    exact(entry, "ref failures passes paused at");
    check(valid(id, idPattern) && valid(entry.ref, shaPattern));
    check(Number.isSafeInteger(entry.at) && entry.at > 0 && entry.at <= now);
    check(typeof entry.paused === "boolean");
    check(entry.paused
      ? (entry.failures === 2 && entry.passes === 0) || (entry.failures === 0 && entry.passes === 1)
      : entry.failures === 1 && entry.passes === 0);
  }
}

function outcomes(report, device, games, paused, manual) {
  exact(report, "version device current passed paused rows");
  check(report.version === 1 && report.device === device && typeof report.passed === "boolean");
  ids(report.paused);
  check(Array.isArray(report.rows) && report.rows.length <= games.size + 1);
  // A stale alias or a cached pause list is inconclusive, never evidence.
  if (report.current !== true || !isDeepStrictEqual(new Set(report.paused), paused)) return null;
  const rows = new Map();
  for (const row of report.rows) {
    check(object(row) && games.has(row.id) && !manual.has(row.id));
    if (row.entry === "direct") continue; // repeat navigation, no controls tested
    check(!rows.has(row.id));
    check(paused.has(row.id) ? row.entry === "recovery" : ["first", "next", "check"].includes(row.entry));
    check(["passed", "launch_failed", "input_failed", "probe_failed"].includes(row.outcome));
    if (row.outcome === "passed") check(Number.isSafeInteger(row.controlsMs) && row.controlsMs >= 0);
    rows.set(row.id, row.outcome);
  }
  return [...games.keys()].every(id => manual.has(id) || rows.has(id)) ? rows : null;
}

function transition(state, games, reports, run, at) {
  validate(state, at);
  check(valid(run, runPattern) && Number.isSafeInteger(at) && at > 0);
  if (state.lastRun && BigInt(run) <= BigInt(state.lastRun)) return state;
  const manual = new Set(state.manual);
  const paused = new Set([...games].filter(([id, ref]) => manual.has(id) ||
    (state.automatic[id]?.ref === ref && state.automatic[id].paused)).map(([id]) => id));
  const desktop = outcomes(reports.desktop, "desktop", games, paused, manual);
  const touch = outcomes(reports.touch, "touch", games, paused, manual);
  if (!desktop || !touch) return state;

  const bothPassed = id => desktop.get(id) === "passed" && touch.get(id) === "passed";
  // A paused or manually excluded title cannot be the last healthy control.
  // This also prevents a whole-site failure from taking the entire tour down.
  const baseline = [...games.keys()].some(id => !paused.has(id) && bothPassed(id));
  const automatic = {};
  for (const [id, ref] of games) {
    const prior = state.automatic[id]?.ref === ref ? state.automatic[id] : undefined;
    if (prior) automatic[id] = prior;
    if (manual.has(id)) continue;
    const recent = prior && at > prior.at && at - prior.at <= evidenceWindow;
    const failure = desktop.get(id) === touch.get(id) &&
      ["launch_failed", "input_failed"].includes(desktop.get(id));
    if (prior?.paused) {
      // Only a pair of dedicated recovery probes can count as a pass.
      if (bothPassed(id)) {
        if (recent && prior.passes === 1) delete automatic[id];
        else automatic[id] = { ref, failures: 0, passes: 1, paused: true, at };
      } else if (prior.passes) {
        automatic[id] = { ref, failures: 2, passes: 0, paused: true, at };
      }
    } else if (failure && baseline) {
      const confirmed = Boolean(recent && prior.failures === 1);
      automatic[id] = { ref, failures: confirmed ? 2 : 1, passes: 0, paused: confirmed, at };
    } else {
      delete automatic[id];
    }
  }
  if (isDeepStrictEqual(automatic, state.automatic)) return state;
  return { version: 1, manual: state.manual, automatic, lastRun: run };
}

function parse(raw) {
  check(typeof raw === "string" && Buffer.byteLength(raw) <= maxBytes);
  return JSON.parse(raw);
}

// Never check out tour-health. Read state at an immutable revision and PUT
// using its existing blob SHA. Do not retry a conflict over a manual edit.
async function update(env, request = fetch, games = roster(), now = Date.now()) {
  const run = env.GITHUB_RUN_ID, sha = env.GITHUB_SHA;
  check(env.GITHUB_REPOSITORY === repo && env.GITHUB_REF === "refs/heads/main");
  check(valid(run, runPattern) && valid(sha, shaPattern) && env.GITHUB_TOKEN);
  if (env.GITHUB_RUN_ATTEMPT !== "1") return "Ignored a rerun.";
  check(["status", "schedule", "workflow_dispatch"].includes(env.GITHUB_EVENT_NAME));
  const reports = { desktop: parse(env.DESKTOP_RESULT), touch: parse(env.TOUCH_RESULT) };
  async function github(path, body) {
    const response = await request(`https://api.github.com/repos/${repo}/${path}`, {
      method: body ? "PUT" : "GET",
      headers: {
        Authorization: "Bearer " + env.GITHUB_TOKEN,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
      },
      redirect: "error", signal: AbortSignal.timeout(10000),
      body: body && JSON.stringify(body),
    });
    if (!response.ok) throw Error("GitHub request failed (" + response.status + ")");
    return response.json();
  }
  const [meta, head] = await Promise.all([
    github("actions/runs/" + run), github("commits/tour-health"),
  ]);
  const started = Date.parse(meta.created_at), changed = Date.parse(head.commit.committer.date);
  check(meta.head_sha === sha && meta.event === env.GITHUB_EVENT_NAME && valid(head.sha, shaPattern));
  check(Number.isFinite(started) && Number.isFinite(changed) && started <= now);
  if (started <= changed || now - started > maxAge) return "Ignored stale observations.";
  const file = await github("contents/state.json?ref=" + head.sha);
  check(file.type === "file" && file.encoding === "base64" && valid(file.sha, shaPattern));
  check(typeof file.content === "string" && file.content.length <= 2 * maxBytes);
  const state = parse(Buffer.from(file.content, "base64").toString("utf8"));
  const next = transition(state, games, reports, run, started);
  if (next === state) return "No health state change.";
  const main = await github("git/ref/heads/main");
  if (main.object.sha !== sha) return "Ignored superseded production run.";
  const content = JSON.stringify(next, null, 2) + "\n";
  check(Buffer.byteLength(content) <= maxBytes);
  await github("contents/state.json", {
    branch: "tour-health", sha: file.sha,
    message: "Update synthetic tour health from run " + run,
    content: Buffer.from(content).toString("base64"),
  });
  return "Tour health updated on tour-health.";
}

module.exports = { roster, transition, update, validate };
if (require.main === module) update(process.env).then(console.log).catch(() => {
  // Never report opaque response text, secrets, or untrusted output fields.
  console.error("Could not reconcile tour health. Check run context, state schema and concurrent edits.");
  process.exitCode = 1;
});
