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
      hint: "WASD to drive, X to flip, C for camera",
      start: "go",
      credit: "madrid",
    },
    {
      id: "5c0c18eb5431",
      repo: "snowmaker/cargo-crane-operator",
      ref: "46200dbe5c43427e8b366e7fe9eacf3779ebcd76",
      files: [["web/index.html", "ae14e20220ad016a850967923d6bced317cf811b"]],
      hint: "Arrows to move, Space to lock, C for camera",
      start: "playShift",
      credit: "oakland",
    },
    {
      id: "d732d04c8f02",
      repo: "mwth666/nefu-campus-explorer",
      ref: "a82d82b9c3828b111ec33c560c84d3c1a4b4d946",
      files: [["dist/index.html", "cfc05273aabeb4a102dc03e83012914c0edd9a4c"]],
      hint: "WASD to walk, Drag to look, E to interact",
      start: "btn-start",
      credit: "harbin",
    },
    {
      id: "fadf3be5590b",
      repo: "snowmaker/under-the-street",
      ref: "a8bfd728ce18a61726455ac066bbdab09cd51c81",
      files: [["web/index.html", "a7c952ba0cb660fa223d07dd6573a4d6a49d03b0"]],
      hint: "WASD to dig, I / K for arm, Shift + Tab for X-ray",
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
      hint: "WASD to walk, Click to look, N for night vision",
      start: "startBtn",
      credit: "hong-kong",
    },
  ];

  // Match the exact bytes in the reviewed Git tree, including line endings.
  // Assemble the Git header and streamed bytes once. The decoder consumes
  // a view of the same buffer after verification, even for the 9 MB crane.
  async function verified(chunks, size, id) {
    const header = `blob ${size}\0`;
    const data = new Uint8Array(header.length + size);
    for (let i = 0; i < header.length; i++) data[i] = header.charCodeAt(i);
    let at = header.length;
    for (const chunk of chunks) {
      data.set(chunk, at);
      at += chunk.byteLength;
    }
    if (at !== data.length) return null;
    const digest = await crypto.subtle.digest("SHA-1", data);
    const hash = Array.from(new Uint8Array(digest), v => v.toString(16).padStart(2, "0")).join("");
    return hash === id ? data.subarray(header.length) : null;
  }
  async function matches(bytes, id) {
    return !!(await verified([new Uint8Array(bytes)], bytes.byteLength, id));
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

  // The optional Cargo entry files omit unseen assets from one exact build.
  // Pin their bytes separately. Neither the manifest nor a URL chooses code.
  const cargo = Object.freeze({
    original: "ae14e20220ad016a850967923d6bced317cf811b",
    desktop: "62e3ecd758db855740f3f190bdc59e291e50b04d",
    phone: "ea0ce10fb448807821c5af1a928e5b9b8fff9fec",
  });
  const harbin = Object.freeze({
    original: "cfc05273aabeb4a102dc03e83012914c0edd9a4c",
    variant: "fb6055e907ab7ed8e34e53f442b0d753169aa142",
  });
  const smallScreen = () => !!globalThis.matchMedia?.("(pointer: coarse), (max-width: 600px)").matches;

  function cargoEntry(game) {
    if (game.credit==="oakland" && game.files[0][1]===cargo.original)
      return smallScreen() ? cargo.phone : cargo.desktop;
  }
  // A foreground visit inherits its prefetch signal. Remember a stalled
  // mirror only for that file and that visit, never for other games or Retry.
  const stalledMirrors = new WeakMap();
  async function source(game, [path, id, repo = game.repo, ref = game.ref], signal, entry, background=false) {
    // Cache keys are immutable Git object IDs. Verify even a browser cache hit.
    const variant = id === harbin.original ? harbin.variant : id === cargo.original ? entry : null;
    const smaller = localMirror && variant ? "/_worlds/" + variant + ".bin" : null;
    // A transport hint can only select a local inert attachment. Always
    // verify the decoded bytes against the original game inventory below.
    function transport(hash) {
      if (!localMirror || !hash || typeof DecompressionStream !== "function") return null;
      // A fresh export provides the table before begin(). Also accept the
      // late table in cached catalogs during a rolling deployment.
      const hint = typeof PinTransfers !== "undefined" ? PinTransfers[hash] :
        typeof PlayTransfers !== "undefined" && PlayTransfers[hash];
      return typeof hint === "string" && /^[0-9a-f]{40}$/.test(hint)
        ? "/_worlds/" + hint + ".bin" : null;
    }
    const compact = transport(variant);
    const packed = transport(id);
    const mirrors = [
      ...(compact ? [compact] : []),
      ...(smaller ? [smaller] : []),
      ...(packed ? [packed] : []),
      ...(localMirror ? ["/_worlds/" + id + ".bin"] : []),
    ];
    const upstream = [
      `https://raw.githubusercontent.com/${repo}/${ref}/${path}`,
      `https://cdn.jsdelivr.net/gh/${repo}@${ref}/${path}`,
    ];
    while (!signal.aborted && (mirrors.length || upstream.length)) {
      // Cargo has four copies on the same host. After an idle timeout,
      // try a different host before spending another 5s on each copy.
      // Missing or corrupt files still fall through to the next local copy.
      const stalled = stalledMirrors.get(signal)?.has(id);
      if (background && localMirror && (stalled || !mirrors.length)) break;
      const url = stalled ? upstream.shift() ?? mirrors.shift() : mirrors.shift() ?? upstream.shift();
      // Give a stalled host a bounded share of the overall 30-second budget.
      // Reset on progress so a large transfer on a slow link can finish.
      const controller = new AbortController();
      const abort = () => { clearTimeout(alarm); controller.abort(); };
      signal.addEventListener("abort", abort, {once:true});
      function idle() {
        if (url.startsWith("/_worlds/")) {
          if (!stalledMirrors.has(signal)) stalledMirrors.set(signal, new Set());
          stalledMirrors.get(signal).add(id);
        }
        abort();
      }
      let alarm = setTimeout(idle, 5000);
      try {
        const response = await fetch(url, {
          priority: background ? "low" : "high",
          ...(url.startsWith("/_worlds/") ? {cache:"force-cache"} : {}),
          signal: controller.signal, credentials: "omit", redirect: "error", referrerPolicy: "no-referrer",
        });
        if (!response.ok || controller.signal.aborted) continue;
        const max = 24 * 1024 * 1024;
        if (+response.headers?.get("content-length") > max) continue;
        const chunks = [];
        let size = 0;
        const body = url === packed || url === compact
          ? response.body.pipeThrough(new DecompressionStream("gzip")) : response.body;
        if (body?.getReader) {
          const reader = body.getReader();
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            if (!value.byteLength) continue;
            size += value.byteLength;
            if (size > max) throw Error("Oversized game file");
            clearTimeout(alarm);
            alarm = setTimeout(idle, 5000);
            chunks.push(value);
          }
        } else {
          const bytes = new Uint8Array(await response.arrayBuffer());
          size = bytes.byteLength;
          chunks.push(bytes);
        }
        clearTimeout(alarm);
        if (controller.signal.aborted || size > max) continue;
        const data = await verified(chunks, size, url === smaller || url === compact ? variant : id);
        if (data && !controller.signal.aborted) return new TextDecoder().decode(data);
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
  function relay(origin, key, start, preview, staged = false) {
    const send = (action) => parent.postMessage({ key, action }, origin);
    // A primed scene stops at its own Start control. Never simulate a click,
    // start its audio or leave its render loop spinning before it is selected.
    let promote, retired = false, onPlayable, setBrowsing, yieldingUntil = 0;
    // An explicit canvas snapshot may be requested while the game is asleep.
    const captureFrame = window.requestAnimationFrame?.bind(window) ?? globalThis.requestAnimationFrame;
    if (preview) {
      const audio = new Set();
      if (window.AudioContext) {
        const Original = window.AudioContext;
        window.AudioContext = class extends Original {
          constructor(...args) {
            super(...args);
            audio.add(this);
            this.addEventListener("statechange", () => {
              if (this.state === "closed") audio.delete(this);
            });
          }
        };
      }
      window.addEventListener("message", e => {
        if (retired || e.source !== parent || (origin !== "*" && e.origin !== origin) ||
            e.data?.key !== key) return;
        if (e.data.action === "suspend") return setBrowsing?.(true);
        if (e.data.action === "resume") return setBrowsing?.(false);
        if (e.data.action !== "retire") return;
        // The old frame will never be reactivated. Stop queuing render work
        // while the new frame takes focus and the host schedules removal.
        retired = true;
        window.requestAnimationFrame = () => 0;
        for (const ctx of audio) ctx.close().catch(() => {});
        for (const media of document.querySelectorAll("audio,video")) media.pause();
      });
    }
    if (staged || (preview && window.requestAnimationFrame && window.cancelAnimationFrame)) {
      const raf = window.requestAnimationFrame.bind(window);
      const cancel = window.cancelAnimationFrame.bind(window);
      // Remember only contexts created by the game itself. Calling getContext
      // on untouched canvases here would reserve them for the wrong renderer.
      const canvas = window.HTMLCanvasElement?.prototype;
      const getContext = canvas?.getContext;
      const contexts = new Set();
      function observe(...args) {
        const ctx = getContext.apply(this, args);
        if (ctx?.fenceSync) contexts.add(ctx);
        return ctx;
      }
      if (getContext) canvas.getContext = observe;
      // A software rasterizer can queue seconds of draws ahead of a key.
      // Keep at most one live game frame in flight. Poll once per display
      // tick without blocking input. Never gate the initial scene or HUD.
      let software, fence, submitted, checked, busy = false;
      onPlayable = () => {
        if (canvas?.getContext === observe) canvas.getContext = getContext;
        for (const gl of contexts) {
          try {
            const ext = gl.getExtension("WEBGL_debug_renderer_info");
            if (ext && /swiftshader|llvmpipe|software/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL))) {
              software = gl;
              break;
            }
          } catch {}
        }
        contexts.clear();
        // Only a playable frame may sleep. Loading, standby fences and
        // activation all need their regular animation callbacks.
        setBrowsing = pauseFrames;
      };
      function blocked(t) {
        if (yieldingUntil && t < yieldingUntil) return true;
        if (!software || !fence || submitted === t) return false;
        if (checked === t) return busy;
        checked = t;
        try {
          const status = software.clientWaitSync(fence, 0, 0);
          busy = status === software.TIMEOUT_EXPIRED && t - submitted < 250;
          if (!busy) {
            software.deleteSync(fence);
            fence = null;
            // Let a stalled draw through, then resume pacing on the next
            // timestamp. Only a broken wait disables GPU polling for good.
            if (status === software.WAIT_FAILED) software = null;
            else if (status === software.TIMEOUT_EXPIRED) submitted = t;
          }
          return busy;
        } catch { software = null; return false; }
      }
      const queued = new Map();
      let paused = false, id = 0;
      const schedule = (ticket, fn) => {
        const task = {fn};
        queued.set(ticket, task);
        if (!paused) task.handle = raf(t => {
          if (paused || retired || queued.get(ticket) !== task) return;
          if (blocked(t)) return schedule(ticket, fn);
          queued.delete(ticket);
          fn(t);
          if (software && submitted !== t) {
            try {
              submitted = t;
              fence = software.fenceSync(software.SYNC_GPU_COMMANDS_COMPLETE, 0);
              if (fence) software.flush();
              else software = null;
            } catch { software = null; }
          }
        });
      };
      window.requestAnimationFrame = fn => { schedule(++id, fn); return id; };
      window.cancelAnimationFrame = ticket => {
        const task = queued.get(ticket);
        if (task?.handle != null) cancel(task.handle);
        queued.delete(ticket);
      };
      function pauseFrames(value) {
        if (paused === value) return;
        paused = value;
        for (const [ticket, task] of queued) {
          if (!paused) schedule(ticket, task.fn);
          else if (task.handle != null) {
            cancel(task.handle);
            task.handle = null;
          }
        }
      }
      // A selected standby can still be loading or waiting for an enabled
      // title button. Latch activation now, without starting until the title
      // is ready. Once paused, the same authenticated message resumes it.
      let resume;
      function activate(e) {
        if (retired || e.source !== parent || (origin !== "*" && e.origin !== origin) ||
            e.data?.key !== key || e.data.action !== "activate") return;
        window.removeEventListener("message", activate);
        staged = false;
        resume?.();
      }
      if (staged) window.addEventListener("message", activate);
      promote = begin => {
        pauseFrames(true);
        if (canvas?.getContext === observe) canvas.getContext = getContext;
        // Drawing can just enqueue shader compilation and rasterization.
        // Poll WebGL2 fences without blocking the current game's renderer.
        const pending = new Map();
        for (const gl of contexts) {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          if (sync) { pending.set(gl, sync); gl.flush(); }
        }
        function prepared() {
          if (!paused) return;
          for (const [gl, sync] of pending) {
            const result = gl.clientWaitSync(sync, 0, 0);
            if (result === gl.TIMEOUT_EXPIRED) continue;
            gl.deleteSync(sync);
            pending.delete(gl);
            if (result === gl.WAIT_FAILED || gl.isContextLost()) return send("error");
          }
          if (pending.size) raf(prepared);
          else send("primed");
        }
        resume = () => {
          for (const [gl, sync] of pending) gl.deleteSync(sync);
          pending.clear();
          pauseFrames(false);
          begin();
        };
        prepared();
      };
    }
    const editing = (target) =>
      target?.isContentEditable || /^(INPUT|SELECT|TEXTAREA)$/.test(target?.tagName);
    // Relay only a local pulse. Never send keys, pointer positions or text.
    // A primed scene, automatic Start click and hover are not user input.
    let nextPulse = Infinity;
    function pulse(e) {
      if (!preview || retired || !e.isTrusted || document.hidden ||
          e.ctrlKey || e.metaKey || e.altKey || editing(e.target)) return;
      const now = performance.now();
      if (now < nextPulse) return;
      nextPulse = now + 1000;
      send("interact");
    }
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
      window.addEventListener("pointerdown", pulse, {capture:true, passive:true});
      window.addEventListener("pointermove", e => {
        if (e.buttons) pulse(e);
      }, {capture:true, passive:true});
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
        if (preview && /^(Key[A-Z]|Digit[0-9]|Arrow(Up|Down|Left|Right)|Space|Enter)$/.test(e.code))
          pulse(e);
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
        if (preview && e.key==="Tab" && e.isTrusted && e.repeat && !e.shiftKey) {
          send("repeat-next");
          return;
        }
        if (e.isTrusted && !e.repeat) {
          // Yield immediately, before the async retire message. A rejected
          // trip (e.g. Shift+Tab at the first stop) resumes automatically.
          if (preview && e.key === "Tab") yieldingUntil = performance.now() + 64;
          send(e.key === "Escape" ? "exit" : e.shiftKey ? "previous" : "next");
        }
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
          if (reported) return;
          let button = start && document.getElementById(start);
          if (start === "free") button = document.querySelector('button[data-action="free"]');
          if (start === "playShift" && document.documentElement.classList.contains("touch")) {
            if (window.__touch?.lost) return failed();
            button = document.getElementById("startTouch");
          }
          if (button && !button.disabled && button.getClientRects().length) {
            if (staged) return promote(startWhenReady);
            button.click();
          }
          else if (start) {
            requestAnimationFrame(startWhenReady);
            return;
          }
          requestAnimationFrame(function awaitControl() {
            if (reported) return;
            // Starting is asynchronous in the phone edition of Oakland. Poll
            // game-owned state after one click, never a timer or a title image.
            let playable = true;
            if (start === "playShift") {
              if (document.documentElement.classList.contains("touch")) {
                const cover = document.getElementById("touchLoad");
                if (window.__touch?.lost) return failed();
                playable = window.__touch?.ready && window.__game?.screen === "play" &&
                  (!cover || cover.hidden);
              } else playable = window.__game?.screen === "game" &&
                !!document.getElementById("hud")?.getClientRects().length;
            } else if (start === "go") {
              playable = document.getElementById("start")?.hidden;
            } else if (start === "btn-start") {
              playable = window.__game?.state === "playing" && window.__game.tourDrawn !== false;
            } else if (start === "startBtn") {
              playable = window.__game?.state === "play";
            } else if (start === "free") {
              const mode = document.body?.dataset?.mode;
              if (mode === "unsupported") return failed();
              playable = mode === "play";
            }
            if (!playable) return requestAnimationFrame(awaitControl);
            // Some games blur the start button without focusing their canvas.
            const canvas = [...document.querySelectorAll("canvas")].find(
              (c) => c.getClientRects().length,
            );
            if (canvas && !canvas.hasAttribute("tabindex")) canvas.tabIndex = -1;
            if (canvas && document.activeElement === document.body && (!preview || document.hasFocus()))
              canvas.focus({ preventScroll: true });
            onPlayable?.();
            send("ready");
            nextPulse = 0;
            if (preview && canvas && canvas.width >= 200) watchScene();
          });
        }
        if (preview && ["playShift", "go", "btn-start", "startBtn", "free"].includes(start))
          startWhenReady();
        else requestAnimationFrame(startWhenReady);
      },
      { once: true },
    );

    // Only our five local sandbox builds receive this request. Sample the
    // actual game canvas, never DOM text, other tabs, a camera or the screen.
    function watchScene() {
      let pending = false;
      function capture(attempt = 0) {
        pending = false;
        if (retired) return;
        try {
          const source = [...document.querySelectorAll("canvas")].filter(c =>
            c.width >= 200 && c.height >= 100 && c.getClientRects().length)
            .sort((a,b) => b.clientWidth*b.clientHeight - a.clientWidth*a.clientHeight)[0];
          if (!source) return;
          const out = document.createElement("canvas");
          out.width = 400;
          out.height = 225;
          const ctx = out.getContext("2d", {willReadFrequently:true});
          const scale = Math.max(400/source.width, 225/source.height);
          const w = source.width*scale, h = source.height*scale;
          ctx.drawImage(source, (400-w)/2, (225-h)/2, w, h);
          // A WebGL buffer may already be cleared. Keep the reviewed image.
          const pixels = ctx.getImageData(0,0,400,225).data;
          let dark=0, light=0, filled=0;
          for (let i=0;i<pixels.length;i+=4*83) {
            if (pixels[i+3]<220) continue;
            filled++;
            const value=pixels[i]+pixels[i+1]+pixels[i+2];
            if (value<350) dark++;
            if (value>125) light++;
          }
          if (filled<950 || dark<25 || light<50) {
            if (attempt<1) captureFrame(()=>capture(attempt+1));
            return;
          }
          const photo=out.toDataURL("image/webp",.82);
          if (photo.length>1800 && photo.length<140000 && photo.startsWith("data:image/webp;base64,"))
            parent.postMessage({key,action:"scene",photo},origin);
        } catch { /* Optional, including when readable WebGL pixels are unavailable. */ }
      }
      window.addEventListener("message",e=>{
        if (!captureFrame || pending || e.source!==parent || (origin!=="*" && e.origin!==origin) ||
            e.data?.key!==key || e.data.action!=="capture") return;
        pending=true;
        captureFrame(()=>capture());
      });
    }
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

  // Prepare GPU resources using the exact, pinned builds.
  // Unmatched builds take the normal title-screen path.
  function prepaint(game, html, script) {
    const original = {html, script};
    if (game.credit === "san-francisco" && game.ref === "a8bfd728ce18a61726455ac066bbdab09cd51c81") {
      const load = "s=re.load(i,";
      const first = "ys(wf,{";
      if (!html.includes(load) || !html.includes(first)) return original;
      // Build the requested Free Dig level once instead of generating a
      // throwaway title level too. Only standby prepaints the cab. In both
      // paths keep the real Free click, start, HUD and clock reset.
      html = html.replace(load, 's=e==="free"&&ttPrepared&&ttPrepared===re.state?(ttPrepared=null,re.state):re.load(i,')
        .replace(first, 'var ttPrepared;if(eb){ys("free",{title:true,...Ja(xl.get("free"))});if(c1()){Ee.draw();ttPrepared=re.state}}else ys(wf,{');
    } else if (game.credit === "oakland" && game.ref === "46200dbe5c43427e8b366e7fe9eacf3779ebcd76") {
      // Replace the first desktop title draw with the real cab lens at t=0.
      // The title remains active. No playForTools(), focus, dispatch or audio.
      const first = ',ae(),We("loading").remove(),requestAnimationFrame(Xe)';
      if (!html.includes(first)) return original;
      const prepare = 'let ue=Promise.all([q.loaded,document.fonts.ready]).then(()=>!0);';
      const start = 'function G(pe){R(),p=0,n.restart(pe),H("cab"),he.config(),ae()}';
      const draw = 'q.draw(F,p,pe,ut),Ne()';
      if (![prepare,start,draw,'function Xe(pe){if(s)return;pe>=ze'].every(token=>html.includes(token))) {
        html = html.replace(first, ',(()=>{const F=n.telemetry();F.bank=_t(n.state.D,n.state.t);q.setCamera("cab");q.draw(F,0,0,he.update("cab",F));We("hud").hidden=true;Ne()})(),We("loading").remove(),requestAnimationFrame(Xe)');
      } else {
        // The native renderer loads textures asynchronously. A fence around
        // the earlier, untextured draw cannot cover their upload or shaders.
        // Hold the title button until we submit the fully textured cab and
        // inset. The relay fences these draws before announcing primed.
        html = html.replace(prepare, prepare+`
          let ttCab=null, ttReuse=null;
          function ttView(F,rect) {
            if (!rect || !rect.width || !rect.height || !r.width || !r.height) return null;
            try {
              return JSON.stringify([r.width,r.height,r.clientWidth,r.clientHeight,
                devicePixelRatio,E.tier,rect.left,rect.bottom,rect.width,rect.height,n.state,F]);
            } catch { return null; }
          }
          function ttStage() {
            const button=We("playShift");
            button.disabled=true;
            // Broken or stalled asset managers fall back to the native
            // button path. A late load must never repaint an active job.
            const timeout=setTimeout(()=>{button.disabled=false},2500);
            ue.then(()=>{
              if (!button.disabled || s || l!=="title") return;
              const F=n.telemetry();
              F.bank=_t(n.state.D,n.state.t);
              const rect=he.update("cab",F);
              const key=ttView(F,rect);
              q.setCamera("cab");q.draw(F,0,0,rect);
              We("hud").hidden=true;
              Ne();
              if (key && n.state.D===Et[0] && !n.state.started && window.__tris>0) ttCab=key;
            }).catch(()=>{ttCab=null}).finally(()=>{clearTimeout(timeout);button.disabled=false});
          }
          `)
          .replace(first, ',ttStage(),We("loading").remove(),requestAnimationFrame(Xe)')
          // Preserve the real click, restart, physics, clock, focus and HUD.
          // Reuse only the single unchanged, already drawn frame. Any resize,
          // texture notification, different job or dirty scene redraws normally.
          .replace(start, `function G(pe){
            ttReuse=!v && pe===Et[0] ? ttCab : null;
            ttCab=null;
            R(),p=0,n.restart(pe),H("cab"),he.config(),ae()
          }`)
          .replace(draw, `
            const same=ttReuse && V==="cab" && p===0 && !pe &&
              ttReuse===ttView(F,ut) && r.getContext("webgl2")?.isContextLost()===false;
            ttReuse=null;
            if(!same) q.draw(F,p,pe,ut);
            Ne()`);
      }
    } else if (game.credit === "hong-kong" && game.ref === "c5b28da63e86dee634e307f328340d35e6268fd2") {
      const first = 'loadCity().then(()=>{';
      const loop = 'function frame(){\n  requestAnimationFrame(frame);';
      const start = 'function startGame(){\n  if(!city.ready)return;';
      if (!script?.includes(first) || !script.includes(loop) || !script.includes(start)) return original;
      // Wait for the actual map, then set the camera at the spawn without
      // running AI, firing a wave, spawning teammates or arming their timers.
      script = script.replace(loop, 'let ttHeld=true;'+loop+'if(ttHeld)return;')
        .replace(start, start+'ttHeld=false;')
        .replace(first, first+`
        const yaw=city.spawnYaw||0, pitch=-0.04;
        const forward=new THREE.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
        const aim=city.spawn.clone().add(new THREE.Vector3(0,1.32,0));
        const back=forward.clone().negate(), wall=wallDist(aim,back,CAM_DIST+0.6);
        camera.position.copy(aim).addScaledVector(back,wall<CAM_DIST?Math.max(0.9,wall-0.25):CAM_DIST)
          .addScaledVector(new THREE.Vector3(-Math.cos(yaw),0,Math.sin(yaw)),1.45);
        camera.position.y=Math.max(0.6,camera.position.y+0.55);
        camera.lookAt(aim.addScaledVector(forward,6));
        playerModel.root.position.set(city.spawn.x,0,city.spawn.z);
        playerModel.root.rotation.y=yaw;
        camFill.position.copy(camera.position).y+=0.5;
        post.draw(renderer,scene,camera,0,0);`);
    }
    return {html, script};
  }

  // On a direct launch the title is never shown. Avoid submitting its entire
  // campus draw ahead of the first playable frame. Keep that draw in standby
  // because it primes the GPU while the visitor is still in the previous game.
  function prepareCampus(html, staged) {
    const light = "t.toneMappingExposure=1,t.shadowMap.enabled=!0,t.shadowMap.type=qc";
    const env = "const i=new Ja(t),s=Xp();this.envRT=i.fromEquirectangular(s),this.scene.environment=this.envRT.texture,i.dispose(),";
    const title = "this.veg.update(.016,0,oa),this.renderer.render(this.scene,this.camera),await e(1,";
    const frame = "this.update(t),this.renderer.render(this.scene,this.camera)";
    if (![light, env, title, frame].every(token => html.includes(token))) return html;
    // The CPU rasterizer pays for a 2048² sun shadow map, shadow-only tree
    // geometry and a prefiltered reflection map. Keep the actual sun, sky,
    // ambient lighting, collision, rooms and quality controls.
    html = html.replace(light, `
      t.toneMappingExposure=1;
      let tourCPU = false;
      try {
        const gl = t.getContext(), ext = gl.getExtension("WEBGL_debug_renderer_info");
        tourCPU = !!ext && /swiftshader|llvmpipe|software/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));
      } catch {}
      this.tourAutoscale = tourCPU;
      // The standard preset uses the game's own lighter vegetation layout.
      if (tourCPU) this.save.quality = "standard";
      t.shadowMap.enabled = !tourCPU, t.shadowMap.type=qc`)
      // Use the native playing camera immediately. During a flyover the game
      // suppresses proximity prompts and the player cannot see where to move.
      .replace("this.intro={t:0,dur:1.9,fromPos:this.camera.position.clone(),fromQuat:this.camera.quaternion.clone()}", "this.intro=null")
      // Keep CSS sizing and the HUD sharp. Explicit quality selection takes
      // precedence over the automatic software-renderer pixel budget.
      .replace("this.renderer.setPixelRatio(Math.min(t,e?1.75:1.15))",
        "this.renderer.setPixelRatio(this.tourAutoscale?Math.min(t,1,Math.sqrt(240000/Math.max(1,window.innerWidth*window.innerHeight))):Math.min(t,e?1.75:1.15))")
      .replace("setQuality(e){this.save.quality=e", "setQuality(e){this.tourAutoscale=false;this.save.quality=e")
      .replace(env, `if (!tourCPU) {${env.slice(0,-1)};}`)
      .replace(title, `this.veg.update(.016,0,oa);
        if (tourCPU) for (const mesh of this.veg.root.children) {
          if (mesh.castShadow && mesh.material?.colorWrite === false && mesh.material.depthWrite === false)
            mesh.visible = false;
        }
        // Three.js unrolls shader code for every visible point light, even
        // the 16 indoor lights at zero intensity while the player is outside.
        // Keep collisions and door updates live. Draw the complete room well
        // before the player reaches it, using the game's existing lamp fades.
        if (this.interiors) {
          this.tourRooms = () => {
            for (const def of this.interiors.defs) {
              for (const {light} of def.lights) light.visible = light.intensity > 0;
            }
            // Only cull distant rooms on software renderers. Zero-intensity
            // light sources contribute nothing on either rendering path.
            if (!tourCPU) return;
            for (const room of this.interiors.root.children) {
              const dx = room.position.x - this.px, dz = room.position.z + this.py;
              room.visible = dx*dx + dz*dz < 90*90;
            }
          };
          this.tourRooms();
        }
        ${staged ? "this.renderer.render(this.scene,this.camera);" : ""}
        this.tourDrawn = false;
        await e(1,`)
      .replace(frame, 'this.update(t),this.tourRooms?.(),this.renderer.render(this.scene,this.camera),this.state==="playing"&&(this.tourDrawn=true)');

    // Keep room definitions, collisions, doors and lights synchronous. Only
    // queue the static mesh builders. Run them in authored order, preserving
    // material batches and the room's position in the scene graph.
    const rooms = 'const r=new Dm(this,s,o);s.build(r),s.ext&&s.ext(r),r.finish();';
    const attach = 'this.mgr.root.add(this.group)';
    if ([rooms,attach,'finish(){for(const[e,t]of this.buckets)', 'this.tourRooms = () => {'].every(t=>html.includes(t))) {
      html = html.replace(attach, 'this.group.parent!==this.mgr.root&&'+attach)
        .replace(rooms, `
          const r=new Dm(this,s,o), jobs=[];
          const draw=["box","boxC","boxL","cyl","cylL","sph","sphL","torus","quad","vquadX","vquadZ","add"];
          for (const key of draw) {
            const build=r[key];
            r[key]=(...args)=>{jobs.push(()=>build.apply(r,args));};
          }
          s.build(r);s.ext&&s.ext(r);
          for(const key of draw) delete r[key];
          this.root.add(r.group);
          let next=0;
          r.group.ttBuild=(urgent)=>{
            const stop=urgent?jobs.length:Math.min(jobs.length,next+40);
            while(next<stop) jobs[next++]();
            if(next===jobs.length) { delete r.group.ttBuild; r.finish(); }
          };`)
        .replace('this.tourRooms = () => {', `this.tourRooms = () => {
          // The starting hall is ~94 m away. Prepare more rooms on approach,
          // including when the camera moves independently of the player.
          // A teleport always completes the destination before its first draw.
          let nearest, best=250*250;
          for(const room of this.interiors.root.children) {
            if(!room.ttBuild) continue;
            const {x,z}=room.position, eye=this.camera.position;
            const d=Math.min((x-this.px)**2+(z+this.py)**2,(x-eye.x)**2+(z-eye.z)**2);
            if(d<=145*145) room.ttBuild(true);
            else if(d<best){nearest=room;best=d;}
          }
          if(this.tourDrawn) nearest?.ttBuild(false);`);
    }

    // Vegetation scatters thousands of candidates. Reject distant obstacles by
    // bounds before testing oriented buildings, lake edges and sports fields.
    // Reuse this build's local polygon bounds helper K, then keep the exact
    // original predicates for nearby candidates. No random draws change.
    const clearance = "function M(F,V,se={}){const{allowOutside:ve=0,roadPad:me=2.25,buildPad:Be=2.4,treeRadius:De=0}";
    const water = "Ui(F,V,ke)||zc(F,V,ke)<2.6+De";
    const sport = "Ui(F,V,ke.poly)||zc(F,V,ke.poly)<2+De";
    const building = "ta(F,V,ke,Be+De)";
    // Restrict vegetation placement to nearby buildings. A rotated
    // rectangle fits inside this square even with four metres of padding
    // on each side. Retain the exact test and a full scan for larger pads.
    const trees = "for(const ke of f)if(ta(F,V,ke,Be+De))";
    const shrubs = "for(const St of f)if(ta(F,V,St,.5))";
    const leaves = "for(const St of f)if(ta(qe,ke,St,-.2))";
    if ([trees,shrubs,leaves,clearance].every(token => html.includes(token))) {
      html = html.replace(clearance, `
        const tourBlocks = new Map(), tourNone = [];
        const tourCell = n => Math.floor(n/32);
        for (const block of f) {
          const radius = (block.w+block.d)/2 + 8;
          for (let x=tourCell(block.x-radius); x<=tourCell(block.x+radius); x++)
            for (let y=tourCell(block.y-radius); y<=tourCell(block.y+radius); y++) {
              const key = x*65536+y;
              if (!tourBlocks.has(key)) tourBlocks.set(key,[]);
              tourBlocks.get(key).push(block);
            }
        }
        function tourNearby(x,y,pad) {
          if (pad>4) return f;
          return tourBlocks.get(tourCell(x)*65536+tourCell(y)) || tourNone;
        }
        ${clearance}`)
        .replace(trees,"for(const ke of tourNearby(F,V,Be+De))if(ta(F,V,ke,Be+De))")
        .replace(shrubs,"for(const St of tourNearby(F,V,.5))if(ta(F,V,St,.5))")
        .replace(leaves,"for(const St of tourNearby(qe,ke,-.2))if(ta(qe,ke,St,-.2))");
    }
    // The second planting pass looks for mature trees within eight metres.
    // Query the live tree grid used for spacing instead of rescanning the grove.
    const spacing = "function G(F,V,se){const ve=Math.floor(F/R)";
    const distance = "if(Math.hypot(rt.x-F,rt.y-V)<se)return!0";
    const mature = "let me=!1;for(const De of _)if(De.scaleFactor>=.84&&Math.hypot(De.x-se,De.y-ve)<8){me=!0;break}if(!me)continue;";
    if ([spacing,distance,mature].every(token => html.includes(token))) {
      html = html.replace(spacing,"function G(F,V,se,adult=false){const ve=Math.floor(F/R)")
        .replace(distance,"if((!adult||rt.scaleFactor>=.84)&&Math.hypot(rt.x-F,rt.y-V)<se)return!0")
        .replace(mature,"if(!G(se,ve,8,true))continue;");
    }
    if ([clearance,water,sport,building,"function K(F){let V=1/0,se=-1/0"].every(token => html.includes(token))) {
      html = html.replace(clearance, `
        const tourBounds = new Map([...u,...m.map(item => item.poly)].map(poly => [poly,K(poly)]));
        function tourNear(x,y,poly,pad) {
          const box = tourBounds.get(poly);
          return x >= box.minX-pad && x <= box.maxX+pad && y >= box.minY-pad && y <= box.maxY+pad;
        }
        ${clearance}`)
        .replace(water, `tourNear(F,V,ke,2.6+De)&&(${water})`)
        .replace(sport, `tourNear(F,V,ke.poly,2+De)&&(${sport})`)
        .replace(building, `Math.max(Math.abs(F-ke.x),Math.abs(V-ke.y))<=(ke.w+ke.d)/2+2*(Be+De)+1&&${building}`);
    }
    // The periodic water normal map takes four samples per pixel, each
    // shared with three neighbours. Keep double precision until quantization.
    const normals = "const c=s(l-1,a),h=s(l+1,a),d=s(l,a-1),f=s(l,a+1)";
    const pixels = "o=new Uint8Array(256*256*4);for(let a=0;a<256;a++)for(let l=0;l<256;l++){";
    if (html.includes('function Np(){const e=jr("water-a",8)') && html.includes(pixels+normals)) {
      html = html.replace(pixels+normals, `o=new Uint8Array(256*256*4);
        const heights=new Float64Array(256*256);
        for(let y=0;y<256;y++) for(let x=0;x<256;x++) heights[y*256+x]=s(x,y);
        for(let a=0;a<256;a++)for(let l=0;l<256;l++){
          const c=heights[a*256+((l-1)&255)],h=heights[a*256+((l+1)&255)],
            d=heights[((a-1)&255)*256+l],f=heights[((a+1)&255)*256+l]`);
    }
    // Build the four perimeter meshes directly from one native box. Reuse
    // its face ordering, normals, UVs and indices. Other props still use Pn.
    const fenceStart = "const ue=[],we=[],Re=[],Je=[],je=e.playBoundary,P=je.length;";
    const fenceEnd = "const T=e.fountains[0],B=";
    const from = html.indexOf(fenceStart), to = html.indexOf(fenceEnd,from);
    if (from >= 0 && to > from) {
      const fence = html.slice(from,to);
      const lists = ["ue","we","Re","Je"];
      if (lists.every(id=>fence.includes("Pn("+id+",") && fence.includes("en("+id+")"))) {
        const batch = fence.replace(/\bPn\(/g,"tourPost(").replace(/\ben\(/g,"tourFence(");
        html = html.slice(0,from) + `
          function tourPost(list,w,h,d,x,y,z,angle=0) {
            list.push({w,h,d,x,y,z,angle});
          }
          function tourFence(list) {
            const unit = new et(1,1,1);
            const {position,normal,uv} = unit.attributes, idx=unit.index.array;
            const count=list.length*position.count;
            const pos=new Float32Array(count*3), norm=new Float32Array(count*3);
            const coords=new Float32Array(count*2);
            const indices=new (count>=65536?Uint32Array:Uint16Array)(list.length*idx.length);
            for (let j=0;j<list.length;j++) {
              const {w,h,d,x,y,z,angle}=list[j], c=Math.cos(angle), s=Math.sin(angle);
              const base=j*position.count;
              coords.set(uv.array,base*2);
              for (let k=0;k<idx.length;k++) indices[j*idx.length+k]=base+idx[k];
              for (let k=0;k<position.array.length;k+=3) {
                const u=Math.fround(position.array[k]*w), v=Math.fround(position.array[k+2]*d);
                const p=base*3+k, nx=normal.array[k], nz=normal.array[k+2];
                pos[p]=x+(c*u+s*v);
                pos[p+1]=y+Math.fround(position.array[k+1]*h);
                pos[p+2]=z+(-s*u+c*v);
                norm[p]=c*nx+s*nz;
                norm[p+1]=normal.array[k+1];
                norm[p+2]=-s*nx+c*nz;
              }
            }
            const mesh = new Pt();
            mesh.setIndex(new Ut(indices,1));
            mesh.setAttribute("position",new Ut(pos,3));
            mesh.setAttribute("normal",new Ut(norm,3));
            mesh.setAttribute("uv",new Ut(coords,2));
            return mesh;
          }
          ` + batch + html.slice(to);
      }
    }
    // The host owns progress. Yield between expensive loading phases without
    // forcing a whole display refresh for each invisible progress bar update.
    if (!staged) html = html.replace("this.hud.setProgress(h,d),await Rc(),await Rc()",
      "this.hud.setProgress(h,d),await (globalThis.scheduler?.yield?.() ?? new Promise(done=>setTimeout(done,0)))");

    // Classroom blackboards, bookshelves and posters keep their original
    // painters and dimensions. The first actual texture upload paints once,
    // including when several meshes share the same Three.js texture source.
    html = html.replace('function Xt(n,e,t,i={}){const s=Kt(n,e),o=s.getContext("2d");return t(o,n,e),Jt(s,{repeat:i.repeat===!0,anisotropy:8})}', `
      function Xt(n,e,t,i={}) {
        const texture=Jt(null,{repeat:i.repeat===!0,anisotropy:8});
        const source=texture.source;
        Object.defineProperty(source,"data",{configurable:true,enumerable:true,get(){
          const canvas=Kt(n,e);
          t(canvas.getContext("2d"),n,e);
          Object.defineProperty(source,"data",{value:canvas,writable:true,configurable:true,enumerable:true});
          return canvas;
        }});
        return texture;
      }`);

    // Keep the renderer's own materials, uniforms and shader definitions paired.
    const canvas = "function Kt(n,e){";
    if (html.includes(canvas)) {
      html = html.replace(canvas, `
        let tourRaster=false;
        function tourAtlas(w,h){
          if(!tourRaster) return Kt(w,h);
          const c=Kt(w/2,h/2);
          c.getContext("2d").scale(.5,.5);
          return c;
        }
        ${canvas}`)
        .replace("this.tourAutoscale = tourCPU;", "this.tourAutoscale = tourRaster = tourCPU;")
        .replace("t.anisotropy=o,t.minFilter=r,t.magFilter=a,t.generateMipmaps=l",
          "t.anisotropy=tourRaster?1:o,t.minFilter=r,t.magFilter=a,t.generateMipmaps=l")
        // Scale the large repeating surface textures only. Keep lettering,
        // signs, the campus map and all room artwork at native resolution.
        .replace("function Pp(){const e=Kt(1024,1024)", "function Pp(){const e=tourAtlas(1024,1024)")
        .replace("function Op(){const t=Kt(2048,2048)", "function Op(){const t=tourAtlas(2048,2048)")
        .replace('function Up(n,e,t){const o=Kt(1024,512),r=o.getContext("2d"),a=Kt(1024,512)',
          'function Up(n,e,t){const o=tourAtlas(1024,512),r=o.getContext("2d"),a=tourAtlas(1024,512)');
    }
    // The pinned road index already includes the full road half-width plus
    // eight metres on all sides. Vegetation requests at most 4.2 additional
    // metres. The candidate's own cell therefore contains every possible hit.
    const roads = "function y(F,V){const se=[];for(let me=Math.floor(F/p)-1;me<=Math.floor(F/p)+1;me++)for(let Be=Math.floor(V/p)-1;Be<=Math.floor(V/p)+1;Be++){const De=b.get(v(me,Be));if(De)for(const qe of De)se.push(g[qe])}return se}";
    if (html.includes("const p=28,b=new Map,v=(F,V)=>F*92837111^V*689287499;") &&
        html.includes("se=Math.min(F.ax,F.bx)-F.half-8,ve=Math.max(F.ax,F.bx)+F.half+8") &&
        html.includes("me=Math.min(F.ay,F.by)-F.half-8,Be=Math.max(F.ay,F.by)+F.half+8")) {
      html = html.replace(roads, `
        const tourRoads = new Map(), tourEmpty=[];
        for (const [key,ids] of b) tourRoads.set(key,ids.map(id=>g[id]));
        function y(F,V){return tourRoads.get(v(Math.floor(F/p),Math.floor(V/p))) || tourEmpty}
      `);
    }
    return html;
  }

  // Tune only the checked-in, reviewed builds. Both games keep their native
  // WebGL contexts. Missing renderer information means normal hardware quality.
  function machineLaunch(game, html, staged, stagedTouch = false) {
    const software = '(()=>{try{const x=i.getExtension("WEBGL_debug_renderer_info");return !!x&&/swiftshader|llvmpipe|software/i.test(i.getParameter(x.UNMASKED_RENDERER_WEBGL))}catch{return false}})()';
    if (game.credit === "oakland" && game.ref === "46200dbe5c43427e8b366e7fe9eacf3779ebcd76") {
      // Do not decode a 1.85 MB title picture that is covered by the host.
      // Retain the hero node for cleanup and the game's animated title view
      // if the player returns to the menu later in this session.
      const plate = '<picture id="hero" hidden aria-hidden="true">';
      const title = 'function x2(e,t,r){let i=document.getElementById("hero")';
      const at = html.indexOf(plate), end = html.indexOf('</picture>', at);
      const titleStart = html.indexOf(title), titleEnd = html.indexOf('var q2="oakland.daily.v1."', titleStart);
      if (titleStart >= 0 && titleEnd > titleStart && at > titleEnd && end > at) {
        html = (html.slice(0,titleStart) +
          'function x2(){return {show(){},hide(){},resize(){},live(){return true},start(fn){fn()}}}' +
          html.slice(titleEnd,at+plate.length) + html.slice(end))
          .replace('function Xe(pe){if(s)return;pe>=ze', 'let ttOpening=true;function Xe(pe){if(s)return;if(ttOpening&&l==="title"){requestAnimationFrame(Xe);return}ttOpening=false;pe>=ze');
      }
      // The phone edition never changes back to desktop. Preserve its normal
      // useTouch() setup and omit the unused desktop-only maps from srcdoc.
      const desktop = 'if(!document.documentElement.classList.contains("touch")){const {bakes,cabLines,...maps}=';
      const marker = 'delete window.__berthAssets;';
      const start = html.indexOf(desktop), stop = html.indexOf(marker, start);
      const choose = "if(override==='1'||media.matches)return useTouch();";
      const phoneStandby = staged && stagedTouch;
      if (start >= 0 && stop > start && html.includes(choose) &&
          (phoneStandby || (!staged && smallScreen()))) {
        html = (html.slice(0,start) + html.slice(stop)).replace(choose, "return useTouch();");
      }
      {
      // Transform only the renderer script. The rest is mostly embedded
      // media and licenses. Recopying those for every replacement turns a
      // 1.56 MB script edit into repeated scans of a 9.66 MB document.
      const original = html;
      const end = html.indexOf("<!-- touch ready -->");
      const start = end < 0 ? -1 : html.lastIndexOf("<script>", end);
      if (start >= 0) html = html.slice(start,end);
      // The native play button already draws the cab. On cold entry, avoid a
      // full render from the unused berth camera. Keep the staged cab draw.
      if (!staged) html = html.replace(',ae(),We("loading").remove(),requestAnimationFrame(Xe)',
        ',l==="title"||ae(),We("loading").remove(),requestAnimationFrame(Xe)');
      // Skip only the initial title fade. The game still owns every start and
      // action. Touch must load its textures and paint the selected job, but
      // needn't paint a different job behind the title or wait two frames.
      html = html.replace('function z(E){if(N)return;if(r()||i.hidden||!o)return E();',
          'let ttFirst=true;function z(E){if(N)return;if(ttFirst){ttFirst=false;return E()}if(r()||i.hidden||!o)return E();')
        .replace('await n.loaded,u?!1:(n.frame(),Xe(0),N=!0,!0)', 'await n.loaded,u?!1:(N=!0,!0)')
        .replace('fe(!0),await new Promise(B=>requestAnimationFrame(()=>requestAnimationFrame(B))),!await oe()', 'fe(!0),!await oe()')
        .replace('let o="high",l=null,c=0,u=0,f=[],N=', 'let o="high",l=e.software?"low":null,c=0,u=0,f=[],N=')
        .replace('i.value=n,h!==o&&(o=h,e.setQuality(', 'i.value=n,(h!==o||e.software)&&(o=h,e.setQuality(')
        .replace('h==="auto"&&(l=null,c=0,u=0,f.length=0)', 'h==="auto"&&(l=e.software?"low":null,c=0,u=0,f.length=0)')
        // Cab, loading camera, reflected harbor and sun shadows each submit
        // their own geometry. On CPU automatic quality, keep both game views
        // and the sky-lit water shader. Clear the optional reflection target
        // to transparent, so the shader uses its real ocean and sky lighting.
        .replace('e.setQuality(an[o])', 'e.setQuality(n==="auto"&&e.software?{...an[o],ttLite:true,mirror:64,maxPixels:240000}:an[o])')
        .replace('function fe(ae){Ve=ae,P.configure(ae),z.configure(ae),qe()}',
          'function fe(ae){o.shadowMap.enabled=!ae.ttLite;Ve=ae,P.configure(ae),z.configure(ae),qe()}')
        .replace('r.render(t,l),U&&(O.visible=!0,j.needsUpdate=Y)', 'r.shadowMap.enabled&&r.render(t,l),U&&(O.visible=!0,j.needsUpdate=Y)');
      // Skip the phone renderer's separate shadow pass from the first
      // draw on CPU renderers, without waiting for six slow frames.
      const phone = "u.configure(Do),Object.assign(u.sun.shadow.camera";
      if (html.includes(phone) && html.includes("X=Do.pixelRatio;function H()")) {
        html = html.replace(phone, 'const ttCPU='+software+';a.shadowMap.enabled=!ttCPU;u.configure(Do),Object.assign(u.sun.shadow.camera')
          .replace('X=Do.pixelRatio;function H()', 'X=ttCPU?0.8:Do.pixelRatio;function H()');
      }
      // The native phone warm-up waits two frames. The relay would otherwise
      // freeze those callbacks as soon as Start exists. Allow one layout,
      // then prepare the bay behind the menu without starting a shift.
      const boot = 'a.has("play")?ue(0):requestAnimationFrame(()=>requestAnimationFrame(()=>{z||oe()})),requestAnimationFrame(St)';
      if (phoneStandby && html.includes(boot) && html.includes('we("startTouch").onclick=()=>ue(c)') &&
          html.includes('function oe(){return z||(z=(async()=>(n=zm(i,R,()=>{m=!0}),n?(await n.loaded,u?!1:(N=!0,!0))')) {
        html = html.replace(boot,`(()=>{
          const button=we("startTouch");
          if(button.disabled)return;
          button.disabled=true;
          let waiting=true;
          const release=()=>{waiting=false;button.disabled=false};
          const timer=setTimeout(release,2500);
          requestAnimationFrame(async()=>{
            if(!waiting)return;
            try {
              if(await oe() && waiting && !u && o==="home"){n.frame();Xe(0)}
            } catch {
              // Discard the rejected preload promise so Start can retry.
              if(!N && o==="home")z=null;
            } finally {
              if(waiting){clearTimeout(timer);release()}
            }
          });
        })(),requestAnimationFrame(St)`);
      }
      if (start >= 0) html = original.slice(0, start) + html + original.slice(end);
      }
    } else if (game.credit === "san-francisco" && game.ref === "a8bfd728ce18a61726455ac066bbdab09cd51c81") {
      // Cold launch chooses Free Dig immediately. Build that exact state
      // once, without constructing the unseen tutorial. Keep the native
      // button and play transition. Suppress only the initial title photo.
      const first = 'ys(wf,{', level = 's=re.load(i,';
      if (!staged && html.includes(first) && html.includes(level)) {
        html = html.replace(level, 's=e==="free"&&ttLevel&&ttLevel===re.state?(ttLevel=null,re.state):re.load(i,')
          .replace(first, 'var ttLevel;if(eb){ys("free",{title:true,...Ja(xl.get("free"))});ttLevel=re.state}else ys(wf,{');
      }
      // Both starts draw Free Dig synchronously. Count that first submission
      // in the game's own GPU queue so its first rAF doesn't double-submit.
      const state = staged ? "var ttPrepared;" : "var ttLevel;";
      const submit = 'Ks=performance.now(),lo=!0,No(),s}';
      const gate = 'if(!i||t.length<2)return!0;if(e.isContextLost())';
      if ([state,submit,gate,'Tf.submitted(e)'].every(token=>html.includes(token))) {
        html=html.replace(submit,'Ks=performance.now(),lo=!0,No(),Nt==="play"&&!ttLaunched&&(ttLaunched=ttFirst=true,Tf.submitted(Ks)),s}')
          .replace(state, 'var ttLaunched,ttFirst;'+state)
          .replace('Tf.submitted(e)', '(ttFirst=false,Tf.submitted(e))')
          .replace(gate,'if(!i||t.length<(ttFirst?1:2))return!0;if(e.isContextLost())');
      }
      // The initial menu is covered by the host for both cold and staged
      // starts. Keep all artwork available when the player revisits it.
      html = html.replace('<div class="frontArt" aria-hidden="true"></div>\n    <div class="frontShade"', '<div class="frontArt" aria-hidden="true" style="background-image:${Ee?"":"none"}"></div>\n    <div class="frontShade"');
      // Material noise has a power-of-two grid. Fill it directly in the
      // same seeded order, without the transient Array.from iterator.
      const noise = 'let p=Float32Array.from({length:h*h},()=>r()-.5),x=(g,m)=>p[(g&h-1)+h*(m&h-1)];';
      if (html.includes('function Om(e,t=!1,n=512)')) html = html.replace(noise,
        'let p=new Float32Array(h*h),x=(g,m)=>p[(g&h-1)+h*(m&h-1)];for(let j=0;j<p.length;j++)p[j]=r()-.5;');
      // Keep the authored scene, material colors, work lights, HUD and
      // excavation geometry. Skip the dynamic shadow pass, its scene walk,
      // and the optional reflected asphalt and weathering shaders on CPU.
      const renderer = 'let o=new Qh({canvas:e,context:i,...n}),s=Om(714)';
      if (html.includes(renderer)) {
        html = html.replace(renderer, 'const ttCPU='+software+';'+renderer)
          .replace('s=Om(714),r=Om(984,!0);o.shadowMap.enabled=!0',
            's=Om(714,false,ttCPU?256:512),r=Om(984,true,ttCPU?256:512);o.shadowMap.enabled=!ttCPU')
          .replace('l=new Ds,f=gv(l),u=hE(s,r)', 'l=new Ds,f=ttCPU?()=>{}:gv(l),u=hE(s,r)')
          .replace('let x=A5(u,d.uniforms),g=new P0', 'let x=ttCPU?{light(){},time(){}}:A5(u,d.uniforms),g=new P0')
          .replace('let V=d.draw(c,O.g,B,b.g,T.F,J.t,q)', 'let V=ttCPU?null:d.draw(c,O.g,B,b.g,T.F,J.t,q)')
          .replace('o.setPixelRatio(Math.min(1.5,window.devicePixelRatio||1))',
            'o.setPixelRatio(Math.min(ttCPU?0.68:1.5,window.devicePixelRatio||1))');
      }
    }
    return html;
  }

  // Both reviewed city maps extrude simple polygons without bevels or holes.
  // Emit just the position and normal streams consumed by their own mergers.
  // Keep Three's triangulator and each game's original floor and roof heights.
  function ttFootprint(THREE, points, base, height) {
    const p = [];
    for (let i = 0; i < points.length; i++) {
      const [x,z] = Array.isArray(points[i]) ? points[i] : [points[i],points[++i]];
      if (!p.length || p.at(-1).x !== x || p.at(-1).y !== -z) p.push(new THREE.Vector2(x,-z));
    }
    if (p.length && p[0].equals(p.at(-1))) p.pop();
    if (!THREE.ShapeUtils.isClockWise(p)) p.reverse();
    const faces = THREE.ShapeUtils.triangulateShape(p, []);
    const count = (p.length + faces.length) * 6;
    const positions = new Float32Array(count * 3), normals = new Float32Array(count * 3);
    const top = base + height;
    let n = 0;
    function put(a, y, nx, ny, nz) {
      positions[n] = a.x; normals[n++] = nx;
      positions[n] = y;   normals[n++] = ny;
      positions[n] = -a.y; normals[n++] = nz;
    }
    for (const [i,j,k] of faces) {
      for (const v of [i,j,k]) put(p[v], top, 0,1,0);
      for (const v of [k,j,i]) put(p[v], base, 0,-1,0);
    }
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i+1)%p.length], dx = b.x-a.x, dz = a.y-b.y;
      const len = Math.hypot(dx,dz) || 1, nx = dz/len, nz = -dx/len;
      put(a,base,nx,0,nz); put(a,top,nx,0,nz); put(b,base,nx,0,nz);
      put(b,base,nx,0,nz); put(a,top,nx,0,nz); put(b,top,nx,0,nz);
    }
    return {attributes:{position:{count,array:positions},normal:{array:normals}}};
  }

  // Preserve all maps, opacity, tint, emissive and light sources on CPU.
  // Use diffuse lighting there to avoid separate metal and clearcoat shaders.
  function cityMaterials(source, anchor) {
    if (!source.includes(anchor)) return source;
    return source.replaceAll("new THREE.MeshStandardMaterial(", "ttSurface(")
      .replaceAll("new THREE.MeshPhysicalMaterial(", "ttSurfacePhysical(")
      .replace(anchor, anchor + `
        function ttDiffuse({roughness,metalness,envMapIntensity,clearcoat,clearcoatRoughness,...opts}){
          return new THREE.MeshLambertMaterial(opts);
        }
        function ttSurface(opts){return ttSoftware?ttDiffuse(opts):new THREE.MeshStandardMaterial(opts);}
        function ttSurfacePhysical(opts){return ttSoftware?ttDiffuse(opts):new THREE.MeshPhysicalMaterial(opts);}
      `);
  }

  function adapt(game, [html, script, three, map], preview, staged, stagedTouch = false) {
    if (preview && staged && !(stagedTouch && game.credit === "oakland"))
      ({html, script} = prepaint(game, html, script));
    if (preview) html = machineLaunch(game, html, staged, stagedTouch);
    if (preview && game.credit === "madrid" && game.ref === "883c945be82dd6646456d1fab8532ccd1c35237f") {
      // setStyle already paints the city. The embedded game has no web fonts.
      // On CPU renderers avoid the six-face reflection bake and large shadow
      // and street textures. Keep the native renderer on unknown hardware.
      const ratio = "renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));";
      if (html.includes(ratio)) {
        html = html.replace(ratio, `
          let ttSoftware = false;
          try {
            const gl=renderer.getContext(), ext=gl.getExtension("WEBGL_debug_renderer_info");
            ttSoftware=!!ext && /swiftshader|llvmpipe|software/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));
          } catch {}
          renderer.setPixelRatio(ttSoftware ? Math.min(1,Math.sqrt(300000/Math.max(1,innerWidth*innerHeight))) : Math.min(window.devicePixelRatio, 2));`)
          .replace("(function env() {", "(function env() { if (ttSoftware) return;")
          .replace("sun.shadow.mapSize.set(2048, 2048);", "sun.shadow.mapSize.setScalar(ttSoftware ? 512 : 2048);")
          .replaceAll("maxT >= 4096 ? 4096 : 2048", "!ttSoftware && maxT >= 4096 ? 4096 : 2048")
          .replace("Math.min(8, renderer.capabilities.getMaxAnisotropy())", "ttSoftware ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy())")
          .replace("if (document.fonts && document.fonts.ready) document.fonts.ready.then(paintPlan);", "");
        html = cityMaterials(html, "renderer.outputEncoding = THREE.sRGBEncoding;")
          .replace("renderer.shadowMap.enabled = true;", "renderer.shadowMap.enabled = !ttSoftware;")
          .replace("const N = Math.round(PW * PH / 70);", "const N = ttSoftware?8192:Math.round(PW * PH / 70);")
          .replace(/const sh = new THREE\.Shape\(\);\s+sh\.moveTo\(b\.pts\[0\][\s\S]{1,440}?const ng = g\.index \? g\.toNonIndexed\(\) : g;/,
            () => `${ttFootprint}\nconst ng = ttFootprint(THREE,b.pts,0,b.h);`)
          .replace("tin.push(ta); inf.push(ia);\n      g.dispose();", "tin.push(ta); inf.push(ia);");
        // A 4K plan has 130,000 individual dust marks. Sample different native
        // resolution patches from one grain atlas at the same density, retaining
        // all roads, signage, the larger oil stains and the texture dimensions.
        const dust = /for \(let i = 0; i < N; i\+\+\) \{ g\.fillStyle = Math\.random\(\) < 0\.5[^\n]*?g\.fillRect\(Math\.random\(\) \* PW, Math\.random\(\) \* PH, s, s\); \}/;
        html = html.replace(dust, original => `
          if (PW < 4096) { ${original} } else {
            const grain = makeCanvas(1024,1024,(g,PW,PH)=>{
              const N = Math.round(PW * PH / 70);
              ${original}
            });
            for(let y=0;y<PH;y+=256) for(let x=0;x<PW;x+=256) {
              const sx=1+Math.floor(Math.random()*766), sy=1+Math.floor(Math.random()*766);
              g.drawImage(grain,sx,sy,256,256,x,y,256,256);
            }
            grain.width=grain.height=0;
          }`);
        // The alternate white model is only reachable through the style control.
        // Avoid hashing every triangle for its outline before the first drive.
        if (html.includes("cityEdges.visible = !real;") && html.includes("scene.add(cityEdges);")) {
          html = html.replace("let cityMesh, cityEdges;", "let cityMesh, cityEdges, ttOutline;")
            .replace("cityEdges = new THREE.LineSegments", "ttOutline = () => { cityEdges = new THREE.LineSegments")
            .replace("scene.add(cityEdges);", "scene.add(cityEdges); };")
            .replace("cityEdges.visible = !real;", "if(!real && !cityEdges) ttOutline(); if(cityEdges) cityEdges.visible = !real;");
        }
        // The realistic view hides every vehicle and boundary outline. Wait
        // for the first model-view request before building any of those edges.
        const outline = "function outline(mesh, mat, angle) { const l = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, angle || 20), mat || lineMat); mesh.add(l); lineObjs.push(l); return mesh; }";
        const toggle = "for (const l of lineObjs) l.visible = !real;";
        if (html.includes(outline) && html.includes(toggle)) {
          html = html.replace(outline, `
            const ttLines=[];
            function outline(mesh,mat,angle) {
              ttLines.push(()=>{
                const l=new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry,angle||20),mat||lineMat);
                mesh.add(l);lineObjs.push(l);
              });
              return mesh;
            }`)
            .replace(toggle, "if(!real) { for(const create of ttLines) create(); ttLines.length=0; } "+toggle);
        }
        // Stage the actual chase view once before the relay's fence. No
        // animation loop, simulated inputs, or gameplay advance in standby.
        if (staged) {
          const tick = "const raw = (now - last) / 1000; last = now;";
          const launch = "S.running = true; $('start').hidden = true;";
          const plan = `camExt.position.set(S.pos.x - Math.sin(S.yaw)*8, 2.6, S.pos.z - Math.cos(S.yaw)*8);
          updateCamera(0,0);
          renderer.render(scene,camExt);`;
          if ([tick,launch,"function updateHUD(dt, speed)","setStyle(true);"].every(t=>html.includes(t))) {
            // A paused standby can be minutes old. Do not charge that
            // time to physics or advance traffic on the first live tick.
            // Reuse the existing camera only until the native start. Any
            // input, resize or context loss takes the normal render path.
            html = html.replace("setStyle(true);", `setStyle(true);
              pMat.uniforms.uScale.value = renderer.domElement.height / (2 * Math.tan(camExt.fov * Math.PI / 360));
              ${plan}
              let ttStartView = [innerWidth,innerHeight,canvas.width,canvas.height,S.pos.x,S.pos.y,S.pos.z,S.yaw];
              const ttInvalidate = () => {ttStartView=null;};
              for (const type of ["keydown","pointerdown","resize"]) addEventListener(type,ttInvalidate,{capture:true,once:true});
              canvas.addEventListener("webglcontextlost",ttInvalidate,{once:true});`)
              .replace(launch, "last = performance.now(); "+launch)
              .replace(tick, tick+`
                if (ttStartView) {
                  const same = S.running && S.cam === "ext" && !renderer.getContext().isContextLost() &&
                    [innerWidth,innerHeight,canvas.width,canvas.height,S.pos.x,S.pos.y,S.pos.z,S.yaw].every((v,i)=>v===ttStartView[i]);
                  ttStartView=null;
                  if (same) { hudAcc=0.05; updateHUD(0,0); return; }
                }`);
          } else html=html.replace("setStyle(true);","setStyle(true);"+plan);
        }
      }
    }
    if (preview && game.credit === "hong-kong" && game.ref === "c5b28da63e86dee634e307f328340d35e6268fd2") {
      const ratio = "renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.75));";
      if (script.includes(ratio)) {
        script = script.replace(ratio, `
          let ttSoftware=false;
          try {
            const gl=renderer.getContext(), ext=gl.getExtension("WEBGL_debug_renderer_info");
            ttSoftware=!new URLSearchParams(location.search).has('hq') && !!ext &&
              /swiftshader|llvmpipe|software/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));
          } catch {}
          renderer.setPixelRatio(ttSoftware?Math.min(1,Math.sqrt(280000/Math.max(1,innerWidth*innerHeight))):Math.min(devicePixelRatio||1,1.75));`);
        script = cityMaterials(script, "renderer.outputColorSpace=THREE.SRGBColorSpace;")
          .replace("t.anisotropy=4;", "t.anisotropy=ttSoftware?1:4;")
          .replace("let usePost=true;", "let usePost=!ttSoftware;")
          .replace("init(w,h){", "init(w,h){if(!usePost)return;")
          .replace("degraded=false,nvgMix=0", "degraded=ttSoftware,nvgMix=0")
          .replace(/const shape=new THREE\.Shape\(\);\s+shape\.moveTo\(pts\[0\][\s\S]{1,430}?parts\.push\(geo\);/,
            () => `${ttFootprint}\ntry{parts.push(ttFootprint(THREE,pts,b.h,b.h))}catch{continue}`);
      }
      // Keep the exact same triangles and road order without creating a
      // BufferGeometry, two attributes and two temporary buffers per segment.
      const ribbon = /const g=new THREE\.BufferGeometry\(\);\s+g\.setAttribute\('position',new THREE\.BufferAttribute\(new Float32Array\(\[([\s\S]{1,190}?)\]\),3\)\);[\s\S]{1,190}?roadParts\.push\(g\);/;
      if (ribbon.test(script) && script.includes("mergeInto(roadParts)")) {
        script = script.replace("const roadParts=[];", `
          const roadXYZ=new Float32Array(data.roads.reduce((n,[,,pts])=>n+Math.max(0,pts.length-1)*18,0));
          let roadEnd=0;`)
          .replace(ribbon, (_,values) => "roadXYZ.set(["+values+"],roadEnd); roadEnd+=18;")
          .replace("const roadMesh=new THREE.Mesh(mergeInto(roadParts),", `
          const roads=new THREE.BufferGeometry(), normal=new Float32Array(roadEnd);
          for(let y=1;y<roadEnd;y+=3) normal[y]=1;
          roads.setAttribute("position",new THREE.BufferAttribute(roadXYZ.subarray(0,roadEnd),3));
          roads.setAttribute("normal",new THREE.BufferAttribute(normal,3));
          const roadMesh=new THREE.Mesh(roads,`);
      }
      // This renderer has no shadow maps. Three otherwise expands the entire
      // lighting calculation once per neon lamp, per material. Keep a single
      // WebGL2 loop over the same lights in the same order. Restrict the edit
      // to this module and its exact point-light chunk.
      const setup = "renderer.outputColorSpace=THREE.SRGBColorSpace;";
      if (script.includes(setup) && !script.includes("shadowMap.enabled")) {
        script = script.replace(setup, setup + `
          if (renderer.capabilities.isWebGL2 && !renderer.shadowMap.enabled &&
              (typeof ttSoftware==="undefined" || !ttSoftware)) {
            const chunk=THREE.ShaderChunk.lights_fragment_begin;
            const loop="#pragma unroll_loop_start\\n\\tfor ( int i = 0; i < NUM_POINT_LIGHTS; i ++ )";
            const from=chunk.indexOf(loop), to=chunk.indexOf("#pragma unroll_loop_end",from);
            if(from>=0 && to>from && chunk.slice(from,to).includes("getPointLightInfo(")){
              THREE.ShaderChunk.lights_fragment_begin=chunk.slice(0,from)+
                chunk.slice(from+"#pragma unroll_loop_start".length,to)+
                chunk.slice(to+"#pragma unroll_loop_end".length);
            }
          }`);
      }
      // The 118 lamp sites share a single glow. Text, tint and orientation
      // fully specify each neon texture. Neither cache outlives this game.
      script = script.replace("function glowSprite(", "let ttHalo; function glowSprite(")
        .replace("const tex=canvasTex(128,128,", "const tex=ttHalo ??= canvasTex(128,128,")
        .replace("function signTex(text,color,vertical){", `
          const ttSigns=new Map();
          function signTex(text,color,vertical){
            const id=text+":"+color+":"+vertical;
            if(!ttSigns.has(id))ttSigns.set(id,ttPaintSign(text,color,vertical));
            return ttSigns.get(id);
          }
          function ttPaintSign(text,color,vertical){`)
        // Avoid compiling the empty menu's shaders before the map resolves.
        .replace("updateHUD();\nframe();", "updateHUD();\nrequestAnimationFrame(frame);")
        // On software WebGL keep signs, glow and character lighting but avoid
        // unrolling a shader loop over every sign across the entire district.
        .replace("scene.add(l);neonLights.push(l);", "if(!degraded){scene.add(l);neonLights.push(l);}");
      // Hong Kong's fog obscures distant panels. Keep every collision,
      // light, game object and nearby sign in the first frame. Build far
      // decoration after two live frames, nearest first, with bounded work.
      const sign = "const s=neonSignInto(propGroup,txt,col,bx,rand(4.6,Math.min(14,c.h-1)),faceZ,rot,w,h,vertical);";
      const update = "const dt=Math.min(clock.getDelta(),0.05);";
      const load = "async function loadCity(){";
      if ([sign,update,load].every(token=>script.includes(token))) {
        script = script.replace(load, `
          const ttDistant=[];
          let ttPlayableFrames=0;
          function ttDecorate(){
            if (state!=="play" || !ttDistant.length || ++ttPlayableFrames<3) return;
            const start=performance.now();
            for(let i=0;i<4 && ttDistant.length;i++) {
              ttDistant.pop().draw();
              if (performance.now()-start>1) break;
            }
          }
          ${load}`)
          .replace(sign, `
            const height=rand(4.6,Math.min(14,c.h-1));
            const distance=(bx-data.spawn[0])**2+(faceZ-data.spawn[1])**2;
            const draw=()=>neonSignInto(propGroup,txt,col,bx,height,faceZ,rot,w,h,vertical);
            if(distance>145*145) ttDistant.push({distance,draw}); else draw();`)
          .replace("city.spawn.set(data.spawn[0],0,data.spawn[1]);",
            "ttDistant.sort((a,b)=>b.distance-a.distance);city.spawn.set(data.spawn[0],0,data.spawn[1]);")
          .replace(update,"ttDecorate();"+update);
      }
      // The first teammate adds a spotlight on activation. Match that shader
      // layout without spawning an actor or starting its timers early.
      if (staged) script = script.replace("post.draw(renderer,scene,camera,0,0);", `
        const ttFill=playerModel.light.clone();
        ttFill.intensity=0;
        scene.add(ttFill);
        post.draw(renderer,scene,camera,0,0);
        scene.remove(ttFill);`);
    }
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
    // Chromium may expose the default 300px iframe width while first parsing
    // a hidden slot. For standby, use the layout selected by the visible host.
    if (game.credit === "oakland" && !staged) {
      html = html.replace(
        "matchMedia('(pointer: coarse)')",
        "matchMedia('(pointer: coarse), (max-width: 600px)')",
      );
    }
    // The host already owns loading. Drop duplicate progress paints and
    // splash screens, preserving each game's loading checks and control path.
    if (preview && game.credit === "harbin") {
      if (game.ref === "a82d82b9c3828b111ec33c560c84d3c1a4b4d946") html = prepareCampus(html, staged);
      // On a direct entry the host already paints a loading view. Yield
      // between construction stages without waiting for nine vsyncs on an
      // overloaded GPU. Keep the paced background build and real first draw.
      const handoff = !staged && game.ref === "a82d82b9c3828b111ec33c560c84d3c1a4b4d946"
        ? "(globalThis.scheduler?.yield?.()??Rc())" : "Rc()";
      html = html
        .replace("this.hud.setProgress(h,d),await Rc(),await Rc()", "this.hud.setProgress(h,d),await "+handoff)
        .replace("</head>", "<style>#loading.fade-out{display:none!important}</style></head>");
    }
    if (game.credit === "hong-kong") {
      if (preview)
        html = html.replace("</head>", "<style>#boot{display:none!important}</style></head>");
      const moduleCode = script
        // Keyboard activation can grant transient user activation. Only a
        // deliberate click on the game's canvas should capture the mouse.
        .replace("if(!isTouch){try{renderer.domElement.requestPointerLock();}catch(e){}}", "")
        .replace(staged ? /(?:\('ontouchstart' in window\)\|\|)?navigator\.maxTouchPoints>0/ : "navigator.maxTouchPoints>0",
          staged ? String(stagedTouch) : "navigator.maxTouchPoints>0||innerWidth<=600")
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
    return html;
  }

  function bind(game, html, key, origin, preview, staged, stagedTouch) {
    const policy =
      "default-src 'none'; base-uri 'none'; form-action 'none'; script-src 'unsafe-inline' data:; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; worker-src blob: data:; connect-src data: blob:";
    const args = JSON.stringify([origin === "null" ? "*" : origin, key, game.start, preview, staged]);
    const touch = game.credit === "harbin" && (!staged || stagedTouch) ? `(${campusTouch})();` : "";
    return html.replace(
      /<head>/i,
      () =>
        `<head><meta http-equiv="Content-Security-Policy" content="${policy}"><meta name="referrer" content="no-referrer"><script>(${relay})(...${args});${touch}</script>`,
    );
  }

  const lastKey = "tab-tourist.last-world";
  const openerKey = "tab-tourist.openers.v1";
  function drawOpener(raw, available, sample, games, lastId) {
    let prior;
    try { prior = JSON.parse(raw || "null"); } catch {}
    // The saved IDs only subtract from the approved pool. A new game is
    // unseen, and storage can never introduce a new game or change its order.
    const valid = typeof prior?.last === "string" && Array.isArray(prior.seen) &&
      prior.seen.includes(prior.last) && prior.seen.every(id => typeof id === "string");
    const seen = new Set(valid ? games.concat(available).filter(g => prior.seen.includes(g.id)).map(g => g.id) : []);
    const last = valid ? prior.last : null;
    const allowed = available.filter(g => available.length === 1 || g.id !== last);
    let pool = allowed.filter(g => !seen.has(g.id));
    if (!pool.length) {
      seen.clear();
      pool = allowed;
    }
    // Manual travel is a preference only. Never skip the final unseen
    // opener or repeat the last opener just because somebody pressed Tab.
    if (pool.length > 1) pool = pool.filter(g => g.id !== lastId);
    const game = pool[Math.floor(sample * pool.length)];
    seen.add(game.id);
    return { game, saved: JSON.stringify({ seen: [...seen], last: game.id }) };
  }

  function homePool(pins, creatorIds) {
    return pins.concat(creatorIds.map(id=>({id})));
  }

  // Fetch the opener alongside the catalog and directory modules. This is
  // still a cold visit. Revalidate eligibility and health before execution.
  function begin(travel) {
    if (!localMirror || document.hidden || travel.catalogRoute(location.hash)) return;
    const available = lineup.filter(g => !g.disabled);
    const id = travel.sharedId(available.map(g=>g.id), location.hash, location.pathname);
    if (!available.length) return;
    if (!id && location.hash!=="#play") {
      if(typeof HostedList!=="undefined" && typeof CreatorMirror!=="undefined"){
        const shared=travel.sharedId(HostedList.map(g=>g.id),location.hash,location.pathname);
        if(shared)CreatorMirror.prime?.(shared);
      }
      return;
    }
    // Creator entries can influence the draw but can never supply an asset
    // URL. Only a selected, reviewed pin can start this early request.
    const phone=window.matchMedia?.("(pointer: coarse)").matches===true;
    const allowed=g=>travel.isFeatured(g.id,phone);
    const pool = typeof HostedList === "undefined" ? available.filter(allowed) :
      homePool(available.filter(allowed),HostedList.filter(allowed).map(row=>row.id));
    if(!id && !pool.length)return;
    const hint = typeof TourOpening !== "undefined" ? TourOpening : undefined;
    hint?.link?.remove();
    const sample = id || pool.length === 1 ? 0 : (hint?.sample ?? Math.random());
    let storage;
    try {storage=window.localStorage;} catch {}
    const chosen=id || travel.deck(()=>pool.map(g=>g.id),Math.random,undefined,
      {storage,device:()=>phone?"touch":"desktop"}).peek(sample);
    const game=(id?available:pool).find(g=>g.id===chosen);
    if (!game || remote.has(game.id)) return;
    // Preserve the draw even when it selects a creator. Redrawing only
    // those visits would systematically overrepresent the five local games.
    if (!available.includes(game)) {
      if(typeof CreatorMirror!=="undefined") CreatorMirror.prime?.(game.id);
      return {sample,creator:true};
    }
    const controller = new AbortController();
    const started = performance.now();
    const entry = cargoEntry(game);
    const files = Promise.all(game.files.map(file => source(game, file, controller.signal, entry)))
      .catch(() => null);
    const timer = setTimeout(() => {
      if (opening?.controller === controller) {
        opening = undefined;
        controller.abort();
      }
    }, 30000);
    return {game, files, controller, started, timer, id, sample, entry};
  }
  let opening = globalThis.document?.currentScript?.hasAttribute?.("data-launch") &&
    typeof Travel !== "undefined" ? begin(Travel) : undefined;


  function page(game, files, key, origin, preview = false, staged = false, stagedTouch = false) {
    return bind(game, adapt(game, files, preview, staged, stagedTouch), key, origin, preview, staged, stagedTouch);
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
    const modal = $("player"), next = $("liveNext");
    let screen = $("screen");
    let openerMemory = "", pendingOpener;
    const history = [];
    let browsing = false;
    const canFocus = () => !preview || (!browsing && options.canFocus?.() !== false);
    const focus = () => {
      // A just-mounted frame can still be on about:blank before the relay
      // exists. Keep Escape and Tab in the shell until the ready handshake.
      const target = preview && !active?.ready ? next : active?.frame ?? next;
      if (modal.open && canFocus()) target.focus({ preventScroll: true });
    };
    let parked = false, parkRequested = false, lastReadyMs, hasLaunched=false;
    let position = 0,
      offset = 0,
      lastId,
      active,
      returnTo,
      upcoming;

    // Two failed launches within five minutes pause automatic visits for five
    // minutes on this page only. A manual retry can clear the pause sooner.
    const now = () => globalThis.performance?.now() ?? Date.now();
    let prepareFrom = 0;
    const faults = new Map();
    const cooldown = 5 * 60 * 1000;
    function failures(id) {
      const fault = faults.get(id);
      return fault && now() < fault.until ? fault.count : 0;
    }
    const paused = (game) => remote.has(game.id) || failures(game.id) >= 2;

    // The homepage controls routing after the first draw. The standalone
    // catalog uses the reviewed pin order for its own tour.
    const gameAt = (at) => games[(offset + at) % games.length];
    function rememberVisit(id) {
      lastId = id;
      try { window.sessionStorage?.setItem(lastKey, id); } catch {}
    }
    function randomStart(prediction, includeCreators = false) {
      const valid = games.filter(g => !paused(g) && options.automatic?.(g.id)!==false);
      const available = includeCreators && options.startCreator ?
        homePool(valid,options.creatorIds()) : valid;
      if (!available.length) return options.automatic ? -1 : 0;
      if (lastId == null) {
        try { lastId = window.sessionStorage?.getItem(lastKey); } catch {}
      }
      const sample = available.length === 1 ? 0 : (prediction ?? Math.random());
      if(includeCreators && options.tourOpener) {
        const id=options.tourOpener(sample);
        const game=available.find(g=>g.id===id);
        if(!game)return -1;
        return games.includes(game)?games.indexOf(game):game.id;
      }
      // Read on every draw so a new tab shares the current cycle. A readable
      // but unwritable store must not shadow the session or memory fallback.
      for (const name of ["localStorage", "sessionStorage", null]) {
        let store, before;
        try {
          store = name && window[name];
          if (name && !store) continue;
          before = store?.getItem(openerKey) ?? openerMemory;
        } catch { continue; }
        const { game, saved } = drawOpener(before, available, sample, games, lastId);
        try { store?.setItem(openerKey, saved); } catch { continue; }
        openerMemory = saved;
        if (!games.includes(game)) {
          rememberVisit(game.id);
          return game.id;
        }
        pendingOpener = { store, before, saved, lastId };
        return games.indexOf(game);
      }
    }
    function undoPendingOpener() {
      // Health may answer after the first download began. Reuse that draw's
      // slot, unless a different tab has already moved the cycle forward.
      const { store, before, saved, lastId: priorVisit } = pendingOpener;
      pendingOpener = null;
      openerMemory = before;
      rememberVisit(priorVisit ?? "");
      try {
        if (store?.getItem(openerKey) === saved) store.setItem(openerKey, before);
      } catch {}
    }
    function neighbor(direction) {
      for (let step = 1; step <= games.length; step++) {
        const at = (position + direction * step + games.length) % games.length;
        if (!paused(gameAt(at)) && options.automatic?.(gameAt(at).id)!==false) return at;
      }
      if (options.automatic) return position;
      // Every stop is paused. Leave the original links and manual retries
      // browsable without starting another download.
      return (position + direction + games.length) % games.length;
    }

    // Only verified source and inert, keyless markup can survive a visit.
    // Charge both strings in full, even when an engine shares backing data.
    const cache = new Map();
    let cacheSize = 0;
    const limit = (window.navigator?.deviceMemory < 4 ? 12 : 32) * 1024 * 1024;
    function remember(game, entry) {
      if (cache.has(game)) {
        cacheSize -= cache.get(game).size;
        cache.delete(game);
      }
      if (entry.size > limit) return;
      // Give new verified inputs priority over cached rewrites.
      for (const saved of cache.values()) {
        if (cacheSize + entry.size <= limit) break;
        if (saved.html == null) continue;
        const cost = 2 * saved.html.length;
        delete saved.html;
        saved.size -= cost;
        cacheSize -= cost;
      }
      while (cache.size >= 3 || cacheSize + entry.size > limit) {
        const oldest = cache.keys().next().value;
        cacheSize -= cache.get(oldest).size;
        cache.delete(oldest);
      }
      cache.set(game, entry);
      cacheSize += entry.size;
    }
    async function read(game, controller, first, selection = first?.entry ?? (preview ? cargoEntry(game) : undefined), background=false) {
      if (selection !== cargo.phone && cache.has(game)) {
        const entry = cache.get(game);
        cache.delete(game);
        cache.set(game, entry);
        return entry;
      }
      const files = await (first?.files ?? Promise.all(game.files.map(file => source(game, file, controller.signal,selection,background))));
      if (!files) throw Error("Build unavailable");
      const entry = {files, size:files.reduce((sum, s) => sum + 2 * s.length, 0), phone:selection===cargo.phone};
      if (preview && selection!==cargo.phone && !controller.signal.aborted) remember(game, entry);
      return entry;
    }
    // Cache only the deterministic document. A visit still gets its own
    // sandbox, relay, origin and random key. Never displace verified files
    // just to save a second pass over a build on Back or Retry.
    function foregroundHTML(game, entry) {
      // A desktop request may complete on a narrow screen. It includes all
      // the phone assets, but its phone rewrite must never enter the cache.
      const sameLayout = game.credit !== "oakland" || entry.phone === smallScreen();
      if (sameLayout && entry.html != null) return entry.html;
      const html = adapt(game, entry.files, preview, false);
      const cost = 2 * html.length;
      if (sameLayout && cache.get(game) === entry && cacheSize + cost <= limit) {
        entry.html = html;
        entry.size += cost;
        cacheSize += cost;
      }
      return html;
    }
    function makeFrame(target, game, entry, staged) {
      const frame = target.frame = document.createElement("iframe");
      target.key = crypto.randomUUID();
      frame.setAttribute(
        "sandbox",
        game.credit === "hong-kong" ? "allow-scripts allow-pointer-lock" : "allow-scripts",
      );
      frame.referrerPolicy = "no-referrer";
      if (staged) {
        target.touch = smallScreen();
        frame.width = screen.clientWidth;
        frame.height = screen.clientHeight;
      }
      frame.title = byId.get(game.id).name;
      frame.srcdoc = staged
        ? page(game, entry.files, target.key, location.origin, preview, true, target.touch)
        : bind(game, foregroundHTML(game, entry), target.key, location.origin, preview, false);
      return frame;
    }
    function cancelPending(job) {
      if (!job) return;
      if (job.idle != null) window.cancelIdleCallback?.(job.idle);
      if (job.raf != null) window.cancelAnimationFrame(job.raf);
      if (job.delay != null) clearTimeout(job.delay);
      job.raf = job.delay = job.idle = null;
    }
    function dropScene(job) {
      if (!job) return;
      cancelPending(job);
      if (job.limit) clearTimeout(job.limit);
      job.stage?.remove();
      job.stage = job.frame = null;
      job.smooth = job.primed = false;
    }
    function cancelWarmup() {
      const job = upcoming;
      upcoming = null;
      job?.controller.abort();
      dropScene(job);
    }
    // The main player can also be showing a separately sandboxed creator.
    // That slot never receives a pinned-build message key or a ready signal.
    function mayPrepare() {
      return parked ? parkRequested && options.canPrepare?.() === true : canFocus();
    }
    // A creator closes just before promotion. Its frame-load flag gates
    // background work only, never reuse of an already prepared document.
    function primePlan(game = upcoming?.game) {
      const nav = window.navigator;
      // A slow transfer needn't rule out touch preparation. Use the cost
      // of the foreground graphics work and keep the memory and data gates.
      const touch = options.nextId && ["madrid","san-francisco","harbin","hong-kong","oakland"].includes(game?.credit) &&
        nav?.hardwareConcurrency>=8 && nav?.deviceMemory>=8 && nav?.connection?.effectiveType==="4g" &&
        (active?.timing?.graphics ?? lastReadyMs)<1000 && window.matchMedia?.("(pointer: coarse)").matches;
      if (!preview || options.prepare !== true || document.hidden || !(nav?.hardwareConcurrency >= 4) ||
          nav.connection?.saveData || /^(slow-2g|2g|3g)$/.test(nav.connection?.effectiveType) ||
          (!touch && !window.matchMedia?.("(pointer: fine) and (min-width: 960px)").matches)) return;
      if (nav.hardwareConcurrency < 8) {
        if (nav.deviceMemory >= 8 && window.requestAnimationFrame && window.cancelAnimationFrame &&
            window.requestIdleCallback && window.cancelIdleCallback) return "sample";
        return;
      }
      // Only larger desktops can use a quick launch in place of a missing
      // memory hint. Never override a reported low-memory value.
      const fastLaunch = (active?.timing?.total ?? lastReadyMs) < 1500;
      if (nav.deviceMemory >= 8 || (nav.deviceMemory == null && fastLaunch)) return "direct";
    }
    function canPrime() {
      const plan = primePlan();
      return plan === "direct" || (plan === "sample" && !!upcoming?.smooth);
    }
    // Only sample the host while one verified pin is already reserved.
    // A busy foreground frame, hidden tab or late idle callback leaves
    // the player on its single-context path. No samples leave this scope.
    function sampleCapacity(job, mount) {
      let first, previous, intervals = 0;
      function visible() {
        return job === upcoming && job.delay != null && !active?.crashed &&
          mayPrepare() && primePlan() === "sample";
      }
      function step() {
        job.raf = null;
        const time = now();
        if (!visible() || (previous != null && time - previous > 32)) return cancelPending(job);
        first ??= time;
        previous = time;
        if (time - first < 600) {
          if (++intervals > 200) return cancelPending(job);
          job.raf = window.requestAnimationFrame(step);
          return;
        }
        if (time - first > intervals * 20) return cancelPending(job);
        job.idle = window.requestIdleCallback(deadline => {
          job.idle = null;
          if (!visible() || now() - previous > 45 || deadline.didTimeout ||
              deadline.timeRemaining() < 10) return cancelPending(job);
          cancelPending(job);
          job.smooth = true;
          mount();
        });
      }
      job.spent = true;
      job.delay = setTimeout(() => cancelPending(job), 2000);
      job.raf = window.requestAnimationFrame(step);
    }
    function prepareScene(job, entry) {
      if (entry && job===upcoming && !parked && !active?.ready) {job.pending=entry;return;}
      if (!entry?.files || job !== upcoming || job.delay != null || job.idle != null ||
          job.stage || job.spent || active?.retired || !mayPrepare()) return;
      const plan = primePlan();
      if (!plan) {
        // Single-context devices may move the expensive, deterministic text
        // rewrites off the Tab path. The HTML stays inert until a user visit
        // binds a fresh key and installs the policy in a new opaque sandbox.
        const phone = job.entry === cargo.phone;
        if (!window.requestIdleCallback || entry.html != null || 2 * entry.size > limit ||
            (phone ? cacheSize + 2 * entry.size > limit : cache.get(job.game) !== entry)) return;
        job.idle = window.requestIdleCallback(deadline => {
          job.idle = null;
          if (job !== upcoming || active?.crashed || !mayPrepare() || primePlan() || document.hidden ||
              window.navigator?.connection?.saveData || (!phone && cache.get(job.game) !== entry) ||
              (job.game.credit === "oakland" && phone !== smallScreen()) ||
              deadline.timeRemaining() < 12) return;
          try {
            const html=foregroundHTML(job.game, entry);
            // This variant belongs to this reservation only, never the
            // desktop cache. A layout change discards it before selection.
            if (phone && cacheSize + entry.size + 2 * html.length <= limit) entry.html=html;
          } catch { /* A failed optimization keeps the verified originals. */ }
        });
        return;
      }
      // Yield the first few frames to the current game. The title screen gets
      // its final dimensions before parsing, but cannot receive input.
      function mount() {
        job.delay = null;
        if (job !== upcoming || (!parked && !active?.ready) || active?.crashed || !mayPrepare() || !canPrime()) return;
        if (job.game.credit === "oakland" && (job.entry === cargo.phone) !== smallScreen()) return;
        job.spent = true;
        try {
          const stage = job.stage = document.createElement("div");
          stage.id = "standby";
          stage.inert = true;
          stage.setAttribute("aria-hidden", "true");
          stage.append(makeFrame(job, job.game, entry, true));
          screen.before(stage);
          job.limit = setTimeout(() => {
            if (job === upcoming) dropScene(job);
          }, 90000);
        } catch { dropScene(job); }
      }
      if (plan === "sample") sampleCapacity(job, mount);
      else {
        // Network and verification time already gave the foreground its
        // head start. Only wait out the unused part of that grace period.
        const grace = parked || active?.timing?.total < 1500 ? 64 : 300;
        job.delay = setTimeout(mount, Math.max(0, grace - (now() - prepareFrom)));
      }
    }
    function warm() {
      const nav=window.navigator;
      // WebKit can omit both network and memory hints. On a responsive
      // touch device wait for foreground readiness, then allow one verified
      // local transfer. This never enables another GPU context.
      const touchWithoutHints=localMirror && nav?.connection==null &&
        nav?.deviceMemory==null && nav?.hardwareConcurrency>=6 &&
        window.matchMedia?.("(pointer: coarse)").matches &&
        !window.matchMedia?.("(prefers-reduced-data: reduce)").matches &&
        ((active?.ready && active.timing?.total<1500) || (parked && parkRequested));
      if (
        active?.crashed || !mayPrepare() || nav?.onLine===false ||
        nav?.globalPrivacyControl || nav?.doNotTrack==="1" || window.doNotTrack==="1" ||
        // Touch screens can prepare verified bytes on a fast connection.
        // Only a measured fast device may allocate a second context on touch.
        (!window.matchMedia?.("(pointer: fine)").matches &&
          !(options.nextId && (touchWithoutHints ||
            (nav?.connection?.effectiveType==="4g" && nav?.deviceMemory>=4)))) ||
        document.hidden ||
        nav?.connection?.saveData ||
        /^(slow-2g|2g|3g)$/.test(nav?.connection?.effectiveType)
      )
        return;
      const id = options.nextId?.();
      const game = options.nextId ? games.find(g => g.id === id) : gameAt(neighbor(1));
      if (upcoming && (upcoming.game !== game || paused(upcoming.game))) cancelWarmup();
      if (upcoming) {
        // A menu can cover the player between the fetch and its timer.
        // Reuse the same request on resume without starting a second scene.
        const job = upcoming;
        if (preview && options.prepare && job.delay == null && !job.spent)
          job.files.then(files => prepareScene(job, files));
        return;
      }
      if (!game || game.id === active?.id || paused(game) ||
          (cache.get(game)?.html != null && !primePlan(game))) return;
      const controller = new AbortController();
      const job = upcoming = { game, controller,entry:preview?cargoEntry(game):undefined };
      job.files = read(game, controller,undefined,job.entry,true).catch(() => null);
      if (preview && options.prepare) job.files.then(entry => prepareScene(job, entry));
    }
    if (preview && options.prepare) {
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) cancelWarmup();
        else if ((parked || active?.ready) && !upcoming && mayPrepare()) warm();
      });
      window.addEventListener("pagehide", cancelWarmup);
    }
    function post(session, action) {
      session.frame?.contentWindow?.postMessage?.({ key: session.key, action }, "*");
    }
    function capture() {
      if (preview && active?.ready && options.onScene) post(active, "capture");
    }
    function setBrowsing(open, resume = true) {
      if (!preview || browsing === open) return;
      browsing = open;
      // Going directly to another world leaves the outgoing game asleep.
      if (active?.ready && (open || resume)) post(active, open ? "suspend" : "resume");
    }
    function activate(session, job) {
      // Reparenting a live iframe reloads it. Change the slot identity in
      // place, keeping the verified document and its unique message key.
      clearTimeout(job.limit);
      const old = screen;
      old.id = "retiring";
      old.inert = true;
      old.setAttribute("aria-hidden","true");
      session.retired = old;
      screen = job.stage;
      screen.id = "screen";
      screen.inert = false;
      screen.removeAttribute("aria-hidden");
      screen.removeAttribute("data-primed");
      session.frame = job.frame;
      session.key = job.key;
      session.staged = true;
      // A user who arrives during a pending GPU fence can start immediately.
      // A post to the initial about:blank precedes even the relay. Retry
      // once after srcdoc loads, only for this still-active session.
      if (!job.primed) session.frame.addEventListener("load", () => {
        if (active === session && !session.ready) post(session, "activate");
      }, {once:true});
      post(session, "activate");
    }
    function release(session) {
      if (!session?.retired) return;
      clearTimeout(session.retireTimer);
      session.retired.remove();
      session.retired = null;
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
      report(() => preview && options.prepare
        ? window.TourStats?.result(active.id, outcome, total, timing)
        : window.TourStats?.result(active.id, outcome, total));
    }
    function clear(outcome = "skipped", keepSlot = false) {
      if (!active) return;
      finish(outcome);
      release(active);
      clearTimeout(active.timer);
      active.controller.abort();
      if (keepSlot) post(active, "retire");
      active = null;
      if (!keepSlot) screen.replaceChildren();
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
    async function load(at, navigation = "start", explicit = false, first, inputAt) {
      if (!modal.open) return;
      // Include the navigation and shell in the initial cold clock.
      const started = first || (preview && options.bootClock && navigation==="start" && !hasLaunched) ? 0 :
        (navigation==="next" || navigation==="previous") && Number.isFinite(inputAt) ? inputAt : now();
      hasLaunched = true;
      const destination = (at + games.length) % games.length;
      const game = gameAt(destination),
        w = byId.get(game.id);
      // A phone layout, reduced data mode or loss of a fine pointer can
      // invalidate desktop controls while a game waits. Keep verified bytes.
      if (upcoming?.stage && (!canPrime() || upcoming.touch !== smallScreen())) dropScene(upcoming);
      const reuse = upcoming?.game === game && !!upcoming.stage && !remote.has(game.id) && (explicit || !paused(game));
      clear("skipped", reuse);
      parked = false;
      position = destination;
      $("liveTitle").textContent = w.name;
      $("liveMaker").textContent = w.maker;
      $("liveHint").textContent = preview && game.start === "free"
        ? game.hint.replace("Shift + Tab", "X")
        : game.hint;
      // The catalog also supports explicit picks outside its smaller local
      // tour. Do not count direct-only pins as unseen tour destinations.
      const stops = options.automatic && !options.step
        ? games.map((_,i)=>gameAt(i)).filter(g=>options.automatic(g.id))
        : null;
      $("liveCount").textContent = stops
        ? stops.includes(game) ? `${stops.indexOf(game) + 1} / ${stops.length}` : "Direct"
        : `${position + 1} / ${games.length}`;
      $("original").href = w.url;
      $("original").setAttribute("aria-label", `Open ${w.name} in a new tab`);
      $("credits").href =
        "https://github.com/IshanGoyal/world-index/blob/main/TOUR.md#" + game.credit;
      if (preview) options.onChange?.(w, navigation, upcoming?.game === game && !!upcoming.primed);
      if (remote.has(game.id)) {
        showRetry("This world is paused. Open the original or skip ahead.");
        $("retry").hidden = true;
        return;
      }
      if (!explicit && paused(game)) return showRetry(pausedMessage);
      rememberVisit(game.id);
      $("loading").hidden = false;
      $("loading").classList.add("waiting");
      $("loadText").textContent = "Loading";
      $("retry").hidden = true;
      if (!reuse) focus();
      if (upcoming?.game !== game) cancelWarmup();
      const cached = upcoming;
      upcoming = null;
      cancelPending(cached);
      const entry = first?.entry ?? cached?.entry ?? (preview ? cargoEntry(game) : undefined);
      const session = (active = {
        controller: first?.controller ?? cached?.controller ?? new AbortController(),
        id: game.id,
        started, navigation, explicit,
        path: cached?.stage ? (cached.primed ? "primed" : "preparing")
          : entry !== cargo.phone && cache.has(game) ? "cached" : cached ? "prefetch" : "cold",
        timer: setTimeout(() => {
          if (active === session) fail("download_timeout", "Download timed out.");
        }, 30000),
      });
      report(() => window.TourStats?.load(game.id, navigation));
      try {
        session.requested = first?.started ?? now();
        let files = reuse ? null : cached && (await cached.files);
        if (active !== session) return;
        if (!reuse && !files) {
          if (cached) session.path = "cold";
          session.entry=first?.entry ?? (preview ? cargoEntry(game) : undefined);
          files = await read(game, session.controller, first, session.entry);
        }
        if (active !== session) return;
        if (gate) await gate;
        if (active !== session) return;
        if ((first?.entry ?? cached?.entry ?? session.entry) === cargo.phone && !smallScreen()) {
          files = await read(game, session.controller);
          if (active !== session) return;
        }
        // Large scenes can spend longer compiling shaders in software than
        // fetching the game. The player stays responsive during both phases.
        clearTimeout(session.timer);
        session.mounted = now();
        session.timer = setTimeout(() => {
          if (active === session && !session.outcome)
            fail("graphics_timeout", "Graphics took too long to start.");
        }, 90000);
        if (reuse) {
          activate(session, cached);
          // A slow GPU can block JS for seconds on context destruction.
          // Keep it off the input path. No third frame can be queued here.
          session.retireTimer = setTimeout(() => release(session), 15000);
        } else screen.replaceChildren(makeFrame(session, game, files, false));
        focus();
        // Start the next verified transfer during this world's graphics work.
        // Never compile a second scene until the foreground game is usable.
        if (options.nextId && preview && !reuse) {
          warm();
          // A local creator copy is also safe to download during graphics.
          // No external request or background execution is allowed here.
          if (!upcoming && mayPrepare()) options.warmMirror?.();
        }
      } catch {
        if (active === session) fail(session.frame ? "startup_error" : "download_error");
      }
    }
    function start(id) {
      const sample = opening?.sample;
      let first = opening?.creator ? undefined : opening;
      opening = undefined;
      if (first) {
        clearTimeout(first.timer);
        if (!preview || modal.open || first.id !== id || !games.includes(first.game) || paused(first.game)) {
          first.controller.abort();
          first = undefined;
        }
      }
      if (modal.open || !games.length) return;
      const at = id == null ? 0 : games.findIndex((g) => g.id === id);
      if (at < 0) return;
      returnTo = document.activeElement === document.body ? $("skip") : document.activeElement;
      const draw = id == null ? randomStart(sample,true) : 0;
      if(draw===-1) { first?.controller.abort(); options.onMenu?.(); return; }
      if (typeof draw === "string") {
        first?.controller.abort();
        first = undefined;
        if (options.startCreator(draw)) return;
      }
      if (!modal.open) modal.showModal();
      offset = typeof draw === "number" ? draw : 0;
      if (first && gameAt(at) !== first.game) {
        first.controller.abort();
        first = undefined;
      }
      return load(at, "start", id != null, first);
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
    // The directory and the keyboard share one route controller. The
    // standalone catalog still uses its own pinned-only navigation.
    function park() {
      hasLaunched=true;
      if (!modal.open) modal.showModal();
      cancelWarmup();
      clear();
      parked = true;
      parkRequested = false;
      $("loading").hidden = true;
      $("retry").hidden = true;
    }
    function visit(id, action, inputAt) {
      const at = games.findIndex(g => g.id === id);
      if (at < 0) return;
      if (!modal.open) return start(id);
      return load((at - offset + games.length) % games.length, action, action === "start", undefined, inputAt);
    }
    function advance() {
      if (modal.open && options.step) return options.step("next");
      if (modal.open) return travel(neighbor(1), "next");
    }
    function previous() {
      if (!modal.open) return;
      if (options.step) return options.step("previous");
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
      if (upcoming?.frame && e.origin === "null" && e.source === upcoming.frame.contentWindow &&
          e.data?.key === upcoming.key) {
        if (e.data.action === "primed") {
          if (upcoming.primed) return;
          upcoming.primed = true;
          const job = upcoming;
          clearTimeout(job.limit);
          job.limit = setTimeout(() => {
            if (job === upcoming) dropScene(job);
          }, 120000);
          upcoming.stage.setAttribute("data-primed", "");
        } else if (e.data.action === "error") dropScene(upcoming);
        return;
      }
      if (
        !active?.frame ||
        !modal.open ||
        e.origin !== "null" ||
        e.source !== active.frame.contentWindow ||
        e.data?.key !== active.key
      )
        return;
      switch (e.data.action) {
        case "interact":
          if (preview && active.ready && !active.crashed && canFocus() && !document.hidden)
            report(() => window.TourStats?.interact?.(active.id));
          break;
        case "primed":
          if (active.staged && !active.ready) post(active, "activate");
          break;
        case "scene": {
          const photo = e.data.photo;
          if (preview && active.ready && typeof photo === "string" && photo.length < 140000 &&
              /^data:image\/webp;base64,[A-Za-z0-9+/]+=*$/.test(photo))
            options.onScene?.(active.id, photo);
          break;
        }
        case "repeat-next":
          if (preview && canFocus()) options.repeatNext?.();
          break;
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
            if(preview && !active.crashed)options.onCrash?.(byId.get(active.id));
            active.crashed = true;
          } else fail("startup_error", "This game couldn’t start in your browser.");
          break;
        case "ready":
          if ($("loading").hidden) return;
          finish("ready");
          clearTimeout(active.timer);
          active.ready = true;
          if (browsing) post(active, "suspend");
          prepareFrom = now();
          lastReadyMs = active.timing.total;
          $("loading").hidden = true;
          if (active.retired) {
            // Fetch verified bytes while the old GPU slot winds down.
            // prepareScene cannot create another slot until release().
            const selected = active;
            warm();
            clearTimeout(selected.retireTimer);
            selected.retireTimer = setTimeout(() => {
              release(selected);
              if (selected === active) warm();
            }, 150);
          } else if (upcoming?.pending) {
            const files=upcoming.pending;
            upcoming.pending=null;
            prepareScene(upcoming,files);
          } else warm();
          if (document.activeElement === next || document.activeElement === active.frame)
            focus();
          if (preview) options.onReady?.(byId.get(gameAt(position).id), active.timing);
          // The directory requests a current image when it opens. Reading
          // back the GPU and encoding a cover on every launch stalls play.
          break;
      }
    });
    const available = () => games.some(g => !remote.has(g.id) && (options.step || options.automatic?.(g.id)!==false));
    if (production) changes.add(() => {
      if (upcoming && remote.has(upcoming.game.id)) cancelWarmup();
      const rebase = pendingOpener && active?.navigation === "start" && !active.explicit &&
        !active.ready && remote.has(active.id);
      if (rebase) undoPendingOpener();
      // A direct creator link may stay open during a local outage. An ordinary
      // homepage visit still falls back to the catalog if all pins are down.
      if (modal.open && !available() && !(parked && options.hasAlternatives?.())) {
        leave();
        if (preview) location.replace("/catalog.html");
      } else if (active && remote.has(active.id)) {
        // Rebase a paused initial choice, keeping the visible counter and
        // the next prefetch aligned with the actual opening game.
        if (active.explicit || (options.step && !canFocus())) {
          load(position, "retry", true);
        } else if (rebase && available()) {
          const replacement=randomStart();
          if(replacement===-1)advance();
          else {offset=replacement;load(0,"start");}
        } else advance();
      } else if (modal.open && !parked && !active && !remote.has(gameAt(position).id)) {
        $("retry").hidden = false;
        $("loadText").textContent = "Try this world again or skip ahead.";
      }
      options.onRoster?.();
    });
    return {
      start, park, visit, setBrowsing,
      canPrime,
      prepare() {
        if (parked && !parkRequested) {
          parkRequested = true;
          prepareFrom = now();
        }
        if ((parked || active?.ready) && mayPrepare()) warm();
      },
      eligible: id => games.some(g => g.id === id && !paused(g)),
      get available() { return available(); },
      open,
      previous,
      advance,
      capture,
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
          else if (preview && !e.shiftKey && e.isTrusted) options.repeatNext?.();
        }
      },
    };
  }
  return { create, drawOpener, lastKey, openerKey, lineup, cargo, harbin, matches, page, relay, healthReady, paused: () => [...remote], manual: () => manual.slice() };
})();
if (typeof module !== "undefined" && module.exports) module.exports = LiveTour;
