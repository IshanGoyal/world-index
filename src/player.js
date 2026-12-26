"use strict";

// Only reviewed, versioned builds are eligible. A catalog URL or user input
// can never become a script, a frame address or a message destination.
const LiveTour = (() => {
  // To pause one reviewed build for everyone, add disabled: true to its row.
  // The catalog and its link to the creator's original remain available.
  const lineup = [
    {
      id: "578a079f09ec",
      repo: "josemingorance/roadster-thrust",
      ref: "883c945be82dd6646456d1fab8532ccd1c35237f",
      files: [
        ["index.html", "6fb25fae002d92324003d0fbf0304790a2542da2"],
        [
          "build/three.min.js",
          "b14f47c0908bab15e890b468d53bb07db0be3a18",
          "mrdoob/three.js",
          "r128",
        ],
      ],
      hint: "WASD to drive · X to flip · C for camera",
      start: "go",
      credit: "madrid",
    },
    {
      id: "5c0c18eb5431",
      repo: "snowmaker/cargo-crane-operator",
      ref: "46200dbe5c43427e8b366e7fe9eacf3779ebcd76",
      files: [["web/index.html", "ae14e20220ad016a850967923d6bced317cf811b"]],
      hint: "Arrows to move · Space to lock · C for camera",
      start: "playShift",
      credit: "oakland",
    },
    {
      id: "d732d04c8f02",
      repo: "mwth666/nefu-campus-explorer",
      ref: "a82d82b9c3828b111ec33c560c84d3c1a4b4d946",
      files: [["dist/index.html", "cfc05273aabeb4a102dc03e83012914c0edd9a4c"]],
      hint: "WASD to walk · Drag to look · E to interact",
      start: "btn-start",
      credit: "harbin",
    },
    {
      id: "fadf3be5590b",
      repo: "snowmaker/under-the-street",
      ref: "a8bfd728ce18a61726455ac066bbdab09cd51c81",
      files: [["web/index.html", "a7c952ba0cb660fa223d07dd6573a4d6a49d03b0"]],
      hint: "WASD to dig · I / K for arm · Shift + Tab for X-ray",
      start: "free",
      credit: "san-francisco",
    },
    {
      id: "573e980c10b0",
      repo: "linxichen/sdu-night-patrol",
      ref: "c5b28da63e86dee634e307f328340d35e6268fd2",
      files: [
        ["index.html", "e552774166e498ad243af144d0fb48affd388c65"],
        ["game.js", "5f337a8d3af4631d21632bdcfe0ed42888caf990"],
        ["three.module.js", "d1ca4e03a9828b6210bdbb12d4725985746d4bb7"],
        ["map.json", "c0a07ecf6409f9254404b75fea0a867515326885"],
      ],
      hint: "WASD to walk · Click to look · N for night vision",
      start: "startBtn",
      credit: "hong-kong",
    },
  ];

  // Match the exact bytes in the reviewed Git tree, including line endings.
  async function matches(bytes, id) {
    const data = new Blob([`blob ${bytes.byteLength}\0`, bytes]);
    const digest = await crypto.subtle.digest("SHA-1", await data.arrayBuffer());
    return (
      Array.from(new Uint8Array(digest), (v) => v.toString(16).padStart(2, "0")).join("") === id
    );
  }
  // Delivery configuration can only remove reviewed games. Start the request
  // alongside game downloads. An unavailable status service never blocks play.
  const production = globalThis.location?.origin === "https://tabtourist.com";
  const localMirror = production || globalThis.location?.hostname === "127.0.0.1" ||
    globalThis.location?.hostname?.endsWith(".vercel.app");
  let remote = new Set(), manual = [], refreshed = 0, updating;
  const changes = new Set();
  function replacePauses(ids) {
    const next = new Set(lineup.filter(g => !g.disabled && ids.includes(g.id)).map(g => g.id));
    if (next.size === remote.size && [...next].every(id => remote.has(id))) return;
    remote = next;
    for (const listener of changes) listener();
  }
  async function refreshHealth() {
    if (!production || document.hidden || updating) return updating;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2400);
    updating = (async () => {
      try {
        const res = await fetch("/api/world-health", {credentials:"omit", redirect:"error",
          referrerPolicy:"no-referrer", signal:controller.signal});
        if (!res.ok) throw Error();
        const body = await res.json();
        if (!Array.isArray(body?.paused) || !body.paused.every(id => typeof id === "string") ||
            !Array.isArray(body.manual) || !body.manual.every(id => body.paused.includes(id))) throw Error();
        manual = body.manual.filter(id => lineup.some(g => g.id === id));
        refreshed = Date.now();
        replacePauses(body.paused);
      } catch {
        // A temporary outage is not a recovery. Fall back to the static roster
        // only after ten minutes without a fresh answer.
        if (Date.now() - refreshed > 600000) replacePauses(manual);
      } finally { clearTimeout(timeout); }
    })();
    try { await updating; } finally { updating = null; }
  }
  const healthReady = refreshHealth();
  // Never run an unconfirmed opener while waiting for a normal fast response.
  // Downloads already overlap this window. A slow control plane cannot stall
  // a warmed transition or hold the entire tour hostage.
  const gate = production ? Promise.race([healthReady,
    new Promise(resolve => setTimeout(resolve, 600))]) : null;
  if (production) {
    setInterval(refreshHealth, 20000);
    document.addEventListener("visibilitychange", refreshHealth);
    window.addEventListener("pageshow", e => { if (e.persisted) refreshHealth(); });
  }

  async function source(game, [path, id, repo = game.repo, ref = game.ref], signal) {
    const urls = [
      ...(localMirror ? ["/_worlds/" + id + ".bin"] : []),
      `https://raw.githubusercontent.com/${repo}/${ref}/${path}`,
      `https://cdn.jsdelivr.net/gh/${repo}@${ref}/${path}`,
    ];
    for (const url of urls) {
      if (signal.aborted) break;
      // Give a stalled host a bounded share of the overall 30-second budget.
      // Reset on progress so a large transfer on a slow link can finish.
      const controller = new AbortController();
      const abort = () => { clearTimeout(alarm); controller.abort(); };
      signal.addEventListener("abort", abort, {once:true});
      let alarm = setTimeout(abort, 5000);
      try {
        const response = await fetch(url, {
          signal: controller.signal, credentials: "omit", redirect: "error", referrerPolicy: "no-referrer",
        });
        if (!response.ok || controller.signal.aborted) continue;
        const max = 24 * 1024 * 1024;
        if (+response.headers?.get("content-length") > max) continue;
        let data;
        if (response.body?.getReader) {
          const reader = response.body.getReader(), chunks = [];
          let size = 0;
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            size += value.byteLength;
            if (size > max) throw Error("Oversized game file");
            clearTimeout(alarm);
            alarm = setTimeout(abort, 5000);
            chunks.push(value);
          }
          data = await new Blob(chunks).arrayBuffer();
        } else data = await response.arrayBuffer();
        if (!controller.signal.aborted && data.byteLength <= max && await matches(data, id))
          return new TextDecoder().decode(data);
      } catch {
        // Try the same revision on the next host, never unverified content.
      } finally {
        clearTimeout(alarm);
        signal.removeEventListener("abort", abort);
        controller.abort();
      }
    }
    throw new Error("Build unavailable");
  }

  // Runs *inside* an opaque frame. Tab cannot bubble out of a game. Install
  // this before the first game script so it also works after canvas focus.
  function relay(origin, key, start, preview) {
    const send = (action) => parent.postMessage({ key, action }, origin);
    const editing = (target) =>
      target?.isContentEditable || /^(INPUT|SELECT|TEXTAREA)$/.test(target?.tagName);
    // Under the Street listens for Tab to toggle X-ray. Let its existing
    // handlers see a local Shift+Tab on X, leaving both travel keys free.
    let forwarding = false;
    function xray(e) {
      if (
        !e.isTrusted || e.code !== "KeyX" || e.ctrlKey || e.altKey || e.metaKey ||
        e.shiftKey || e.isComposing || e.keyCode === 229 || editing(e.target)
      ) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat) return;
      forwarding = true;
      try {
        e.target.dispatchEvent(new KeyboardEvent(e.type, {
          key: "Tab", code: "Tab", keyCode: 9, which: 9, shiftKey: true,
          bubbles: true, cancelable: true,
        }));
      } finally {
        forwarding = false;
      }
    }
    // Opening the directory transfers focus out of the frame. The physical
    // keyup then lands in the parent, leaving the game's movement latched.
    const held = new Map();
    if (preview) {
      window.addEventListener("keyup", (e) => {
        held.delete(e.code);
        if (start === "free") xray(e);
      }, true);
      // Listen only for window blur, not focus changes between game elements.
      window.addEventListener("blur", () => {
        const releases = [...held.values()];
        held.clear();
        for (const { target, key, code, keyCode, location } of releases) {
          const receiver = target?.isConnected ? target : document;
          receiver.dispatchEvent(new KeyboardEvent("keyup", {
            key, code, keyCode, which: keyCode, location, bubbles: true, cancelable: true,
          }));
        }
      });
    }
    window.addEventListener(
      "keydown",
      (e) => {
        if (forwarding || e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.keyCode === 229)
          return;
        if (preview && e.isTrusted && !document.hasFocus()) {
          e.preventDefault();
          e.stopImmediatePropagation();
          return;
        }
        if (preview && start === "free" && e.code === "KeyX") return xray(e);
        if (preview && !editing(e.target) &&
            /^(Key[A-Z]|Arrow(Up|Down|Left|Right)|Space|ShiftLeft|ShiftRight)$/.test(e.code)) {
          held.set(e.code, e);
        }
        if (e.shiftKey && (!preview || e.key !== "Tab")) return;
        if (preview && e.key === "Tab" && editing(e.target)) return;
        if (e.key !== "Tab" && e.key !== "Escape") return;
        e.preventDefault();
        e.stopImmediatePropagation();
        if (e.isTrusted && !e.repeat) send(e.key === "Escape" ? "exit" : e.shiftKey ? "previous" : "next");
      },
      true,
    );
    let reported = false;
    const failed = () => {
      if (reported) return;
      reported = true;
      send("error");
    };
    window.addEventListener("error", failed);
    document.addEventListener("webglcontextcreationerror", failed, true);
    window.addEventListener(
      "load",
      () => {
        // Wait for the actual title control, including on slower GPUs. The
        // outer timeout remains cancellable until the first playable frame.
        function startWhenReady() {
          let button = start && document.getElementById(start);
          if (start === "free") button = document.querySelector('button[data-action="free"]');
          if (start === "playShift" && document.documentElement.classList.contains("touch"))
            button = document.getElementById("startTouch");
          if (button && !button.disabled && button.getClientRects().length) button.click();
          else if (start) {
            requestAnimationFrame(startWhenReady);
            return;
          }
          requestAnimationFrame(() => {
            // Some games blur the start button without focusing their canvas.
            const canvas = [...document.querySelectorAll("canvas")].find(
              (c) => c.getClientRects().length,
            );
            if (canvas && !canvas.hasAttribute("tabindex")) canvas.tabIndex = -1;
            if (canvas && document.activeElement === document.body && (!preview || document.hasFocus()))
              canvas.focus({ preventScroll: true });
            send("ready");
          });
        }
        requestAnimationFrame(startWhenReady);
      },
      { once: true },
    );
  }

  // Harbin ships keyboard and drag controls. Translate a phone's taps into
  // its existing movement keys without handling input outside this frame.
  function campusTouch() {
    if (!matchMedia("(pointer: coarse), (max-width: 600px)").matches) return;
    window.addEventListener("load", () => {
      const pad = document.createElement("div");
      pad.style.cssText =
        "position:fixed;z-index:100;bottom:max(18px,env(safe-area-inset-bottom));left:16px;display:grid;grid-template-columns:repeat(3,46px);gap:5px;touch-action:none";
      const release = new Map();
      for (const [label, key] of [
        ["Jump", "Space"],
        ["↑", "KeyW"],
        ["Use", "KeyE"],
        ["←", "KeyA"],
        ["↓", "KeyS"],
        ["→", "KeyD"],
      ]) {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = label;
        b.style.cssText =
          "height:46px;border:1px solid #fffa;background:#101723bb;border-radius:13px;color:white;font:600 14px system-ui;touch-action:none;user-select:none";
        const press = (type) =>
          window.dispatchEvent(
            new KeyboardEvent(type, {
              code: key,
              key: key === "Space" ? " " : key.slice(-1).toLowerCase(),
            }),
          );
        b.onpointerdown = (e) => {
          e.preventDefault();
          b.setPointerCapture(e.pointerId);
          press("keydown");
          b.style.background = "#635393";
          release.set(e.pointerId, () => {
            press("keyup");
            b.style.background = "#101723bb";
          });
        };
        b.onlostpointercapture = (e) => {
          release.get(e.pointerId)?.();
          release.delete(e.pointerId);
        };
        pad.append(b);
      }
      document.body.append(pad);
      window.addEventListener("pointerdown", (e) => {
        if (e.pointerType !== "touch" || e.target.tagName !== "CANVAS") return;
        const canvas = e.target;
        canvas.style.touchAction = "none";
        canvas.setPointerCapture(e.pointerId);
        const drag = (type, p) =>
          canvas.dispatchEvent(
            new MouseEvent(type, { bubbles: true, clientX: p.clientX, clientY: p.clientY }),
          );
        drag("mousedown", e);
        canvas.onpointermove = (p) => {
          if (p.pointerId === e.pointerId) drag("mousemove", p);
        };
        canvas.onlostpointercapture = (p) => {
          canvas.onpointermove = null;
          drag("mouseup", p);
        };
      });
    });
  }

  function page(game, [html, script, three, map], key, origin, preview = false) {
    // Use pinned scripts instead of remote dependencies. Map data is read
    // locally. The Hong Kong score lasts only until you leave the stop.
    if (game.credit === "madrid") {
      html = html
        .replace(/<link rel="stylesheet"[^>]*>/i, "")
        .replace(
          "</head>",
          `<style>
          @media(max-width:620px) {
            #touch.live{display:block}
            .hud-br,.legend,#btnFlip,#btnStyle,.hud-tr .fc,.hud-tl .where{display:none}
            .hud-tl{left:8px;top:8px;padding:8px}
            .hud-tl .speed{font-size:32px}
            .hud-tl .data{font-size:10px;gap:5px}
            .hud-tr{right:8px;top:8px;max-width:43vw}
            .hud-tr .sheet{padding:8px}
            .hud-tr .gauge{width:34vw}
            .hud-tr .row{max-width:43vw;gap:4px}
            .hud-tr .chip{font-size:10px;min-height:30px}
          }
          @media(max-width:359px){.tbtn{width:52px;height:52px}}
          </style></head>`,
        )
        .replace(
          '<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>',
          () => `<script>${script}\n</script>`,
        );
    }
    // Preserve each game's own touch controls for narrow in-app browsers,
    // including those that report a mouse as the primary pointer.
    if (game.credit === "oakland") {
      html = html.replace(
        "matchMedia('(pointer: coarse)')",
        "matchMedia('(pointer: coarse), (max-width: 600px)')",
      );
    }
    if (game.credit === "hong-kong") {
      const moduleCode = script
        .replace("navigator.maxTouchPoints>0", "navigator.maxTouchPoints>0||innerWidth<=600")
        .replace(
          "import * as THREE from 'three';",
          `import * as THREE from "data:text/javascript;base64,${btoa(unescape(encodeURIComponent(three)))}";\nconst best=new Map();const localStorage={getItem:k=>best.get(k),setItem:(k,v)=>best.set(k,v)};`,
        )
        .replace(
          "const res=await fetch('./map.json',{cache:'force-cache'});",
          () => `const res={json:()=> (${map})};`,
        );
      html = html.replace(
        /<script type="importmap">[\s\S]*?<script type="module" src="\.\/game.js"><\/script>/,
        () => `<script type="module">${moduleCode}\n</script>`,
      );
    }
    const policy =
      "default-src 'none'; base-uri 'none'; form-action 'none'; script-src 'unsafe-inline' data:; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; worker-src blob: data:; connect-src data: blob:";
    const args = JSON.stringify([origin === "null" ? "*" : origin, key, game.start, preview]);
    const touch = game.credit === "harbin" ? `(${campusTouch})();` : "";
    return html.replace(
      /<head>/i,
      () =>
        `<head><meta http-equiv="Content-Security-Policy" content="${policy}"><meta name="referrer" content="no-referrer"><script>(${relay})(...${args});${touch}</script>`,
    );
  }

  function create(byId, $, options = {}) {
    const preview = options.preview === true;
    const eligible = lineup.filter(
      (g) => !g.disabled && byId.get(g.id)?.repo === "https://github.com/" + g.repo,
    );
    const ordered = preview && Array.isArray(options.order)
      ? [...new Set(options.order)].map((id) => eligible.find((g) => g.id === id)).filter(Boolean)
      : [];
    const games = ordered.length ? ordered : eligible;
    const modal = $("player"),
      screen = $("screen"),
      next = $("liveNext");
    const lastKey = "tab-tourist.last-world";
    const history = [];
    const canFocus = () => !preview || options.canFocus?.() !== false;
    const focus = () => {
      if (modal.open && canFocus()) (active?.frame ?? next).focus({ preventScroll: true });
    };
    let position = 0,
      offset = 0,
      lastId,
      active,
      returnTo,
      upcoming;

    // Two failed launches within five minutes pause automatic visits for five
    // minutes on this page only. A manual retry can clear the pause sooner.
    const now = () => globalThis.performance?.now() ?? Date.now();
    const faults = new Map();
    const cooldown = 5 * 60 * 1000;
    function failures(id) {
      const fault = faults.get(id);
      return fault && now() < fault.until ? fault.count : 0;
    }
    const paused = (game) => remote.has(game.id) || failures(game.id) >= 2;

    // Rotate the reviewed order once per tour. The counter, Back and warmup
    // all use the same starting point, even when the tour wraps around.
    const gameAt = (at) => games[(offset + at) % games.length];
    function randomStart() {
      if (games.length === 1) return 0;
      if (lastId == null) {
        try {
          lastId = window.sessionStorage?.getItem(lastKey);
        } catch {
          // Storage may be blocked. The current page still remembers its last stop.
        }
      }
      const available = games.filter((game) => !paused(game));
      const choices = available.filter((game) => game.id !== lastId);
      if (!choices.length) return games.indexOf(available[0] ?? games[0]);
      return games.indexOf(choices[Math.floor(Math.random() * choices.length)]);
    }
    function neighbor(direction) {
      for (let step = 1; step <= games.length; step++) {
        const at = (position + direction * step + games.length) % games.length;
        if (!paused(gameAt(at))) return at;
      }
      // Every stop is paused. Leave the original links and manual retries
      // browsable without starting another download.
      return (position + direction + games.length) % games.length;
    }

    // Warm at most one stop. Never instantiate a second game or prefetch
    // before a tour starts. Avoid spending a phone's data on a 10 MB shift.
    // A short, bounded LRU for verified source strings only. Always build a
    // fresh frame, session key and relay, even when revisiting a warm stop.
    const cache = new Map();
    let cacheSize = 0;
    async function read(game, controller) {
      if (cache.has(game)) {
        const entry = cache.get(game);
        cache.delete(game);
        cache.set(game, entry);
        return entry.files;
      }
      const files = await Promise.all(game.files.map((file) => source(game, file, controller.signal)));
      if (preview && !controller.signal.aborted) {
        const size = files.reduce((sum, s) => sum + 2 * s.length, 0);
        const limit = 32 * 1024 * 1024;
        if (size <= limit) {
          while (cache.size >= 3 || cacheSize + size > limit) {
            const oldest = cache.keys().next().value;
            cacheSize -= cache.get(oldest).size;
            cache.delete(oldest);
          }
          cache.set(game, { files, size });
          cacheSize += size;
        }
      }
      return files;
    }
    function cancelWarmup() {
      upcoming?.controller.abort();
      upcoming = null;
    }
    function warm() {
      if (
        !window.matchMedia?.("(pointer: fine)").matches ||
        document.hidden ||
        window.navigator?.connection?.saveData ||
        /^(slow-2g|2g|3g)$/.test(window.navigator?.connection?.effectiveType)
      )
        return;
      const game = gameAt(neighbor(1));
      if (game === gameAt(position) || paused(game) || cache.has(game)) return;
      const controller = new AbortController();
      upcoming = { game, controller, files: read(game, controller).catch(() => null) };
    }
    function report(event) {
      try {
        event();
      } catch {
        // A blocked or broken analytics client must never interrupt the tour.
      }
    }
    // A warmed build has no session until the visitor asks to play it.
    function finish(outcome) {
      if (active.outcome) return;
      active.outcome = outcome;
      if (outcome === "ready") faults.delete(active.id);
      const total = now() - active.started;
      const timing = {
        path: active.path, action: active.navigation,
        handoff: (active.requested ?? active.started) - active.started,
        download: (active.mounted ?? now()) - (active.requested ?? active.started),
        graphics: active.mounted == null ? 0 : now() - active.mounted,
        total,
      };
      active.timing = timing;
      report(() => preview && options.measure
        ? window.TourStats?.result(active.id, outcome, total, timing)
        : window.TourStats?.result(active.id, outcome, total));
    }
    function clear(outcome = "skipped") {
      if (!active) return;
      finish(outcome);
      clearTimeout(active.timer);
      active.controller.abort();
      active = null;
      screen.replaceChildren();
    }
    function leave() {
      cancelWarmup();
      clear();
      history.length = 0;
      cache.clear();
      cacheSize = 0;
      modal.close();
      returnTo?.focus({ preventScroll: true });
    }
    function menu() {
      if (preview && options.onMenu) {
        if (canFocus()) options.onMenu();
      } else leave();
    }
    function showRetry(message) {
      cancelWarmup();
      $("loading").hidden = false;
      $("loadText").textContent = message;
      $("retry").hidden = false;
      $("loading").classList.remove("waiting");
      focus();
      if (preview) options.onFail?.(byId.get(gameAt(position).id));
    }
    const pausedMessage = "This world is temporarily paused. Try again or open the original.";
    function fail(outcome, reason = "Couldn’t load this world.") {
      // A disconnected browser or throttled background tab is poor evidence
      // of a broken game. Skips, warmups and late frame errors never call fail.
      if (window.navigator?.onLine !== false && !document.hidden) {
        const { id } = active;
        faults.set(id, { count: failures(id) + 1, until: now() + cooldown });
      }
      clear(outcome);
      showRetry(paused(gameAt(position)) ? pausedMessage : reason + " Try again or skip ahead.");
    }
    async function load(at, navigation = "start", explicit = false) {
      if (!modal.open) return;
      clear();
      position = (at + games.length) % games.length;
      const game = gameAt(position),
        w = byId.get(game.id);
      $("liveTitle").textContent = w.name;
      $("liveMaker").textContent = `${w.place} · ${w.maker}`;
      $("liveHint").textContent = preview && game.start === "free"
        ? game.hint.replace("Shift + Tab", "X")
        : game.hint;
      $("liveCount").textContent = `${position + 1} / ${games.length}`;
      $("original").href = w.url;
      $("original").setAttribute("aria-label", `Open ${w.name} in a new tab`);
      $("credits").href =
        "https://github.com/IshanGoyal/world-index/blob/main/TOUR.md#" + game.credit;
      if (preview) options.onChange?.(w);
      if (remote.has(game.id)) {
        showRetry("This world is paused. Open the original or skip ahead.");
        $("retry").hidden = true;
        return;
      }
      if (!explicit && paused(game)) return showRetry(pausedMessage);
      lastId = game.id;
      try {
        window.sessionStorage?.setItem(lastKey, lastId);
      } catch {
        // A failed write only affects the next reload.
      }
      $("loading").hidden = false;
      $("loading").classList.add("waiting");
      $("loadText").textContent = `Loading ${w.name}…`;
      $("retry").hidden = true;
      focus();
      if (upcoming?.game !== game) cancelWarmup();
      const cached = upcoming;
      upcoming = null;
      const session = (active = {
        controller: cached?.controller ?? new AbortController(),
        id: game.id,
        started: now(), navigation, explicit,
        path: cache.has(game) ? "cached" : cached ? "prefetch" : "cold",
        timer: setTimeout(() => {
          if (active === session) fail("download_timeout", "Download timed out.");
        }, 30000),
      });
      report(() => window.TourStats?.load(game.id, navigation));
      try {
        session.requested = now();
        let files = cached && (await cached.files);
        if (active !== session) return;
        if (!files) {
          if (cached) session.path = "cold";
          files = await read(game, session.controller);
        }
        if (active !== session) return;
        if (gate) await gate;
        if (active !== session) return;
        // Large scenes can spend longer compiling shaders in software than
        // fetching the game. The player stays responsive during both phases.
        clearTimeout(session.timer);
        session.mounted = now();
        $("loadText").textContent = "Starting " + w.name + "…";
        session.timer = setTimeout(() => {
          if (active === session && !session.outcome)
            fail("graphics_timeout", "Graphics took too long to start.");
        }, 90000);
        const frame = (session.frame = document.createElement("iframe"));
        session.key = crypto.randomUUID();
        frame.setAttribute(
          "sandbox",
          game.credit === "hong-kong" ? "allow-scripts allow-pointer-lock" : "allow-scripts",
        );
        frame.referrerPolicy = "no-referrer";
        frame.title = w.name;
        frame.srcdoc = page(game, files, session.key, location.origin, preview);
        screen.replaceChildren(frame);
        focus();
      } catch {
        if (active === session) fail(session.frame ? "startup_error" : "download_error");
      }
    }
    function start(id) {
      if (modal.open || !games.length) return;
      const at = id == null ? 0 : games.findIndex((g) => g.id === id);
      if (at < 0) return;
      returnTo = document.activeElement === document.body ? $("skip") : document.activeElement;
      modal.showModal();
      offset = id == null ? randomStart() : 0;
      return load(at, "start", id != null);
    }
    function travel(at, navigation, explicit = false) {
      if (!modal.open) return;
      // A lone working game should stay mounted even if its neighbors are paused.
      if (at === position && active) return focus();
      if (preview && navigation !== "previous" && at !== position) {
        if (history.length === 100) history.shift();
        history.push(position);
      }
      return load(at, navigation, explicit);
    }
    function open(id) {
      const index = games.findIndex((game) => game.id === id);
      if (index < 0) return;
      if (!modal.open) return start(id);
      // Counter, history and warmup use positions relative to the random opener.
      const at = (index - offset + games.length) % games.length;
      return travel(at, at === position ? "retry" : "start", true);
    }
    function advance() {
      if (modal.open) return travel(neighbor(1), "next");
    }
    function previous() {
      if (!modal.open) return;
      while (history.length) {
        const at = history.pop();
        if (at !== position && !paused(gameAt(at))) return travel(at, "previous");
      }
      return travel(neighbor(-1), "previous");
    }
    next.onclick = advance;
    $("livePrev").onclick = previous;
    $("retry").onclick = () => load(position, "retry", true);
    $("leave").onclick = menu;
    modal.addEventListener("cancel", (e) => {
      e.preventDefault();
      menu();
    });
    window.addEventListener("message", (e) => {
      if (
        !active?.frame ||
        !modal.open ||
        e.origin !== "null" ||
        e.source !== active.frame.contentWindow ||
        e.data?.key !== active.key
      )
        return;
      switch (e.data.action) {
        case "next":
          if (canFocus()) advance();
          break;
        case "previous":
          if (preview && canFocus()) previous();
          break;
        case "exit":
          menu();
          break;
        case "error":
          if (active.outcome === "ready") {
            // Report a late frame error once. A recoverable error needn't end play.
            if (!active.crashed) report(() => window.TourStats?.crash(active.id));
            active.crashed = true;
          } else fail("startup_error", "This game couldn’t start in your browser.");
          break;
        case "ready":
          if ($("loading").hidden) return;
          finish("ready");
          clearTimeout(active.timer);
          active.ready = true;
          $("loading").hidden = true;
          warm();
          if (document.activeElement === next || document.activeElement === active.frame)
            focus();
          if (preview) options.onReady?.(byId.get(gameAt(position).id), active.timing);
          break;
      }
    });
    const available = () => games.some(g => !remote.has(g.id));
    if (production) changes.add(() => {
      if (upcoming && remote.has(upcoming.game.id)) cancelWarmup();
      if (modal.open && !available()) {
        leave();
        if (preview) location.replace("/catalog.html");
      } else if (active && remote.has(active.id)) {
        // Rebase a paused initial choice, keeping the visible counter and
        // the next prefetch aligned with the actual opening game.
        if (active.explicit) {
          load(position, "retry", true);
        } else if (!position && !history.length) {
          offset = randomStart();
          load(0, "start");
        } else advance();
      } else if (modal.open && !active && !remote.has(gameAt(position).id)) {
        $("retry").hidden = false;
        $("loadText").textContent = "Try this world again or skip ahead.";
      }
      options.onRoster?.();
    });
    return {
      start,
      get available() { return available(); },
      open,
      previous,
      advance,
      focus,
      isPlaying: () => !!active?.ready && modal.open,
      has: (id) => !remote.has(id) && games.some((g) => g.id === id),
      keydown(e) {
        if (e.defaultPrevented || !modal.open || !canFocus()) return;
        if (e.shiftKey && (!preview || e.key !== "Tab")) return;
        if (preview && (e.metaKey || e.ctrlKey || e.altKey || e.isComposing || e.keyCode === 229))
          return;
        if (e.key === "Escape") {
          e.preventDefault();
          if (!preview || !e.repeat) menu();
        }
        // During a download there is no frame to receive the next keystroke.
        if (
          e.key === "Tab" &&
          (preview
            ? !e.target?.isContentEditable && !/^(INPUT|SELECT|TEXTAREA)$/.test(e.target?.tagName)
            : e.target === next || e.target === modal || e.target === document.body)
        ) {
          e.preventDefault();
          if (!e.repeat) e.shiftKey ? previous() : advance();
        }
      },
    };
  }
  return { create, lineup, matches, page, relay, healthReady, paused: () => [...remote], manual: () => manual.slice() };
})();
if (typeof module !== "undefined" && module.exports) module.exports = LiveTour;
