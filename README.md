# Tab Tourist

[Start a random trip](https://tabtourist.com/#play) · [Browse all worlds](https://tabtourist.com/#directory) · [Device checks](review/tour-quality.md)

The December 31 review cleared 286 desktop games and 257 games on emulated touch for in-page play. Shuffle includes 168 desktop games and 145 touch games, 185 distinct destinations in all. List, search and filters cover the full public catalog on every device. Random, Next and Tab use the smaller Shuffle pool. Switching between X views and Trending 24h keeps the same worlds and filters. A review may expire or a host may go offline.

The homepage opens on a rotating globe. Tap a city pin to start its only playable world or choose among multiple games. The first five results keep their ranking. Scroll to find every other game playable here on this device. A play icon opens a world here. An arrow opens the creator’s site in a new tab. Choose **List** to search or **Tab** to start a trip. On desktop, Globe and List show the total number of indexed worlds beside **Random**. On smaller screens, use the shuffle icon for **Random**. **Random**, **Next world** and **Tab** draw from unseen worlds eligible on this device.

A browser with local storage remembers each device’s progress across reloads. **Shift+Tab** retraces the trip. During play, press **Escape** to return to your search or choose the Tab Tourist logo to open the globe. **Resume tour** returns to the running game. If a creator handles Tab internally, use **Next world**. Creator games run in isolated frames. The directory keeps the original link available.

The [public index](https://tabtourist.com/catalog.html) lists **1,147 worlds**, including 22 additional creator submissions. Of those, 300 support in-page play on at least one device, 845 open on the creator’s site and two are temporarily unavailable. See the [December 27 inventory](review/coverage-20261227.csv) for the earlier breakdown.

## Find a world from the part you remember

Try [Golden Gate Bridge](https://tabtourist.com/catalog.html#q=Golden+Gate+Bridge). Road Zipper puts you in a truck on the bridge. Bay Pilot puts you in a cargo ship underneath it. Ride Around SF gives you a scooter and the rest of the city.

## What gets listed

Each entry links to a particular project. The base catalog has 660 listings supported by first-party sources and 465 additional listings from [Roam Here](https://github.com/ivo/roamhere). Of those 465, 17 have no named creator. The directory source appears in their credits. Only separate in-page control reviews qualify a world for shuffle. We dropped 320 entries from the first version after tightening the evidence and launch requirements.

In the detailed index, click a title to open the world in another tab. Select a creator’s name to inspect the source, controls and measurements. The **Open source** filter shows 127 worlds with a documented code license. The license may cover only the code.

## Find a world

- Type [london biek](https://tabtourist.com/catalog.html#q=london+biek). Best match finds Boris Bikes and shows the spelling correction.
- Try [Koenji](https://tabtourist.com/catalog.html#q=Koenji), [東京](https://tabtourist.com/catalog.html#q=%E6%9D%B1%E4%BA%AC) or [Jared Friedman](https://tabtourist.com/catalog.html#q=Jared+Friedman). Paste the URL of a game, a project repository or a creator post to find the listing.
- Press `/` to focus search. Press Enter to open the first result. Copy the address to share a query, sort order and filters. The player's Share button copies a direct link like [Night Patrol](https://tabtourist.com/night-patrol) or opens the device’s share sheet.
- In List, **Built with** shows **Any model** and up to three model families with the most matches. Any model includes worlds with no named model. Each world counts once per family it credits.
- In the detailed index, [Model or tool](https://tabtourist.com/catalog.html#model=known) shows projects with a build credit. Claude Code counts under Claude. Codex and ChatGPT count under GPT. Grok Build counts under Grok. Where only a tool is known, the listing shows its name. Choose a creator to see the source. A dash means no model family was identified. “Content only” marks credits for assets or world data. “Reported” marks a third-party attribution.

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
