"use strict";

const assert = require("node:assert/strict");
const { test } = require("node:test");
const { readFileSync } = require("node:fs");
const { roster, transition, update } = require("../scripts/tour-health.cjs");
const { report, sample } = require("./monitor.cjs");

const now = 1798275000000;
const hour = 3600000;
// Transition tests must remain valid if every real game needs to be disabled.
const games = new Map(["1", "2", "3", "4", "5"].map(k => [k.repeat(12), k.repeat(40)]));
const [A, B, C] = games.keys();
const clean = { version: 1, manual: [], automatic: {}, lastRun: "" };

function pair(failed = [], paused = [], reason = "launch_failed", manual = []) {
  return Object.fromEntries(["desktop", "touch"].map(device => {
    const rows = [...games.keys()].filter(id => !manual.includes(id)).map((id, i) => {
      const bad = failed.includes(id), entry = paused.includes(id) ? "recovery" : i ? "next" : "first";
      return sample({ id, name: "test" }, entry, bad ? null : 42, null, bad ? reason : "passed");
    });
    return [device, report(device, rows, failed.length === 0, paused, true).data];
  }));
}

const step = (state, results, index) => transition(state, games, results, String(index), now + index * hour);
const once = step(clean, pair([A]), 1);
const incident = step(once, pair([A]), 2);
const probe = step(incident, pair([], [A]), 3);

test("static reader matches the reviewed player without running any world code", () => {
  const { lineup } = require("../src/player.js");
  assert.deepEqual(roster(), new Map(lineup.filter(g => !g.disabled).map(g => [g.id, g.ref])));
  const source = readFileSync(require.resolve("../src/player.js"), "utf8");
  const literal = '  const lineup = [\n    {\n      id: "' + A + '",\n      ref: "' + games.get(A) +
    '",\n      disabled: true,\n    },\n  ];';
  const disabled = roster('throw Error("never execute");\n' + literal);
  assert(!disabled.has(A));
  assert.throws(() => roster(source.replace(lineup[0].ref, "main")));
});

test("no write for healthy visits, single-device errors, different failed IDs or probe problems", () => {
  assert.strictEqual(step(clean, pair(), 1), clean);
  for (const touch of [pair(), pair([B]), pair([A], [], "input_failed"), pair([A], [], "probe_failed")]) {
    const results = pair([A]);
    results.touch = touch.touch;
    assert.strictEqual(step(clean, results, 1), clean);
  }
  assert.strictEqual(step(clean, pair([A], [], "probe_failed"), 1), clean);
});

test("two distinct matching failures pause one build, two fresh control passes restore it", () => {
  assert.deepEqual(once.automatic[A], {
    ref: games.get(A), failures: 1, passes: 0, paused: false, at: now + hour,
  });
  assert.strictEqual(step(once, pair([A]), 1), once);
  assert.equal(incident.automatic[A].paused, true);
  assert.strictEqual(step(incident, pair([A], [A]), 3), incident);
  assert.equal(probe.automatic[A].passes, 1);
  assert.equal(probe.automatic[A].paused, true);
  assert.strictEqual(step(probe, pair([], [A]), 3), probe);
  assert.deepEqual(step(probe, pair([], [A]), 4), { ...clean, lastRun: "4" });
  assert.deepEqual(step(probe, pair([A], [A]), 4).automatic[A].passes, 0);
});

test("whole-site failures and manually paused controls cannot pause the final live world", () => {
  assert.strictEqual(step(clean, pair([...games.keys()]), 1), clean);
  const manual = [...games.keys()].filter(id => id !== A);
  const onlyA = { ...clean, manual };
  assert.strictEqual(step(onlyA, pair([A], manual, "launch_failed", manual), 1), onlyA);
  const manualAndAuto = { ...incident, manual: [A, B] };
  const changed = step(manualAndAuto, pair([C], [A, B], "launch_failed", [A, B]), 3);
  assert.deepEqual(changed.manual, [A, B]);
  assert.deepEqual(changed.automatic[A], incident.automatic[A]);
  assert.equal(changed.automatic[C].failures, 1);
  assert.throws(() => step(manualAndAuto, pair([C], [A, B]), 3), /Invalid health data/);
});

test("old evidence, healthy interleavings and changed refs break incident streaks", () => {
  assert.equal(step(once, pair([A]), 14).automatic[A].failures, 1);
  assert.deepEqual(step(once, pair(), 2).automatic, {});
  assert.equal(step(probe, pair([], [A]), 16).automatic[A].paused, true);
  const changed = structuredClone(incident);
  changed.automatic[A].ref = "e".repeat(40);
  assert.equal(step(changed, pair([A]), 3).automatic[A].paused, false);
});

test("stale deployments, incomplete devices and cached pause mismatches are inconclusive", () => {
  for (const edit of [r => r.current = false, r => r.rows.pop(), r => r.paused.push(A)]) {
    const results = pair([A]);
    edit(results.desktop);
    assert.strictEqual(step(once, results, 2), once);
  }
  const recovered = pair([], [A]);
  recovered.touch.rows[0].entry = "direct";
  assert.strictEqual(step(probe, recovered, 4), probe);
});

