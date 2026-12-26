# Browser walkthrough

Run `node tests/index.cjs` and `node tests/player.cjs` first. The offline suite checks the catalog, ranking rules and generated markup. A passing run cannot confirm that a page fits on a phone or that a creator's site still works.

Use a clean browser profile on a laptop and a phone. For responsive checks, start at 1440 × 900 and 390 × 844, then check 320, 768 and 1024 pixels wide. Record the viewport and browser. Report physical device tests separately. [Viewport checks](viewport.html) embeds the same app at fixed CSS widths. It is useful for testing an inner game when browser emulation scales the outer page alone. Test arrival shortcuts in a top-level tab.

| Task | Expected result |
| --- | --- |
| Start on the home page | Ride Around SF, 32 featured previews, 30 rows and a count of 257. No horizontal page scroll. |
| Resize from 745 to 746, 880 to 881 and 1070 to 1071 pixels | The wordmark, preview controls and both ranking buttons stay usable. Check long titles. |
| Search `Jared Friedman` at 1241, 1280, 1440 and 1500 pixels | The Device column shows the whole word Limited. Compare each metric cell’s scroll width and visible width. |
| Search for `Golden Gate Bridge` | Road Zipper and Bay Pilot both appear. Reload the search link to repeat it. |
| Choose Touch supported | Road Zipper stays and Bay Pilot drops out. Open Road Zipper’s info panel. Check controls, sources and the launch destination. |
| Save a world | Reload, visit Saved, remove it and return to the index. The count reflects each change. |
| Search for `Koenji` and `東京` | Both queries find Kōenji Station. An impossible search offers a way back. |
| Combine Japan, Walk and Touch supported | Each result matches all three filters. Ranked only removes worlds with no observation for this sort. |
| Switch between list and gallery | Keep the same query, order, filters and loaded rows. Random draws from current results. |
| Press Tab immediately on arrival | A random game starts at 1 / 5. Play it. Press Tab while the game has focus. The same browser tab switches to the next stop. |
| Verify the [direct play link](https://world-index-seven.vercel.app/#play) | Use Next through all five worlds. Confirm each has a working game and one frame. Check wraparound. Exit and start a new tour. It should skip the world you just left. |
| Choose Map and select San Francisco | 14 worlds. Zoom, drag, reset, then try New York City from the list. Reload the link and verify 9 worlds. |
| Search and filter on the map | Counts match the index. The unmapped list contains only results without a single reliable location. Clear the filters and close the map to return to previews. |
| Switch while loading | Press Tab twice quickly. No earlier request can replace the last game. Exit while loading and confirm it stays closed. |
| Launch from the info panel | Search for Under the Street. Choose Play here in the tour. Check the Free dig controls. Exit and check the original query and row. |
| Turn the network off after loading the index | An uncached build offers retry. Next and Exit remain available. Reconnect and retry. |
| Leave the tour | Escape focuses the skip link. Tab navigates normally. A focused search box, an open dialog and modified shortcuts keep native keyboard navigation. |
| Test the touch controls | Swipe the featured image in each direction. Vertical scrolling does not advance previews. Tap Play tour, Next and the close button. Test the Harbin movement pad and camera drag on a touch device. |
| Switch rankings | The second row switches from Sete Colinas to Bike Around NYC. Trending survives reload. Filtered rankings never count missing readings as zero. |
| Compare metrics | Try every sort. Check the active metric, source, date and missing values. Reverse a visible column. |
| Load more | Show 60 rows. Back to top returns to the results header. |
| Use the keyboard | Slash focuses search. Enter opens the first match. Escape dismisses the panel before clearing search. |
| Select Open source | 102 results. Reload and confirm the switch stays on. Check the repository and code license in the info panel. |
| Type `london biek` | Best match shows Boris Bikes first. Accepting the correction preserves the filter. |
| Follow a world from the list, gallery or tour | A separate tab opens. The original tab keeps the results. The bookmark and info buttons do not launch a world. |

Record a site failure separately from a blocked external host or a browser permission prompt. Include steps and the observed result. Never report a blocked check as a pass.

## Browser regression tests

[Play the live tour](../.github/workflows/tour.yml) runs this checkout in a fresh Chromium profile at desktop and touch sizes. It downloads the reviewed builds, interacts with the games, switches from inside a focused game and checks that closing the player releases the frame. It requires network and WebGL support. You can also run `node tests/browser.cjs` with the workflow’s Playwright version and this repository served at `http://127.0.0.1:8023/`.
