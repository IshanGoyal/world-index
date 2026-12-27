"use strict";

const { appendFileSync } = require("node:fs");

const paths = new Set(["cold", "prefetch", "cached", "preparing", "primed"]);
const ms = (value) => Number.isFinite(value) && value >= 0 && value <= 900000 ? Math.round(value) : null;

// Only the checked-in stop name and ID can reach logs. Never copy page text,
// exceptions or arbitrary PerformanceMeasure fields into Actions commands.
function sample(stop, entry, controlsMs, detail, outcome) {
  const valid = detail?.id === stop.id && paths.has(detail.path);
  const measured = valid ? detail : {};
  const playerMs = ms(measured.total);
  const jump = entry === "next" || entry === "previous" || measured.path === "primed";
  const limitMs = jump ? 2000 : 15000;
  const elapsed = playerMs == null ? controlsMs : measured.total;
  return {
    id: stop.id, name: stop.name, entry, outcome,
    controlsMs: ms(controlsMs), path: valid ? measured.path : "unknown",
    playerMs, handoffMs: ms(measured.handoff), downloadMs: ms(measured.download),
    graphicsMs: ms(measured.graphics), limitMs,
    slow: jump ? elapsed >= limitMs : elapsed > limitMs,
  };
}

function report(device, rows, passed, paused, current) {
  const data = { version: 1, device, passed, paused, current: current === true, rows };
  const lines = [
    "### Production tour · " + device,
    "",
    "Chromium with software rendering. Synthetic checks only. All times in milliseconds.",
    "The controls time includes navigation or input and browser checks. Player is the in-page launch measurement.",
    "Slow flags use the player time when available, with a strict under-2 s target for jumps and 15 s for initial loads.",
    "",
    "| World | Entry | Path | Controls | Player | Handoff | Download | Graphics | Result |",
    "| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- |",
  ];
  for (const r of rows) {
    const values = [r.name, r.entry, r.path, r.controlsMs, r.playerMs, r.handoffMs, r.downloadMs,
      r.graphicsMs, r.outcome + (r.slow ? " (slow)" : "")];
    lines.push("| " + values.map(value => value ?? "—").join(" | ") + " |");
  }
  if (paused.length)
    lines.push("", "Paused IDs: " + paused.join(", ") + ". Recovery checks use isolated sessions for automatic pauses only. They do not change production.");
  if (!rows.length) lines.push("", "No gameplay samples recorded.");
  if (!data.current) lines.push("", "Player revision unverified or different from this checkout. Ignore for automatic changes.");
  if (!passed) lines.push("", "**Tour failed.** Results may be incomplete.");
  return { data, markdown: lines.join("\n") + "\n" };
}

function publish(device, rows, passed, paused, current) {
  const { data, markdown } = report(device, rows, passed, paused, current);
  // One bounded, versioned JSON record per device per run is available in
  // the retained Actions log, without a write token or a third-party service.
  console.log("TOUR_RESULT " + JSON.stringify(data));
  if (process.env.GITHUB_OUTPUT)
    appendFileSync(process.env.GITHUB_OUTPUT, device + "=" + JSON.stringify(data) + "\n");
  if (process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown);
  const slow = [...new Set(rows.filter(r => r.slow).map(r => r.name))];
  if (slow.length) console.warn("::warning::Slow synthetic launches on " + device + " — " + slow.join(", "));
}

module.exports = { sample, report, publish };
