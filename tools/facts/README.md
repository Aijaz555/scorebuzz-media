# Facts / records countdown videos (demo, 10 Dec 2026)

Owner's idea (9 Dec 2026): videos about interesting facts and records for sports, players and countries. First demo: a countdown,
"7 NBA records that may never be broken", in a sports-news desk look ("Record Watch"). Nothing is uploaded or automated yet.

1. `tools/facts/<name>.json`: the countdown (each record: number, holder, date, three chips, comparison bars, and the cue words
   at which each element appears) plus the ticker facts. `tools/recap/lines/<name>.json`: one spoken line per scene.
2. Voice: the "Recap voice (demo)" Action speaks the lines (edge-tts en-GB-RyanNeural, branch `recap-voice`).
3. `python3 tools/facts/timing.py <facts.json> <lines.json> <voice dir> <out dir>`: scene lengths from the audio, element timings
   from the cue words; writes timed.json and voice.wav.
4. `node tools/facts/record.js <out dir> <out.mp4> [--stills 3,20] [--music tools/music/drama.wav]`: films facts.html (1920x1080,
   30 fps), one file per scene, joined without re-encoding.

Rules kept: no footage, no photos, no logos (numbers, bars and type only); the strip above the ticker says so. Every figure is
checked against a named source before it goes in; ticker facts must not give away records still to come in the countdown.

## Two looks

- `desk.html` (default): broadcast package in the sports-network tradition: red, black, white and yellow, a studio backdrop
  (video wall, light beams, floor grid), slanted metallic straps, a stat board, the countdown rundown, a bottom-line ticker and
  a wipe between records. An original design: no network's logos, names or marks.
- `facts.html`: the first, flat navy look. Use it with `--page facts.html`.

`desk.html` takes about three times as long to film as `facts.html` (blur and blend effects): allow 15 to 20 minutes for a
3.5 minute video.

## Publishing (first one: 10 Dec 2026)

The owner approved the NBA demo and asked for it on the main channel "with proper seo". Each video gets, next to the mp4 in
`videos/facts/<date>/`: a 1280x720 thumbnail from `thumb.html` (query: big, unit, n, l1, l2, l3) and a `.json` with title,
description (chapters from the scene start times in `timed.json`), and tags (under 480 characters in all). Publish through
Metricool brand 8486098 (main channel) as a YouTube video, category SPORTS, with commit-pinned raw GitHub URLs, inside the
12 uploads per rolling 24 hours cap and 30 minutes from any other upload. Log it in `videos/facts/log.json`.
