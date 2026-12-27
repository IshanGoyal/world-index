"use strict";

// The static exporter fills this map with hashes and sizes only. No remote
// manifest or frame message can opt a game into local execution. The caller
// must still check its live status and mount it in an opaque sandbox.
const CreatorMirror = (() => {
  const builds = Object.freeze(/*verified-creator-builds*/{});
  const has = id => typeof id === "string" && Object.hasOwn(builds,id);

  async function getDocument(id, signal) {
    if (!has(id)) throw Error("No verified local build");
    const {hash, bytes, sha256} = builds[id];
    const controller = new AbortController();
    const abort = () => controller.abort();
    if (signal?.aborted) throw Error("Travel canceled");
    signal?.addEventListener("abort",abort,{once:true});
    const timer = setTimeout(abort,4500);
    try {
      const res = await fetch("/_worlds/" + hash + ".bin",{
        signal:controller.signal, credentials:"omit", cache:"force-cache",
        referrerPolicy:"no-referrer", redirect:"error", mode:"same-origin"
      });
      if (res.status !== 200 || !res.body) throw Error("Local build unavailable");
      const reader = res.body.getReader(), data = new Uint8Array(bytes);
      let size = 0;
      for (;;) {
        const {value,done} = await reader.read();
        if (done) break;
        if (size + value.length > bytes) throw Error("Oversized local build");
        data.set(value,size);
        size += value.length;
      }
      if (size !== bytes) throw Error("Incomplete local build");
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
  return Object.freeze({has, relay, document:getDocument});
})();
if (typeof module !== "undefined" && module.exports) module.exports = CreatorMirror;
