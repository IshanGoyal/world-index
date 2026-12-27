# Tab Tourist performance checks

Run `node --test tests/random-tour.cjs tests/matrix.test.cjs` without network access. The deterministic replay exercises the real shell with fixture bytes and simulated frames. It runs 1,000 transitions by default across desktop and touch, including low-memory, 3G and data-saver profiles. Set `MATRIX_REPLAYS=10000` to stress the same profiles. Timing, WebGL, frame memory and actual network throughput require browser or device measurements.

## Live destination audit

Use a fresh local release built with `WORLD_MIRROR=1 node scripts/build.cjs`. Serve `dist` at `http://127.0.0.1:8023/` and install the same Playwright and Chromium versions as the tour workflow. The live audit requests approved creator pages and their allowed assets over the network. It blocks write methods, WebSockets and service workers. A blocked dependency may prevent a game from working in this environment.

```sh
MATRIX_OUT=/tmp/tabtourist-desktop.jsonl node tests/matrix-browser.cjs desktop
MATRIX_OUT=/tmp/tabtourist-touch.jsonl node tests/matrix-browser.cjs touch
```

Each invocation appends one JSON line per destination. Use a new output path per run. The performance branch also emits these rows with the prefix `MATRIX_ROW` in the browser jobs. Each device runs a rapid random lap, then opens each world directly in a fresh browser context with its own deadline. No direct visit is counted as a Tab or touch transition. Each direct visit runs in a clean Chromium process to isolate graphics pressure and process stalls. Pinned builds and mirrors run serially. Two workers share the remaining creator checks and reserve time for browser startup and shutdown. Explicit ID batches stay serial. A missing row or an exhausted global deadline still fails the audit. An expired review is recorded and never extended. Touch is Chromium emulation. No device-farm claims follow from this test.

| Field | Interpretation |
| --- | --- |
| `selectionMs` | Input to a changed selection in the shell, including driver overhead. |
| `documentMs` | Creator origin reached DOMContentLoaded. |
| `canvasMs` | Sized, visible canvas found. It may still be blank. |
| `nonblankMs` | Time through the screenshot sample and analysis. Color diversity can include a menu. |
| `playerMs` | Internal pin readiness mark, measured separately from the browser probe. |
| `responseMs` | Time through the separate action and observed change, including deliberate waits and screenshot overhead. |
| `interaction-confirmed` | Nonblank sample plus a title-specific observable state change. This only verifies the action tested. |
| `render-only` | Nonblank sample with no confirmed response. No gameplay or latency pass. |
| `next-fallback` | The first Tab failed to advance on time. Visible Next was used. |
| `time-budget`, `timeout`, `unverified` | Insufficient evidence. Investigate by world and device. |

Review every missing or unconfirmed result alongside the percentiles. The summary's pin-only median cannot establish a 200 ms median for the full catalog. Run `tests/cold-browser.cjs` separately for paired first visits in fresh Chromium processes.

## Refresh shuffle eligibility

Use both JSONL files from the same build. Run `node scripts/qualify.cjs /tmp/tabtourist-desktop.jsonl /tmp/tabtourist-touch.jsonl RUN_ID` with the numeric Actions run ID, then `node scripts/check.cjs`. Review and commit data/device-checks.json and src/device-passes.js together. Incomplete audits and duplicate IDs are rejected. Each admitted build needs a scene sample, a control response and matching delivery. Keyboard games require a reviewed gameplay gesture to become touch eligible. A new local copy must pass on its own. The optional SDK has no vote. See [the mirror audit](../docs/mirror-audit.json) for the 48 candidates and outstanding packaging or permission checks.

## Performance targets

Measure from the requested action through a playable frame with working input. Never reset the clock on retries or count an image, title, loading state, unconfirmed iframe, or selection change as success. Keep first visits, normal next actions, explicit picks and direct recovery separate. Publish both device profiles, the denominator, misses and timeouts alongside percentiles.

For a fully prepared next scene the engineering target is a 100 ms median and 200 ms p95. These are design budgets. A single lap is a diagnostic, not a percentile guarantee.

| Work | Typical allocation in ms | Slow path allocation in ms |
| --- | ---: | ---: |
| Receive and route input | 3 | 5 |
| Resolve reservation, check eligibility and stop old work | 7 | 15 |
| Promote existing frame and transfer focus | 10 | 20 |
| Enter play, render and composite | 45 | 90 |
| Deliver first responsive control | 15 | 30 |
| Scheduling margin | 20 | 40 |
| Total | 100 | 200 |

The prepared browser test records the driver wait and the game's readiness measure. On a single runner the approximate split uses the driver wall clock, the browser time origin and the mark end. The difference before player work includes key dispatch and frame relay. The time after the mark includes test observation and protocol overhead. Those two diagnostics cannot replace the independent input check. The test still reports the whole driver wait and flags medians above 200 ms.

Track warm hit rate separately. If only five of 30 stops support prepared play, an even shuffle gives one prepared opportunity in six at best, before hardware, network and dwell-time constraints. Report the all-destination result first. A subsecond cold median and ultimately a 200 ms cold start require smaller executable scenes and first-party or cooperating creator builds. The creator contract is in [creator-integration.md](../docs/creator-integration.md).

The separate RAPID_SELECTION series sends real Tab presses or taps across the release without waiting for loads. It stops after reaching every world as a destination, two laps, a failure, or 45 seconds. No direct recovery is mixed into this series. Selection only establishes that the requested destination changed. Do not combine its timings with playability results.

The direct input reviews in data/interaction-checks.json are independent of the matrix. Each record corresponds to a recorded control action and observed response in the private creator reviews. Copy only reviewed ID, tested URL, check date and proven device types. A frame load, generic gesture or timeout is insufficient. These checks qualify only a matching creator-hosted route, never a mirror or pin. Preserve all raw matrix results including timeouts. Remove a check if a retest shows the game is broken. Refresh the matching check when the review date or host changes. To regenerate the shortlist from both checked-in sources run the following from the repository root.

```sh
node -e 'require("node:fs").writeFileSync("src/device-passes.js",require("./scripts/qualify.cjs").encode(require("./data/device-checks.json"),require("./data/interaction-checks.json")))'
```
