# How we check a world

Start with the creator’s name or handle and the launch URL. Look for a public record of that particular world. Use the info button beside a result to inspect it.

| Primary evidence | Worlds | What we checked |
| --- | ---: | --- |
| Project repository | 163 | Match the deployment to the project through GitHub Pages, a homepage, a README or the project title and publisher. |
| Creator post | 65 | Match the author and the project described or linked in the post. For some X links we used public copies indexed under the same status ID. |
| Creator showcase | 29 | Match the title, credited maker and launch site on an individual YC Astra Games or OpenAI Showcase page. |

We count each world once, in that order. There are 82 post links in total, including 17 worlds that also have repositories. These are credits for public projects. A handle can belong to a team, and we haven't authenticated every contributor's identity.

On December 25, 2026 we reviewed 577 previously listed entries. We kept 257 and removed 320 from the current catalog. We left out unconfirmed launches, intermediate pages, missing credits, mismatched projects and entries where only a directory, repost or unconfirmed lead was available. An omission does not imply that a game is private.

Roam Here, Slop Cities, arcade listings and other directories help with discovery. A directory alone cannot qualify a project. We keep the original paths, fragments and query strings because several games can share a host.

## Open source

The filter requires the project repository and a linked code license. Of 102 qualifying entries, 97 specify MIT, two Apache 2.0, two GPL 3.0 and one AGPL 3.0. Two authors state the license explicitly in a README. The others have a license file. An upstream package license, a package manifest alone or publicly readable code is insufficient. Check the project for additional terms on art, data, audio and services.

Run `node scripts/credits.cjs` to reproduce the counts and check the recorded links. The script checks the structure of the evidence. A reviewer still needs to read each source and confirm the match.

## Follow a credit

| World | Credit | Where to check |
| --- | --- | --- |
| Ride Around SF | Asadbek Noyibjonov | [Project](https://github.com/asadbekdev/ride-around-sf) · [Profile](https://github.com/asadbekdev) |
| Kōenji Station | Norio Shimizu | [Project](https://github.com/norio/tokyo-platform) · [Profile](https://github.com/norio) |
| Boris Bikes | Altan Tutar | [Project](https://github.com/terminum-labs/boris-bikes) · [Post](https://x.com/altantutar/status/2135851152570749261) |
| Sweep SF | Nicolas Grenié | [World](https://sweepsf.nicolas.dev/) · [Build notes](https://astra-games.ycombinator.com/g/sweep-sf-b9) |
| Second Melbourne | Bryce Adams and Oomba | [Studio credits](https://second.melbourne/credits.html) · [Codrops](https://tympanus.net/codrops/discover/second-melbourne/) |

## Availability and usage

We haven't played every world. The source check and usage snapshot are dated. A launch site can change or go offline. Published controls and reports supply device information for 77 worlds. A development tool credit does not establish that a world runs a learned model.

[Neon Gamewall](https://neongamewall.com/) counts arcade clicks. [VibeGameBox](https://vibegamebox.com/) counts plays and players separately. For each figure, follow the provider link in the details panel. World Index has no visitor tracking or server-side bookmark storage.

[Send a correction](https://github.com/IshanGoyal/world-index/issues/new) with the listing, the change and a public source.
