"use strict";

// Monitor only a checkout or the fixed production origin. The player's
// byte checks apply to both of its source hosts, including during a rollback.
function tourTarget(mode) {
  if (mode === undefined) return { base: "http://127.0.0.1:8023/", production: false };
  if (mode === "production") return { base: "https://tabtourist.com/", production: true };
  throw new Error("Unknown tour check target");
}

function productionRequest(raw, method) {
  if (method !== "GET") return false;
  const url = new URL(raw);
  if (url.protocol !== "https:" || url.username || url.password) return false;
  if (url.origin === "https://tabtourist.com") {
    if (url.pathname === "/api/world-health" || url.pathname === "/api/trending" || url.pathname === "/api/x-views" || url.pathname === "/api/renewals" || /^\/_worlds\/[0-9a-f]{40}\.bin$/.test(url.pathname))
      return !url.search;
    if (/^\/(?:$|(?:src|data|assets)\/|world\.svg$|catalog\.html$)/.test(url.pathname)) return true;
    return /^\/play\/(?:(?:play|travel|art)\.js|play\.css|art\/(?:runner\.png|(?:brand|[0-9a-f]{12})\.webp))$/.test(url.pathname);
  }
  if (url.origin === "https://raw.githubusercontent.com") return url.pathname.split("/").length >= 5;
  return url.origin === "https://cdn.jsdelivr.net" && url.pathname.startsWith("/gh/");
}

// Use the deployed list, including explicit pauses, independently of the
// rendered counter. Unexpected or missing controls must never shorten a run.
function activeStops(lineup, controls) {
  if (!lineup.length || new Set(lineup.map((g) => g.id)).size !== lineup.length)
    throw new Error("Missing or repeated player entries");
  return lineup.filter((game) => game.disabled !== true).map(({ id }) => {
    const stop = controls.find((entry) => entry.id === id);
    if (!stop) throw new Error("An enabled game needs a browser test");
    return stop;
  });
}

// Only reviewed tests may be run, even if the operations feed contains
// unknown, duplicate or manually disabled world IDs.
function tourPlan(lineup, controls, paused, manual = []) {
  if (!Array.isArray(paused) || !Array.isArray(manual) || manual.some(id => !paused.includes(id)))
    throw new Error("Expected pause and manual world ID lists");
  const reviewed = activeStops(lineup, controls);
  const excluded = reviewed.filter(stop => paused.includes(stop.id)).map(stop => stop.id);
  return {
    reviewed,
    stops: reviewed.filter(stop => !paused.includes(stop.id)),
    excluded,
    recovery: excluded.filter(id => !manual.includes(id)),
  };
}

// Recovery may clear exactly one automatic pause, and only in this test
// session. Never clear a manual pause, even if it arrived during the tour.
function recoveryState({paused, manual}, id) {
  if (!Array.isArray(paused) || !Array.isArray(manual) || !paused.includes(id) ||
      manual.includes(id) || manual.some(key => !paused.includes(key)))
    throw new Error("No matching automatic pause");
  return { paused: paused.filter(key => key !== id), manual };
}

function rotation(stops, opening) {
  const first = stops.findIndex((stop) => stop.name === opening);
  if (first < 0) throw new Error("Unexpected opening game");
  return stops.slice(first).concat(stops.slice(0, first));
}

module.exports = { tourTarget, productionRequest, activeStops, tourPlan, recoveryState, rotation };
