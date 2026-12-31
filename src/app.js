"use strict";
if (document.title === "World Catalog | Tab Tourist") document.title = "Worlds";
const $ = (id) => document.getElementById(id);
const { sortTypes, neon, vibe, value, prepare, find } = IndexEngine;
const { worlds, featured, date } = catalog;
prepare(worlds);
const byId = new Map(worlds.map((w) => [w.id, w]));
const defaults = {
  q: "", model: "", map: false, placeId: "", openSource: false,
  sort: "visits", dir: -1, view: "list",
};
let state = { ...defaults }, current;
const icons = {
  plus: '<path d="M4 12h16M12 4v16"/>',
  minus: '<path d="M4 12h16"/>',
  frame: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  next: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  prev: '<path d="M19 12H5m6 6-6-6 6-6"/>',
  spark: '<path d="M10 3c1.1 6.7 2.4 8 9 9-6.6 1-7.9 2.3-9 9-1-6.7-2.3-8-9-9 6.7-1 8-2.3 9-9Z"/><path d="M19 2v6m-3-3h6"/>',
  out: '<path d="M5 19 19 5M7 5h12v12" stroke-width="2.4"/>',
  code: '<path d="m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16"/>',
  search: '<circle cx="10.5" cy="10.5" r="7.4"/><path d="m16 16 5 5"/>',
  shuffle:
    '<path d="M3 6h2.4C11 6 13 18 18 18h3m-3-3 3 3-3 3M3 18h2.5c1.7 0 3-1.4 4.1-3M14.5 8.5C15.8 6.9 17 6 18.6 6H21m-3-3 3 3-3 3"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  grid: '<rect x="3.5" y="3.5" width="6.4" height="6.4" rx="1"/><rect x="14" y="3.5" width="6.4" height="6.4" rx="1"/><rect x="3.5" y="14" width="6.4" height="6.4" rx="1"/><rect x="14" y="14" width="6.4" height="6.4" rx="1"/>',
  list: '<path d="M3 5h2m4 0h12M3 12h2m4 0h12M3 19h2m4 0h12" stroke-width="2"/>',
  pin: '<path d="M19.5 10c0 5.5-7.5 11.2-7.5 11.2S4.5 15.5 4.5 10a7.5 7.5 0 1 1 15 0z"/><circle cx="12" cy="10" r="2.6"/>',
  play: '<path d="M7.4 4.9a1 1 0 0 1 1.5-.9l11.2 7.1a1 1 0 0 1 0 1.8L8.9 20a1 1 0 0 1-1.5-.9z" fill="currentColor" stroke="none"/>',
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
function advisory(w) {
  return w.status === "paused" ? "Temporarily unavailable" : w.contentAdvisory || "";
}
function worldLink(w) {
  return external(
    w.url,
    esc(w.name),
    `class="worldLink" aria-label="Open ${esc(w.name)} in a new tab" title="Open in a new tab"`,
  ) + (advisory(w) ? `<small class="notice">${esc(advisory(w))}</small>` : "");
}
function maker(w) {
  return `<button class="creator" data-open="${w.id}" title="Credits and sources for ${esc(w.name)}" aria-label="${esc(w.maker)}, credits for ${esc(w.name)}">${esc(w.maker)}</button>`;
}
function artwork(w) {
  const src = TourArt.path(w, featured);
  return src ? `<img class="preview" src="${src}" alt="" loading="lazy" decoding="async">` : "";
}
document.addEventListener("error", e => {
  if (e.target?.matches?.("img.preview")) e.target.remove();
}, true);
const tour = WorldTour.create(worlds, featured);
const stage = $("featured");
Travel.firstVisit();
const eligibleForTour = id => Travel.isFeatured(id, window.matchMedia?.("(pointer: coarse)").matches === true);
const player = LiveTour.create(byId, $, {
  automatic: eligibleForTour,
  preview: true,
  prepare: true,
  onChange(_world, _action, primed) {
    $("loading").classList.toggle("quick", primed);
  },
  onRoster() {
    updateRoster();
    if (state.map) render();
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
  return `<div class="mapWorld"><button class="mapAbout" data-open="${w.id}" title="${esc(w.name)}"><strong>${esc(w.name)}</strong><small>${esc(advisory(w) || w.maker)}</small></button>${open}</div>`;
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
  render();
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
function paintStop({ world: w, index, total, previous, next, caption }) {
  if (!w || stage.hidden) {
    setTourKeys(false);
    lastStop = null;
    $("preload").innerHTML = "";
    return;
  }
  $("previous").disabled = $("forward").disabled = total < 2;
  $("step").textContent =
    `${String(index + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;
  const stamp = [w.id, index, total, previous?.id, next?.id].join("/");
  if (lastStop === stamp) return;
  lastStop = stamp;
  const meta = esc(shorter(w));
  $("scene").innerHTML =
    `<div class="landscape"><img src="${tour.photo(w)}" alt="" fetchpriority="high"></div>
    <div class="stop">
      <div class="where">${icon("pin", 16)}${meta}</div>
      <h2 class="${w.name.length > 22 ? "longTitle" : ""}">${worldLink(w)}</h2>
      <p class="credit">by ${maker(w)}</p>
      <p class="blurb">${esc(caption || w.summary)}</p>
    </div>`;
  $("enter").href = w.url;
  $("enter").setAttribute("aria-label", `Enter ${w.name} in a new tab`);
  $("announce").textContent =
    `${index + 1} of ${total}. ${w.name} by ${w.maker}. ${shorter(w)}. ${caption || ""}`;
  // Both arrows can wrap. Keep only distinct adjacent local images warm.
  const connection = window.navigator?.connection;
  const warm = total > 1 && !document.hidden && !connection?.saveData &&
    !/^(slow-2g|2g|3g)$/.test(connection?.effectiveType);
  $("preload").innerHTML = warm ? [...new Set([next, previous])]
    .map(card => '<img src="' + tour.photo(card) + '" alt="" fetchpriority="low">').join("") : "";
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


function sortedHead(key) {
  const title = sortTypes[key][1];
  const active = state.sort === key;
  const direction = state.dir === 1 ? "ascending" : "descending";
  const aria = active ? ` aria-sort="${direction}"` : "";
  return `<th class="${key}" scope="col"${aria}><button type="button" data-sort="${key}" aria-label="Sort by ${title}">
    ${title}<svg class="carets" width="12" height="16" viewBox="0 0 12 16" aria-hidden="true">
      <path d="m3 6 3-3 3 3"/><path d="m3 10 3 3 3-3"/>
    </svg></button></th>`;
}
function identity(w) {
  return `<div class="world">${artwork(w)}<div class="lines">${worldLink(w)}${maker(w)}</div></div>`;
}
function listing(rows) {
  const metric = state.sort === "daily" ? "daily" : "visits";
  const heads = ["name", "place", "model", metric].map(sortedHead).join("");
  const missing = '<span class="sr" aria-label="Not reported">Not reported</span>';
  const body = rows.map(w => {
    const count = value(w, metric);
    return `<tr data-row="${w.id}">
      <td>${identity(w)}</td>
      <td class="place"><span title="${esc(locationText(w))}">${esc(w.place)}</span><small>${esc(w.modes.join(", "))}</small></td>
      <td class="model">${esc(WorldModels.label(w)) || missing}</td>
      <td class="number">${count == null ? missing : number(count)}</td>
    </tr>`;
  }).join("");
  return `<table><caption class="sr">Worlds sorted by ${esc(sortTypes[state.sort][0])}</caption><thead><tr>${heads}</tr></thead><tbody>${body}</tbody></table>`;
}
function gallery(rows) {
  return `<div class="gallery">${rows.map(w =>
    `<article class="tile" data-row="${w.id}">${artwork(w)}
      <div class="tileText">${worldLink(w)}${maker(w)}<p>${esc(w.place)}</p></div>
    </article>`).join("")}</div>`;
}
$("model").innerHTML = option("", "Any model") +
  WorldModels.filters.map(({key, label}) => option(key, label)).join("");
let displayed;
function render() {
  current = find(worlds, state);
  const { rows } = current;
  renderMap(rows);
  writeSearchLink();
  const count = rows.length;
  const selection = tour.filter(rows);
  $("openSource").setAttribute("aria-pressed", String(state.openSource));
  $("model").value = state.model;
  $("modelLabel").textContent = WorldModels.filters.find(f => f.key === state.model)?.label || "";
  $("model").title = $("modelLabel").textContent || "Filter by model";
  $("correction").hidden = !current.correction;
  $("correction").textContent = current.correction ? `Matching “${current.correction}”` : "";
  $("featured").hidden = !!(state.map || state.q.trim() || !selection.total);
  paintStop(selection);
  $("count").textContent = number(count);
  $("noun").textContent = count === 1 ? "world" : "worlds";
  $("clear").hidden = !state.q;
  $("shortcut").hidden = !!state.q;
  $("random").disabled = !rows.some(w => !advisory(w) && eligibleForTour(w.id));
  $("top").hidden = count <= 12;
  for (const view of ["list", "grid"]) $(view).setAttribute("aria-pressed", String(state.view === view));
  // Keep the current DOM, decoded images and focus when map navigation
  // or a filter refinement leaves every row and sort header unchanged.
  const layout = [state.view, state.sort, state.dir].join("/");
  if (displayed?.layout === layout && displayed.rows.length === count &&
      rows.every((world, i) => world === displayed.rows[i])) return;
  displayed = {layout, rows};
  $("results").innerHTML = count ? (state.view === "grid" ? gallery(rows) : listing(rows))
    : '<div class="empty"><h2>No matches</h2><button class="text-btn" id="recover">See all worlds</button></div>';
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
          ["Visits on " + shown(date), n.visitsToday == null ? null : number(n.visitsToday)],
          [
            "Rating",
            n.rating
              ? `${n.rating.toFixed(1)} / 5 from ${n.votes} ${n.votes === 1 ? "vote" : "votes"}`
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
      { repo: "Project repository", post: "Creator post", showcase: sourceName(w.evidence.url), directory: "Roam Here listing" }[
        w.evidence.kind
      ],
    ],
  ];
  if (w.repo && w.repo !== w.evidence.url) proof.push([w.repo, "Project repository"]);
  if (w.post && w.post !== w.evidence.url) proof.push([w.post, "Creator post"]);
  for (const url of w.creatorPosts || []) {
    const handle = /^https:\/\/x\.com\/(\w+)\/status\/\d{14,21}$/.exec(url)?.[1];
    if (handle && !proof.some(([link]) => link === url)) proof.push([url, "@" + handle + " on X"]);
  }
  const toolCount = WorldModels.inferred(w).length;
  const creditLabel = !toolCount ? "Model credit" : toolCount === WorldModels.keys(w).length ? "Tool credit" : "Build credit";
  for (const modelSource of WorldModels.sources(w)) {
    const existing = proof.find(([url]) => url === modelSource);
    if (existing) existing[1] += " (" + creditLabel.toLowerCase() + ")";
    else {
      const commit = modelSource.match(/\/commit\/([0-9a-f]{40})$/);
      proof.push([modelSource, commit ? creditLabel + " (" + commit[1].slice(0, 7) + ")" : creditLabel]);
    }
  }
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
    ["Activity", [...w.modes, ...(w.multi ? ["Multiplayer"] : [])].join(", ")],
    [
      "Device",
      { touch: "Touch supported", limited: "Limited touch support", desktop: "Desktop only" }[
        w.phone
      ] || "Unreported",
    ],
    typeof w.modelCredit === "object" && w.modelCredit
      ? ["Models and tools", WorldModels.label(w)]
      : [w.modelCredit === "content" ? "Content only" : w.modelCredit === "reported" ? "Reported by a third party" :
        WorldModels.label(w) ? "Built with" : "Development notes", w.model],
    ...(w.modelNote ? [["Contribution", w.modelNote]] : []),
    ...WorldModels.inferred(w).map(key => ["Model filter",
      WorldModels.tool(w, key) + " is grouped under " + WorldModels.filters.find(f => f.key === key).label + ". The model was not specified."]),
  ];
  const hasCover = !!TourArt.path(w,featured);
  openPanel(`${hasCover ? `<div class="cover">${artwork(w)}</div>` : ""}<div class="body ${hasCover ? "" : "noPic"}"><h2 id="panelTitle">${esc(w.name)}</h2><p class="by">${esc(w.maker || "Creator unconfirmed")}</p>
 ${advisory(w) ? `<p class="warning">${esc(advisory(w))}</p>` : ""}
 <div class="cta">${play(w, "mainPlay", w.unconfirmed || w.interstitial || w.status === "paused" ? "Open link" : "Play world")}</div>
 ${player.has(w.id) ? `<button type="button" data-live="${w.id}" class="launchLive">${icon("play", 15)} Play here in the tour</button>` : ""}
 <section class="proof"><h3>${w.license ? "Open source" : "Public source"}</h3><div class="linkList">${proofLinks}</div>${w.license ? '<p class="note">Applies to code. Assets and map data may have separate terms.</p>' : ""}</section>
 ${avail ? `<p class="warning">${avail}</p>` : ""}
 ${w.summary ? `<p class="summary">${esc(w.summary)}</p>` : ""}
 ${fields(about)}
 ${w.controls ? `<section><h3>Controls</h3><p>${esc(w.controls.replaceAll(" · ", ", "))}</p></section>` : ""}
 ${sections.join("")}${!sections.length ? '<section><p class="note">No comparable usage data reported.</p></section>' : ""}
 ${links ? `<section><h3>More sources</h3><div class="linkList">${links}</div></section>` : ""}</div>`);
}
function methodology() {
  const coverage = (k) => worlds.filter((w) => value(w, k) != null).length;
  openPanel(`<div class="body noPic about"><h2 id="panelTitle">About the rankings</h2><p class="by">${worlds.length} worlds as of ${shown(date)}</p>
 <section><h3>Credits</h3><p>Choose a creator’s name for project links, controls and sources. The model filter groups Codex under GPT and Claude Code under Claude. When only a tool is documented, the listing shows its name. A project can credit more than one model. “Content only” marks work on assets or world data. “Reported” marks a credit from a third party.</p></section>
 <section><h3>Visits <span>${coverage("visits")} worlds</span></h3><p>${external("https://neongamewall.com/", "Neon Gamewall")} reports clicks on its arcade. Daily counts cover the snapshot date. Blank cells indicate unreported figures or models. Missing values stay at the bottom in either sort direction.</p></section>
 <section><h3>Open source <span>${worlds.filter((w) => w.license).length} worlds</span></h3><p>This filter requires an explicit open-source license for the code. Each qualifying world links to its repository and license. Art, maps and other assets can have different terms.</p></section>
 <section><h3>Creator credits</h3><p>A credit can name a person, handle or team. We check the public link for the project. We haven’t independently verified every contributor or played every world. Built with shows the reported development tool.</p></section>
 <section><h3>World coverage</h3><p>The map counts worlds by setting. Nearby dots can overlap. Select a place for its exact count. City centers are approximate. Games without a clear location are listed separately. Map data from Natural Earth.</p></section>
 <section><h3>Privacy</h3><p>We use Vercel to measure visits, search result counts, world opens and game load outcomes. A sample of visits also measures page performance. To count active browsers, we store a random ID locally and send it to igoyal.ai on interaction, at most once per UTC hour. Search text stays in your browser. We skip these analytics when Global Privacy Control or Do Not Track is enabled.</p></section>
 <section><h3>Directory</h3><p>${player.available ? "Press Tab or tap Play tour to play here. Tab goes forward. Shift + Tab goes back. Escape takes you back. Leaving a game resets it." : "The live tour is paused. You can still visit the original sites."} Swipe or use the arrows to browse 32 featured previews. Open world and links in the index go to the original sites in new tabs. Creators and publishers retain rights to their screenshots. Availability, cost and device support may change.</p></section></div>`);
}
function sync() {
  cancelSearchReport();
  $("q").value = state.q;
  render();
}
function resetAll() {
  state = { ...defaults, view: state.view };
  sync();
  window.scrollTo({ top: 0, behavior: "instant" });
  paintStop(tour.filter(current.rows, true));
}
function selectSort(key, header = false) {
  if (state.sort === key && header) state.dir *= -1;
  else {
    state.sort = key;
    state.dir = sortTypes[key][2];
  }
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
let pendingSearch;
function cancelSearchReport() {
  clearTimeout(pendingSearch);
  pendingSearch = undefined;
}
function reportSearch() {
  if (pendingSearch === undefined) return;
  cancelSearchReport();
  if (state.q.trim())
    window.TourStats?.search(current.rows.length, !!current.correction);
}
function changeQuery(text) {
  const wasSearching = !!state.q.trim();
  state.placeId = "";
  state.q = text;
  if (!wasSearching && text.trim()) selectSort("relevance");
  else if (!text.trim() && state.sort === "relevance") selectSort("visits");
  else render();
  cancelSearchReport();
  if (window.TourStats && text.trim())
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
$("random").onclick = () => {
  const keys = current.rows.filter(w => !advisory(w) && eligibleForTour(w.id));
  if (keys.length) detail(keys[Math.floor(Math.random() * keys.length)]);
};
$("model").onchange = (event) => {
  state.model = event.target.value;
  render();
};
for (const view of ["list", "grid"])
  $(view).onclick = () => {
    state.view = view;
    render();
  };
$("top").onclick = () => $("index").scrollIntoView({ block: "start" });
$("method").onclick = methodology;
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
    if (d.open) detail(byId.get(d.open));
    if (d.live && player.has(d.live)) {
      $("dialog").close();
      player.start(d.live);
    }
    if (d.sort) {
      selectSort(d.sort, true);
      document.querySelector(`[data-sort="${d.sort}"]`)?.focus({ preventScroll: true });
    }
    if (trigger.id === "recover") {
      resetAll();
      focusSearch();
    }
    return;
  }
  const row = e.target.closest("[data-row]");
  if (row && !window.getSelection()?.toString()) row.querySelector(".worldLink")?.click();
});
document.addEventListener("keydown", (e) => {
  if (composing(e)) return;
  if ($("dialog").open || e.metaKey || e.ctrlKey || e.altKey) return;
  if ($("player").open) {
    if (e.key === "Tab" && e.target !== $("liveNext") && e.target.closest?.("button, a")) return;
    return player.keydown(e);
  }
  if (tourShortcut(e)) return;
  if (e.key === "Escape") {
    if (state.q) {
      e.preventDefault();
      clearQuery();
    } else if (state.map) {
      e.preventDefault();
      // Rebuilds replace the focused place controls. Return to the city when
      // leaving a detail, but keep focus in search if Escape was pressed there.
      if (state.placeId) mapView.pick("", !!e.target.closest?.("#mapFocus, #mapItems, #unplaced"));
      else toggleMap();
    } else if (e.target === $("q")) $("q").blur();
  }
  if (e.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) {
    e.preventDefault();
    window.scrollTo(0, 0);
    focusSearch();
  }
});
// Keep a shared query in the fragment so the host never receives it.
const searchRoute = /^#(?:(q|open|model|rank)=|map(?:=|&|$))/;
function writeSearchLink() {
  if (location.protocol === "file:") return;
  const hash = location.hash;
  if (hash && !searchRoute.test(hash) && hash !== "#index") return;
  const params = new URLSearchParams();
  if (state.q) params.set("q", state.q);
  if (state.openSource) params.set("open", "1");
  if (state.model) params.set("model", state.model);
  if (state.sort !== "relevance" && (state.sort !== "visits" || state.q.trim() || state.dir === 1)) {
    params.set("rank", state.sort === "daily" ? "trending" : state.sort);
    if (state.dir !== sortTypes[state.sort][2]) params.set("asc", state.dir === 1 ? "1" : "0");
  }
  const parts = [];
  if (state.map) parts.push("map" + (state.placeId ? "=" + encodeURIComponent(state.placeId) : ""));
  if (params.toString()) parts.push(params.toString());
  const next = parts.length ? "#" + parts.join("&") : "";
  if (hash === "#index" && !next) return;
  if (hash === next) return;
  // Some browsers throttle history updates while typing. Search still works.
  try {
    history.replaceState(null, "", location.pathname + location.search + next);
  } catch {}
}

function readSearchLink() {
  if (location.hash && !searchRoute.test(location.hash)) return;
  const params = new URLSearchParams(location.hash.slice(1));
  const q = (params.get("q") || "").slice(0, 512);
  const rank = params.get("rank");
  const sort = rank === "trending" ? "daily"
    : ["name", "place", "model", "visits"].includes(rank) ? rank : q.trim() ? "relevance" : "visits";
  state = {
    ...defaults,
    view: state.view,
    q,
    map: params.has("map"),
    placeId: params.get("map") || "",
    openSource: params.get("open") === "1",
    model: WorldModels.filters.find(f => f.key === params.get("model"))?.key || "",
    sort,
    dir: params.has("asc") ? (params.get("asc") === "1" ? 1 : -1) : sortTypes[sort][2],
  };
  if ($("dialog").open) $("dialog").close();
  sync();
  window.scrollTo(0, 0);
}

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
if (searchRoute.test(location.hash)) readSearchLink();
else {
  sync();
  launchLink();
}
