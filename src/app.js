"use strict";
const $ = (id) => document.getElementById(id);
const { sortTypes, labels, norm, neon, vibe, value, prepare, find } = IndexEngine;
const { worlds, featured, date } = catalog;
prepare(worlds);
const byId = new Map(worlds.map((w) => [w.id, w]));
const defaults = {
  q: "",
  activity: "",
  device: "",
  country: "",
  measured: false,
  multiple: false,
  saved: false,
  map: false,
  placeId: "",
  openSource: false,
  sort: "visits",
  dir: -1,
  view: "list",
};
let state = { ...defaults },
  limit = 30,
  current,
  saved = new Set(),
  timer;
// Persist IDs only. A removed entry should disappear from Saved on the next visit.
const storeKey = "worldindex.saved.1";
try {
  const stored = JSON.parse(localStorage.getItem(storeKey) || "[]");
  if (Array.isArray(stored)) saved = new Set(stored.filter((id) => byId.has(id)));
} catch {}
const icons = {
  plus: '<path d="M4 12h16M12 4v16"/>',
  minus: '<path d="M4 12h16"/>',
  frame: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  next: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  prev: '<path d="M19 12H5m6 6-6-6 6-6"/>',
  bars: '<path d="M5 19v-5m7 5V5m7 14v-9" stroke-width="3.4"/>',
  trend: '<path d="m2 17 7-7 5 4 8-9m-7 0h7v7" stroke-width="2.25"/>',
  out: '<path d="M5 19 19 5M7 5h12v12" stroke-width="2.4"/>',
  code: '<path d="m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16"/>',
  search: '<circle cx="10.5" cy="10.5" r="7.4"/><path d="m16 16 5 5"/>',
  bookmark: '<path d="M6 4a1.5 1.5 0 0 1 1.5-1.5h9A1.5 1.5 0 0 1 18 4v17l-6-4-6 4z"/>',
  shuffle:
    '<path d="M3 6h2.4C11 6 13 18 18 18h3m-3-3 3 3-3 3M3 18h2.5c1.7 0 3-1.4 4.1-3M14.5 8.5C15.8 6.9 17 6 18.6 6H21m-3-3 3 3-3 3"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  sliders:
    '<path d="M3 7h4m4 0h10M3 17h10m4 0h4"/><circle cx="9" cy="7" r="2.3"/><circle cx="15" cy="17" r="2.3"/>',
  grid: '<rect x="3.5" y="3.5" width="6.4" height="6.4" rx="1"/><rect x="14" y="3.5" width="6.4" height="6.4" rx="1"/><rect x="3.5" y="14" width="6.4" height="6.4" rx="1"/><rect x="14" y="14" width="6.4" height="6.4" rx="1"/>',
  list: '<path d="M3 5h2m4 0h12M3 12h2m4 0h12M3 19h2m4 0h12" stroke-width="2"/>',
  sort: '<path d="M3 5h18M3 12h13M3 19h7"/>',
  chevron: '<path d="m6 9 6 6 6-6" stroke-width="2"/>',
  pin: '<path d="M19.5 10c0 5.5-7.5 11.2-7.5 11.2S4.5 15.5 4.5 10a7.5 7.5 0 1 1 15 0z"/><circle cx="12" cy="10" r="2.6"/>',
  info: '<circle cx="12" cy="12" r="9.2"/><path d="M12 11v5M12 7.5v.1" stroke-width="2.2"/>',
  play: '<path d="M7.4 4.9a1 1 0 0 1 1.5-.9l11.2 7.1a1 1 0 0 1 0 1.8L8.9 20a1 1 0 0 1-1.5-.9z" fill="currentColor" stroke="none"/>',
  phone: '<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18.5h2"/>',
  desktop: '<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M12 17v3.5M8 20.5h8"/>',
  star: '<path d="m12 2.8 3 6.1 6.7 1-4.9 4.7 1.2 6.7-6-3.2-6 3.2 1.2-6.7L2.3 9.9l6.7-1z" fill="currentColor" stroke="none"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  link: '<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2"/>',
  globe:
    '<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4" ry="9.5"/><path d="M3 12h18M5 6.5c5 2 9 2 14 0M5 17.5c5-2 9-2 14 0"/>',
};
const icon = (key, size = 18) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[key] || ""}</svg>`;
document.querySelectorAll("[data-icon]").forEach((el) => (el.innerHTML = icon(el.dataset.icon)));
const esc = (s) =>
  String(s ?? "").replace(
    /[<>&"']/g,
    (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&#39;" })[c],
  );
const external = (url, html, attrs = "") =>
  `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" ${attrs}>${html}</a>`;
const number = (n) => n.toLocaleString("en-US");
const shown = (d) =>
  new Date(d + "T12:00:00Z").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
const time = (s) =>
  s < 60 ? `${s}s` : Math.floor(s / 60) + "m" + (s % 60 ? " " + (s % 60) + "s" : "");
const load = (n) => (n.loadRange ? n.loadRange.join("–") + "s" : time(n.loadSeconds));
const locationText = (w) =>
  [w.place, w.country !== w.place ? w.country : null].filter(Boolean).join(", ");
const shorter = (w) =>
  w.country === w.place
    ? w.place
    : [
        w.place,
        { "United States": "US", "United Kingdom": "UK", "United Arab Emirates": "UAE" }[
          w.country
        ] || w.country,
      ]
        .filter(Boolean)
        .join(", ");
