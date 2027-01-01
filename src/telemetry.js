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
    script.fetchPriority = "low";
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
  // Keep the conversion counts comparable even on long tours. Reserve one
  // event for each distinct-world milestone and one for the first share.
  const milestones = new Set([1,2,5,10,20,30,50,75,100].filter(n=>n<=titles.size));
  let budget = 100, shared = false;
  let firstReady, reachedSecond = false;
  function track(name, data) {
    if (budget <= milestones.size + (shared ? 0 : 1)) return;
    budget--;
    try {
      if (data.world) data.title = titles.get(data.world);
      window.va("event", { name, data });
    } catch {}
  }
  const bucket = n => n<100?"under_100ms":n<200?"100-200ms":n<500?"200-500ms":n<1000?"500ms-1s":
    n<2000?"1-2s":n<5000?"2-5s":"5s+";
  const duration = ms => ms < 2000 ? "under_2s" : ms < 10000 ? "2-10s" :
    ms < 30000 ? "10-30s" : ms < 60000 ? "30-60s" : "60s+";
  const latency = ms => ms < 2000 ? "under_2s" : ms < 5000 ? "2-5s" :
    ms < 15000 ? "5-15s" : "15s+";
  // Exposure includes loading. Never bridge an input interval across a
  // hidden page, a trip to the directory or a back/forward cache restore.
  const seen = new Set();
  // Lap presence describes this device's opening context. It does not
  // identify a visitor or prove whether game assets are in the HTTP cache.
  let stop, entry, browsing = false, suspended = false;
  let homeInterrupted = !!document.hidden;
  function updateClock() {
    const paused = browsing || document.hidden || suspended;
    if (paused) homeInterrupted = true;
    if (!stop) return;
    const now = performance.now();
    if (stop.since != null) stop.ms += Math.max(0, now - stop.since);
    stop.since = paused ? null : now;
    if (paused) {
      stop.lastInput = null;
      stop.interrupted = true;
    }
  }
  function leave(reason) {
    if (!stop) return;
    updateClock();
    const {world, kind, ms, signal, readyAt, firstInput, activeMs, frameAt, source} = stop;
    stop = null;
    const event = {world, kind, reason, visible:duration(ms), signal, source,
      quickSkip:reason === "shuffle" && ms < 4000};
    // Preserve exits during loading, which have no successful timing event.
    // A frame is only a document load, even when the visitor stays.
    const observed = readyAt ?? frameAt;
    if (observed != null) event.afterSignal = duration(ms - observed);
    if (readyAt != null) {
      event.active = firstInput == null ? "none" : duration(activeMs);
      if (firstInput != null) event.firstInput = latency(firstInput - readyAt);
    }
    track("tour_exit", event);
  }
  document.addEventListener?.("visibilitychange", updateClock);
  window.addEventListener?.("pagehide", e => {
    if (!e.persisted) return leave("pagehide");
    suspended = true;
    updateClock();
  });
  window.addEventListener?.("pageshow", () => {
    suspended = false;
    updateClock();
  });
  window.TourStats = Object.freeze({
    stop(world, kind, action, source, context = {}) {
      if (!titles.has(world) || !actions.has(action) || !["pin","creator"].includes(kind) ||
          !["home","shared","directory","shuffle","back","retry"].includes(source)) return;
      leave(source);
      const fresh = !seen.has(world);
      seen.add(world);
      entry ??= source === "home"
        ? (["empty","saved"].includes(context.history) ? context.history : "unknown") : source;
      stop = {world, kind, source, ms:0, activeMs:0, signal:"none"};
      if (source === "shuffle" && Number.isFinite(context.inputAt) && context.inputAt >= 0 &&
          context.inputAt <= performance.now()) stop.inputAt = context.inputAt;
      updateClock();
      const event = {world, kind, action, source, fresh, entry};
      if (fresh && milestones.delete(seen.size)) event.milestone = String(seen.size);
      track("tour_stop", event);
    },
    browse(open) {
      browsing = !!open;
      updateClock();
    },
    // The verified player relays at most one trusted pulse per second.
    // Count only short gaps bracketed by input, with no idle tail. Pulses
    // never leave the page. Send buckets on the existing exit event only.
    interact(world) {
      if (stop?.readyAt == null || stop.world !== world) return;
      updateClock();
      if (stop.since == null) return;
      stop.firstInput ??= stop.ms;
      if (stop.lastInput != null && stop.ms - stop.lastInput <= 2500)
        stop.activeMs += stop.ms - stop.lastInput;
      stop.lastInput = stop.ms;
    },
    creatorStatus(world, status) {
      if (stop?.kind !== "creator" || stop.world !== world ||
          !["slow","timeout","error","retry"].includes(status)) return;
      if (status === "retry") {
        stop.signal = "none";
        stop.frameAt = null;
        stop.source = "retry";
      }
      track("creator_status", {world, status});
    },
    outbound(world) {
      if (titles.has(world)) track("random_original", {world});
    },
    share(world, method) {
      if (!titles.has(world) || !["native","copy"].includes(method)) return;
      const first = !shared;
      shared = true;
      track("world_share", {world, method, first});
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
      if (stop?.kind === "pin" && stop.world === world && outcome === "ready") {
        updateClock();
        stop.signal = "ready";
        stop.readyAt ??= stop.ms;
      }
      const metrics = {world, outcome, elapsed:latency(ms)};
      if (stop?.kind === "pin" && stop.world === world && stop.source === "home")
        metrics.entry = homeInterrupted ? "interrupted" : entry;
      if (timing && actions.has(timing.action) &&
          ["primed","preparing","cached","prefetch","cold"].includes(timing.path) &&
          [timing.download,timing.graphics].every(n=>Number.isFinite(n)&&n>=0)) {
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
    frame(world, ms, path) {
      if (!titles.has(world) || !Number.isFinite(ms) || ms < 0) return;
      const metrics = {world,elapsed:ms<2000?"under_2s":"2s+",frameTime:bucket(ms)};
      if (["external","shell","mirror","cached","preloading","preloaded","back"].includes(path)) metrics.path=path;
      if (stop?.kind === "creator" && stop.world === world) {
        metrics.source=stop.source;
        updateClock();
        if (stop.signal === "none" && !stop.interrupted) {
          if (stop.source === "home" && !homeInterrupted) {
            metrics.homeFrame = bucket(stop.since);
            metrics.entry = entry;
          } else if (stop.source === "shuffle" && stop.inputAt != null) {
            metrics.nextFrame = bucket(stop.since - stop.inputAt);
          }
        }
        stop.frameAt ??= stop.ms;
        stop.signal = "frame";
      }
      track("creator_frame_load",metrics);
    },
    crash(world) {
      if (titles.has(world)) track("world_crash", { world });
    },
  });
})();

