"use strict";

const Travel = (() => {
  // Keep these public routes stable across title or creator changes. Only
  // IDs in the current player lineup may be used to start a world.
  const slugs = Object.freeze({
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

  // Use the catalog's own tags to separate similar settings, including
  // campuses in different countries and places without a country code.
  const settings = [
    /\b(campus|college|university)\b/i,
    /\b(moon|lunar|mars|planetary|solar system)\b/i,
    /\b(islands?|beach|coast|bay)\b/i,
    /\b(freeway|highway|circuit)\b/i,
    /\b(office|gallery|museum|department store)\b/i,
  ];
  const campusId="d732d04c8f02";
  // These are preferences, never approvals. The player supplies only the
  // still-unseen, active pool after screen, device and expiry checks.
  const starters = Object.freeze({
    desktop: Object.freeze(["4839bf7f1714","56f98d549a44","6ebae4e10e97","efd8d69221a1","35b3b6dcfb42"]),
    touch: Object.freeze(["4839bf7f1714","56f98d549a44","6ebae4e10e97","efd8d69221a1","35b3b6dcfb42"]),
  });
  // Short-lived preferences, never persisted or attached to analytics.
  // Keep only completed foreground visits. A remote frame load can include
  // startup time, so never infer a dislike from leaving that frame early.
  function preferences(byId,now=()=>performance.now(),enabled=true) {
    const visits=new Map();
    let current,paused=false;
    function pause(value) {
      const t=now();
      if(current?.ready){
        if(!paused)current.elapsed+=Math.max(0,t-current.since);
        current.since=t;
      }
      paused=value;
    }
    function start(id,source) {
      if(!enabled)return;
      pause(paused);
      if(current?.ready && current.id!==id && source!=="retry"){
        const {id:old,elapsed,frame,revisit}=current;
        let delta=elapsed>=25000?(frame?0.45:0.8):
          source==="shuffle" && !frame && elapsed<4000?-0.7:0;
        if(revisit && elapsed>=4000)delta+=0.8;
        for(const [key,value] of visits)visits.set(key,value*0.94);
        const score=Math.max(-1,Math.min(1,(visits.get(old)||0)+delta));
        visits.delete(old);
        visits.set(old,score);
        if(visits.size>32)visits.delete(visits.keys().next().value);
      }
      current={id,elapsed:0,revisit:(source==="back"||source==="directory")&&visits.has(id)};
    }
    function ready(id,frame=false){
      if(current?.id===id && !current.ready)Object.assign(current,{ready:true,since:now(),frame});
    }
    function failed(id){if(current?.id===id)current=null;}
    function affinity(id){
      if(!visits.size)return 1;
      const modes=byId.get(id)?.modes || [];
      let score=visits.get(id)||0;
      for(const [other,value] of visits){
        if(id!==other && modes.some(m=>byId.get(other)?.modes?.includes(m)))score+=value*0.32;
      }
      return 1+Math.max(-0.35,Math.min(0.5,score*0.5));
    }
    return {start,ready,pause,failed,affinity};
  }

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
    ["Action", ["Survive","Combat","Shoot","Fight","Action","Defend"]],
    ["Puzzles & strategy", ["Strategy","Solve","Puzzle"]],
    ["Simulation", ["Operate","Simulate","Simulation","Manage"]],
    ["Creating", ["Build","Draw"]],
    ["Arcade", ["Arcade","Rhythm"]],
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

  function mixer(byId, {pins=[], canPrime=()=>false, startersForDevice=()=>[], affinity=()=>1}={}) {
    const local = new Set(pins), profiles = new Map(), launches = new Map();
    function profile(id) {
      if (!profiles.has(id)) {
        const w = byId.get(id);
        if (!w) return;
        const text = [w.name, w.place, ...(w.terms || [])].join(" ");
        profiles.set(id, { ...w, modes:w.modes || [], setting:settings.find(re=>re.test(text)) });
      }
      return profiles.get(id);
    }
    // A single shared feature is enough. Don't count the same similarity
    // several times just because two campus walks also share a country.
    function overlap(a, b) {
      if (a.place && a.place === b.place) return 0.96;
      if (a.modes.length && a.modes[0] === b.modes[0]) return 0.92;
      if ((a.setting && a.setting === b.setting) || (a.maker && a.maker === b.maker)) return 0.85;
      if ((a.country && a.country === b.country) || a.modes.some(m=>b.modes.includes(m))) return 0.70;
      return 0;
    }
    function draw(pool, sample, trail, position, opening) {
      const recent = trail.slice(0,3).map(profile).filter(Boolean);
      const prepare = !opening && canPrime(), early = position < 5;
      // Defer NEFU during the first five draws of each cycle. Never skip
      // the last eligible world, including when the device changes.
      if(early && position+pool.length>5 && pool.length>1 && pool.includes(campusId))pool=pool.filter(id=>id!==campusId);
      if (opening) {
        const preferred = new Set(startersForDevice());
        const fast = pool.filter(id => preferred.has(id));
        // Rotate through quick starters first, then continue the same
        // no-repeat cycle. Tab, Back and shared links never use this list.
        if (fast.length) return fast[Math.floor(sample * fast.length)] ?? fast.at(-1);
      }
      // Suppress a third similar activity anywhere in the lap. Keep
      // intervals positive so a specialized pool still draws fairly.
      const family=category.get(recent[0]?.modes[0]);
      const repeated=family && family===category.get(recent[1]?.modes[0]);
      const decay = [1, 0.6, 0.3];
      // Otherwise the rare activities disappear first, leaving a long run
      // of similar stops. Boost a group once there are fewer than two
      // alternatives per member. Blanks are not a shared location.
      const threshold = Math.max(1,pool.length/3);
      const activities = new Map(), countries = new Map();
      for (const id of pool) {
        const w = profile(id);
        const mode = w?.modes[0], country = w?.country;
        if (mode) activities.set(mode, (activities.get(mode) || 0) + 1);
        if (country) countries.set(country, (countries.get(country) || 0) + 1);
      }
      let total = 0;
      const ends = pool.map(id=>{
        const w = profile(id);
        let weight = affinity(id);
        if (w) {
          if (activities.get(w.modes[0]) > threshold || countries.get(w.country) > threshold)
            weight *= 4;
          // A frame load is never a readiness signal. Only the pinned
          // player reports ready, and only eligible devices can prime it.
          weight *= launches.get(id) ?? (prepare && local.has(id) ? (early ? 4 : 1.5) : 1);
          if(repeated && category.get(w.modes[0])===family)weight*=0.08;
          if(recent[0] && ((w.place && w.place===recent[0].place) || (w.maker && w.maker===recent[0].maker)))weight*=0.1;
          for (let i=0; i<recent.length; i++) weight *= 1 - decay[i]*overlap(w,recent[i]);
        }
        return total += weight;
      });
      // Keep every interval positive and preserve the original pool order.
      const target = sample * total;
      return pool[ends.findIndex(end=>target<end)] ?? pool.at(-1);
    }
    return {
      opener: (pool,sample,last,position=0) => draw(pool,sample,[last],position,true),
      next: (pool,sample,recent,position) => draw(pool,sample,recent,position,false),
      ready(id, ms) {
        if (local.has(id) && Number.isFinite(ms) && ms >= 0) launches.set(id,ms < 2000 ? 2 : 0.5);
      },
      failed(id) {
        if (byId.has(id)) launches.set(id,0.15);
      },
    };
  }

  // Draw lazily from the remaining stops. Peeking for preparation reserves
  // exactly the next jump, without advancing the trip or stamping a visit.
  function deck(eligible, random = Math.random, backEligible = eligible, choose) {
    const seen = new Set(), past = [];
    let current, planned;
    function peek() {
      const choices = [...new Set(eligible())].filter(id => id !== current);
      if (!choices.length) return undefined;
      const fresh = choices.filter(id => !seen.has(id));
      const pool = fresh.length ? fresh : choices;
      if (!pool.includes(planned)) {
        const sample = random();
        const pick = choose?.(pool,sample,[current,past.at(-1),past.at(-2)],fresh.length ? seen.size : 0);
        planned = pool.includes(pick) ? pick : pool[Math.floor(sample * pool.length)];
      }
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
      if (action !== "previous" && seen.has(id) && !eligible().some(v => !seen.has(v)))
        seen.clear();
      seen.add(id);
      current = id;
      planned = undefined;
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
    return { peek, arrive, peekBack:()=>previous(false), back:()=>previous(true) };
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
  function gallery(storage, latest, random=Math.random, affinity=()=>1) {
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
        // One weighted draw per slot, only on the first unfiltered render.
        if(items.some(w=>affinity(w.id)!==1)){
          const rank=new Map(pool.map(w=>[w,Math.pow(random(),1/affinity(w.id))]));
          pool.sort((a,b)=>rank.get(b)-rank.get(a));
        }
        // Rest the former permanent campus pick below the first five.
        // A small shelf or explicit search can still show every world.
        const held=[];
        // Keep the same rule as the gallery grows new campus previews.
        const campus=pool.findIndex(w=>w.id===campusId);
        if(campus>=0 && pool.length>5)held.push(...pool.splice(campus,1));
        for(let i=pool.length-1;i>=0 && pool.length>5;i--){
          const w=pool[i];
          if(settings[0].test([w.name,...(w.terms||[])].join(" ")))held.push(...pool.splice(i,1));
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
    return mirrored?list[id]==="mirror":list[id]==="pin" || list[id]==="creator";
  }
  return { modeLabel, byActivity, sections, preferences, gallery, qualified, mixer, starters, deck, slugs, tabTitle, catalogRoute, sharedId, startId, link, address, passport, search };
})();
if (typeof module !== "undefined" && module.exports) module.exports = Travel;
