# Tab Tourist creator integration v1

Creators can keep their game on their own origin. The tour only opens reviewed HTTPS destinations. This optional protocol gives the desktop and touch test runner timing evidence without embedding a third-party SDK or granting access to the parent document.

## Minimum playable scene

Load the actual spawn, camera, collisions, controls and nearby interactive objects first. Defer remote scenery and optional textures. Handle touch and keyboard separately. Keep the frame playable without third-party cookies, audio autoplay or pointer lock. Preserve ordinary Tab and Shift+Tab focus navigation, with no keyboard trap. Pause optional work on visibility loss.

## Timing signals

Add the opt-in attribute to the game's document and emit each mark once per navigation. Call the functions from real lifecycle events.

```js
document.documentElement.setAttribute("data-tab-tourist","1");
function controlsBound() { performance.mark("tab-tourist:controls"); }
function spawnPainted() { performance.mark("tab-tourist:scene"); }
function playable() { performance.mark("tab-tourist:interactive"); }
```

A scene mark follows the first rendered gameplay frame. Interactive follows both earlier marks when the simulation can respond. Menus and loader images never qualify. Use the default browser clock. The audit reads only the three numerical timestamps after selection. The embedded page never needs to send cross-origin messages. Unrecognized versions and partial or out-of-order reports cannot establish readiness.

## Independent acceptance

Supply a reversible, local input and an observable result on each device, such as switching camera and changing its label. The review adds that pair to the test runner only after checking the actual UI. The audit checks a visible nonblank scene and the expected state change. A self-report cannot grant approval, move the tour, earn a stamp or turn a failed test into a pass.

Use a stable versioned asset URL, immutable caching for content-addressed files and a small entry document. For an optional mirrored release, provide the exact revision, code and asset redistribution terms, notices and a launch with no remote dependencies. The review must cover these separately. Unreviewed builds stay out of the mirror.
