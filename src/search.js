"use strict";

// A few hundred records fit in memory. Index once, then intersect postings while
// typing. Nothing about a query or a bookmark needs to cross the network.
const WorldSearch = (() => {
  const norm = (input) =>
    String(input ?? "")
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

  const terms = (str) => norm(str).split(" ").filter(Boolean);
  const phrases = [
    ["bike", "bikes", "bicycle", "bicycles", "cycle", "cycling", "biking", "pedal"],
    ["drive", "driving", "driver", "drives", "car", "cars"],
    ["walk", "walking", "stroll", "foot", "pedestrian", "walkable"],
    ["fly", "flight", "flying", "plane", "pilot", "airplane"],
    ["race", "racing", "racer", "racetrack"],
    ["ride", "riding", "rides"],
    ["sail", "ship", "boat", "sailing"],
    ["rail", "train", "subway", "metro", "railway", "trains"],
    ["multiplayer", "coop", "friends"],
    ["skiing", "ski"],
    ["scooter", "scooters", "escooter"],
    ["simulator", "simulation", "sim"],
    ["touch", "mobile", "phone", "phones", "iphone", "android", "touchscreen"],
    ["open source", "opensource"],
    ["san francisco", "sf", "san fran"],
    ["new york", "nyc", "new york city"],
    ["los angeles", "la"],
    ["golden gate bridge", "ggb"],
    ["united states", "usa", "us"],
    ["united kingdom", "uk"],
    ["tokyo", "東京"],
    ["kyoto", "京都"],
    ["seoul", "서울"],
    ["paris", "パリ"],
    ["london", "ロンドン"],
  ];
  const alternatives = new Map();
  for (const group of phrases)
    for (const word of group) {
      if (!word.includes(" "))
        alternatives.set(
          word,
          group.filter((x) => !x.includes(" ")),
        );
    }
  const abbreviations = {
    st: ["saint", "street"],
    ave: ["avenue"],
    rd: ["road"],
    blvd: ["boulevard"],
    sq: ["square"],
    mt: ["mount"],
    ft: ["fort"],
  };
  const filler = new Set(
    "a an the i in at by on of to and with for around from through across near under over along into down where my me that like game games world worlds find play can want is how show".split(
      " ",
    ),
  );

  // Bounded optimal string alignment. Adjacent swapped keys cost one edit.
  // Only correct a three-letter word when another word supplies context.
  function distance(a, b, cap) {
    if (Math.abs(a.length - b.length) > cap) return cap + 1;
    let older,
      prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const row = [i];
      let min = i;
      for (let j = 1; j <= b.length; j++) {
        row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + Number(a[i - 1] !== b[j - 1]));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
          row[j] = Math.min(row[j], older[j - 2] + 1);
        min = Math.min(min, row[j]);
      }
      if (min > cap) return cap + 1;
      older = prev;
      prev = row;
    }
    return prev[b.length];
  }

  function build(worlds) {
    const postings = new Map(),
      docs = new Map(),
      spell = new Map(),
      exact = new Map(),
      addresses = new Map();
    const address = (u) => u.hostname.replace(/^www\./, "") + u.pathname.replace(/\/+$/, "");
    const add = (table, word, w, weight) => {
      if (!word) return;
      if (!table.has(word)) table.set(word, new Map());
      const posting = table.get(word);
      // Ten repeated aliases should carry no more weight than one.
      posting.set(w, Math.max(weight, posting.get(w) || 0));
    };
    for (const w of worlds) {
      const title = norm(w.name),
        maker = norm(w.maker),
        place = norm(w.place);
      const aliases = new Set([place, norm(w.country), ...(w.terms || []).map(norm)]);
      for (const group of phrases)
        if (group.some((a) => aliases.has(a))) for (const t of group) aliases.add(t);
      const full = new URL(w.url || "https://example.invalid");
      // A copied post or repository link should find the same entry as the game.
      const posts = [w.post, ...(w.creatorPosts || [])].filter(Boolean);
      for (const href of new Set([w.url, w.repo, ...posts, w.evidence?.url].filter(Boolean))) {
        const url = new URL(href);
        add(addresses, url.href, w, 1);
        add(addresses, address(url), w, 1);
      }
      const host = full.hostname.replace(/^www\./, "");
      const fields = [
        [11, [title]],
        [9, [maker, place]],
        [7, [norm(w.country), ...aliases]],
        [
          6,
          [
            ...(w.modes ?? []),
            w.multi ? "multiplayer" : "",
            w.phone === "touch" ? "touch" : w.phone === "limited" ? "limited mobile" : w.phone,
            w.license ? "opensource" : "",
            w.license?.spdx,
            w.repo ? "github" : "",
            w.model,
          ],
        ],
        [4, [host, w.repo?.split("/")[3], ...posts.map((url) => url.match(/\.com\/([^/]+)\/status/)?.[1])]],
        [2, [w.summary, w.controls]],
      ];
      const bag = new Set();
      for (const [weight, values] of fields)
        for (const field of values) {
          if (!field) continue;
          const list = terms(field);
          for (const token of list) {
            add(postings, token, w, weight);
            bag.add(token);
          }
          if (weight >= 6) {
            add(exact, norm(field), w, weight);
            if (list.length > 1) add(postings, list.join(""), w, weight - 1);
          }
        }
      add(exact, norm(host + full.pathname), w, 11);
      docs.set(w, { title, maker, place, aliases, length: bag.size });
    }
    const dictionary = [...postings.keys()].sort();
    for (const word of dictionary) {
      // Don't "correct" an unfamiliar place to an incidental word in a description.
      if (
        !/^\p{L}{3,26}$/u.test(word) ||
        ![...postings.get(word).values()].some((weight) => weight >= 6)
      )
        continue;
      const n = word.length;
      if (!spell.has(n)) spell.set(n, []);
      spell.get(n).push(word);
    }
    const average = [...docs.values()].reduce((sum, d) => sum + d.length, 0) / (worlds.length || 1);
    function candidates(part, final, multi, allowTypos) {
      const options = new Map();
      const keep = (word, scale, typo = false) => {
        if (postings.has(word) && scale > (options.get(word)?.scale || 0))
          options.set(word, { scale, typo });
      };
      keep(part, 1);
      for (const word of alternatives.get(part) || []) keep(word, 0.86);
      if (multi && Object.hasOwn(abbreviations, part))
        for (const word of abbreviations[part]) keep(word, 0.86);
      // Only expand the unfinished word. SF, LA and country codes must stay exact.
      if (final && (part.length >= 3 || !options.size || (multi && part.length === 1))) {
        let lo = 0,
          hi = dictionary.length;
        while (lo < hi) {
          const mid = (lo + hi) >> 1;
          if (dictionary[mid] < part) lo = mid + 1;
          else hi = mid;
        }
        for (let i = lo; i < dictionary.length && dictionary[i].startsWith(part); i++) {
          const word = dictionary[i];
          keep(word, 0.6 + (0.18 * part.length) / word.length);
        }
      }
      if (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(part)) {
        for (const word of dictionary) if (word.includes(part)) keep(word, 0.74);
      }
      if (allowTypos && (multi || part.length >= 4) && /^\p{L}{3,26}$/u.test(part)) {
        const cap = part.length >= 8 ? 2 : 1;
        for (let size = part.length - cap; size <= part.length + cap; size++)
          for (const word of spell.get(size) || []) {
            const d = distance(part, word, cap);
            if (d <= cap) keep(word, d === 1 ? 0.52 : 0.34, true);
          }
      }
      const matches = new Map();
      for (const [word, { scale, typo }] of options) {
        const posting = postings.get(word);
        // Inverse document frequency distinguishes a rare landmark from a
        // common city. Cap the bonus so a prefix cannot beat a literal title.
        const idf = Math.min(3, 1 + Math.log((worlds.length + 1) / (posting.size + 0.5)) * 0.3);
        for (const [w, weight] of posting) {
          const length = docs.get(w).length;
          const score = (scale * weight * idf) / (0.92 + (0.08 * length) / average);
          if (score > (matches.get(w)?.score || 0)) matches.set(w, { score, typo, word });
        }
      }
      return matches;
    }

    function query(input, eligible, corrected = false) {
      // Preserve query strings when they identify a specific game on a shared host.
      const inputText = String(input).trim();
      if (/^(?:https?:\/\/|[^\s/]+\.[a-z]{2,}(?:\/|$))/i.test(inputText)) {
        try {
          const parsed = new URL(/^https?:/i.test(inputText) ? inputText : "https://" + inputText);
          const known = addresses.get(parsed.href) || addresses.get(address(parsed));
          if (known) return { scores: new Map([...known].filter(([w]) => eligible.has(w))) };
        } catch {
          /* An incomplete URL can still be searched as text. */
        }
      }
      // Retain dotted initials when they belong to a known title or credit.
      const literal = norm(inputText);
      const raw = exact.has(literal) ? literal : norm(
        String(input)
          .replace(/^https?:\/\/(?:www\.)?/i, "")
          .replace(/\b(?:[a-z]\.)+[a-z]\b\.?/gi, (v) => v.replaceAll(".", "")),
      );
      const q = raw.replace(/\bopen source\b/g, "opensource").replace(/\bco op\b/g, "coop");
      if (!q) return { scores: null };
      const all = q.split(" ");
      let parts = all.filter((t) => !filler.has(t));
      if (!parts.length) parts = all;
      parts = [...new Set(parts)];
      const scores = new Map(),
        corrections = new Map();
      function run(fuzzy) {
        const lists = parts.map((part, i) =>
          candidates(part, i === parts.length - 1, parts.length > 1, fuzzy),
        );
        const first = lists.reduce((a, b) => (a.size < b.size ? a : b));
        for (const w of first.keys()) {
          if (!eligible.has(w)) continue;
          const matches = lists.map((m) => m.get(w));
          if (matches.some((m) => !m)) continue;
          const wrong = matches.filter((m) => m.typo).length;
          if (wrong > Math.max(1, Math.ceil(parts.length / 2))) continue;
          const d = docs.get(w);
          let score = matches.reduce((total, m) => total + m.score, 0);
          if (d.title.startsWith(raw)) score += 36;
          else if (d.title.includes(raw)) score += 24;
          if (d.maker.startsWith(raw)) score += 19;
          if (d.place.startsWith(raw)) score += 17;
          if (d.aliases.has(raw)) score += 12;
          if (parts.some((p) => alternatives.get("phone").includes(p)) && w.phone === "touch")
            score += 18;
          if (parts.some((p) => alternatives.get("boat").includes(p)) && w.modes?.includes("Sail"))
            score += 18;
          if (parts.includes("nyc") && d.place === "new york") score += 12;
          if (wrong)
            corrections.set(w, matches.map((m, i) => (m.typo ? m.word : parts[i])).join(" "));
          scores.set(w, score);
        }
        for (const [w, weight] of exact.get(raw) || []) {
          if (!eligible.has(w)) continue;
          const d = docs.get(w);
          scores.set(
            w,
            (scores.get(w) || 0) +
              (d.title === raw ? 120 : d.maker === raw ? 78 : d.place === raw ? 68 : weight * 3),
          );
          corrections.delete(w);
        }
      }
      run(false);
      // People often add a genre or a verb to a specific description.
      // Try the full request first. Preserve every place, object and proper name.
      if (!scores.size && parts.length > 2) {
        const focused = parts.filter(
          (p) =>
            !["simulator", "simulation", "sim", "explore", "exploring", "playable", "3d"].includes(
              p,
            ),
        );
        if (focused.length >= 2 && focused.length < parts.length) {
          parts = focused;
          run(false);
        }
      }
      // Apply filters first. A precise match elsewhere must not suppress typo
      // recovery inside the selected country, license, or saved list.
      if (!scores.size) {
        run(true);
        // If every hit suggests the same spelling, rank those hits as if
        // that spelling had been typed. Keep the original correction hints.
        const hints = new Set(corrections.values());
        if (!corrected && hints.size === 1) {
          const [fixed] = hints;
          if (fixed !== q) {
            const exactScores = query(fixed, new Set(scores.keys()), true).scores;
            for (const [w, value] of exactScores || []) scores.set(w, value);
          }
        }
      }
      // "LA walk" means Los Angeles. Keep literal names such as La Jolla searchable.
      const cityCode =
        parts.includes("la") &&
        (parts.length === 1 ||
          ![...scores.keys()].some((w) => {
            const d = docs.get(w);
            return [d.title, d.place, ...d.aliases].some((field) => field.includes(raw));
          }));
      for (const w of scores.keys()) {
        if (
          (cityCode && docs.get(w).place !== "los angeles") ||
          (q === "uk" && !w.country?.split(" / ").includes("United Kingdom")) ||
          (q === "us" && !w.country?.split(" / ").includes("United States")) ||
          (parts.includes("opensource") && !w.license) ||
          (q === "touch" && w.phone !== "touch") ||
          (q === "multiplayer" && !w.multi)
        )
          scores.delete(w);
      }
      return { scores, corrections };
    }
    return { query };
  }
  return { build, norm, distance };
})();
if (typeof module !== "undefined" && module.exports) module.exports = WorldSearch;
