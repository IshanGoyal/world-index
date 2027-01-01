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
      (id === "f0d49be23ca3" && value === "https://poznajwolsztyn.pages.dev/?jezyk=en") ||
      (id === "e5e9f55d99c4" && value === "https://thefuturrjfhejh.github.io/aurora-atelier/Aurora.html?v=51") ||
      (id === "daae9152e80d" && value === "https://matsue-orochi.yasei-no-otoko.chatgpt.site/?lang=en") ||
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
      // Enrich only the rendered copy. The approval and all launch, device
      // and identity fields must remain exactly as the verifier saw them.
      const row={...w};
      const credit=typeof TourPicks!=="undefined" && TourPicks.credits?.[w.id];
      if(credit)for(const key of ["creatorPosts","model","modelCredit","modelNote","modelSource","modelSources","sources"]){
        if(Object.hasOwn(credit,key))row[key]=credit[key];
      }
      worlds.push(row);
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
      games.set(a.id, { ...a, name:w.name, maker:w.maker, desktop:w.phone === "desktop" && !hooks.touchVerified?.(a.id),
        ...dates });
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
    const modal = $("hosted"), screen = $("hostedScreen"), recovery = $("hostedRecovery"), status = $("hostedStatus");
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
    // For mirrors, hold verified bytes without running them. An in-flight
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
      box.setAttribute("aria-label",game.name+" player");
      box.referrerPolicy="no-referrer";
      box.setAttribute("allow","fullscreen 'none'; display-capture 'none'; clipboard-read 'none'; clipboard-write 'none'");
      box.srcdoc='<!doctype html><meta http-equiv="Content-Security-Policy" content="' +
        "default-src 'none'; base-uri 'none'; form-action 'none'; style-src 'unsafe-inline'; frame-src " +
        game.hostedUrl + '"><style>body,iframe{display:block;width:100vw;height:100vh;border:0;margin:0}</style><body>';
      return box;
    }
    // Both foreground and waiting frames use the same approved address,
    // permissions and travel boundaries. At handoff we replace only the
    // callbacks, including when the navigation is still in flight.
    function mountExternal(job,background=false){
      const {box}=job, game=games.get(job.id), doc=box.contentDocument;
      if(!doc?.body)return job.failed();
      const child = doc.createElement("iframe");
      child.setAttribute("aria-label",game.name+" by "+game.maker);
      child.inert=background;
      child.referrerPolicy = "no-referrer";
      child.setAttribute("fetchpriority",background?"low":"high");
      child.setAttribute("sandbox","allow-scripts allow-same-origin allow-pointer-lock");
      child.setAttribute("allow","autoplay 'none'; fullscreen 'none'; camera 'none'; microphone 'none'; geolocation 'none'; payment 'none'; usb 'none'");
      // Supporting browsers use ephemeral storage. Other browsers still
      // enforce sandbox flags, the frame policy and a stripped referrer.
      child.setAttribute("credentialless", "");
      child.addEventListener("error",()=>job.failed());
      child.addEventListener("load",()=>{
        if(!job.complete)return job.loaded();
        // A second navigation invalidates the reviewed document for reuse.
        job.navigated=true;
        if(standby===job || previous===job)job.failed();
      });
      job.doc=doc;
      job.child=child;
      // Cross-origin keystrokes cannot bubble into this document. When
      // focus leaves the game at either edge, continue in that direction.
      // Never inspect the child document or accept messages from it.
      function boundary(action) {
        const edge = doc.createElement("button");
        edge.type = "button";
        edge.textContent = action === "next" ? "Next world" : "Previous world";
        edge.setAttribute("style", "position:fixed;left:-100px;top:0;width:1px;height:1px;overflow:hidden");
        edge.addEventListener("focus", () => {
          if (wrapper !== box || !modal.open || document.hidden) return;
          hooks.step?.(action);
          // At the first stop, Back leaves this frame in place. Don't strand
          // focus on the offscreen boundary and swallow the following Tab.
          if (wrapper === box && doc.activeElement === edge) $("liveNext").focus({preventScroll:true});
        });
        return edge;
      }
      child.src = game.hostedUrl;
      doc.body.append(boundary("previous"), child, boundary("next"));
    }
    // Keep one reservation in its final slot. Moving a connected iframe,
    // even within the same parent, would navigate it a second time.
    const stageDevice=window.matchMedia?.("(pointer: fine) and (min-width: 960px), (pointer: coarse)");
    let reservedId, standby, coolUntil=0;
    const option=$("preloadOption"), preference=$("preloadNext");
    const supportsPreload=!!(window.HTMLIFrameElement && "credentialless" in window.HTMLIFrameElement.prototype &&
      window.requestAnimationFrame && window.cancelAnimationFrame);
    function capable(){
      return allowHint() && stageDevice?.matches && window.navigator.deviceMemory>=8 &&
        window.navigator.hardwareConcurrency>=8 && window.requestIdleCallback && window.cancelIdleCallback;
    }
    function canStage(id){
      return id===reservedId && has(id) && !mirrored(id) && capable() &&
        $("directory").hidden && $("copy").hidden;
    }
    function backgroundAllowed(id){
      const w=worlds.get(id);
      return supportsPreload && preference?.checked && w && !w.multi && !w.interstitial && !w.contentAdvisory;
    }
    function mayRun(id){
      return backgroundAllowed(id) && hooks.preloadEligible?.(id);
    }
    function intact(job){
      const {box,doc}=job;
      return box?.isConnected && box.parentNode===screen && doc && doc===box.contentDocument &&
        doc.URL==="about:srcdoc" && doc.body && (job.child ?
          doc.body.childNodes.length===3 && doc.body.childNodes[1]===job.child &&
          job.child.src===new URL(games.get(job.id).hostedUrl).href : !doc.body.childNodes.length);
    }
    // A single, short-lived return to the immediately preceding creator.
    // Leave the original browsing context in place. Reparenting reloads it.
    let foreground, previous, launchTimer, lastMove=-Infinity, coldUntil=0;
    function canReturn(job){
      return job.complete && !job.navigated && has(job.id) && !mirrored(job.id) && capable() &&
        backgroundAllowed(job.id) && hooks.returnEligible?.(job.id) && intact(job) &&
        modal.open && $("directory").hidden && $("copy").hidden && performance.now()>=coolUntil;
    }
    function releasePrevious(id){
      const job=previous;
      if(!job)return;
      previous=null;
      clearTimeout(job.retire);
      window.cancelAnimationFrame(job.monitor);
      job.browsing?.disconnect();
      if(job.id===id && performance.now()<job.until && canReturn(job)){
        job.box.removeAttribute("data-previous");
        return job;
      }
      job.box.remove();
    }
    function remember(job){
      if(!job || !frameLoaded || !canReturn(job))return;
      previous=job;
      const saved=()=>previous===job && job.failed===discard;
      const discard=()=>{if(saved())releasePrevious();};
      job.failed=discard;
      job.box.hidden=job.box.inert=job.child.inert=true;
      job.box.tabIndex=-1;
      job.box.setAttribute("data-previous","");
      const ttl=Math.min(12000,expiresAt(games.get(job.id))-Date.now());
      job.until=performance.now()+ttl;
      job.retire=setTimeout(discard,ttl);
      if(typeof MutationObserver!=="undefined"){
        job.browsing=new MutationObserver(()=>{
          // A toolbar tap also writes hidden=true to the closed share sheet.
          if(!$("directory").hidden || !$("copy").hidden)discard();
        });
        for(const node of [$("directory"),$("copy")])job.browsing.observe(node,{attributeFilter:["hidden"]});
      }
      // Drop the hidden game first if frame pacing suffers during the handoff.
      let start,count=0;
      function monitor(time){
        if(!saved())return;
        if(start==null)start=time;
        else if(time-start>=450){
          if((time-start)/(count+1)>40)return discard();
          start=time;
          count=0;
        }else count++;
        job.monitor=window.requestAnimationFrame(monitor);
      }
      job.monitor=window.requestAnimationFrame(monitor);
    }
    function releaseStage(claim){
      const job=standby;
      if(!job)return;
      standby=null;
      if(job.idle!=null)window.cancelIdleCallback(job.idle);
      if(job.raf!=null)window.cancelAnimationFrame(job.raf);
      clearTimeout(job.timer);
      clearTimeout(job.delay);
      job.observer?.disconnect();
      if(claim===job.id && canStage(claim) && intact(job) && (!job.child || mayRun(claim)))return job;
      job.box?.remove();
    }
    // Only a real tour arrival can request an early start. A pointer hint
    // by itself never navigates a child. The foreground request goes first.
    function anticipate(id){
      if(!foreground || !capable() || !has(id) || mirrored(id) || !mayRun(id))return;
      if(!foreground.child){
        foreground.next=id;
        return;
      }
      prepare(id);
      warmStage(id,true);
    }
    function warmStage(id,early=false){
      const ready=()=>canStage(id) && (modal.open ? frameLoaded || (early && !!foreground?.child) : $("loading").hidden);
      if(!ready() || previous?.id===id)return releaseStage();
      if(standby?.id===id)return;
      releaseStage();
      const job=standby={id};
      const discard=()=>{if(standby===job)releaseStage();};
      job.timer=setTimeout(discard,Math.min(mayRun(id)?120000:30000,expiresAt(games.get(id))-Date.now()));
      if(typeof MutationObserver!=="undefined"){
        job.observer=new MutationObserver(()=>{if(!ready())discard();});
        for(const node of [$("directory"),$("copy")])job.observer.observe(node,{attributeFilter:["hidden"]});
      }
      // The first idle callback often arrives with no budget left.
      // Retry briefly without forcing work onto a busy foreground game.
      function whenIdle(work,retries=8){
        if(standby!==job)return;
        job.idle=window.requestIdleCallback(deadline=>{
          if(standby!==job)return;
          job.idle=null;
          if(!ready())return discard();
          if(deadline.timeRemaining()>=6)return work();
          if(!retries)return discard();
          job.delay=setTimeout(()=>whenIdle(work,retries-1),150);
        });
      }
      // The parent can observe its own animation cadence, even when the
      // game is cross-origin. Keep one local diagnostic for the next switch.
      function decision(action,mean=0,worst=0){
        try {
          performance.clearMarks("creator-preload");
          performance.mark("creator-preload",{detail:{id,action,mean:Math.round(mean),worst:Math.round(worst)}});
        } catch {}
      }
      function sample(first){
        // Try the short window once. A stutter, a delayed idle callback or
        // a slow display falls back to the longer observation period.
        let quick=!job.child && first==null;
        let previous,windowStart,count=0,worst=0,smooth=0,slow=0;
        function frame(time){
          if(standby!==job)return;
          job.raf=null;
          first??=time;
          windowStart??=time;
          if(previous!=null){
            worst=Math.max(worst,time-previous);
            count++;
          }
          previous=time;
          const span=time-windowStart;
          if(quick && span>=120 && (span/count>22 || worst>50)){
            quick=false;
            smooth=0;
          }
          if(span>=(quick?120:450)){
            if(!ready())return discard();
            const mean=span/count;
            if(!job.child){
              smooth=mean<=28 && worst<=100 ? smooth+1 : 0;
              if(time-first>=4500)return decision("busy",mean,worst);
              if(smooth>=2){
                return whenIdle(()=>{
                  // Retrying an idle callback can outlive a good sample.
                  // Require fresh evidence within the original 4.5 s budget.
                  const now=performance.now();
                  if(now-time>150){
                    decision("stale",mean,worst);
                    if(now-first<3600 && mayRun(id))sample(first);
                    return;
                  }
                  decision("start",mean,worst);
                  preload();
                });
              }
            }else{
              // Ignore a brief compilation spike. If animation stays slow,
              // release the speculative game and let the current one recover.
              slow=mean>40 || worst>200 ? slow+1 : 0;
              if(slow>=2){
                coolUntil=performance.now()+15000;
                decision("released",mean,worst);
                return discard();
              }
            }
            windowStart=time;
            worst=count=0;
          }
          job.raf=window.requestAnimationFrame(frame);
        }
        job.raf=window.requestAnimationFrame(frame);
      }
      function preload(){
        if(!mayRun(id) || !intact(job))return discard();
        // A closed dialog has layout during a local game. Keep the whole
        // dialog out of keyboard navigation until it actually opens.
        if(!modal.open)modal.inert=true;
        job.box.setAttribute("data-standby","");
        job.box.hidden=false;
        job.failed=discard;
        job.loaded=()=>{job.complete=true;};
        mountExternal(job,true);
        if(standby===job)sample();
      }
      whenIdle(()=>{
        const box=job.box=externalBox(games.get(id));
        box.hidden=box.inert=true;
        box.tabIndex=-1;
        box.addEventListener("error",()=>job.failed?job.failed():discard(),{once:true});
        box.addEventListener("load",()=>{
          if(standby!==job)return;
          if(!ready())return discard();
          job.doc=box.contentDocument;
          if(!mayRun(id))return;
          if(performance.now()<coolUntil)return decision("cooldown");
          sample();
        },{once:true});
        screen.append(box);
      });
    }
    function recheck(){
      if(option)option.hidden=!supportsPreload || !capable();
      if(previous && !canReturn(previous))releasePrevious();
      if(standby && (!canStage(standby.id) || (standby.child && !mayRun(standby.id))))releaseStage();
    }
    if(preference && supportsPreload){
      const key="tab-tourist.preload-next";
      // Only store the opt-out. Eligibility is evaluated afresh for each
      // reservation, including after a network or device change.
      preference.checked=true;
      try {preference.checked=window.localStorage.getItem(key)!=="off";} catch {}
      preference.addEventListener("change",()=>{
        recheck();
        try {
          if(preference.checked)window.localStorage.removeItem(key);
          else window.localStorage.setItem(key,"off");
        } catch {} // The checkbox still works for this page.
      });
      window.addEventListener("storage",event=>{
        if(event.key!==key && event.key!==null)return;
        if(event.storageArea!==window.localStorage)return;
        preference.checked=event.newValue!=="off";
        recheck();
      });
    }
    recheck();
    window.addEventListener("online",recheck);
    stageDevice?.addEventListener?.("change",recheck);
    window.navigator?.connection?.addEventListener?.("change",recheck);
    window.addEventListener("offline",()=>prepare(null));
    function warm(id){
      if(!mirrored(id)){
        cancelWarm();
        return warmStage(id);
      }
      releaseStage();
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
    // Reserving a connection alone never loads a game. Only warmStage
    // can start the background request after foreground navigation begins.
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

    const loader=$("hostedLoader");
    let revealTimer;
    loader.onclick=()=>{
      loader.hidden=true;
      wrapper?.focus({preventScroll:true});
    };
    function loading(busy,coverMs) {
      clearTimeout(revealTimer);
      // Cross-origin load waits for unrelated assets long after some
      // games begin taking input. Cover only the initial blank flash.
      // Keep the progress strip, aria-busy and timeout tracking live.
      loader.hidden=!busy;
      if(busy)revealTimer=setTimeout(()=>{
        loader.hidden=true;
        if(frameLoaded)loading(false);
      },coverMs);
      loader.setAttribute("data-slow","false");
      screen.setAttribute("aria-busy", String(busy));
      recovery.hidden=true;
      status.textContent="";
    }
    function showFailure(message,retry=true) {
      loader.hidden=true;
      $("hostedRetry").disabled=!retry;
      status.textContent=message;
      recovery.hidden=false;
    }
    function clear(keep) {
      releaseStage();
      if(!keep)releasePrevious();
      clearTimeout(launchTimer);
      foreground=null;
      fetching?.abort();
      fetching=mirrorKey=null;
      frameLoaded=false;
      clearTimeout(timer);
      clearTimeout(expiry);
      loading(false);
      const outgoing=wrapper;
      wrapper = null;
      if(!keep)screen.replaceChildren();
      else if(outgoing!==previous?.box)outgoing?.remove();
    }
    function leave() {
      if (!active) return;
      active = null;
      lastMove=-Infinity;
      coldUntil=0;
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
        showFailure(unavailable(active.hostedUrl) ? "Creator site temporarily unavailable." : "Review expired.",false);
        return;
      }
      expiry = setTimeout(guard, Math.min(day, expiresAt(active) - Date.now()));
    }
    function load(original=false,action) {
      if (!active || !modal.open) return;
      const back=releasePrevious(action==="previous" ? active.id : undefined);
      const primed=back || releaseStage(active.id);
      if(reservedId && reservedId!==active.id)prepare(null);
      if(action==="next" && !mirrored(active.id))remember(foreground);
      clear(primed?.box || previous?.box);
      guard();
      if (!has(active.id)) return;
      $("liveNext").focus({preventScroll:true});
      const moving=action==="next" || action==="previous";
      const at=performance.now();
      // A live frame always wins. Coalesce very fast taps, then bound
      // retries against a pending request. This deadline belongs to the
      // last actual launch, so another selection cannot push it back.
      const gap=at-lastMove;
      if(primed?.child)coldUntil=0;
      let defer=0;
      if(moving && !primed?.child && window.requestAnimationFrame){
        if(gap<80)defer=80;
        else if(gap<240)defer=Math.max(0,coldUntil-at);
      }
      lastMove=moving ? at : -Infinity;
      const local=!original && mirrored(active.id);
      // External games paint over the journey. Bound the input-blocking
      // cover even when an unrelated resource delays the load event.
      loading(true,local ? 250 : defer+80);
      const started = performance.now();
      if(local){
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
            return load(true);
          }
          clear();
          guard();
          hooks.status?.(id,"error");
          showFailure("Local copy unavailable.");
        };
        timer=setTimeout(failed,CreatorMirror.alternate?.(id)?45000:12000);
        const content=reserved ? reserved.promise.then(html=>html ?? (current()?CreatorMirror.document(id,controller.signal):null))
          : CreatorMirror.document(id,controller.signal);
        content.then(html=>{
          if(!current())return;
          const marker='<meta name="tt-mirror">';
          if(!html.includes(marker))throw Error("No local frame policy");
          const box=wrapper=document.createElement("iframe");
          box.setAttribute("aria-label",active.name+" by "+active.maker);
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
            if(document.activeElement===$("liveNext") && !document.hidden)box.focus({preventScroll:true});
            hooks.frame?.(id,performance.now()-started,reserved?"cached":"mirror");
          },{once:true});
          screen.replaceChildren(box);
        }).catch(failed);
        return;
      }
      const box=wrapper=primed?.box || externalBox(active);
      const path=back ? "back" : primed?.child ? (primed.complete?"preloaded":"preloading") : primed?"shell":"external";
      const failed = () => {
        if (wrapper !== box) return;
        clear();
        guard();
        if (!has(active.id)) return;
        hooks.status?.(active.id,"error");
        showFailure("Couldn’t load this world.");
      };
      function loaded(){
        if (wrapper !== box) return;
        if (!has(active.id)) return guard();
        // Cross-origin load events also fire for blocked content.
        // This only releases speculative work waiting on the foreground request.
        coldUntil=0;
        frameLoaded=job.complete=true;
        clearTimeout(timer);
        // A fast cross-origin navigation can report load before the
        // browser routes pointer input into the new frame. Allow a paint
        // before uncovering it, without extending the 80 ms cover or
        // covering a world that was already revealed.
        if(loader.hidden || document.hidden || !window.requestAnimationFrame)loading(false);
        else window.requestAnimationFrame(()=>window.requestAnimationFrame(()=>{
          if(wrapper===box && frameLoaded)loading(false);
        }));
        const elapsed = performance.now() - started;
        try {
          performance.clearMeasures("creator-frame-load");
          performance.measure("creator-frame-load", {start:started, detail:{
            id:active.id, elapsed, underBudget:elapsed < 2000, primed:!!primed, path
          }});
        } catch {}
        hooks.frame?.(active.id,elapsed,path);
      }
      const job=foreground=primed || {id:active.id,box};
      job.loaded=loaded;
      job.failed=failed;
      if(!primed)box.addEventListener("error",()=>job.failed());
      function attach(){
        if(foreground!==job || !has(job.id))return;
        coldUntil=performance.now()+320;
        mountExternal(job);
        if(job.next)anticipate(job.next);
      }
      function mount(){
        if(foreground!==job)return;
        if(defer)launchTimer=setTimeout(attach,Math.max(0,started+defer-performance.now()));
        else attach();
      }
      timer = setTimeout(() => {
        if (wrapper !== box || frameLoaded) return;
        hooks.status?.(active.id,"slow");
        timer=setTimeout(()=>{
          if(wrapper!==box || frameLoaded || !active)return;
          hooks.status?.(active.id,"error");
          // Leave a late frame mounted so it can still finish and dismiss recovery.
          showFailure("This world is taking a while.");
        },10100);
        loader.setAttribute("data-slow","true");
      }, 1900);
      if(primed){
        box.hidden=box.inert=false;
        box.removeAttribute("tabindex");
        if(!job.child)return mount();
        box.removeAttribute("data-standby");
        job.child.inert=false;
        if(!job.complete)return; // Existing listeners now belong to this launch.
        // Do not cover or navigate a loaded child. Report only after the
        // shell has recorded this selection, and never infer gameplay.
        loading(false);
        Promise.resolve().then(loaded);
      }else{
        box.addEventListener("load",mount,{once:true});
        if(previous)screen.append(box);
        else screen.replaceChildren(box);
      }
    }
    function start(id,action) {
      // Replace the isolated frame in place. Closing and reopening the
      // dialog forces a second focus and layout pass on every creator jump.
      if (!has(id)) {
        if(standby?.id===id)releaseStage();
        return false;
      }
      if (modal.open && active?.id === id) return false;
      if(staged && staged.id!==id)cancelWarm();
      active = games.get(id);
      modal.setAttribute("aria-label",active.name);
      const touch=hooks.touchVerified?.(id) && window.matchMedia?.("(pointer: coarse)").matches;
      $("deviceHint").hidden = !touch || !active.landscape;
      $("touchGames").hidden = !active.desktop;
      $("hostedOriginal").href = active.url;
      $("hostedRetry").disabled = false;
      if (!modal.open) {
        modal.inert=false;
        modal.show();
      }
      load(false,action);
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
      else recheck();
      guard();
    });
    return {start, renew, close:leave, prepare, warm, anticipate, has, ids:()=>[...games.keys()].filter(has), get count(){return [...games.keys()].filter(has).length;},
      get frameLoaded(){return frameLoaded && modal.open && has(active?.id);},
      get framePending(){return !!wrapper && !frameLoaded && modal.open && has(active?.id);},
      get open(){return modal.open;}};
  }

  return {create, extend, validate, validity, unavailable, allowHint, approvals:approvals.map(a=>({...a}))};
})();
if (typeof module !== "undefined" && module.exports) module.exports = HostedPlayer;
