# Tab Tourist

[Start a random trip](https://tabtourist.com/#play) · [Browse playable worlds](https://tabtourist.com/#directory) · [Device checks](review/tour-quality.md)

The December 28 review cleared 65 desktop worlds and 66 touch worlds, 77 distinct destinations in all. The directory follows the device shuffle. Switching between X views and Trending 24h keeps the same worlds and filters. A review may expire or a host may go offline.

The homepage opens on a rotating globe. Tap a city pin to start its only playable world or choose among multiple games. A play icon opens a world here. An arrow opens the creator’s site in a new tab. Choose **List** to search or **Tab** to start a trip. **Next world** and **Tab** draw uniformly from all unseen eligible worlds. A browser with local storage remembers each device’s progress across reloads. **Shift+Tab** retraces the trip. **List** or **Escape** returns to your search. **Resume tour** returns to the running game. If a creator handles Tab internally, use **Next world**. Creator games run in isolated frames. The directory keeps the original link available.

The [source index](https://tabtourist.com/catalog.html) retains 473 catalog listings for review, including sites that cannot run inside the player. Some approved games come from separately reviewed creator submissions. The [inventory](review/coverage-20261227.csv) reconciles both sets.

## Find a world from the part you remember

Try [Golden Gate Bridge](https://tabtourist.com/catalog.html#q=Golden+Gate+Bridge). Road Zipper puts you in a truck on the bridge. Bay Pilot puts you in a cargo ship underneath it. Ride Around SF gives you a scooter and the rest of the city.

## What gets listed

Each world has a creator credit and a public link to the project. The December 28, 2026 UTC index includes 211 worlds with project repositories, 230 more with creator posts and 32 more with project showcases. We dropped 320 entries from the first version after tightening the evidence and launch requirements.

In the detailed index, click a title to open the world in another tab. Select a creator’s name to inspect the source, controls and measurements. The **Open source** filter shows 125 worlds with a documented code license. The license may cover only the code.

## Find a world

- Type [london biek](https://tabtourist.com/catalog.html#q=london+biek). Best match finds Boris Bikes and shows the spelling correction.
- Try [Koenji](https://tabtourist.com/catalog.html#q=Koenji), [東京](https://tabtourist.com/catalog.html#q=%E6%9D%B1%E4%BA%AC) or [Jared Friedman](https://tabtourist.com/catalog.html#q=Jared+Friedman). Paste the URL of a game, a project repository or a creator post to find the listing.
- Press `/` to focus search. Press Enter to open the first result. Copy the address to share a query, sort order and filters. The player's Share button copies a direct link like [Night Patrol](https://tabtourist.com/night-patrol) or opens the device’s share sheet.
- Choose the sparkle beside Open source to filter by model. The [181 credited worlds](https://tabtourist.com/catalog.html#model=known) name Claude, GPT, Gemini or a combination in the project records. A dash in Model means the model family is unknown.

[Search](src/search.js) builds a small inverted index in the browser. It gives more weight to names and places than descriptions, expands the last word as you type and tries bounded spelling corrections when nothing matches. The design draws on [Boil the Ocean’s search](https://github.com/IshanGoyal/bto/blob/7bdbbcca9ced75926cba8143cda0891497e124b0/server/search.ts) and [turbopuffer’s full-text search](https://turbopuffer.com/docs/fts). It needs no search server or model.

## Trending on Tab Tourist

**X views** ranks lifetime impressions on a verified creator post. Choose **X views in 24h** for measured growth. Worlds without a daily reading follow the ranked results, with lifetime figures labeled “total” when available. **Trending 24h** ranks opens on Tab Tourist over the latest complete 24 hours. A dash means no measurement is available. Zero is a measured result.

## Compare like with like

[Most visited](https://tabtourist.com/catalog.html) ranks total arcade clicks. [Trending](https://tabtourist.com/catalog.html#rank=trending) ranks clicks on December 25 through the time of collection. Both use a dated snapshot. The two measures can show different things. Sete Colinas had 5,739 total clicks and 62 that day. Muterin Jakarta had 358 total and 181 that day.

Neon Gamewall reports arcade clicks for 24 entries. VibeGameBox reports plays for seven. Only two have both. Select World, Place, Model or Visits to sort the whole directory. Select the same heading again to reverse the order. A dash means the source supplied no measurement. Zero means it reported zero.

## Run it

Open [catalog.html](catalog.html) to search offline. For live play, serve this directory with `python3 -m http.server 8000 --bind 127.0.0.1` and open [localhost](http://localhost:8000/). You need WebGL and an internet connection to fetch the games.

Run `node tests/index.cjs` and `node tests/player.cjs` with Node 22 or later for the catalog, search, interface and player tests. Use the [browser walkthrough](tests/README.md) to check the live site.

[Add a world or correct a listing](CONTRIBUTING.md). Creators and publishers retain rights to their worlds and screenshots.
