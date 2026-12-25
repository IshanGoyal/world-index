# Release history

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
