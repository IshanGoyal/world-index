# Opening five

The December 27 review lists 19 candidates for a new trip, with 18 desktop passes and 19 touch passes. Availability can shrink as reviews expire, games pause or delivery changes.

**First stop.** Hexagonal Pipes, Catch the Cat, Spacecraft Journey, Tether, A Dark Room and Invaders each have a specific input and observable result in [the cold-load check](../tests/home-cold.cjs). All six have [dated play checks](../data/interaction-checks.json) for both inputs. The browser rotates through eligible starters before repeating one when storage is available. Shared links still open their named world.

**Next four.** [Travel](../play/travel.js) draws from the six above plus these choices. Each has a distinct action a visitor can try. The selection is editorial. The device check is mandatory.

| What the visitor can do | Additional choices |
| --- | --- |
| Drive, fly or steer | Roadster Thrust, Strada, Skywing |
| Operate machinery | Cargo Ship Crane Operator, Under the Street, Press It All |
| Build, paint or solve | Bridge-e-oo, Sandspiel, Black Hole Square |
| Explore or time a move | City Tour, Solar System Simulator, Pillar Valley, Night Patrol |

The player applies [device passes](../src/device-passes.js), the actual delivery route, current approvals and health first. Night Patrol qualifies only for touch in this review. A creator pass cannot approve a mirrored copy. NEFU is held until at least the sixth draw whenever five alternatives exist.

By stop three, the tour includes a place to explore if a distinct, approved scene is available. The draw avoids repeating a primary activity, place, creator or recognized setting when the shortlist allows. If that leaves nothing, it relaxes diversity, then falls back to the remaining eligible worlds. After five, the full eligible pool continues without repeating a world before the lap ends. Visit duration, skips and revisits never change the odds.

Before changing the lists, verify the current [device report](../data/device-checks.json) or a matching direct interaction check, and add a cold-load action for any new starter. Run `node --test tests/device-policy.cjs tests/travel.cjs tests/random-tour.cjs`. Run the separate cold-load check on both inputs to measure current startup time.