test("reject malformed or ambiguous state, unknown IDs, forged devices and duplicate rows", () => {
  for (const edit of [
    s => s.manual.push(A, A), s => s.manual.push("../state"), s => s.automatic[A].failures = 80,
    s => s.automatic[A].url = "unexpected", s => s.lastRun = "1\n2", s => s.version++,
    s => Object.defineProperty(s.automatic, "__proto__", { value: {}, enumerable: true }),
  ]) {
    const state = structuredClone(once);
    edit(state);
    assert.throws(() => step(state, pair([A]), 2));
  }
  for (const edit of [
    r => r.rows.push(r.rows[0]), r => r.device = "desktop", r => r.rows[0].id = "aaaaaaaaaaaa",
    r => r.rows[0].entry = "recovery", r => r.rows[1].controlsMs = null,
  ]) {
    const results = pair([A]);
    edit(results.touch);
    assert.throws(() => step(once, results, 2));
  }
});

// All calls below are in-memory fixtures. No credentials or network access.
function api({ event = "schedule", state = clean, changed = now - hour, started = now - 60000,
  main = "a".repeat(40), conflict = false, results = pair([A]) } = {}) {
  const branch = "b".repeat(40), blob = "c".repeat(40);
  const env = {
    GITHUB_REPOSITORY: "IshanGoyal/world-index", GITHUB_REF: "refs/heads/main", GITHUB_SHA: "a".repeat(40),
    GITHUB_RUN_ID: "112", GITHUB_RUN_ATTEMPT: "1", GITHUB_EVENT_NAME: event, GITHUB_TOKEN: "fixture",
    DESKTOP_RESULT: JSON.stringify(results.desktop), TOUCH_RESULT: JSON.stringify(results.touch),
  };
  const writes = [];
  const request = async (url, opts) => {
    assert.equal(opts.redirect, "error");
    const root = "https://api.github.com/repos/IshanGoyal/world-index/";
    assert(url.startsWith(root));
    const path = url.slice(root.length);
    if (opts.method === "PUT") {
      assert.equal(path, "contents/state.json");
      writes.push(JSON.parse(opts.body));
      return new Response("{}", { status: conflict ? 409 : 200 });
    }
    const responses = {
      "actions/runs/112": { event, head_sha: env.GITHUB_SHA, created_at: new Date(started).toISOString() },
      "commits/tour-health": { sha: branch, commit: { committer: { date: new Date(changed).toISOString() } } },
      ["contents/state.json?ref=" + branch]: {
        type: "file", sha: blob, encoding: "base64", content: Buffer.from(JSON.stringify(state)).toString("base64"),
      },
      "git/ref/heads/main": { object: { sha: main } },
    };
    assert(Object.hasOwn(responses, path));
    return Response.json(responses[path]);
  };
  return { run: () => update(env, request, games, now), env, writes, blob };
}

test("trusted production events only update the dedicated file with the observed blob SHA", async () => {
  for (const event of ["schedule", "status", "workflow_dispatch"]) {
    const { run, writes, blob } = api({ event, state: { ...clean, manual: [B] },
      results: pair([A], [B], "launch_failed", [B]) });
    await run();
    assert.equal(writes.length, 1);
    assert.equal(writes[0].branch, "tour-health");
    assert.equal(writes[0].sha, blob);
    const next = JSON.parse(Buffer.from(writes[0].content, "base64").toString("utf8"));
    assert.deepEqual(next.manual, [B]);
    assert.equal(next.automatic[A].failures, 1);
    assert.equal(next.lastRun, "112");
  }
});

test("no write on unchanged health, superseded deploy, stale evidence, rerun or concurrent manual edit", async () => {
  for (const options of [{ results: pair() }, { changed: now }, { started: now - hour, changed: now - 2*hour },
    { main: "e".repeat(40) }, { state: { ...clean, lastRun: "113" } }]) {
    const { run, writes } = api(options);
    await run();
    assert.equal(writes.length, 0);
  }
  const rerun = api();
  rerun.env.GITHUB_RUN_ATTEMPT = "2";
  await rerun.run();
  assert.equal(rerun.writes.length, 0);
  const conflict = api({ conflict: true });
  await assert.rejects(conflict.run(), /409/);
  assert.equal(conflict.writes.length, 1, "never retry over a manual change");
});

test("writer refuses other repositories, branches, PRs and oversized payloads", async () => {
  for (const override of [{ GITHUB_REPOSITORY: "fork/world-index" }, { GITHUB_REF: "refs/heads/tour-health" },
    { GITHUB_EVENT_NAME: "pull_request" }, { DESKTOP_RESULT: "x".repeat(65537) }]) {
    const { run, writes, env } = api();
    Object.assign(env, override);
    await assert.rejects(run());
    assert.equal(writes.length, 0);
  }
});
