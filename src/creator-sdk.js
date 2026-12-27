"use strict";
// Optional creator-side API. No network, storage, parent access or analytics.
// The creator owns control binding, game state and the rendering loop.
(() => {
  if (window.TabTourist) return;
  const events=new Set();
  function mark(name) {
    if (events.has(name)) return false;
    document.documentElement.setAttribute("data-tab-tourist","1");
    performance.mark("tab-tourist:"+name);
    events.add(name);
    return true;
  }
  window.TabTourist=Object.freeze({
    version:1,
    controlsBound:()=>mark("controls"),
    scenePainted:()=>mark("scene"),
    interactive:()=>events.has("controls") && events.has("scene") && mark("interactive")
  });
})();
