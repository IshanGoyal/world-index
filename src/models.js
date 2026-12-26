"use strict";

// Catalog build credits only. A coding tool, publisher, showcase host or AI
// feature in the game cannot tell us which model its creator used.
const WorldModels = (() => {
  const filters = [
    { key: "known", label: "Model listed" },
    { key: "claude", label: "Claude" },
    { key: "gpt", label: "GPT" },
    { key: "gemini", label: "Gemini" },
    { key: "unknown", label: "Not listed" },
  ];
  const credits = new Map();
  function parse(w) {
    const raw = typeof w?.model === "string" ? w.model.trim() : "";
    if (credits.has(raw)) return credits.get(raw);
    const labels = new Set(), groups = new Set();
    for (const part of raw.split(/\s*(?:[+,;/]|\band\b)\s*/i)) {
      const name = part.replace(/^Codex\s*\((GPT-[^)]+)\)$/, "$1").trim();
      const claude = name.match(/^(?:Claude )?((?:Opus|Sonnet|Fable) \d+(?:\.\d+)?)$/);
      const astra = name.match(/^Astra (\d+(?:\.\d+)?)$/);
      if (claude || name === "Claude") {
        labels.add(claude ? "Claude " + claude[1] : "Claude");
        groups.add("claude");
      } else if (astra || /^GPT-\d+(?:\.\d+)?(?: Astra| Sol)?$/.test(name)) {
        labels.add(astra ? "GPT-" + astra[1] + " Astra" : name);
        groups.add("gpt");
      } else if (name === "Gemini") {
        labels.add(name);
        groups.add("gemini");
      }
    }
    const display = [...labels].map((name, i, all) =>
      all[i-1]?.startsWith("Claude ") ? name.replace(/^Claude /, "") : name);
    const result = { label: display.join(" + "), keys: Object.freeze([...groups]) };
    credits.set(raw, result);
    return result;
  }
  const label = w => parse(w).label;
  const keys = w => parse(w).keys;
  function matches(w, key) {
    if (!key) return true;
    if (key === "known") return !!label(w);
    if (key === "unknown") return !label(w);
    return keys(w).includes(key);
  }
  // The catalog's primary project credit, checked by scripts/credits.cjs.
  function source(w) {
    const url = w?.evidence?.url;
    return label(w) && typeof url === "string" && url.startsWith("https://") &&
      Array.isArray(w.sources) && w.sources.includes(url) ? url : "";
  }
  return { filters, label, keys, matches, source };
})();
if (typeof module !== "undefined" && module.exports) module.exports = WorldModels;
