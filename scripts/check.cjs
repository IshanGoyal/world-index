"use strict";
// Keep the exact same offline test selection on GitHub and Vercel. Browser
// sweeps and live-site checks run separately, outside the deployment build.
const {execFileSync} = require("node:child_process");
const {resolve} = require("node:path");
const suites = [
  "launch-assets", "supply", "trending", "renew", "renewals-api", "x-snapshot", "grok-views", "tour-quality", "matrix.test", "device-probes.test","targeted-controls.test","creator-mirror","creator-transfer","mirror-audit","device-policy", "machines-perf", "harbin", "index", "models", "player", "telemetry", "tour-target.test", "live-worlds",
  "availability.test", "link-cards", "opening-hint", "art", "travel", "random-tour", "hosted", "eligibility", "capture", "capture-delta",
  "mirror.test", "delivery.test", "tour-health.test", "verify-intake",
];
execFileSync(process.execPath, ["--test", ...suites.map(name => "tests/" + name + ".cjs")], {
  cwd:resolve(__dirname, ".."),
  stdio:"inherit",
});
