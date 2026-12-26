# Release history

## 0.5.0 · December 25, 2026

- [Explore the map](https://tabtourist.com/#map). Browse 231 worlds across 160 places. Select a hotspot to see its worlds or share a link to the place. The remaining 26 worlds are in the unmapped list.
- [Start a tour](https://tabtourist.com/#play) at a random stop. A new tour in the same tab avoids the last game. Pick a game by name to start there.

## 0.4.0 · December 25, 2026

[Play the tour](https://world-index-seven.vercel.app/#play). Press Tab after a jump in Madrid and land in the crane cab in Oakland.

- Switch between five games in one tab. Press Escape to return to the index or use the buttons on a phone. Leaving a world resets the game.
- Start in Madrid, Oakland, Harbin, San Francisco or Hong Kong from a game’s info panel. [See sources, credits and changes](TOUR.md).
- Use the arrows or swipe to browse 32 previews. All 257 listings still link to the original sites.
- Stop old games and downloads on a skip. Check each file against the reviewed Git revision before opening it. If a world won’t load, retry, skip or open the original.

## 0.3.0 · December 25, 2026

World Index is now **Tab Tourist**. Your bookmarks still work on the same site.

- Tour 32 worlds with real screenshots. Press Tab to advance and Enter to open one in a separate tab. Press Escape to resume keyboard navigation. On mobile, swipe or use Next world.
- Compare [Most visited](https://world-index-seven.vercel.app/) and [Trending](https://world-index-seven.vercel.app/#rank=trending). Both use Neon Gamewall clicks, cumulative and on the snapshot date respectively. Other sorts are under Filters.
- Keep all 257 listings searchable. The tour includes only entries with screenshots. The rankings cover 24 entries with comparable click data.


## 0.2.0 · December 25, 2026

- Show the public record for every world. The current index keeps 257 of the original 577 listings. [Review the criteria](SOURCES.md).
- [Browse 102 open-source worlds](https://world-index-seven.vercel.app/#open=1). Each links to the project and its code license.
- Search by name, activity, place, creator or URL. Try [london biek](https://world-index-seven.vercel.app/#q=london+biek). Best match finds Boris Bikes.
- Open worlds in a new tab. Use the info button for sources, controls and measurements.

The offline suite checks 1,028 title, place, creator and game URL lookups, 274 public source links, 200 combinations of filters and sorts, every detail panel and the 32 remaining preview images. Separate search fixtures test spelling, stable ordering and filters.

## 0.1.0 · December 25, 2026

[Find a game on the Golden Gate Bridge](https://world-index-seven.vercel.app/#q=Golden+Gate+Bridge). Three worlds match. Filtering for touch support keeps Ride Around SF and Road Zipper. Bay Pilot has shorter phone missions and appears under Limited touch.

- Search 577 worlds by place, maker or activity. Copy the URL to share a search. Save a world privately in the current browser.
- Compare visits, load time, download size, ratings and device support. See the source behind each number.
- Inspect [creator credits](SOURCES.md) for 574 worlds. Three still need a source.

### What we checked

The [catalog tests](tests/index.cjs) cover 1,728 title, place and maker lookups, 180 combinations of filters and sort orders, 577 detail panels and 68 preview images.

The [browser walkthrough](tests/README.md) covered responsive layouts from 320 to 1,920 pixels, all ten sorts, filters, keyboard navigation, shared links, saved worlds across reloads, empty results, pagination and both layouts. At 900 pixels, featured cards overlapped. We fixed the grid and rechecked the surrounding breakpoints.

These browser checks used desktop and phone-sized viewports. Physical phone testing and individual gameplay across the catalog remain open.
