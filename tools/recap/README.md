# Match recap videos (demo, 29 Nov 2026)

Owner's idea: after a big match, a 2-4 minute "match recap" video made from the data we already have: no footage, no crests,
no photos. Demo first; nothing is automated or uploaded yet.

1. `node tools/recap/build_recap.js <espn league> <event id> <dir>` reads ESPN's summary and writes `recap.json`: goals with the
   place each was scored from, momentum from the match's own events, shot map, stats, table, form, line-ups, next fixtures, and
   the narration (written from the facts, never copied from the feed's commentary).
2. `tools/recap/voice.sh <dir>` speaks each line with piper (PIPER, VOICE env) and sets each scene's length from its audio.
3. `node tools/recap/record.js <dir> <out.mp4>` draws `recap.html` frame by frame (1920x1080, 25 fps) and adds voice and music.
   `--stills 3,20,45` writes single frames to look at instead.

Wording: "Match Recap", never "highlights" (that promises footage). The strip at the bottom of every frame says the graphics
are drawn from match data and are not match footage.


**Thumbnails (owner, 1 Dec 2026):** club crests either side of the score (ESPN logos, initials if one does not load) and the competition's own colours (THEME in recap.html: Premier League purple/green, LaLiga red, Serie A blue, Bundesliga red, Ligue 1 navy/lime, Champions League night blue, MLS, Libertadores, Eredivisie, Liga MX, Brasileirao). Crests appear on the thumbnail only, not in the video.