const option = (key, name) => `<option value="${esc(key)}">${esc(name)}</option>`;
const sourceName = (url) => {
  if (url.startsWith("https://github.com/zz85/slop-cities")) return "Slop Cities";
  const h = new URL(url).hostname.replace(/^www\./, "");
  return (
    {
      "roamhere.org": "Roam Here",
      "neongamewall.com": "Neon Gamewall",
      "vibegamebox.com": "VibeGameBox",
      "x.com": "X post",
      "github.com": "GitHub",
      "astra-games.ycombinator.com": "YC Astra Games",
      "developers.openai.com": "OpenAI Showcase",
      "instantcities.net": "Instant Cities",
      "promptshipped.com": "PromptShipped",
      "gggames.cc": "GGGames",
      "spawn.co": "Spawn",
    }[h] || h
  );
};
function showNote(msg) {
  clearTimeout(timer);
  // A modal makes everything outside it inert, including live regions.
  const parent = $("dialog").open ? $("dialog") : document.body;
  parent.append($("notice"));
  $("notice").textContent = msg;
  $("notice").classList.add("show");
  timer = setTimeout(() => $("notice").classList.remove("show"), 2250);
}
function bookmark(w, extra = "") {
  const on = saved.has(w.id),
    label = (on ? "Remove from saved" : "Save world") + " · " + w.name;
  return `<button class="mark ${extra}" data-save="${w.id}" aria-pressed="${on}" title="${esc(label)}" aria-label="${esc(label)}">${icon("bookmark", 18)}</button>`;
}
function play(w, style = "round launch", text = "") {
  const label =
    (w.interstitial || w.unconfirmed ? "Open link for " : "Play ") + w.name + " in a new tab";
  return external(
    w.url,
    icon("play", 19) + text,
    `class="${style}" aria-label="${esc(label)}" title="${esc(label)}"`,
  );
}
// Real links preserve browser shortcuts and leave the query and scroll position here.
function worldLink(w) {
  return external(
    w.url,
    esc(w.name),
    `class="worldLink" aria-label="Open ${esc(w.name)} in a new tab" title="${esc(w.name)} · Opens in a new tab"`,
  );
}
function details(w, overlay = false) {
  return `<button class="details${overlay ? " heroSave" : ""}" data-open="${w.id}" aria-label="${detailsLabel(w)}" title="Details and sources">${icon("info", 19)}</button>`;
}
function artwork(w) {
  if (w.imageSource)
    return `<img src="assets/${w.id}.webp" alt="" loading="${featured.includes(w.id) ? "eager" : "lazy"}" decoding="async">`;
  // A marker for worlds without a screenshot.
  const pos = w.center
    ? w.center
        .map((n, i) => Math.abs(n).toFixed(2) + "°" + (i ? (n < 0 ? "W" : "E") : n < 0 ? "S" : "N"))
        .join("  ")
    : "";
  return `<span class="placeholder v${parseInt(w.id.slice(0, 2), 16) % 6}" aria-hidden="true">${icon("globe", 28)}<span class="mapref">${esc(pos || w.modes[0])}</span></span>`;
}
const tour = WorldTour.create(worlds, featured);
const stage = $("featured");
const player = LiveTour.create(byId, $, {
  onRoster() {
    updateRoster();
    if (state.map) render(false);
    const button = $("dialog").querySelector("[data-live]");
    if (button && !player.has(button.dataset.live)) button.remove();
  }
});
function updateRoster() {
  $("next").hidden = $("next").disabled = !player.available;
  if (!player.available) {
    $("tourKeys").textContent = "Enter opens the featured world. Arrows browse previews.";
  } else {
    $("next").title = "Play worlds here. Tab switches worlds.";
    $("tourKeys").textContent = "Tab starts the live tour. Enter opens this featured world separately. Arrows browse previews.";
  }
}
updateRoster();
let mapView;
function mapEntry(w) {
  const open = player.has(w.id)
    ? `<button class="mapPlay" data-live="${w.id}" aria-label="Play ${esc(w.name)} here" title="Play here">${icon("play", 16)}</button>`
    : external(
        w.url,
        icon("out", 16),
        `aria-label="Open ${esc(w.name)} in a new tab" class="mapPlay"`,
      );
  return `<div class="mapWorld"><button class="mapAbout" data-open="${w.id}" title="${esc(w.name)}"><strong>${esc(w.name)}</strong><small>${esc(w.maker)}</small></button>${open}</div>`;
}
function renderMap(rows) {
  $("worldMap").hidden = !state.map;
  $("mapToggle").setAttribute("aria-pressed", String(state.map));
  if (!state.map) return;
  mapView ??= CoverageMap.create({
    $,
    icon,
    esc,
    mapEntry,
    onPick(id) {
      state.placeId = id;
      writeSearchLink();
    },
  });
  state.placeId = mapView.update(rows, state.placeId);
}
function toggleMap() {
  state.map = !state.map;
  state.placeId = "";
  mapView?.reset();
  render(false);
  window.scrollTo(0, 0);
  if (!state.map) $("mapToggle").focus({ preventScroll: true });
}
$("mapToggle").onclick = $("closeMap").onclick = toggleMap;
let touring = false,
  lastStop = null;
