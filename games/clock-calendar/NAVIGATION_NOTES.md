# Automatic child play

Tap Play once. The game resumes the saved activity and then supplies the following activities and story stages automatically. Normal child play has no map, activity/level chooser, replay choice or Next button. Existing map/library source remains available for authoring, not as a step in normal play.

The visible navigation is Pause, Sound and Show Me. Pause opens one large Play control and freezes the current scene, its game actions, visual guide and automatic-transition timer. Resume continues from that point.

A brief celebration lasts about 2.4 seconds, then the next activity appears. Cupcake decoration is a short optional interlude and continues without an arrow. Train missions also continue automatically. Story days move directly from one task to the next without a choosing map. A short visual cue demonstrates the first action; tap placement, dragging and automatic matched-clock submission remain available. Tasks still require the child's answer or action; the automatic system changes activities after completion.

Validation: the existing logic suites pass. `checks/autoplay-report.json` completes two real picture activities through taps, verifies automatic continuation and Pause holding the transition, and checks decoration/train route fixtures. `checks/autoplay-stories-report.json` uses completion fixtures across all nine story stages and confirms a return to games without a chooser. This validates progression, not a new full content or child-usability study. Browsers are hidden and muted; no physical-device test is claimed.
