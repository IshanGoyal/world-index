"use strict";

// Only parse reviewed build credits. Group tools for discovery, but show
// the actual tool name whenever the source didn't identify a model.
const WorldModels = (() => {
  const filters = [
    { key: "known", label: "Model or tool" },
    { key: "claude", label: "Claude" },
    { key: "gpt", label: "GPT" },
    { key: "gemini", label: "Gemini" },
    { key: "qwen", label: "Qwen" },
    { key: "deepseek", label: "DeepSeek" },
    { key: "glm", label: "GLM" },
    { key: "grok", label: "Grok" },
    { key: "unknown", label: "Not listed" },
  ];
  const credits = new Map();
  function parse(w) {
    const raw = typeof w?.model === "string" ? w.model.trim() : "";
    if (credits.has(raw)) return credits.get(raw);
    const labels = new Set(), groups = new Set(), tools = new Map();
    for (const part of raw.split(/\s*(?:[+,;/]|\band\b)\s*/i)) {
      const name = part.replace(/^Codex\s*\((GPT-[^)]+)\)$/, "$1").trim();
      const claude = name.match(/^(?:Claude )?((?:Opus|Sonnet|Fable|Haiku) \d+(?:\.\d+)?)$/);
      const astra = name.match(/^Astra (\d+(?:\.\d+)?)$/);
      if (name === "Claude Code" || name === "Codex") {
        tools.set(name === "Codex" ? "gpt" : "claude", name);
      } else if (claude || name === "Claude" || name === "Claude Opus" || name === "Claude Haiku") {
        labels.add(claude ? "Claude " + claude[1] : name);
        groups.add("claude");
      } else if (astra || name === "GPT" || name === "GPT Astra" || name === "GPT Sol" || /^GPT-\d+(?:\.\d+)?(?: Astra| Sol)?$/.test(name)) {
        labels.add(astra ? "GPT-" + astra[1] + " Astra" : name);
        groups.add("gpt");
      } else if (["Gemini", "Gemini Neon", "Gemini 4 Neon", "Gemini Helium", "Nano Banana"].includes(name)) {
        labels.add(name);
        groups.add("gemini");
      } else if (name === "Grok" || name === "Grok Imagine") {
        labels.add(name);
        groups.add("grok");
      } else if (name === "Qwen-Image 2.1") {
        labels.add(name);
        groups.add("qwen");
      } else if (name === "DeepSeek V4.1 Flash" || name === "GLM 5.3") {
        labels.add(name);
        groups.add(name.startsWith("DeepSeek") ? "deepseek" : "glm");
      }
    }
    // A named credit takes precedence regardless of the order in the source.
    const inferred = [];
    for (const [key, tool] of tools) {
      if (groups.has(key)) continue;
      labels.add(tool);
      groups.add(key);
      inferred.push(key);
    }
    const display = [...labels].map((name, i, all) =>
      all[i-1]?.startsWith("Claude ") ? name.replace(/^Claude /, "") : name);
    const result = { label: display.join(" + "), keys: Object.freeze([...groups]), inferred: Object.freeze(inferred) };
    credits.set(raw, result);
    return result;
  }
  function label(w) {
    const name = parse(w).label;
    if (!name) return "";
    if (w.modelCredit === "content") return name + " (content only)";
    if (w.modelCredit === "reported") return name + " (reported)";
    return name;
  }
  const keys = w => parse(w).keys;
  const inferred = w => parse(w).inferred;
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
  return { filters, label, keys, inferred, matches, source, sources };
})();
if (typeof module !== "undefined" && module.exports) module.exports = WorldModels;
