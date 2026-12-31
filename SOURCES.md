# How we check a world

Start with the creator’s name or handle and the launch URL. Look for a public record of that particular world. Use the info button beside a result to inspect it.

| Primary evidence | Worlds | What we checked |
| --- | ---: | --- |
| Project repository | 254 | Match the deployment to the project through GitHub Pages, a homepage, a README or the project title and publisher. |
| Creator post | 359 | Match the author and the project described or linked in the post. For some X links we used public copies indexed under the same status ID. |
| Creator showcase | 47 | Match the title, credited maker and launch site on an individual YC Astra Games, OpenAI Showcase or creator page. |
| Roam Here listing | 465 | Match a checked launch against a specific revision of its public record. Show the listed byline or mark it unlisted. |

This table counts each of the 1,125 base listings once. The public index also includes 22 creator submissions with separate review records. Of the 659 listings with a primary post link, 88 also have repositories. These are credits for public projects. A handle can belong to a team, and we haven't authenticated every contributor's identity.

On December 25, 2026 we reviewed 577 previously listed entries. We kept 257 and removed 320 from the current catalog. We left out unconfirmed launches, intermediate pages, missing credits, mismatched projects and entries where only a directory, repost or unconfirmed lead was available. An omission does not imply that a game is private.

On December 28 UTC, we matched ten new launches to creator posts, including [Nashta Knockout](https://x.com/snktcodes/status/2137209697837134271) by snktcodes. The Intertidal and Hokkaido Snow Rush repositories also link to MIT code licenses. See the [device checks](docs/creator-review.md#december-28-intake).

On December 27 UTC, we reviewed 272 submitted links. We matched 72 existing worlds and added 170 new listings. The remainder needed more evidence, failed to launch or fell outside the catalog. The original usage snapshot stays dated December 25. A frame check records what loaded in a test browser. Play here requires a separate review of the controls and audience evidence.

A follow-up on December 27 UTC added 12 distinct destinations and brought Sunwind into the detailed index under its original player ID. Search also accepts Egret Harbor for Egret Pier 071 and Neon street shooter for Blackout District. The source posts remain separate from the usage rankings.

A second December 27 batch added ten distinct projects. The Kansas City timeline opens The Ewing Marion Kauffman Story. Super Mario 3D is a search alias for the creator’s Super Dario: The Crown Conduit. Post counts are separate from player and visit totals.

The December 27 Lima batch added twelve creator posts, including GARÚA by Adam Rosler. Copenhagen by bike uses the final path with a trailing slash. Sammed Shikharji retains its version selector.

[Ravine](https://github.com/diffusionstudio/procedural-webgpu-vegitation) credits Konstantin Paulus. Its repository links the submitted deployment and documents the desktop controls.

The December 27 additions include HD-2D Rendering Lab, The Lights of Ventosa and UC Simulator. The lab credits kumi0708 through the matching repository. BeyondTheBoxCN shared the project. A campus session used Solo and did not join a public room.

The [Roam Here snapshot](https://github.com/ivo/roamhere/tree/8a5e5e1e3447b1cc7fba3300d5a2d87852f3a306) supplies CC0 directory data and descriptions. We use place points and omit administrative boundaries. Original games and artwork remain subject to their own terms. The [crosswalk](review/roam-here.json) associates 724 listings with distinct catalog IDs. Each new listing links to the matching source file. A directory record alone cannot qualify a world for the player, a license badge or creator verification. We keep the original paths, fragments and query strings because several games can share a host.

## Open source

The filter requires the project repository and a linked code license. Of 127 qualifying entries, 121 specify MIT, three Apache 2.0, two GPL 3.0 and one AGPL 3.0. Two authors state the license explicitly in a README. The others have a license file. An upstream package license, a package manifest alone or publicly readable code is insufficient. Check the project for additional terms on art, data, audio and services.

Run `node scripts/credits.cjs` to reproduce the counts and check the recorded links. The script checks the structure of the evidence. A reviewer still needs to read each source and confirm the match.

## Model credits

The model filter uses explicit build credits from project sources or a matching published record, including [Roam Here](https://github.com/ivo/roamhere/tree/8a5e5e1e3447b1cc7fba3300d5a2d87852f3a306/worlds), the [Astra collection](https://github.com/momozi1996/awesome-gpt-6.3-astra-games/blob/bf5611b17b6e380af9d8baa4369f6f1494493fb6/games.yaml) and the [Fable collection](https://github.com/fengyiqicoder/awesome-fable-5.2/blob/c2e9a245b002454aec45f6a9d781fc81af692f59/all/3d-worlds.md). Match the exact project and keep a link to its credit. For family filters, group documented development with Codex or ChatGPT under GPT, Claude Code under Claude and Grok Build under Grok. Show the tool by name if its specific model is unknown. A creator’s launch post, build notes, or a merged project change can supply that evidence. A host name, generic agent instructions, a branch name alone, an automated review, a visual resemblance or an AI feature in the game cannot establish a build credit. Check that a fork’s credited work belongs to the listed project. For repository credits, check the commit description and co-author lines against the work on that game. Link the specific changes that name the model. Skip edits confined to promotion, documentation or release housekeeping. An explicit credit for generating the environment also qualifies. Mark an asset or world data credit with `modelCredit: "content"` and describe the contribution in `modelNote`. Use `modelCredit: "reported"` for an attribution supported only by a secondary source. When different credits have different scopes, use an object keyed by the full model names and link each source. Neither a runtime integration nor a preview tag is enough to infer a family. A model credit has no effect on in-page play or shuffle eligibility.

## Follow a credit

| World | Credit | Where to check |
| --- | --- | --- |
| Ride Around SF | Asadbek Noyibjonov | [Project](https://github.com/asadbekdev/ride-around-sf) · [Profile](https://github.com/asadbekdev) |
| Kōenji Station | Norio Shimizu | [Project](https://github.com/norio/tokyo-platform) · [Profile](https://github.com/norio) |
| Boris Bikes | Altan Tutar | [Project](https://github.com/terminum-labs/boris-bikes) · [Post](https://x.com/altantutar/status/2135851152570749261) |
| Sweep SF | Nicolas Grenié | [World](https://sweepsf.nicolas.dev/) · [Build notes](https://astra-games.ycombinator.com/g/sweep-sf-b9) |
| Second Melbourne | Bryce Adams and Oomba | [Studio credits](https://second.melbourne/credits.html) · [Codrops](https://tympanus.net/codrops/discover/second-melbourne/) |

## Availability and usage

We haven't played every world. The source check and usage snapshot are dated. A launch site can change or go offline. Published controls and reports supply device information for 159 worlds. A development tool credit does not establish that a world runs a learned model.

[Neon Gamewall](https://neongamewall.com/) counts arcade clicks. [VibeGameBox](https://vibegamebox.com/) counts plays and players separately. For each figure, follow the provider link in the details panel. These figures come from the source platforms. Tab Tourist separately uses Vercel to measure visits, search result counts, world opens, game startup outcomes and sampled page performance. We exclude search text and saved lists from our analytics. Bookmarks stay in your browser. See [the event definitions](OPERATIONS.md#reading-the-data).

[Send a correction](https://github.com/IshanGoyal/world-index/issues/new) with the listing, the change and a public source.

## What the map counts

Each listing counts once at its primary setting. We use [catalog coordinates](data/catalog.js) and [approximate place centers](src/places.js) for named locations. Multiple neighborhoods in one city share a pin. Oakland and San Francisco have separate counts. Aliases such as New York and New York City count together. We leave fictional, ambiguous and broadly regional settings in the unmapped list.

Warmer dots indicate more worlds in a place. Glows overlap when places are close. Select a dot or check the list for an exact count. The map uses no visitor locations, geocoding service or external tile requests.

The [outline](assets/continents.svg) uses the public domain [Natural Earth 1:110 million country polygons](https://github.com/nvkelso/natural-earth-vector/blob/ca96624a56bd078437bca8184e78163e5039ad19/geojson/ne_110m_admin_0_countries.geojson). Coordinates are rounded to a tenth of a degree on an equirectangular map from 84° N to 62° S.
