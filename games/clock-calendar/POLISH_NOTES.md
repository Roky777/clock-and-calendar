# Pre-deployment polish notes

- Replaced reading-dependent answer cards with picture models, gestures, colored/numbered tokens, clocks and calendar goals.
- Made all twelve activities visually distinguishable in their postcards and mechanics.
- Moved home, audio and demonstration/replay to the top. Completion screens use the same navigation.
- Removed background windows and shelf props that could overlap puzzle pieces; corrected calendar framing, picture spacing and completion-badge placement.
- Added a short input-ready transition between rounds and rewards; dragged pieces are explicitly brought above the board.
- Enlarged clock-hand grips, corrected clock hint/snap cleanup, and tested minute-hand movement across the hour.
- Retained all earlier artwork records and backed up the prior draft before implementation.
- Made retries supportive: hints do not skip a question or finish the child's action.
- Corrected ambiguous routine questions and birthday-story pictures.
- Preserved saved mute behavior and made spoken help optional.

## Validation evidence

- Twelve pure test suites cover the preserved learning rules, unrestricted routing, picture curriculum, story stages and audio preferences.
- Prior v4 validation: all 45 standalone rounds and connected story stages completed with real pointer events, alphabetic captions hidden and sound disabled. No runtime or asset-load errors.
- `checks/polish-geometry-report.json`: all 36 standalone layouts checked at 320 x 568 for interactive overlap, screen boundaries and touch targets of at least 44 CSS pixels.
- `checks/polish-device-report.json`: emulated DOM touch events exercised sorting, minute-hand hour wraparound, baking, decorating, continuation, touch cancellation and clock-hint cleanup. This is browser emulation, not a physical-device result.
- `checks/polish-screens-report.json`: title, town, five activity menus and every standalone round captured at phone size with CDN art. No load or runtime errors.
- All browser checks were hidden and silent; no visible phone session was used.

## Core gameplay update: Day Train Adventure

- Replaced School's first token activity with an animated route-planning game, also featured directly on the town. Eleven existing picture activities and the three story days remain available.
- Six open missions introduce straight rails, bends, junctions, next/previous weekdays and multiple deliveries. The train follows the route the player built, with recoverable wrong turns and broken connections.
- Hints show one correction; stopping, editing during a run, returning home and reloading preserve the work. Replays change the starting orientations and day. No reward-grind feature was added.
- Added a quiet illustrated meadow, matching train/station atlas and precise curved tracks. All previous asset records remain intact.
- Fourteen pure test suites pass, including 480 generated train boards with valid solutions and explicit save/reload/win persistence tests.
- `checks/train-play-report.json`: six missions and all ten deliveries completed through real pointer events, plus broken routes, a wrong station, stopping, editing during motion, resume, replay and both menu entry points. No runtime or failed asset requests.
- The six train-board layouts and mission picker have no offscreen or overlapping interactive controls; the smallest target measured over 46 CSS pixels at 320 x 568.
- `checks/train-touch-report.json`: DOM touch events in a phone-sized browser completed a delivery, retained the route and cargo across a full reload, and opened the last mission without unlocking. This is browser emulation, not a physical phone test.
- `checks/polish-play-report.json`: the remaining 33 picture rounds and nine connected story stages complete with alphabetic captions hidden and sound off.

The private Astrocade draft is ready for owner review. Hosted-runtime verification in the signed-in Astrocade browser, child playtesting and public publishing are outside these local checks.
