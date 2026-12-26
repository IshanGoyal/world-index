# Tab Tourist player

Serve the repository root with a static HTTP server and open `/`. The detailed catalog and map are at `/catalog.html`. Links to `/play/` redirect to the homepage.

The player chooses one of five [reviewed builds](../TOUR.md) at random. A shared link like [Madrid](./#world=578a079f09ec) starts at that world. Once inside a game, press Tab to advance or Shift+Tab to retrace your visits. In Under the Street, X toggles X-ray. Changing worlds restarts the game.

Click the running tab or press Escape to browse the full directory. The current game stays mounted in its own view. Resume, Escape and the logo take you back. Games can continue running while you browse. In search, Tab accepts the gray completion. Up and Down move between matches, Enter opens the selection and Escape returns to the world. The pink play symbol launches here. A diagonal arrow opens the original. **Play here** filters the directory to the in-page rotation.

The passport records successful starts on this browser only. Clear stamps from the passport. Share uses a link to the selected world on HTTP(S). When running a downloaded HTML file it shares the creator’s URL so a local path stays private.

## Verification

Run `node --test tests/index.cjs tests/player.cjs tests/travel.cjs`. With Playwright and Chromium installed, serve the repository root on 127.0.0.1 port 8023 and run `node tests/play-browser.cjs`. The browser check requires internet access for the pinned game files. `performance.getEntriesByName("world-ready")` reports the latest time to ready for this page, including download and initialization. Production sends coarse event counts and startup duration buckets to the [existing telemetry collector](../OPERATIONS.md). Searches and passport history stay local.

## Artwork

The logo and icon come from the [approved design](../docs/design/). The directory uses existing catalog images and the following smaller WebP thumbnails from the games’ repositories. The thumbnails fit the card area. The first two are licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

- [Under the Street](https://underthestreetsf.com/) by Jared Friedman, © 2026. [Poster](https://github.com/snowmaker/under-the-street/blob/a8bfd728ce18a61726455ac066bbdab09cd51c81/media/poster.jpg).
- [Cargo Ship Crane Operator](https://cargocraneoperator.com/) by Jared Friedman, © 2026. [Poster](https://github.com/snowmaker/cargo-crane-operator/blob/46200dbe5c43427e8b366e7fe9eacf3779ebcd76/media/poster.jpg).
- [Roadster Thrust](https://github.com/josemingorance/roadster-thrust/blob/883c945be82dd6646456d1fab8532ccd1c35237f/docs/screenshots/hero.jpg) by josemingorance.
- [Night Patrol](https://github.com/linxichen/sdu-night-patrol/blob/c5b28da63e86dee634e307f328340d35e6268fd2/docs/nathan-road.jpg) by Linxi Chen.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The [tour credits](../TOUR.md) include code licenses and asset notices.

### Additional directory credits

The directory uses small crops of creator screenshots, game captures and promotional artwork. These are still images, distinct from authorization to run a game. The game links, original credits and artwork terms remain with their authors.

- [Slop San Francisco](https://github.com/unable12/slop-sanfrancisco/blob/bdd5d37ed5f5cbb93402e677044f49e498b267e2/assets/og-waymo.jpg) by @unable0_.
- [EUC Thrills SF](https://github.com/VibezZzCoder/euc-sanfrancisco/blob/80dcba7f8507b9970975aa30e86daadeb6eb2325/screenshots/golden-gate-night.webp) by VibezZzCoder.
- [Cable Car Driver](https://github.com/snowmaker/grip-school/blob/c06633712730102292b171cd53f78c47ededa55e/media/poster.jpg) by Jared Friedman (© 2026 Jared Friedman, CC BY 4.0, Grip School made with Astra).
- [Bay Pilot](https://github.com/snowmaker/bay-pilot/blob/a963fc57c41d5c1d07d0e5964e92f53553031fe1/media/screenshot.jpg) by Jared Friedman (© 2026 Jared Friedman, CC BY 4.0).
- [Road Zipper: Golden Gate Bridge](https://github.com/snowmaker/road-zipper/blob/939afb99ad40b621e6339bdba4e8a67ffbaa0ea0/media/screenshot.jpg) by Jared Friedman (© 2026 Jared Friedman, CC BY 4.0).
- [San Francisco Parking Simulator](https://github.com/katherinebernstein/san-francisco-parking-simulator/blob/7b7219ce65ec828bc7b86ec7f331775a4b8dc339/concepts/gameplay/01.jpg) by Katherine Bernstein.
- [Founder Simulator SF](https://github.com/SimonSaysGiveMeSmile/gtasf.lol/blob/594ed99e0dfe51c4a90d7e73d4df2e39d6edffc8/public/og.png) by Simon Tian.
- [San Francisco World's Fair 1915](https://astra-games.ycombinator.com/g/san-francisco-world-s-fair-1915-y/card.png?v=893a73089c31a7cb) by Jared Friedman. Render from the Astra Games share card.
- [NEFU Campus Explorer](https://github.com/mwth666/nefu-campus-explorer/blob/a82d82b9c3828b111ec33c560c84d3c1a4b4d946/dist/index.html) by mwth666.
- [Last Human Driver](https://majilesh.github.io/last-human-driver/) by Majiilessh M P.
- [Sweep SF](https://github.com/aigameshq/awesome-astra-games/blob/81add0e0325396849a9c572b5b1b6cc704074787/docs/shots/sweep-sf.webp) by Nicolas Grenié. Opening view via Awesome Astra Games.
- [San Francisco: The Game](https://zadely.com/covers/san-francisco-the-game.webp) by Thijs Simonian. Cover from Zadely.

### Coverage checks

Keep unillustrated entries available by title, place and creator. A card only receives an image once its local file has decoded. A broken or undersized image moves the entry into the compact list. External launches retain their diagonal arrow.

For an in-player addition, use Node with Playwright and a local server on port 8023. Run `node tests/capture-playable.cjs` to produce candidates for the missing games. Inspect the actual scene and attribution before adding its WebP to `play/art/` and its ID to `play/art.js`. Reject loading screens, unrelated art, errors and blank renders.

Run `node --test tests/art.cjs` for local coverage. Desktop and touch tests verify decoded images and unique IDs in the full directory, the San Francisco search, all playable worlds, and a simulated missing file.