function setTourKeys(on) {
  touring = on;
  if (on) stage.focus({ preventScroll: true });
}
function paintStop({ world: w, index, total, next, caption }) {
  if (!w || stage.hidden) {
    setTourKeys(false);
    lastStop = null;
    return;
  }
  $("previous").disabled = $("forward").disabled = total < 2;
  $("step").textContent =
    `${String(index + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;
  const stamp = [w.id, index, total].join("/");
  if (lastStop === stamp) return;
  lastStop = stamp;
  const meta = [shorter(w), w.modes[0]].filter(Boolean).map(esc).join("<i></i>");
  $("scene").innerHTML =
    `<div class="landscape"><img src="${tour.photo(w)}" alt="" fetchpriority="high"></div>
    <div class="stop">
      <div class="where">${icon("pin", 16)}${meta}</div>
      <h2 class="${w.name.length > 22 ? "longTitle" : ""}">${worldLink(w)}</h2>
      <p class="credit">by ${esc(w.maker)}</p>
      <p class="blurb">${esc(caption || w.summary)}</p>
    </div>`;
  $("tourActions").innerHTML = details(w) + bookmark(w);
  $("enter").href = w.url;
  $("enter").setAttribute("aria-label", `Enter ${w.name} in a new tab`);
  $("announce").textContent =
    `${index + 1} of ${total}. ${w.name} by ${w.maker}. ${shorter(w)}. ${caption || ""}`;
  // Only preload the next local screenshot. Navigating stays instant without
  // contacting the creator's site or downloading the entire collection.
  $("preload").innerHTML =
    total > 1 ? `<img src="${tour.photo(next)}" alt="" fetchpriority="low">` : "";
}
function moveTour(delta, keyboard = false) {
  if (stage.hidden || tour.current().total < 2) return;
  paintStop(tour.step(delta));
  if (keyboard) setTourKeys(true);
}
function tourShortcut(e) {
  if (stage.hidden || e.defaultPrevented || e.shiftKey || window.scrollY > 40) return false;
  const locked = touring && e.target === stage;
  // Tab works on arrival or in the tour. Search, dialogs, list buttons and
  // focused links keep their native Tab order. Escape leads to the skip link.
  const onArrival =
    e.target === document.body &&
    (window.scrollY || 0) < 40 &&
    $("filterArea").hidden &&
    !window.getSelection?.()?.toString();
  if (player.available && e.key === "Tab" && (locked || onArrival)) {
    e.preventDefault();
    if (!e.repeat) player.start();
    return true;
  }
  if (onArrival && e.key === "Enter") {
    e.preventDefault();
    if (!e.repeat) $("enter").click();
    return true;
  }
  if (!locked) return false;
  if (e.key === "Escape") {
    e.preventDefault();
    setTourKeys(false);
    $("skip").focus({ preventScroll: true });
    return true;
  }
  if (e.key === "Enter") {
    e.preventDefault();
    if (!e.repeat) $("enter").click();
    return true;
  }
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    e.preventDefault();
    if (!e.repeat) moveTour(e.key === "ArrowLeft" ? -1 : 1, true);
    return true;
  }
  return false;
}
stage.addEventListener("blur", () => setTourKeys(false));
$("next").onclick = () => { if (player.available) player.start(); };
$("forward").onclick = () => moveTour(1, true);
$("previous").onclick = () => moveTour(-1, true);
let start;
stage.addEventListener(
  "touchstart",
  (e) => {
    start = e.touches.length === 1 && !e.target.closest("button,a") ? e.touches[0] : null;
  },
  { passive: true },
);
stage.addEventListener("touchcancel", () => {
  start = null;
});
stage.addEventListener(
  "touchend",
  (e) => {
    const first = start;
    start = null;
    if (!first || e.touches.length || !e.changedTouches.length) return;
    const end = e.changedTouches[0],
      dx = end.clientX - first.clientX,
      dy = end.clientY - first.clientY;
    if (Math.abs(dx) >= 44 && Math.abs(dx) > 1.5 * Math.abs(dy)) moveTour(dx < 0 ? 1 : -1);
  },
  { passive: true },
);

function metric(w, k) {
  const n = neon(w),
    m = value(w, k);
  if (m == null) return '<span class="na" aria-label="Unreported">—</span>';
  if (k === "load")
    return `<span title="${esc(n.loadNote || "Reported load time")}">${load(n)}</span>`;
  if (k === "rating")
    return `<span class="rating">${icon("star", 14)}${m.toFixed(1)} <small>(${n.votes})</small></span>`;
  if (k === "phone")
    return `<span class="device ${w.phone}" title="${{ touch: "Touch supported", desktop: "Desktop only", limited: "Limited touch support" }[w.phone]}">${icon(w.phone === "desktop" ? "desktop" : "phone", 15)}${labels[w.phone]}</span>`;
  if (k === "weight") return number(m) + " MB";
  if (k === "name" || k === "place") return esc(m);
  return number(m);
}
const detailsLabel = (w) =>
  `View details for ${esc(w.name)}${w.maker ? " by " + esc(w.maker) : ""}`;
function sortedHead(k, c, title = sortTypes[k][1]) {
  const active = state.sort === k,
    d = state.dir === 1 ? "ascending" : "descending";
  return `<th class="${c}${active ? " selected" : ""}" scope="col" ${active ? `aria-sort="${d}"` : ""}><button data-sort="${k}" aria-label="Sort by ${esc(title)}">${esc(title)}${active ? `<span class="caret ${d}"></span>` : ""}</button></th>`;
}
// Phones have room for one metric. Keep the active sort visible even when
// the desktop layout would hide the corresponding column at this width.
function listing(rows, ranks) {
  const k = state.sort;
  let [primary, secondary] = ["visits", "daily"];
  if (["plays", "players"].includes(k)) [primary, secondary] = ["plays", "players"];
  if (["weight", "load"].includes(k)) [primary, secondary] = ["visits", "weight"];
  const cols = [primary, secondary, "rating", "load", "phone"];
  const mobileMetric = ["name", "place", "relevance"].includes(k) ? primary : k;
  const cellClass = (idx) =>
    `metric col-${idx}${cols[idx] === mobileMetric ? " activeMobile" : ""}`;
  const heads = cols.map((key, i) => sortedHead(key, cellClass(i))).join("");
  const markup = rows
    .map((w, i) => {
      const rank = ranks[i];
      const vals = cols
        .map(
          (key, j) =>
            `<td class="${cellClass(j)}${key === k ? " highlighted" : ""}">${metric(w, key)}</td>`,
        )
        .join("");
      return `<tr data-row="${w.id}"><td class="rank">${rank ?? ""}</td><td class="titlecell"><div class="world"><div class="thumb">${artwork(w)}</div><div class="lines">${worldLink(w)}<span class="creator">${esc(w.maker || "Creator unconfirmed")}</span><span class="mobilePlace">${esc(shorter(w))}</span></div></div></td><td class="place"><div class="lines"><span class="placeName">${esc(w.place)}</span><span class="activity">${esc(w.modes.slice(0, 2).join(" · "))}</span></div></td>${vals}<td class="actions"><div>${details(w)}${bookmark(w)}</div></td></tr>`;
    })
    .join("");
  return `<table><caption class="sr">World rankings sorted by ${esc(sortTypes[k][0])}</caption><thead><tr><th class="rank" scope="col">#</th>${sortedHead("name", "titlecell")}${sortedHead("place", "place")}${heads}<th class="actions" scope="col"><span class="sr">Details and save</span></th></tr></thead><tbody>${markup}</tbody></table>`;
}
function gallery(rows, ranks) {
  const key = ["name", "place", "relevance"].includes(state.sort) ? "visits" : state.sort;
  return `<div class="gallery">${rows.map((w, i) => `<article class="tile" data-row="${w.id}"><div class="photo">${artwork(w)}${details(w, true)}${bookmark(w, "heroSave")}${play(w)}${ranks[i] ? `<span class="tileRank">#${ranks[i]}</span>` : ""}</div>${worldLink(w)}<p>${esc(shorter(w))}</p><div class="tileMetric"><span>${esc(sortTypes[key][1])}</span><span>${metric(w, key)}</span></div></article>`).join("")}</div>`;
}
function updateNav() {
  $("saved").setAttribute("aria-pressed", String(state.saved));
  $("nSaved").textContent = saved.size ? String(saved.size) : "";
  for (const el of document.querySelectorAll("[data-save]")) {
    const id = el.dataset.save,
      on = saved.has(id),
      w = byId.get(id);
    el.setAttribute("aria-pressed", String(on));
    el.title = (on ? "Remove from saved" : "Save world") + " · " + w.name;
    el.setAttribute("aria-label", el.title);
  }
}
// New queries and filters start on page one. Changing the layout or
// removing a bookmark should leave already loaded results within reach.
function render(reset = true) {
  if (reset) limit = 30;
  current = find(worlds, state, saved);
  const { rows, ranked, ranks } = current;
  renderMap(rows);
  writeSearchLink();
  const q = state.q.trim(),
    count = rows.length,
    sorted = state.sort;
  const filters = ["activity", "device", "country", "measured", "multiple"].filter((k) => state[k]);
  const selection = tour.filter(rows);
  const hide = !!(state.map || q || state.saved || !selection.total);
  $("openSource").setAttribute("aria-pressed", String(state.openSource));
  $("openSource").classList.toggle("on", state.openSource);
  $("correction").hidden = !current.correction;
  $("correction").textContent = current.correction ? `Matching “${current.correction}”` : "";
  $("featured").hidden = hide;
  paintStop(selection);
  $("popular").setAttribute("aria-pressed", String(sorted === "visits"));
  $("trending").setAttribute("aria-pressed", String(sorted === "daily"));
  $("heading").textContent = state.saved
    ? "Saved"
    : q
      ? "Results"
      : filters.length || state.openSource
        ? "Worlds"
        : "All worlds";
  $("count").textContent = number(count);
  $("noun").textContent = count === 1 ? "world" : "worlds";
  $("clear").hidden = !state.q;
  $("shortcut").hidden = !!state.q;
  $("random").disabled = !count;
  $("filterNum").textContent = filters.length ? String(filters.length) : "";
  $("filters").classList.toggle("on", !!filters.length);
  $("applied").hidden = !filters.length || !$("filterArea").hidden;
  $("applied").innerHTML = filters
    .map(
      (key) =>
        `<button data-drop="${key}">${esc({ multiple: "Multiplayer", measured: "Ranked only", device: labels[state.device] || "No device data" }[key] || state[key])}${icon("close", 15)}</button>`,
    )
    .join("");
  $("sort").innerHTML = Object.entries(sortTypes)
    .filter(([key]) => key !== "relevance" || q)
    .map(([k, [title]]) => option(k, title))
    .join("");
  $("sort").value = sorted;
  const rev = state.dir !== sortTypes[sorted][2];
  $("sortLabel").textContent = rev
    ? {
        name: "Z to A",
        place: "Place Z to A",
        visits: "Fewest visits",
        daily: "Fewest daily",
        rating: "Lowest rated",
        phone: "Desktop first",
        weight: "Heaviest download",
        load: "Slowest load",
        plays: "Fewest plays",
        players: "Fewest players",
      }[sorted]
    : sortTypes[sorted][0];
  $("sortLabel").hidden = !rev && ["visits", "daily"].includes(sorted);
  $("list").setAttribute("aria-pressed", state.view === "list");
  $("grid").setAttribute("aria-pressed", state.view === "grid");
  const source = {
    visits: "arcade visits",
    daily: "daily visits",
    plays: "plays on VibeGameBox",
    players: "players on VibeGameBox",
    load: "load times",
    phone: "device reports",
    rating: "ratings",
    weight: "download sizes",
  };
  $("coverage").textContent = ["visits", "daily"].includes(sorted)
    ? `${number(ranked)} ranked · ${sorted === "daily" ? "Daily" : "Total"} clicks`
    : source[sorted]
      ? `${number(ranked)} with ${source[sorted]}`
      : "How it works";
  const shownRows = rows.slice(0, limit);
  if (!count) {
    const emptySaved = state.saved && !saved.size;
    $("results").innerHTML =
      `<div class="empty">${icon(emptySaved ? "bookmark" : "search", 28)}<h2>${emptySaved ? "No saved worlds yet" : "No matches"}</h2><p>${emptySaved ? "Use the bookmark on a world to keep it here." : "Try another city or clear your search and filters."}</p><button class="ctrl" id="recover">${emptySaved ? "Browse worlds" : "Clear search and filters"}</button></div>`;
  } else
    $("results").innerHTML =
      state.view === "list" ? listing(shownRows, ranks) : gallery(shownRows, ranks);
  $("more").hidden = count <= limit;
  $("more").textContent = `Show ${Math.min(30, count - limit)} more`;
  $("top").hidden = limit <= 30;
  updateNav();
}

