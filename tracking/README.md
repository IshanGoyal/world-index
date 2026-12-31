# X view rankings

Each directory row uses the public view count of one verified X post. Two worlds can share a post. Missing posts and unreadable counts do not count as zero.

**Trending 24h** in the directory counts opens on Tab Tourist. The [public aggregate](https://tabtourist.com/api/trending) covers the 24 hours ending at the specified UTC hour. A world absent from a complete, fresh window has zero recorded opens. After three hours without a new window, the directory marks the counts unavailable. The X measurements below power the separate **X views** control.

## Grok Bot

Use the owner's private setup instructions for enrollment. The web app has no setup page. The expiring pairing code allows an initial authenticated target read until a writer is paired. After pairing, use the writer token for all reads and submissions, including status and discovery. Send credentials only in the Authorization header. Schedule one daily run at 23:21 UTC after a real test succeeds.

The authenticated manifest deduplicates active posts. In this manifest, the trending group means positive measured X growth, Shuffle covers either device, Tab friendly covers both, and nonplayable means outside the shuffle. Groups overlap. Smaller batches repeat on paired UTC days before rotating through each group. This does not affect the random player order.

The production-only writer uses TOURIST_GROK_KEY and a private Blob store. A one-time pairing binds one writer. POST accepts a batch of post IDs, exact integer views and UTC observation times. The server derives all labels and changes. Conditional writes keep roughly two days of readings and the last known total for each active post. These batches never write to GitHub. A newer total may have an older, still-valid change with its own dayAt timestamp. Failed storage reads leave the daily feed available.

## Daily fallback

[Refresh X views](https://github.com/IshanGoyal/world-index/actions/workflows/x-views.yml) runs from main every day at 23:36 UTC. A push with reviewed imports only syncs the rankings file. It makes no post lookups. The scheduled run aligns off-schedule baselines and prioritizes comparisons nearing expiry. Use **Run workflow** on main to recover after a failed collection. The workflow uses its own GitHub token only for repository operations. The daily job skips retired posts and posts with a published reading in the last 30 minutes. It still checks remaining posts through FxTwitter without account cookies. A rate limit stops collection and a partial run retains previously known totals.

The collector starts requests at least 650 ms apart and allows up to four in flight. It stops starting requests after 25 minutes, on a rate limit or after eight consecutive failures. It finishes outstanding requests before publishing. The GitHub job has a 30-minute limit. The run log distinguishes failed lookups (`unavailable`) from posts the collector never reached (`unattempted`) and gives the reason for an early stop.

The writer updates only [views.json](https://github.com/IshanGoyal/world-index/blob/x-views/views.json) on the x-views branch. Its Git history preserves previous readings. The branch is excluded from Vercel deployments. [The public endpoint](https://tabtourist.com/api/x-views) validates and caches the file. The directory polls for updates and keeps its last readings during outages. New visitors can fall back to the snapshot bundled with the release.

**X views in 24h** ranks new impressions in the 24 hours ending at the latest valid comparison. Older posts need two observations of the same post 24 hours apart, with a 30-minute tolerance for scheduling and batch timing. Repeated counts give a measured zero. A decrease, missed comparison, or comparison older than 24.5 hours leaves the daily field empty.

For a post published during that 24-hour window, all views measured at the observation fall inside the window. The endpoint and bundled fallback use the X post ID to verify publication time and count the observed views since publication. The stored observations stay unchanged. Untimed exports never qualify. Worlds without a daily change appear unranked below measured results, with available lifetime X totals labeled separately.

## Adding coverage

For a missing link, verify the original creator and the playable URL or the creator's project announcement against the official project page. Add the world ID and canonical X status URL to verified-posts.json via review. A different post ID starts a new comparison. A profile, repost, or third-party roundup cannot establish a count.

The public export also indexes verified creator handles and post URLs. Keep other confirmed creator links in `reference-posts.json` when a post has no public count or a different post already supplies the ranking. These links can be used for attribution and search. The collector continues tracking one post per world. Do not combine their counts or copy a zero into an unknown field.

The [December 28 creator check](https://github.com/IshanGoyal/world-index/actions/runs/52420173387) matched 23 posts. Eighteen matched existing ranking posts, Vancouver in Code and SP13KTRA had alternate posts, and City Tour, Linjat and Tap Tap Tap had no public view counts. Light & Matter, Backroom Center and Ravine received newer readings of their existing posts. The [launch checks](https://github.com/IshanGoyal/world-index/actions/runs/52420173294) are independent of this attribution review.

For a local preview, run the following from the repository root. Keep the local inbox between runs. Back up a checked-in snapshot before replacing it with local results.

```sh
node scripts/x-snapshot.cjs
python3 scripts/refresh-x.py
node scripts/x-snapshot.cjs
node --test tests/x-snapshot.cjs
```

Local Grok or FxTwitter exports in tracking/inbox/*.jsonl can supply world_id, post_url, observed_at (ISO 8601 with a time zone), and views (nonnegative integer). The December 26 export and the Grok readings from approximately 02:00 UTC on December 29 have no exact observation timestamps. Their totals in baseline.json never contribute to a 24-hour difference. Subsequent timed readings of these posts are eligible. The latter readings cover CosmoMap (6), Porto Ride (7) and Slop Barcelona (17). Barcelona’s second post (137) is a searchable reference only. City Tour has a verified link but no public count. The local export files are excluded from version control. Only public post IDs, timestamps, totals and changes are needed in production.

## Repository interest

The [December 28 snapshot](github-stars-20261228.json) records GitHub stars for 88 directly linked, non-fork repositories among the 112 listings still missing a confirmed creator post. 24 had at least one star. A missing record means no usable measurement. Stars are a separate research signal and never enter X totals, Trending or tour eligibility.
