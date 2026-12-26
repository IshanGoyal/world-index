# Running Tab Tourist

[Production](https://tabtourist.com/) lives on Vercel in the world-index project. The production branch is main. The site is static. Search and ranking run in the browser.

## Checks

[Production health](https://github.com/IshanGoyal/world-index/actions/workflows/health.yml) runs at minute 17 of each hour, can be started manually and runs when the monitor changes on main. GitHub can delay scheduled jobs. A failure appears in Actions. Notifications depend on your GitHub settings.

The check opens www, verifies HTTPS and the single 308 to the apex, checks the core files and title, and searches for Boris Bikes. It requests the hosted Web Analytics script separately. It never executes the analytics SDK or plays games. The browser job in [Play the live tour](https://github.com/IshanGoyal/world-index/actions/workflows/tour.yml) tests the actual games on desktop and touch from a checkout. Run that job when a game looks unhealthy.

## Reading the data

Use [Web Analytics](https://vercel.com/ishans-projects-1c32dd24/world-index/analytics) for visitors, acquisition, device mix and these events. Treat visits and interactions as estimates. Content blockers, browser privacy signals and closed tabs can leave gaps. Web Analytics events are metered. The site limits custom events to 100 per document.

| Event | Interpretation |
| --- | --- |
| search | After 800 ms idle or an earlier click to open a result. Group by results to see zero matches. Corrected means the engine suggested a correction. |
| world_open | Click to open an original site. This cannot confirm that the external game ran. |
| world_load | An in-page play request. Filter action to start for tour starts. Next, previous and retry are additional requests. Prefetch is excluded. |
| world_result | One outcome per observed attempt. Group by world, outcome and elapsed time. Ready marks the player's startup signal. Skipped means the visitor moved on or exited during startup. |
| world_crash | First error reported by a game after ready. Some are recoverable. |

Calculate startup success as ready divided by ready plus errors and timeouts. Exclude skips. Check skips and missing results separately. A spike in download_error or download_timeout suggests source availability, a content mismatch or connectivity. Check the pinned files and mirrors before updating any hashes. For startup_error or graphics_timeout, compare browser and device groups and reproduce the game in a browser.

[Speed Insights](https://vercel.com/ishans-projects-1c32dd24/world-index/speed-insights) samples 10% of eligible documents. It measures the page. Use world_result to assess the separate game startup time. Only the canonical production origin loads telemetry. The site excludes WebDriver, Do Not Track and Global Privacy Control. Page paths are normalized to the root. Group by title for a readable breakdown. Use the world ID to distinguish duplicate names. Custom events contain public catalog IDs and titles, fixed categories and booleans. Do not add search text, saved lists, raw exceptions or destination URLs.

## Responding to a failure

1. Check production in a normal browser. A blocked automated probe may indicate a firewall policy. Inspect [Firewall](https://vercel.com/ishans-projects-1c32dd24/world-index/firewall) before treating that as an outage. Review bot matches separately from actual denies. Avoid broad exemptions for CI.
2. For DNS, certificate or redirect issues, check the project's domain status before changing Spaceship records. For a missing analytics script, check Web Analytics is enabled and the current production deployment was created after enablement.
3. For a bad release, restore the last healthy production deployment in [Deployments](https://vercel.com/ishans-projects-1c32dd24/world-index/deployments) and revert the offending change on main. Rerun the checks. Dashboard firewall changes are independent of a deployment rollback.
4. For scanner traffic or unusual load, compare request paths, response codes and firewall actions. The deployment rejects common secret and CMS probes and write methods to static resources. Preserve read access and the Vercel collection endpoints. Review any new routes before adding forms or APIs.

Run `node tests/index.cjs`, `node tests/player.cjs` and `node tests/telemetry.cjs` before publishing changes. No credentials are needed for these tests.
