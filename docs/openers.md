# Random travel

The [reviewed tour](../review/tour-quality.md) is filtered by current approvals, delivery route, primary pointer, availability and session failures. Each remaining unvisited world has the same chance on every draw. The first five follow exactly the same rule as all other stops. There are no preferred worlds, genres or creators.

Random, Tab, Next world and the direct play route share a lap. A reservation never counts as a visit. The homepage may preconnect to one eligible origin. On arrival the browser stores just the visited IDs and last arrival in a separate local key for each device profile. If storage is unavailable, the page keeps its current lap in memory. Back retraces actual visits. Explicit shares can open outside the shuffle and never grant eligibility.

Run `node scripts/tour-quality.cjs` and `node scripts/check.cjs` after updating device evidence. The [cover test](../tests/art.cjs) checks each selected destination against the reviewed local art. The release browser fixtures check the production roster separately from full-catalog stress tests.
