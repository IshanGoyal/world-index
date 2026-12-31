# Browser walkthrough

Run the offline suites from the repository root in Bash or Zsh. They cover the catalog, player, delivery, monitor and health transitions using local fixtures.

```sh
node scripts/check.cjs
```

Use a clean browser profile on a laptop and a phone. For responsive checks, start at 1440 × 900 and 390 × 844, then check 320, 768 and 1024 pixels wide. Record the viewport and browser. Report physical device tests separately. [Viewport checks](viewport.html) embeds the same app at fixed CSS widths. It is useful for testing an inner game when browser emulation scales the outer page alone. Test arrival shortcuts in a top-level tab.

| Task | Expected result |
| --- | --- |
| Start on the home page | A random game launches immediately. Click the logo, search, then resume the same game. |
| Open the detailed index at /catalog.html | Ride Around SF, 32 featured previews, all 450 rows. No horizontal page scroll. |
| Resize from 745 to 746, 880 to 881 and 1070 to 1071 pixels | The wordmark, preview controls and all four sort controls stay usable. Check long titles. |
| Search `Jared Friedman` at 1241, 1280, 1440 and 1500 pixels | The headers stay aligned with their paired sort controls. Long model credits wrap. |
| Search for `Golden Gate Bridge` | Road Zipper and Bay Pilot both appear. Reload the search link to repeat it. |
| Choose a creator | The credits dialog opens with the source and controls. No bookmark or info buttons appear in the list. |
| Search for `Koenji` and `東京` | Both queries find Kōenji Station. An impossible search offers a way back. |
| Combine the model and open-source filters | Model or tool shows worlds with build credits. Turning on Open source narrows those results to credited projects with a code license. Both filters survive reload. |
| Switch between list and gallery | Keep the same query, order, filters and loaded rows. Random draws from current results. |
| Press Tab on arrival in the detailed index | A random game starts at 1 of the enabled worlds. Play it. Press Tab while the game has focus. The same browser tab switches to the next stop. |
| Verify the [direct play link](https://tabtourist.com/#play) | Use Next through the enabled worlds. Confirm one active game in the viewport. A capable desktop can also stage an inert next scene. Check wraparound. Exit and start a new tour. If another game is available, the tour should skip the world you just left. |
| Choose Map and select San Francisco | 15 worlds. Zoom, drag, reset, then try New York City from the list. Reload the link and verify 12 worlds. |
| Search and filter on the map | Counts match the index. The unmapped list contains only results without a single reliable location. Clear the filters and close the map to return to previews. |
| Switch while loading | Press Tab twice quickly. No earlier request can replace the last game. Exit while loading and confirm it stays closed. |
| Launch from the credits panel | Search for Under the Street. Choose Play here in the tour. Check the Free dig controls. Exit and check the original query and row. |
| Turn the network off after loading the index | An uncached build offers retry. Next and Exit remain available. Reconnect and retry. |
| Leave the tour | Escape focuses the skip link. Tab navigates normally. A focused search box, an open dialog and modified shortcuts keep native keyboard navigation. |
| Test the touch controls | Swipe the featured image in each direction. Vertical scrolling does not advance previews. Tap Play tour, Next and the close button. Test the Harbin movement pad and camera drag on a touch device. |
| Sort by each header twice | Check the up and down carets against row order. Unreported visits and models stay last. Existing #rank=trending links show daily visits. |
| Share Night Patrol | The link ends in /night-patrol. Reload and confirm the game, title and Shift + Tab hint. Old #world links still work. |
| Scroll the full index | All 450 entries are available with no paging. The column headers stay visible. Back to top returns to the directory. |
| Use the keyboard | Slash focuses search. Enter opens the first match. Escape dismisses the panel before clearing search. |
| Select Open source | 121 results. Reload and confirm the switch stays on. Check the repository and code license in the creator credits. |
| Type `london biek` | Best match shows Boris Bikes first. Accepting the correction preserves the filter. |
| Follow a world from the list, gallery or tour | A separate tab opens. The original tab keeps the results. Selecting a creator opens details in place. |

Record a site failure separately from a blocked external host or a browser permission prompt. Include steps and the observed result. Never report a blocked check as a pass.

## Browser regression tests

[Pre-release gameplay](../.github/workflows/tour.yml) tests the built site on pull requests targeting main and pushes to main. Use a clean checkout, the pinned Playwright version and its matching Chromium shell. Building the mirror needs network access. The browser then blocks external sources to prove the packaged games work on their own.

```sh
WORLD_MIRROR=1 node scripts/build.cjs
python3 -m http.server 8023 --directory dist --bind 127.0.0.1
```

In a second terminal, with Playwright available to Node, run both modes.

```sh
MIRROR_ONLY=1 node tests/browser.cjs desktop
MIRROR_ONLY=1 node tests/browser.cjs touch
```

[Production gameplay](../.github/workflows/live-tour.yml) runs after Vercel reports success for current main, every four hours at minute 43 UTC and on manual dispatch. To inspect the public site without changing shared state, run `node tests/browser.cjs desktop production` and `node tests/browser.cjs touch production`. Each device reports a `TOUR_RESULT` with per-world outcomes and timings. These are software-rendered Chromium runs. Slow flags above two seconds for primed launches or 15 seconds otherwise are advisory.

All production runs compare the deployed player with the checkout. A mismatch fails a promotion check and disqualifies other runs from automatic state changes. A fresh manual dispatch can count toward [pause and recovery decisions](../OPERATIONS.md#automatic-recovery). Rerunning the same workflow cannot count twice. Manual pauses are excluded from recovery probes. If every title is paused, verify catalog fallback.

[Availability](../.github/workflows/availability.yml) validates public response content without executing scripts. [The hourly browser check](../.github/workflows/health.yml) checks the www redirect, core assets, health feed, directory, catalog, map, search and hosted analytics scripts. It skips game downloads and sends no telemetry. A successful script fetch cannot establish whether usage events are recorded.
