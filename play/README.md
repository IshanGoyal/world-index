# Tab Tourist player

Serve the repository root with a static HTTP server and open `/`. The detailed catalog and map are at `/catalog.html`. Links to `/play/` redirect to the homepage.

Home visits shuffle eligible openers without replacement. Harbin remains available through the tour, directory and links. The first five automatic draws defer Harbin when five alternatives are available. See the [creator integration guide](../docs/creator-integration.md) for timing signals and input checks. The browser stores the previous opener and the IDs already drawn this cycle. A shared link like [Madrid](https://tabtourist.com/roadster-thrust) starts at that world. Once inside a game, press Tab to advance, hold it for continuous jumps at up to five per second, or press Shift+Tab to retrace your visits. Release stops travel. Key repeat follows system settings. In Under the Street, X toggles X-ray. Changing worlds restarts the game.

Click the running tab or press Escape to browse the full directory. The current game stays mounted in its own view. Resume, Escape and the logo take you back. Games can continue running while you browse. In search, Tab accepts the gray completion. Up and Down move between matches, Enter opens the selection and Escape returns to the world. On phones the directory shows the touch games first. Other games follow in a separate section. Selecting the current game resumes it. Random opens a catalog original in another tab. Use Next world if a creator game captures Tab. **Touch** includes tour builds with tested touch controls and other worlds marked touch in the catalog. The map opens in a separate tab to keep your game running.

The passport records successful local starts on this browser only. A creator frame load cannot confirm gameplay and earns no stamp. Clear stamps from the passport. Share uses a link to the selected world on HTTP(S). When running a downloaded HTML file it shares the creator’s URL so a local path stays private.

## Shared links

Random trips stay at the root. Starting with a shared link makes the address bar follow the current game without adding a history entry on every switch. Old links such as #world=578a079f09ec keep working. The share button strips tracking parameters and links straight to the current world.

| Destination | Address |
| --- | --- |
| Roadster Thrust | [Madrid](https://tabtourist.com/roadster-thrust) |
| Cargo Ship Crane Operator | [Oakland](https://tabtourist.com/cargo-crane) |
| NEFU Campus Explorer | [Harbin](https://tabtourist.com/nefu-campus) |
| Under the Street | [San Francisco](https://tabtourist.com/under-the-street) |
| Night Patrol | [Hong Kong](https://tabtourist.com/night-patrol) |

Build with Node using scripts/build.cjs and serve the resulting dist directory to test the individual addresses locally. The home tab keeps its name throughout a random trip. Shared tabs use compact titles, including NEFU Campus and Cargo Crane. The full creator names and game titles stay in the directory and player. Mobile sharing sends just the URL.

The build writes one set of Open Graph and large card tags per destination into the first HTML response. The homepage and directory use the illustrated San Francisco postcard. Each game uses a 1200 × 630 JPEG from its reviewed artwork, with dimensions, alt text, creator and canonical URL. These files are only referenced from metadata. They are separate from live directory captures. When replacing a preview, use a new asset filename to distinguish the new image from previously cached copies.
 Keep new paths in play/travel.js and the route allowlists in vercel.json in sync with the verified lineup. Only the public preview image can appear on a shared card. Session images remain in memory on the visitor’s device.

## Switching worlds

The [opening five](../docs/openers.md) begin with a rotation of six quick games. Hexagonal Pipes, Catch the Cat, Spacecraft Journey, Tether, A Dark Room and Invaders each have a verified input response. Repeat home visits draw from the remaining eligible starters until all have been seen. A shared link always opens its chosen game.

The next four jumps draw from a shortlist of 19 games, including the six starters. The player varies the place, creator, primary activity and setting when possible. By the third stop it offers an explorable scene when one qualifies. When the shortlist is exhausted or five stops have been reached, the full remaining pool takes over. Skips, time spent and return visits never change the odds. The opener, reservation and Next use the reviewed desktop or touch passes in src/device-passes.js according to the primary pointer. Only the tested delivery path qualifies. Failures are quarantined for the session. If a local copy fails, open the original manually. Random uses touch-rated originals on those devices. Explicit choices, shared links and Back retain full access to approved games. The tour reserves one destination at a time and keeps one full lap of history in memory for Back, with a minimum capacity of 100 visits. Creator links use #world= followed by the approved ID. A creator can handle Tab internally, so the parent keeps Next world visible. On eligible connections the browser may preconnect to the next approved host, but no creator frame runs until that game is selected. Open Controls for instructions, retry and the original link. On a slow connection the strip shows a moving line and then “Still loading”. Only an error or an expired review opens the panel automatically. On touchscreens, desktop-only games offer **Touch games** to browse the current Play here and Touch matches. Leaving that view restores the previous directory search and filters. A frame load event only measures navigation.

After the opening five, the shuffle gives more weight to changes of activity, setting and creator. It spreads common activities across the lap. Every eligible world gets a turn before the next lap starts. In-session launch times for local games and observed errors can adjust the odds. A creator frame load never earns a speed bonus. Direct links and Back bypass the draw.

Run the [random tour checks](../tests/random-tour.md) for both input methods and the [directory tests](../tests/council-browser.cjs) for responsive layouts.

A desktop with a fine pointer and at least 960 pixels of width can prepare one extra scene. With eight or more logical processors this requires 8 GB of reported memory, or an unknown memory limit and a local launch under 1.5 seconds. With four to seven processors it requires at least 8 GB of reported memory, 600 ms of smooth animation and an idle window. The browser checks frame spacing on the host page for at most two seconds. These observations stay on the device.

A reported value below 8 GB always keeps one scene. The player can still prepare verified source text without running a second scene. When a creator is playing, preparation of the next local game waits for the visible frame to finish loading. Data saver and slow connections disable prefetch. Hiding the tab cancels unused preparation. Returning to an earlier world can reuse verified files from the bounded memory cache. It always starts a fresh game.

A prepared frame keeps its opaque origin and its own session key. No input, autoplayed game action, telemetry result or passport stamp is allowed before promotion. Preparation pauses the game's animation callbacks at its own start screen. Travel promotes the same document and a single start click releases the game loop. Switching elsewhere cancels preparation. Background errors are isolated from the active game's retry and failure counters.

When the directory opens and a local game provides readable pixels, the directory shows a 400 × 225 crop of the player's own game canvas. Only the latest decoded frame per world is kept in page memory. It is never uploaded, persisted or shared. Failed or empty reads preserve the reviewed local image. External sites never run in the directory. The [capture review](../docs/capture.md) covers external launch checks.

## Verification

Run `node --test tests/index.cjs tests/player.cjs tests/travel.cjs`. With Playwright and Chromium installed, serve the repository root on 127.0.0.1 port 8023 and run `node tests/play-browser.cjs`. The browser check requires internet access for the pinned game files. `performance.getEntriesByName("world-ready")` reports the latest time to ready for this page, including download and initialization. Production sends coarse event counts and startup duration buckets to the [existing telemetry collector](../OPERATIONS.md). Searches and passport history stay local.

Run `node tests/instant-browser.cjs` against a fresh local build on port 8023 for the browser benchmark. It emulates eligibility, checks frame identity, animation suspension, keyboard focus and stamp isolation, then exercises real controls. Report its software-renderer timings separately from visitor devices. The [eligibility checks](../docs/eligibility.md) keep source review and runtime approval separate.

For a paired cold comparison, pull requests on branches beginning with `perf/` run `tests/cold-browser.cjs` in the **Measure Tab transitions** workflow. It swaps the entry HTML and player together, alternates run order and starts fresh Chromium processes on each runner. The primary comparison measures navigation through visible controls. Each cell represents one launch with local verified files and software WebGL. A blank scene or shader failure invalidates the run. Compare several runs before drawing conclusions about a small difference.

For a predicted pin, the homepage requests one approved opener while the catalog loads. It checks eligibility and pauses again before mounting. This first transfer still counts as cold. Its total includes time from navigation, while later transitions start at the request to change games. The transfer phase includes any wait for the shell or health check before the frame mounts.

The player skips redundant title frames and postpones indexing until a search. On software WebGL, reviewed games can also reduce resolution, decorative lighting, shadows or reflections. Hardware and unidentified renderers keep the native graphics settings. All paths use the same verified game files and wait for the game's own start state.

## Artwork

The logo and runner come from the [approved design](../docs/design/). The browser icon uses a simplified vector of the tab face. The homepage illustration shows the mascot at the Golden Gate Bridge. The world share images are resized crops of the sources below and the [NEFU Campus Explorer catalog image](../SOURCES.md). The directory uses existing catalog images and the following smaller WebP thumbnails from the games’ repositories. The thumbnails fit the card area. The first two are licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

- [Under the Street](https://underthestreetsf.com/) by Jared Friedman, © 2026. [Poster](https://github.com/snowmaker/under-the-street/blob/a8bfd728ce18a61726455ac066bbdab09cd51c81/media/poster.jpg).
- [Cargo Ship Crane Operator](https://cargocraneoperator.com/) by Jared Friedman, © 2026. [Poster](https://github.com/snowmaker/cargo-crane-operator/blob/46200dbe5c43427e8b366e7fe9eacf3779ebcd76/media/poster.jpg).
- [Roadster Thrust](https://github.com/josemingorance/roadster-thrust/blob/883c945be82dd6646456d1fab8532ccd1c35237f/docs/screenshots/hero.jpg) by josemingorance.
- [Night Patrol](https://github.com/linxichen/sdu-night-patrol/blob/c5b28da63e86dee634e307f328340d35e6268fd2/docs/nathan-road.jpg) by Linxi Chen.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The [tour credits](../TOUR.md) include code licenses and asset notices.

### Gameplay previews

The gallery uses frames captured in the running [pinned builds](../TOUR.md) of Roadster Thrust, Cargo Ship Crane Operator and Under the Street. The original posters above remain the sources for their share cards. The following game scenes are cropped and resized for the gallery.

- [Ride Around Singapore](https://github.com/rajivjc/singaride/blob/main/docs/images/2026-12-23-morning-dusk-night.jpg) by Rajiv Cheriyan. First row, middle frame, Marina Bay at dusk. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). [Map and asset credits](https://github.com/rajivjc/singaride#credits).
- [Strada](https://github.com/Leonxlnx/Strada/blob/main/media/Strada.png) by Leonxlnx and Strada contributors.
- [Regolith](https://github.com/winchxyz/moon-rover/blob/main/docs/hud.jpg) by winch.
- [Operation Ironhold](https://github.com/StarKnightt/operation-ironhold/blob/main/screenshots/gameplay.jpg) by StarKnightt.
- [Presort](https://github.com/snowmaker/recycling-sorter/blob/main/media/screenshot.jpg) by Jared Friedman, © 2026, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

We captured these 480 × 270 scenes in the games linked below.

- [Fall Line](https://play-fall-line.netlify.app/) by ashlikesai.
- [Wakebreak](https://moh4696.github.io/wakebreak/) by Moh4696.
- [Tire Money](https://tire-money.vercel.app/) by Florent.
- [Vancouver Trails](https://zhiyaowen999.github.io/vancouver-trails/) by ZhiyaoWen999. Lions Gate Bridge, LidarBC. Contains information licensed under the [Open Government License – British Columbia](https://pub.data.gov.bc.ca/license/OGL-vbc2.0.pdf). [Terrain credits](https://github.com/ZhiyaoWen999/vancouver-trails#terrain-and-credits).
- [Lantern Night](https://iamtechartist.github.io/yi-peng-game/) by Techartist.

The following creator screenshots were cropped and resized for directory cards.

- [Abyssal Garden](https://github.com/Noniv/abyssal-garden/blob/a596354eff400d458bc2aeb9bdf5e0a9734b2bcf/.github/screenshots/whale-fluke.jpg) by Maksymilian Dendura.
- [INSTAR](https://github.com/SamG-Coder/instar/blob/a88453f13ce185239fd8788322b983846322cd96/docs/battle.jpg) by SamG-Coder.
- [Larsen](https://github.com/trixxlab/Larsen/blob/786903e63b957f524cc136c71a3046184e93f408/images/concert.jpg) by trixxlab, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- [Looptown](https://github.com/cxkki/looptown/blob/f08aba3c5991483354fb63021234f1cce84e85d1/screenshot.jpg) by cxkki.
- [Potkukelkka](https://github.com/timborovkov/potkukelkka/blob/4ec00d362001815c57032a01b332f52ef5c8c17f/screenshot.jpg) by Tim Borovkov.
- [Abyss Rooms](https://github.com/peter322930-wq/abyss-rooms/blob/d5d7b4830497639e40a2e997faa7f0eafea56788/docs/mooncourt-boss.png) by peter322930-wq and the Wujie Server contributors.

See [license notices](../TOUR.md) for the MIT projects.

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

### December 26 scene captures

These four 480 × 270 captures retain the games' original frames and on-screen credits. All four use map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), licensed under the [ODbL](https://opendatacommons.org/licenses/odbl/1-0/).

- [Slop New York Lite](https://denzy7.github.io/slop-newyork/) by Denzy7. The [project](https://github.com/Denzy7/slop-newyork#license-and-data) is a fork of Slop New York © 2026 Mr.doob. Geographic data also comes from NYC Open Data.
- [Block Shanghai](https://shanghai.renyijiu.com/) © 2026 renyijiu. [Source and map notices](https://github.com/renyijiu/block-shanghai/tree/main/src/cities/shanghai/data).
- [Drive Thru MNL](https://drive-thru-mnl.vercel.app/) © 2026 ajs0905 and Drive Thru MNL contributors. [Source and credits](https://github.com/ajs0905/drive-thru-mnl#license-and-credits). Vehicles by IceMaan and Rgsdev, props by Kenney (CC0). Overpass by The Overpass Project Authors (SIL OFL 1.1).
- [Islamabad Open World](https://anoushahwasif.github.io/islamabad-open-world/) by AnoushahWasif, © 2026 Anoushah. [Source](https://github.com/AnoushahWasif/islamabad-open-world#license) and [data notices](https://github.com/AnoushahWasif/islamabad-open-world/blob/main/public/map/LICENSE.md).

Islamabad terrain attribution from the creator

> produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30. This game is not endorsed by them.

### Creator gameplay captures

These 480 × 270 frames came from the games themselves during desktop play checks. They retain each game's original UI. Map data where applicable © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Tinygyn includes Google map data. Tiny Warsaw also credits the City of Warsaw for its 2025 imagery.

- [Anzol de Estrelas](https://anzoldeestrelas.com/) by Simba. [Creator source](https://x.com/SimbasJungles/status/2106421521057018347).
- [Beachy Beachy Ball](https://beachybeachyball.michaelkolesidis.com/) by Michael Kolesidis. [Creator source](https://github.com/michaelkolesidis/beachy-beachy-ball).
- [Black Hole Square](https://quinten.github.io/black-hole-square/) by Quinten. [Creator source](https://github.com/Quinten/black-hole-square).
- [Casablanca by bike](https://mastafafoufa.com/ride/casablanca/) by Mastafa Foufa. [Creator source](https://x.com/mastafafoufa/status/2135864336061276302).
- [City Tour](https://www.joelstrait.com/citytour/) by Joel Strait. [Creator source](https://github.com/jstrait/city-tour).
- [CMU Simulator](https://cmu-simulator.vercel.app/) by Jonathan Gong. [Creator source](https://x.com/randomuserforj/status/2127802987892404545).
- [Digital Gallery](https://steve245270533.github.io/gallery/) by Steve245270533. [Creator source](https://github.com/Steve245270533/gallery).
- [Doon Valley](https://dehradun.pages.dev/) by Mehul Agrawal. [Creator source](https://x.com/agrawal_mehul/status/2136445114117750865).
- [ER-6 Terrain Explorer](https://fable-rover.vercel.app/) by @DilumSanjaya. [Creator source](https://x.com/DilumSanjaya/status/2120561077385867663).
- [Final Boss](https://katherinebernstein.github.io/final-boss/) by Katherine Bernstein. [Creator source](https://astra-games.ycombinator.com/g/final-boss-6b).
- [Fly, Roadster!](https://roadster.ubd.gg/) by UBD Games. [Creator source](https://neongamewall.com/game/fly-roadster).
- [Formula Drip](https://katherinebernstein.github.io/formula-drip/) by Katherine Bernstein. [Creator source](https://astra-games.ycombinator.com/g/formula-drip-fz).
- [Highwater](https://highwater-jade.vercel.app/) by Movez. [Creator source](https://x.com/0xMovez/status/2134292419390697744).
- [L1TTL3 PAWS](https://killedbyapixel.github.io/JS13K2025/) by Frank Force. [Creator source](https://github.com/KilledByAPixel/JS13K2025).
- [Office Printer](https://katherinebernstein.github.io/office-printer/) by Katherine Bernstein. [Creator source](https://astra-games.ycombinator.com/g/office-printer-64).
- [Press It All](https://pressitall.pages.dev/) by SATURN. [Creator source](https://github.com/saturndec/press-it-all).
- [Price Sticker: After Hours](https://price-sticker-after-hours.vercel.app/) by @seanpennino. [Creator source](https://astra-games.ycombinator.com/g/price-sticker-after-hours-hf).
- [Retro Flight Simulator](https://ruben3d.github.io/retroflightsim/dist/) by Ruben Moreno. [Creator source](https://github.com/ruben3d/retroflightsim).
- [Sandspiel](https://sandspiel.club/) by Max Bittker. [Creator source](https://github.com/MaxBittker/sandspiel).
- [SP13KTRA](https://killedbyapixel.github.io/SP13KTRA/) by Frank Force. [Creator source](https://github.com/KilledByAPixel/SP13KTRA).
- [Space Huggers](https://killedbyapixel.github.io/SpaceHuggers/) by Frank Force. [Creator source](https://github.com/KilledByAPixel/SpaceHuggers).
- [Speedflipple](https://speedflipple.com/) by Speedflipple. [Creator source](https://neongamewall.com/game/speedflipple).
- [Sunwind](https://sunwind-cycling-h7k9.tokengremlin.chatgpt.site/) by Token Gremlin. [Creator source](https://neongamewall.com/game/sunwind).
- [The General from France](https://lafayette.benjaminguillet.com/) by Ben Guillet. [Creator source](https://astra-games.ycombinator.com/g/the-general-from-france-1v).
- [The Human Atlas](https://the-human-atlas.openai.chatgpt.site/) by @aarti_bagul. [Creator source](https://astra-games.ycombinator.com/g/the-human-atlas-7y).
- [Tiny Warsaw](https://tinywarsaw.app/) by @OrestesGaolin. [Creator source](https://x.com/OrestesGaolin/status/2114423799382679687).
- [tinygyn](https://tinygyn.com/) by @xthomasms. [Creator source](https://x.com/xthomasms/status/2113641952931377428).
- [Until the Sun Sets Twice](https://katherinebernstein.github.io/until-the-sun-sets-twice/) by Katherine Bernstein. [Creator source](https://astra-games.ycombinator.com/g/until-the-sun-sets-twice-4m).

- [Penn State Simulator](https://penn-state-simulator.vercel.app/) by @sreenidhb. [Creator source](https://x.com/sreenidhb/status/2131190268426621103).
- [Bridge-e-oo](https://bridge-e-oo.vercel.app/) by Aarav Iyer. [Creator source](https://astra-games.ycombinator.com/g/bridge-e-oo-gu).
- [Pillar Valley](https://pillarvalley.expo.app/) by Evan Bacon. [Creator source](https://github.com/EvanBacon/pillar-valley).
- [Solar System Simulator](https://evan-moon.github.io/solarsystemts/) by Evan Moon. [Creator source](https://github.com/evan-moon/solarsystemts).

### Coverage checks

Each shelf rotates once per page. The first five favor two recent arrivals and avoid the last five where possible. Campus listings stay out of the first five when there are five alternatives. The opener cycle and Tab deck also defer NEFU during their first five automatic draws. Explicit selections and links stay available.

The [weekly review](../.github/workflows/discover.yml) also searches recent public game repositories, deduplicates their homepage and source against the inventory, and flags creator approvals due within ten days. It samples three existing games, up to six unapproved listings and up to four new leads on desktop and emulated touch. The read-only job retains review artifacts for fourteen days. Leads receive no clicks. Check the [December 26 review](../docs/creator-review.md) for interpretation and renewal steps.

Catalog pushes queue new and changed launch URLs in batches of up to 20. Each Tuesday, GitHub Actions revisits up to eight missing previews from the latest intake. Inspect the seven-day review artifacts before promoting any frames. Once approved, new covers enter the rotation without editing a ranked list. Game eligibility still requires its own review.

The directory shows a reviewed preview for the exact world or a compact text entry. Only a frame captured from that same game can replace its preview during a visit. The bay header is decorative and loads only when browsing. Compact listings and gallery rows share the same directory and keyboard order. Activity filters include every matching title once, even if it has several related tags. Search includes every title.

For an in-player addition, use Node with Playwright and a local server on port 8023. Run `node tests/capture-playable.cjs` to produce candidates for the missing games. Inspect the actual scene and attribution before adding its WebP to `play/art/` and its ID to `play/art.js`. Reject loading screens, unrelated art, errors and blank renders.

Run `node --test tests/art.cjs` for local coverage. Desktop and touch tests verify decoded images and unique IDs in the full directory, the San Francisco search, all playable worlds, and a simulated missing file.


## Creator screenshots

These 480 × 270 directory previews come from the authors’ own gameplay screenshots. The source links point to the reviewed revisions.

- [citygen](https://hxtnv.github.io/citygen/) by hxtnv. [Aerial view](https://github.com/hxtnv/citygen/blob/4a3391de7ff913b75f506447eef221a54e24ac49/docs/hero.png) resized to show the whole town. [MIT license](https://github.com/hxtnv/citygen/blob/4a3391de7ff913b75f506447eef221a54e24ac49/LICENSE), copyright © 2026 hxtnv.
- [CubeRun](https://cuberun.adamkarlsten.com/) by Adam Karlsten. [Level two](https://github.com/akarlsten/cuberun/blob/b3581ac0fbaa4293c571d8935c11cb454b29be03/public/tunnelred.PNG) cropped above the course to retain the ship and score. [MIT license](https://github.com/akarlsten/cuberun/blob/b3581ac0fbaa4293c571d8935c11cb454b29be03/LICENSE), copyright © 2023 Adam Karlsten.

## December 27 player captures

These directory thumbnails show in-game screens from the desktop interaction checks. The creators host the games. Each credit links to the corresponding project.

- [Building Sunlight Simulator](https://github.com/SeanWong17/building-sunlight-simulator) by SeanWong17.
- [Hexapod Simulator](https://github.com/mut-ex/hexapod-simulator) by mut-ex.
- [Rubik’s Cube](https://github.com/pengfeiw/rubiks-cube) by pengfeiw.
- [Minesweeper](https://github.com/michaelbutler/minesweeper) by michaelbutler.
- [Bitcoin Clicker](https://github.com/julianYaman/bitcoin-clicker) by julianYaman.
- [Stack](https://github.com/akinncar/expo-stack) by akinncar.
- [Snake v8](https://github.com/RabiRoshan/snake_game) by RabiRoshan.
- [Guess the Year](https://github.com/davjhan/guess-the-year-game) by davjhan.
- [NASA-Punk Observatory](https://github.com/flowersauce/NASA-Punk_Observatory) by flowersauce.
- [GitCity](https://github.com/rishabhbhartiya/GitCity) by rishabhbhartiya.
- [N-body Gravity](https://github.com/lemmingapex/n-body-gravity) by lemmingapex.
- [Boids Simulation](https://github.com/cubedhuang/boids) by cubedhuang.
- [Quicklife](https://github.com/robert1811/life-simulator) by robert1811.
- [Layer8Problem](https://github.com/seluce/Layer8Problem) by seluce.
- [Snowboarder](https://github.com/mrbid/Snowboarder) by mrbid.
- [Space Miner](https://github.com/mrbid/SpaceMiner) by mrbid.
- [PoryDrive 2.0](https://github.com/mrbid/PoryDrive-2.0) by mrbid.
- [C. elegans Simulator](https://github.com/heyseth/worm-sim) by heyseth.
- [Procedural City Generator](https://github.com/MHillier98/IntroToComputerGraphics-CityGenerator) by MHillier98.
- [Billiards](https://github.com/manan30/billiards) by manan30.
- [Drive13K](https://github.com/KilledByAPixel/Drive13K) by KilledByAPixel.
- [Snowling](https://github.com/mrbid/Snowling) by mrbid.
- [Enari Engine](https://github.com/iErcann/enari-engine) by iErcann.
- [IsoCitySim](https://github.com/snollygolly/IsoCitySim) by snollygolly.
- [xx142-b2.exe](https://github.com/bencoder/js13k-2019) by bencoder.
- [Invaderz](https://github.com/victorqribeiro/invaderz) by victorqribeiro.
- [Hexagonal Pipes](https://github.com/gereleth/hexapipes) by gereleth.
- [Catch the Cat](https://github.com/ganlvtech/phaser-catch-the-cat) by ganlvtech.
- [Linjat](https://github.com/jsnell/linjat) by jsnell.
- [Invaders](https://github.com/susam/invaders) by susam.
- [Spacecraft Journey](https://github.com/danialdezfouli/spacecraft-game) by danialdezfouli.
- [BlockDrop](https://github.com/brandonp2412/BlockDrop) by brandonp2412.
- [Candy Box](https://github.com/candybox2/candybox) by candybox2.
- [Queens](https://github.com/samimsu/queens-game) by samimsu.
- [Sleeping Beauty](https://github.com/ondras/sleeping-beauty) by ondras.
- [Giant Shaft Enterprises](https://github.com/EricFreeman/GiantShaftEnterprises) by EricFreeman.
- [Idle Ant](https://github.com/scorzy/IdleAnt) by scorzy.
- [Santa Inc.](https://github.com/parksb/santa-inc) by parksb.
- [3D Tetris](https://github.com/RylanBot/threejs-tetris-react) by RylanBot.
- [CuqueClicker](https://github.com/flipbit03/cuqueclicker) by flipbit03.
- [Tether](https://github.com/rayhanadev/tether) by rayhanadev.
- [Goldfish](https://github.com/ondras/goldfish) by ondras.
- [The Royal Wedding](https://github.com/ondras/trw) by ondras.
- [IsoCity](https://github.com/victorqribeiro/isocity) by victorqribeiro.
- [8-Puzzle Game](https://github.com/MurhafSousli/8puzzle) by MurhafSousli.
- [Word Beater](https://github.com/Contrevien/word-beater) by Contrevien.
- [XOTrix](https://github.com/vincenzo-afk/XOTrix) by vincenzo-afk.
- [Link Up](https://github.com/gd4Ark/linkup) by gd4Ark.
- [1255 Burgomaster](https://github.com/Areso/1255-burgomaster) by Areso.
- [Tap Tap Tap](https://github.com/MahdiF/taptaptap) by MahdiF.

### December 27 directory scenes

- [Chicago Streets](https://github.com/nickjturner/ChicagoStreets) by nickjturner. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).
- [Slop Pardubice](https://github.com/selakavon/slop-pardubice) by selakavon. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).

### Gameplay previews reviewed December 27, 2026

Images are frames captured in play or gameplay screenshots published by the creators. Images are framed for this directory and converted to WebP. For worlds that use OpenStreetMap, map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).

- [3700: São João da Madeira](https://3700.goncaloteixeira.eu/) by Gonçalo Teixeira. In-game capture. Map data © OpenStreetMap contributors. Terrain, heights and aerial photography by DGT.
- [3D Maze Game](https://3d-maze-mainak.netlify.app/) by MainakRepositor. In-game capture. Game credits include Yannick Comte.
- [A Dark Room](https://adarkroom.doublespeakgames.com/) by Doublespeak Games. In-game capture.
- [Amsterdam Schaatsen](https://amsterdamschaatsen.com/) by Gijs. [Creator screenshot](https://amsterdamschaatsen.com/share.jpg).
- [ASTRA XX: Black Hole](https://runtimeterror-dev.github.io/astra-11/) by runtimeTerror-dev and userpx1. [Creator screenshot](https://raw.githubusercontent.com/runtimeTerror-dev/astra-11/HEAD/preview.jpg).
- [Atlas](https://atlas.subhajithait.com/) by subho004. [Creator screenshot](https://raw.githubusercontent.com/subho004/atlas/HEAD/assets/thumbnails/02.jpg).
- [Ba Son 3D](https://vinhwin1810.github.io/ba-son-world/) by vinhwin1810. [Creator screenshot](https://raw.githubusercontent.com/vinhwin1810/ba-son-world/HEAD/shots/cau-ba-son-nang-chieu.jpg). © OpenStreetMap contributors (ODbL), Overture Maps, Google Open Buildings, Microsoft.
- [Barev, Yerevan!](https://yerevanbarev.com/) by Vazgen Badalyan. [Creator screenshot](https://raw.githubusercontent.com/VazgenBadalyan/barev-yerevan-game/HEAD/docs/vardavar.jpg).
- [Beam & Blade](https://www.spacyapps.com/games/beam-and-blade) by SpacyApps. [Creator screenshot](https://www.spacyapps.com/games/beam-and-blade/og.jpg).
- [Beit Romano / Teder](https://beit-romano-teder.pages.dev/) by Jonathan Roizin, Rom Ashkenazi. [Creator screenshot](https://raw.githubusercontent.com/joroizin/beit-romano-teder/HEAD/docs/images/courtyard.jpg).
- [Bike Lisbon](https://bike-lisbon.vercel.app/) by Dr Collect. [Creator screenshot](https://raw.githubusercontent.com/drcollect/bike-lisbon/HEAD/docs/centre.jpg).
- [Black Ice](https://flxrnc.github.io/black-ice/) by flxrnc. [Creator screenshot](https://raw.githubusercontent.com/flxrnc/black-ice/HEAD/pictures/fox.jpg).
- [Boss KO!](https://boss-ko.pages.dev/) by 李志博. In-game capture.
- [Bounce Back](https://killedbyapixel.github.io/BounceBack/) by Frank Force. In-game capture.
- [Brushy Creek Adventures](https://orzelig.github.io/brushy-creek-adventures/) by orzelig. [Creator screenshot](https://raw.githubusercontent.com/orzelig/brushy-creek-adventures/HEAD/docs/screenshot.jpg).
- [Bus 17 simulator](https://skitourer.github.io/bus-17-simulator/) by Skitourer. [Creator screenshot](https://raw.githubusercontent.com/Skitourer/bus-17-simulator/HEAD/docs/screenshot-hd2d.png).
- [Cadde2027](https://cadde2027.com/) by Melih Karakelle. [Creator screenshot](https://cadde2027.com/share-kadikoy.jpg).
- [Caltech Explorer](https://robertboy18.github.io/caltech-explorer/) by Robertboy18. [Creator screenshot](https://raw.githubusercontent.com/Robertboy18/caltech-explorer/HEAD/docs/views/bike-ui.png).
- [CDMX Roam](https://radar-normativo.com.mx/cdmx-roam/) by Quetzali Ramírez Guillen. [Creator screenshot](https://radar-normativo.com.mx/cdmx-roam/og-card.jpg?v=922c2c0ee13df935).
- [ChronoRush](https://chronorush.fr/) by ChronoRush. [Creator screenshot](https://chronorush.fr/previews/apercu-elan-01.webp).
- [Cinderwake](https://cinderwake.io/) by u/Affectionate_Bid6719. [Creator screenshot](https://cinderwake.io/og-image.jpg).
- [Claude GTA (Port Solana)](https://silasedel.github.io/gta/) by silasedel. [Creator screenshot](https://raw.githubusercontent.com/silasedel/gta/HEAD/docs/v2/plan/feedback_nov17_am/shot_02.webp).
- [Cold Smoke](https://moh4696.github.io/cold-smoke/) by Moh4696. [Creator screenshot](https://raw.githubusercontent.com/Moh4696/cold-smoke/HEAD/docs/ride.jpg).
- [Cold Tires](https://coldtires.com/) by Tommaso. [Creator screenshot](https://coldtires.com/card.jpg).
- [CosmoMap](https://cosmomap.org/app/) by Alexander Rulkens. [Creator screenshot](https://raw.githubusercontent.com/rulkens/cosmomap/HEAD/docs/screenshots/hero.gif).
- [Curvelo 3D](https://dmoliveira.github.io/curvelo-3d-minas-gerais-brasil/) by dmoliveira. [Creator screenshot](https://raw.githubusercontent.com/dmoliveira/curvelo-3d-minas-gerais-brasil/HEAD/docs/images/direcao-livre.jpg).
- [Dahod Drive](https://drivemycity.vercel.app/) by Dhruv2430. In-game capture.
- [Dead Ronin](https://toltecs101.github.io/dead-ronin/play/) by VOIDMONKX. [Creator screenshot](https://raw.githubusercontent.com/Toltecs101/dead-ronin/HEAD/media/gameplay.gif).
- [Dirtline](https://dirtline.pages.dev/) by Alex St. Louis. [Creator screenshot](https://dirtline.pages.dev/card.jpg).
- [Docking Mission](https://docking-mission.pages.dev/) by Fathur Adli Fauzi. [Creator screenshot](https://docking-mission.pages.dev/img/share/preview.jpg).
- [Dockside at Dawn](https://docksideatdawn.com/) by Chong-U. [Creator screenshot](https://docksideatdawn.com/media/trailer-poster.webp).
- [Donostia 360](https://donostia360.com/) by Sergio Arregui. [Creator screenshot](https://donostia360.com/portada/compartir.jpg).
- [Downhill](https://erenciracioglu-dotcom.github.io/downhill/) by erenciracioglu-dotcom. [Creator screenshot](https://raw.githubusercontent.com/erenciracioglu-dotcom/downhill/HEAD/docs/cover.jpg).
- [Downtown St. Louis](https://earlsimms.github.io/stl-downtown-prototype/) by earlsimms. [Creator screenshot](https://raw.githubusercontent.com/earlsimms/stl-downtown-prototype/HEAD/preview-arch.png).
- [DriveBoston](https://markleary.github.io/drive-boston/) by markleary. [Creator screenshot](https://raw.githubusercontent.com/markleary/drive-boston/HEAD/public/social-preview.jpg).
- [Dumb Luck](https://dumbluck.pages.dev/) by Ivan. [Creator screenshot](https://dumbluck.pages.dev/ride.jpg).
- [Ede in 3D](https://rolandsmeenk.github.io/ede-in-3d/) by rolandsmeenk. [Creator screenshot](https://raw.githubusercontent.com/rolandsmeenk/ede-in-3d/HEAD/assets/screenshots/oude-kerk.webp).
- [Elysia III](https://jasonmichalas.github.io/agent-demos/prompts/elysia/scene/) by @JasonMichalas. [Creator screenshot](https://raw.githubusercontent.com/JasonMichalas/agent-demos/HEAD/prompts/elysia/scene/first.jpg).
- [Explore Oxford, 1897-1914](https://katadelos.github.io/oxford.js/) by Alan Slater. [Creator screenshot](https://raw.githubusercontent.com/katadelos/oxford.js/HEAD/assets/preview.jpg).
- [Fall Up](https://kerem-turhan.github.io/fall-up/) by kerem-turhan. [Creator screenshot](https://kerem-turhan.github.io/fall-up/poster.webp).
- [Find the Zoo Keeper](https://djai32521.github.io/Find_The_Zoo_Keeper/) by DigitalJoyAI. [Creator screenshot](https://raw.githubusercontent.com/djai32521/Find_The_Zoo_Keeper/HEAD/og.png).
- [Georgetown Simulator](https://georgetownsimulator.netlify.app/) by larper. In-game capture. Map data © OpenStreetMap contributors.
- [Grand Theft Göteborg](https://mattias800.github.io/minigta/) by mattias800. [Creator screenshot](https://raw.githubusercontent.com/mattias800/minigta/HEAD/docs/screenshot.png).
- [Groundswell](https://groundswell.tinycode.ai/) by Shuo Chang. [Creator screenshot](https://groundswell.tinycode.ai/preview.jpg).
- [GTA Latur](https://aapla-latur.web.app) by abhishinde24. In-game capture.
- [GTLDN](https://gtldn.uk/) by The Everything Studio. [Creator screenshot](https://gtldn.uk/og.jpg).
- [Harare3D](https://simandebvu.github.io/harare/) by simandebvu. [Creator screenshot](https://raw.githubusercontent.com/simandebvu/harare/HEAD/assets/og.jpg).
- [Hidden Dragon](https://ascend8.vercel.app/) by Ben Cheung. [Creator screenshot](https://ascend8.vercel.app/images/hidden-dragon-share.jpg).
- [Higashiyama at Blue Hour](https://alive-einstein.github.io/higashiyama-blue-hour/) by Alive Einstein. [Creator screenshot](https://raw.githubusercontent.com/alive-einstein/higashiyama-blue-hour/HEAD/previews/scene-1.jpg).
- [Hong Kong Card Simulator (港卡模拟器)](https://game.xbuding.com/) by 布丁. [Creator screenshot](https://game.xbuding.com/hong-kong-simulator.jpg?v=gangta-1).
- [Hush, Bear](https://vaidikv.github.io/hush-bear/) by VaidikV. [Creator screenshot](https://raw.githubusercontent.com/VaidikV/hush-bear/HEAD/docs/media/gameplay.gif).
- [Kentucky State University 3D Campus](https://nischalspk.github.io/ksu-3d-campus-map/) by nischalspk. [Creator screenshot](https://raw.githubusercontent.com/nischalspk/ksu-3d-campus-map/HEAD/docs/hunter-hall.jpg).
- [Kereta Malam](https://kereta-malam-2336.airyoasis16384.chatgpt.site/) by gilang lubis. [Creator screenshot](https://kereta-malam-2336.airyoasis16384.chatgpt.site/social/kereta-malam.jpg).
- [Khokana Village Atlas](https://khokana.live/) by Prensu. [Creator screenshot](https://raw.githubusercontent.com/Prensu/Khokana-3d-Atlas/HEAD/docs/walk.jpg).
- [LA TwoPointFive](https://maxmbay.github.io/la2point5/) by @choice_fielder. [In-game capture](https://maxmbay.github.io/la2point5/play.html). © OpenStreetMap contributors, USGS 3DEP, USDA NAIP 2024, US Census TIGER.
- [Larp Theft Auto: The 6](https://gta-the-6.onrender.com/explore.html) by @seifos & @ElkhoulyYouseph. [Creator screenshot](https://raw.githubusercontent.com/Youseph-Elkhouly/gta-the-6/HEAD/city/assets/site/clips/streetcar-504.webp).
- [Lisboa](https://lisboa-walk-production.up.railway.app/) by RICARD0. [Creator screenshot](https://raw.githubusercontent.com/ricardosilva1998/lisboa-walk/HEAD/menu/landing/pic/hero-tram-1280.webp).
- [Little Mississauga](https://sauga.mohameda.li) by moeealii. [Creator screenshot](https://raw.githubusercontent.com/moeealii/little-mississauga/HEAD/docs/images/hero-night.png).
- [Little Planet 3D](https://juniorvazprof-lgtm.github.io/Miniplanet/mini-planet.html) by AIByteCrafter. In-game capture.
- [Lone Star Run](https://lone-star-run.vercel.app) by rayha-m. [Creator screenshot](https://raw.githubusercontent.com/rayha-m/lone-star-run/HEAD/docs/screenshot-capitol.png).
- [LUNE](https://dream.hello.cx/) by Hakimi Eiqbal. [Creator screenshot](https://dream.hello.cx/lune-share.jpg).
- [Monster Climb](https://hectorvfx.itch.io/monster-climb) by hectorvfx. [Creator screenshot](https://img.itch.zone/aW1nLzM0NDk2MjIwLmpwZw==/original/xJ9h2m.jpg).
- [Nacre](https://ainthropos.itch.io/nacre) by Ainthropos. [Creator screenshot](https://img.itch.zone/aW1hZ2UvNTQ3ODY0MS8zMzA5Mjk3NC5qcGc=/original/%2BS10xg.jpg).
- [Neon Tennis](https://djai32521.github.io/Neon_Tennis/) by DigitalJoyAI. [Creator screenshot](https://raw.githubusercontent.com/djai32521/Neon_Tennis/HEAD/docs/game_ko.png).
- [Next Stop, Lah!](https://busdriver.sg/) by Zayne Zhang. [Creator screenshot](https://busdriver.sg/card.jpg).
- [NK GTA](https://nkgta.0sk.ar) by oskarrough. In-game capture.
- [Noosa Heads in 3D](https://noosa.tongesy.com/) by Scott Tonges. [Creator screenshot](https://noosa.tongesy.com/f/602ec936529a5266.jpg).
- [Notre Damn](https://cathedral-walk.openai.chatgpt.site/) by Thomas Ricouard, OpenAI. [Creator screenshot](https://developers.openai.com/showcase/notre-damn/first-nave.webp).
- [OpenKFC](https://openkfc.com/) by Comedian1926. [Creator screenshot](https://raw.githubusercontent.com/Comedian1926/OpenKFC/HEAD/docs/views/zhou-aerial.webp).
- [Paris Atlas](https://paris-atlas-street-explorer.openai.chatgpt.site/) by Thomas Ricouard, OpenAI. [Creator screenshot](https://developers.openai.com/showcase/paris-atlas/place-de-lopera-at-dusk.webp).
- [Parkbound](https://play-parkbound.rameadows.chatgpt.site/) by Rusty Meadows. [Creator screenshot](https://cdn.openai.com/devhub/showcase/parkbound/courses-b5a0c51425d9.webp).
- [Penn Simulator](https://upennsim.com/) by Vedh Ramesh. [Creator screenshot](https://upennsim.com/og.png).
- [Play Kolkata](https://playkolkata.site/) by onirbanhere. [Creator screenshot](https://playkolkata.site/og.jpg).
- [Porto Ride](https://porto-ride.vercel.app/) by talktorobson. [Creator screenshot](https://porto-ride.vercel.app/share.jpg).
- [Quête d’Akwa](https://akwa.jiordiviera.me/) by Jiordi Kengne. [In-game capture](https://akwa.jiordiviera.me/jouer/?quality=light). Map data © OpenStreetMap contributors.
- [Rain City](https://arrypandher.github.io/rain-city-vancouver/) by ArryPandher. [Creator screenshot](https://raw.githubusercontent.com/ArryPandher/rain-city-vancouver/HEAD/docs/screenshots/downtown-driving.webp).
- [Ratikka](https://ratikka.emiliarepo.dev) by emiliarepo. [Creator screenshot](https://raw.githubusercontent.com/emiliarepo/ratikka/HEAD/docs/images/train.jpg).
- [Real World: New York City](https://real-world-new-york-city.onrender.com/) by emaxsaun. [Creator screenshot](https://raw.githubusercontent.com/emaxsaun/real-world-new-york-city/HEAD/hero.jpg).
- [Recife Antigo](https://eduardocruz.com/recife) by Eduardo Cruz. [Creator screenshot](https://eduardocruz.com/_games/recife/og.jpg).
- [Rhyflitzer](https://rhyflitzer.ch) by Andreas Imboden. [Creator screenshot](https://raw.githubusercontent.com/freaxnx01/game-rhyflitzer/HEAD/docs/gallery/plattform-auto-1920.jpg).
- [RIVE 37 GT](https://cdlm-driver.vercel.app/) by xLillium. [Creator screenshot](https://raw.githubusercontent.com/xLillium/cdlm-driver/HEAD/docs/images/clio-guinguette.jpg).
- [Riyadh 360](https://aymn74.github.io/riyadh-360/) by Aymn74. [Creator screenshot](https://raw.githubusercontent.com/Aymn74/riyadh-360/HEAD/docs/hero.jpg).
- [Salt Spring World](https://saltspring.world/) by Antoine Meunier. [Creator screenshot](https://saltspring.world/salt-spring-world.jpg).
- [Second Melbourne](https://second.melbourne/) by Bryce Adams and Oomba. [Creator screenshot](https://second.melbourne/assets/second-melbourne-yarra.jpg).
- [Shanghai Roam](https://shanghai.datiaomao.com/) by YakirLove. [Creator screenshot](https://raw.githubusercontent.com/YakirLove/ShangHai/HEAD/docs/acceptance/0.2.0/screenshots/V1-golden.png).
- [Shibuya Three.js](https://shibuya.kumodeck.app/) by @sara_kumodeck. [Creator screenshot](https://shibuya.kumodeck.app/og.png).
- [Singapore in 3D](https://sg3d.chazrt.com/) by Roy Tan. [Creator screenshot](https://sg3d.chazrt.com/share.jpg).
- [Slop Glens Falls](https://strapcat.github.io/slop-glens-falls/?city=glensfalls) by strapcat. [Creator screenshot](https://raw.githubusercontent.com/strapcat/slop-glens-falls/HEAD/tools/gf/screenshots/cc-buckley-golden.png).
- [SLOP HEAVEN: ASCENSION](https://slop-studios.itch.io/slop-heaven-ascension) by Slop Studios. [Creator screenshot](https://img.itch.zone/aW1hZ2UvNTYzODg5OC8zNDA3MTU3Mi5qcGc=/original/c1WIaJ.jpg).
- [Slop Kazan](https://kazan.adelnz.com/) by meoyawn. [Creator screenshot](https://raw.githubusercontent.com/meoyawn/slop-kazan/HEAD/src/assets/kazan-preview.webp).
- [Slop Nairobi](https://briankariuki.github.io/slop-nairobi/) by @briankariuki. [Creator screenshot](https://raw.githubusercontent.com/briankariuki/slop-nairobi/HEAD/screenshots/nairobi.jpg).
- [Slop Niseko](https://dash122.github.io/ski_map/) by dash122. [Creator screenshot](https://dash122.github.io/ski_map/icons/og-image.jpg).
- [Slop Shenzhen](https://slop.sztechsafari.com/) by skyh24. [Creator screenshot](https://raw.githubusercontent.com/skyh24/slop-shenzhen/HEAD/assets/13-chaoji.png).
- [Space Force Z](https://chromagolem.itch.io/space-force-z) by Chroma Golem. [Creator screenshot](https://img.itch.zone/aW1hZ2UvNTcwMjA0MC8zNDQ3MDA3My5qcGVn/original/mGM6UQ.jpeg).
- [Spellforge](https://spellforge.expo.app/) by Vano Peradze. [Creator screenshot](https://spellforge.expo.app/og.jpg).
- [Starwright](https://jsmith0475.github.io/Starwright/) by Jerry Smith. [Creator screenshot](https://raw.githubusercontent.com/jsmith0475/Starwright/HEAD/media/trailer-preview.gif).
- [Streetahari](https://streetahari.lowkeybuilds.dev/) by Aayush Budhathoki. [Creator screenshot](https://raw.githubusercontent.com/Aayush0966/Streetahari/HEAD/docs/screenshot.jpg).
- [Streets of Prague](https://play.streetsofprague.com/) by Jonáš Jančařík. [Creator screenshot](https://raw.githubusercontent.com/jonasjancarik/streets-of-prague/HEAD/site/media/og.jpg).
- [Subotica 3D Explorer](https://subotica.pavliukov.com/) by apavliukov. [Creator screenshot](https://subotica.pavliukov.com/social-preview.jpg).
- [SuperSimulator](https://supersim.raviolelabs.com/) by LeRaviole. [Creator screenshot](https://supersim.raviolelabs.com/supersimulator.jpg).
- [Svrljig Auto Theft](https://svrljig-auto-theft.comanjoni.workers.dev/) by Aleksandar Bogdanović. [Creator screenshot](https://svrljig-auto-theft.comanjoni.workers.dev/og.jpg).
- [Sweet Roam](https://sweetroam.com/) by project7. [Creator screenshot](https://sweetroam.com/social.jpg).
- [Terra Africana](https://ta.bomajosiah.com/) by @heyboma. [Creator screenshot](https://ta.bomajosiah.com/og.png).
- [The Floor Is Lava](https://flxrnc.github.io/the-floor-is-lava/) by flxrnc. [Creator screenshot](https://raw.githubusercontent.com/flxrnc/the-floor-is-lava/HEAD/media/leap.webp).
- [Tidemote](https://tidemote.com/) by Tyler Hallada. [Creator screenshot](https://raw.githubusercontent.com/thallada/tidemote/HEAD/docs/media/lab.jpg).
- [Toshkent 3D](https://tashkent-3d.ulussolutions.uz) by DIY0R. [Creator screenshot](https://raw.githubusercontent.com/DIY0R/tashkent-3d/HEAD/docs/media/fly.jpg).
- [Trapitos](https://www.trapitos.xyz/) by Tomás Cerdeira. [Creator screenshot](https://raw.githubusercontent.com/tomcerdeira/trapitos/HEAD/docs/la-boca.jpg).
- [Trudering open world](https://marcelpetrick.github.io/trudering-open-world/) by marcelpetrick. [Creator screenshot](https://raw.githubusercontent.com/marcelpetrick/trudering-open-world/HEAD/docs/img/readme-car.png).
- [UCSB Campus Simulator](https://ucsb-simulator.netlify.app/) by Joe Sabado. [Creator screenshot](https://ucsb-simulator.netlify.app/og.jpg).
- [Vancouver in Code](https://vancouver.borodutch.com) by backmeupplz. [Creator screenshot](https://raw.githubusercontent.com/backmeupplz/vancouver/HEAD/public/og.jpg).
- [Vapi Hustle](https://vapi-hustle.vercel.app) by EklavyaGoyal17. [Creator screenshot](https://raw.githubusercontent.com/EklavyaGoyal17/Vapi-Hustle/HEAD/docs/screenshots/vapi_gidc.jpg).
- [Virtua City: New York](https://virtua.city/united-states/new-york-city) by Omar Skalli. [Creator screenshot](https://virtua.city/og/united-states/new-york-city.jpg).
- [Virtual Waterloo](https://waterloo.hanzpo.com/) by hanz. [Creator screenshot](https://waterloo.hanzpo.com/og.jpg).
- [web.bornheim](https://nixblick.github.io/web.bornheim/) by nixblick. [Creator screenshot](https://nixblick.github.io/web.bornheim/assets/site/hero.jpg).
- [Wien Freifahrt](https://apptor.at/wien/) by Apptor. [Creator screenshot](https://apptor.at/spiele/wien.jpg).
- [Windpost](https://sangcodex.github.io/Windpost/) by sangcodex. [Creator screenshot](https://raw.githubusercontent.com/sangcodex/Windpost/HEAD/docs/media/walk-interior.gif).
- [worldhood](https://worldhood.org/) by Lasse Saari. [Creator screenshot](https://raw.githubusercontent.com/worldhood/worldhood/HEAD/docs/media/kauppatori-gulls.jpg).
- [Wuhan Roam](https://lightyearzh.github.io/slop-wuhan/) by LightYearZh. [Creator screenshot](https://raw.githubusercontent.com/LightYearZh/slop-wuhan/HEAD/docs/screenshots/yellow-crane.png).
- [Zhujiang New Town](https://blessxu.cn/project/zhujiang-city/) by dearfaint. [Creator screenshot](https://raw.githubusercontent.com/dearfaint/slop-guangzhou/HEAD/docs/screenshots/night-river.jpg).
