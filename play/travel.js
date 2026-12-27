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

  // Draw lazily from the remaining stops. Peeking for preparation reserves
  // exactly the next jump, without advancing the trip or stamping a visit.
  function deck(eligible, random = Math.random, historyRoster = eligible) {
    const seen = new Set(), past = [];
    let current, planned;
    function peek() {
      const choices = [...new Set(eligible())].filter(id => id !== current);
      if (!choices.length) return undefined;
      const fresh = choices.filter(id => !seen.has(id));
      const pool = fresh.length ? fresh : choices;
      if (!pool.includes(planned)) planned = pool[Math.floor(random() * pool.length)];
      return planned;
    }
    function arrive(id, action) {
      if (current === id) return;
      if (current && action !== "previous") {
        if (past.length === 100) past.shift();
        past.push(current);
      }
      if (action !== "previous" && seen.has(id) && !eligible().some(v => !seen.has(v)))
        seen.clear();
      seen.add(id);
      current = id;
      planned = undefined;
    }
    function back() {
      // An explicit selection may be outside the random pool. Back still retraces it.
      const valid = new Set(historyRoster());
      while (past.length) {
        const id = past.pop();
        if (id !== current && valid.has(id)) return id;
      }
      return undefined;
    }
    return { peek, arrive, back };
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

  return { deck, slugs, tabTitle, catalogRoute, sharedId, startId, link, address, passport, search };
})();
if (typeof module !== "undefined" && module.exports) module.exports = Travel;
