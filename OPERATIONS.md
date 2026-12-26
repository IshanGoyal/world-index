# Tab Tourist operations

[Public site](https://tabtourist.com/) · [Deployments](https://vercel.com/ishans-projects-1c32dd24/world-index/deployments) · [Requests](https://vercel.com/ishans-projects-1c32dd24/world-index/observability) · [Firewall](https://vercel.com/ishans-projects-1c32dd24/world-index/firewall) · [Project usage](https://vercel.com/ishans-projects-1c32dd24/world-index/usage) · [Web Analytics](https://vercel.com/ishans-projects-1c32dd24/world-index/analytics) · [Speed Insights](https://vercel.com/ishans-projects-1c32dd24/world-index/speed-insights)

Production runs from main on Vercel. Each Vercel build runs the offline suites before packaging the public site in dist. The browser checks run separately on GitHub. Usage, security and billing details stay in the provider dashboards. A badge reflects the last recorded check. Open the run for its timestamp.

| Check | Latest result | Scope |
| --- | --- | --- |
| [Availability](https://github.com/IshanGoyal/world-index/actions/workflows/availability.yml) | [![Availability](https://github.com/IshanGoyal/world-index/actions/workflows/availability.yml/badge.svg?branch=main)](https://github.com/IshanGoyal/world-index/actions/workflows/availability.yml) | Every five minutes as scheduled. HTTPS, homepage and player content with one retry. |
| [Catalog](https://github.com/IshanGoyal/world-index/actions/workflows/health.yml) | [![Catalog](https://github.com/IshanGoyal/world-index/actions/workflows/health.yml/badge.svg?branch=main)](https://github.com/IshanGoyal/world-index/actions/workflows/health.yml) | Hourly at minute 17. Chromium checks www, map, catalog, search, security headers and telemetry scripts. |
| [Production gameplay](https://github.com/IshanGoyal/world-index/actions/workflows/live-tour.yml) | [![Production gameplay](https://github.com/IshanGoyal/world-index/actions/workflows/live-tour.yml/badge.svg?branch=main)](https://github.com/IshanGoyal/world-index/actions/workflows/live-tour.yml) | Vercel success status for current main, daily at 16:43 UTC and manual. Game launches, controls, navigation and exit on desktop and touch. |
| [Build checks](https://github.com/IshanGoyal/world-index/actions/workflows/test.yml) | [![Build checks](https://github.com/IshanGoyal/world-index/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/IshanGoyal/world-index/actions/workflows/test.yml) | Catalog integrity, review inventory, browser isolation, telemetry and monitor tests on pushes to main and pull requests. |
| [Pre-release gameplay](https://github.com/IshanGoyal/world-index/actions/workflows/tour.yml) | [![Pre-release gameplay](https://github.com/IshanGoyal/world-index/actions/workflows/tour.yml/badge.svg?branch=main)](https://github.com/IshanGoyal/world-index/actions/workflows/tour.yml) | Desktop and touch exercise the candidate code and its reviewed game sources before promotion. |

## Responding to an alert

Scheduled Actions can be delayed or skipped. Check timestamps and investigate missing checks separately. A blocked synthetic client can reflect a firewall decision. Confirm in a regular browser before declaring an outage. GitHub notifications depend on the recipient’s Actions settings.

For a failed world, inspect the source mirrors and the last known good revision. After two visible online startup failures within five minutes, the affected browser tab skips that title for five minutes. A deliberate retry can restore it earlier. A single visitor cannot disable a title for everyone. For a confirmed outage, set `disabled: true` on that title in `src/player.js`, ship through a reviewed change and keep its original link available. Remove the flag in a tested change after recovery.

## Shipping a change

Require a pull request to main, disallow force pushes and deletion, and require `catalog-and-interface`, `browser (desktop)` and `browser (touch)`. Verify the repository and project settings separately. The code alone cannot enforce branch protection. Use only checks that run on every candidate for promotion. Never make a test of the already-published site a prerequisite for publishing it. Following a rollback, manually rerun the public workflows. On the next successful Vercel status the live test will compare the deployed player with the pushed revision.

A catalog listing alone cannot enable play. Review the source, dependencies and assets. Record license and attribution evidence in TOUR.md and the exact inventory in scripts/live-worlds.json. Add interaction coverage. Run `node scripts/live-worlds.cjs` to check the review record. Manual permission review remains necessary.

## Reading the data

Use [Web Analytics](https://vercel.com/ishans-projects-1c32dd24/world-index/analytics) for visitors, acquisition, device mix and these events. Treat visits and interactions as estimates. Content blockers, browser privacy signals and closed tabs can leave gaps. Web Analytics events are metered. The site limits custom events to 100 per document.

| Event | Interpretation |
| --- | --- |
| search | After 800 ms idle or an earlier click to open a result. Group by results to see zero matches. Corrected means the engine suggested a correction. |
| world_open | Click to open an original site. This cannot confirm that the external game ran. |
| world_load | An in-page play request. Filter action to start for tour starts. Next, previous and retry are additional requests. Prefetch is excluded. |
| world_result | One outcome per observed attempt. Group by world, outcome and elapsed time. Ready marks the player's startup signal. Skipped means the visitor moved on or exited during startup. |
| world_crash | First error reported by a game after ready. Some are recoverable. |

Use the existing world_result event to compare first launches, Tab switches and previous-world switches. For the homepage, path identifies cold, prefetch, cached, preparing or primed. Transfer measures the remaining wait for verified files after the request begins. Graphics includes scene activation and the wait for the ready signal. SwitchTime measures the full transition from the player receiving the command. All three are coarse buckets. The browser's local world-ready mark has the exact timings and a separate handoff field. Compare primed next-world arrivals under two seconds with all primed next-world arrivals, then check what share of all next requests were actually primed.

For the observed second-world rate, divide ready events with arrival=second by those with arrival=first. A page can emit each milestone once. Retrying the same title does not count. A reload starts a new observation. This measures successful arrivals in a document, not unique people, physical input, or time spent playing.

Calculate startup success as ready divided by ready plus errors and timeouts. Exclude skips. Check skips and missing results separately. A spike in download_error or download_timeout suggests source availability, a content mismatch or connectivity. Check the pinned files and mirrors before updating any hashes. For startup_error or graphics_timeout, compare browser and device groups and reproduce the game in a browser.

[Speed Insights](https://vercel.com/ishans-projects-1c32dd24/world-index/speed-insights) samples 10% of eligible documents. It measures the page. Use world_result to assess the separate game startup time. Only the canonical production origin loads telemetry. The site excludes WebDriver, Do Not Track and Global Privacy Control. Page paths are normalized to the root. Group by title for a readable breakdown. Use the world ID to distinguish duplicate names. Custom events contain public catalog IDs and titles, fixed categories and booleans. Do not add search text, saved lists, raw exceptions or destination URLs.

## Responding to a failure

1. Check production in a normal browser. A blocked automated probe may indicate a firewall policy. Inspect [Firewall](https://vercel.com/ishans-projects-1c32dd24/world-index/firewall) before treating that as an outage. Review bot matches separately from actual denies. Avoid broad exemptions for CI.
2. For DNS, certificate or redirect issues, check the project's domain status before changing Spaceship records. For a missing analytics script, check Web Analytics is enabled and the current production deployment was created after enablement.
3. For a bad release, restore the last healthy production deployment in [Deployments](https://vercel.com/ishans-projects-1c32dd24/world-index/deployments) and revert the offending change on main. Rerun the checks. Dashboard firewall changes are independent of a deployment rollback.
4. For scanner traffic or unusual load, compare request paths, response codes and firewall actions. The deployment rejects common secret and CMS probes and write methods to static resources. Preserve read access and the Vercel collection endpoints. Review any new routes before adding forms or APIs.

Run `node --test tests/{index,player,telemetry,live-worlds,tour-target.test,availability.test}.cjs` in Bash or Zsh before publishing a change.
