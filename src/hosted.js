"use strict";

// The only source of addresses is the committed, independently reviewed list.
// A directory update, hash, DOM attribute or message cannot supply a frame URL.
const HostedPlayer = (() => {
  const approvals = typeof module !== "undefined" && module.exports
    ? require("./hosted-list.js")
    : typeof HostedList !== "undefined" ? HostedList : [];
  const day = 86400000;
  // The two catalog links lead to a separately hosted game. No other
  // substitution, including another path on the creator site, is permitted.
  const aliases = new Map([
    ["https://bikearoundnyc.com/", "https://bikenyc.netlify.app/"],
    ["https://huggingface.co/spaces/mehmetkeremturkcan/valdrada", "https://mehmetkeremturkcan-valdrada.static.hf.space/"],
  ]);
  function creatorURL(value, own) {
    if (typeof value !== "string" || !/^https:\/\/[a-z0-9.-]+(?:\/[a-zA-Z0-9._~@/-]*)?$/.test(value)) return null;
    const url = new URL(value);
    const h = url.hostname;
    if ((url.href !== value && url.origin !== value) || h === own || h.endsWith("." + own) || own.endsWith("." + h) ||
        !h.includes(".") || h.split(".").some(s => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(s)) ||
        /(?:^|\.)(?:[0-9]+|local|internal|localhost|test|onion|invalid|example|tabtourist\.com|world-index[-\w]*\.vercel\.app)$/.test(h)) return null;
    return url;
  }

  function date(value) {
    if (typeof value !== "string" || !/^\d{4}-\d\d-\d\d$/.test(value) ||
        !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0,10) !== value)
      throw Error("Invalid creator review date");
    return Date.parse(value);
  }

  function validity(a) {
    const input = date(a.checked), proof = date(a.proof?.date);
    // Through day 30 (day 7 for X), inclusive, in UTC.
    return { checked:Math.max(input, proof),
      expires:Math.min(input + 31 * day, proof + (a.proof.provider === "X" ? 8 : 31) * day) };
  }

  function validate(a, own) {
    if (!a || typeof a.id!=="string" || !/^[0-9a-f]{12}$/.test(a.id) ||
        typeof a.controls !== "string" || a.controls.trim().length < 8 || a.controls.length > 300 || /[<>\p{Cc}]/u.test(a.controls))
      throw Error("Invalid creator review");
    validity(a);
    if (!creatorURL(a.url, own) || !creatorURL(a.hostedUrl, own)) throw Error("Unsafe creator address");
    if (a.hostedUrl !== a.url && a.hostedUrl !== aliases.get(a.url)) throw Error("Unapproved creator alias");
  }

  function extend(worlds, now=Date.now()) {
    for (const a of approvals) {
      const w=a.supplement;
      if (!w) continue;
      try { validate(a,"tabtourist.com"); } catch { continue; }
      const {checked,expires}=validity(a);
      if (now < checked || now >= expires || w.id!==a.id || w.url!==a.url || w.name!==a.name ||
          (w.repo||null)!==a.repo || w.maker!==a.maker ||
          worlds.some(v=>v.id===w.id || v.url===w.url || (w.repo && v.repo===w.repo) || (v.name===w.name && v.maker===w.maker))) continue;
      worlds.push({...w});
    }
  }

  function create(worlds, pins) {
    const games = new Map();
    const seen = new Set();
    for (const a of approvals) {
      const w = worlds.get(a.id);
      try { validate(a, location.hostname); } catch { continue; }
      if (seen.has(a.id) || seen.has(a.hostedUrl)) continue;
      seen.add(a.id);
      seen.add(a.hostedUrl);
      if (!w || w.id !== a.id || a.url !== w.url || pins.includes(a.id) ||
          w.name !== a.name || w.maker !== a.maker || (w.repo||null) !== a.repo ||
          w.unconfirmed || w.interstitial || (w.status && w.status !== "published")) continue;
      const host = new URL(a.hostedUrl);
      games.set(a.id, { ...a, name:w.name, maker:w.maker, desktop:w.phone === "desktop",
        ...validity(a), host:host.hostname });
    }
    function has(id) {
      const g = games.get(id);
      const now = Date.now();
      return !!g && now >= g.checked && now < g.expires;
    }
    const $ = id => document.getElementById(id);
    const modal = $("hosted"), screen = $("hostedScreen"), exit = $("hostedExit"), status = $("hostedStatus");
    let active, wrapper, timer, expiry, previous;

    function clear() {
      clearTimeout(timer);
      clearTimeout(expiry);
      wrapper = null;
      screen.replaceChildren();
    }
    function leave() {
      if (!active) return;
      active = null;
      clear();
      if (document.pointerLockElement) document.exitPointerLock?.();
      if (modal.open) modal.close();
      (previous?.isConnected ? previous : $("query")).focus({preventScroll:true});
      previous = null;
    }
    function guard() {
      if (!active) return;
      clearTimeout(expiry);
      if (!has(active.id)) {
        clear();
        $("hostedRetry").disabled = true;
        status.textContent = "Review expired. Open the original game.";
        return;
      }
      expiry = setTimeout(guard, Math.min(day, active.expires - Date.now()));
    }
    function load() {
      if (!active || !modal.open) return;
      clear();
      guard();
      if (!has(active.id)) return;
      status.textContent = "Loading from " + active.host + "…";
      // One scriptless, local container per launch. Its CSP permits the
      // selected external origin only, even after a redirect. In particular
      // it can never load this site's own origin with allow-same-origin.
      const box = wrapper = document.createElement("iframe");
      box.title = active.name + " player";
      box.referrerPolicy = "no-referrer";
      box.setAttribute("allow","fullscreen 'none'; display-capture 'none'; clipboard-read 'none'; clipboard-write 'none'");
      box.srcdoc = '<!doctype html><meta http-equiv="Content-Security-Policy" content="' +
        "default-src 'none'; base-uri 'none'; form-action 'none'; style-src 'unsafe-inline'; frame-src " +
        active.hostedUrl + '"><style>body,iframe{display:block;width:100vw;height:100vh;border:0;margin:0}</style><body>';
      const failed = () => {
        if (wrapper !== box) return;
        clear();
        guard();
        if (!has(active.id)) return;
        status.textContent = "Couldn’t load the game. Retry or open original.";
      };
      box.addEventListener("error", failed);
      box.addEventListener("load", () => {
        if (wrapper !== box || !has(active.id)) return;
        const doc = box.contentDocument;
        if (!doc?.body) return failed();
        const child = doc.createElement("iframe");
        child.title = active.name + " by " + active.maker;
        child.referrerPolicy = "no-referrer";
        child.setAttribute("sandbox","allow-scripts allow-same-origin allow-pointer-lock");
        child.setAttribute("allow","autoplay 'none'; fullscreen 'none'; camera 'none'; microphone 'none'; geolocation 'none'; payment 'none'; usb 'none'");
        // Supporting browsers use ephemeral storage. Other browsers still
        // enforce sandbox flags, the frame policy and a stripped referrer.
        child.setAttribute("credentialless", "");
        child.addEventListener("error", failed);
        child.addEventListener("load", () => {
          if (wrapper !== box) return;
          // Cross-origin load events also fire for blocked content.
          clearTimeout(timer);
          status.textContent = "Select the game to focus. Blank screen? Retry or open original.";
        });
        child.src = active.hostedUrl;
        doc.body.append(child);
      }, {once:true});
      timer = setTimeout(() => {
        if (wrapper === box) status.textContent = "Still loading? Retry or open original.";
      }, 20000);
      screen.replaceChildren(box);
    }
    function start(id, opener = document.activeElement) {
      if (modal.open || !has(id)) return false;
      active = games.get(id);
      previous = opener;
      $("hostedTitle").textContent = active.name;
      $("hostedProvider").textContent = active.maker + " · Hosted on " + active.host;
      $("hostedHint").textContent = (active.desktop ? "Desktop only. " : "") + active.controls;
      $("hostedOriginal").href = active.url;
      $("hostedRetry").disabled = false;
      modal.showModal();
      exit.focus({preventScroll:true});
      load();
      return true;
    }
    exit.onclick = $("hostedExitAfter").onclick = leave;
    $("hostedRetry").onclick = load;
    modal.addEventListener("keydown", event => {
      event.stopPropagation();
      if (event.key === "Escape" && !event.isComposing && !event.defaultPrevented) {
        event.preventDefault();
        if (!event.repeat) leave();
      }
    });
    modal.addEventListener("cancel", event => {event.preventDefault();leave();});
    modal.addEventListener("close", () => {if (!modal.open) leave();});
    window.addEventListener("pagehide", leave);
    window.addEventListener("hashchange", leave);
    document.addEventListener("visibilitychange", guard);
    return {start, close:leave, has, get count(){return [...games.keys()].filter(has).length;},
      get open(){return modal.open;}};
  }

  return {create, extend, validate, validity, approvals:approvals.map(a=>({...a}))};
})();
if (typeof module !== "undefined" && module.exports) module.exports = HostedPlayer;
