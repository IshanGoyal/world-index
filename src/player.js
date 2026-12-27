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

  async function source(game, [path, id, repo = game.repo, ref = game.ref], signal) {
    // A transport hint can only select a local inert attachment. Always
    // verify the decoded bytes against the original game inventory below.
    const hint = localMirror && typeof DecompressionStream === "function" &&
      typeof PlayTransfers !== "undefined" && PlayTransfers[id];
    const packed = typeof hint === "string" && /^[0-9a-f]{40}$/.test(hint)
      ? "/_worlds/" + hint + ".bin" : null;
    const urls = [
      ...(packed ? [packed] : []),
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
        const chunks = [];
        let size = 0;
        const body = url === packed
          ? response.body.pipeThrough(new DecompressionStream("gzip")) : response.body;
        if (body?.getReader) {
          const reader = body.getReader();
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            size += value.byteLength;
            if (size > max) throw Error("Oversized game file");
            clearTimeout(alarm);
            alarm = setTimeout(abort, 5000);
            chunks.push(value);
          }
        } else {
          const bytes = new Uint8Array(await response.arrayBuffer());
          size = bytes.byteLength;
          chunks.push(bytes);
        }
        if (controller.signal.aborted || size > max) continue;
        const data = await verified(chunks, size, id);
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
    let promote, retired = false;
    if (preview) {
      if (!staged && window.requestAnimationFrame) {
        const raf = window.requestAnimationFrame.bind(window);
        window.requestAnimationFrame = fn => raf(t => { if (!retired) fn(t); });
      }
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
        if (e.source !== parent || (origin !== "*" && e.origin !== origin) ||
            e.data?.key !== key || e.data.action !== "retire") return;
        // The old frame will never be reactivated. Stop queuing render work
        // while the new frame takes focus and the host schedules removal.
        retired = true;
        window.requestAnimationFrame = () => 0;
        for (const ctx of audio) ctx.close().catch(() => {});
        for (const media of document.querySelectorAll("audio,video")) media.pause();
      });
    }
    if (staged) {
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
      const queued = new Map();
      let paused = false, id = 0;
      const schedule = (ticket, fn) => {
        const task = {fn};
        queued.set(ticket, task);
        if (!paused) task.handle = raf(t => {
          if (paused || retired) return;
          queued.delete(ticket);
          fn(t);
        });
      };
      window.requestAnimationFrame = fn => { schedule(++id, fn); return id; };
      window.cancelAnimationFrame = ticket => {
        const task = queued.get(ticket);
        if (task?.handle != null) cancel(task.handle);
        queued.delete(ticket);
      };
      promote = begin => {
        paused = true;
        for (const task of queued.values()) if (task.handle != null) cancel(task.handle);
        if (canvas?.getContext === observe) canvas.getContext = getContext;
        // Drawing can just enqueue shader compilation and rasterization.
        // Poll WebGL2 fences without blocking the current game's renderer.
        const pending = new Map();
        for (const gl of contexts) {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          if (sync) { pending.set(gl, sync); gl.flush(); }
        }
        contexts.clear();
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
        function activate(e) {
          if (e.source !== parent || (origin !== "*" && e.origin !== origin) ||
              e.data?.key !== key || e.data.action !== "activate") return;
          window.removeEventListener("message", activate);
          paused = false;
          staged = false;
          for (const [gl, sync] of pending) gl.deleteSync(sync);
          pending.clear();
          for (const [ticket, task] of queued) schedule(ticket, task.fn);
          begin();
        }
        window.addEventListener("message", activate);
        prepared();
      };
    }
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
          if (reported) return;
          let button = start && document.getElementById(start);
          if (start === "free") button = document.querySelector('button[data-action="free"]');
          if (start === "playShift" && document.documentElement.classList.contains("touch"))
            button = document.getElementById("startTouch");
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
                playable = window.__touch?.ready && window.__game?.screen === "play";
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
            send("ready");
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
            if (attempt<1) requestAnimationFrame(()=>capture(attempt+1));
            return;
          }
          const photo=out.toDataURL("image/webp",.82);
          if (photo.length>1800 && photo.length<140000 && photo.startsWith("data:image/webp;base64,"))
            parent.postMessage({key,action:"scene",photo},origin);
        } catch { /* Optional, including when readable WebGL pixels are unavailable. */ }
      }
      window.addEventListener("message",e=>{
        if (pending || e.source!==parent || (origin!=="*" && e.origin!==origin) ||
            e.data?.key!==key || e.data.action!=="capture") return;
        pending=true;
        requestAnimationFrame(()=>capture());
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

  // Reuse the requested level where possible, prepainting GPU resources
  // only in a staged desktop build. Unmatched games keep their own title.
  function prepaint(game, html, script, staged) {
    const original = {html, script};
    if (game.credit === "san-francisco" && game.ref === "a8bfd728ce18a61726455ac066bbdab09cd51c81") {
      const load = "s=re.load(i,";
      const first = "ys(wf,{";
      if (!html.includes(load) || !html.includes(first)) return original;
      // Build the requested Free Dig level once instead of generating a
      // throwaway title level too. Only standby prepaints the cab. In both
      // paths keep the real Free click, start, HUD and clock reset.
      const prepare = staged ? "if(c1()){Ee.draw();ttPrepared=re.state}" : "ttPrepared=re.state";
      html = html.replace(load, 's=e==="free"&&ttPrepared&&ttPrepared===re.state?(ttPrepared=null,re.state):re.load(i,')
        .replace(first, 'var ttPrepared;if(eb){ys("free",{title:true,...Ja(xl.get("free"))});'+prepare+'}else ys(wf,{');
    } else if (!staged) {
      return original;
    } else if (game.credit === "oakland" && game.ref === "46200dbe5c43427e8b366e7fe9eacf3779ebcd76") {
      // Replace the first desktop title draw with the real cab lens at t=0.
      // The title remains active. No playForTools(), focus, dispatch or audio.
      const first = ',ae(),We("loading").remove(),requestAnimationFrame(Xe)';
      if (!html.includes(first)) return original;
      html = html.replace(first, ',(()=>{const F=n.telemetry();F.bank=_t(n.state.D,n.state.t);q.setCamera("cab");q.draw(F,0,0,he.update("cab",F));We("hud").hidden=true;Ne()})(),We("loading").remove(),requestAnimationFrame(Xe)');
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
      // Land at the player's camera on software WebGL. The native flyover
      // caps animation time per frame and otherwise stalls even short intros.
      .replace("this.intro={t:0,dur:1.9,", "this.intro=this.tourAutoscale?null:{t:0,dur:.18,")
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
        if (tourCPU && this.interiors) {
          this.tourRooms = () => {
            for (const def of this.interiors.defs) {
              for (const {light} of def.lights) light.visible = light.intensity > 0;
            }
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

    // Vegetation scatters thousands of candidates. Reject distant obstacles by
    // bounds before testing oriented buildings, lake edges and sports fields.
    // Reuse this build's local polygon bounds helper K, then keep the exact
    // original predicates for nearby candidates. No random draws change.
    const clearance = "function M(F,V,se={}){const{allowOutside:ve=0,roadPad:me=2.25,buildPad:Be=2.4,treeRadius:De=0}";
    const water = "Ui(F,V,ke)||zc(F,V,ke)<2.6+De";
    const sport = "Ui(F,V,ke.poly)||zc(F,V,ke.poly)<2+De";
    const building = "ta(F,V,ke,Be+De)";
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
    return html;
  }

  // Tune only the checked-in, reviewed builds. Both games keep their native
  // WebGL contexts. Missing renderer information means normal hardware quality.
  function machineLaunch(game, html, staged) {
    const software = '(()=>{try{const x=i.getExtension("WEBGL_debug_renderer_info");return !!x&&/swiftshader|llvmpipe|software/i.test(i.getParameter(x.UNMASKED_RENDERER_WEBGL))}catch{return false}})()';
    if (game.credit === "oakland" && game.ref === "46200dbe5c43427e8b366e7fe9eacf3779ebcd76") {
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
      if (start >= 0) html = original.slice(0, start) + html + original.slice(end);
    } else if (game.credit === "san-francisco" && game.ref === "a8bfd728ce18a61726455ac066bbdab09cd51c81") {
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

  function adapt(game, [html, script, three, map], preview, staged) {
    if (preview) ({html, script} = prepaint(game, html, script, staged));
    if (preview) html = machineLaunch(game, html, staged);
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
          renderer.setPixelRatio(ttSoftware ? 1 : Math.min(window.devicePixelRatio, 2));`)
          .replace("(function env() {", "(function env() { if (ttSoftware) return;")
          .replace("sun.shadow.mapSize.set(2048, 2048);", "sun.shadow.mapSize.setScalar(ttSoftware ? 512 : 2048);")
          .replaceAll("maxT >= 4096 ? 4096 : 2048", "!ttSoftware && maxT >= 4096 ? 4096 : 2048")
          .replace("Math.min(8, renderer.capabilities.getMaxAnisotropy())", "ttSoftware ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy())")
          .replace("if (document.fonts && document.fonts.ready) document.fonts.ready.then(paintPlan);", "");
        // Stage the actual chase view once before the relay's fence. No
        // animation loop, simulated inputs, or gameplay advance in standby.
        if (staged) html = html.replace("setStyle(true);", `setStyle(true);
          camExt.position.set(S.pos.x - Math.sin(S.yaw)*8, 2.6, S.pos.z - Math.cos(S.yaw)*8);
          updateCamera(0,0);
          renderer.render(scene,camExt);`);
      }
    }
    if (preview && game.credit === "hong-kong" && game.ref === "c5b28da63e86dee634e307f328340d35e6268fd2") {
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
        .replace('loadCity().then(()=>{', `
        if(!FORCE_HQ){
          let software=false;
          try {
            const gl=renderer.getContext(), ext=gl.getExtension("WEBGL_debug_renderer_info");
            software=ext && /swiftshader|llvmpipe|software/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));
          } catch {}
          if(software){
            degraded=true;usePost=false;
            renderer.setPixelRatio(1);renderer.setSize(innerWidth,innerHeight);
          }
        }
        loadCity().then(()=>{`)
        // On software WebGL keep signs, glow and character lighting but avoid
        // unrolling a shader loop over every sign across the entire district.
        .replace("scene.add(l);neonLights.push(l);", "if(!degraded){scene.add(l);neonLights.push(l);}");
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
    // a hidden slot. The host already confirmed a full-width, fine pointer
    // desktop before creating a standby. Keep its real desktop controls.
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
        .replace("navigator.maxTouchPoints>0", staged ? "false" : "navigator.maxTouchPoints>0||innerWidth<=600")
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

  function bind(game, html, key, origin, preview, staged) {
    const policy =
      "default-src 'none'; base-uri 'none'; form-action 'none'; script-src 'unsafe-inline' data:; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; worker-src blob: data:; connect-src data: blob:";
    const args = JSON.stringify([origin === "null" ? "*" : origin, key, game.start, preview, staged]);
    const touch = game.credit === "harbin" && !staged ? `(${campusTouch})();` : "";
    return html.replace(
      /<head>/i,
      () =>
        `<head><meta http-equiv="Content-Security-Policy" content="${policy}"><meta name="referrer" content="no-referrer"><script>(${relay})(...${args});${touch}</script>`,
    );
  }

  function page(game, files, key, origin, preview = false, staged = false) {
    return bind(game, adapt(game, files, preview, staged), key, origin, preview, staged);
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
    const lastKey = "tab-tourist.last-world";
    const openerKey = "tab-tourist.openers.v1";
    let openerMemory = "", pendingOpener;
    const history = [];
    const canFocus = () => !preview || options.canFocus?.() !== false;
    const focus = () => {
      // A just-mounted frame can still be on about:blank before the relay
      // exists. Keep Escape and Tab in the shell until the ready handshake.
      const target = preview && !active?.ready ? next : active?.frame ?? next;
      if (modal.open && canFocus()) target.focus({ preventScroll: true });
    };
    let parked = false, parkRequested = false, lastReadyMs;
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
    function drawOpener(raw, available, sample) {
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
      // The home shuffle can rank unseen starters. Its pick must still be
      // a member of this draw, including after a late health update.
      const choice = options.chooseOpener?.(pool.map(game => game.id), sample, last, seen.size);
      const game = pool.find(g => g.id === choice) ?? pool[Math.floor(sample * pool.length)];
      seen.add(game.id);
      return { game, saved: JSON.stringify({ seen: [...seen], last: game.id }) };
    }
    function randomStart(includeCreators = false) {
      const available = games.filter(g => !paused(g));
      if (includeCreators && options.startCreator)
        for (const id of options.creatorIds()) available.push({id});
      if (!available.length) return 0;
      if (lastId == null) {
        try { lastId = window.sessionStorage?.getItem(lastKey); } catch {}
      }
      const sample = available.length === 1 ? 0 : Math.random();
      // Read on every draw so a new tab shares the current cycle. A readable
      // but unwritable store must not shadow the session or memory fallback.
      for (const name of ["localStorage", "sessionStorage", null]) {
        let store, before;
        try {
          store = name && window[name];
          if (name && !store) continue;
          before = store?.getItem(openerKey) ?? openerMemory;
        } catch { continue; }
        const { game, saved } = drawOpener(before, available, sample);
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
        if (!paused(gameAt(at))) return at;
      }
      // Every stop is paused. Leave the original links and manual retries
      // browsable without starting another download.
      return (position + direction + games.length) % games.length;
    }

    // Only verified source and inert, keyless markup can survive a visit.
    // Charge both strings in full, even when an engine shares backing data.
    const cache = new Map();
    let cacheSize = 0;
    const limit = 32 * 1024 * 1024;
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
    async function read(game, controller) {
      if (cache.has(game)) {
        const entry = cache.get(game);
        cache.delete(game);
        cache.set(game, entry);
        return entry;
      }
      const files = await Promise.all(game.files.map((file) => source(game, file, controller.signal)));
      const entry = {files, size:files.reduce((sum, s) => sum + 2 * s.length, 0)};
      if (preview && !controller.signal.aborted) remember(game, entry);
      return entry;
    }
    // Cache only the deterministic document. A visit still gets its own
    // sandbox, relay, origin and random key. Never displace verified files
    // just to save a second pass over a build on Back or Retry.
    function foregroundHTML(game, entry) {
      if (entry.html != null) return entry.html;
      const html = adapt(game, entry.files, preview, false);
      const cost = 2 * html.length;
      if (cache.get(game) === entry && cacheSize + cost <= limit) {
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
        frame.width = screen.clientWidth;
        frame.height = screen.clientHeight;
      }
      frame.title = byId.get(game.id).name;
      frame.srcdoc = staged
        ? page(game, entry.files, target.key, location.origin, preview, true)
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
    function primePlan() {
      const nav = window.navigator;
      if (!preview || options.prepare !== true || document.hidden || !(nav?.hardwareConcurrency >= 4) ||
          nav.connection?.saveData || /^(slow-2g|2g|3g)$/.test(nav.connection?.effectiveType) ||
          !window.matchMedia?.("(pointer: fine) and (min-width: 960px)").matches) return;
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
      if (!entry?.files || job !== upcoming || job.delay != null || job.idle != null ||
          job.stage || job.spent || active?.retired || !mayPrepare()) return;
      const plan = primePlan();
      if (!plan) {
        // Single-context devices may move the expensive, deterministic text
        // rewrites off the Tab path. The HTML stays inert until a user visit
        // binds a fresh key and installs the policy in a new opaque sandbox.
        if (!window.requestIdleCallback || entry.html != null ||
            2 * entry.size > limit || cache.get(job.game) !== entry) return;
        job.idle = window.requestIdleCallback(deadline => {
          job.idle = null;
          if (job !== upcoming || active?.crashed || !mayPrepare() || primePlan() || document.hidden ||
              window.navigator?.connection?.saveData || cache.get(job.game) !== entry ||
              deadline.timeRemaining() < 12) return;
          try {
            foregroundHTML(job.game, entry);
          } catch { /* A failed optimization keeps the verified originals. */ }
        });
        return;
      }
      // Yield the first few frames to the current game. The title screen gets
      // its final dimensions before parsing, but cannot receive input.
      function mount() {
        job.delay = null;
        if (job !== upcoming || (!parked && !active?.ready) || active?.crashed || !mayPrepare() || !canPrime()) return;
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
        const grace = parked || active?.timing?.total < 1500 ? 120 : 350;
        job.delay = setTimeout(mount, Math.max(0, grace - (now() - prepareFrom)));
      }
    }
    function warm() {
      if (
        active?.crashed || !mayPrepare() ||
        // Touch screens can prepare verified bytes on a fast connection.
        // Only eligible desktops may allocate a second rendering context.
        (!window.matchMedia?.("(pointer: fine)").matches &&
          !(options.nextId && window.navigator?.connection?.effectiveType === "4g" &&
            window.navigator?.deviceMemory >= 4)) ||
        document.hidden ||
        window.navigator?.connection?.saveData ||
        /^(slow-2g|2g|3g)$/.test(window.navigator?.connection?.effectiveType)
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
          (cache.get(game)?.html != null && !primePlan())) return;
      const controller = new AbortController();
      const job = upcoming = { game, controller };
      job.files = read(game, controller).catch(() => null);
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
      // If the title has not mounted, its later primed event repeats this.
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
    async function load(at, navigation = "start", explicit = false) {
      if (!modal.open) return;
      const started = now();
      const destination = (at + games.length) % games.length;
      const game = gameAt(destination),
        w = byId.get(game.id);
      // A phone layout, reduced data mode or loss of a fine pointer can
      // invalidate desktop controls while a game waits. Keep verified bytes.
      if (upcoming?.stage && !canPrime()) dropScene(upcoming);
      const reuse = upcoming?.game === game && !!upcoming.stage && !remote.has(game.id) && (explicit || !paused(game));
      clear("skipped", reuse);
      parked = false;
      position = destination;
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
      $("loadText").textContent = navigation === "previous" ? "Retracing our steps…" : "Packing our tiny bags…";
      $("retry").hidden = true;
      if (!reuse) focus();
      if (upcoming?.game !== game) cancelWarmup();
      const cached = upcoming;
      upcoming = null;
      cancelPending(cached);
      const session = (active = {
        controller: cached?.controller ?? new AbortController(),
        id: game.id,
        started, navigation, explicit,
        path: cached?.stage ? (cached.primed ? "primed" : "preparing")
          : cache.has(game) ? "cached" : cached ? "prefetch" : "cold",
        timer: setTimeout(() => {
          if (active === session) fail("download_timeout", "Download timed out.");
        }, 30000),
      });
      report(() => window.TourStats?.load(game.id, navigation));
      try {
        session.requested = now();
        let files = reuse ? null : cached && (await cached.files);
        if (active !== session) return;
        if (!reuse && !files) {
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
        $("loadText").textContent = {
          madrid: "Buckling up…",
          oakland: "Calling the tugboats…",
          harbin: "Tying our shoelaces…",
          "san-francisco": "Hard hats on…",
          "hong-kong": "Lighting the neon…",
        }[game.credit] || "Off we go…";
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
      } catch {
        if (active === session) fail(session.frame ? "startup_error" : "download_error");
      }
    }
    function start(id) {
      if (modal.open || !games.length) return;
      const at = id == null ? 0 : games.findIndex((g) => g.id === id);
      if (at < 0) return;
      returnTo = document.activeElement === document.body ? $("skip") : document.activeElement;
      const draw = id == null ? randomStart(true) : 0;
      if (typeof draw === "string" && options.startCreator(draw)) return;
      if (!modal.open) modal.showModal();
      offset = typeof draw === "number" ? draw : 0;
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
    // The directory and the keyboard share one route controller. The
    // standalone catalog still uses its own pinned-only navigation.
    function park() {
      if (!modal.open) modal.showModal();
      cancelWarmup();
      clear();
      parked = true;
      parkRequested = false;
      $("loading").hidden = true;
      $("retry").hidden = true;
    }
    function visit(id, action) {
      const at = games.findIndex(g => g.id === id);
      if (at < 0) return;
      if (!modal.open) return start(id);
      return load((at - offset + games.length) % games.length, action, action === "start");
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
          } else warm();
          if (document.activeElement === next || document.activeElement === active.frame)
            focus();
          if (preview) options.onReady?.(byId.get(gameAt(position).id), active.timing);
          // The directory requests a current image when it opens. Reading
          // back the GPU and encoding a cover on every launch stalls play.
          break;
      }
    });
    const available = () => games.some(g => !remote.has(g.id));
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
          offset = randomStart();
          load(0, "start");
        } else advance();
      } else if (modal.open && !parked && !active && !remote.has(gameAt(position).id)) {
        $("retry").hidden = false;
        $("loadText").textContent = "Try this world again or skip ahead.";
      }
      options.onRoster?.();
    });
    return {
      start, park, visit,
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
        }
      },
    };
  }
  return { create, lineup, matches, page, relay, healthReady, paused: () => [...remote], manual: () => manual.slice() };
})();
if (typeof module !== "undefined" && module.exports) module.exports = LiveTour;