function openPanel(html) {
  setTourKeys(false);
  $("panel").innerHTML = html;
  if (!$("dialog").open) $("dialog").showModal();
  $("dialog").scrollTop = 0;
  $("dismiss").focus({ preventScroll: true });
}
function detail(w) {
  const n = neon(w),
    v = vibe(w);
  const fields = (items) =>
    `<dl>${items
      .filter(([k, val]) => val != null && val !== "")
      .map(([k, val]) => `<div><dt>${esc(k)}</dt><dd>${esc(val)}</dd></div>`)
      .join("")}</dl>`;
  const sections = [];
  const block = (provider, item, source, when, foot = "") =>
    `<section><h3>${source ? external(source, esc(provider)) : esc(provider)}${when ? `<time>${shown(when)}</time>` : ""}</h3>${item}${foot ? `<p class="note">${esc(foot)}</p>` : ""}</section>`;
  if (n.provider) {
    sections.push(
      block(
        "Neon Gamewall",
        fields([
          ["Arcade visits", n.visits == null ? null : number(n.visits)],
          ["Visits on " + sortTypes.daily[1], n.visitsToday == null ? null : number(n.visitsToday)],
          [
            "Rating",
            n.rating
              ? `${n.rating.toFixed(1)} / 5 · ${n.votes} ${n.votes === 1 ? "vote" : "votes"}`
              : null,
          ],
          ["Load time", n.loadSeconds ? load(n) : null],
          ["Download", n.loadMB ? n.loadMB + " MB" : null],
        ]),
        n.source,
        n.asOf,
        n.loadNote,
      ),
    );
  }
  if (v.provider) {
    sections.push(
      block(
        "VibeGameBox",
        fields([
          ["Plays", v.plays?.toLocaleString("en-US")],
          ["Players", v.players?.toLocaleString("en-US")],
          ["Plays in 7 days", v.plays7d],
          ["Average session", v.avgSeconds ? time(v.avgSeconds) : null],
          ["Still playing at 1 min", v.retained60 == null ? null : v.retained60 + "%"],
        ]),
        v.source,
        v.asOf,
      ),
    );
  }
  for (const item of Object.values(w.signals || {})) {
    if (item === v || item === n) continue;
    sections.push(
      block(
        item.provider,
        fields([
          ["Plays", item.plays == null ? null : number(item.plays)],
          ["Players", item.players == null ? null : number(item.players)],
        ]),
        item.source,
        item.asOf,
      ),
    );
  }
  if (w.report) {
    const r = w.report;
    sections.push(
      block(
        "Reported usage",
        fields([
          [r.unit[0].toUpperCase() + r.unit.slice(1), number(r.amount)],
          ["Scope", r.window],
        ]),
        r.source,
        r.date,
      ),
    );
  }
  const used = new Set([...Object.values(w.signals || {}).map((r) => r.source), w.report?.source]);
  const proof = [
    [
      w.evidence.url,
      { repo: "Project repository", post: "Creator post", showcase: sourceName(w.evidence.url) }[
        w.evidence.kind
      ],
    ],
  ];
  if (w.repo && w.repo !== w.evidence.url) proof.push([w.repo, "Project repository"]);
  if (w.post && w.post !== w.evidence.url) proof.push([w.post, "Creator post"]);
  if (w.license) proof.push([w.license.url, w.license.spdx + " license"]);
  for (const [url] of proof) used.add(url);
  const proofLinks = proof.map(([url, label]) => external(url, esc(label))).join("");
  const sourceList = w.sources
    .filter((url) => !used.has(url) && url !== w.post)
    .map((url) => [url, sourceName(url)]);

  if (w.center) {
    const [lat, lon] = w.center;
    sourceList.push([
      "https://www.openstreetmap.org/?mlat=" + lat + "&mlon=" + lon + "#map=14/" + lat + "/" + lon,
      "View on map",
    ]);
  }
  if (w.imageSource) sourceList.push([w.imageSource, "Screenshot"]);
  const links = sourceList.map(([u, name]) => external(u, esc(name))).join("");
  const avail = w.unconfirmed
    ? "The launch link could not be verified."
    : w.interstitial
      ? "The host may show an intermediate page before opening this world."
      : "";
  const about = [
    ["Place", locationText(w)],
    ["Activity", [...w.modes, ...(w.multi ? ["Multiplayer"] : [])].join(" · ")],
    [
      "Device",
      { touch: "Touch supported", limited: "Limited touch support", desktop: "Desktop only" }[
        w.phone
      ] || "Unreported",
    ],
    ["Built with", w.model],
  ];
  openPanel(`${w.imageSource ? `<div class="cover">${artwork(w)}</div>` : ""}<div class="body ${w.imageSource ? "" : "noPic"}"><h2 id="panelTitle">${esc(w.name)}</h2><p class="by">${esc(w.maker || "Creator unconfirmed")}</p>
 <div class="cta">${play(w, "mainPlay", w.unconfirmed || w.interstitial ? "Open link" : "Play world")}${bookmark(w)}</div>
 ${player.has(w.id) ? `<button type="button" data-live="${w.id}" class="launchLive">${icon("play", 15)} Play here in the tour</button>` : ""}
 <section class="proof"><h3>${w.license ? "Open source" : "Public source"}</h3><div class="linkList">${proofLinks}</div>${w.license ? '<p class="note">Applies to code. Assets and map data may have separate terms.</p>' : ""}</section>
 ${avail ? `<p class="warning">${avail}</p>` : ""}
 ${w.summary ? `<p class="summary">${esc(w.summary)}</p>` : ""}
 ${fields(about)}
 ${w.controls ? `<section><h3>Controls</h3><p>${esc(w.controls)}</p></section>` : ""}
 ${sections.join("")}${!sections.length ? '<section><p class="note">No comparable usage data reported.</p></section>' : ""}
 ${links ? `<section><h3>More sources</h3><div class="linkList">${links}</div></section>` : ""}</div>`);
}
function methodology() {
  const coverage = (k) => worlds.filter((w) => value(w, k) != null).length;
  openPanel(`<div class="body noPic about"><h2 id="panelTitle">About the rankings</h2><p class="by">${worlds.length} worlds · ${shown(date)}</p>
 <section><h3>What gets listed</h3><p>Every world has a creator credit and a public project repository, creator post or project showcase. Use the info button to see the evidence. A directory listing alone doesn’t qualify.</p></section>
 <section><h3>Open source <span>${worlds.filter((w) => w.license).length} worlds</span></h3><p>This filter requires an explicit open-source license for the code. Each qualifying world links to its repository and license. Art, maps and other assets can have different terms.</p></section>
 <section><h3>Best match</h3><p>Search looks at titles, places, aliases, creators and activities. It matches partial words and tries spelling corrections when exact results run out. Choose a metric to order matches by that measure.</p></section>
 <section><h3>Most visited and Trending <span>${coverage("visits")} worlds</span></h3><p>Most visited sorts by total clicks from ${external("https://neongamewall.com/", "Neon Gamewall")}. Trending sorts by clicks on ${shown(date)} through collection time. Repeat clicks count. These figures describe activity on that arcade. They don’t measure unique players or growth.</p></section>
 <section><h3>Plays and players <span>${coverage("plays")} worlds</span></h3><p>${external("https://vibegamebox.com/", "VibeGameBox")} reports sessions and distinct players separately. Other platforms and creators use different measures and time periods. Their counts appear in individual world details. Social views and likes never affect rank.</p></section>
 <section><h3>Load time <span>${coverage("load")} worlds</span></h3><p>Neon Gamewall’s tests vary by device, connection and starting point. Some end at a menu and others at the first playable scene. We sort ranges by the slower result. Open a world for its test notes.</p></section>
 <section><h3>Device support <span>${coverage("phone")} worlds</span></h3><p>Touch first groups documented touch controls, limited touch, then desktop only. Within groups, higher visit counts come first. Device support is based on public listings and creator notes.</p></section>
 <section><h3>Ratings <span>${coverage("rating")} worlds</span></h3><p>Neon Gamewall scores are out of five. The number in parentheses is the vote count. More votes break ties.</p></section>
 <section><h3>Missing data</h3><p>A dash means the source didn’t report a value. Those worlds appear last without a rank. Zero is a reported result. Ranks update within your filters. This is a dated snapshot.</p></section>
 <section><h3>Creator credits</h3><p>A credit can name a person, handle or team. We check the public link for the project. We haven’t independently verified every contributor or played every world. Built with shows the reported development tool.</p></section>
 <section><h3>World coverage</h3><p>The map counts worlds by setting. Nearby dots can overlap. Select a place for its exact count. City centers are approximate. Games without a clear location are listed separately. Map data from Natural Earth.</p></section>
 <section><h3>Privacy</h3><p>We use Vercel to measure visits, search result counts, world opens and game load outcomes. A sample of visits also measures page performance. Search text and saved lists stay in your browser. We skip these analytics when Global Privacy Control or Do Not Track is enabled.</p></section>
 <section><h3>Directory</h3><p>${player.available ? "Press Tab or tap Play tour to play here. Tab switches games. Escape takes you back. Leaving a game resets it." : "The live tour is paused. You can still visit the original sites."} Swipe or use the arrows to browse 32 featured previews. Open world and links in the index go to the original sites in new tabs. Creators and publishers retain rights to their screenshots. Availability, cost and device support may change. Saved worlds stay in this browser.</p></section></div>`);
}
function persistSave(id) {
  const on = !saved.has(id);
  if (on) saved.add(id);
  else saved.delete(id);
  let persisted = true;
  try {
    localStorage.setItem(storeKey, JSON.stringify([...saved]));
  } catch {
    persisted = false;
  }
  if (state.saved) render(false);
  else updateNav();
  showNote(
    persisted
      ? on
        ? "World saved"
        : "Removed from saved"
      : "Browser storage unavailable. Changes last until you close this page.",
  );
}
function sync() {
  cancelSearchReport();
  $("measured").disabled = ["name", "place", "relevance"].includes(state.sort);
  for (const key of ["activity", "country", "device", "q"]) $(key).value = state[key];
  for (const key of ["multiple", "measured"]) $(key).checked = state[key];
  render();
}
function setFilterPanel(on) {
  $("filters").setAttribute("aria-expanded", String(on));
  $("filterArea").hidden = !on;
  $("applied").hidden = on || !$("applied").childElementCount;
}
function resetAll() {
  state = { ...defaults, view: state.view };
  setFilterPanel(false);
  sync();
  window.scrollTo({ top: 0, behavior: "instant" });
  paintStop(tour.filter(current.rows, true));
}
function selectSort(key, header = false) {
  if (key === "relevance" && !state.q.trim()) key = "visits";
  if (state.sort === key && header) state.dir *= -1;
  else {
    state.sort = key;
    state.dir = sortTypes[key][2];
  }
  if (["name", "place", "relevance"].includes(key)) state.measured = false;
  $("measured").checked = state.measured;
  $("measured").disabled = ["name", "place", "relevance"].includes(key);
  render();
}
function focusSearch() {
  $("q").focus();
  $("q").select();
}
function clearQuery() {
  $("q").value = "";
  changeQuery("");
  focusSearch();
}
function choices() {
  const choose = (key, title, values) => {
    $(key).innerHTML =
      option("", title) +
      [...new Set(values)]
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b))
        .map((v) => option(v, v))
        .join("");
  };
  choose(
    "activity",
    "All activities",
    worlds.flatMap((w) => w.modes),
  );
  choose(
    "country",
    "All regions",
    worlds.flatMap((w) => w.country?.split(" / ") || []),
  );
}
// Only report settled searches. Never pass text, saved items or the URL.
let pendingSearch;
function cancelSearchReport() {
  clearTimeout(pendingSearch);
  pendingSearch = undefined;
}
function reportSearch() {
  if (pendingSearch === undefined) return;
  cancelSearchReport();
  if (state.q.trim() && !state.saved)
    window.TourStats?.search(current.rows.length, !!current.correction);
}
function changeQuery(text) {
  const wasSearching = !!state.q.trim();
  state.placeId = "";
  state.q = text;
  if (!wasSearching && text.trim() && !state.measured) selectSort("relevance");
  else if (!text.trim() && state.sort === "relevance") selectSort("visits");
  else render();
  cancelSearchReport();
  if (window.TourStats && text.trim() && !state.saved)
    pendingSearch = setTimeout(reportSearch, 800);
}
$("q").addEventListener("input", (e) => changeQuery(e.target.value));
$("correction").onclick = () => {
  $("q").value = current.correction;
  changeQuery($("q").value);
  focusSearch();
};
$("openSource").onclick = () => {
  state.openSource = !state.openSource;
  render();
};
// Enter and Escape belong to the input method while the user chooses a character.
const composing = (event) => event.isComposing || event.keyCode === 229;
$("q").addEventListener("keydown", (e) => {
  if (composing(e)) return;
  if (e.key === "Enter" && current.rows.length) {
    e.preventDefault();
    document.querySelector("#results .worldLink")?.click();
  }
});
$("clear").onclick = clearQuery;
$("home").onclick = resetAll;
$("saved").onclick = () => {
  state.placeId = "";
  state.saved = !state.saved;
  state.q = "";
  if (state.sort === "relevance") state.sort = "visits";
  setFilterPanel(false);
  sync();
  window.scrollTo(0, 0);
};
$("random").onclick = () => {
  // Prefer direct launches, but keep Random useful if every match has a warning.
  const eligible = current.rows.filter((w) => !w.unconfirmed && !w.interstitial);
  const keys = eligible.length ? eligible : current.rows;
  if (keys.length) detail(keys[Math.floor(Math.random() * keys.length)]);
};
$("filters").onclick = () => setFilterPanel($("filterArea").hidden);
$("popular").onclick = () => selectSort("visits");
$("trending").onclick = () => selectSort("daily");
$("sort").onchange = (e) => selectSort(e.target.value);
$("resetFilters").onclick = () => {
  for (const key of ["multiple", "measured", "activity", "device", "country", "openSource"])
    state[key] = defaults[key];
  sync();
};
for (const key of ["multiple", "measured", "activity", "device", "country"])
  $(key).onchange = (e) => {
    state[key] = e.target.type === "checkbox" ? e.target.checked : e.target.value;
    render();
  };
