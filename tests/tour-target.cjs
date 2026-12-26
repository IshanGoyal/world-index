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

function rotation(stops, opening) {
  const first = stops.findIndex((stop) => stop.name === opening);
  if (first < 0) throw new Error("Unexpected opening game");
  return stops.slice(first).concat(stops.slice(0, first));
}

module.exports = { tourTarget, productionRequest, activeStops, rotation };
