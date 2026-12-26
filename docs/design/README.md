# Tab Tourist design reference

![Desktop and portrait mockups with Ride Around SF and Slopwater](Tab-Tourist-Index.png)

The player header has one action, **Next world**. Keep the pink running tab and cream wordmark on the left. The matching pink button sits on the right. Show the **Tab** shortcut on desktop and omit the key hint on touchscreens. Leave the bookmark out of this header.

These are static layouts. The [live player](../../TOUR.md) has a separate set of games. The phone view uses a center crop of a landscape capture, so it cannot establish how the game handles touch or portrait mode.

## Reference assets

[Wordmark](wordmark.png) · [Desktop header](desktop-header.png) · [Mobile header](mobile-header.png)

| View | World | Creator | Catalog capture |
| --- | --- | --- | --- |
| Desktop | [Ride Around SF](https://ridearoundsf.com/) | Asadbek Noyibjonov | [5a7bf1eb690e](../../assets/5a7bf1eb690e.webp) |
| Mobile | [Slopwater](https://games.tslop.org/slopwater/) | Theo Browne | [a68536ab70a0](../../assets/tour/a68536ab70a0.webp) |

Use the image and credit from the [catalog](../../data/catalog.js) when changing examples. Check both a bright scene and a dark one. The artwork in this folder is for design review. Keep the actual player controls interactive and the game area free of overlays.

## Reproduce the comparison

From the repository root, using Node 24 and a temporary install of Sharp, run

```sh
deps=$(mktemp -d)
npm install --prefix "$deps" --no-audit --no-fund sharp@0.35.6
NODE_PATH="$deps/node_modules" node docs/design/render.cjs --check
```

The check compares decoded pixels. Remove `--check` to regenerate the PNG after changing the headers or the catalog references. No network access is needed to render the comparison once Sharp is installed.
