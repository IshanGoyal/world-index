"use strict";
// The only dynamic route. No credentials, writes, visitor input or executable
// configuration. A public pause can remove a reviewed ID, never add one.
const inventory = require("../scripts/live-worlds.json");
const { validate } = require("../scripts/tour-health.cjs");
const source = "https://raw.githubusercontent.com/IshanGoyal/world-index/tour-health/state.json";

function project(state) {
  validate(state, Date.now());
  const manual = new Set(state.manual);
  return inventory.filter(({ id, ref }) => {
    const incident = state.automatic[id];
    return manual.has(id) || (incident?.ref === ref && incident.paused === true);
  }).map(game => game.id);
}

let recent, pending;
async function read() {
  // Coalesce misses, including requests with unrelated query parameters.
  const now = Date.now();
  if (recent && now < recent.until) return recent.value;
  if (pending) return pending;
  pending = (async () => {
    try {
      // A shared time slice bounds the lifetime of raw GitHub's branch cache
      // while keeping the URL identical across regions for the whole interval.
      const res = await fetch(source + "?v=" + Math.floor(now / 15000), {
        credentials: "omit", redirect: "error", signal: AbortSignal.timeout(1600)
      });
      if (!res.ok || Number(res.headers.get("content-length")) > 65536) throw Error();
      const raw = await res.text();
      if (raw.length > 65536) throw Error();
      const state = JSON.parse(raw);
      const paused = project(state);
      const value = { paused, manual: paused.filter(id => state.manual.includes(id)) };
      recent = { value, until: now + 8000 };
      return value;
    } catch {
      // Never return a fabricated healthy roster. Clients retain a recent,
      // validated pause list. A new client can use the static reviewed roster.
      recent = { value: null, until: now + 5000 };
      return null;
    }
  })();
  try { return await pending; } finally { pending = null; }
}

module.exports = async function handler(req, res) {
  res.setHeader("Content-Type","application/json; charset=utf-8");
  res.setHeader("X-Content-Type-Options","nosniff");
  res.setHeader("Cache-Control","no-store");
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow","GET, HEAD");
    res.statusCode = 405;
    return res.end();
  }
  const value = await read();
  res.statusCode = value ? 200 : 503;
  if (value) res.setHeader("Vercel-CDN-Cache-Control", "public, s-maxage=10");
  res.end(req.method === "HEAD" ? undefined : JSON.stringify(value || { unavailable: true }));
};
module.exports.project = project;
