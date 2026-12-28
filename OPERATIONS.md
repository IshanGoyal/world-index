# Tab Tourist operations

[Public site](https://tabtourist.com/) · [Deployments](https://vercel.com/ishans-projects-1c32dd24/world-index/deployments) · [Requests](https://vercel.com/ishans-projects-1c32dd24/world-index/observability) · [Firewall](https://vercel.com/ishans-projects-1c32dd24/world-index/firewall) · [Project usage](https://vercel.com/ishans-projects-1c32dd24/world-index/usage) · [Web Analytics](https://vercel.com/ishans-projects-1c32dd24/world-index/analytics) · [Speed Insights](https://vercel.com/ishans-projects-1c32dd24/world-index/speed-insights)

Production runs from main on Vercel. Each Vercel build runs the offline suites before packaging the public site in dist. The browser checks run separately on GitHub. Usage, security and billing details stay in the provider dashboards. A badge reflects the last recorded check. Open the run for its timestamp.

| Check | Latest result | Scope |
| --- | --- | --- |
| [Availability](https://github.com/IshanGoyal/world-index/actions/workflows/availability.yml) | [![Availability](https://github.com/IshanGoyal/world-index/actions/workflows/availability.yml/badge.svg?branch=main)](https://github.com/IshanGoyal/world-index/actions/workflows/availability.yml) | Scheduled every five minutes. Checks HTTPS responses and content markers for the homepage, catalog and both player scripts. One retry per run. |
| [Catalog](https://github.com/IshanGoyal/world-index/actions/workflows/health.yml) | [![Catalog](https://github.com/IshanGoyal/world-index/actions/workflows/health.yml/badge.svg?branch=main)](https://github.com/IshanGoyal/world-index/actions/workflows/health.yml) | Hourly at minute 17. Chromium checks www, core assets, world health, map, directory, search, headers and telemetry scripts. |
| [Production gameplay](https://github.com/IshanGoyal/world-index/actions/workflows/live-tour.yml) | [![Production gameplay](https://github.com/IshanGoyal/world-index/actions/workflows/live-tour.yml/badge.svg?branch=main)](https://github.com/IshanGoyal/world-index/actions/workflows/live-tour.yml) | On Vercel success for current main, every four hours at minute 43 UTC and on manual dispatch. Tests desktop and emulated touch gameplay, including recovery probes. |
| [Build checks](https://github.com/IshanGoyal/world-index/actions/workflows/test.yml) | [![Build checks](https://github.com/IshanGoyal/world-index/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/IshanGoyal/world-index/actions/workflows/test.yml) | Catalog integrity, review inventory, browser isolation, telemetry and monitor tests on pushes to main and pull requests. |
| [Pre-release gameplay](https://github.com/IshanGoyal/world-index/actions/workflows/tour.yml) | [![Pre-release gameplay](https://github.com/IshanGoyal/world-index/actions/workflows/tour.yml/badge.svg?branch=main)](https://github.com/IshanGoyal/world-index/actions/workflows/tour.yml) | Desktop and touch play the built site with external game hosts blocked. |

An hourly incident watch and a daily 9 a.m. Pacific operations digest supplement these checks. GitHub can delay or skip scheduled runs. Check timestamps and investigate gaps. A green badge does not guarantee five-minute coverage. There is no independent Better Stack monitor yet.

## Pause or restore one world

1. Confirm the failure on the public site. Inspect the latest production gameplay summary, the [mirror manifest](https://tabtourist.com/_worlds/manifest.json) and the original source. Identify the 12-character ID in [the review inventory](scripts/live-worlds.json).
2. Edit [state.json on tour-health](https://github.com/IshanGoyal/world-index/blob/tour-health/state.json) directly on that branch. Add the ID once to `manual` and preserve all other fields. Commit only the data change. If another edit wins, reload the latest file before trying again.
3. Check [world health](https://tabtourist.com/api/world-health) for the ID in both `manual` and `paused`. Visible production tabs poll every 20 seconds. Allow for caching. Verify the tour skips that world and the original link still opens. With all titles paused, the homepage falls back to the catalog.
4. After testing the fix, remove the ID from `manual`. If an automatic incident remains, let the recovery probes clear it or remove only that ID from `automatic` after verification. Preserve `lastRun`. Start a **new** production gameplay run on main and confirm the result.

The health feed controls availability. A new visitor can still load the static roster if the feed is slow or unavailable. Existing tabs retain known manual pauses during outages and drop stale automatic pauses after ten minutes without a fresh answer. For a lasting removal set `disabled: true` in [the player](src/player.js) and release through a tested PR.

### Automatic recovery

Two visible online startup failures within five minutes cause a five-minute skip on that page alone. A successful retry clears it. Only the isolated `record-health` job can update shared state automatically.

- A pause requires two distinct production runs within 12 hours. Desktop and touch must report the same launch or input failure for that world in each run, with another active world passing on both devices. A site-wide failure cannot pause every world.
- Two paired recovery passes within 12 hours clear the automatic pause. Probes override only the affected automatic pause in a disposable browser session. They never reopen a manually paused world.
- Reruns, stale player revisions, missing device samples and runs begun before a state edit do not qualify. Healthy runs with no state change make no commit. The state branch is separate from application deployments.

## Shipping a change

[Main protection](https://github.com/IshanGoyal/world-index/settings/rules/30550540) requires an up-to-date pull request with `catalog-and-interface`, `browser (desktop)` and `browser (touch)` passing. Force pushes and deletions are blocked. Production probes run separately after deployment.

Review source, dependencies, assets and redistribution rights before adding a playable build. Record credits in [TOUR.md](TOUR.md), pin the inventory in [live-worlds.json](scripts/live-worlds.json), add interaction tests and separately approve the exact revision in [mirror.cjs](scripts/mirror.cjs). Run `node scripts/live-worlds.cjs` to validate the records.

The build verifies each Git blob before publishing a complete world as immutable `.bin` files. [The manifest](https://tabtourist.com/_worlds/manifest.json) lists IDs, hashes and byte counts. An upstream failure can leave a world out of the mirror. Compare the manifest with the build log and inventory. The player verifies bytes from the local mirror, then tries raw GitHub and jsDelivr if needed. Set `WORLD_MIRROR=0` for a new build to disable mirroring. This leaves the player dependent on upstream hosts.

## Reading the data

Compare the current billing cycle in [Project usage](https://vercel.com/ishans-projects-1c32dd24/world-index/usage) with the $50 planning budget. Investigate crossings of $25, $37.50 and $50. Check transfer by path, function invocations and build usage before changing the player. Keep estimates before credits separate from billed amounts. Use alerts only. A spending spike should never automatically take the site offline.

Use [Web Analytics](https://vercel.com/ishans-projects-1c32dd24/world-index/analytics) for visitors, acquisition, device mix and these events. Treat visits and interactions as estimates. Content blockers, browser privacy signals and closed tabs can leave gaps. Web Analytics events are metered. The site limits custom events to 100 per document.

| Event | Interpretation |
| --- | --- |
| search | After 800 ms idle or an earlier click to open a result. Group by results to see zero matches. Corrected means the engine suggested a correction. |
| world_open | Click to open an original site. This cannot confirm that the external game ran. |
| tour_stop | All stops by source, kind and action. Milestone counts unique destinations per document at 1, 2, 5, 10, 20, 30, 50, 75 and 100. Compare milestone 2 with 1 for continued exploration. |
| tour_exit | Foreground exposure including loading. Excludes hidden tabs, the directory and manual copy sheet. Signal distinguishes none, frame and ready. Only ready pins can report input. Page exits can be lost. |
| creator_frame_load | A frame load event, possibly even a blocked response. Compare the frame duration bucket `frameTime` by `path` and `source`. The `shell` path reused an empty document. The `homeFrame` bucket spans navigation to the first homepage frame load. Neither measures gameplay readiness. |
| creator_status | `slow` at 1.9s and `timeout` at 12s mean the external frame is still loading. Both can precede a load or occur during play. `error` records a failed launch. Older releases also counted 12s waits as errors. `retry` records a manual retry. |
| random_original | A random catalog link click. This does not indicate an embedded stop or a successful external launch. |
| world_share | Native share resolved or clipboard write succeeded. Only the first success in a document has `first=true`. Cancellations and manual copy prompts do not count. |
| world_load | A pinned play request. Filter action to start for tour starts. Next, previous and retry are additional requests. Prefetch is excluded. |
| world_result | One outcome per observed attempt. Group by world, outcome and elapsed time. Ready marks the player's startup signal. Skipped means the visitor moved on or exited during startup. |
| world_crash | First error reported by a game after ready. Some are recoverable. |

### Engagement

Use event counts from the same reporting period. A tour lasts one page document. Reloading starts a new observation. The 100-event limit reserves each distinct-stop milestone and the first successful share, so detailed exits and repeated shares can be undercounted on long tours.

| Question | Calculation |
| --- | --- |
| How many tours reach ten worlds? | Divide `tour_stop` count at `milestone=10` by count at `milestone=1` for the same period and `entry`. Home entries report an empty, saved or unknown device lap. Shared links and directory starts have separate labels. A saved lap can come from another tab. Neither lap state nor reloads establish HTTP cache state or unique visitors. |
| Where do visitors wait? | On uninterrupted openings compare `creator_frame_load.homeFrame` and ready `world_result.switchTime` separately by `entry` (empty or saved). For Next compare `nextFrame` against `frameTime` for creators and use `action=next` for pins. Both Next timings start in the navigation handler. Frame loads do not prove interactivity. |
| Which jumps end before a signal? | Group `tour_exit` by original `source` and destination. Among exits with `reason=shuffle`, `signal=none` means another jump preceded any observed signal, including after a failed load. When available, `afterSignal` measures foreground time since the first frame load or pin readiness. A fast exit during loading gives no evidence about preference. |
| How many tours reach a fifth world? | Divide `tour_stop` counts at `milestone=5` by counts at `milestone=1`. Retries and repeat stops add no depth. This measures navigation across both types of world. |
| How often do people skip quickly? | Divide `tour_exit` with `quickSkip=true` by all observed exits. Only Next within four foreground seconds of entering a stop qualifies. Split by signal to separate skips during startup from exits after readiness. |
| How soon do people interact? | For `tour_exit` with `signal=ready`, group `firstInput` by title. It measures foreground time from readiness to first trusted input. Count `active=none` separately as ready stops without observed input. |
| How long does input continue? | Group those exits by `active`. It sums intervals up to 2.5 seconds between input signals in the same uninterrupted foreground period. A single tap falls in `under_2s`. Long holds and quiet exploration can be missed. |
| How many tours share a world? | Divide `world_share` with `first=true` by `tour_stop` with `milestone=1`. A successful handoff cannot confirm delivery or a recipient opening the link. |

The verified player relays at most one input signal per second locally. Only duration buckets accompany the existing exit event. No keys, coordinates, raw input timings, activity history or visitor identifiers are sent or stored. Creator frames have no input measurement.

### Loading and reliability

For the homepage, group `world_result` by `action` and `path`. Compare the share of `next` arrivals under two seconds for `primed` worlds with the share of all `next` requests that were primed. `transfer`, `graphics` and `switchTime` are latency buckets. The local `world-ready` measurement includes precise timings and handoff time. GitHub's `TOUR_RESULT` rows measure synthetic Chromium runs. Keep them separate from visitor metrics.

**Second pinned world ready rate** is the number of ready events with `arrival=second` divided by those with `arrival=first`. A document records each milestone once. A second distinct world must become ready. Reloading starts a new observation. This metric cannot establish unique visitors, input or time spent playing.

Calculate startup success as ready divided by ready plus errors and timeouts. Exclude skips. Check skips and missing results separately. A spike in download_error or download_timeout suggests source availability, a content mismatch or connectivity. Check the pinned files and mirrors before updating any hashes. For startup_error or graphics_timeout, compare browser and device groups and reproduce the game in a browser.

[Speed Insights](https://vercel.com/ishans-projects-1c32dd24/world-index/speed-insights) samples 10% of eligible documents. It measures the page. Use world_result to assess the separate game startup time. Only the canonical production origin loads telemetry. The site excludes WebDriver, Do Not Track and Global Privacy Control. Page paths are normalized to the root. Group by title for a readable breakdown. Use the world ID to distinguish duplicate names. Custom events contain public catalog IDs and titles, fixed categories and booleans. Do not add search text, saved lists, raw exceptions or destination URLs.

## Reviewing creator games for Play here

Keep the operator’s JSON array of receipts outside the repository. Every entry needs explicit approval after a user action produces an observable change in a cross-origin frame with the shipping restrictions. A page load, canvas, still image or popularity alone cannot establish this. Record the date, device, controls, action and result. The fixture in [tests/hosted.cjs](tests/hosted.cjs) shows the field names. Preserve exact catalog identity and cite the creator plus a dated public metric. Additional worlds require the supplement fields and a unique address. Any separate frame address needs an independently reviewed mapping in [src/hosted.js](src/hosted.js).

Run `node scripts/hosted.cjs ../approvals.json` and review the change to `src/hosted-list.js`. Only that generated file ships with the site. Remove a broken game from the private list and regenerate to withdraw it. An empty array disables all creator games. Run `node scripts/check.cjs` and `node scripts/build.cjs` with a clean output directory. Run `node tests/hosted-browser.cjs` in a disposable Playwright environment to verify the interface with mocked network responses. Confirm the selected game independently on the target devices.

The original review expires after day 30 or, for an X snapshot, after day 7 in UTC. A later in-player control check can keep an existing tour approval active for 31 days from that device's last successful input. Audience counts retain their original dates. A changed address, creator identity, set of instructions or standalone build requires a fresh review.

Tuesday discovery reviews up to 12 missing control checks per device. It rotates through games that passed on the other device first and uses the remaining slots for candidates. Inspect the two recovery reports in the discovery artifact. An input response still needs review of the route, creator, controls and preview before publication. Discovery cannot write to a branch or extend a date.

The weekly control job runs Wednesday at 10:28 UTC. Its two read-only Chrome jobs exercise desktop and emulated touch with the player restrictions. A separate publisher updates only `renewals.json` on the existing `tour-health` branch when there is new evidence. It checks the main revision before writing. Review the unconfirmed device IDs in the job log before their last good checks expire. If a report is missing or a release overtakes the run, no renewal is published. The workflow can also be dispatched on main.

The player loads `/api/renewals` from its own origin. Timestamps apply only to the same approved record, including the exact standalone digest. Expired, paused, changed and unapproved entries cannot use a stale result. If GitHub is temporarily unavailable, the endpoint falls back to its last verified snapshot and the release receipts without changing their dates. Investigate any approaching expiries in the discovery report, then replay the controls before restoring a missing device.

The tour health monitor and passport cover only pinned games. Creator frames cannot report trusted startup events. Browsers with credentialless iframe support use ephemeral storage. In others, the creator’s storage and cookies follow browser settings.

## Responding to a failure

1. Check production in a normal browser. A blocked automated probe may indicate a firewall policy. Inspect [Firewall](https://vercel.com/ishans-projects-1c32dd24/world-index/firewall) before treating that as an outage. Review bot matches separately from actual denies. Avoid broad exemptions for CI.
2. For DNS, certificate or redirect issues, check the project's domain status before changing Spaceship records. For a missing analytics script, check Web Analytics is enabled and the current production deployment was created after enablement.
3. For a bad release, restore the last healthy production deployment in [Deployments](https://vercel.com/ishans-projects-1c32dd24/world-index/deployments) and revert the offending change on main. Rerun the checks. Dashboard firewall changes are independent of a deployment rollback.
4. For scanner traffic or unusual load, compare request paths, response codes and firewall actions. The deployment rejects common secret and CMS probes and write methods to static resources. Preserve read access and the Vercel collection endpoints. Review any new routes before adding forms or APIs.

See [the test walkthrough](tests/README.md) for offline checks and release rehearsal.

## Checking a cold homepage

With Playwright and full Chromium installed, run `node tests/home-cold.cjs desktop 15` and `node tests/home-cold.cjs touch 15` on a machine that supports Chromium sandboxing. Each run opens the production homepage in a new browser process. The clock starts before navigation. The interaction probe includes scripted actions and waits for an observable response. A separate screenshot must also verify a nonblank view. Its capture time is excluded from the response time. A creator's frame load is never proof of play. The script reports failed samples and counts them as infinite latency when computing the median. Automated analytics calls are blocked.

Compare runs on the same release, selection and device. Changes to Arcade membership or the input probes can shift the median. A cold run uses fresh homepage visits. It excludes repeat visitors with saved opener history, the rest of the shuffle and direct world links. Review each new opener on both input types and add an interaction check before including it. Recent post engagement expires sooner than repository star counts. Renew the corresponding reviews without extending stale observations.

## World opens

The directory and globe use /api/x-views for lifetime X impressions and measured 24-hour changes. The separate /api/trending endpoint reports world opens over 24 complete UTC hours. The cloud task “Refresh Tab Tourist Trending” uses connected Vercel Web Analytics and GitHub accounts at five minutes past each hour. It counts tour_stop, world_open and random_original by world ID, splitting truncated groups by hex prefix and checking the sum against a separate event total. A tour stop can include loading or a retry. Traffic blockers and sampling limits can reduce coverage.

The task updates only trending.json on the deployment-disabled world-opens branch. Publish only the UTC end time in epoch milliseconds (at), the world ID to open count mapping (counts) and its checked sum (total). No project token is required. If the timestamp stops advancing, check the task history and account connections. Never replace a failed read with zeroes.

X-Trending-Source identifies github or the dated release fallback in data/trending.json. Warm instances retain their last complete window on failure. Refresh the bundled fallback from a verified snapshot when releasing.