for (const view of ["list", "grid"])
  $(view).onclick = () => {
    state.view = view;
    render(false);
  };
$("more").onclick = () => {
  const prev = limit;
  limit += 30;
  render(false);
  document.querySelectorAll("#results .worldLink")[prev]?.focus({ preventScroll: true });
};
$("top").onclick = () => $("index").scrollIntoView({ block: "start" });
$("method").onclick = $("about").onclick = methodology;
$("dismiss").onclick = () => $("dialog").close();
$("dialog").addEventListener("click", (e) => {
  if (e.target === $("dialog")) $("dialog").close();
});
document.addEventListener("click", (e) => {
  const trigger = e.target.closest("button,a,input,select");
  if (trigger) {
    const d = trigger.dataset;
    if (trigger.tagName === "A" && window.TourStats) {
      const world = worlds.find((w) => w.url === trigger.getAttribute("href"));
      if (world) {
        reportSearch();
        window.TourStats.open(world.id);
      }
    }
    if (d.save) persistSave(d.save);
    if (d.open) detail(byId.get(d.open));
    if (d.live && player.has(d.live)) {
      $("dialog").close();
      player.start(d.live);
    }
    if (d.sort) {
      selectSort(d.sort, true);
      document.querySelector(`[data-sort="${d.sort}"]`)?.focus({ preventScroll: true });
    }
    if (d.drop) {
      state[d.drop] = defaults[d.drop];
      sync();
    }
    if (trigger.id === "recover") {
      if (!saved.size && state.saved) resetAll();
      else {
        state = { ...defaults, view: state.view, saved: state.saved };
        sync();
        focusSearch();
      }
    }
    return;
  }
  const row = e.target.closest("[data-row]");
  if (row && !window.getSelection()?.toString()) row.querySelector(".worldLink")?.click();
});
document.addEventListener("keydown", (e) => {
  if (composing(e)) return;
  if ($("dialog").open || e.metaKey || e.ctrlKey || e.altKey) return;
  if ($("player").open) return player.keydown(e);
  if (tourShortcut(e)) return;
  if (e.key === "Escape") {
    if (state.q) {
      e.preventDefault();
      clearQuery();
    } else if (!$("filterArea").hidden) {
      setFilterPanel(false);
      $("filters").focus();
    } else if (state.map) {
      e.preventDefault();
      if (state.placeId) mapView.pick("");
      else toggleMap();
    } else if (state.saved) resetAll();
    else if (e.target === $("q")) $("q").blur();
  }
  if (e.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) {
    e.preventDefault();
    window.scrollTo(0, 0);
    focusSearch();
  }
});
// Keep a shared query in the fragment so the host never receives it.
// Saved items and searches within them stay in this browser.
function writeSearchLink() {
  if (location.protocol === "file:") return;
  const hash = location.hash;
  if (
    hash &&
    !/^#(?:(q|open|rank)=|map(?:=|&|$))/.test(hash) &&
    !(
      hash === "#index" &&
      (state.map ||
        state.q ||
        state.openSource ||
        state.sort === "daily" ||
        (state.sort === "visits" && state.dir === 1))
    )
  )
    return;
  const params = new URLSearchParams();
  if (state.q) params.set("q", state.q);
  if (state.openSource) params.set("open", "1");
  if (state.sort === "daily" || ((state.q.trim() || state.dir === 1) && state.sort === "visits")) {
    params.set("rank", state.sort === "daily" ? "trending" : "visits");
    if (state.dir === 1) params.set("asc", "1");
  }
  const parts = [];
  if (state.map) parts.push("map" + (state.placeId ? "=" + encodeURIComponent(state.placeId) : ""));
  if (params.toString()) parts.push(params.toString());
  const next = parts.length && !state.saved ? "#" + parts.join("&") : "";
  if (hash === next) return;
  // Some browsers throttle history updates while typing. Search still works.
  try {
    history.replaceState(null, "", location.pathname + location.search + next);
  } catch {}
}

