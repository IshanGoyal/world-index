# Creator review, December 26

[First run](https://github.com/IshanGoyal/world-index/actions/runs/52056175687) and [retry](https://github.com/IshanGoyal/world-index/actions/runs/52057027675) cover 162 recent external sites and 56 approved creator URLs, each in desktop and touch-emulated Chrome. The [separate device audit](https://github.com/IshanGoyal/world-index/actions/runs/52051210521) covers the five local games and actual delivery routes including three mirrors. It governs automatic travel.

## Reading the results

[Results by ID](creator-review-20261226.json) contain the title, desktop row and emulated-touch row in that order. A row contains the final observation, HTTP status, presence of a framing-policy header, result of the title-specific control probe and whether the run was interrupted. Null means unavailable. A header alone does not establish blocking.

| Recent external listings | Desktop | Touch emulation |
| --- | ---: | ---: |
| Attempted | 162 | 162 |
| Reached a frame document | 118 | 119 |
| Last observation was a possible scene | 33 | 33 |

118 reached a document on both profiles. 41 returned a framing-policy header and reached neither document. 28 showed possible scenes on both, of which 23 completed the check on both. The scene detector can mistake a canvas title screen for gameplay. Even a clean result does not establish control response. Restricted requests and software rendering can also cause false negatives. A timeout remains inconclusive.

The first repository search returned 50 additional leads. The two recent external listings that cleared the repository audience threshold were Swash and Abyssal Garden. Neither supplied sufficient input evidence here. Keep manual links available.

## Weekly review

1. Check the discovery artifact for upcoming review deadlines. Verify public evidence and repeat the interaction check before renewing an approval. Never refresh a date on the strength of a document load.
2. Use queue.json to resolve each ID in review.jsonl to its candidate URL. Check any redirects, authorship, eligibility, content, rendering and a specific input followed by its visible response. Try the original on graphics-capable hardware when the runner cannot start it.
3. Keep private interaction notes out of the published build. Use scripts/hosted.cjs on the approved records. Run both complete device audits and scripts/qualify.cjs before widening automatic travel. Preserve the reviewed delivery type.
4. Inspect the actual scene for loading text, title screens, errors and attribution before adding a local WebP. The job cannot alter the release.

The weekly samples are a bounded recheck, not a complete device audit. Physical phones were not tested in these runs.
