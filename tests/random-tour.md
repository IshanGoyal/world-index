# Random tour gate

Run from the repository root. The command uses the approval snapshot at the most recent review date. A later expiry cannot silently reduce the number of destinations covered by the test. It does not extend live approvals.

| Command | What it checks |
| --- | --- |
| `node tests/random-tour-browser.cjs --self-test` | Node only. Checks fixture hashes, rejects fixed rotations, repeated or missing stops, and durations at or above 2,000 ms. |
| `node tests/random-tour-browser.cjs` | Requires Playwright and Chromium. Tests the shell with synthetic pins and cross-origin fixture buttons. No server or public network needed. |
| `node tests/random-tour-browser.cjs --mirror` | For isolated gameplay CI with a matching prior mirror build in `dist/_worlds/`. Uses verified local pins and the same synthetic creator frames. |

Each device profile covers two complete forward laps from a known opener, followed by one full lap backward. Desktop uses real Tab and Shift+Tab. The second lap clicks the sole focusable element inside each creator fixture before moving on. The phone profile uses touch controls across the touch-compatible subset. All approved creators also get explicit launch and resume tests on both profiles in hosted-browser.cjs. Frames that consume Tab internally still need a visible Next button.

Each switch must finish in **less than 2,000 ms**. The stopwatch starts before the input command, so it includes focus transfer and test-driver overhead. It stops at the selected pin’s fresh `world-ready` signal with the loader hidden and iframe visible, or at a matching visible fixture control rendered inside the selected creator frame. Cold page navigation is excluded. The test never treats an iframe load, preview image or loading screen as a ready game.

Results use separate labels for pin fixtures, creator fixtures and measured mirror pins. A fixture pass establishes navigation and shell overhead only. Real creator gameplay and real-device speeds still need independent verification.

The foreground check holds a resource open on an isolated creator page that handles Tab itself. It verifies that no speculative game downloads start during the pending navigation. After the directory closes, the test waits for preparation and uses the visible Next button. Promotion must keep the same iframe and Back must return to the creator.

## Measuring switch latency

On a `perf/` pull request the desktop and touch jobs compare two fresh Chromium processes on the same runner using verified game files from the local mirror. The previous and proposed players use the same page, route order and input script. The comparison advances immediately after the current game's control check. It does not wait for the next scene to be prepared.

The **Wall** column starts immediately before the driver presses Tab or taps Next and ends at the destination's `world-ready` mark. It includes time spent dispatching the input and crossing the iframe boundary. **Player** starts when the page handles the action. **Controls** includes the automation driver, visibility and geometry checks. **Exercise** also includes the scripted interaction, which may contain several steps. Each job reports cold navigation separately. The prepared desktop test measures the best case after staging, so keep it separate from the immediate switches.

Set `VERIFY_SWITCH_TOUCH=1` for the local comparison to verify Cargo's transition from lock to transit and a jump in Campus Explorer. The default checks that each tap reaches the control. Use the same setting on both builds because the extra interaction can affect how long the following scene has to prepare.

For a local comparison with Chromium's default renderer, serve the verified mirror on port 8023 and run the following from the project root. Replace the last argument with the baseline player file. CI continues to use SwiftShader.

```sh
MIRROR_ONLY=1 SWITCH_RENDERER=native node tests/switch-browser.cjs desktop /path/to/baseline-player.js
MIRROR_ONLY=1 SWITCH_RENDERER=native VERIFY_SWITCH_TOUCH=1 node tests/switch-browser.cjs touch /path/to/baseline-player.js
```
