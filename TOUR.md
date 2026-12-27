# Tab Tourist live tour

Choose [Play tour](https://tabtourist.com/#play) to shuffle mirrored and approved creator games together. The first visit draws from the same curated pool as subsequent visits. Hold Tab to move continuously. Releasing the key stops travel. Each stop requires a [quality review](https://github.com/IshanGoyal/world-index/blob/main/review/tour-quality.md) and a [verified device pass](src/device-passes.js). The [audit guide](tests/matrix.md) explains the input checks, [creator integration](docs/creator-integration.md) and [mirror review](docs/mirror-audit.json). The detailed catalog keeps a separate local loop. The homepage cycles through all eligible starters before repeating one. It saves only opener IDs in local storage for the next visit or tab. With local storage blocked the shuffle stays in this tab, or in memory if both stores are blocked. Choosing a specific game always opens it. Inside a game, **Tab** moves to the next stop and **Shift+Tab** goes back. On the homepage, **Escape** opens the directory and **Resume** returns to the same game. In the detailed catalog, Escape exits the tour.

The [player](src/player.js) downloads the files listed below at launch, checks their Git blob IDs and opens each game in a separate sandboxed frame. It adds a keyboard handler and a content security policy, and clicks the start button where configured. The next stop may be downloaded after the current one starts. Data saver, a hidden page or a reported connection of 3G or slower suppresses prefetch. Touch prefetch needs a fast connection and a memory hint. The homepage can also prepare one sandboxed scene on [eligible devices](play/README.md#switching-worlds). A prepared game receives its start click only on selection. Changing worlds discards the outgoing game. A background failure discards the preparation and keeps the ordinary launch path available. The [MIT notices](#mit-notices) cover code. Each stop lists separate terms for its assets and data.

## Madrid

**[Roadster Thrust](https://josemingorance.github.io/roadster-thrust/)** by josemingorance. [Game file](https://github.com/josemingorance/roadster-thrust/blob/883c945be82dd6646456d1fab8532ccd1c35237f/index.html) · [Code license](https://github.com/josemingorance/roadster-thrust/blob/883c945be82dd6646456d1fab8532ccd1c35237f/LICENSE) · [Credits](https://github.com/josemingorance/roadster-thrust/blob/883c945be82dd6646456d1fab8532ccd1c35237f/README.md#credits-and-licences)

On small screens the player separates the dashboard panels and exposes the driving buttons. It removes the Google Fonts stylesheet and supplies [Three.js r128](https://github.com/mrdoob/three.js/blob/r128/build/three.min.js) from the pinned build ([MIT](https://github.com/mrdoob/three.js/blob/r128/LICENSE)). The [street and building data](https://github.com/josemingorance/roadster-thrust/blob/883c945be82dd6646456d1fab8532ccd1c35237f/data/city-data.js) are © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).

## Oakland

**[Cargo Ship Crane Operator](https://cargocraneoperator.com/)** by Jared Friedman. [Game file](https://github.com/snowmaker/cargo-crane-operator/blob/46200dbe5c43427e8b366e7fe9eacf3779ebcd76/web/index.html) · [Code license](https://github.com/snowmaker/cargo-crane-operator/blob/46200dbe5c43427e8b366e7fe9eacf3779ebcd76/LICENSE) · [Credits](https://github.com/snowmaker/cargo-crane-operator/blob/46200dbe5c43427e8b366e7fe9eacf3779ebcd76/CREDITS.md)

The [original assets](https://github.com/snowmaker/cargo-crane-operator/blob/46200dbe5c43427e8b366e7fe9eacf3779ebcd76/LICENSE-ASSETS.md), including the rendered title image, textures and synthetic radio calls, are © 2026 Jared Friedman, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The tour keeps the original assets intact. Two smaller opening downloads omit the hidden title image, and the phone download also omits desktop-only maps. The player checks each copy against a separate pinned Git blob ID and falls back to the complete original. The build includes [Three.js r187 under MIT](https://github.com/snowmaker/cargo-crane-operator/blob/46200dbe5c43427e8b366e7fe9eacf3779ebcd76/src/vendor/THREE-LICENSE.txt) and Lato by Łukasz Dziedzic under the [SIL Open Font License 1.1](https://github.com/snowmaker/cargo-crane-operator/blob/46200dbe5c43427e8b366e7fe9eacf3779ebcd76/src/vendor/LATO-LICENSE.txt). Both notices are embedded in the game. Small screens use the game’s built-in touch shift.

## Harbin

**[NEFU Campus Explorer](https://mwth666.github.io/nefu-campus-explorer/)** by mwth666. [Game file](https://github.com/mwth666/nefu-campus-explorer/blob/a82d82b9c3828b111ec33c560c84d3c1a4b4d946/dist/index.html) · [Code license](https://github.com/mwth666/nefu-campus-explorer/blob/a82d82b9c3828b111ec33c560c84d3c1a4b4d946/LICENSE) · [Project notes](https://github.com/mwth666/nefu-campus-explorer/blob/a82d82b9c3828b111ec33c560c84d3c1a4b4d946/README.md)

An optional verified launch copy replays precomputed planting decisions for the two native quality presets. A sequence mismatch falls back to procedural placement. The standalone build includes [Three.js r180 under MIT](https://github.com/mrdoob/three.js/blob/r180/LICENSE). The [campus map data](https://github.com/mwth666/nefu-campus-explorer/blob/a82d82b9c3828b111ec33c560c84d3c1a4b4d946/data/nefu_osm.json) are © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Drag to look around without locking the pointer. The player adds movement, jump and interaction buttons for touchscreens.

## San Francisco

**[Under the Street](https://underthestreetsf.com/)** by Jared Friedman. [Game file](https://github.com/snowmaker/under-the-street/blob/a8bfd728ce18a61726455ac066bbdab09cd51c81/web/index.html) · [Code license](https://github.com/snowmaker/under-the-street/blob/a8bfd728ce18a61726455ac066bbdab09cd51c81/LICENSE) · [Credits](https://github.com/snowmaker/under-the-street/blob/a8bfd728ce18a61726455ac066bbdab09cd51c81/CREDITS.md)

The [title art and Rodeo cards](https://github.com/snowmaker/under-the-street/blob/a8bfd728ce18a61726455ac066bbdab09cd51c81/LICENSE-ASSETS.md) are © 2026 Jared Friedman, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The tour leaves these images unchanged. The game bundles [Three.js r180 under MIT](https://github.com/mrdoob/three.js/blob/r180/LICENSE). The tour starts in Free dig. Use **X** for X-ray on the homepage. In the detailed catalog tour, use **Shift+Tab**.

## Hong Kong

**[Night Patrol](https://hkpolice.9chives.com/)** by Linxi Chen (linxichen). [Entry page](https://github.com/linxichen/sdu-night-patrol/blob/c5b28da63e86dee634e307f328340d35e6268fd2/index.html) · [Game code](https://github.com/linxichen/sdu-night-patrol/blob/c5b28da63e86dee634e307f328340d35e6268fd2/game.js) · [Code license](https://github.com/linxichen/sdu-night-patrol/blob/c5b28da63e86dee634e307f328340d35e6268fd2/LICENSE) · [Credits](https://github.com/linxichen/sdu-night-patrol/blob/c5b28da63e86dee634e307f328340d35e6268fd2/README.md#credits--licences)

The player loads the project’s [Three.js r161 module](https://github.com/linxichen/sdu-night-patrol/blob/c5b28da63e86dee634e307f328340d35e6268fd2/three.module.js) ([MIT](https://github.com/mrdoob/three.js/blob/r161/LICENSE)) and [map](https://github.com/linxichen/sdu-night-patrol/blob/c5b28da63e86dee634e307f328340d35e6268fd2/map.json) into the frame. The map data are © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Narrow screens use the original touch controls. The frame allows pointer lock and holds the best score in memory until you leave.

## Add a live game

1. Match the game to a [catalog](data/catalog.js) ID and its public repository. Check permission to serve the code, art, maps, fonts and sound. Preserve each notice and add a heading here for the new stop.
2. Add a `lineup` entry in [src/player.js](src/player.js). Set `id`, `repo`, the reviewed revision in `ref`, and `files` with the HTML first. For each file record its exact path and Git blob ID. Set `credit` to the heading’s link fragment, add a control `hint` and supply `start` only for a single start button.
3. If the game needs additional files, adapt `page()` to use the checked bytes. Keep the sandbox and keyboard handler in place. Test a real interaction, Tab after focusing the game, Escape, a failed load and the original link. Confirm the credits link opens the right heading.

## MIT notices

The following notices identify the code covered by the shared MIT permission and warranty text.

```text
MIT License

Roadster Thrust
Copyright (c) 2026 The Roadster Thrust contributors

Cargo Ship Crane Operator and Under the Street
Copyright (c) 2026 Jared Friedman

NEFU Campus Explorer
Copyright (c) 2026 mwth666

Night Patrol
Copyright (c) 2026 Linxi Chen

Ride Around Singapore
Copyright (c) 2026 Rajiv Cheriyan

Strada
Copyright (c) 2026 Leonxlnx and Strada contributors

Regolith
Copyright (c) 2026 winch

Operation Ironhold
Copyright (c) 2026 StarKnightt

Abyssal Garden
Copyright (c) 2026 Maksymilian Dendura

INSTAR
Copyright (c) 2026 SamG-Coder

Larsen
Copyright (c) 2026 trixxlab

Looptown
Copyright (c) 2026 cxkki

Potkukelkka
Copyright (c) 2026 Tim Borovkov

Abyss Rooms
Copyright (c) 2026 peter322930-wq and the Wujie Server contributors

Lantern Night
Copyright (c) 2026 Techartist

Three.js r128
Copyright © 2010-2021 three.js authors

Three.js r161
Copyright 2010-2023 Three.js Authors
Copyright © 2010-2024 three.js authors

Three.js r180
Copyright © 2010-2025 three.js authors

Three.js r187
Copyright © 2010-2026 three.js authors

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
```
