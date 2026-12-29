"use strict";

const { setTimeout: delay } = require("node:timers/promises");
const origin = "https://tabtourist.com";
const html = /^text\/html(?:\s*;|$)/i;
const script = /^(?:application|text)\/(?:java|ecma)script(?:\s*;|$)/i;
const targets = [
  ["/", html, [/<title>Tab Tourist(?: \| Explore Playable Worlds)?<\/title>/, 'src="src/player.js"', 'src="play/play.js"', 'id="directory"', 'id="liveNext"']],
  ["/src/player.js", script, ["const LiveTour =", "function create(", "lineup"]],
  ["/catalog.html", html, ['id="q"', 'id="worldMap"', 'src="data/catalog.js"', 'src="src/app.js"']],
  ["/play/play.js", script, ["LiveTour.create(", "Travel.sharedId(", "player.start("]],
];

class Blocked extends Error {}

async function checkAvailability(request = fetch, sleep = delay) {
  // Retry only the failed resource. Never follow redirects, execute scripts
  // or attempt to work around an access challenge.
  let retried = false;
  for (const [path, mime, markers] of targets) {
    for (;;) {
      let reason = "network error or timeout";
      try {
        const response = await request(origin + path, {
          method: "GET", redirect: "manual", credentials: "omit", signal: AbortSignal.timeout(8000),
        });
        const { status, headers } = response;
        if (headers.has("x-vercel-mitigated") || [401, 403, 429].includes(status))
          throw new Blocked(`Blocked probe at ${path} (HTTP ${status}). Check firewall and rate limits.`);
        if (status !== 200) reason = "HTTP " + status;
        else {
          const body = await response.text();
          if (/<title[^>]*>\s*(?:Vercel Security Checkpoint|Just a moment)/i.test(body))
            throw new Blocked(`Blocked probe at ${path}. A firewall checkpoint replaced the content.`);
          if (mime.test(headers.get("content-type")) && markers.every(marker => typeof marker==="string" ? body.includes(marker) : marker.test(body)))
            break;
          reason = "unexpected content type or missing site markers";
        }
      } catch (error) {
        if (error instanceof Blocked) throw error;
        // Never echo external response bodies or raw errors into Actions.
      }
      if (retried) throw new Error(`Availability check failed at ${path} (${reason}).`);
      retried = true;
      await sleep(6000);
    }
  }
  return { retried };
}

module.exports = { checkAvailability };
if (require.main === module) {
  checkAvailability().then(({ retried }) => {
    console.log("Homepage, catalog and player scripts available over HTTPS" + (retried ? " after one retry." : "."));
  }).catch((error) => {
    console.error("::error::" + error.message);
    process.exitCode = 1;
  });
}
