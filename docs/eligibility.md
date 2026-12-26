# Can this world play inside Tab Tourist?

On December 26, 2026, 13 of the 257 public entries met the Product quality criteria. Six had public repositories with an MIT code license. Seven lacked verified redistribution rights. **Zero additional builds cleared the full player review.** The five existing tour builds keep their separate [review records](../TOUR.md).

Quality here means an attributable maker, evidence of play within 30 days and a dated, project-specific audience signal. The thresholds were 25 repository stars, 500 outbound visits, 100 platform plays or players, 1,000 reported players or devices, or a verified creator post with 25 likes or 5 reposts. Signals expire after 30 days, or seven for post engagement. The snapshot records the evidence that qualified each title. It does not update the index or its rankings.

## What to test next

These are **historical frame observations** from December 25. A canvas, a rendering context or a thumbnail cannot prove that controls work. Eleven play records came from external reviews. Two were direct visits. The phone labels are catalog claims.

| World | Original site in test frame | Blocking check before adding to the player |
| --- | --- | --- |
| Boris Bikes | Canvas only | Verify limited touch input, preserve model credits, TfL and map notices and bundle the font and library licenses. |
| CDMX Eagle | Canvas only | Check phone and graphics support. Match terrain, model and font notices to the build. |
| Kōenji Station | WebGPU required | Test first-person mode without camera access. Review the avatar, poster and tracking assets separately. |
| Swingverse | Frame blocked | Confirm a build without external radio, reserved character assets or branding. Respect the site's framing policy. |
| Neon Zenith | Frame blocked | Obtain a suitable standalone build and preserve model adaptation and font notices. |
| Fuji Drift | Page content only | The developer documents about 170 MB on first visit. Review a smaller offline export, its art inventory and controls. |
| Afterlight | WebGPU required | Obtain a first-party build and permission for the pool scene and sound design. |
| Bike Around NYC | Canvas only | Verify the original game's rights. The [ThreeRT port](https://github.com/doodlewind/bike-nyc-rt) excludes the underlying game files. |
| Sete Colinas | Canvas only | Check street data, vehicles and audio. Verify touch movement. |
| Formula Racer | Frame blocked | Check car and track rights, offline racing and touch steering. |
| Miami OH Simulator | Graphics observed | Obtain campus asset terms and test guest entry, driving and movement in isolation. |
| Covert Ornithological Operations | Graphics observed | Verify model, map and audio rights and both input modes in Free roam. |
| Teleoperator | Frame blocked | Verify street imagery, vehicle rights and operation without a shared live session. |

## Reproduce the screen

Run these commands from the project root.

```sh
node scripts/eligibility.cjs
node scripts/eligibility.cjs --qualified
node scripts/eligibility.cjs fa16372d1046
node scripts/eligibility.cjs --all
node --test tests/eligibility.cjs
```

The [ledger](../review/eligibility.json) binds each historical observation to the project identity, launch address, source, license and phone claim. The [priority list](../review/probes.json) includes the qualified public entries and additional candidates. For every priority repository, the ledger records document paths, the Git blob IDs read and outstanding issues. A missing grant leaves a title external. The report never authorizes a preview or activates a game.

When the Product cohort changes, reconcile exact IDs and URLs before adding any new public proof. For a new candidate, inspect the original destination and record a frame result and the value from `fingerprint(world)` in the eligibility script. Keep source paths, Git blob IDs, action evidence and dates current. Never transfer evidence from a similarly named fork. A change to material catalog fields invalidates the old observation.

For activation, follow [the live-game procedure](../TOUR.md#add-a-live-game), including explicit asset evidence, a pinned file inventory and credit notices. Record the reviewed revision in the ledger. Test a real action after launch, Tab, Shift+Tab, Escape, recovery and touch controls on the intended build. An active revision change invalidates signoff even if the old player and new build share a title.

## Fresh browser checks

The December 26 sweep opened the original launch URLs in isolated desktop Chrome sessions. It checked all 13 qualified public entries, plus 20 additional indexed targets. The second run allowed slow scenes more time. Restricted network access, software graphics and a short deadline can all affect results. A scene here is a large canvas or SVG. These are launch observations only. A build still requires working keyboard and touch controls, a pinned inventory and asset clearance.

| Title | First pass | Longer check |
| --- | --- | --- |
| Kōenji Station | Scene detected (webgl2) | — |
| Boris Bikes | Scene detected (webgl2, 2d) | — |
| Swingverse | Scene detected (webgl2, 2d) | — |
| Afterlight | Scene detected | — |
| Bike Around NYC | Inconclusive | Inconclusive |
| Fuji Drift | loading | loading |
| Sete Colinas | Inconclusive | Scene detected (webgl2, 2d) |
| Neon Zenith | Scene detected (webgl2) | — |
| CDMX Eagle | No visible scene | No visible scene |
| Formula Racer | No visible scene | No visible scene |
| Miami OH Simulator | Inconclusive | Inconclusive |
| Covert Ornithological Operations | Scene detected (webgl2) | — |
| Teleoperator | No visible scene | No visible scene |
