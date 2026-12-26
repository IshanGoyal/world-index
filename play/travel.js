"use strict";

const Travel = (() => {
  function catalogRoute(hash) {
    return /^#(?:(?:q|rank|open)=|map(?:=|&|$)|index$)/.test(hash);
  }
  function sharedId(ids,hash) {
    if (/^#world=[^&]+$/.test(hash)) {
      const id = new URLSearchParams(hash.slice(1)).get("world");
      if (ids.includes(id)) return id;
    }
    return undefined;
  }
  function startId(ids, hash, random = Math.random) {
    if (!ids.length) return null;
    return sharedId(ids,hash) ?? ids[Math.floor(random() * ids.length)];
  }

  function link(href, id) {
    const url = new URL(href, globalThis.location?.href);
    url.username = url.password = url.search = "";
    url.hash = new URLSearchParams({ world: id }).toString();
    return url.href;
  }

  function passport(ids, storage) {
    const key = "tabtourist.passport.v1";
    const known = new Set(ids);
    let visits = [];
    try {
      const saved = JSON.parse(storage?.getItem(key) ?? "[]");
      if (Array.isArray(saved)) visits = [...new Set(saved.filter((id) => known.has(id)))];
    } catch {
      // Private browsing and damaged saved data should never block play.
    }
    function save() {
      try {
        if (visits.length) storage?.setItem(key, JSON.stringify(visits));
        else storage?.removeItem(key);
      } catch {
        // Keep using the in-memory passport when persistence is unavailable.
      }
    }
    return {
      // Call only after a successful visit, never on selection or prefetch.
      stamp(id) {
        if (!known.has(id) || visits[0] === id) return false;
        const previous = visits.indexOf(id);
        if (previous !== -1) visits.splice(previous, 1);
        visits.unshift(id);
        save();
        return previous === -1;
      },
      visited: () => visits.slice(),
      clear() {
        visits = [];
        save();
      },
    };
  }

  function search(worlds, WorldSearch, onCorrection = () => {}) {
    const index = WorldSearch.build(worlds);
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
      const { scores, corrections } = index.query(request.trim() || text, new Set(list));
      if (!scores) return list.slice();
      onCorrection(Boolean(corrections?.size));
      return list.filter((w) => scores.has(w)).sort((a, b) => scores.get(b) - scores.get(a));
    };
  }

  return { catalogRoute, sharedId, startId, link, passport, search };
})();
if (typeof module !== "undefined" && module.exports) module.exports = Travel;