// First-party random ID. Only send it on an interaction, never on a page load.
;(() => {
  if (!/^https:\/\/(www\.)?tabtourist\.com$/.test(location.origin) ||
      window.top !== window || navigator.webdriver || navigator.globalPrivacyControl ||
      navigator.doNotTrack === '1' || window.doNotTrack === '1') return

  const key = 'project-activity-v1'
  const hourMs = 3600000
  let retryAfter = 0
  async function record() {
    const hour = Math.floor(Date.now() / hourMs)
    const day = Math.floor(hour / 24)
    let state
    try { state = JSON.parse(localStorage.getItem(key) || 'null') } catch { return }
    // Retain the existing ID when upgrading a daily-only record.
    if (state?.hour === hour) {
      retryAfter = (hour + 1) * hourMs
      return
    }
    if (!state?.id || (state.day != null && day - state.day >= 30)) {
      state = { id: crypto.randomUUID(), day: null }
      localStorage.setItem(key, JSON.stringify(state))
    }
    const result = await fetch('https://igoyal.ai/api/mau', {
      method: 'POST', body: state.id, credentials: 'omit', referrerPolicy: 'no-referrer',
      keepalive: true, signal: AbortSignal.timeout(8000)
    })
    if (result.status === 204) {
      localStorage.setItem(key, JSON.stringify({ id: state.id, day, hour }))
      retryAfter = (hour + 1) * hourMs
    }
  }
  function interact(event) {
    if (!event.isTrusted || document.hidden || Date.now() < retryAfter) return
    retryAfter = Date.now() + 60000
    const task = navigator.locks ? navigator.locks.request(key, record) : record()
    task.catch(() => {})
  }
  for (const type of ['pointerdown', 'keydown', 'click']) {
    window.addEventListener(type, interact, { capture: true, passive: true })
  }
})()