function readSearchLink() {
  if (!/^#(?:(q|open|rank)=|map(?:=|&|$))/.test(location.hash) && location.hash) return;
  const params = new URLSearchParams(location.hash.slice(1));
  const q = (params.get("q") || "").slice(0, 512);
  state = {
    ...defaults,
    view: state.view,
    q,
    map: params.has("map"),
    placeId: params.get("map") || "",
    openSource: params.get("open") === "1",
    sort:
      params.get("rank") === "trending"
        ? "daily"
        : params.get("rank") === "visits"
          ? "visits"
          : q.trim()
            ? "relevance"
            : "visits",
  };
  if (["visits", "daily"].includes(state.sort) && params.get("asc") === "1") state.dir = 1;
  if ($("dialog").open) $("dialog").close();
  setFilterPanel(false);
  sync();
  window.scrollTo(0, 0);
}

$("asOf").dateTime = date;
$("asOf").textContent = shown(date);
sortTypes.daily[1] = shown(date).split(",")[0];
choices();
function launchLink() {
  if (location.hash !== "#play") return false;
  history.replaceState(null, "", location.pathname + location.search);
  if ($("dialog").open) $("dialog").close();
  if (player.available) player.start();
  return true;
}
window.addEventListener("hashchange", () => {
  if (!launchLink()) readSearchLink();
});
if (/^#(?:(q|open|rank)=|map(?:=|&|$))/.test(location.hash)) readSearchLink();
else {
  sync();
  launchLink();
}
