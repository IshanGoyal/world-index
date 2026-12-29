"use strict";

// The static exporter fills this map with verified build metadata only. No remote
// manifest or frame message can opt a game into local execution. The caller
// must still check its live status and mount it in an opaque sandbox.
const CreatorMirror = (() => {
  const builds = Object.freeze(/*verified-creator-builds*/{});
  const alternate = id => Object.hasOwn(builds,id) && Number.isSafeInteger(builds[id].alternateUntil);
  const has = id => typeof id === "string" && Object.hasOwn(builds,id) &&
    (!alternate(id) || Date.now()<builds[id].alternateUntil);

  // The deck has already applied the current device's saved history. Start
  // just its local download while the catalog loads. No execution or visit
  // is recorded here. HostedPlayer still authorizes the actual launch.
  let opening;
  function release() {
    const job=opening;
    if(job){
      opening=undefined;
      clearTimeout(job.timer);
      document.removeEventListener("visibilitychange",discard);
    }
    return job;
  }
  function discard(){ release()?.controller.abort(); }
  function prime(id) {
    if(!has(id) || typeof Travel==="undefined" || typeof window==="undefined")return;
    const {checked,expires}=builds[id], now=Date.now();
    const nav=window.navigator;
    if(!(checked<=now && now<expires) || !nav || document.hidden || nav.onLine===false ||
       nav.globalPrivacyControl || nav.doNotTrack==="1" || window.doNotTrack==="1" ||
       nav.connection?.saveData || /^(slow-2g|2g|3g)$/.test(nav.connection?.effectiveType) ||
       nav.deviceMemory<=2 || nav.hardwareConcurrency<=2 ||
       !Travel.isFeatured(id,window.matchMedia?.("(pointer: coarse)").matches===true))return;
    if(opening?.id===id)return;
    discard();
    const job=opening={id,controller:new AbortController()};
    job.timer=setTimeout(discard,10000);
    document.addEventListener("visibilitychange",discard);
    job.promise=download(builds[id],job.controller.signal,false);
    job.promise.catch(()=>{if(opening===job)discard();});
  }

  async function getDocument(id, signal, background=false) {
    if (!has(id)) throw Error("No verified local build");
    const job=release();
    if (!job) return download(builds[id],signal,background);
    if (job.id!==id || signal?.aborted) {
      job.controller.abort();
      return download(builds[id],signal,background);
    }
    const cancel=()=>job.controller.abort();
    signal?.addEventListener("abort",cancel,{once:true});
    try {
      const html=await job.promise;
      if(signal?.aborted || !has(id))throw Error("Travel canceled");
      return html;
    } finally { signal?.removeEventListener("abort",cancel); }
  }

  async function download(build, signal, background) {
    const priority=background?"low":"high";
    // The smaller file is only a transport hint. Both paths enforce the
    // same decoded size and SHA-256 of the approved standalone document.
    if(typeof DecompressionStream==="function" && /^[0-9a-f]{40}$/.test(build.packed)){
      try{return await read(build,signal,priority,true);}
      catch(error){if(signal?.aborted)throw error;}
    }
    return read(build,signal,priority,false);
  }

  async function read({hash,packed,bytes,sha256},signal,priority,compressed) {
    const controller = new AbortController();
    const abort = () => controller.abort();
    if (signal?.aborted) throw Error("Travel canceled");
    signal?.addEventListener("abort",abort,{once:true});
    // Give an active download time to finish on a slow link. The opening
    // reservation and hosted player still enforce their absolute limits.
    // Keep speculative requests on their original, fixed budget.
    let timer = setTimeout(abort,4500);
    try {
      const res = await fetch("/_worlds/" + (compressed?packed:hash) + ".bin",{priority,
        signal:controller.signal, credentials:"omit", cache:"force-cache",
        referrerPolicy:"no-referrer", redirect:"error", mode:"same-origin"
      });
      if (res.status !== 200 || !res.body) throw Error("Local build unavailable");
      const body=compressed ? res.body.pipeThrough(new DecompressionStream("gzip")) : res.body;
      const reader = body.getReader(), data = new Uint8Array(bytes);
      let size = 0;
      for (;;) {
        const {value,done} = await reader.read();
        if (done) break;
        if (size + value.length > bytes) throw Error("Oversized local build");
        data.set(value,size);
        size += value.length;
        if (priority === "high" && value.length && !controller.signal.aborted) {
          clearTimeout(timer);
          timer = setTimeout(abort,4500);
        }
      }
      if (size !== bytes) throw Error("Incomplete local build");
      clearTimeout(timer);
      const digest = new Uint8Array(await crypto.subtle.digest("SHA-256",data));
      const actual = Array.from(digest,n=>n.toString(16).padStart(2,"0")).join("");
      if (controller.signal.aborted || actual !== sha256) throw Error("Unverified local build");
      return new TextDecoder("utf-8",{fatal:true}).decode(data);
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort",abort);
      abort();
    }
  }
    function relay(key,origin) {
      window.addEventListener("keydown",e=>{
        if(!e.isTrusted || !document.hasFocus() || e.altKey || e.ctrlKey || e.metaKey ||
            e.isComposing || e.keyCode===229 || (e.key!=="Tab" && e.key!=="Escape") ||
            e.target?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName))return;
        e.preventDefault();
        e.stopImmediatePropagation();
        if(e.repeat && (e.shiftKey || e.key!=="Tab"))return;
        const action=e.repeat?"repeat-next":e.key==="Escape"?"exit":e.shiftKey?"previous":"next";
        parent.postMessage({key,action},origin);
      },true);
    }
  return Object.freeze({has, alternate, relay, prime, document:getDocument});
})();
if (typeof module !== "undefined" && module.exports) module.exports = CreatorMirror;
