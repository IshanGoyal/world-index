# World cover review

## December 26 review

The first sweep attempted 236 distinct catalog URLs. This included all 209 entries missing a reviewed image and 33 compatibility targets, with six entries in both groups. We inspected 53 candidate images and then six more from a slower pass over 48 of the same URLs. Many showed menus, loading screens, incomplete rendering or unclear artwork rights. A failed capture describes this browser run only.

Four new scene images passed review, bringing the total to 52 of 257 entries. [Artwork credits](../play/README.md#december-26-scene-captures) cover the New York, Shanghai, Manila and Islamabad captures. The 205 other entries remain searchable in compact rows. The [launch results](eligibility.md#fresh-browser-checks) track compatibility separately.

## What runs

A push to main that changes `data/catalog.js` compares the new inventory with the exact revision before the push. The **Review newly indexed worlds** job visits new worlds without covers and revisits changed launch URLs, even when a previous cover exists. Reordering, removing and renaming worlds leave network checks idle. Each batch is independent. A failed candidate never replaces a live image.

For a backlog sweep, dispatch **Review missing world covers**. Each dispatch covers up to 240 entries across twelve disposable runners. Start with wave 0, then use the page count in the logs to run additional waves against the same revision. Each runner starts at most 20 destinations, stops starting new visits after 330 seconds and has a seven-minute hard job timeout. The optional `review/probes.json` inventory also includes priority worlds for compatibility checks. It can include worlds with covers. Each ID is attempted once per sweep. Capturing a third-party page loads public assets on the origin's servers, so reserve a full sweep for inventory reviews.

## Optional slow retry

Use **Review selected world scenes** only when the ordinary pass misses a slow scene or a priority destination needs a second check. Review the fixed IDs in `review/retry.json` before dispatch. Each ID resolves to the current public catalog URL. The retry list cannot supply another destination. Six workers accept up to nine unique IDs each. Each opens a 640 × 360 viewport with a 35-second visit limit, a longer settling period and the same privacy and visual checks. Existing covers receive a compatibility check only. A candidate can be produced only for a missing cover.

Each worker has an eight-minute time limit. Inspect the `recheck` artifacts and review candidate rights and scene quality before promotion. A second timeout alone cannot establish whether a world is unavailable on a visitor's device.

## How to read the result

The seven-day review artifact includes `results.json` and, if there are candidates, a labeled `sheet.jpg` with one 480 × 270 WebP per surviving scene. Job logs record `probe-result` with the ID and observations. The `review-list` line matches the contact sheet from left to right. Future runs keep the images in the review artifact only. The initial inventory and supervised retry runs also used image proofs in the logs.

| Observation | Interpretation |
| --- | --- |
| `scene-detected` | A large canvas or SVG was present. An existing cover required no replacement. |
| `needs-review` | A candidate passed basic visual checks. A person still needs to review the scene and rights. |
| `loading`, `menu`, `blocked` | The page appeared to be loading, asking for further input or refusing access. Keep the text result. |
| `low-detail`, `no-scene` | The image lacked enough color or spatial detail, or the page lacked a sizable top-level canvas or SVG. DOM games and embedded scenes may need manual review. |
| `deferred` | The job reached its time budget before visiting this ID. Review it in a later sweep. |
| `dns`, `unavailable`, `capture-failed` | The runner could not establish or finish a usable session. Recheck the current launch URL before deciding whether a listing is broken. |

`gpu` records whether the browser exposes a WebGPU interface. `contexts` records successful canvas context creation observed on the main page. Neither confirms hardware acceleration, a rendered first frame, keyboard or touch operation, or the ability to run in Tab Tourist. A button click only records an attempted start. Graphics support in headless Chrome may differ from a visitor's device.

Capture checks visible prompts before and after the screenshot. The gate holds account forms, progress indicators, initialization failures, level selectors, introductory dialogs and common launch instructions in multiple languages. The `account` and `loadError` fields distinguish these from an ordinary loading delay. A gameplay percentage or chat field can produce a conservative rejection. Text drawn into a canvas and unfamiliar layouts still require human review.

## Promotion

1. Review the scene at full size. Reject loading cards, menus, blank frames, screenshots of screenshots, sign-in prompts, ads, private data and views that misrepresent the world. Compare similar cities or forks side by side.
2. Confirm the title, creator, source, rights, credit requirements and exact destination. Keep visual permission separate from permission to distribute a game's runtime, third-party assets and data.
3. For an approved scene, add its ID to the reviewed cover list in `play/art.js`, add the WebP to `play/art/` and record the review evidence with the change. Run the cover tests and review both viewport sizes before merging. Leave unapproved worlds available as text rows.
4. If the image has gone stale, review a fresh candidate before replacing it. The directory only reserves image space after decoding a reviewed local file.

## Isolation and test scope

Each site runs in a fresh sandboxed Chrome process on a disposable hosted runner. The checkout retains no Git credentials. Chrome receives pinned public IPv4 resolutions for the scene and a short static library list. The browser session blocks service workers, downloads, WebSockets and requests outside the restricted GET policy. A single explicitly named start control outside links and forms may be attempted. The job never signs in, submits forms or grants permissions. A separate browser with network requests blocked makes the contact sheet. Screenshots stay outside the public build until reviewed.

Run the offline checks with `node --test tests/capture.cjs tests/capture-delta.cjs`. The incremental workflow uses the previous snapshot at `test-results/baseline/data/catalog.js`. Use `node scripts/capture-delta.cjs --count` to check the size of a proposed batch with both inventories available. Neither command opens public pages.
