# World Index

[Open World Index](https://world-index-seven.vercel.app/) · [Search the Golden Gate Bridge](https://world-index-seven.vercel.app/#q=Golden+Gate+Bridge)

Find a browser world by place, check the controls and play it.

You remember a game where you drove a truck across the Golden Gate Bridge. You don't remember its name. Search for the bridge. **Road Zipper** lets you steer with a finger or the arrow keys. **Bay Pilot** takes you under the same bridge in a cargo ship. On a phone, you get five shorter missions.

## What the numbers mean

The December 25, 2026 snapshot lists **577 worlds**. We found device information for 197. Neon Gamewall reports clicks for 55. VibeGameBox reports plays for 22. Only five have both. Combining them would count different things and leave 505 worlds with no data.

Pick a measure to sort by. A dash means the source supplied no measurement. Zero means it reported zero. Open any title to check the sources. The three featured worlds are editorial picks.

## Who built these worlds?

574 listings name a creator, team or handle. Open a title for its sources. Search for [Jared Friedman](https://world-index-seven.vercel.app/#q=Jared+Friedman) to see six examples.

[How we check credits](SOURCES.md) covers the three missing names, uncertain links and a reproducible count.

## Run it

Open [index.html](index.html) in a browser. No install, account or server required. Search works offline. Playing a world opens the creator's site.

Run `node tests/index.cjs` with Node 22 or later. For the live checks, follow the [browser walkthrough](tests/README.md).

| File | What to change |
| --- | --- |
| [data/catalog.js](data/catalog.js) | Listings, aliases, dates and sources |
| [src/engine.js](src/engine.js) | Search, filters and ranking rules |
| [src/app.js](src/app.js) | Views, shareable searches and local bookmarks |
| [src/style.css](src/style.css) | Layout and responsive breakpoints |

[Add a world or correct a listing](CONTRIBUTING.md). Creators and publishers retain rights to their worlds and screenshots.
