# Gameplay review, December 27, 2026

[Open the 368-world report](gameplay-audit-20261227.csv). It covers the listings missing previews at the start of this review. Each row retains the exact launch URL and the two device results. The image credits are also in the [player credits](../play/README.md).

| Launch | Listings | Desktop verified | Touch verified | Both | Previews |
|---|---:|---:|---:|---:|---:|
| In page | 11 | 11 | 7 | 7 | 11 |
| Creator sites | 353 | 42 | 24 | 14 | 205 |
| Including held listings | 368 | 53 | 31 | 21 | 216 |

Of the original 368 listings, 21 responded on both profiles, 32 on desktop only in this review and 10 on touch only. We could not verify either profile for 301 other listings, with four more on hold. A single positive result leaves the other profile unverified.

The directory received 71 in-game captures and 145 published screenshots. We left 152 listings without art when the available material showed a menu, an error, a title card or no clear game view. These remain text listings.

## Listings still missing a preview

Counts below use the first matching reason across either profile. A probe limitation does not establish that the game is broken.

| First matching reason | Listings |
|---|---:|
| Host on hold | 4 |
| Account or form guard | 36 |
| Host, navigation or graphics error | 16 |
| Unfinished capture, loading screen or no detectable scene | 55 |
| Other cases, including menus and unclear scenes | 41 |

## How to read the results

- Verified requires a visible response in play or a current approved in-page device review. Existing approvals apply only to their approved launch path. The report includes evidence from that path when the standalone probe was inconclusive.
- There are 22 new touch labels on external listings with a positive input check. Existing limits are preserved, including the one on Ride Around Cambridge. No new in-page approvals or shuffle placements are inferred from the results.
- The desktop probe used keyboard input in Chrome. Mobile used Chrome with touch emulation, a mobile user agent and touch events. These runs do not certify physical devices or iOS Safari.
- Idle and after values are changed pixels per thousand in the central part of the scene. The reviewer compares two idle frames with the input frames. A changing scene alone, a page load, an image, a menu transition and a scrolling page do not establish playability.
- Unverified means we could not establish control response. A game may still work in a normal browser. Probes use a restricted, anonymous session, no account credentials and no multiplayer sockets. A form, unsupported graphics, slow rendering or a blocked asset can prevent testing.
- On hold means a listing was unavailable in Tab Tourist. Device results do not override holds, curation, mirror requirements, content advisories or iframe permissions.
- Check IDs identify GitHub Actions jobs in this repository. A 40-character image ID identifies the original image blob in the linked repository. Desktop and mobile observations may come from separate jobs. The first sweep used [the two-device probe](https://github.com/IshanGoyal/world-index/actions/runs/52156231827). The second pass used isolated workers and direct creator launch options. A third pass used game-specific starts for 40 worlds. [Targeted follow-up](https://github.com/IshanGoyal/world-index/actions/runs/52162421139) addressed 30 unresolved previews, including localized buttons, long loads and missing fonts. Raw diagnostics are temporary. This report preserves the observations and decisions.
