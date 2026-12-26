# Tab Tourist

[Browse 257 worlds](https://world-index-seven.vercel.app/) · [Open source](https://world-index-seven.vercel.app/#open=1) · [How we check sources](SOURCES.md)

[Play the tour](https://tabtourist.com/#play). Your first stop is random. If you just left a world, the next tour in this tab starts somewhere else.

[Explore the map](https://tabtourist.com/#map). The two biggest clusters are [San Francisco](https://tabtourist.com/#map=san-francisco) with 14 worlds and [New York City](https://tabtourist.com/#map=new-york-city) with 9. Pick any dot or place to see its games. Search and filters update the map too.

Press **Tab** on arrival or tap **Play tour**. Each press takes you to the next game in the same browser tab. **Esc** returns to the index. Leaving a game resets it. On a phone, tap **Next**. A keyboard works best for the simulators.

Five worlds support live play. [See the games, creators and licenses](TOUR.md). The arrows and swipes on the front page browse 32 previews. **Open world** and the index links open the creator’s site in a separate tab.

## Find a world from the part you remember

Try [Golden Gate Bridge](https://world-index-seven.vercel.app/#q=Golden+Gate+Bridge). Road Zipper puts you in a truck on the bridge. Bay Pilot puts you in a cargo ship underneath it. Ride Around SF gives you a scooter and the rest of the city.

## What gets listed

Each world has a creator credit and a public link to the project. The December 25, 2026 index includes 163 worlds with project repositories, 65 more with creator posts and 29 more with project showcases. We dropped 320 entries from the first version after tightening the evidence and launch requirements.

Click a title to open the world in another tab. Click the info button to inspect the source, controls and measurements. The **Open source** filter shows 102 worlds with a documented code license. The license may cover only the code.

## Find a world

- Type [london biek](https://world-index-seven.vercel.app/#q=london+biek). Best match finds Boris Bikes and shows the spelling correction.
- Try [Koenji](https://world-index-seven.vercel.app/#q=Koenji), [東京](https://world-index-seven.vercel.app/#q=%E6%9D%B1%E4%BA%AC) or [Jared Friedman](https://world-index-seven.vercel.app/#q=Jared+Friedman). Paste the URL of a game, a project repository or a creator post to find the listing.
- Press `/` to focus search. Press Enter to open the first result. Copy the address to share a query and its Open source setting. Saved items stay in your browser.

[Search](src/search.js) builds a small inverted index in the browser. It gives more weight to names and places than descriptions, expands the last word as you type and tries bounded spelling corrections when nothing matches. The design draws on [Boil the Ocean’s search](https://github.com/IshanGoyal/bto/blob/7bdbbcca9ced75926cba8143cda0891497e124b0/server/search.ts) and [turbopuffer’s full-text search](https://turbopuffer.com/docs/fts). It needs no search server or model.

## Compare like with like

[Most visited](https://world-index-seven.vercel.app/) ranks total arcade clicks. [Trending](https://world-index-seven.vercel.app/#rank=trending) ranks clicks on December 25 through the time of collection. Both use a dated snapshot. The two measures can show different things. Sete Colinas had 5,739 total clicks and 62 that day. Muterin Jakarta had 358 total and 181 that day.

Neon Gamewall reports arcade clicks for 24 entries. VibeGameBox reports plays for seven. Only two have both. Open Filters for other sorts. A dash means the source supplied no measurement. Zero means it reported zero.

## Run it

Open [index.html](index.html) to search offline. For live play, serve this directory with `python3 -m http.server 8000 --bind 127.0.0.1` and open [localhost](http://localhost:8000/). You need WebGL and an internet connection to fetch the games.

Run `node tests/index.cjs` and `node tests/player.cjs` with Node 22 or later for the catalog, search, interface and player tests. Use the [browser walkthrough](tests/README.md) to check the live site.

[Add a world or correct a listing](CONTRIBUTING.md). Creators and publishers retain rights to their worlds and screenshots.
