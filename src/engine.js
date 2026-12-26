"use strict";
// Search and rank a catalog without a browser or network connection.
const IndexEngine = (() => {
  // Each sort has one unit. A repeat click and a play can come from the same
  // person, so combining those numbers would count activity twice.
  const sortTypes = {
    relevance: ["Best match", "Match", -1],
    visits: ["Most visited", "Visits", -1],
    daily: ["Trending", "Daily", -1],
    load: ["Fastest load", "Load time", 1],
    phone: ["Touch first", "Device", -1],
    rating: ["Top rated", "Rating", -1],
    plays: ["Most plays", "Plays", -1],
    players: ["Most players", "Players", -1],
    weight: ["Lightest download", "Data size", 1],
    name: ["A to Z", "World", 1],
    place: ["By place", "Place", 1],
    model: ["By model", "Model", 1],
  };
  const labels = { touch: "Touch", limited: "Limited", desktop: "Desktop" };
  const search =
    typeof module !== "undefined" && module.exports ? require("./search.js") : WorldSearch;
  const models = () =>
    typeof module !== "undefined" && module.exports ? require("./models.js") : WorldModels;
  const { norm } = search;
  const indexes = new WeakMap();
  const neon = (w) => w.signals?.["Neon Gamewall"] || {};
  const vibe = (w) => w.signals?.VibeGameBox || {};
  const value = (w, k) => {
    const a = neon(w);
    switch (k) {
      case "name":
        return w.name;
      case "place":
        return w.place;
      case "model":
        return models().label(w) || undefined;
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
  function prepare(worlds) {
    indexes.set(worlds, search.build(worlds));
    return worlds;
  }

  function find(worlds, s, saved = new Set()) {
    if (!indexes.has(worlds)) prepare(worlds);
    const eligible = worlds.filter((w) => {
      if (s.saved && !saved.has(w.id)) return false;
      if (s.model && !models().matches(w, s.model)) return false;
      if (s.openSource && !w.license) return false;
      if (s.activity && !w.modes.includes(s.activity)) return false;
      if (s.device && (w.phone || "unknown") !== s.device) return false;
      if (s.country && !w.country?.split(" / ").includes(s.country)) return false;
      if (s.multiple && !w.multi) return false;
      return !s.measured || s.sort === "relevance" || value(w, s.sort) != null;
    });
    const { scores, corrections } = indexes.get(worlds).query(s.q || "", new Set(eligible));
    const rows = scores ? eligible.filter((w) => scores.has(w)) : eligible;
    const sort = s.sort === "relevance" && !scores ? "visits" : s.sort;
    const order = s.dir || sortTypes[sort][2];
    const n = (w) => (sort === "relevance" ? scores.get(w) : value(w, sort));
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
      if (sort === "relevance" && (neon(a).visits ?? -1) !== (neon(b).visits ?? -1))
        return (neon(b).visits ?? -1) - (neon(a).visits ?? -1);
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
      if (score == null || ["name", "place", "model", "phone", "relevance"].includes(sort)) ranks.push(null);
      else {
        if (idx === 0 || score !== prev) rank = idx + 1;
        ranks.push(rank);
        prev = score;
      }
    }
    return { rows, ranked, ranks, correction: corrections?.get(rows[0]) };
  }
  return { sortTypes, labels, norm, neon, vibe, value, prepare, find };
})();
if (typeof module !== "undefined" && module.exports) module.exports = IndexEngine;
