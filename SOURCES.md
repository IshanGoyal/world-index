# Where the entries come from

We combined 661 records into 577 listings on December 25, 2026. We matched launch URLs after normalizing hosts and trailing slashes. We kept paths, query strings and fragments because one site can host several worlds. Four known aliases, including two addresses for Bike Around NYC, point to the same entries.

Sources include [Roam Here](https://roamhere.org/), [YC Astra Games](https://astra-games.ycombinator.com/), [Slop Cities](https://github.com/zz85/slop-cities), [Instant Cities](https://instantcities.net/en/), [OpenAI Showcase](https://developers.openai.com/showcase/), arcade listings, public posts and project repositories.

## Follow a credit

| World | Credit | Where to check |
| --- | --- | --- |
| Ride Around SF | Asadbek Noyibjonov | [Project](https://github.com/asadbekdev/ride-around-sf) · [Profile](https://github.com/asadbekdev) |
| Kōenji Station | Norio Shimizu | [Project](https://github.com/norio/tokyo-platform) · [Profile](https://github.com/norio) |
| Boris Bikes | Altan Tutar | [Project](https://github.com/terminum-labs/boris-bikes) · [Post](https://x.com/altantutar/status/2135851152570749261) |
| Sweep SF | Nicolas Grenié | [World](https://sweepsf.nicolas.dev/) · [Build notes](https://astra-games.ycombinator.com/g/sweep-sf-b9) |
| Second Melbourne | Bryce Adams and Oomba | [Studio credits](https://second.melbourne/credits.html) · [Codrops](https://tympanus.net/codrops/discover/second-melbourne/) |

Run `node scripts/credits.cjs` to reproduce the counts. Of 574 credited listings, 166 link to a project repository and 232 link to a social post. Thirty-two have both. That leaves 366 with at least one of those links and 208 with other evidence, such as a directory listing or a creator's site.

A link lets you inspect a claim. A post can be a repost. The audit excludes the Slop Cities directory from project repository counts. We haven't independently authenticated every identity. The 500 distinct credit lines include handles, studios and collaborations. Adliswil, GTA Alcorcón and Monte Carlo Online still lack confirmed credits.

## Availability and usage

The catalog marks 14 launch links as unconfirmed and 12 more as possibly opening an intermediate page. We haven't played every world. A listing date records a source check. Device support comes from published instructions and other reports. A development tool credit alone tells us nothing about whether the world runs a learned model.

[Neon Gamewall](https://neongamewall.com/) counts arcade clicks. [VibeGameBox](https://vibegamebox.com/) counts plays and players separately. To see what a number measures, open the title and follow the provider link. World Index has no visitor tracking or server-side bookmark storage.

[Send a correction](https://github.com/IshanGoyal/world-index/issues/new) with the listing, the change and a public source.
