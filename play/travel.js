"use strict";

const Travel = (() => {
  // All entry routes count, even a direct game or catalog link. Record arrival
  // before showing the tip so closing the tab or reloading counts as a visit.
  function firstVisit() {
    try {
      const store = window.localStorage;
      const key = "tab-tourist.visited";
      if (!store || store.getItem(key) != null) return false;
      store.setItem(key, "1");
      // Spare returning visitors from before the tip shipped.
      return [LiveTour.openerKey, "tab-tourist.shuffle.v1.desktop", "tab-tourist.shuffle.v1.touch",
        "tabtourist.passport.v1", "project-activity-v1"].every(k => store.getItem(k) == null);
    } catch { return false; } // No reliable way to remember a visit.
  }

  // Keep these public routes stable across title or creator changes. Only
  // IDs in the current player lineup may be used to start a world.
  // Deployed bundles include creator aliases. A listing outside the player
  // carries just its own route, without loading the full directory of slugs.
  const entry = globalThis.document?.documentElement?.dataset;
  const slugs = Object.freeze({
    ...(entry?.worldId && entry.worldSlug ? { [entry.worldId]: entry.worldSlug } : {}),
    ...(typeof TourPicks !== "undefined" ? TourPicks.links : {}),
    "578a079f09ec": "roadster-thrust",
    "5c0c18eb5431": "cargo-crane",
    "d732d04c8f02": "nefu-campus",
    "fadf3be5590b": "under-the-street",
    "573e980c10b0": "night-patrol",
  });
  // Only compact labels change. Keep the creator's full title in the UI.
  function tabTitle(world) {
    switch (world.id) {
      case "5c0c18eb5431": return "Cargo Crane";
      case "d732d04c8f02": return "NEFU Campus";
      default: return world.name;
    }
  }

  const destinations = new Map(Object.entries(slugs).map(([id, slug]) => [slug, id]));
  function catalogRoute(hash) {
    return /^#(?:(?:q|rank|open|model)=|map(?:=|&|$)|index$)/.test(hash);
  }
  function pathId(pathname) {
    const match = /^\/([a-z0-9-]+)(?:\/(?:index\.html)?)?$/.exec(pathname);
    return match ? destinations.get(match[1]) : undefined;
  }
  function sharedId(ids, hash, pathname = "") {
    if (/^#world=[^&]+$/.test(hash)) {
      const id = new URLSearchParams(hash.slice(1)).get("world");
      if (ids.includes(id)) return id;
    }
    const id = pathId(pathname);
    return id && ids.includes(id) ? id : undefined;
  }
  function startId(ids, hash, random = Math.random) {
    if (!ids.length) return null;
    return sharedId(ids,hash) ?? ids[Math.floor(random() * ids.length)];
  }

  // Gallery ordering is independent of the player shuffle.
  const campus = /\b(campus|college|university)\b/i;
  const campusId="d732d04c8f02";
  // Match only the reviewed device list. Route, expiry and session checks
  // can still remove destinations that become unavailable.
  const picks = typeof TourPicks !== "undefined" ? TourPicks :
    typeof module !== "undefined" && module.exports ? require("../src/tour-picks.js") : {};
  const featured = Object.freeze({
    desktop: Object.freeze(picks.desktop || []),
    touch: Object.freeze(picks.touch || []),
  });
  const desktopIds = new Set(featured.desktop), touchIds = new Set(featured.touch);
  const arcade = new Set(picks.arcade);
  const isArcade = id => arcade.has(id);
  function isFeatured(id,touch) {
    return (touch ? touchIds : desktopIds).has(id) &&
      !isArcade(id) && qualified(id,touch);
  }
  // The preconnect hint must consider the same full set as the player.
  const starters = featured;

  // A listing can match multiple activities. Count it once per group,
  // even when its tags include both Drive and Race.
  const activities = new Map([
    ["Driving", ["Drive","Race"]],
    ["Exploring", ["Walk","Explore","Map"]],
    ["Flying", ["Fly","Orbit"]],
    ["Transit", ["Transit","Train"]],
    ["Cycling & riding", ["Cycle","Ride","Skate"]],
    ["On the water", ["Sail","Swim","Dive","Surf","Fish"]],
    ["Sports", ["Snowboard","Ski","Sport","Sports","Run","Jump","Swing"]],
    ["Action", ["Survive","Combat","Shoot","Fight","Action","Defend","Arcade","Rhythm"]],
    ["Puzzles & strategy", ["Strategy","Solve","Puzzle"]],
    ["Simulation", ["Operate","Simulate","Simulation","Manage"]],
    ["Creating", ["Build","Draw"]],
  ]);
  const category = new Map([...activities].flatMap(([label,tags])=>tags.map(tag=>[tag,label])));
  function modeLabel(world,label) {
    const modes=world.modes || [];
    return label ? modes.find(mode=>category.get(mode)===label) : modes[0];
  }
  function byActivity(items) {
    const groups=new Map([["",items],...[...activities.keys()].map(label=>[label,[]])]);
    for(const item of items){
      for(const label of new Set((item.modes||[]).map(mode=>category.get(mode)))){
        if(label)groups.get(label).push(item);
      }
    }
    return groups;
  }

  // Twelve fills whole rows at all four column counts. Interleave compact
  // listings so worlds without a scene are also visible as people browse.
  function sections(pictures,links){
    const blocks=[];
    let cursor=0;
    const groups=Math.ceil(pictures.length/12);
    const step=groups?Math.min(12,2*Math.ceil(links.length/(2*groups))):0;
    for(let i=0;i<pictures.length;i+=12){
      blocks.push({kind:"gallery",items:pictures.slice(i,i+12)});
      if(cursor<links.length && i+12<pictures.length){
        blocks.push({kind:"links",items:links.slice(cursor,cursor+step)});
        cursor+=step;
      }
    }
    if(cursor<links.length)blocks.push({kind:"links",items:links.slice(cursor)});
    return blocks;
  }

  // Separate similar neighbors across the directory. Limit the lookahead
  // so that the original randomized order still matters.
  function spread(list,start){
    for(let i=start;i<list.length;i++){
      const prev=list[i-1];
      const mode=category.get(prev.modes?.[0]);
      for(let j=i;j<Math.min(i+10,list.length);j++){
        const w=list[j];
        if((w.place && w.place===prev.place) || (w.maker && w.maker===prev.maker) ||
            (mode && mode===category.get(w.modes?.[0])))continue;
        [list[i],list[j]]=[list[j],list[i]];
        break;
      }
    }
    return list;
  }

  // Every eligible stop gets the same chance, including the first one.
  // A prefetch reserves a draw, but only arriving consumes it. Reloads and
  // other tabs share the current lap. Back history belongs to this page.
  function deck(eligible, random = Math.random, backEligible = eligible,
                {storage, device = () => "desktop"} = {}) {
    const laps = new Map(), past = [];
    let current, planned, key;
    function lap() {
      const nextKey = "tab-tourist.shuffle.v1." + device();
      if (key !== nextKey) {
        key = nextKey;
        planned = undefined;
      }
      if (!laps.has(key)) laps.set(key, {seen:new Set()});
      const state = laps.get(key);
      if (!storage) return state;
      let raw;
      try { raw = storage.getItem(key); }
      catch { storage = undefined; return state; }
      if (raw === state.raw) return state;
      let saved;
      try { saved = JSON.parse(raw); } catch {}
      // Storage can only exclude a stop, never add one to the live roster.
      const valid = typeof saved?.last === "string" && Array.isArray(saved.seen) &&
        saved.seen.includes(saved.last) && saved.seen.every(id=>typeof id === "string");
      state.seen = new Set(valid ? saved.seen : []);
      state.last = valid ? saved.last : undefined;
      state.raw = raw;
      return state;
    }
    function peek(sample) {
      const {seen,last} = lap();
      const choices = [...new Set(eligible())].filter(id => id !== current);
      const fresh = choices.filter(id => !seen.has(id));
      // At a lap boundary the last visit may have been in a different
      // tab or before a reload. Avoid it whenever another choice exists.
      const pool = fresh.length ? fresh : choices.length > 1
        ? choices.filter(id => id !== last) : choices;
      if (!pool.length) {
        planned = undefined;
        return;
      }
      if (!pool.includes(planned)) planned = pool[Math.floor((sample ?? random()) * pool.length)];
      return planned;
    }
    function arrive(id, action) {
      if (current === id) return;
      if (current && action !== "previous") {
        // Keep enough history to retrace a full lap even as the tour grows.
        const depth = Math.max(100, backEligible().length);
        if (past.length >= depth) past.splice(0, past.length - depth + 1);
        past.push(current);
      }
      const state = lap();
      if (action !== "previous" && state.seen.has(id) &&
          !eligible().some(v => v !== current && !state.seen.has(v))) state.seen.clear();
      state.seen.add(id);
      state.last = current = id;
      planned = undefined;
      if (storage) {
        state.raw = JSON.stringify({seen:[...state.seen],last:id});
        try { storage.setItem(key,state.raw); }
        catch { storage = undefined; } // Keep the lap in memory if the write failed.
      }
    }
    function previous(consume) {
      // An explicit selection may be outside the random pool. Back still retraces it.
      const valid = new Set(backEligible());
      for (let i=past.length-1; i>=0; --i) {
        const id = past[i];
        if (id === current || !valid.has(id)) continue;
        if (consume) past.length = i;
        return id;
      }
      if (consume) past.length = 0;
    }
    // Read the state peek() already loaded, before the first arrive().
    // Never read storage again or expose IDs to the analytics collector.
    function history() {
      const state = laps.get(key);
      if (!storage || !state) return "unknown";
      if (state.raw === null) return "empty";
      return state.last == null ? "unknown" : "saved";
    }
    return { peek, arrive, history, peekBack:()=>previous(false), back:()=>previous(true) };
  }

  function link(href, id) {
    const url = new URL(href, globalThis.location?.href);
    url.username = url.password = url.search = "";
    if (Object.hasOwn(slugs, id)) {
      url.pathname = "/" + slugs[id];
      url.hash = "";
    } else {
      if (pathId(url.pathname)) url.pathname = "/";
      url.hash = new URLSearchParams({ world: id }).toString();
    }
    return url.href;
  }

  // Random tours stay at /. Shared tours follow the selected world without
  // adding a browser history entry for every Tab. An old fragment is valid
  // on first open and becomes a clean path as soon as the visitor travels.
  function address(href, id, opening, ids = Object.keys(slugs)) {
    const url = new URL(href);
    if (!/^https?:$/.test(url.protocol) || !ids.includes(id)) return;
    if (!pathId(url.pathname) && (opening || !sharedId(ids, url.hash))) return;
    const next = link(href, id);
    if (next !== url.href) return next;
  }

  function passport(ids, storage) {
    const key = "tabtourist.passport.v1";
    const known = new Set(ids);
    let visits = [];
    function refresh(changedKey) {
      if (!storage || (changedKey != null && changedKey !== key)) return false;
      let raw;
      try { raw = storage.getItem(key); }
      catch {
        // Keep the session copy if the browser stops allowing storage access.
        storage = undefined;
        return false;
      }
      let saved;
      try { saved = JSON.parse(raw ?? "[]"); } catch { return false; }
      if (!Array.isArray(saved)) return false;
      const next = [...new Set(saved.filter((id) => known.has(id)))];
      if (visits.length === next.length && next.every((id, i) => id === visits[i])) return false;
      visits = next;
      return true;
    }
    refresh();
    function save() {
      try {
        if (visits.length) storage?.setItem(key, JSON.stringify(visits));
        else storage?.removeItem(key);
      } catch {
        // Never read a stale disk copy over a stamp or clear that failed to save.
        storage = undefined;
      }
    }
    return {
      refresh,
      // Call only after a successful visit, never on selection or prefetch.
      stamp(id) {
        if (!known.has(id)) return false;
        // A different tab may have stamped or cleared the passport since this
        // page opened, even if its storage event has not arrived yet.
        refresh();
        if (visits[0] === id) return false;
        const previous = visits.indexOf(id);
        if (previous !== -1) visits.splice(previous, 1);
        visits.unshift(id);
        save();
        return previous === -1;
      },
      visited() {
        refresh();
        return visits.slice();
      },
      clear() {
        visits = [];
        save();
      },
    };
  }

  // One browse order per shelf per page. No draws, storage reads or
  // image requests on the game startup path. Search has its own ranking.
  function gallery(storage, latest, random=Math.random) {
    const orders=new Map();
    function shuffle(list) {
      for(let i=list.length-1;i>0;i--){
        const j=Math.floor(random()*(i+1));
        [list[i],list[j]]=[list[j],list[i]];
      }
      return list;
    }
    return function arrange(shelf,items,filtered=false) {
      if(!items.length)return [];
      let order=orders.get(shelf);
      if(!order && filtered)return items.slice();
      if(!order){
        const key="tabtourist.gallery.v1."+shelf;
        let last=[];
        try {
          const saved=JSON.parse(storage?.getItem(key) ?? "[]");
          if(Array.isArray(saved))last=saved.slice(0,5);
        } catch {} // Storage can be disabled or full.
        const pool=shuffle(items.slice());
        // Rest the former permanent campus pick below the first five.
        // A small shelf or explicit search can still show every world.
        const held=[];
        // Keep the same rule as the gallery grows new campus previews.
        const campusIndex=pool.findIndex(w=>w.id===campusId);
        if(campusIndex>=0 && pool.length>5)held.push(...pool.splice(campusIndex,1));
        for(let i=pool.length-1;i>=0 && pool.length>5;i--){
          const w=pool[i];
          if(campus.test([w.name,...(w.terms||[])].join(" ")))held.push(...pool.splice(i,1));
        }
        const fresh=pool.filter(w=>!last.includes(w.id));
        const repeat=pool.filter(w=>last.includes(w.id));
        const first=[];
        for(const batch of [fresh,repeat]){
          // Prefer two arrivals without repeating a previous pick when
          // five other previews are available.
          const isNew=w=>latest && w.added===latest;
          const arrivals=batch.filter(isNew).slice(0,Math.max(0,2-first.filter(isNew).length));
          for(const w of [...arrivals,...batch]){
            if(first.length===5)break;
            if(!first.includes(w))first.push(w);
          }
        }
        shuffle(first);
        if(first.length>1 && first[0].id===last[0])first.push(first.shift());
        const rest=shuffle([...pool.filter(w=>!first.includes(w)),...held]);
        order=new Map(spread([...first,...rest],first.length).map((w,i)=>[w.id,i]));
        orders.set(shelf,order);
        try { storage?.setItem(key,JSON.stringify(first.map(w=>w.id))); } catch {}
      }
      // Expired approvals move to the original-site shelf without ever
      // reviving a stale entry or changing the order of its neighbors.
      return items.slice().sort((a,b)=>(order.get(a.id)??Infinity)-(order.get(b.id)??Infinity));
    };
  }

  function search(worlds, WorldSearch, onCorrection = () => {}) {
    // A new visitor can play and browse without building the full search index.
    let index;
    return (query, list = worlds) => {
      onCorrection(false);
      const text = String(query ?? "").trim();
      if (!text || !list.length) return list.slice();
      // Scope before spelling recovery so an exact hit elsewhere can't hide a match.
      // Prevent incidental words such as "take" in a single summary from
      // excluding every other SF game for "take me to SF".
      const request = text
        .replace(/^please\s+/i, "")
        .replace(/^(?:take me to|i(?:['’]d like| want) to|show me|let me)\s+/i, "")
        .replace(/^(?:explore|visit|try|creator|maker)[:\s]+/i, "")
        .replace(/^ride (?:a |my )?(?=bike\b|bicycle\b)/i, "")
        .replace(/\b(?:made|created|built) by\s+/i, "")
        .replace(/\s+please[.!?]*$/i, "");
      index ??= WorldSearch.build(worlds);
      const { scores, corrections } = index.query(request.trim() || text, new Set(list));
      if (!scores) return list.slice();
      onCorrection(Boolean(corrections?.size));
      return list.filter((w) => scores.has(w)).sort((a, b) => scores.get(b) - scores.get(a));
    };
  }

  function qualified(id,touch) {
    if(typeof DevicePasses==="undefined")return false;
    const list=touch?DevicePasses.touch:DevicePasses.desktop;
    if(!Object.hasOwn(list,id))return false;
    const mirrored=typeof CreatorMirror!=="undefined" && CreatorMirror.has(id);
    if(mirrored && CreatorMirror.alternate?.(id))return list[id]==="creator";
    return mirrored?list[id]==="mirror":list[id]==="pin" || list[id]==="creator";
  }
  return { firstVisit, modeLabel, byActivity, sections, gallery, qualified, featured, isFeatured, isArcade, starters, deck, slugs, tabTitle, catalogRoute, sharedId, startId, link, address, passport, search };
})();
if (typeof module !== "undefined" && module.exports) module.exports = Travel;
