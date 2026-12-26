"use strict";

// The local Natural Earth outline and all pins share the same projection.
// The bounds frame the inhabited continents, with no antimeridian wrap.
const CoverageMap = (() => {
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const project = (p) => [(p.lon + 180) / 360, (84 - p.lat) / 146];
  const colors = ["#b3a2ff", "#ff92c4", "#ff6f85", "#ff8a4b", "#ffe282"];
  const heat = (n) => colors[n >= 9 ? 4 : n >= 5 ? 3 : n >= 3 ? 2 : n >= 2 ? 1 : 0];
  const legend = (n) => (n === 1 ? "1 world" : n + " worlds");

  function create({ $, icon, esc, mapEntry, onPick }) {
    const canvas = $("planet"),
      list = $("mapItems"),
      focus = $("mapFocus");
    const ctx = canvas.getContext?.("2d");
    let places = [],
      unmapped = [],
      selected = "",
      hover = "",
      points = [],
      labels = [],
      drag;
    let zoom = 1,
      cx = 0.5,
      cy = 0.5,
      w = 0,
      h = 0,
      scheduled = false;
    const land = ctx ? new Image() : null;
    function drawSoon() {
      if (!ctx || scheduled || $("worldMap").hidden) return;
      scheduled = true;
      requestAnimationFrame(() => {
        scheduled = false;
        draw();
      });
    }
    function center(x, y) {
      const margin = 0.5 / zoom;
      cx = clamp(x, margin, 1 - margin);
      cy = clamp(y, margin, 1 - margin);
    }
    function reset() {
      zoom = 1;
      center(0.5, 0.5);
      hover = "";
      drawSoon();
    }
    function resize(factor, x = w / 2, y = h / 2) {
      if (!w || !h) return;
      const old = zoom;
      zoom = clamp(zoom * factor, 1, 12);
      center(cx + (x / w - 0.5) * (1 / old - 1 / zoom), cy + (y / h - 0.5) * (1 / old - 1 / zoom));
      hover = "";
      drawSoon();
    }
    function draw() {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      if (!w || !h) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.round(w * dpr),
        height = Math.round(h * dpr);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const X = (u) => w * (0.5 + (u - cx) * zoom),
        Y = (v) => h * (0.5 + (v - cy) * zoom);
      if (land.naturalWidth) ctx.drawImage(land, X(0), Y(0), w * zoom, h * zoom);
      ctx.beginPath();
      const interval = zoom > 5 ? 5 : zoom > 2 ? 10 : 30;
      for (let n = -180; n < 180; n += interval) {
        const x = X((180 + n) / 360),
          y = Y((84 - n) / 146);
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.strokeStyle = "rgba(177,167,240,.08)";
      ctx.lineWidth = 1;
      ctx.stroke();

      const unit = clamp(w / 900, 0.64, 1.2);
      points = places
        .map((p) => {
          const [u, v] = project(p);
          const n = p.worlds.length;
          return { p, n, x: X(u), y: Y(v), r: unit * (1.3 + 1.38 * Math.sqrt(n)), color: heat(n) };
        })
        .filter((pt) => pt.x >= -15 && pt.x <= w + 15 && pt.y >= -15 && pt.y <= h + 15);
      // Overlapping glows reveal regional clusters. The solid center and
      // the directory always show the count for the individual place.
      ctx.globalCompositeOperation = "lighter";
      for (const { x, y, r, n, color } of points) {
        const radius = r * (n > 2 ? 6.4 : 5.2);
        const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
        glow.addColorStop(0, color + "b3");
        glow.addColorStop(0.34, color + (n > 2 ? "55" : "33"));
        glow.addColorStop(1, color + "00");
        ctx.fillStyle = glow;
        ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
      }
      ctx.globalCompositeOperation = "source-over";
      for (let i = points.length - 1; i >= 0; i--) {
        const { x, y, r, p, color } = points[i];
        ctx.beginPath();
        ctx.arc(x, y, r, 0, 2 * Math.PI);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.strokeStyle = "#14112488";
        ctx.stroke();
        if (p.id === hover || p.id === selected) {
          ctx.beginPath();
          ctx.arc(x, y, r + 4, 0, 2 * Math.PI);
          ctx.strokeStyle = "#fff";
          ctx.lineWidth = 1.7;
          ctx.stroke();
          ctx.lineWidth = 1;
        }
      }
      labels = [];
      const controlsOverlap = canvas.offsetHeight === canvas.parentElement.clientHeight;
      const highlight = hover || selected;
      const priority = points.find((pt) => pt.p.id === highlight);
      if (priority) label(priority, true, controlsOverlap);
      for (const pt of points) {
        if (labels.length >= (w < 500 ? 2 : w < 780 ? 4 : 7)) break;
        if (pt !== priority && (pt.n >= 3 || points.length <= 8 || zoom > 1))
          label(pt, false, controlsOverlap);
      }
      $("zoomIn").disabled = zoom >= 12;
      $("zoomOut").disabled = $("zoomHome").disabled = zoom <= 1;
      canvas.classList.toggle("zoomed", zoom > 1);
    }

    // Place labels into open water or empty land before covering another pin.
    function label({ x, y, p, n, r, color }, active, controlsOverlap) {
      const small = w < 520;
      const name =
        small && !active
          ? { "San Francisco": "SF", "New York City": "NYC" }[p.name] || p.name
          : p.name;
      const value = name + "  " + n;
      ctx.font = `600 ${small ? 11 : 12}px system-ui, sans-serif`;
      const a = Math.ceil(ctx.measureText(value).width) + 16,
        b = small ? 22 : 25;
      const gap = r + 9;
      const candidates = [
        [-a / 2, gap],
        [-a / 2, -b - gap],
        [gap, -b / 2],
        [-gap - a, -b / 2],
        [gap, gap],
        [-a - gap, -b - gap],
        [gap, -b - gap],
        [-gap - a, gap],
      ];
      let best = null,
        score = Infinity;
      for (const [dx, dy] of candidates) {
        const l = clamp(x + dx, 4, w - a - 4),
          t = clamp(y + dy, 5, h - b - 4);
        if (
          labels.some(
            (k) => l < k.l + k.a + 5 && l + a + 5 > k.l && t < k.t + k.b + 4 && t + b + 4 > k.t,
          )
        )
          continue;
        if (controlsOverlap && ((l + a > w - 55 && t + b > h - 144) || (l < 135 && t + b > h - 47)))
          continue;
        const cost = points.reduce(
          (s, pt) =>
            s + (pt.x > l - 3 && pt.x < l + a + 3 && pt.y > t - 3 && pt.y < t + b + 3 ? pt.n : 0),
          0,
        );
        if (cost < score) {
          score = cost;
          best = { l, t, a, b, p };
        }
      }
      if (!best || (!active && score > 1)) return;
      labels.push(best);
      const { l, t } = best;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(clamp(x, l + 4, l + a - 4), clamp(y, t + 3, t + b - 3));
      ctx.strokeStyle = color + "aa";
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(l, t, a, b, 7);
      ctx.fillStyle = active ? "#312542" : "#10101aef";
      ctx.fill();
      ctx.strokeStyle = active ? color : "#ffffff2b";
      ctx.stroke();
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#fff";
      ctx.fillText(name, l + 8, t + b / 2);
      ctx.fillStyle = color;
      ctx.fillText(String(n), l + a - 8 - ctx.measureText(String(n)).width, t + b / 2);
    }

    function panel() {
      const match = places.find((p) => p.id === selected);
      const rows = match?.worlds || (selected === "other" && unmapped.length ? unmapped : null);
      $("unplaced").hidden = !unmapped.length;
      $("unplaced").textContent = unmapped.length + " unmapped";
      if (rows) {
        focus.innerHTML = `<button id="mapBack" type="button" data-place="" aria-label="All places" title="All places">${icon("prev")}</button>
          <div><h3>${esc(match?.name || "Unmapped")}</h3><small>${match ? esc(match.country) + " · " : ""}${legend(rows.length)}</small></div>`;
        list.innerHTML =
          (match ? "" : '<p class="mapNote">These worlds have no single confirmed location.</p>') +
          rows.map(mapEntry).join("");
      } else {
        selected = "";
        focus.innerHTML = "<h3>Places</h3><small>Worlds</small>";
        list.innerHTML =
          places
            .map(({ id, name, country, worlds }) => {
              const n = worlds.length;
              return `<button class="mapCity" type="button" data-place="${esc(id)}" title="${esc(name)}, ${esc(country)}" aria-label="${esc(name)}, ${esc(country)}, ${legend(n)}"><span>${esc(name)}</span><i style="--count:${(n / places[0].worlds.length) * 100}%;--color:${heat(n)}"></i><b>${n}</b></button>`;
            })
            .join("") || '<p class="mapNote">No mapped places match these results.</p>';
      }
      list.scrollTop = 0;
    }
    function pick(id, keyboard = false) {
      const previous = selected;
      selected = id;
      hover = "";
      const place = places.find((p) => p.id === id);
      if (place && zoom > 1) center(...project(place));
      panel();
      if (keyboard) {
        const button = selected ? $("mapBack") : list.querySelector(`[data-place="${previous}"]`);
        (button || $("unplaced")).focus({ preventScroll: true });
        button?.scrollIntoView({ block: "nearest" });
      }
      drawSoon();
      onPick(selected);
    }
    function update(rows, id) {
      const data = WorldPlaces.groups(rows);
      if (places.length !== data.places.length || (!selected && id)) reset();
      hover = "";
      places = data.places;
      unmapped = data.unmapped;
      selected = id;
      $("mapTotals").textContent =
        `${rows.length - unmapped.length} of ${legend(rows.length)} mapped · ${places.length} ${places.length === 1 ? "place" : "places"}`;
      panel();
      drawSoon();
      return selected;
    }
    function hit(x, y) {
      const badge = labels.find((k) => x >= k.l && x <= k.l + k.a && y >= k.t && y <= k.t + k.b);
      if (badge) return badge.p.id;
      let choice = "",
        min = Infinity;
      for (const pt of points) {
        const dist = Math.hypot(x - pt.x, y - pt.y);
        if (dist > Math.max(12, pt.r + 6)) continue;
        const d = Math.max(0, dist - pt.r);
        if (d < min) {
          choice = pt.p.id;
          min = d;
        }
      }
      return choice;
    }
    if (land) {
      land.onload = drawSoon;
      land.src = "assets/continents.svg";
      new ResizeObserver(drawSoon).observe(canvas);
    }
    $("mapControls").onpointerdown = (e) => e.stopPropagation();
    $("zoomIn").onclick = () => {
      const target = places.find((p) => p.id === selected);
      resize(2);
      if (target) center(...project(target));
    };
    $("zoomOut").onclick = () => resize(0.5);
    $("zoomHome").onclick = reset;
    $("unplaced").onclick = (e) => pick("other", !e.detail);
    $("worldMap").addEventListener("click", (e) => {
      const item = e.target.closest("[data-place]");
      if (item) pick(item.dataset.place, !e.detail);
    });
    list.onpointerover = (e) => {
      hover = e.target.closest("[data-place]")?.dataset.place || "";
      drawSoon();
    };
    canvas.onpointerleave = list.onpointerleave = () => {
      hover = "";
      drawSoon();
    };
    canvas.onpointerdown = (e) => {
      if (e.button !== 0 || !e.isPrimary) return;
      canvas.setPointerCapture(e.pointerId);
      drag = { x: e.offsetX, y: e.offsetY, cx, cy, moved: false };
    };
    canvas.onpointermove = (e) => {
      if (drag && e.isPrimary) {
        const dx = e.offsetX - drag.x,
          dy = e.offsetY - drag.y;
        if (Math.hypot(dx, dy) > 5) drag.moved = true;
        if (drag.moved && zoom > 1) {
          center(drag.cx - dx / (w * zoom), drag.cy - dy / (h * zoom));
          drawSoon();
        }
        return;
      }
      if (e.pointerType === "touch") return;
      const id = hit(e.offsetX, e.offsetY);
      if (id !== hover) {
        hover = id;
        canvas.style.cursor = id ? "pointer" : "";
        drawSoon();
      }
    };
    canvas.onpointercancel = () => {
      drag = null;
    };
    canvas.onpointerup = (e) => {
      if (!drag || !e.isPrimary) return;
      const { moved } = drag;
      drag = null;
      if (!moved) pick(hit(e.offsetX, e.offsetY));
      canvas.style.cursor = "";
    };
    canvas.ondblclick = (e) => resize(2, e.offsetX, e.offsetY);
    return { update, pick, reset };
  }
  return { create, heat, project };
})();
if (typeof module !== "undefined" && module.exports) module.exports = CoverageMap;
