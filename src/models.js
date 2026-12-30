"use strict";

// Catalog build credits only. A coding tool, publisher, showcase host or AI
// feature in the game cannot tell us which model its creator used.
const WorldModels = (() => {
  const filters = [
    { key: "known", label: "Model listed" },
    { key: "claude", label: "Claude" },
    { key: "gpt", label: "GPT" },
    { key: "gemini", label: "Gemini" },
    { key: "qwen", label: "Qwen" },
    { key: "unknown", label: "Not listed" },
  ];
  const credits = new Map();
  function parse(w) {
    const raw = typeof w?.model === "string" ? w.model.trim() : "";
    if (credits.has(raw)) return credits.get(raw);
    const labels = new Set(), groups = new Set();
    for (const part of raw.split(/\s*(?:[+,;/]|\band\b)\s*/i)) {
      const name = part.replace(/^Codex\s*\((GPT-[^)]+)\)$/, "$1").trim();
      const claude = name.match(/^(?:Claude )?((?:Opus|Sonnet|Fable|Haiku) \d+(?:\.\d+)?)$/);
      const astra = name.match(/^Astra (\d+(?:\.\d+)?)$/);
      if (claude || name === "Claude" || name === "Claude Opus") {
        labels.add(claude ? "Claude " + claude[1] : name);
        groups.add("claude");
      } else if (astra || name === "GPT Astra" || name === "GPT Sol" || /^GPT-\d+(?:\.\d+)?(?: Astra| Sol)?$/.test(name)) {
        labels.add(astra ? "GPT-" + astra[1] + " Astra" : name);
        groups.add("gpt");
      } else if (name === "Gemini" || name === "Gemini Neon" || name === "Gemini 4 Neon") {
        labels.add(name);
        groups.add("gemini");
      } else if (name === "Qwen-Image 2.1") {
        labels.add(name);
        groups.add("qwen");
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
  // Prefer the creator's explicit build credit when the launch source differs.
  function source(w) {
    const url = w?.modelSource ?? w?.evidence?.url;
    return label(w) && typeof url === "string" && url.startsWith("https://") &&
      Array.isArray(w.sources) && w.sources.includes(url) ? url : "";
  }
  function sources(w) {
    const primary = source(w);
    if (!primary) return [];
    const extra = Array.isArray(w.modelSources) ? w.modelSources : [];
    return [...new Set([primary, ...extra.filter(url =>
      typeof url === "string" && url.startsWith("https://") && w.sources.includes(url))])];
  }
  return { filters, label, keys, matches, source, sources };
})();
if (typeof module !== "undefined" && module.exports) module.exports = WorldModels;
