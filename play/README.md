# Tab Tourist player preview

Serve the repository root with a static HTTP server and open `/play/`. This is a separate entry point. The main directory and its keyboard behavior remain available at `/`.

The player chooses one of five [reviewed builds](../TOUR.md) at random. A shared link like [Madrid](./#world=578a079f09ec) starts at that world. Once inside a game, press Tab to advance or Shift+Tab to retrace your visits. In Under the Street, X toggles X-ray. Changing worlds restarts the game.

Click the running tab or press Escape to explore all indexed worlds. The current frame remains mounted. In search, Tab accepts the gray completion. Up and Down move between matches, Enter opens the selection and Escape returns to the world. The pink play symbol launches here. A diagonal arrow opens the original. **Play here** filters the directory to the in-page rotation.

The passport records successful starts on this browser only. Clear stamps from the passport. Share uses a link to the selected world on HTTP(S). When running a downloaded HTML file it shares the creator’s URL so a local path stays private.

## Verification

Run `node --test tests/index.cjs tests/player.cjs tests/travel.cjs`. With Playwright and Chromium installed, serve the repository root on 127.0.0.1 port 8023 and run `node tests/play-browser.cjs`. The browser check requires internet access for the pinned game files. `performance.getEntriesByName("world-ready")` reports the latest time to ready for this page, including download and initialization. No tracking events leave the player.

## Artwork

The logo and icon come from the [approved design](../docs/design/). The directory uses existing catalog images and the following smaller WebP thumbnails from the games’ repositories. The thumbnails fit the card area. The first two are licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

- [Under the Street](https://underthestreetsf.com/) by Jared Friedman, © 2026. [Poster](https://github.com/snowmaker/under-the-street/blob/a8bfd728ce18a61726455ac066bbdab09cd51c81/media/poster.jpg).
- [Cargo Ship Crane Operator](https://cargocraneoperator.com/) by Jared Friedman, © 2026. [Poster](https://github.com/snowmaker/cargo-crane-operator/blob/46200dbe5c43427e8b366e7fe9eacf3779ebcd76/media/poster.jpg).
- [Roadster Thrust](https://github.com/josemingorance/roadster-thrust/blob/883c945be82dd6646456d1fab8532ccd1c35237f/docs/screenshots/hero.jpg) by josemingorance.
- [Night Patrol](https://github.com/linxichen/sdu-night-patrol/blob/c5b28da63e86dee634e307f328340d35e6268fd2/docs/nathan-road.jpg) by Linxi Chen.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The [tour credits](../TOUR.md) include code licenses and asset notices.
