"use strict";
// Search and rank a catalog without a browser or network connection.
const IndexEngine = (() => {
  // Each sort has one unit. A repeat click and a play can come from the same
  // person, so combining those numbers would count activity twice.
  const sortTypes = {
    visits: ["Most visited", "Visits", -1],
    daily: ["Daily visits", "Dec 25", -1],
    load: ["Fastest load", "Load time", 1],
    phone: ["Touch first", "Device", -1],
    rating: ["Top rated", "Rating", -1],
    plays: ["Most plays", "Plays", -1],
    players: ["Most players", "Players", -1],
    weight: ["Lightest download", "Data size", 1],
    name: ["A to Z", "World", 1],
    place: ["By place", "Place", 1],
  };
  const labels = { touch: "Touch", limited: "Limited", desktop: "Desktop" };
  const norm = (v) =>
    String(v ?? "")
      .toLowerCase()
      .normalize("NFKD")
      .replace(/\p{M}/gu, "")
      .replace(/ß/g, "ss")
      .replace(/ø/g, "o")
      .replace(/ł/g, "l")
      .replace(/æ/g, "ae")
      .replace(/['’]/g, "")
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim();
  const neon = (w) => w.signals?.["Neon Gamewall"] || {};
  const vibe = (w) => w.signals?.VibeGameBox || {};
  const value = (w, k) => {
    const a = neon(w);
    switch (k) {
      case "name":
        return w.name;
      case "place":
        return w.place;
      case "visits":
        return a.visits;
      case "daily":
        return a.visitsToday;
      // Some pages report a range. Show both endpoints, sort by the slower one.
      case "load":
        return a.loadRange?.[1] ?? a.loadSeconds;
      case "phone":
        return { touch: 3, limited: 2, desktop: 1 }[w.phone];
      case "rating":
        return a.votes ? a.rating : undefined;
      case "plays":
        return vibe(w).plays;
      case "players":
        return vibe(w).players;
      case "weight":
        return a.loadMB;
    }
  };
  const collator = new Intl.Collator("en", { sensitivity: "base", numeric: true });
  // Build search keys once, keeping the original spelling for display.
  function prepare(worlds) {
    for (const w of worlds) {
      w.words = norm(
        [
          w.name,
          w.place,
          w.country,
          w.maker,
          w.model,
          ...w.modes,
          ...(w.terms || []),
          w.summary,
          w.multi ? "multiplayer" : "",
        ]
          .filter(Boolean)
          .join(" "),
      );
      w.anchors = norm(
        [
          w.place,
          w.country,
          w.name,
          w.maker,
          w.model,
          ...w.modes,
          ...(w.terms || []),
          w.multi ? "multiplayer" : "",
        ]
          .filter(Boolean)
          .join(" "),
      );
      w.tokens = new Set(w.anchors.split(" "));
      w.termsExact = new Set((w.terms || []).map(norm));
      w.titleKey = norm(w.name);
      w.placeKey = norm(w.place);
      w.makerKey = norm(w.maker);
    }
    return worlds;
  }
  function find(worlds, s, saved) {
    const q = norm(
        String(s.q || "").replace(/\b(?:[a-z]\.)+[a-z]\b\.?/gi, (v) => v.replaceAll(".", "")),
      ),
      parts = q.split(" ").filter(Boolean);
    const order = s.dir || sortTypes[s.sort][2];
    const n = (w) => value(w, s.sort);
    const rows = worlds.filter((w) => {
      if (s.saved && !saved.has(w.id)) return false;
      if (s.activity && !w.modes.includes(s.activity)) return false;
      if (s.device && (w.phone || "unknown") !== s.device) return false;
      if (s.country && !w.country?.split(" / ").includes(s.country)) return false;
      if (s.multiple && !w.multi) return false;
      if (s.measured && n(w) == null) return false;
      if (!parts.length) return true;
      if (q === w.titleKey || q === w.placeKey || q === w.makerKey || w.termsExact.has(q))
        return true;
      return parts.every((part) => {
        // Short names must stand alone. Otherwise "LA" matches every landmark.
        if (part === "la" && q === "la") return w.place === "Los Angeles" || w.termsExact.has("la");
        if (part === "sf" && q === "sf")
          return (
            w.place === "San Francisco" ||
            w.termsExact.has("sf") ||
            w.termsExact.has("san francisco")
          );
        if (parts.length > 1) {
          const expansions = {
            st: ["street", "saint"],
            ave: ["avenue"],
            rd: ["road"],
            blvd: ["boulevard"],
            sq: ["square"],
            mt: ["mount"],
            ft: ["fort"],
          };
          if (expansions[part]?.some?.((term) => w.tokens.has(term))) return true;
        }
        if (/^[a-z]{1,2}$/.test(part)) return w.tokens.has(part);
        if (/^[a-z]{3}$/.test(part))
          return w.words.startsWith(part) || w.words.includes(" " + part);
        return w.words.includes(part);
      });
    });
    rows.sort((a, b) => {
      const x = n(a),
        y = n(b);
      // Decide this before applying the direction. Unknown stays last either way.
      if ((x == null) !== (y == null)) return x == null ? 1 : -1;
      if (x != null && y != null) {
        const c = typeof x === "string" ? collator.compare(x, y) : x - y;
        if (c !== 0) return order * c;
        if (s.sort === "rating" && neon(a).votes !== neon(b).votes)
          return neon(b).votes - neon(a).votes;
      }
      // Use the same visit ordering within device groups with or without a query.
      if (s.sort === "phone" && x != null && (neon(a).visits ?? -1) !== (neon(b).visits ?? -1))
        return (neon(b).visits ?? -1) - (neon(a).visits ?? -1);
      if (q) {
        const exact = (w) =>
          w.titleKey === q ? 3 : w.placeKey === q ? 2 : w.anchors.includes(q) ? 1 : 0;
        const delta = exact(b) - exact(a);
        if (delta) return delta;
      }
      return (
        collator.compare(a.name, b.name) ||
        collator.compare(a.maker || "", b.maker || "") ||
        collator.compare(a.id, b.id)
      );
    });
    const ranked = rows.filter((w) => n(w) != null).length;
    // Rank within the filtered set, before pagination. Ties take the same
    // position even if vote count or title changes the order on screen.
    const ranks = [];
    let prev, rank;
    for (const [idx, w] of rows.entries()) {
      const score = n(w);
      if (score == null || ["name", "place", "phone"].includes(s.sort)) ranks.push(null);
      else {
        if (idx === 0 || score !== prev) rank = idx + 1;
        ranks.push(rank);
        prev = score;
      }
    }
    return { rows, ranked, ranks };
  }
  return { sortTypes, labels, norm, neon, vibe, value, prepare, find };
})();
if (typeof module !== "undefined" && module.exports) module.exports = IndexEngine;
