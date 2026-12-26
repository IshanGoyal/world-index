"use strict";

// Only reviewed, versioned builds are eligible. A catalog URL or user input
// can never become a script, a frame address or a message destination.
const LiveTour = (() => {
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
  async function source(game, [path, id, repo = game.repo, ref = game.ref], signal) {
    const urls = [
      `https://raw.githubusercontent.com/${repo}/${ref}/${path}`,
      `https://cdn.jsdelivr.net/gh/${repo}@${ref}/${path}`,
    ];
    for (const url of urls) {
      if (signal.aborted) break;
      try {
        const response = await fetch(url, {
          signal,
          credentials: "omit",
          referrerPolicy: "no-referrer",
        });
        if (!response.ok) continue;
        const data = await response.arrayBuffer();
        if (await matches(data, id)) return new TextDecoder().decode(data);
      } catch {
        /* Try the same revision on the other host. */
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
    let ready = false;
    const failed = () => {
      if (!ready) send("error");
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
            ready = true;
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
    const eligible = lineup.filter((g) => byId.get(g.id)?.repo === "https://github.com/" + g.repo);
    const ordered = preview && Array.isArray(options.order)
      ? [...new Set(options.order)].map((id) => eligible.find((g) => g.id === id)).filter(Boolean)
      : [];
    const games = ordered.length ? ordered : eligible;
    const modal = $("player"),
      screen = $("screen"),
      next = $("liveNext");
    const history = [];
    const canFocus = () => !preview || options.canFocus?.() !== false;
    const focus = () => {
      if (modal.open && canFocus()) (active?.frame ?? next).focus({ preventScroll: true });
    };
    let position = 0,
      active,
      returnTo,
      upcoming;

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
      const game = games[(position + 1) % games.length];
      if (cache.has(game) || games.length < 2) return;
      const controller = new AbortController();
      upcoming = { game, controller, files: read(game, controller).catch(() => null) };
    }
    function clear() {
      if (!active) return;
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
    function fail(reason = "Couldn’t load this world.") {
      cancelWarmup();
      clear();
      $("loading").hidden = false;
      $("loadText").textContent = reason + " Try again or skip ahead.";
      $("retry").hidden = false;
      $("loading").classList.remove("waiting");
      focus();
      if (preview) options.onFail?.(byId.get(games[position].id));
    }
    async function load(at) {
      clear();
      position = (at + games.length) % games.length;
      const game = games[position],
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
        timer: setTimeout(() => fail("Download timed out."), 30000),
      });
      if (preview) options.onChange?.(w);
      try {
        let files = cached && (await cached.files);
        if (active !== session) return;
        if (!files) files = await read(game, session.controller);
        if (active !== session) return;
        // Large scenes can spend longer compiling shaders in software than
        // fetching the game. The player stays responsive during both phases.
        clearTimeout(session.timer);
        $("loadText").textContent = "Starting " + w.name + "…";
        session.timer = setTimeout(() => fail("Graphics took too long to start."), 90000);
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
        if (active === session) fail();
      }
    }
    function start(id) {
      if (modal.open || !games.length) return;
      returnTo = document.activeElement === document.body ? $("skip") : document.activeElement;
      modal.showModal();
      return load(
        Math.max(
          0,
          games.findIndex((g) => g.id === id),
        ),
      );
    }
    function travel(at) {
      if (!modal.open) return;
      if (preview) {
        if (history.length === 100) history.shift();
        history.push(position);
      }
      return load(at);
    }
    function open(id) {
      const at = games.findIndex((g) => g.id === id);
      if (at < 0) return;
      if (!modal.open) return start(id);
      if (at === position) return active ? focus() : load(at);
      return travel(at);
    }
    const advance = () => travel(position + 1);
    const previous = () => {
      if (modal.open) return load(history.pop() ?? position - 1);
    };
    next.onclick = advance;
    $("livePrev").onclick = previous;
    $("retry").onclick = () => load(position);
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
          fail("This game couldn’t start in your browser.");
          break;
        case "ready":
          if ($("loading").hidden) return;
          clearTimeout(active.timer);
          active.ready = true;
          $("loading").hidden = true;
          warm();
          if (document.activeElement === next || document.activeElement === active.frame)
            focus();
          if (preview) options.onReady?.(byId.get(games[position].id));
          break;
      }
    });
    return {
      start,
      open,
      previous,
      advance,
      focus,
      isPlaying: () => !!active?.ready && modal.open,
      has: (id) => games.some((g) => g.id === id),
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
  return { create, lineup, matches, page, relay };
})();
if (typeof module !== "undefined" && module.exports) module.exports = LiveTour;
