# Tab Tourist player

Serve the repository root with a static HTTP server and open `/`. The detailed catalog and map are at `/catalog.html`. Links to `/play/` redirect to the homepage.

Use Random or Tab to start from the directory. See the [creator integration guide](../docs/creator-integration.md) for timing signals and input checks. The browser stores the last arrival and the IDs already visited in the current device’s lap. A shared link like [Madrid](https://tabtourist.com/roadster-thrust) starts at that world. Once inside a game, press Tab to advance, hold it for continuous jumps at up to five per second, or press Shift+Tab to retrace your visits. Release stops travel. Key repeat follows system settings. In Under the Street, X toggles X-ray. Changing worlds restarts the game.

Choose **List** or press Escape to return to your search without restarting the game. **Resume tour** reopens it. The logo takes you to the globe. Activate a city pin with one playable world to enter it directly. When there are several, choose one in the city panel. A diagonal arrow opens a creator’s site in a new tab.

In search, Tab accepts a suggestion, the arrow keys move between matches and Enter opens the selection. **Built with** and **Open source** filter the list. **X views** shows lifetime post impressions. **Trending 24h** ranks the same results by new X impressions in the latest daily window. A dash marks an unavailable measurement.

Share uses a link to the selected world on HTTP(S). When running a downloaded HTML file it shares the creator’s URL so a local path stays private.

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

On capable devices, the player automatically preloads one upcoming creator site. The creator may count a visit or start a timer before you switch. Tab Tourist records the tour stop only when you switch. Games with a start screen can still require input. To turn off both preloading and quick returns, uncheck **List → Preload next world**. The browser remembers this choice when local storage is available.

The current external game gets the first request. While it loads, the player checks for two smooth 120 ms windows and idle time before starting the next eligible site at low priority. If the short test fails, the player checks longer 450 ms windows. Sustained slow rendering cancels the preload and gives the browser 15 seconds to recover. Local games and mirrored copies start preparing the next site after they load.

Back can restore the last loaded external game for up to 12 seconds after moving forward to another external game. The hidden frame cannot take input. Its timers or audio may continue because the tour cannot pause a third-party site. At most one previous session and one upcoming game can be kept alongside the current game. The previous session is released on another jump, a slowdown, a change in eligibility, opening List or Share, or hiding the tab. When you go back, the player uses its single preload slot for the next eligible step back. Older stops reopen without saved game state.

Every Tab or tap still selects a stop immediately. The player groups taps less than 80 ms apart. During a longer burst, a pending download can delay the next cold launch until 320 ms after the last request started. A new selection cancels the delayed launch and keeps that same deadline. Already prepared pages and returns can open immediately.

A background creator page runs in an isolated frame for up to two minutes. Switching reuses that frame, including an unfinished download. Eligibility, connection restrictions and the reservation are checked again before reuse. Browsing, hiding the tab or changing the destination discards the background frame. Reported multiplayer games stay on the normal launch path. The option requires credentialless frames, idle scheduling, at least eight logical processors, 8 GB of reported device memory and either a coarse pointer or a fine pointer with a viewport at least 960 pixels wide. Data saver, slow connections and privacy preferences disable it.

The [shuffle](../docs/openers.md) draws from the complete [reviewed device list](../review/tour-quality.md) from the first stop onward. List, search, rankings and model filters cover the full public index. The globe shows the mapped subset. Worlds without an active device pass link to the original site and keep the return control.

The opener, reservation and Next use the reviewed desktop or touch passes in src/device-passes.js according to the primary pointer. Only the tested delivery path qualifies. Failures are quarantined for the session. If a local copy fails, open the original manually. Explicit choices, shared links and Back retain full access to approved games. The tour reserves one destination at a time and keeps one full lap of history in memory for Back, with a minimum capacity of 100 visits. Creator links use #world= followed by the approved ID. A creator can handle Tab internally, so the parent keeps Next world visible. With preloading off, the browser may still preconnect to the next approved host. Creator credits stay in the directory. The game fills the space below the tour header. A failed or timed-out load offers Retry and Open original. An expired review only offers the original link. On touchscreens, desktop-only games offer **Touch games** to browse the current Play here and Touch matches. Leaving that view restores the previous directory search and filters. A frame load event only measures navigation.

Run the [random tour checks](../tests/random-tour.md) for both input methods and the [directory tests](../tests/council-browser.cjs) for responsive layouts.

A desktop with a fine pointer and at least 960 pixels of width can prepare one extra scene. With eight or more logical processors this requires 8 GB of reported memory, or an unknown memory limit and a local launch under 1.5 seconds. With four to seven processors it requires at least 8 GB of reported memory, 600 ms of smooth animation and an idle window. The browser checks frame spacing on the host page for at most two seconds. These observations stay on the device.

Touch preparation requires at least eight logical processors, 8 GB of reported memory, a 4G connection estimate and a recent fast start. The player checks whether graphics initialization took less than a second for the current local game. While viewing a creator world it uses the last local launch time instead. All five pinned games can prepare their touch controls. A change between touch and desktop layouts discards a prepared frame. Cargo keeps its smaller phone build only for the current reservation.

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

### December 28 directory previews

These thumbnails link to the creators' own projects. The images remain credited to their publishers. Directory artwork does not change a world's play or device review.

- [Downhill SF](https://downhill-sf.pages.dev/) by [Higgsfield AI](https://x.com/higgsfield_ai/status/2136478641848463818). [Official preview](https://downhill-sf.pages.dev/preview.jpg) from the [web release](https://x.com/higgsfield_ai/status/2136479456198037692).
- [Tel Aviv, Alive](https://tlv-alive-d26qt.spiritt.app/) by [Tamir](https://x.com/TamirSPIRITT/status/2135855471290351939). [Opening aerial view](https://tlv-alive-d26qt.spiritt.app/a/still.c5532718/wide.webp).
- [Manhattan](https://patch.gg/games/blendi/manhattan) by [Blendi](https://patch.gg/@blendi). [Illustrated cover](https://cdn.patch.gg/media/levels/fb/8c/fb8c1f0cc99c58d425b51aa270eb7fad4d42e247995e83a96cc056e7de14ac2b/480.webp) from the creator's Patch listing.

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

Each shelf rotates once per page. The first five favor two recent arrivals and avoid the last five where possible. Campus listings stay out of the first five when there are five alternatives. Explicit selections and links stay available.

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

Images are frames captured in play or gameplay screenshots from the linked game pages, repositories and the [Slop Cities screenshot collection](https://github.com/zz85/slop-cities/tree/gh-pages/screenshots). Images are framed for this directory and converted to WebP. For worlds that use OpenStreetMap, map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).

- [3700: São João da Madeira](https://3700.goncaloteixeira.eu/) by Gonçalo Teixeira. In-game capture. Map data © OpenStreetMap contributors. Terrain, heights and aerial photography by DGT.
- [3D Maze Game](https://3d-maze-mainak.netlify.app/) by MainakRepositor. In-game capture. Game credits include Yannick Comte.
- [A Dark Room](https://adarkroom.doublespeakgames.com/) by Doublespeak Games. In-game capture.
- [Aalborg Twin](https://askonring.github.io/aalborg-twin/) by askonring. [Published screenshot](https://github.com/askonring/aalborg-twin/blob/main/docs/structures/pedestrians-strandvejen.jpg).
- [Alpenrush](https://agoeldi.com/alpenrush/) by Andreas Goeldi. In-game capture.
- [Amsterdam Schaatsen](https://amsterdamschaatsen.com/) by Gijs. [Published screenshot](https://amsterdamschaatsen.com/share.jpg).
- [APEX](https://apex-ocean.gbonjack.chatgpt.site/) by Gilad Bonjack. In-game capture.
- [ASTRA XX: Black Hole](https://runtimeterror-dev.github.io/astra-11/) by runtimeTerror-dev and userpx1. [Published screenshot](https://raw.githubusercontent.com/runtimeTerror-dev/astra-11/HEAD/preview.jpg).
- [Atlas](https://atlas.subhajithait.com/) by subho004. [Published screenshot](https://raw.githubusercontent.com/subho004/atlas/HEAD/assets/thumbnails/02.jpg).
- [Ba Son 3D](https://vinhwin1810.github.io/ba-son-world/) by vinhwin1810. [Published screenshot](https://raw.githubusercontent.com/vinhwin1810/ba-son-world/HEAD/shots/cau-ba-son-nang-chieu.jpg). © OpenStreetMap contributors (ODbL), Overture Maps, Google Open Buildings, Microsoft.
- [Barev, Yerevan!](https://yerevanbarev.com/) by Vazgen Badalyan. [Published screenshot](https://raw.githubusercontent.com/VazgenBadalyan/barev-yerevan-game/HEAD/docs/vardavar.jpg).
- [Beam & Blade](https://www.spacyapps.com/games/beam-and-blade) by SpacyApps. [Published screenshot](https://www.spacyapps.com/games/beam-and-blade/og.jpg).
- [Beit Romano / Teder](https://beit-romano-teder.pages.dev/) by Jonathan Roizin, Rom Ashkenazi. [Published screenshot](https://raw.githubusercontent.com/joroizin/beit-romano-teder/HEAD/docs/images/courtyard.jpg).
- [Bengaluru Metro 3D](https://bangalore-metro.pages.dev/) by Prabhat GP. In-game capture.
- [Berlin Life 3D](https://contactnasriimen-ctrl.github.io/berlin-life-3d/) by contactnasriimen-ctrl. In-game capture.
- [Bike Lisbon](https://bike-lisbon.vercel.app/) by Dr Collect. [Published screenshot](https://raw.githubusercontent.com/drcollect/bike-lisbon/HEAD/docs/centre.jpg).
- [Black Ice](https://flxrnc.github.io/black-ice/) by flxrnc. [Published screenshot](https://raw.githubusercontent.com/flxrnc/black-ice/HEAD/pictures/fox.jpg).
- [Boss KO!](https://boss-ko.pages.dev/) by 李志博. In-game capture.
- [Boston Drive](https://acoh64.github.io/Boston-Drive/) by acoh64. [Published screenshot](https://github.com/acoh64/Boston-Drive/blob/main/dist/trailer/cab.jpg).
- [Boston University Simulator](https://bostonu.vercel.app/) by Allegra Hoddie. In-game capture.
- [Bounce Back](https://killedbyapixel.github.io/BounceBack/) by Frank Force. In-game capture.
- [Brushy Creek Adventures](https://orzelig.github.io/brushy-creek-adventures/) by orzelig. [Published screenshot](https://raw.githubusercontent.com/orzelig/brushy-creek-adventures/HEAD/docs/screenshot.jpg).
- [Bus 17 simulator](https://skitourer.github.io/bus-17-simulator/) by Skitourer. [Published screenshot](https://raw.githubusercontent.com/Skitourer/bus-17-simulator/HEAD/docs/screenshot-hd2d.png).
- [Bus Almaty 212](https://bess1lie.github.io/bus_almaty_212/) by bess1lie. [Published screenshot](https://github.com/bess1lie/bus_almaty_212/blob/main/docs/visual-overhaul/after/LIGHT-01/08-street-1365x768.png).
- [Cadde2027](https://cadde2027.com/) by Melih Karakelle. [Published screenshot](https://cadde2027.com/share-kadikoy.jpg).
- [Caltech Explorer](https://robertboy18.github.io/caltech-explorer/) by Robertboy18. [Published screenshot](https://raw.githubusercontent.com/Robertboy18/caltech-explorer/HEAD/docs/views/bike-ui.png).
- [Campus Walk](https://lsusimulator.com/) by Franz Escuzar. [Published screenshot](https://lsusimulator.com/og.jpg).
- [CDMX Roam](https://radar-normativo.com.mx/cdmx-roam/) by Quetzali Ramírez Guillen. [Published screenshot](https://radar-normativo.com.mx/cdmx-roam/og-card.jpg?v=922c2c0ee13df935).
- [ChronoRush](https://chronorush.fr/) by ChronoRush. [Published screenshot](https://chronorush.fr/previews/apercu-elan-01.webp).
- [Cinderwake](https://cinderwake.io/) by u/Affectionate_Bid6719. [Published screenshot](https://cinderwake.io/og-image.jpg).
- [Claude GTA (Port Solana)](https://silasedel.github.io/gta/) by silasedel. [Published screenshot](https://raw.githubusercontent.com/silasedel/gta/HEAD/docs/v2/plan/feedback_nov17_am/shot_02.webp).
- [Cold Smoke](https://moh4696.github.io/cold-smoke/) by Moh4696. [Published screenshot](https://raw.githubusercontent.com/Moh4696/cold-smoke/HEAD/docs/ride.jpg).
- [Cold Tires](https://coldtires.com/) by Tommaso. [Published screenshot](https://coldtires.com/card.jpg).
- [Copenhagen Twin](https://martincollignon.github.io/copenhagen-twin/) by martincollignon. [Published screenshot](https://github.com/martincollignon/copenhagen-twin/blob/main/docs/cleanup/hud-default.png).
- [CosmoMap](https://cosmomap.org/app/) by Alexander Rulkens. [Published screenshot](https://raw.githubusercontent.com/rulkens/cosmomap/HEAD/docs/screenshots/hero.gif).
- [Crashterra: Last Survivor](https://crashterra.vercel.app/) by Chuck. In-game capture.
- [Curvelo 3D](https://dmoliveira.github.io/curvelo-3d-minas-gerais-brasil/) by dmoliveira. [Published screenshot](https://raw.githubusercontent.com/dmoliveira/curvelo-3d-minas-gerais-brasil/HEAD/docs/images/direcao-livre.jpg).
- [Dahod Drive](https://drivemycity.vercel.app/) by Dhruv2430. In-game capture.
- [Dawg Daze](https://phytonking.github.io/dawg-daze/) by Avi Agola. In-game capture.
- [Dead Ronin](https://toltecs101.github.io/dead-ronin/play/) by VOIDMONKX. [Published screenshot](https://raw.githubusercontent.com/Toltecs101/dead-ronin/HEAD/media/gameplay.gif).
- [Deepavali in Mylapore](https://www.rahulm.me/experiments/diwali) by Rahul Mohanraj. In-game capture.
- [Deepglow](https://deepglow.suttonwwwen.workers.dev/) by Sutton. In-game capture.
- [Dirtline](https://dirtline.pages.dev/) by Alex St. Louis. [Published screenshot](https://dirtline.pages.dev/card.jpg).
- [Docking Mission](https://docking-mission.pages.dev/) by Fathur Adli Fauzi. [Published screenshot](https://docking-mission.pages.dev/img/share/preview.jpg).
- [Dockside at Dawn](https://docksideatdawn.com/) by Chong-U. [Published screenshot](https://docksideatdawn.com/media/trailer-poster.webp).
- [Donostia 360](https://donostia360.com/) by Sergio Arregui. [Published screenshot](https://donostia360.com/portada/compartir.jpg).
- [Downhill](https://erenciracioglu-dotcom.github.io/downhill/) by erenciracioglu-dotcom. [Published screenshot](https://raw.githubusercontent.com/erenciracioglu-dotcom/downhill/HEAD/docs/cover.jpg).
- [Downtown St. Louis](https://earlsimms.github.io/stl-downtown-prototype/) by earlsimms. [Published screenshot](https://raw.githubusercontent.com/earlsimms/stl-downtown-prototype/HEAD/preview-arch.png).
- [DriveBoston](https://markleary.github.io/drive-boston/) by markleary. [Published screenshot](https://raw.githubusercontent.com/markleary/drive-boston/HEAD/public/social-preview.jpg).
- [Dumb Luck](https://dumbluck.pages.dev/) by Ivan. [Published screenshot](https://dumbluck.pages.dev/ride.jpg).
- [Dust & Lead](https://inkstaid.github.io/dust-and-lead/) by Parul Aggarwal. In-game capture.
- [Earthwing](https://earthwing.pages.dev/) by anythingeverything556-blip. [Published screenshot](https://github.com/anythingeverything556-blip/browser-flight-sim/blob/main/docs/img-sky-noise-after.png).
- [Ede in 3D](https://rolandsmeenk.github.io/ede-in-3d/) by rolandsmeenk. [Published screenshot](https://raw.githubusercontent.com/rolandsmeenk/ede-in-3d/HEAD/assets/screenshots/oude-kerk.webp).
- [Elysia III](https://jasonmichalas.github.io/agent-demos/prompts/elysia/scene/) by @JasonMichalas. [Published screenshot](https://raw.githubusercontent.com/JasonMichalas/agent-demos/HEAD/prompts/elysia/scene/first.jpg).
- [Explore Oxford, 1897-1914](https://katadelos.github.io/oxford.js/) by Alan Slater. [Published screenshot](https://raw.githubusercontent.com/katadelos/oxford.js/HEAD/assets/preview.jpg).
- [Fall Up](https://kerem-turhan.github.io/fall-up/) by kerem-turhan. [Published screenshot](https://kerem-turhan.github.io/fall-up/poster.webp).
- [Find the Zoo Keeper](https://djai32521.github.io/Find_The_Zoo_Keeper/) by DigitalJoyAI. [Published screenshot](https://raw.githubusercontent.com/djai32521/Find_The_Zoo_Keeper/HEAD/og.png).
- [Frostline](https://frostline-coral.vercel.app/) by cloudberry. In-game capture.
- [Gen City Auto](https://greggman.github.io/gen-city-auto/) by greggman. [Published screenshot](https://github.com/zz85/slop-cities/blob/gh-pages/screenshots/other-gen-city-auto.jpg).
- [Georgetown Simulator](https://georgetownsimulator.netlify.app/) by larper. In-game capture. Map data © OpenStreetMap contributors.
- [Gethu Theru Auto III](https://an.ma/gethu/play/) by Vj Anma. In-game capture.
- [Go To Ann Arbor](https://mrubens.github.io/go-to-ann-arbor/) by mrubens. [Published screenshot](https://github.com/zz85/slop-cities/blob/gh-pages/screenshots/ann-arbor.jpg).
- [Grand Theft Auto: Vibe City](https://vibe-city-sg.vercel.app/) by realityzero. [In-game capture](https://vibe-city-sg.vercel.app/?freeroam=8).
- [Grand Theft Göteborg](https://mattias800.github.io/minigta/) by mattias800. [Published screenshot](https://raw.githubusercontent.com/mattias800/minigta/HEAD/docs/screenshot.png).
- [Groundswell](https://groundswell.tinycode.ai/) by Shuo Chang. [Published screenshot](https://groundswell.tinycode.ai/preview.jpg).
- [GT: Rivas City](https://im-raphou.github.io/GT-Rivas-City/) by im-raphou. In-game capture.
- [GTA Latur](https://aapla-latur.web.app) by abhishinde24. In-game capture.
- [GTA Udaipur](https://gta-udaipur-amber.vercel.app) by ejekanshjain. In-game capture.
- [GTA_SZ](https://gtasz.vercel.app) by linranff. [Published screenshot](https://media.githubusercontent.com/media/linranff/GTA_SZ/main/docs/media/readme/street-walk-sunset.jpg).
- [GTLDN](https://gtldn.uk/) by The Everything Studio. [Published screenshot](https://gtldn.uk/og.jpg).
- [Guerra del Centavo](https://guerradelcentavo.com/) by Sebastian Parra. In-game capture.
- [Harare3D](https://simandebvu.github.io/harare/) by simandebvu. [Published screenshot](https://raw.githubusercontent.com/simandebvu/harare/HEAD/assets/og.jpg).
- [Harvard Simulator](https://dev1niscool.github.io/harvard-simulator/) by Devin. [Published screenshot](https://dev1niscool.github.io/harvard-simulator/research/changes/yard-current.webp).
- [Helike](https://helike.io/) by Fanfulla. In-game capture.
- [Helsinki Rides](https://mattitynka.github.io/Helsinki-rides/) by MattiTynka. [Published screenshot](https://github.com/MattiTynka/Helsinki-rides/blob/main/apps/game/src/assets/senate-square-start.jpg).
- [Hidden Dragon](https://ascend8.vercel.app/) by Ben Cheung. [Published screenshot](https://ascend8.vercel.app/images/hidden-dragon-share.jpg).
- [Higashiyama at Blue Hour](https://alive-einstein.github.io/higashiyama-blue-hour/) by Alive Einstein. [Published screenshot](https://raw.githubusercontent.com/alive-einstein/higashiyama-blue-hour/HEAD/previews/scene-1.jpg).
- [Hong Kong Card Simulator (港卡模拟器)](https://game.xbuding.com/) by 布丁. [Published screenshot](https://game.xbuding.com/hong-kong-simulator.jpg?v=gangta-1).
- [Hood Sandbox](https://hood-sandbox.adam-021.workers.dev) by scootsmagoo. [Published screenshot](https://github.com/scootsmagoo/hood-sandbox/blob/main/docs/fixes/barrier-box-capitol-square.jpg).
- [Human Hours: Manhattan 2036](https://postagi.aryaniyappan.com/) by Aryan Iyappan. In-game capture.
- [Hush, Bear](https://vaidikv.github.io/hush-bear/) by VaidikV. [Published screenshot](https://raw.githubusercontent.com/VaidikV/hush-bear/HEAD/docs/media/gameplay.gif).
- [Illegal Operation](https://n1tr0maverick.github.io/illegal-operation/play/) by n1tr0maverick. [Published screenshot](https://github.com/n1tr0maverick/illegal-operation/blob/gh-pages/nt.jpg).
- [Joburg Street Walk](https://joburg-street-walk.vercel.app/) by Fred & Rods. In-game capture.
- [Jungle Cenote Temple](https://bench-portal.pages.dev/games/pixel-art-sunken-temple-diorama/) by Alexey Fateev. [Published screenshot](https://github.com/alesha-pro/bench-portal/blob/main/games/pixel-art-sunken-temple-diorama/cover.webp).
- [Kanto-mon](https://buringame.netlify.app/) by 坂本竜馬. In-game capture.
- [Kentucky State University 3D Campus](https://nischalspk.github.io/ksu-3d-campus-map/) by nischalspk. [Published screenshot](https://raw.githubusercontent.com/nischalspk/ksu-3d-campus-map/HEAD/docs/hunter-hall.jpg).
- [Kereta Malam](https://kereta-malam-2336.airyoasis16384.chatgpt.site/) by gilang lubis. [Published screenshot](https://kereta-malam-2336.airyoasis16384.chatgpt.site/social/kereta-malam.jpg).
- [Khokana Village Atlas](https://khokana.live/) by Prensu. [Published screenshot](https://raw.githubusercontent.com/Prensu/Khokana-3d-Atlas/HEAD/docs/walk.jpg).
- [Kitesurf at Golden Hour](https://kitesurf-golden-hour.vercel.app/) by Divy. In-game capture.
- [Kuznechnoe](https://skulitom.github.io/Kuznechnoe/) by skulitom. [Published screenshot](https://github.com/skulitom/Kuznechnoe/blob/main/docs/memories/campfire.webp).
- [LA TwoPointFive](https://maxmbay.github.io/la2point5/) by @choice_fielder. [In-game capture](https://maxmbay.github.io/la2point5/play.html). © OpenStreetMap contributors, USGS 3DEP, USDA NAIP 2024, US Census TIGER.
- [Larp Theft Auto: The 6](https://gta-the-6.onrender.com/explore.html) by @seifos & @ElkhoulyYouseph. [Published screenshot](https://raw.githubusercontent.com/Youseph-Elkhouly/gta-the-6/HEAD/city/assets/site/clips/streetcar-504.webp).
- [Leuven Social](https://leuven.exe.xyz/) by basteau. [Published screenshot](https://github.com/basteau/leuven.social/blob/main/docs/figure-far-beside-walker.jpg).
- [Lisboa](https://lisboa-walk-production.up.railway.app/) by RICARD0. [Published screenshot](https://raw.githubusercontent.com/ricardosilva1998/lisboa-walk/HEAD/menu/landing/pic/hero-tram-1280.webp).
- [Little Mississauga](https://sauga.mohameda.li) by moeealii. [Published screenshot](https://raw.githubusercontent.com/moeealii/little-mississauga/HEAD/docs/images/hero-night.png).
- [Little Planet 3D](https://juniorvazprof-lgtm.github.io/Miniplanet/mini-planet.html) by AIByteCrafter. In-game capture.
- [Lone Star Run](https://lone-star-run.vercel.app) by rayha-m. [Published screenshot](https://raw.githubusercontent.com/rayha-m/lone-star-run/HEAD/docs/screenshot-capitol.png).
- [LUNE](https://dream.hello.cx/) by Hakimi Eiqbal. [Published screenshot](https://dream.hello.cx/lune-share.jpg).
- [Luoyang City](https://davidshang93.github.io/luoyang-city/) by davidshang93. [Published screenshot](https://github.com/davidshang93/luoyang-city/blob/main/docs/compare-2026-11-14-models/09_驾驶视角.jpg).
- [LUX](https://city.donmutti.com) by donmutti. In-game capture.
- [Marine Drive](https://parthgit0.github.io/marine-drive/) by Parthgit0 and Boris Bikes contributors. In-game capture.
- [MBZ Horizon](https://mbz-horizon.netlify.app/) by Muhammad Bin Zohaib. In-game capture.
- [McGill Simulator](https://mcgillsimulator.com/) by @autobrik. In-game capture.
- [Merkato Minibus](https://merkato-minibus.netlify.app/) by nguseyxc92. In-game capture.
- [Messenger: Hometown Edition](https://akashrajeev.github.io/messenger-hometown/) by akashrajeev. [Published screenshot](https://github.com/akashrajeev/messenger-hometown/blob/main/capture-clone/hometown-kerala4.png).
- [MicroDuck: The Last Pollinator](https://microduck.ribbedglove1024.chatgpt.site/) by @asub927. In-game capture.
- [Monster Climb](https://hectorvfx.itch.io/monster-climb) by hectorvfx. [Published screenshot](https://img.itch.zone/aW1nLzM0NDk2MjIwLmpwZw==/original/xJ9h2m.jpg).
- [Montreux Drift](https://montreux-drift.pages.dev/) by @bchapuis. [Published screenshot](https://github.com/zz85/slop-cities/blob/gh-pages/screenshots/montreux.jpg).
- [Moonlight Mischief](https://moonlight-mischief-jack-1102.lively-rhea-3581.chatgpt.site/) by Manycore Tech. In-game capture.
- [Mpls Drive](https://sometimesfunctional.com/mpls-drive/) by amaryland87. In-game capture.
- [Multiworlds](https://multiroads.vercel.app/multiworlds/) by Abhinav Pullela. In-game capture.
- [Nacre](https://ainthropos.itch.io/nacre) by Ainthropos. [Published screenshot](https://img.itch.zone/aW1hZ2UvNTQ3ODY0MS8zMzA5Mjk3NC5qcGc=/original/%2BS10xg.jpg).
- [Neon Tennis](https://djai32521.github.io/Neon_Tennis/) by DigitalJoyAI. [Published screenshot](https://raw.githubusercontent.com/djai32521/Neon_Tennis/HEAD/docs/game_ko.png).
- [Next Stop, Lah!](https://busdriver.sg/) by Zayne Zhang. [Published screenshot](https://busdriver.sg/card.jpg). [Project share image](https://github.com/zeyu2001/busdriver.sg/blob/main/public/card.jpg). Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). [Project credits](https://github.com/zeyu2001/busdriver.sg#credits).
- [NK GTA](https://nkgta.0sk.ar) by oskarrough. In-game capture.
- [Noosa Heads in 3D](https://noosa.tongesy.com/) by Scott Tonges. [Published screenshot](https://noosa.tongesy.com/f/602ec936529a5266.jpg).
- [Notre Damn](https://cathedral-walk.openai.chatgpt.site/) by Thomas Ricouard, OpenAI. [Published screenshot](https://developers.openai.com/showcase/notre-damn/first-nave.webp).
- [OpenKFC](https://openkfc.com/) by Comedian1926. [Published screenshot](https://raw.githubusercontent.com/Comedian1926/OpenKFC/HEAD/docs/views/zhou-aerial.webp).
- [Paris Atlas](https://paris-atlas-street-explorer.openai.chatgpt.site/) by Thomas Ricouard, OpenAI. [Published screenshot](https://developers.openai.com/showcase/paris-atlas/place-de-lopera-at-dusk.webp).
- [Parkbound](https://play-parkbound.rameadows.chatgpt.site/) by Rusty Meadows. [Published screenshot](https://cdn.openai.com/devhub/showcase/parkbound/courses-b5a0c51425d9.webp).
- [Paseo Providencia](https://providencia.pedro-bahamondes.com/) by pibahamondesw. In-game capture.
- [Penn Simulator](https://upennsim.com/) by Vedh Ramesh. [Published screenshot](https://upennsim.com/og.png).
- [Penza Taxi](https://mikky-a.github.io/penza-taxi/) by mikky-a. In-game capture.
- [Physics museum](https://astra-museum-of-motion.openai.chatgpt.site/) by Katia Gil Guzman, OpenAI. In-game capture.
- [PING-PONG: Circular Brick Challenge](https://waterinfor.github.io/Game-PING_PONG/web/) by waterinfor. [Published screenshot](https://github.com/waterinfor/Game-PING_PONG/blob/main/assets/poster.jpg).
- [Plasma Pong](https://kim0.github.io/ppong/) by kim0. In-game capture.
- [Play Kolkata](https://playkolkata.site/) by onirbanhere. [Published screenshot](https://playkolkata.site/og.jpg).
- [Porto Ride](https://porto-ride.vercel.app/) by talktorobson. [Published screenshot](https://porto-ride.vercel.app/share.jpg).
- [Pune Open City](https://pune-open-city.vercel.app) by prajwal080501. In-game capture.
- [Quête d’Akwa](https://akwa.jiordiviera.me/) by Jiordi Kengne. [In-game capture](https://akwa.jiordiviera.me/jouer/?quality=light). Map data © OpenStreetMap contributors.
- [Rain City](https://arrypandher.github.io/rain-city-vancouver/) by ArryPandher. [Published screenshot](https://raw.githubusercontent.com/ArryPandher/rain-city-vancouver/HEAD/docs/screenshots/downtown-driving.webp).
- [Ratikka](https://ratikka.emiliarepo.dev) by emiliarepo. [Published screenshot](https://raw.githubusercontent.com/emiliarepo/ratikka/HEAD/docs/images/train.jpg).
- [Real World: New York City](https://real-world-new-york-city.onrender.com/) by emaxsaun. [Published screenshot](https://raw.githubusercontent.com/emaxsaun/real-world-new-york-city/HEAD/hero.jpg).
- [Recife Antigo](https://eduardocruz.com/recife) by Eduardo Cruz. [Published screenshot](https://eduardocruz.com/_games/recife/og.jpg).
- [REDLINE: Shinkai Nights](https://redline.aryaajitnair.chatgpt.site/) by Arya Nair. In-game capture.
- [Rhyflitzer](https://rhyflitzer.ch) by Andreas Imboden. [Published screenshot](https://raw.githubusercontent.com/freaxnx01/game-rhyflitzer/HEAD/docs/gallery/plattform-auto-1920.jpg).
- [Ride Around Cambridge](https://ridecambridge.com/) by abdumajid_3001. In-game capture.
- [RIVE 37 GT](https://cdlm-driver.vercel.app/) by xLillium. [Published screenshot](https://raw.githubusercontent.com/xLillium/cdlm-driver/HEAD/docs/images/clio-guinguette.jpg).
- [River Lab](https://rakeshreddy06.github.io/river-lab/) by rakeshreddy06. In-game capture.
- [Riyadh 360](https://aymn74.github.io/riyadh-360/) by Aymn74. [Published screenshot](https://raw.githubusercontent.com/Aymn74/riyadh-360/HEAD/docs/hero.jpg).
- [Rocky Top Walkabout](https://cameronhauverreeves.github.io/rocky-top-walkabout-play/) by Cameron Hauver-Reeves. In-game capture.
- [Salt Spring World](https://saltspring.world/) by Antoine Meunier. [Published screenshot](https://saltspring.world/salt-spring-world.jpg).
- [Santa Sleigh Delivery](https://harpreetsahota204.github.io/xmas_game/) by harpreetsahota204. In-game capture.
- [Santísima Trinidad](https://playtierrafirme.com/trinidad/) by u/bimbimejia93. In-game capture.
- [Second Melbourne](https://second.melbourne/) by [Bryce Adams](https://x.com/bryceadams/status/2134554577047618034) and Oomba. [Yarra share image](https://second.melbourne/assets/second-melbourne-yarra.jpg). Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). [Full data and asset credits](https://second.melbourne/credits.html).
- [Sevilla Sim](https://rnachoc.github.io/sevilla-sim/) by rnachoc. [Published screenshot](https://github.com/zz85/slop-cities/blob/gh-pages/screenshots/seville.jpg).
- [Shadow Protocol](https://shadow-protocolnt23.vercel.app/) by Nalin Tuscano. In-game capture.
- [Shanghai Roam](https://shanghai.datiaomao.com/) by YakirLove. [Published screenshot](https://raw.githubusercontent.com/YakirLove/ShangHai/HEAD/docs/acceptance/0.2.0/screenshots/V1-golden.png).
- [Shibuya Three.js](https://shibuya.kumodeck.app/) by @sara_kumodeck. [Published screenshot](https://shibuya.kumodeck.app/og.png).
- [Singapore in 3D](https://sg3d.chazrt.com/) by Roy Tan. [Published screenshot](https://sg3d.chazrt.com/share.jpg).
- [Skywing](https://skywing.dbilotti.chatgpt.site/) by Daniel Bilotti. [In-game capture](https://skywing.dbilotti.chatgpt.site/play).
- [Slop Calgary](https://slop-calgary.edwinzhang.com) by @edwinzhng. [Published screenshot](https://github.com/zz85/slop-cities/blob/gh-pages/screenshots/calgary.jpg).
- [Slop Geneva](https://emmanpi.github.io/slop-geneva/) by emmanpi. [Published screenshot](https://github.com/zz85/slop-cities/blob/gh-pages/screenshots/geneva.jpg).
- [Slop Glens Falls](https://strapcat.github.io/slop-glens-falls/?city=glensfalls) by strapcat. [Published screenshot](https://raw.githubusercontent.com/strapcat/slop-glens-falls/HEAD/tools/gf/screenshots/cc-buckley-golden.png).
- [SLOP HEAVEN: ASCENSION](https://slop-studios.itch.io/slop-heaven-ascension) by Slop Studios. [Published screenshot](https://img.itch.zone/aW1hZ2UvNTYzODg5OC8zNDA3MTU3Mi5qcGc=/original/c1WIaJ.jpg).
- [Slop Helsinki](https://kinotus.github.io/slop-helsinki/) by kinotus. [Published screenshot](https://github.com/zz85/slop-cities/blob/gh-pages/screenshots/helsinki.jpg).
- [Slop Kahramanmaraş](https://mhmmd5225.github.io/SLOPMARAS/) by mhmmd5225. [Published screenshot](https://github.com/zz85/slop-cities/blob/gh-pages/screenshots/kahramanmaras.jpg).
- [Slop Kazan](https://kazan.adelnz.com/) by meoyawn. [Published screenshot](https://raw.githubusercontent.com/meoyawn/slop-kazan/HEAD/src/assets/kazan-preview.webp).
- [Slop Nairobi](https://briankariuki.github.io/slop-nairobi/) by @briankariuki. [Published screenshot](https://raw.githubusercontent.com/briankariuki/slop-nairobi/HEAD/screenshots/nairobi.jpg).
- [Slop Niseko](https://dash122.github.io/ski_map/) by dash122. [Published screenshot](https://dash122.github.io/ski_map/icons/og-image.jpg).
- [Slop Seattle](https://treycausey.github.io/slop-seattle/) by treycausey. [Published screenshot](https://github.com/zz85/slop-cities/blob/gh-pages/screenshots/seattle.jpg).
- [Slop Shenzhen](https://slop.sztechsafari.com/) by skyh24. [Published screenshot](https://raw.githubusercontent.com/skyh24/slop-shenzhen/HEAD/assets/13-chaoji.png).
- [Slop Taipei](https://sc0vu.github.io/slop-taipei/) by sc0Vu. [Published screenshot](https://github.com/zz85/slop-cities/blob/gh-pages/screenshots/taipei-sc0vu.jpg).
- [Slop Tehran](https://sloptehran.amirrangeryr.workers.dev/) by AmirRangerYr. [Published screenshot](https://github.com/zz85/slop-cities/blob/gh-pages/screenshots/tehran.jpg).
- [Slop Uruapan](https://riantorres1975.github.io/slop-uruapan/) by riantorres1975. [Published screenshot](https://github.com/riantorres1975/slop-uruapan/blob/main/docs/screenshots/uruapan-webgl2.png).
- [Slop Utrecht](https://bertt.github.io/slop-utrecht/) by @berttemme. [Published screenshot](https://github.com/zz85/slop-cities/blob/gh-pages/screenshots/utrecht.jpg).
- [Slop València](https://yurtarmehmet.github.io/slop-valencia/) by @yurtarmehmet. [Published screenshot](https://github.com/zz85/slop-cities/blob/gh-pages/screenshots/valencia.jpg).
- [Slop Zürich](https://zurich.pocketswitzerland.ch) by colorfield. [Published screenshot](https://github.com/zz85/slop-cities/blob/gh-pages/screenshots/zurich.jpg).
- [Sorato](https://aikautau.work/labs/sorato/play/) by aikautau. In-game capture.
- [Space Force Z](https://chromagolem.itch.io/space-force-z) by Chroma Golem. [Published screenshot](https://img.itch.zone/aW1hZ2UvNTcwMjA0MC8zNDQ3MDA3My5qcGVn/original/mGM6UQ.jpeg).
- [Spellforge](https://spellforge.expo.app/) by Vano Peradze. [Published screenshot](https://spellforge.expo.app/og.jpg).
- [Starship Cards](https://hihihi-starship-cards.yyd3356533.chatgpt.site/play/) by hihihi. In-game capture.
- [Starwright](https://jsmith0475.github.io/Starwright/) by Jerry Smith. [Published screenshot](https://raw.githubusercontent.com/jsmith0475/Starwright/HEAD/media/trailer-preview.gif).
- [Street Level](https://ergiismahili.github.io/revere-street-drive/) by ErgiIsmahili. [Published screenshot](https://github.com/ErgiIsmahili/revere-street-drive/blob/main/tests/golden/revere-beach-blvd.png).
- [Streetahari](https://streetahari.lowkeybuilds.dev/) by Aayush Budhathoki. [Published screenshot](https://raw.githubusercontent.com/Aayush0966/Streetahari/HEAD/docs/screenshot.jpg).
- [Streets of Prague](https://play.streetsofprague.com/) by Jonáš Jančařík. [Published screenshot](https://raw.githubusercontent.com/jonasjancarik/streets-of-prague/HEAD/site/media/og.jpg).
- [Subotica 3D Explorer](https://subotica.pavliukov.com/) by apavliukov. [Published screenshot](https://subotica.pavliukov.com/social-preview.jpg).
- [Sugarbowl](https://sugarbowl-resort.replit.app/) by Samuel Spitz. In-game capture.
- [Sunfall: The One World](https://game-live.unseenseven.com/) by Unseenseven. In-game capture.
- [Sunset Clash](https://sunset-clash.vercel.app/) by czarr122123. In-game capture.
- [Sunwake](https://sunwake-the-last-light.openai.chatgpt.site/) by Thomas Ricouard, OpenAI. In-game capture.
- [SuperSimulator](https://supersim.raviolelabs.com/) by LeRaviole. [Published screenshot](https://supersim.raviolelabs.com/supersimulator.jpg).
- [Svrljig Auto Theft](https://svrljig-auto-theft.comanjoni.workers.dev/) by Aleksandar Bogdanović. [Published screenshot](https://svrljig-auto-theft.comanjoni.workers.dev/og.jpg).
- [Sweet Roam](https://sweetroam.com/) by project7. [Published screenshot](https://sweetroam.com/social.jpg).
- [Terra Africana](https://ta.bomajosiah.com/) by @heyboma. [Published screenshot](https://ta.bomajosiah.com/og.png).
- [The Floor Is Lava](https://flxrnc.github.io/the-floor-is-lava/) by flxrnc. [Published screenshot](https://raw.githubusercontent.com/flxrnc/the-floor-is-lava/HEAD/media/leap.webp).
- [Tidemote](https://tidemote.com/) by Tyler Hallada. [Published screenshot](https://raw.githubusercontent.com/thallada/tidemote/HEAD/docs/media/lab.jpg).
- [Times Table](https://play-times-table.netlify.app/) by Ethan Mollick. In-game capture.
- [Tirri Rush](https://tirri-rush.pages.dev/) by jha-om. In-game capture.
- [Tokyo Free Roam](https://tokyo.liko.page) by Ralphbupt. [Published screenshot](https://github.com/Ralphbupt/tokyo-free-roam/blob/main/public/districts/shibuya.webp).
- [Toshkent 3D](https://tashkent-3d.ulussolutions.uz) by DIY0R. [Published screenshot](https://raw.githubusercontent.com/DIY0R/tashkent-3d/HEAD/docs/media/fly.jpg).
- [Trapitos](https://www.trapitos.xyz/) by Tomás Cerdeira. [Published screenshot](https://raw.githubusercontent.com/tomcerdeira/trapitos/HEAD/docs/la-boca.jpg).
- [Trudering open world](https://marcelpetrick.github.io/trudering-open-world/) by marcelpetrick. [Published screenshot](https://raw.githubusercontent.com/marcelpetrick/trudering-open-world/HEAD/docs/img/readme-car.png).
- [Ttak Stop](https://ttak-stop.web.app/) by 유스비. In-game capture.
- [Twenty Thousand Leagues Under the Seas](https://20000leagues.rionwu.com/) by Rion Wu. In-game capture.
- [UCLA Campus World](https://uclasimulator.com/) by Tyler Xiao. In-game capture.
- [UCSB Campus Simulator](https://ucsb-simulator.netlify.app/) by Joe Sabado. [Published screenshot](https://ucsb-simulator.netlify.app/og.jpg).
- [UMass Simulator](https://www.umasssimulator.com/) by Shrey. [Published screenshot](https://github.com/ShreyanshMisra/umass-simulator/blob/main/docs/rec-room/venue.webp).
- [Valdrada](https://huggingface.co/spaces/mehmetkeremturkcan/valdrada) by @mkturkcan. [Published screenshot](https://github.com/mkturkcan/valdrada/blob/main/docs/assets/tutorials/cameras_chase_2.jpg).
- [Vancouver in Code](https://vancouver.borodutch.com) by backmeupplz. [Published screenshot](https://raw.githubusercontent.com/backmeupplz/vancouver/HEAD/public/og.jpg).
- [Vanderbilt Simulator](https://vanderbiltsimulator.com/) by @sefika_ozturk_. In-game capture.
- [Vapi Hustle](https://vapi-hustle.vercel.app) by EklavyaGoyal17. [Published screenshot](https://raw.githubusercontent.com/EklavyaGoyal17/Vapi-Hustle/HEAD/docs/screenshots/vapi_gidc.jpg).
- [Velvetwing: Five Gardens](https://velvetwing-five-gardens.festivepause16.chatgpt.site/) by holyfeng. In-game capture.
- [Vibe City](https://vibecityy.vercel.app) by anikchand461. In-game capture.
- [Virtua City: New York](https://virtua.city/united-states/new-york-city) by Omar Skalli. [Published screenshot](https://virtua.city/og/united-states/new-york-city.jpg).
- [Virtual Waterloo](https://waterloo.hanzpo.com/) by hanz. [Published screenshot](https://waterloo.hanzpo.com/og.jpg).
- [Void Explorer](https://void-explorer.openai.chatgpt.site/) by Thomas Ricouard, OpenAI. In-game capture.
- [web.bornheim](https://nixblick.github.io/web.bornheim/) by nixblick. [Published screenshot](https://nixblick.github.io/web.bornheim/assets/site/hero.jpg).
- [Wien Freifahrt](https://apptor.at/wien/) by Apptor. [Published screenshot](https://apptor.at/spiele/wien.jpg).
- [Windpost](https://sangcodex.github.io/Windpost/) by sangcodex. [Published screenshot](https://raw.githubusercontent.com/sangcodex/Windpost/HEAD/docs/media/walk-interior.gif).
- [worldhood](https://worldhood.org/) by Lasse Saari. [Published screenshot](https://raw.githubusercontent.com/worldhood/worldhood/HEAD/docs/media/kauppatori-gulls.jpg).
- [Wuhan Roam](https://lightyearzh.github.io/slop-wuhan/) by LightYearZh. [Published screenshot](https://raw.githubusercontent.com/LightYearZh/slop-wuhan/HEAD/docs/screenshots/yellow-crane.png).
- [XMAS GLITCH](https://vladasanadev.github.io/xmasglitch/) by vlada kan. [Published screenshot](https://github.com/vladasanadev/xmasglitch/blob/main/docs/bay.jpg).
- [Yavatmal: Postal Ground](https://ajzz1234.github.io/yavatmal-postal-ground/) by ajzz1234. [In-game capture](https://ajzz1234.github.io/yavatmal-postal-ground/?mode=normal).
- [Zhujiang New Town](https://blessxu.cn/project/zhujiang-city/) by dearfaint. [Published screenshot](https://raw.githubusercontent.com/dearfaint/slop-guangzhou/HEAD/docs/screenshots/night-river.jpg).
- [Запоріжжя](https://www.vltansky.com/zp) by Vlad Tansky. [Published screenshot](https://github.com/vltansky/zp/blob/main/changes/2026-12-27-fab2bdc6-c456-4e44-a81a-0d36fd8ba631.jpg).

## December 27 additions

These 480 × 270 images come from live, in-frame gameplay after a control check. The original creators retain their work.

- [Doha by bike](https://dohabybike.app/) by VJ (643c05d9d08b.webp)
- [Shibuya Afterglow](https://sites.uravation.com/shibuya-afterglow/) by SuguruKun_ai (e40ac4772d77.webp)
- [Drive Around SF](https://drivearoundsf.com/) by Kashish Gupta (2610da100fe0.webp)
- [Limestone & Leaves](https://iusimiulator.netlify.app/) by Grant Seitz (40381d455dab.webp)
- [Carleton Campus Simulator](https://carleton-campus-simulator.vercel.app/) by Riyan Ahmed (c1d7f7be719a.webp)
- [Elbfahrt](https://elbfahrt.online/) by Achim Krüger (2acc3399ac96.webp)
- [Querétaro 3D](https://queretaro-en-3d.vercel.app/) by Isaac Capitanachi (cbfb93c86be8.webp)
- [Tufts Campus Sim](https://tuftssimulator.com/) by David (d055de5f3863.webp)
- [Warrior Walk](https://merrimack-college-campuswalk.netlify.app/) by Boosh (db558d04d909.webp)
- [Manipal Walk](https://manipal-walk.vercel.app/) by Syed Suhaan (fc261a32603b.webp)

## December 28 courtyard capture

- [Alhambra](https://alhambra.lazaroes.com/en/) by [David Lázaro Esparcia](https://x.com/_dlazaro/status/2137677836668612673). [Desktop gameplay capture](https://github.com/IshanGoyal/world-index/actions/runs/52428811043/job/162182872813) of the cat in the Court of the Lions.

## December 29 submissions

- Senja District by Jrx ID ([b3b385d7805b](art/b3b385d7805b.webp)). Frame from the [reviewed launch](https://wises-tech.github.io/senja-district/).
- Seraph by Леназ Фагам ([c143d7b5b738](art/c143d7b5b738.webp)). Frame from the [reviewed launch](https://lzeray.github.io/Seraph/).
- Kayal Endless by nvlnav ([1a989ce900b1](art/1a989ce900b1.webp)). Frame from the [reviewed launch](https://nvlnav.github.io/kayal-endless/).
- Starport by duliangkuan ([90e7727538c5](art/90e7727538c5.webp)). Frame from the [reviewed launch](https://duliangkuan.github.io/tieda-gta/).
- Lantern Town Square by zalo ([3777a86a4851](art/3777a86a4851.webp)). Frame from the [reviewed launch](https://zalo.github.io/LanternTown/town/).
- Pine Hollow by loktar00 ([8623c32a6711](art/8623c32a6711.webp)). Frame from the [reviewed launch](https://loktar00.github.io/pine-hollow/).
- Afterglow by Max-code0101 ([af7e8862df80](art/af7e8862df80.webp)). Frame from the [reviewed launch](https://afterglow-green.vercel.app/).
- FAAFO by VampiricCyborg ([34f5c2586c04](art/34f5c2586c04.webp)). Frame from the [reviewed launch](https://vampiriccyborg.github.io/FAAFO/).
- Feeling Free by arjunkshah12345-hash ([50ca39ab9498](art/50ca39ab9498.webp)). Frame from the [reviewed launch](https://arjunkshah12345-hash.github.io/feeling-free/).
- Freedom City by Netanel1010 ([c0846fea469f](art/c0846fea469f.webp)). Frame from the [reviewed launch](https://netanel1010.github.io/freedom-city/).
- Haan Crossroad by jeiel85 ([1273fdf59bda](art/1273fdf59bda.webp)). Frame from the [reviewed launch](https://jeiel85.github.io/haan-3d-gta/).
- Midnight Grid by mikenevermiss ([10cdd70d9550](art/10cdd70d9550.webp)). Frame from the [reviewed launch](https://mikenevermiss.github.io/midnight-grid/).
- MyClawn City by 20vision ([d06d4ce433ac](art/d06d4ce433ac.webp)). Frame from the [reviewed launch](https://20vision.github.io/myclawn-city/).
- Roadster by NadirAliOfficial ([c33562c1a9c8](art/c33562c1a9c8.webp)). Frame from the [reviewed launch](https://nadiraliofficial.github.io/roadster/).
- Formosa Flight by Harry Ng ([3290afd0958f](art/3290afd0958f.webp)). Frame from the [reviewed launch](https://formosa-flight.harryworld.workers.dev/).
- Pocketbound: The Firefly Line by Sairam Koppula ([1d1260b9b2aa](art/1d1260b9b2aa.webp)). Frame from the [reviewed launch](https://pocketbound-game.vercel.app/).
- The World Within by Toxic Epoch ([06224794d90c](art/06224794d90c.webp)). Frame from the [reviewed launch](https://the-world-within.toxicepoch.chatgpt.site/).
- Photoreal Room by nkondo-ft ([f03510560e17](art/f03510560e17.webp)). Frame from the [reviewed launch](https://nkondo-ft.github.io/photoreal-room-web/).
- Aurora Atelier by thefuturrjfhejh ([e5e9f55d99c4](art/e5e9f55d99c4.webp)). Frame from the [reviewed launch](https://thefuturrjfhejh.github.io/aurora-atelier/Aurora.html?v=51).
- Bird Heights by birnimal ([b1eca3d7136c](art/b1eca3d7136c.webp)). Frame from the [reviewed launch](https://birdheights.birnimal.net/).
- Cherry Blossom Hollow by Maeva ([dd515f07fc98](art/dd515f07fc98.webp)). Frame from the [reviewed launch](https://cherry-blossom-hollow.icyleopard1.chatgpt.site/).
- Kowloon 1989 by Nailai7981 ([bc2867ed3a0e](art/bc2867ed3a0e.webp)). Frame from the [reviewed launch](https://nailai-ai-dll.github.io/kowloon/).
- Long Way Home by ankan_coder ([7c9a27a28126](art/7c9a27a28126.webp)). Frame from the [reviewed launch](https://long-way-home-hooghly.trueoatmeal256.chatgpt.site/).
- Pinevale Alpine Railway by 饮冰室书童 ([b066723d8338](art/b066723d8338.webp)). Frame from the [reviewed launch](https://pinevale-alpine-railway.richard-mart-0470.chatgpt.site/).
- Snow Castle by Crypto Kit ([b7ebb75b9f8f](art/b7ebb75b9f8f.webp)). Frame from the [reviewed launch](https://eliz-ice-kingdom-northstar.sparklingnashi64.chatgpt.site/).
- Tidebound: Sunshard Isles by Ark ([631f8e479260](art/631f8e479260.webp)). Frame from the [reviewed launch](https://tidebound-sunshard-isles.tweedychaff128.chatgpt.site/).
- Tiger Mountain Flight by Zachary Wiesenthal ([d29ea26dba42](art/d29ea26dba42.webp)). Frame from the [reviewed launch](https://tiger-mountain-flight.zachweezy.chatgpt.site/).
- 朧町 by フライングマン ([0ec8fb0908ee](art/0ec8fb0908ee.webp)). Frame from the [reviewed launch](https://play-v121.workspace-999917.chatgpt.site/).
- Sunflower Drive by sepehr071 ([54e0171a71fd](art/54e0171a71fd.webp)). Frame from the [reviewed launch](https://sepehr071.github.io/sunflower-drive/).
- Yuguang Islands by MoyuChief ([eabb2d1d690c](art/eabb2d1d690c.webp)). Frame from the [reviewed launch](https://yuguang-islands.pages.dev/).
- Last Train: Shinjuku by 佐田圭一朗 ([04e00bda8966](art/04e00bda8966.webp)). Frame from the [reviewed launch](https://demo.csadvan.com/ai_game3/v3.html).
- Yuanhai by joey ([7fd3ccdb4a92](art/7fd3ccdb4a92.webp)). Frame from the [reviewed launch](https://yuanghai-ocean-voyage.curvedfolio19.chatgpt.site/).
- Kandy Drive by Hamdhan Hasmy ([3776987bd2b9](art/3776987bd2b9.webp)). Frame from the [reviewed launch](https://kandydrive.hamdhan.com/).
- Katwijk in 3D by Gert ([90b15327a560](art/90b15327a560.webp)). Frame from the [reviewed launch](https://kaart.katwijkuitslag.nl/).
- Ridgeway Simulator by Ammar Adam ([a1438bc4bc5b](art/a1438bc4bc5b.webp)). Frame from the [reviewed launch](https://ridgewaysimulator.xyz/).
- Astra Marsh by JonBMcGuire ([a0090068dcd7](art/a0090068dcd7.webp)). Frame from the [reviewed launch](https://the-marsh-that-catches-stars.jonathanmcguire.chatgpt.site).
- Cassini-Huygens by Burntgogi ([dba32b26fefc](art/dba32b26fefc.webp)). Frame from the [reviewed launch](https://burntgogi.github.io/Cassini-Huygens/).
- El Volcán 3D by tavobarrientos ([d63eca7eee05](art/d63eca7eee05.webp)). Frame from the [reviewed launch](https://el-volcan-3d.famedbrownie3.chatgpt.site/).
- Hampi 1520: Vittala Bazaar by geekylax ([fc8b35cb0edf](art/fc8b35cb0edf.webp)). Frame from the [reviewed launch](https://hampi.geekylax.store/).
- Peachcloud Isle by noah_z_zhang ([85d29b2ee48b](art/85d29b2ee48b.webp)). Frame from the [reviewed launch](https://peachcloud-garden.noah-zixin-z-2289.chatgpt.site/).
- Stillwater: The Abandoned House by 0xnormal_ ([c6b3b8e1337e](art/c6b3b8e1337e.webp)). Frame from the [reviewed launch](https://stillwater-abandoned-house.cleanfluke32.chatgpt.site/).
- Sunwake by ada0211dada ([14e9bb029f48](art/14e9bb029f48.webp)). Frame from the [reviewed launch](https://sunwake.pages.dev/).
- Guangzhou River Atlas by YeungByman ([5f58be93c141](art/5f58be93c141.webp)). Frame from the [reviewed launch](https://gz-river-atlas.magicallatch16.chatgpt.site/).
- Tescar Miami Free Roam by Abid Guliyev ([113fcd08e927](art/113fcd08e927.webp)). Frame from the [reviewed launch](https://tescar.hushedessay8.chatgpt.site/).

- Forty Acres by Palash Pawar ([fc4b78fb8920](art/fc4b78fb8920.webp)). Frame from the [reviewed launch](https://ut-austin-simulator.vercel.app/).
- Rabbitville by Jacob York ([c465818e4609](art/c465818e4609.webp)). Frame from the [reviewed launch](https://sdsu-simulator.vercel.app/).
- Ohio State Simulator by Alex ([8871cc0e330a](art/8871cc0e330a.webp)). Frame from the [reviewed launch](https://ohiostatesimulator.vercel.app/).
- GMC 3D by Queen ([0d2d952fc1f9](art/0d2d952fc1f9.webp)). Frame from the [reviewed launch](https://gmc3d.up.railway.app/).
- Gelsenkirchen-Buer in 3D by Kevin Wittek ([cecccaea3079](art/cecccaea3079.webp)). Frame from the [reviewed launch](https://buer.wittek.dev/).
- Grand Theft Apelsin: Yaffo by Aleksei Stepin ([b23a6d161a3a](art/b23a6d161a3a.webp)). Frame from the [reviewed launch](https://yaffo.pages.dev/).
- Jadavpur University by Uttaran Bera ([18370ca6e345](art/18370ca6e345.webp)). Frame from the [reviewed launch](https://campus-sim-ju.pages.dev/).
- Kolkata, an open city by Debojyoti ([80a14c9eb39b](art/80a14c9eb39b.webp)). Frame from the [reviewed launch](https://kolkata-open-city.vercel.app/).
- Krasnoyarsk 1:1 by r1aven15 ([bc7c03f3f9d2](art/bc7c03f3f9d2.webp)). Frame from the [reviewed launch](https://r1aven15.github.io/krasnoyarsk-3d/).
- Greenwich Simulator by Hitanshu Ketan ([83e3531ef5eb](art/83e3531ef5eb.webp)). Frame from the [reviewed launch](https://hitanshu8141.github.io/greenwichsimulator/).
- Imperial College Walk by shubh gupta ([efa550e6dee2](art/efa550e6dee2.webp)). Frame from the [reviewed launch](https://imperial-sim-shubhxho.vercel.app/).
- UW–Madison Simulator by Caden ([5e3136b32bba](art/5e3136b32bba.webp)). Frame from the [reviewed launch](https://uwmadisonsimulator.com/).
- Manchester Simulator by Ammar Alnwylaty ([47ff09f0442e](art/47ff09f0442e.webp)). Frame from the [reviewed launch](https://ammar-lby.github.io/uom-simulator/).
- Delhi Drive by Kushal Vijay ([97dc97e8cff8](art/97dc97e8cff8.webp)). Frame from the [reviewed launch](https://delhi-drive.kushalvijay-msft.chatgpt.site/).
- Métro Boulot Dodo by TrixxLab ([46b5cdc8ab6b](art/46b5cdc8ab6b.webp)). Frame from the [reviewed launch](https://pixelstudio-4io.pages.dev/).
- uOttawa Simulator by Beni Inganji ([18ea9b967a8a](art/18ea9b967a8a.webp)). Frame from the [reviewed launch](https://uosimulator.beninobel.com/).
- Shehar: Pune by Harshal88s ([fba2249afa04](art/fba2249afa04.webp)). Frame from the [reviewed launch](https://btp-livid-six.vercel.app/).
- Rothenburg at Dusk by Bro7388 ([080edda15132](art/080edda15132.webp)). Frame from the [reviewed launch](https://lab-rothenburg.brettr7388.workers.dev/).
- York University Campus Simulator by Naeem Baig ([c9926e956290](art/c9926e956290.webp)). Frame from the [reviewed launch](https://www.yorkusimulator.xyz/).
- Zwolle op het ijs by Erik Bouwhuis ([ec6880e188d6](art/ec6880e188d6.webp)). Frame from the [reviewed launch](https://zwolleschaatsen.nl/).
- Tampico 3D by manuelrdz16 ([01147744a9dc](art/01147744a9dc.webp)). Frame from the [reviewed launch](https://manuelrdz16.github.io/tampico-3d/).
- Hakodate in Four Seasons by ctsqadepart-cyber ([bb792ee24656](art/bb792ee24656.webp)). Frame from the [reviewed launch](https://ctsqadepart-cyber.github.io/hakodate-city-3d/).

- City Walk by @M00000000net ([9ddbbce140a7](art/9ddbbce140a7.webp)). Still from the [creator’s video](https://x.com/M00000000net/status/2137091342950125634).
- Rain or Shine by AsobiLab Works ([c308d009fc00](art/c308d009fc00.webp)). Still from the [creator’s video](https://x.com/AsobiLabWorks/status/2137505087778120138).
- Pita Koori by Qrumi ([a392047e1363](art/a392047e1363.webp)). Still from the [creator’s video](https://x.com/amatsusae54/status/2137483754432258426).
- OKADEN Okayama Simulator by @ep6cikD1Wd53952 ([c11e85af7e8a](art/c11e85af7e8a.webp)). Still from the [creator’s video](https://x.com/ep6cikD1Wd53952/status/2137203694420766735).
- Kowloon Shift by @alexmichael ([76adf7d9758a](art/76adf7d9758a.webp)). Still from the [creator’s video](https://x.com/alexmichael/status/2137231732944392269).
- Le Hameau du Lac d’Orsa by Givros ([ab6c6cd00659](art/ab6c6cd00659.webp)). Still from the [creator’s video](https://x.com/givros/status/2137261596833665385).
- Open Grand Prix by Rami Maalouf ([146708fa4cd1](art/146708fa4cd1.webp)). Still from the [creator’s video](https://x.com/rami__maalouf/status/2137232249569280350).
- Volta per Barcelona by Jan Carbonell ([4894aea67046](art/4894aea67046.webp)). Still from the [creator’s video](https://x.com/ironcarbs/status/2137837840578830344).

## December 28 submissions

- Hogwarts Castle by Diego Cabezas ([171fc73a56d6](art/171fc73a56d6.webp)). Still from the [creator’s video](https://x.com/diegocabezas01/status/2137533775915725279).

- One Bowl by Todd Goldberg ([d8561311312d](art/d8561311312d.webp)) from the [creator’s site](https://one-bowl-amayo.toddgoldberg.chatgpt.site/), [capture](https://github.com/IshanGoyal/world-index/actions/runs/52462929798/job/162295922654).
- Endless Road: Southern Alps by Denis Nekliudov ([4017b0c36d32](art/4017b0c36d32.webp)). [Site preview](https://endlessroad-alps.vercel.app/cover.webp).
- Every City Map by Albert Zhang ([4e8339b917d3](art/4e8339b917d3.webp)). [Launch post](https://x.com/Az1992Albert/status/2137590241011634329).
- Rapid Tide by CaffinatedAK ([00d0bfcc78f2](art/00d0bfcc78f2.webp)). [Launch post](https://x.com/CaffinatedAK/status/2137334612825436258).
- Machikudaki Shibuya by SuguruKun_ai ([f349517df23e](art/f349517df23e.webp)). [Launch post](https://x.com/SuguruKun_ai/status/2137476718332141783).
- Alleycat NYC by andrewmichaelio ([c723a3ec19bf](art/c723a3ec19bf.webp)). [Launch post](https://x.com/andrewmichaelio/status/2137673144437526997).
- Borrow the Moon by unwaveredcap ([88ddf7dde433](art/88ddf7dde433.webp)). [Launch post](https://x.com/unwaveredcap/status/2137763227794624909).
- CROSSWIND: Kestrel Sound by Buildwahab ([734124fc686d](art/734124fc686d.webp)) from the [creator’s site](https://crosswind-kestrel.vercel.app/), [capture](https://github.com/IshanGoyal/world-index/actions/runs/52464412264/job/162300803553).
- INFERNO: Volcano Escape by alannnfx ([c72144138b0d](art/c72144138b0d.webp)). [Site preview](https://www.vexelsgames.com/media/inferno/v3-wide.jpg).
- Conduce tu Tesla by shalafi8 ([56a0d55a4e95](art/56a0d55a4e95.webp)). [Site preview](https://portalsois.gruassaez.com/vinilo/f/enlace.da3a8e885c.jpg).
- Little Zürich by Edgar Costa ([c3923b647493](art/c3923b647493.webp)). [Site preview](https://littlezurich.edgarcosta.ch/share/bahnhofstrasse-line-11-v1.png).
- Lviver by Nazar Hembara ([a2d15e6162ac](art/a2d15e6162ac.webp)). [Launch post](https://x.com/NazarHembara/status/2137681059793780877).
- Drive through Astana by Sunggat Alimbetov ([dc5f2cb7f15c](art/dc5f2cb7f15c.webp)). [Site preview](https://astana.sunggat.com/og/en.jpg).
- Fog City: The Waterfront by Broderick Higby ([50a9f9d8be83](art/50a9f9d8be83.webp)) from the [creator’s site](https://fogcity.fun/), [capture](https://github.com/IshanGoyal/world-index/actions/runs/52464412264/job/162300803849).
- Hello, Warsaw by Paweł Wrzosek ([cf01ed3fa3aa](art/cf01ed3fa3aa.webp)). [Site preview](https://warsaw.pawelwrzosek.com/share.jpg).
- Explore Siem Reap by PonitaTy ([42bf3007f5c6](art/42bf3007f5c6.webp)). [Site preview](https://explore-cambodia.pages.dev/siem-reap/preview.jpg).
- Streets of Malta by Joey van Koningsbruggen ([de677b9a5ff0](art/de677b9a5ff0.webp)). [Site preview](https://streetsofmalta.com/assets/start-first-0548f738.webp).
- Iceland, safely by SirTificate ([99f5db9723a4](art/99f5db9723a4.webp)). [Site preview](https://icelandsimulator.com/share.jpg).
- Explore SG by RaghunathEK ([0aef835d5dfe](art/0aef835d5dfe.webp)). [Site preview](https://www.explore-sg.app/brand/share.jpg).
- Chios over the years in 3D by Markos Fragkakis ([4e5c47f00860](art/4e5c47f00860.webp)). [Site preview](https://chios.fragkakis.org/preview.jpg).
- Medallion by Prratek Ramchandani ([df5d1c5ef625](art/df5d1c5ef625.webp)). [Site preview](https://playmedallion.nyc/assets/icon/link.jpg).
- Tiny Osaka by Ben Newton ([570112918c17](art/570112918c17.webp)). [Site preview](https://tinyosaka.com/og-dusk.jpg).
- Asshole Magpie by Hendri Soerianto ([029fa314e428](art/029fa314e428.webp)). [Launch post](https://x.com/hendriSoerianto/status/2137721877258989643).
- Lintas by amir dzak ([e312de5f508b](art/e312de5f508b.webp)). [Site preview](https://golintas.my/share.jpg).
- Pedala Teresina by Arthur Carvalho ([559f809683e0](art/559f809683e0.webp)) from the [creator’s site](https://pedalateresina.netlify.app/), [capture](https://github.com/IshanGoyal/world-index/actions/runs/52464412264/job/162300803849).
- Baguio City Simulator by Joe Sabado ([c80d062dc32f](art/c80d062dc32f.webp)) from the [creator’s site](https://baguio-city-sim.netlify.app/), [capture](https://github.com/IshanGoyal/world-index/actions/runs/52465896088/job/162305685696).
- Santa Barbara Walk by Joe Sabado ([37992d4a3300](art/37992d4a3300.webp)). [Site preview](https://santa-barbara-walk.netlify.app/card.jpg).
- Osijek na dva kotača by Karlo König ([3b21388ef2ba](art/3b21388ef2ba.webp)). [Site preview](https://tinyosijek.vercel.app/dijeli.jpg).
- ĐỒNG HỚI LÃN ÔNG by tylershinkai ([348b6df1bb99](art/348b6df1bb99.webp)) from the [creator’s site](https://gta.namchinh.com/), [capture](https://github.com/IshanGoyal/world-index/actions/runs/52464412264/job/162300803911).
- The Wandiligong valley, live by Lachlan Donald ([4e1b54bd1ed4](art/4e1b54bd1ed4.webp)) from the [creator’s site](https://wandiweather.com/valley), [capture](https://github.com/IshanGoyal/world-index/actions/runs/52464412264/job/162300803831).
- VANSCANS by RETRY.STUDIO ([d44f81fda3a4](art/d44f81fda3a4.webp)). [Launch post](https://x.com/sevavar/status/2137784680388976703).
- VibeX World by Steve Darlow ([b6fd8c497a58](art/b6fd8c497a58.webp)). [Launch post](https://x.com/StevenDarlow/status/2137727191148527654).
- Hyperhoods by rscirl ([57d6ad0399ab](art/57d6ad0399ab.webp)). [Site preview](https://hyperhoods.com/og-image.jpg).
- Global Tank War by Gordan Knott ([a71fea7951ea](art/a71fea7951ea.webp)) from the [creator’s site](https://www.globaltankwar.com/), [capture](https://github.com/IshanGoyal/world-index/actions/runs/52464412264/job/162300803609).

- 1on1 Jam by cemnahit ([b4b2fe8d7757](art/b4b2fe8d7757.webp)) from the [creator’s site](https://1on1jam.com/), [capture](https://github.com/IshanGoyal/world-index/actions/runs/52458026727/job/162279900159).
- Holmvarv by Shuang Zheng ([960df9af5540](art/960df9af5540.webp)) from the [creator’s site](https://holmvarv.fikamon.chatgpt.site/), [capture](https://github.com/IshanGoyal/world-index/actions/runs/52457154432/job/162277027684).
- Base Reality by Artin Entezarjou ([d3c17593b227](art/d3c17593b227.webp)) from the [creator’s site](https://playbasereality.com/), [capture](https://github.com/IshanGoyal/world-index/actions/runs/52456570202/job/162275135055).
- Yamata no Orochi by Haruto Watanabe ([daae9152e80d](art/daae9152e80d.webp)) from the [creator’s site](https://matsue-orochi.yasei-no-otoko.chatgpt.site/?lang=en), [capture](https://github.com/IshanGoyal/world-index/actions/runs/52457154432/job/162277027572).
- Kailasa by Rahul Janagouda ([22bbb999fca2](art/22bbb999fca2.webp)) from the [creator’s site](https://janagouda.com/kailasa/), [capture](https://github.com/IshanGoyal/world-index/actions/runs/52457663076/job/162278702117).
- Jeju, 1894 by Madan Chaolla Park ([ca55b6416e9b](art/ca55b6416e9b.webp)) from the [creator’s site](https://jeju-1894.chaollapark.workers.dev/), [capture](https://github.com/IshanGoyal/world-index/actions/runs/52457154432/job/162277027708).
- Khunzakh by Suleiman Dibirov ([7e7f7fd7681a](art/7e7f7fd7681a.webp)) from the [creator’s site](https://khunzakh.app/), [capture](https://github.com/IshanGoyal/world-index/actions/runs/52457154432/job/162277027556).
- First Light by Venkatachalam Perumal ([c25f64856258](art/c25f64856258.webp)) from the [creator’s site](https://venkatchm.github.io/birdwatching/), [capture](https://github.com/IshanGoyal/world-index/actions/runs/52456570202/job/162275135055).
- Midnight Meow by Hung-Wei Hsu ([da5b76b72676](art/da5b76b72676.webp)) from the [creator’s site](https://xjack.tw/jiufen/), [capture](https://github.com/IshanGoyal/world-index/actions/runs/52457663076/job/162278702186).

## December 28 directory artwork

These 480 × 270 link previews use the images the creators published for sharing their worlds. They do not indicate device compatibility.

- [Sichuan Bloodflow Mahjong](https://xueliu-mahjong-lite.yyd3356533.chatgpt.site/) by hihihi. [Official preview](https://xueliu-mahjong-lite.yyd3356533.chatgpt.site/og.png).
- [Flappy Car](https://flappy-car.xiaoke.ai/) by Zhao Liu. [Official preview](https://flappy-car.xiaoke.ai/assets/social-preview.jpg).
- [Updraft Heroes](https://updraftheros.com/) by khalidmkhatib. [Official preview](https://updraftheros.com/vendor/card2.jpg).
- [Space Atlas](https://spaceatlas.ai/) by Next Pillar Research. [Official preview](https://spaceatlas.ai/og-image.png).
- [Ravine](https://ravine.diffusion-0070.chatgpt.site/) by Konstantin Paulus. [Official preview](https://ravine.diffusion-0070.chatgpt.site/og.jpg).
- [Tokyo Drift](https://tokyodrift.mindblown.ai/) by Mindblown. [Official preview](https://tokyodrift.mindblown.ai/thumb.webp).
- [Neon Wars: Orbital Strike](https://neon.danielfarina.com/?v10) by Daniel_Farinax. [Official preview](https://neon.danielfarina.com/og-preview.jpg).
- [落花归枝](https://luohua-phz.pages.dev/) by gkxspace. [Official preview](https://luohua-phz.pages.dev/cover.jpg).
- [Prism Relay 2](https://ai-lab.site/game-prism-relay-v2/) by ryota_gm. [Official preview](https://ai-lab.site/_astro/thumb.D_x1NNp9_Z1wUEhi.jpeg).
- [The Grand Ring, Remembered](https://yumeshima2025.odacchi.jp/) by is_odacchi. [Official preview](https://yumeshima2025.odacchi.jp/og.jpg).
- [Little Ritual](https://little-ritual.openai.chatgpt.site/) by Jeff Wang, OpenAI. [Official preview](https://little-ritual.openai.chatgpt.site/title-card.png).
- [GDE Groningen](https://natuspella.github.io/GDE-Groningen/) by NatusPella. [Official preview](https://natuspella.github.io/GDE-Groningen/og-image.jpg).
- [World of Claudecraft](https://claudecraft-arena.pages.dev/) by MrAndy. [Official preview](https://claudecraft-arena.pages.dev/assets/kort.jpg).
- [Timeline Tactics](https://tactics.parasol.network/play?v=7) by SotoAlt. [Official preview](https://tactics.parasol.network/card-v3.jpg).
- [The Pile](https://rikinshah787.github.io/the-pile/) by Rikin Shah. [Official preview](https://rikinshah787.github.io/the-pile/share.jpg).
- [MAP.RACING](https://map.racing/) by RichardLindhout. [Official preview](https://map.racing/s/home-en.7e0f3752.jpg).

### Big Blue Tales

[Big Blue Tales](https://keithmoc.github.io/big-blue-tales/) by Keith Moc. The [opening scene](https://github.com/IshanGoyal/world-index/actions/runs/52433523632/job/162198761743) shows a school of anchovies. [Source license](https://github.com/KeithMoc/big-blue-tales/blob/c6167c61c7d7fc9a2c304364433906ba09050a1e/LICENSE).

MIT License

Copyright (c) 2026 Sea Creatures Lab contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

### Hokkaido Snow Rush

898595f3a873.webp

A skier under the aurora at Sapporo Teine. Converted from the creator’s original JPEG to 480 × 270 WebP.

[Scene image](https://github.com/YourWisemaker/hokkaido-snow-rush/blob/main/docs/images/teine.jpg) · [MIT license](https://github.com/YourWisemaker/hokkaido-snow-rush/blob/main/LICENSE)

Source blob `0d13adf55e2f12cd17f4b521d2e580e52fe0a720`

MIT License

Copyright (c) 2026 Arief Fitranto

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

### Intertidal

743f723ec069.webp

Waves break against dark rocks. Converted from the creator’s original JPEG to 480 × 270 WebP.

[Scene image](https://github.com/jeantimex/Intertidal/blob/main/docs/images/view-beauty.jpg) · [MIT license](https://github.com/jeantimex/Intertidal/blob/main/LICENSE)

Source blob `cea69d6c9b82f8db9db5b2b64c5f63979d76ee8c`

MIT License

Copyright (c) 2026 Yong Su (jeantimex)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## December 30 control review

- [Everyone's Railway Plan](https://minna-rail-solo.cocoa-fern-2679.chatgpt.site/) by @doparity. Local gameplay capture, 2026-12-30.
- [Porta Nigra Drive](https://aryamangodara.github.io/porta-nigra-driving-simulator/) by @GodaraAryaman. Local gameplay capture, 2026-12-30.
- [NIT Srinagar 3D](https://tusharv01.github.io/nit-srinagar-3d/) by @tusharverma_. Local gameplay capture, 2026-12-30.
- [Ride Hanoi](https://ridehanoi.pages.dev/) by @tomnguyen_v. Local gameplay capture, 2026-12-30.
- [Vizag Ride](https://aroundvizag.click/) by @imnitishk. Local gameplay capture, 2026-12-30.
- [Jongno Through Time](https://jongno-walk.kimtammi.chatgpt.site/) by @tammixxxxx. Local gameplay capture, 2026-12-30.
- [Vancouver From Above](https://vancouver.webly.site) by @tokifyi. Local gameplay capture, 2026-12-30.
- [Karachi Zabardast](https://karachi-zabardast.hi-740.workers.dev/) by @mustafahoda. Local gameplay capture, 2026-12-30.
- [Tu Barrio Street Racing](https://davidhurtadoai.github.io/tu-barrio-street-racing/) by @dhtoran. Local gameplay capture, 2026-12-30.
- [Discover Wolsztyn](https://poznajwolsztyn.pages.dev/?jezyk=en) by @patrikso493. Local gameplay capture, 2026-12-30.
- [Margalla Descent](https://margalla-descent-pink.vercel.app) by @MUmairMustafa. Local gameplay capture, 2026-12-30.
- [Venice 1495](https://venezia1495.david-aldama.workers.dev/) by @DavidAldamaNa. Local gameplay capture, 2026-12-30.
- [Chongqing in 3D](https://jstoppa.com/chongqing/) by @juanstoppa. Local gameplay capture, 2026-12-30.
- [Bay Rum: The Narrows](https://bay-rum.diamond.vybloop.app/) by Diamond Bishop. Local gameplay capture, 2026-12-29.
- [Cologne Cathedral 3D Tour](https://koelner-dom-3d-tour.zhaojuovo.chatgpt.site/) by Ju Zhao. Local gameplay capture, 2026-12-30.
- [Christmas in New York](https://christmas-walk-manhattan.vercel.app/) by Lokesh Raju. Local gameplay capture, 2026-12-30.
- [Old London Bridge 1600](https://old-london-bridge-1600.denis-shiryaev.chatgpt.site/) by literallydenis. Local gameplay capture, 2026-12-29.
- [Old Kaohsiung](https://iuchampion.iucat.net/my-hometown/stroll) by @shihchiehlee. Local gameplay capture, 2026-12-30.
- [MadRide](https://thebeat.dev/arcade/madride/play.html) by @agrande. Local gameplay capture, 2026-12-30.
- [La Romareda en 3D](https://nuevaromareda3d.ebarea87.workers.dev/) by @ebarea_zgz. Local gameplay capture, 2026-12-30.
- [Grunn op scheuvels](https://scheuvels.grunn.cc/) by @Duro_NL. Local gameplay capture, 2026-12-30.
- [Eki-sanpo Takatsuki (駅さんぽ 高槻)](https://ktwvai.sakura.ne.jp/ekisanpo/takatsuki/) by @AppdevBeginner. Local gameplay capture, 2026-12-30.
- [1337 Khouribga Campus](https://1337-campus.benkhattab.com/) by @mobenkhattab. Local gameplay capture, 2026-12-30.
- [Istanbul Public Transport](https://istanbul.ofd.works/) by @omerfrkdemiral. Local gameplay capture, 2026-12-30.
- [ABAC Campus](https://abac.auxiaoyou.com/) by @hellotravisss. Local gameplay capture, 2026-12-30.
- [Indiana University Bloomington Simulator](https://iubsimulator.com/) by @rishabhkio. Local gameplay capture, 2026-12-30.
- [UMass Lowell Campus Simulator](https://ulowellsimulator.vercel.app/) by HarryJ12. Local gameplay capture, 2026-12-30.
- [KTH Walk](https://kth-simulator.vercel.app/) by Mihir-Bhargav. Local gameplay capture, 2026-12-30.
- [BITS Goa Simulator](https://lite-lo.devsoc.club/) by Devsoc-BPGC. Local gameplay capture, 2026-12-30.
- [Bareilly 3D](https://bareilly.prahladsingh.in/) by PrahladWebDev. Local gameplay capture, 2026-12-30.
- [Premià de Mar 3D Atlas](https://ilopezluna.github.io/premia-de-mar/) by ilopezluna. Local gameplay capture, 2026-12-30.
- [Istanbul: Two Sides](https://emnakyz.github.io/istanbul-two-sides/) by emnakyz. Local gameplay capture, 2026-12-30.
- [Karachi Crimes](https://karachicrimes.com/) by @abdur_rehman26. Local gameplay capture, 2026-12-30.
- [Leuven 1494](https://leuven1494.zenjoy.be/en) by @dedene. Local gameplay capture, 2026-12-30.

## December 30 direct play additions

- [City Limit](https://city-limit.vercel.app/) by Diego Prozzi. Captured during the local control check.
- [Tesla Drive, San Francisco](https://sf-model-y-drive.marinatrajk.chatgpt.site/) by Marina. Captured during the local control check.
- [Umeda Underground Dungeon Navi](https://umeda.zizly.co/) by Sumihiro. Captured during the local control check.

## December 30 additional control checks

- [Late for Class](https://lateforclassgame.com/) by suraj. Captured during the local control check.
- [Grand Theft Aromat](https://janisch.me/grand-theft-aromat/) by Maximilian Janisch. Captured during the local control check.
- [Almería 3D](https://almeria3d.es/) by Manuel Soler. Captured during the local control check.
- [MIT Simulator](https://rivka.me/mitsimulator/) by Rivka Lipkovitz. Captured during the local control check.
- [Vuela Santander](https://vuelasantander.es/) by Diego E.. Captured during the local control check.
- [Kandy, City in 3D](https://kandy.keshangamage.com/) by Keshan Gamage. Captured during the local control check.
- [Yellow Shift](https://yellow-shift-nyc.vercel.app/) by Ekta. Captured during the local control check.
- [JMU Scoot](https://jmuscoot.com/) by Will Cassell. Captured during the local control check.
- [Exit Lah!](https://exit-lah.vercel.app/) by Natalie Ho. Captured during the local control check.
- [Ride Manchester](https://ride-manchester.vercel.app/) by Sensei Kun Aguero. Captured during the local control check.
- [Indiranagar on a Yulu](https://rishabhjaiz.github.io/indiranagar-on-a-yulu/) by Rishabh Jain. Captured during the local control check.
- [Jungfrau Wingsuit](https://wingsuit-simulator.vercel.app/) by Robin Ebers. Captured during the local control check.
- [Đi bộ Sài Gòn](https://walkaroundhcm.vercel.app/) by Tin. Captured during the local control check.
- [Mumbai Auto](https://mumbai-auto.vercel.app/) by nirmalp07. Captured during the local control check.
- [Tayelet](https://tayelet.vercel.app/) by Gadi. Captured during the local control check.
- [Murcia Open World](https://mazarzycki.github.io/murcia3d/) by NubeCode. Captured during the local control check.
- [Chennai Madness](https://cm.gln.me/) by Lakshmi Narayanan G. Captured during the local control check.
- [Chennai Drive](https://chennai-drive.vercel.app/) by Dinesh H. Captured during the local control check.
- [Park Slope 1897](https://parkslope.stewartavery.com/) by Stewart Avery. Captured during the local control check.
- [Rund um Wagenschwend](https://meinwagenschwend.de/) by Annabell. Captured during the local control check.
- [SimBarna](https://simbarna.com/) by theletterf. Captured during the local control check.
- [Ride Around Ahmedabad](https://ridearoundahmedabad.vercel.app/) by Gaurav Makwana. Captured during the local control check.
- [Purdue After Rain](https://purdueafterrain.com/) by Joonyeoup Kim. Captured during the local control check.
- [Ride Chennai](https://ride-chennai.vercel.app/) by Chrisondesk. Captured during the local control check.
- [Drive the Five Towns](https://explore5towns.vercel.app/) by Ploni Builds. Captured during the local control check.
- [Northwestern Simulator](https://northwesternsimulator.com/) by Ferdy Salmons. Captured during the local control check.
- [Kanegafuchi](https://kanegafuchi.netlify.app/) by kanegafuchi_rep. Captured during the local control check.
- [2 A.M. in Halifax](https://hanpengwang.vercel.app/halifax) by Hands-On Han. Captured during the local control check.

## December 31 Chongqing control checks

- [Chongqing 3D](https://chongqing.smartdeng.com/) by footman. [3D City © 2026 mawwalker](https://github.com/mawwalker/3d_city) with [upstream data credits](https://github.com/mawwalker/3d_city/blob/main/NOTICE). Frame from the original site, resized and cropped.
- [Shibati](https://magicgh.github.io/shibati/) by magicgh. Captured during the local control check.

## December 31 new submissions

- [Nagoya Sky View](https://nagoya-sky-view.pages.dev/) by @tatsu_studio. Captured during the desktop control check.
- [Nederlive](https://nederlive.nl/) by @guidsen. Captured during the desktop control check.
- [Curva Ciega](https://curvaciega.heyanabelle.com/) by @heyanabelle. Captured during the desktop control check.
- [Amahoro Stadium 3D](https://stade.rutagengwa.work/) by @rutage_eric. Captured during the desktop control check.
- [Ride Around Surat](https://ridearoundsurat.vercel.app/) by @aniketaslaliya3. Captured during the desktop control check.
- [Bhopal Auto Wala](https://bhopal-auto-wala.vercel.app/) by @harsh0675. Captured during the desktop control check.
- [Dilli Bawaal](https://gta-delhi-one.vercel.app/) by @Orendrasingh. Captured during the desktop control check.
- [Meter Haaki](https://meter-haki.pradeept.dev/) by @0x0btoo. Captured during the desktop control check.
- [MachiLens Nakano](https://machilens-nakano.pages.dev/) by @mikankun_. Captured during the desktop control check.
- [LPU Simulator by Arjun](https://lpu-simulator.embarko.app/) by @Arjun8401043496. Captured during the desktop control check.
- [Indore Gully Diaries II](https://indore-gully-diaries-ii.beigelapis1024.chatgpt.site/) by @Ganeshp40964304. Captured during the desktop control check.
- [Dilli Open World](https://raghav4.github.io/dilli-open-world/) by @rghvsh. Captured during the desktop control check.

## December 31 additional control checks

- [MIT Simulator](https://mitsimulator.vercel.app/) by Ayden Soderblom. Captured during the local control check.
- [Grand Theft Ally](https://almere.midego.net/) by Michiel. Captured during the local control check.
- [Michigan Simulator](https://umichsimulator.com/) by Levi Kaplan. Captured during the local control check.
- [Forever to Thee](https://11thandragde.github.io/forever-to-thee/) by Sam Evans. Captured during the local control check.
- [Ginzan Onsen 3D](https://ctsqadepart-cyber.github.io/ginzan-3d/) by ctsqadepart-cyber. Captured during the local control check.
- [Gubat](https://gelogabz.github.io/gubat-interactive-map-proj/) by Angelo Gabriel. Captured during the local control check.
- [Jaipur 3D](https://janigam.github.io/jaipur/) by JaNigam. Captured during the local control check.
- [Lismore 1:1](https://lolitemaultes.github.io/lismore-map/) by Leslie Moulatt. Captured during the local control check.
- [Roam Bahrain](https://sediyev.github.io/roam-bahrain/) by Emin Sadiyev. Captured during the local control check.
- [Fudan World](https://realhansguo-ai.github.io/fudan-world/) by Hans Guo 郭浩伯. Captured during the local control check.
- [Slop Shanghai](https://peihannnn.github.io/slop-shanghai/) by peihannnn. Captured during the local control check.
- [Shirakawa-go 3D](https://ctsqadepart-cyber.github.io/shirakawago-3d/) by ctsqadepart-cyber. Captured during the local control check.
- [VIT Vellore Simulator](https://thanmayroobanathans.github.io/vit-sim/) by S Thanmay Rooba Nathan. Captured during the local control check.
- [Slop Barcelona](https://biko8.github.io/slop-barcelona/) by biko8. Captured during the local control check.
- [Karachi in 3D](https://meltthemanual.github.io/karachi-3d/karachi.html) by MeltTheManual. Captured during the local control check.
- [Procedural Tokyo](https://jeantimex.github.io/tokyo/) by jeantimex. Captured during the local control check.
- [Zurich, live](https://heynish.github.io/zurich-live/) by heynish. Captured during the local control check.
- [The Crack](https://wingsuit.thrivedigital.studio) by thriveweb. Captured during the local control check.
- [Maldives by Boat](https://asmaashraf.com/maldives/) by Asma Ashraf. Captured during the local control check.
- [London 1666](https://greatfireoflondon.co.uk) by Oren Levin. Captured during the local control check.

## January 1 additional control checks

- [Banarasi Guru](https://banarasi-guru.vercel.app/) by Sudhanshu Singh. Captured during the local control check.
- [Goblins of Pomeroy](https://goblins-of-pomeroy.vercel.app/) by Larry Hess Jr. Captured during the local control check.
- [Slop Donostia](https://ginocingolani.github.io/slop-donostia/) by ginocingolani. Captured during the local control check.
- [OSU Campus Simulator](https://osu.badatala.com/) by Ankit Badatala. Captured during the local control check.
- [People of Chennai](https://people-of-chennai.vercel.app/) by Bharathi Senthil. Captured during the local control check.
- [NYU DC Simulator](https://notnyudc.com/) by Linhua Zhou. Captured during the local control check.
- [Procedural San Juan](https://webgpu-demos.github.io/procedural-sanjuan/) by webgpu-demos. Captured during the local control check.
- [Chapel Hill](https://yusufkusibati.com/uncsimulator/) by Yusuf Kusibati. Captured during the local control check.
- [Nuuk Drone Sim](https://jorj2026.github.io/nuuk-drone/) by JORJ2026. Captured during the local control check.
- [Projet Obélisque](https://guillim.github.io/projet-obelisque/) by guillim. Captured during the local control check.
- [Slop Taipei](https://shwang1979.github.io/slop-taipei/) by shwang1979. Captured during the local control check.
- [Slop Xining](https://liuzr-523.github.io/slop-xining/) by Liuzr-523. Captured during the local control check.
- [Almada](https://rafaelqfigueiredo.github.io/slop-almada/) by Rafael Figueiredo. Captured during the local control check.
- [City of Sails](https://pengqianhan.github.io/slop-auckland/) by PengqianHan. Captured during the local control check.
- [Slop Kuala Lumpur](https://muhdzulhilmiabdullah.github.io/slop-kuala-lumpur/) by Muhd. Zulhilmi Abdullah. Captured during the local control check.
- [Slop Poznań](https://slop-poznan.dominikminta.com/) by Dominik Minta. Captured during the local control check.
- [Bike Around Yangon](https://bikearoundyangon.com/) by gnotnuk. Captured during the local control check.
- [Pedal Ottawa 3D](https://etienne-lefebvre.github.io/pedal-ottawa-3d/) by Etienne-Lefebvre. Captured during the local control check.
- [Open Brookline](https://citizenlee.github.io/openbrookline/) by Henry Lee. Captured during the local control check.
- [Sail Through Venice](https://pankajkumardev.github.io/sail-through-venice/) by Pankaj Kumar. Captured during the local control check.
- [Drone Lisbon](https://drcollect.github.io/drone-lisbon/) by Dr Collect. Captured during the local control check.
- [Moncton by Bike](https://ryanwinchester.github.io/bikemoncton/) by Ryan Winchester. Captured during the local control check.
- [Viertel](https://schwarzfischer1776.github.io/viertel/play/) by schwarzfischer1776. Captured during the local control check.
- [Shenzhen Bay](https://andylionking.github.io/shenzhen-bay/) by Mars Toad. Captured during the local control check.
- [The White City, 1893](https://whitecity.hoytlindley.com/) by Hoyt Lindley. Captured during the local control check.
- [Pripyat, 25 April 1986](https://pripyat.ohscene.com/) by @0xnickonchain. Captured during the local control check.
- [Up the Hill](https://colgate.anthonybolivar.com/) by Anthony Bolivar. Captured during the local control check.
- [Raipur Rush](https://raipur-bike-3d.vercel.app/) by Ayush, Aditya Vishwakarma. Captured during the local control check.
- [The Berlin Wall, reconstructed](https://mackgrenfell.com/berlin-wall) by mack. Captured during the local control check.
- [Berkeley Simulator](https://berkeley-simulator.pages.dev/) by @rikh1l. Captured during the local control check.
- [Imperial Simulator](https://imperial-simulator.pages.dev/) by Kailun Li. Captured during the local control check.
- [Bike Addis Ababa](https://bike-addis-ababa.pages.dev/) by Melan Shifa. Captured during the local control check.
- [Rome, AD 80](https://evanbuilds68.github.io/rome/) by Evan. Captured during the local control check.
- [Experience Amaravati](https://experienceamaravati.app/) by Vinay Pinnaka. Captured during the local control check.
- [Khaali Taxi](https://ashishkkumar.github.io/khaali-taxi/) by Ashish Kumar. Captured during the local control check.
- [Walk Lviv](https://lviv.smashyapps.com/) by soycastic. Captured during the local control check.
- [UT Dallas Simulator](https://utdsimulator.vercel.app/) by @abd4laTX. Captured during the local control check.
- [Hampi in 3D](https://heritagesite.in/hampi/) by Samm. Captured during the local control check.

## January 1 new submissions

- [Barcelona Open City](https://barcelonaopencity.com/) by @HGongra. Captured during the desktop control check.
- [Poznań 3D](https://tanzanite69.github.io/poznan-jetpack/) by @iva_matz. Captured during the desktop control check.
- [Kedarnath](https://kedarnath-walk.vercel.app/) by @AparnaSoneja. Captured during the desktop control check.
- [UT Austin in 3D](https://synk.today/UT) by Synk. Captured during the desktop control check.
- [US Road Trip](https://us-road-trip.xaplore.dev/) by Xaplore. Captured during the desktop control check.

## January 2 new submissions

- [Luxembourg City in 3D](https://luxembourgin3d.lu/) by u/Background-Adagio143. Captured during the desktop control check.
- [Turbo Habibi](https://turbo-habibi.pages.dev/) by @wjptak. Captured during the desktop control check.
- [d’Olle Grieze](https://www.dollegrieze.nl/en/) by @Levioo9. Captured during the desktop control check.
- [Ochanomizu Station at Dusk](https://ochanomizu-c004.vercel.app/) by @chaolabs_AI. Captured during the desktop control check.
- [Saigon by Scooter](https://saigonbyscooter.com/) by @LeTyson131994. Captured during the desktop control check.
