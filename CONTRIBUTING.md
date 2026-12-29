# Add a world or correct a listing

You can [open an issue](https://github.com/IshanGoyal/world-index/issues/new) with a launch URL, the place you explored and a source. If the game broke, include the device, browser and last step that worked.

## Check the public record

Follow the project link and confirm the credited maker and launch destination. A social profile, a repost and a directory page are insufficient. Skip uncertain launches. See [the review criteria](SOURCES.md).

Add `evidence` with `kind` set to `repo`, `post` or `showcase` and the exact public `url`. Also include that URL in `sources`. Set `repo` and `post` for reviewed project and social links. For an open-source project, link the author's actual code license with `license.spdx` and `license.url`. Omit the license field when unsure. New license types or showcase hosts need a reviewed example and a test in the same change.

## Edit the catalog

1. Search [the catalog](data/catalog.js) for the launch URL. Keep the existing `id` when a site moves. Bookmarks use it.
2. For a new world, choose a unique 12-digit lowercase hexadecimal ID. Add its name, HTTPS launch URL, place, activities in `modes`, a `checked` date and an array of public `sources`. Give the maker credit. Include names that someone might remember in `terms`.
3. Describe the controls you verified. For example, [Road Zipper](https://github.com/snowmaker/road-zipper) lets players steer by touch. [Bay Pilot](https://github.com/snowmaker/bay-pilot) has shorter phone missions. Mark the first `touch` and the second `limited`. Reserve `desktop` for documented desktop requirements. Omit `phone` when unsure.
4. A picture is optional. With permission to share it, add a small WebP to `assets/<id>.webp` and its public source to `imageSource`. Without a picture the index shows a location marker.
5. After adding a listing or a reviewed creator supplement, run `node scripts/world-links.cjs` to save its address in `data/world-slugs.json` and refresh the `sitemap.xml` snapshot. Keep previous aliases reserved. The build generates the static pages and sitemap from the public catalog and eligible creator listings.
6. Run `node tests/index.cjs`. Update the snapshot counts in the tests and README if coverage changed. Explain the difference in the commit.

## Keep measurements comparable

A site can count two clicks when one person opens a world twice. Another might count one player. Keep each observation under its provider with a source and date. Only compare values with the same definition. Omit unknown values. Use zero only when the source reports zero.

Sort load ranges by the slower endpoint. The test may have stopped at a menu. Preserve the source's note so readers can tell what was timed. Documented touch support describes the controls. It tells us nothing about frame rate.

## Review the change

Keep a catalog correction separate from a ranking change. For a bug, add the smallest case that fails before the fix. Put the user-visible change in the commit subject. Explain the previous behavior and the evidence for the fix in the body.

Check the [browser walkthrough](tests/README.md) before tagging a release. Include what you tested and what remains unverified.
