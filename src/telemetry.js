"use strict";
// Restrict collection to the public site. Preview builds, automated tests and
// browsers with tracking disabled should never load either collector.
(() => {
  if (location.origin !== "https://tabtourist.com" || window.TourStats) return;
  // Legacy fragments redirect to the dedicated catalog. Count only the destination.
  if (typeof Travel !== "undefined" && Travel.catalogRoute(location.hash)) return;
  if (navigator.webdriver || navigator.globalPrivacyControl || navigator.doNotTrack === "1" ||
      window.doNotTrack === "1") return;

  // Shared searches live in the fragment. Never send the actual browser URL
  // or let a search/filter change count as a new page view.
  const clean = (event) => ({ ...event, url: location.origin + "/" });
  function install(key, path, options) {
    const queue = (window[key + "q"] = []);
    window[key] = (...args) => queue.push(args);
    window[key]("beforeSend", clean);
    const script = document.createElement("script");
    script.async = true;
    script.src = "/_vercel/" + path + "/script.js";
    script.referrerPolicy = "no-referrer";
    Object.assign(script.dataset, { route: "/", path: "/" }, options);
    script.onerror = () => {
      queue.length = 0;
      window[key] = () => {};
    };
    document.head.appendChild(script);
  }

  try {
    install("va", "insights", { disableAutoTrack: "1" });
    window.va("pageview", { route: "/", path: "/" });
  } catch {
    return;
  }
  // Avoid even downloading the second script on unsampled visits.
  if (Math.random() < 0.1) {
    try {
      install("si", "speed-insights", { softNavs: "false" });
    } catch {}
  }

  // Keep traffic bounded, including when a content blocker stalls the SDK.
  // Keep a stable ID for duplicate names, plus a readable dashboard label.
  const titles = new Map(catalog.worlds.map((w) => [w.id, w.name.slice(0, 80)]));
  if (typeof HostedList !== "undefined")
    for (const w of HostedList) titles.set(w.id,w.name.slice(0,80));
  const actions = new Set(["start", "next", "previous", "retry"]);
  const outcomes = new Set([
    "ready", "skipped", "download_error", "startup_error", "download_timeout", "graphics_timeout",
  ]);
  // A long tour emits a stop, load and exit for most worlds. Reserve one
  // of the existing 100 events for each distinct-world milestone. Reaching
  // it releases exactly one slot immediately before the matching tour_stop.
  const milestones = new Set([1,2,5,10,20,30,50,75,100].filter(n=>n<=titles.size));
  let budget = 100;
  let firstReady, reachedSecond = false;
  function track(name, data) {
    if (budget <= milestones.size) return;
    budget--;
    try {
      if (data.world) data.title = titles.get(data.world);
      window.va("event", { name, data });
    } catch {}
  }
  // Only accumulate foreground time outside the directory. This measures
  // exposure to the stop (including loading), never creator gameplay.
  const seen = new Set();
  let stop, browsing = false;
  function updateClock() {
    if (!stop) return;
    const now = performance.now();
    if (stop.since != null) stop.ms += Math.max(0, now - stop.since);
    stop.since = browsing || document.hidden ? null : now;
  }
  function leave(reason) {
    if (!stop) return;
    updateClock();
    const {world, kind, ms, signal} = stop;
    stop = null;
    const visible = ms < 2000 ? "under_2s" : ms < 10000 ? "2-10s" :
      ms < 30000 ? "10-30s" : ms < 60000 ? "30-60s" : "60s+";
    track("tour_exit", {world, kind, reason, visible, signal});
  }
  document.addEventListener?.("visibilitychange", updateClock);
  window.addEventListener?.("pagehide", e => { if (!e.persisted) leave("pagehide"); });
  window.TourStats = Object.freeze({
    stop(world, kind, action, source) {
      if (!titles.has(world) || !actions.has(action) || !["pin","creator"].includes(kind) ||
          !["home","shared","directory","shuffle","back","retry"].includes(source)) return;
      leave(source);
      const fresh = !seen.has(world);
      seen.add(world);
      stop = {world, kind, ms:0, signal:"none"};
      updateClock();
      const event = {world, kind, action, source, fresh};
      if (fresh && milestones.delete(seen.size)) event.milestone = String(seen.size);
      track("tour_stop", event);
    },
    browse(open) {
      browsing = !!open;
      updateClock();
    },
    creatorStatus(world, status) {
      if (stop?.kind !== "creator" || stop.world !== world ||
          !["slow","error","retry"].includes(status)) return;
      if (status === "retry") stop.signal = "none";
      track("creator_status", {world, status});
    },
    outbound(world) {
      if (titles.has(world)) track("random_original", {world});
    },
    share(world, method) {
      if (titles.has(world) && ["native","copy"].includes(method)) track("world_share",{world,method});
    },
    search(count, correction) {
      if (!Number.isSafeInteger(count) || count < 0) return;
      const results = count === 0 ? "0" : count === 1 ? "1" : count <= 10 ? "2-10" : "11+";
      track("search", { results, corrected: Boolean(correction) });
    },
    open(world) {
      if (titles.has(world)) track("world_open", { world });
    },
    load(world, action) {
      if (titles.has(world) && actions.has(action)) track("world_load", { world, action });
    },
    result(world, outcome, ms, timing) {
      if (!titles.has(world) || !outcomes.has(outcome) || !Number.isFinite(ms)) return;
      if (stop?.kind === "pin" && stop.world === world && outcome === "ready") stop.signal = "ready";
      const elapsed = ms < 2000 ? "under_2s" : ms < 5000 ? "2-5s" : ms < 15000 ? "5-15s" : "15s+";
      const metrics = {world, outcome, elapsed};
      if (timing && actions.has(timing.action) &&
          ["primed","preparing","cached","prefetch","cold"].includes(timing.path) &&
          [timing.download,timing.graphics].every(n=>Number.isFinite(n)&&n>=0)) {
        const bucket = n => n<100?"under_100ms":n<200?"100-200ms":n<500?"200-500ms":n<1000?"500ms-1s":
          n<2000?"1-2s":n<5000?"2-5s":"5s+";
        Object.assign(metrics, {action:timing.action, path:timing.path,
          transfer:bucket(timing.download), graphics:bucket(timing.graphics), switchTime:bucket(ms)});
        // Count the first two distinct playable arrivals once per document.
        // No visit identifier, passport or previous destination is sent.
        if (outcome === "ready" && !firstReady) {
          firstReady = world;
          metrics.arrival = "first";
        } else if (outcome === "ready" && !reachedSecond && world !== firstReady) {
          reachedSecond = true;
          metrics.arrival = "second";
        }
      }
      track("world_result", metrics);
    },
    // A frame event may even be a blocked response. Keep it out of
    // playable arrivals, passport stamps and the pinned readiness metric.
    frame(world, ms) {
      if (!titles.has(world) || !Number.isFinite(ms) || ms < 0) return;
      if (stop?.kind === "creator" && stop.world === world) stop.signal = "frame";
      track("creator_frame_load",{world,elapsed:ms<2000?"under_2s":"2s+"});
    },
    crash(world) {
      if (titles.has(world)) track("world_crash", { world });
    },
  });
})();
