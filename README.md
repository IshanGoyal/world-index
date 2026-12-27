# Tab Tourist

[Browse 450 worlds](https://tabtourist.com/catalog.html) · [Open source](https://tabtourist.com/catalog.html#open=1) · [How we check sources](SOURCES.md)

[See the 193 latest listings](https://tabtourist.com/#new) · [Play the tour](https://tabtourist.com/#play). The initial December 27 UTC review covered 113 in-page titles, with five pinned games and 108 creator titles. The review covers 40 destinations in Worlds and 73 titles in [Arcade](https://tabtourist.com/#arcade). Two Arcade sites are temporarily unavailable. Boston Drive and 4 more creator games joined after scoring. There are now 116 available in-page titles. Of the reviewed titles, 13 destinations enter the desktop shuffle and 12 enter the touch shuffle. [Review the scores](https://github.com/IshanGoyal/world-index/blob/main/review/tour-quality.md). The detailed catalog and the in-player roster overlap. The tour also includes independently reviewed creator games that have no separate entry in the detailed index. The live count changes as reviews expire or games become unavailable. The browser cycles through the available starters before repeating one. A shared world link always opens that destination.

[Explore the map](https://tabtourist.com/#map). The two biggest clusters are [San Francisco](https://tabtourist.com/#map=san-francisco) with 15 worlds and [New York City](https://tabtourist.com/#map=new-york-city) with 12. Pick any dot or place to see its games. Search and filters update the map too.

The homepage opens a game immediately. Press **Tab** or **Next world** to travel and **Shift+Tab** to retrace your visits. Switching games starts a fresh session. Press **Escape** or choose the mascot to search, filter and view your passport. **Resume** returns to the same running game.

The directory shows **In the shuffle** first. Automatic trips require a passing editorial review and a confirmed interaction on that device. You can still pick other reviewed games from the directory. Creator games run in sandboxed frames and connect directly to their hosts. Choose **Controls** for instructions, retry and the original link. If a game captures Tab, use **Next world**. Only local games confirm startup and earn passport stamps. A diagonal arrow opens the original site separately. The directory’s **Random** link opens a featured original in a new tab without repeating a pick until you cycle through the catalog.

[Map, source filters and rankings](https://tabtourist.com/catalog.html#map) remain available in the detailed index.

## Find a world from the part you remember

Try [Golden Gate Bridge](https://tabtourist.com/catalog.html#q=Golden+Gate+Bridge). Road Zipper puts you in a truck on the bridge. Bay Pilot puts you in a cargo ship underneath it. Ride Around SF gives you a scooter and the rest of the city.

## What gets listed

Each world has a creator credit and a public link to the project. The December 27, 2026 UTC index includes 207 worlds with project repositories, 211 more with creator posts and 32 more with project showcases. We dropped 320 entries from the first version after tightening the evidence and launch requirements.

In the detailed index, click a title to open the world in another tab. Select a creator’s name to inspect the source, controls and measurements. The **Open source** filter shows 121 worlds with a documented code license. The license may cover only the code.

## Find a world

- Type [london biek](https://tabtourist.com/catalog.html#q=london+biek). Best match finds Boris Bikes and shows the spelling correction.
- Try [Koenji](https://tabtourist.com/catalog.html#q=Koenji), [東京](https://tabtourist.com/catalog.html#q=%E6%9D%B1%E4%BA%AC) or [Jared Friedman](https://tabtourist.com/catalog.html#q=Jared+Friedman). Paste the URL of a game, a project repository or a creator post to find the listing.
- Press `/` to focus search. Press Enter to open the first result. Copy the address to share a query, sort order and filters. The player's Share button copies a direct link like [Night Patrol](https://tabtourist.com/night-patrol) or opens the device’s share sheet.
- Choose the sparkle beside Open source to filter by model. The [174 credited worlds](https://tabtourist.com/catalog.html#model=known) name Claude, GPT, Gemini or a combination in the project records. A dash in Model means the model family is unknown.

[Search](src/search.js) builds a small inverted index in the browser. It gives more weight to names and places than descriptions, expands the last word as you type and tries bounded spelling corrections when nothing matches. The design draws on [Boil the Ocean’s search](https://github.com/IshanGoyal/bto/blob/7bdbbcca9ced75926cba8143cda0891497e124b0/server/search.ts) and [turbopuffer’s full-text search](https://turbopuffer.com/docs/fts). It needs no search server or model.

## Compare like with like

[Most visited](https://tabtourist.com/catalog.html) ranks total arcade clicks. [Trending](https://tabtourist.com/catalog.html#rank=trending) ranks clicks on December 25 through the time of collection. Both use a dated snapshot. The two measures can show different things. Sete Colinas had 5,739 total clicks and 62 that day. Muterin Jakarta had 358 total and 181 that day.

Neon Gamewall reports arcade clicks for 24 entries. VibeGameBox reports plays for seven. Only two have both. Select World, Place, Model or Visits to sort the whole directory. Select the same heading again to reverse the order. A dash means the source supplied no measurement. Zero means it reported zero.

## Run it

Open [catalog.html](catalog.html) to search offline. For live play, serve this directory with `python3 -m http.server 8000 --bind 127.0.0.1` and open [localhost](http://localhost:8000/). You need WebGL and an internet connection to fetch the games.

Run `node tests/index.cjs` and `node tests/player.cjs` with Node 22 or later for the catalog, search, interface and player tests. Use the [browser walkthrough](tests/README.md) to check the live site.

[Add a world or correct a listing](CONTRIBUTING.md). Creators and publishers retain rights to their worlds and screenshots.
