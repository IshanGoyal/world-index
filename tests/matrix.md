# Tab Tourist performance checks

Run `node --test tests/random-tour.cjs tests/matrix.test.cjs` without network access. The deterministic replay exercises the real shell with fixture bytes and simulated frames. It runs 1,000 transitions by default across desktop and touch, including low-memory, 3G and data-saver profiles. Set `MATRIX_REPLAYS=10000` to stress the same profiles. Timing, WebGL, frame memory and actual network throughput require browser or device measurements.

## Live destination audit

Use a fresh local release built with `WORLD_MIRROR=1 node scripts/build.cjs`. Serve `dist` at `http://127.0.0.1:8023/` and install the same Playwright and Chromium versions as the tour workflow. The live audit requests approved creator pages and their allowed assets over the network. It blocks write methods, WebSockets and service workers. A blocked dependency may prevent a game from working in this environment.

```sh
MATRIX_OUT=/tmp/tabtourist-desktop.jsonl node tests/matrix-browser.cjs desktop
MATRIX_OUT=/tmp/tabtourist-touch.jsonl node tests/matrix-browser.cjs touch
```

Each invocation appends one JSON line per destination. Use a new output path per run. The performance branch also emits these rows with the prefix `MATRIX_ROW` in the cold browser jobs. Each device launches one player, tries a complete random lap and retains failures. The first launch and direct recovery routes are separate from Tab or touch transitions. An expired review is recorded and never extended. Touch is Chromium emulation. No device-farm claims follow from this test.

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
