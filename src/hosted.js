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
  function creatorURL(value, own, id) {
    // A query is part of a reviewed launch only for its exact ID and URL.
    const reviewedQuery =
      (id === "145484a1d89a" && value === "https://iron-maw.vercel.app/?track=frost") ||
      (id === "7b0d59aed1b4" && value === "https://sammedshikhar.pages.dev/?v=3");
    if (typeof value !== "string" || (!reviewedQuery && !/^https:\/\/[a-z0-9.-]+(?:\/[a-zA-Z0-9._~@/-]*)?$/.test(value))) return null;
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

  // Two checks returned DEPLOYMENT_DISABLED. Keep the listing and its
  // original URL. Do not invalidate other URLs by the same maker.
  // A successful original-site recheck is flagged in the inventory report.
  const disabledSites=new Set([
    "https://gutstomper.vercel.app/",
    "https://iron-maw.vercel.app/?track=frost",
    "https://rising-tide-kestrel.vercel.app/"
  ]);
  function unavailable(url,now=Date.now()){
    return disabledSites.has(url) && now>=Date.UTC(2026,11,27,18,40);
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
    if (a.touchControls !== undefined && (typeof a.touchControls!=="string" ||
        a.touchControls.trim().length<8 || a.touchControls.length>300 || /[<>\p{Cc}]/u.test(a.touchControls)))
      throw Error("Invalid touch controls");
    if (a.landscape !== undefined && (a.landscape!==true || !a.touchControls))
      throw Error("Invalid landscape hint");
    const dates=validity(a);
    if (!creatorURL(a.url, own, a.id) || !creatorURL(a.hostedUrl, own, a.id)) throw Error("Unsafe creator address");
    if (a.hostedUrl !== a.url && a.hostedUrl !== aliases.get(a.url)) throw Error("Unapproved creator alias");
    return dates;
  }

  function extend(worlds, now=Date.now(), keepForRenewal=false) {
    // Catalog and creator additions grow independently. Index both so a
    // cold or repeat visit doesn't rescan the entire directory per addition.
    const ids=new Set(), urls=new Set(), repos=new Set(), titles=new Set();
    const title=w=>JSON.stringify([w.name,w.maker]);
    function remember(w){
      ids.add(w.id);urls.add(w.url);titles.add(title(w));
      if(w.repo)repos.add(w.repo);
    }
    worlds.forEach(remember);
    for (const a of approvals) {
      const w=a.supplement;
      if (!w) continue;
      let dates;
      try { dates=validate(a,"tabtourist.com"); } catch { continue; }
      const {checked,expires}=dates;
      if (now < checked || (!keepForRenewal && now >= expires) || w.id!==a.id || w.url!==a.url || w.name!==a.name ||
          (w.repo||null)!==a.repo || w.maker!==a.maker ||
          ids.has(w.id) || urls.has(w.url) || (w.repo && repos.has(w.repo)) || titles.has(title(w))) continue;
      remember(w);
      worlds.push({...w});
    }
  }

  // The early homepage hint and later reservations share this check.
  function allowHint(){
    const nav=window.navigator;
    return nav && !document.hidden && nav.onLine!==false && !nav.webdriver &&
      !nav.globalPrivacyControl && nav.doNotTrack!=="1" && window.doNotTrack!=="1" &&
      !nav.connection?.saveData && !/^(slow-2g|2g|3g)$/.test(nav.connection?.effectiveType);
  }

  function create(worlds, pins, hooks = {}) {
    const games = new Map();
    const seen = new Set();
    for (const a of approvals) {
      const w = worlds.get(a.id);
      let dates;
      try { dates=validate(a, location.hostname); } catch { continue; }
      if (seen.has(a.id) || seen.has(a.hostedUrl)) continue;
      seen.add(a.id);
      seen.add(a.hostedUrl);
      if (!w || w.id !== a.id || a.url !== w.url || pins.includes(a.id) ||
          w.name !== a.name || w.maker !== a.maker || (w.repo||null) !== a.repo ||
          w.unconfirmed || w.interstitial || (w.status && w.status !== "published")) continue;
      const host = new URL(a.hostedUrl);
      games.set(a.id, { ...a, name:w.name, maker:w.maker, desktop:w.phone === "desktop" && !hooks.touchVerified?.(a.id),
        ...dates, host:host.hostname });
    }
    const renewals=new Map();
    function expiresAt(game) {
      const device=hooks.touch?.()?"touch":"desktop";
      return Math.max(game.expires,(renewals.get(game.id)?.[device]||0)+31*day);
    }
    // A timestamp has no authority to add a game, change its URL or swap
    // devices. Bind even cached responses to this exact reviewed record.
    async function renew(data) {
      if(data?.version!==1 || !data.worlds || typeof data.worlds!=="object")return;
      const now=Date.now();
      await Promise.all(approvals.map(async a=>{
        const g=games.get(a.id),entry=data.worlds[a.id];
        if(!g || !entry || !/^[a-f0-9]{64}$/.test(entry.hash))return;
        const bytes=new TextEncoder().encode(JSON.stringify(a));
        const digest=await crypto.subtle.digest("SHA-256",bytes);
        const key=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,"0")).join("");
        if(key!==entry.hash)return;
        const valid=renewals.get(a.id)||{};
        for(const d of ["desktop","touch"]){
          const at=entry[d];
          if(Number.isSafeInteger(at)&&at>=g.checked&&at<=now&&now<at+31*day)
            valid[d]=Math.max(valid[d]||0,at);
        }
        renewals.set(a.id,valid);
      }));
    }
    function has(id) {
      const g = games.get(id);
      const now = Date.now();
      // A standalone gameplay receipt cannot authorize the creator's website.
      return !!g && (!g.mirrorOnly || mirrored(id)) &&
        now >= g.checked && now < expiresAt(g) && !unavailable(g.hostedUrl,now);
    }
    const $ = id => document.getElementById(id);
    const modal = $("hosted"), screen = $("hostedScreen"), details = $("hostedDetails"), status = $("hostedStatus");
    let active, wrapper, timer, expiry, connection, frameLoaded=false;
    let fetching, mirrorKey;
    const mirrored=id=>typeof CreatorMirror!=="undefined" && CreatorMirror.has(id);
    // The local game runs without the parent's origin or network. Only this
    // session's active opaque window can use its travel key.
    window.addEventListener("message",e=>{
      if (!mirrorKey || !wrapper || !active || !modal.open || document.hidden ||
          e.source!==wrapper.contentWindow || e.origin!=="null" || e.data?.key!==mirrorKey ||
          !has(active.id)) return;
      if(e.data.action==="repeat-next")hooks.repeatNext?.();
      else if(e.data.action==="exit")hooks.menu?.();
      else if(e.data.action==="next" || e.data.action==="previous")hooks.step?.(e.data.action);
    });
    // Hold only verified local bytes. No speculative execution. An in-flight
    // transfer can be claimed once by the matching foreground launch.
    let staged;
    function cancelWarm(){
      staged?.controller.abort();
      staged=null;
    }
    function externalBox(game){
      // Scriptless, no child. The CSP permits only this approved address,
      // never the parent's origin with allow-same-origin.
      const box=document.createElement("iframe");
      box.title=game.name+" player";
      box.referrerPolicy="no-referrer";
      box.setAttribute("allow","fullscreen 'none'; display-capture 'none'; clipboard-read 'none'; clipboard-write 'none'");
      box.srcdoc='<!doctype html><meta http-equiv="Content-Security-Policy" content="' +
        "default-src 'none'; base-uri 'none'; form-action 'none'; style-src 'unsafe-inline'; frame-src " +
        game.hostedUrl + '"><style>body,iframe{display:block;width:100vw;height:100vh;border:0;margin:0}</style><body>';
      return box;
    }
    // Keep one empty document in its final slot. Moving a connected iframe,
    // even within the same parent, would navigate it a second time.
    const stageDevice=window.matchMedia?.("(pointer: fine) and (min-width: 960px), (pointer: coarse)");
    let reservedId, blank;
    function canStage(id){
      return id===reservedId && has(id) && !mirrored(id) && allowHint() && stageDevice?.matches &&
        window.navigator.deviceMemory>=8 && window.navigator.hardwareConcurrency>=8 &&
        window.requestIdleCallback && window.cancelIdleCallback &&
        $("directory").hidden && $("copy").hidden;
    }
    function releaseBlank(claim){
      const job=blank;
      if(!job)return;
      blank=null;
      if(job.idle!=null)window.cancelIdleCallback(job.idle);
      clearTimeout(job.timer);
      job.observer?.disconnect();
      const {box,doc}=job;
      if(!box)return;
      // Reject a detached, unfinished or navigated document. A cold launch
      // still uses exactly the same constructor, CSP and sandbox.
      if(claim===job.id && canStage(claim) && box.parentNode===screen && box.isConnected &&
          doc && doc===box.contentDocument && doc.URL==="about:srcdoc" &&
          doc.body && !doc.body.childNodes.length)return box;
      box.remove();
    }
    function warmBlank(id){
      const ready=()=>canStage(id) && (modal.open ? frameLoaded : $("loading").hidden);
      if(!ready())return releaseBlank();
      if(blank?.id===id)return;
      releaseBlank();
      const job=blank={id};
      const discard=()=>{if(blank===job)releaseBlank();};
      job.timer=setTimeout(discard,Math.min(30000,expiresAt(games.get(id))-Date.now()));
      if(typeof MutationObserver!=="undefined"){
        job.observer=new MutationObserver(()=>{if(!ready())discard();});
        for(const node of [$("directory"),$("copy")])job.observer.observe(node,{attributeFilter:["hidden"]});
      }
      job.idle=window.requestIdleCallback(deadline=>{
        if(blank!==job)return;
        job.idle=null;
        if(!ready() || deadline.timeRemaining()<6)return discard();
        const box=job.box=externalBox(games.get(id));
        box.hidden=box.inert=true;
        box.tabIndex=-1;
        box.addEventListener("error",discard,{once:true});
        box.addEventListener("load",()=>{
          if(blank!==job)return;
          if(!ready())return discard();
          job.doc=box.contentDocument;
        },{once:true});
        screen.append(box);
      });
    }
    const recheck=()=>{if(blank && !canStage(blank.id))releaseBlank();};
    stageDevice?.addEventListener?.("change",recheck);
    window.navigator?.connection?.addEventListener?.("change",recheck);
    window.addEventListener("offline",()=>prepare(null));
    function warm(id){
      if(!mirrored(id)){
        cancelWarm();
        return warmBlank(id);
      }
      releaseBlank();
      const nav=window.navigator;
      if(!nav || !has(id) || id===active?.id || document.hidden ||
        nav.onLine===false || nav.globalPrivacyControl || nav.doNotTrack==="1" || window.doNotTrack==="1" ||
        nav.connection?.saveData || /^(slow-2g|2g|3g)$/.test(nav.connection?.effectiveType) ||
        nav.deviceMemory<=2 || nav.hardwareConcurrency<=2)return cancelWarm();
      if(staged?.id===id)return;
      cancelWarm();
      const controller=new AbortController();
      const promise=CreatorMirror.document(id,controller.signal,true).catch(()=>{
        if(staged?.controller===controller)staged=null;
        return null;
      });
      staged={id,controller,promise};
    }
    // Reserve one connection, never an executing hidden creator game.
    // No asset request, referrer, form submission or credentials.
    function prepare(id) {
      if(staged && (id!==staged.id || !has(id)))cancelWarm();
      reservedId=allowHint() && has(id) && id!==active?.id && !mirrored(id) ? id : undefined;
      recheck();
      const target=reservedId ? new URL(games.get(reservedId).hostedUrl).origin : "";
      if (target && connection?.href === target + "/") return;
      connection?.remove();
      connection = null;
      if (!target) return;
      connection = document.createElement("link");
      connection.rel = "preconnect";
      connection.href = target;
      connection.crossOrigin = "anonymous";
      document.head.append(connection);
    }

    function expand(open) {
      $("hostedPanel").hidden = !open;
      details.setAttribute("aria-expanded", String(open));
    }
    details.onclick = () => {
      expand($("hostedPanel").hidden);
      if ($("hostedPanel").hidden) $("liveNext").focus({preventScroll:true});
    };
    // A slow navigation can already have interactive content. Leave the
    // controls drawer to the visitor unless there is an actual failure.
    const loader=$("hostedLoader");
    let revealTimer;
    loader.onclick=()=>{
      loader.hidden=true;
      wrapper?.focus({preventScroll:true});
    };
    function loading(busy) {
      clearTimeout(revealTimer);
      // Cross-origin load waits for unrelated assets long after some
      // games begin taking input. Cover only the initial blank flash.
      // Keep the progress strip, aria-busy and timeout tracking live.
      loader.hidden=!busy;
      if(busy)revealTimer=setTimeout(()=>{loader.hidden=true;},250);
      loader.setAttribute("data-slow","false");
      screen.setAttribute("aria-busy", String(busy));
      $("hostedMore").textContent = "Controls";
    }
    function clear(keep) {
      releaseBlank();
      fetching?.abort();
      fetching=mirrorKey=null;
      frameLoaded=false;
      clearTimeout(timer);
      clearTimeout(expiry);
      loading(false);
      const outgoing=wrapper;
      wrapper = null;
      if(keep)outgoing?.remove();
      else screen.replaceChildren();
    }
    function leave() {
      if (!active) return;
      active = null;
      clear();
      if (document.pointerLockElement) document.exitPointerLock?.();
      if (modal.open) modal.close();
      prepare(null);
    }
    function guard() {
      if (!active) return;
      clearTimeout(expiry);
      if (!has(active.id)) {
        clear();
        $("hostedRetry").disabled = true;
        expand(true);
        status.textContent = unavailable(active.hostedUrl) ? "Creator site temporarily unavailable." : "Review expired. Open the original game.";
        return;
      }
      expiry = setTimeout(guard, Math.min(day, expiresAt(active) - Date.now()));
    }
    function load(original=false) {
      if (!active || !modal.open) return;
      const primed=releaseBlank(active.id);
      clear(primed);
      guard();
      if (!has(active.id)) return;
      expand(false);
      $("liveNext").focus({preventScroll:true});
      loading(true);
      const started = performance.now();
      if(!original && mirrored(active.id)){
        const id=active.id;
        const reserved=staged?.id===id ? staged : null;
        staged=null;
        const controller=fetching=reserved?.controller || new AbortController();
        const current=()=>fetching===controller && modal.open && active?.id===id && has(id);
        // A successful local review cannot qualify an upstream build.
        const failed=()=>{
          if(!current())return;
          // A failed download may only use the independently approved
          // creator URL for an explicitly dual-reviewed game.
          if(!active.mirrorOnly && CreatorMirror.alternate?.(id)){
            $("hostedProvider").textContent=active.maker;
            $("hostedProvider").title="Hosted on "+active.host;
            return load(true);
          }
          clear();
          guard();
          hooks.status?.(id,"error");
          expand(true);
          status.textContent="Local copy unavailable. Retry or open the original.";
        };
        timer=setTimeout(failed,CreatorMirror.alternate?.(id)?45000:12000);
        status.textContent="Loading locally";
        const content=reserved ? reserved.promise.then(html=>html ?? (current()?CreatorMirror.document(id,controller.signal):null))
          : CreatorMirror.document(id,controller.signal);
        content.then(html=>{
          if(!current())return;
          const marker='<meta name="tt-mirror">';
          if(!html.includes(marker))throw Error("No local frame policy");
          const box=wrapper=document.createElement("iframe");
          box.title=active.name+" by "+active.maker;
          box.referrerPolicy="no-referrer";
          box.setAttribute("sandbox",id==="b34a5e54cfd5"?"allow-scripts allow-pointer-lock":"allow-scripts");
          box.setAttribute("data-mirror",id);
          box.setAttribute("allow","camera 'none'; microphone 'none'; geolocation 'none'; payment 'none'; clipboard-read 'none'; clipboard-write 'none'");
          mirrorKey=crypto.randomUUID();
          const script="("+CreatorMirror.relay.toString()+")("+JSON.stringify(mirrorKey)+","+JSON.stringify(location.origin)+")";
          box.srcdoc=html.replace(marker,()=>marker+"<script>"+script+"</script>");
          box.addEventListener("error",failed,{once:true});
          box.addEventListener("load",()=>{
            if(!current())return;
            frameLoaded=true;
            clearTimeout(timer);
            loading(false);
            status.textContent="";
            if(document.activeElement===$("liveNext") && !document.hidden)box.focus({preventScroll:true});
            hooks.frame?.(id,performance.now()-started,reserved?"cached":"mirror");
          },{once:true});
          $("hostedProvider").textContent=active.maker;
          $("hostedProvider").title="Local copy";
          screen.replaceChildren(box);
        }).catch(failed);
        return;
      }
      $("hostedProvider").textContent=active.maker;
      $("hostedProvider").title="Hosted on "+active.host;
      status.textContent = "Loading from " + active.host + "";
      const box=wrapper=primed || externalBox(active);
      const failed = () => {
        if (wrapper !== box) return;
        clear();
        guard();
        if (!has(active.id)) return;
        hooks.status?.(active.id,"error");
        expand(true);
        status.textContent = "Couldn’t load the game. Retry or open original.";
      };
      box.addEventListener("error", failed);
      function mount(){
        if (wrapper !== box || !has(active.id)) return;
        const doc = box.contentDocument;
        if (!doc?.body) return failed();
        const child = doc.createElement("iframe");
        child.title = active.name + " by " + active.maker;
        child.referrerPolicy = "no-referrer";
        child.setAttribute("fetchpriority","high");
        child.setAttribute("sandbox","allow-scripts allow-same-origin allow-pointer-lock");
        child.setAttribute("allow","autoplay 'none'; fullscreen 'none'; camera 'none'; microphone 'none'; geolocation 'none'; payment 'none'; usb 'none'");
        // Supporting browsers use ephemeral storage. Other browsers still
        // enforce sandbox flags, the frame policy and a stripped referrer.
        child.setAttribute("credentialless", "");
        child.addEventListener("error", failed);
        child.addEventListener("load", () => {
          if (wrapper !== box) return;
          if (!has(active.id)) return guard();
          // Cross-origin load events also fire for blocked content.
          // This only releases speculative work waiting on the foreground request.
          frameLoaded=true;
          clearTimeout(timer);
          loading(false);
          status.textContent = "";
          const elapsed = performance.now() - started;
          try {
            performance.clearMeasures("creator-frame-load");
            performance.measure("creator-frame-load", {start:started, detail:{
              id:active.id, elapsed, underBudget:elapsed < 2000, primed:!!primed
            }});
          } catch {}
          hooks.frame?.(active.id,elapsed,primed?"shell":"external");
        }, {once:true});
        // Cross-origin keystrokes cannot bubble into this document. When
        // focus leaves the game at either edge, continue in that direction.
        // Never inspect the child document or accept messages from it.
        function boundary(action) {
          const edge = doc.createElement("button");
          edge.type = "button";
          edge.textContent = action === "next" ? "Next world" : "Previous world";
          edge.setAttribute("style", "position:fixed;left:-100px;top:0;width:1px;height:1px;overflow:hidden");
          edge.addEventListener("focus", () => {
            if (wrapper === box && modal.open && !document.hidden) hooks.step?.(action);
          });
          return edge;
        }
        child.src = active.hostedUrl;
        doc.body.append(boundary("previous"), child, boundary("next"));
      }
      timer = setTimeout(() => {
        if (wrapper !== box || frameLoaded) return;
        hooks.status?.(active.id,"slow");
        timer=setTimeout(()=>{
          // A pending asset can delay load even while the game accepts input.
          // Only a failed launch should remove this world from the tour.
          if(wrapper===box && !frameLoaded && active)hooks.status?.(active.id,"timeout");
        },10100);
        loader.setAttribute("data-slow","true");
        $("hostedMore").textContent = "Still loading";
        status.textContent = "Still loading. Retry, open the original or jump ahead.";
      }, 1900);
      if(primed){
        box.hidden=box.inert=false;
        box.removeAttribute("tabindex");
        mount();
      }else{
        box.addEventListener("load",mount,{once:true});
        screen.replaceChildren(box);
      }
    }
    function start(id) {
      // Replace the isolated frame in place. Closing and reopening the
      // dialog forces a second focus and layout pass on every creator jump.
      if (!has(id)) {
        if(blank?.id===id)releaseBlank();
        return false;
      }
      if (modal.open && active?.id === id) return false;
      if(staged && staged.id!==id)cancelWarm();
      active = games.get(id);
      $("hostedTitle").textContent = active.name;
      details.setAttribute("aria-label", "Controls for " + active.name + (active.desktop ? ", desktop only" : ""));
      const touch=hooks.touchVerified?.(id) && window.matchMedia?.("(pointer: coarse)").matches;
      const rotate=touch && active.landscape;
      $("deviceHint").hidden = !active.desktop && !rotate;
      $("deviceHint").textContent = rotate ? "Rotate phone" : "Desktop only";
      $("deviceHint").setAttribute("data-rotate",rotate ? "true" : "false");
      $("touchGames").hidden = !active.desktop;
      $("hostedProvider").textContent=active.maker;
      $("hostedProvider").title=(mirrored(id)?"Local copy":"Hosted on "+active.host);
      const hint=touch && active.touchControls;
      $("hostedHint").textContent = (active.desktop ? "Desktop only. " : "") + (hint || active.controls);
      $("hostedOriginal").href = active.url;
      $("hostedRetry").disabled = false;
      if (!modal.open) modal.show();
      load();
      return true;
    }
    $("hostedRetry").onclick = () => {
      if (!active || !has(active.id)) return;
      hooks.status?.(active.id,"retry");
      load();
    };
    modal.addEventListener("cancel", event => {event.preventDefault();hooks.menu ? hooks.menu() : leave();});
    modal.addEventListener("close", () => {if (!modal.open) leave();});
    window.addEventListener("pagehide", () => {
      prepare(null);
      if (active) clear();
    });
    window.addEventListener("pageshow", event => {
      if (event.persisted && active && modal.open) load();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) prepare(null);
      guard();
    });
    return {start, renew, close:leave, collapse:()=>expand(false), prepare, warm, has, ids:()=>[...games.keys()].filter(has), get count(){return [...games.keys()].filter(has).length;},
      get frameLoaded(){return frameLoaded && modal.open && has(active?.id);},
      get open(){return modal.open;}};
  }

  return {create, extend, validate, validity, unavailable, allowHint, approvals:approvals.map(a=>({...a}))};
})();
if (typeof module !== "undefined" && module.exports) module.exports = HostedPlayer;
