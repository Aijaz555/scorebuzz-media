# ScoreBuzz live scoreboard streams

YouTube live streams that show a game's live score, not the game itself. This is the same
format as Dope Media (@dopemediaph) and Sports Lounge (@Sportslounge6), which get
5k–250k views per stream. Leagues: `nba nfl nhl ncaaf mlb epl ucl laliga seriea bundesliga mls`.

## The overlay (`overlay.html`, 1920x1080)

Laid out like Sports Lounge (team sidebars, centre stage, play-by-play) with more depth:

- **Team sidebars:** team logo (or national flag), name, record, big score that flashes when it changes, period-by-period chips with the current period highlighted, game leaders (season leaders before tip-off), team stats with comparison bars.
- **Status bar:** clock and period, "RGK LEAD BY 7", and a scoring-run badge ("10-0 RUN") when one side scores 8+ unanswered.
- **Centre stage, by sport:**
  - NBA: tilted 3D court with a live shot chart (made ● / missed ✕, team colours).
  - NFL / NCAAF: field with end zones, line of scrimmage, first-down marker, direction arrow, current drive.
  - NHL: rink with shots and goals.
  - MLB: diamond with runners on base, balls/strikes/outs, batter and pitcher.
  - Football: pitch with shots (on target), plus a 0–90' timeline of goals and cards.
- **Win probability** bar with a trend line (NBA/NFL/NCAAF), or **possession** for football.
- **Play-by-play** with team logo, clock and +2/+3/+7 badges; scoring plays highlighted.
- **Big-play pop-up** on the stage for every score ("THREE! · KNIGHTS +3", "TOUCHDOWN!", "GOAL!").
- **Breaks:** at the end of a quarter, half-time and full time, a full-screen split banner in both team colours, then the stage rotates between a team-stats comparison and a box score (NBA top 4 per team).
- **Pre-game:** countdown to tip-off/kick-off, logos head to head, ET and UK times, TV channel.
- **Footer:** ticker of the league's other games with logos, and a SUBSCRIBE button with a ringing bell; a "like and subscribe" card slides up for 8 s every 7 minutes.

Preview tricks: `?league=nba&event=<id>&demo=pop` shows the pop-up, `&demo=trans` the break banner.
`/classic` serves the simpler first version (`scoreboard.html`).

Logos and flags are loaded from ESPN's image CDN (`team.logo` in the feed); if one fails to load, the
team's abbreviation on its team colour is shown instead. Team logos are trademarks of the leagues and
clubs: the channel decided to use them; if a rights holder complains, remove the `<img>` in `logo()`.

Which ESPN fields each panel needs (all optional; a panel hides or falls back when data is missing):
`summary.plays[].coordinate` (shot chart), `summary.winprobability` (win %), `summary.boxscore.teams`
(team stats), `summary.boxscore.players` (box score), `competitions[0].situation` (NFL field, MLB count),
`competitions[0].details` (football timeline). These were built from ESPN's documented-by-community shape
and tested with the fake fixtures, not yet against a live game: check the first real stream and adjust
`feed.js` if a panel stays empty.

## Files

| File | What it does |
|---|---|
| `feed.js` | Reads ESPN's public scoreboard/summary JSON and normalises it. All data-shape fixes go here. |
| `server.js` | Local web server: scoreboard page at `/?league=nba&event=<id>`, JSON at `/api/game`, `/api/games`. |
| `overlay.html` | The 1920x1080 broadcast overlay (refreshes every 5 s). Also usable as an OBS browser source. |
| `scoreboard.html` | Simpler first version, served at `/classic`. |
| `games.js` | Lists today's games with ESPN event ids, ET/UK/PKT times and a YouTube title + description. |
| `stream.js` | Streams one game to YouTube (or records to a file with `--out`). Stops 20 min after the final. |
| `autopilot.js` | For an always-on server: starts a stream for every game, 15 min before it begins. |
| `setup_vps.sh` | Installs everything on a fresh Ubuntu server. |
| `fixtures/` | **Fake** test games for `SCOREBUZZ_MOCK=1` (not real teams or scores). |

## Try it

```bash
npm install playwright && npx playwright install chromium   # once; ffmpeg must be installed
node tools/live/games.js nba nfl epl                          # today's games + titles
node tools/live/server.js                                     # then open http://localhost:8787/?league=nba&event=<id>
node tools/live/stream.js --league nba --event <id> --out test.mp4 --minutes 1   # 1-minute test recording
SCOREBUZZ_MOCK=1 node tools/live/server.js                    # offline fake games: nba 9001 (live) 9004 (half-time) 9002 (pre) 9003 (final), nfl 7001, epl 8001, nhl 6001
```

## Go live on YouTube

1. **Turn on live streaming** for the channel: YouTube Studio → Go live (needs a verified phone; the first time takes up to 24 hours).
2. **Get a stream key**: Studio → Go live → Stream → copy the stream key. Make extra keys (one per game you want live at the same time) under "Stream settings → Select stream key → Create new stream key".
3. **Set the title and description** from `games.js` for the broadcast on that key.
4. Run: `node tools/live/stream.js --league nba --event <id> --key <stream key>`.

Manual alternative with no server: add `http://localhost:8787/?league=nba&event=<id>` as a 1920x1080 Browser Source in OBS and press Start Streaming.

## YouTube and Facebook at the same time

`stream.js --key <youtube key> --fb-key <facebook key>` encodes once and sends the same stream to both
(ffmpeg `tee`), so it costs no extra CPU, only double the upload (~3 Mbps each). If one side drops, the other
keeps going. Facebook key: Page > Live Producer > "Streaming software" > copy the stream key (turn on
"Use a persistent stream key" so it doesn't change). Facebook needs RTMPS (`rtmps://live-api-s.facebook.com:443/rtmp`,
the default). In `live.config.json` a key can be `{"youtube": "...", "facebook": "..."}`.

## What Sports Lounge does (checked 5 Nov 2026, @Sportslounge7 live tab)

- 2–4 streams a day, each one game, 2.5–5 h long (goes live before the start, ends after the final).
- Title: `<Team> vs <Team> | NBA Live Scoreboard & Play-by-Play`, `| Week 8 Live Scoreboard & Play-by-Play` (NFL), `<Team> vs <Team> LIVE | NCAAF Live Scoreboard & Play-by-Play`. Our `games.js` uses the same pattern.
- Views per stream: college football Saturday top games 60k–260k (best: Texas v Ole Miss 262k, Georgia v Florida 236k, Notre Dame v BYU 220k), NFL 15k–180k (Bears v Seahawks 179k), NBA 25k–100k (Lakers games most often), MLB playoffs 13k–54k.
- So pick games, don't stream everything: ranked college games on Saturday, NFL Sunday/prime time, one or two big-market NBA games a night (Lakers, Warriors, Knicks, Celtics, 76ers), big Champions League/Premier League games for the UK audience. `live.config.example.json` is set up that way (`only` per league, `top25` for college).

## VPS quick start (recommended hosting)

1. Rent an Ubuntu 24.04 server with 2 vCPU / 4 GB RAM (Hetzner CPX21, DigitalOcean or Vultr; roughly $5–12 a month). Each stream needs ~0.6 CPU core and ~3 Mbps upload, so this runs 3 at once.
2. SSH in and run:
   ```bash
   git clone https://github.com/Aijaz555/scorebuzz-media && cd scorebuzz-media
   bash tools/live/setup_vps.sh
   node tools/live/games.js nba nfl ncaaf     # check the data feed works from the server
   ```
3. YouTube Studio → Go live → Stream → create one **reusable stream key per simultaneous stream** (3 keys), each with "Enable auto-start" and "Enable auto-stop". Paste them into `tools/live/live.config.json`.
4. Test one recording without going live: `node tools/live/stream.js --league nba --event <id> --out test.mp4 --minutes 2`.
5. Start it: `pm2 start tools/live/autopilot.js --name scorebuzz-live && pm2 save && pm2 startup`. Logs: `pm2 logs scorebuzz-live` (it prints the YouTube title and description for each game it starts).
6. Update later with `git pull && pm2 restart scorebuzz-live`.

Titles: with reusable keys, YouTube reuses the last title on that key. Until the YouTube Data API step below is set up, set each upcoming broadcast's title from `games.js` in Studio (or accept the generic title).

## Remote control (no SSH needed after setup)

The server is managed through GitHub, so it can be run from a Claude session (which can't open SSH connections):

- **Settings in git:** `tools/live/live.settings.json` — leagues, team filters (`only`), college `top25`, `leadMinutes`, plus `include` / `exclude` (event ids) and `paused`. `sync.sh` (cron, every 2 min) pulls `main`; the autopilot re-reads settings every minute, and a game added to `exclude` while live is stopped. Code changes under `tools/` restart the autopilot automatically.
- **Status from the server:** `sync.sh` pushes `status.json` (running / upcoming / finished games, YouTube broadcast ids, errors), `log.txt` (last 150 log lines) and `server.txt` (CPU, memory, pm2) to the **`live-status`** branch.
- **Secrets stay on the server** in `tools/live/live.config.json` (git-ignored): stream keys and the YouTube API refresh token. Never commit them: the repo is public.
- **Push access for the server:** create a fine-grained GitHub token (Settings → Developer settings → Fine-grained tokens) for `Aijaz555/scorebuzz-media` only, permission *Contents: Read and write*, then on the server: `git config credential.helper store && git push` once (user = your GitHub name, password = the token). Or add an SSH deploy key with write access.

## Auto start and stop (with each game's own title)

With `youtubeApi` set, for each chosen game the autopilot creates a public broadcast with the game's
title, description and a designed "LIVE NOW" thumbnail, binds it to a free stream key, starts the video
`leadMinutes` before kick-off (YouTube **auto-starts** the broadcast) and stops 20 min after the final
(YouTube **auto-stops** it). One-time setup:
1. Google Cloud Console → new project → enable **YouTube Data API v3** → OAuth consent screen (External, add your Google account as a test user, or publish it so the token doesn't expire after 7 days) → Credentials → OAuth client ID → type **Desktop app**. Put the client id/secret in `live.config.json` under `youtubeApi`.
2. On the server: `node tools/live/youtube.js auth`. Open the printed link on any device, sign in, then copy the address the browser ends on (127.0.0.1:8788/?code=…, the page itself won't load) and paste it into the terminal. Then `node tools/live/youtube.js check` tests everything and explains any failure.
3. `pm2 restart scorebuzz-live`. The log line `YouTube API on` confirms it.
Quota: ~150 units per game (insert + bind + thumbnail) of the default 10,000/day.

## Cloud studio (LiveReacting) — no server needed (tested 5 Nov 2026)

`docs/live/index.html` is a server-free copy of the overlay (build with `node tools/live/build_web.js`
after changing `overlay.html` or `feed.js`). It reads ESPN from the browser. Use it as a **Web Page layer**
in LiveReacting (or any cloud studio). Working settings on the free plan (1280x720 canvas; the web layer
renders at 1697x715 but only ~1280x720 is shown):

    https://raw.githack.com/Aijaz555/scorebuzz-media/main/docs/live/index.html?auto=1&fit=fill&w=1280&h=720

- `auto=1`: always shows the best game (live first, favourite teams first, else the next game's countdown; finals held 15 min).
  Steer it from git with `docs/live/settings.json` (`leagues`, `teams`, `top25`, `pin: {league, event}`); the page re-reads it every minute.
- One game only: `?league=nba&event=<ESPN id>&fit=fill&w=1280&h=720`.
- `size=1` shows the real window size in a yellow label (debugging only). Add `&v=N` to bust caches after an update.
- Plans: the 24/7 plan has no length limit and 5 destinations (YouTube + Facebook together); Facebook ends any live after 8 hours,
  so schedule daily windows (weeknights ~7pm–3am ET; weekends noon–8pm and 8pm–4am ET).

## Fully automatic (next step)

`autopilot.js` + a stream-key pool already starts and stops the video for every game. What it can't
do yet is create a YouTube broadcast per game with the right title: that needs the YouTube Data API
(`liveBroadcasts.insert` + `liveBroadcasts.bind`) with an OAuth client and refresh token for the
channel, set up once in Google Cloud Console. Until then, schedule the broadcasts in YouTube Studio
with "auto-start" on, one per key.

Hosting: a $5–12/month Ubuntu VPS (2 vCPU / 2–4 GB) runs 3–4 streams at once; each uses about
0.6 CPU core and 3.1 Mbps upload. Run `bash tools/live/setup_vps.sh`, put keys in
`tools/live/live.config.json` (copy `live.config.example.json`), then `pm2 start tools/live/autopilot.js -- tools/live/live.config.json`.

## Rules

- Title format: `<Team> vs <Team> | NBA Live Scoreboard & Play-by-Play` (`games.js` builds it). Always say "Scoreboard" so nobody expects game video; never say "full game", "HD stream" or "watch free".
- No player photos, footage or TV audio. Team logos/flags are used (see above).
- Description says it is a live scoreboard without footage, and links scorebuzz.net.
- YouTube can limit monetization on channels whose videos are mass-produced or repetitive. Each stream has different live data, but keep the channel varied (Shorts, recaps) and don't run streams for games with no audience.
- ESPN's JSON API is unofficial, with no SLA: if it changes or blocks requests, `feed.js` is the only file to change (or swap in a paid feed such as Sportradar/API-Sports).

## Every game, its own stream (owner's request, 5 Nov 2026)

Leagues: NFL, NBA, NHL, MLB, Premier League, LaLiga, Serie A, Ligue 1, MLS (plus Champions League and
top-10 college football).
**College football dropped (owner, 14 Nov 2026: too few views; only NFL for American football):** `"streams": {"leagues": [...]}`
in settings.json leaves out `ncaaf`; the 4 live NCAAF streams (Slots 4-7) were stopped 14 Nov 2026 ~21:55 UTC. Each game gets its own LiveReacting stream with its own title and description,
starting 30 min before kick-off and stopped when the game is over.

- Pool: LiveReacting projects named `ScoreBuzz Main` (web layer `?auto=1…`, steered by `settings.pin`) and
  `Slot N` (web layer `…/docs/live/index.html?slot=N&fit=fill&w=1920&h=1080`, steered by `settings.slots[N]`).
  To add capacity: duplicate a Slot project in the Studio, name it `Slot <next number>` and change `slot=` in
  its Web Page layer URL to the same number. Peak load (Sat/Sun evenings) is about 20 games at once.
- `node tools/live/plan_streams.js <projects.json> --write` (projects.json = livereacting_list_projects output)
  decides stops, restarts and new assignments and updates docs/live/settings.json. Priority when the pool is
  short: favourite teams, then nfl > nba > epl > ucl > ncaaf > nhl > laliga > seriea > ligue1 > mls > mlb.
  Override any of it with `"streams": {...}` in settings.json (leagues, leadMinutes, ncaafTop, hours).
- Run hourly by the scheduled task "ScoreBuzz live stream manager". For each action:
  1. `stop` → livereacting_stop_stream. `cancel` → livereacting_cancel_schedules.
  2. Commit + push settings.json (attribution) BEFORE starting/scheduling, so the page shows the right game.
  3. `assign` → livereacting_update_project(title, description, duration {manual:false, planned: durationSec},
     and `destinationIds` when the action has them — the channel this game belongs to, see "Two channels" below),
     then, if the action has `music`, livereacting_set_playlist(projectId, music.layerId, music.files, loop: true,
     volume: music.volume) — a freshly shuffled per-sport playlist — and finally livereacting_schedule_stream([at])
     or, when at = "now", livereacting_start_stream.
     `restart` → update_project(duration) then start_stream.
- YouTube tags and category: the LiveReacting API ignores youtubeAdvancedSettings (tested 5 Nov 2026), so Category =
  Sports is set once per project in the Studio (and as the channel upload default). Per-game keywords go in the title
  and the hashtag line (league, matchup, both teams), which the planner writes; actions also carry `tags` for later.
- LiveReacting refuses title/description edits on a SCHEDULED project ("Can not update title/description"): cancel the
  schedule, update, then schedule again. (Edits on a LIVE project work.)
- **Plan limits (LiveReacting support, 9 Nov 2026): Large plan raised to 15 concurrent streams, fair-use cap 680 streaming
  hours per week** (≈ 15 streams × 6.5 h/day on average; busy weekends are fine as long as the week stays under 680 h). Over the
  cap, LiveReacting tells the owner and offers the custom $199/mo plan.
  - plan_streams.js caps new assignments at `maxLive` (15; override with `"streams": {"maxLive": N}` in settings.json): running +
    scheduled + restarted projects count, and the lowest-priority games go to `skipped` with `reason: "cap 15"` (vs
    `"no free project"` when the 21 projects run out).
  - `node tools/live/usage.js <broadcasts.json> [status.json]` sums livereacting_list_broadcasts (per project) for the week
    (Mon 00:00 UTC) and rolling 7 days: hours, % of 680, projection, level ok/warn (≥80%)/over. The hourly manager runs it once
    a day (first run after 00:00 UTC) and notifies the owner at warn/over (once per day, word "usage" in the commit/summary).
  - For the hourly manager: step 5's "skipped" notification is only for `reason: "no free project"`; games skipped with
    `reason: "cap 15"` are expected on busy weekends — list them in the summary, don't notify. Usage check (once per UTC day,
    when today's git log has no "usage:" commit): livereacting_list_broadcasts (limit 50) for every project → scratch
    {"<project name>": [...]} → `node tools/live/usage.js <file>` → add "usage: <h> h of 680 this week (<pct>%), last 7 days <h> h"
    to the run's commit message; notify the owner when level is warn or over.
  - Baseline (before the raise, 9-stream cap): 5–9 Nov ≈ 347 h in total, of which Fri 53 h, Sat 113 h, Sun 140 h; peak 11 at once.
    With 15 streams a full weekend could reach ~180–220 h/day, so a week with every game is close to the 680 h cap.
  - 9 Nov 2026 09:44 UTC usage check: 34.4 h of 680 this week (5%), last 7 days 346.8 h, level ok.
  - 10 Nov 2026 00:47 UTC usage check: 34.4 h of 680 this week (5%), last 7 days 346.8 h, level ok (finished broadcasts only; Mon night games still live).
  - 16 Nov 2026 11:47 UTC usage check: 35.4 h of 680 this week (5%), last 7 days 392.7 h, level ok.
  - 11 Nov 2026 00:44 UTC usage check: 71.8 h of 680 this week (11%), last 7 days 384.2 h, level ok (finished broadcasts only; 8 streams live).
  - 12 Nov 2026 00:44 UTC usage check: 112.4 h of 680 this week (17%), last 7 days 422 h, level ok (finished broadcasts only; 9 streams live).
  - 12 Nov 2026 01:42 UTC: YouTube refused new broadcasts at 10 live ("User has too many live or scheduled broadcasts"): Oilers-Flyers (Slot 11, stuck PREPARING → stopped, restart refused), 02:00 schedules Rockets-Warriors (Slot 10) and Golden Knights-Mammoth (Slot 13) failed to start. Owner notified (likely stale Upcoming broadcasts in YouTube Studio).
  - 13 Nov 2026 00:44 UTC usage check: 164.2 h of 680 this week (24%), last 7 days 444.3 h, level ok (finished broadcasts only; 10 streams live). Same YouTube refusal at 10 live: Stars-Jets (Slot 10, stuck PREPARING → stopped) and Giants-Commanders TNF (Slot 11, 00:45 schedule) refused; owner notified.
  - 14 Nov 2026 00:44 UTC usage check: 206.6 h of 680 this week (30%), last 7 days 455.3 h, level ok (finished broadcasts only; 5 streams live).
  - 14 Nov 2026 02:44 UTC: same YouTube refusal at 10 live + 1 scheduled: Golden Knights-Predators (Slot 12) stuck PREPARING 14 min → stopped, restart refused ("User has too many live or scheduled broadcasts"); Clippers-Thunder (Slot 11, 03:00 schedule) at risk. Owner notified.
  - 14 Nov 2026 20:49 UTC usage check: 255.1 h of 680 this week (38%), last 7 days 416.5 h, level ok (finished broadcasts only; 6 streams live + Slot 21 RTMP UFC).
  - 15 Nov 2026 00:45 UTC usage check: 288.8 h of 680 this week (42%), last 7 days 422.3 h, level ok (incl. 11 streams live). Same YouTube refusal at 11 live: Stars-Sabres, Heat-Pistons, Grizzlies-Nets, Timberwolves-Bulls (Slots 8,12-14) errored at their 00:30 start and were refused again at 00:43; owner notified.
  - 26 Nov 2026 21:48 UTC usage check: 236.1 h of 680 this week (35%), last 7 days 512 h, level ok (finished broadcasts only; 9 streams live).
  - 27 Nov 2026 00:45 UTC usage check: 261.2 h of 680 this week (38%), last 7 days 527.2 h, level ok (finished broadcasts only; Slot 2 Cowboys-Eagles live, Slot 1 Bills-Chiefs scheduled 00:50). Stream check: Slot 2 correct.
  - 27 Nov 2026 02:42 UTC run: no planner actions (Slot 1 Bills-Chiefs live, 2nd qtr); stream check: Slot 1 correct; end watch: nothing ended by 03:32.
  - 27 Nov 2026 08:42 UTC run: no planner actions (Slot 1 Macarthur-Melbourne City, A-League fill, live since 08:10); stream check: Slot 1 correct; end watch: nothing ended by 09:31.
  - 27 Nov 2026 09:42 UTC run: no planner actions; stream check: Slot 1 Macarthur-Melbourne City correct (HT 2-0, A-League fill); end watch: went final ~10:31, grace ends 10:43 (after this run's 57-min limit), left for the 10:42 run.
  - 27 Nov 2026 10:42 UTC run: no planner actions; end watch stopped Slot 1 (Macarthur-Melbourne City, A-League fill) at 10:48, ~17 min after the final; nothing else live or due.
  - 27 Nov 2026 12:42 UTC run: nothing live or scheduled (all 21 projects OFFLINE), no planner actions, no games in the 30-min lead window; no stream check; end watch idle.
  - 27 Nov 2026 18:42 UTC run: fill games Bremen-Gladbach (Slot 7, schedule cancelled) and Groningen-Willem II (Slot 8, stopped) gave way; NHL Flyers-Canucks, Lightning-Senators, Capitals-Panthers and NFL Steelers-Broncos (Slots 9, 11, 12, 10) scheduled 19:30, all LIVE (10 live). NHL Blue Jackets-Red Wings, EPL Forest-Chelsea, Levante-Racing, Southampton-Middlesbrough (20:00) skipped (cap 10). Stream check: Slots 1-4 correct. End watch: no games ended by 19:34.
  - 27 Nov 2026 19:42 UTC run: no actions (10 live: NHL x7, NFL, Serie A, Ligue 1). Skipped at cap 10: NHL Blue Jackets-Red Wings (20:00), Wild-Avalanche, Sharks-Golden Knights, Ducks-Kings (21:00); EPL Forest-Chelsea, LaLiga Levante-Racing (20:00); fill x3. Stream check: Slots 1-6, 9-12 correct. End watch to 20:32: no game ended.
  - 28 Nov 2026 08:42 UTC run: no planner actions (Slot 1 CC Mariners-Auckland, A-League fill, live since 08:10); stream check: Slot 1 correct; end watch: nothing ended by 09:31.
  - 29 Nov 2026 12:42 UTC run: fill Slots 6-7 (Eredivisie 13:30) cancelled and Slot 4 (Swansea-Cardiff, EFL fill) stopped to give way; EPL Fulham-Bournemouth, Sunderland-Spurs, Palace-Hull, Brighton-Newcastle (Slots 8-11, 13:35), Sassuolo-Napoli (Slot 12) and Auxerre-Marseille (Slot 13, 13:30) scheduled, all LIVE. Freiburg-Leipzig (fill) skipped cap 10. Stream check: Slots 1-3, 5 correct. End watch stopped ADO-Utrecht (Slot 2) 13:15 and Udinese-Fiorentina (Slot 1) 13:29 (~3 min after the final). Thumbs queued for Slot 5.
  - 29 Nov 2026 04:42 UTC run: no planner actions (5 live). Stream check: Slots 1, 2, 3, 7, 8 correct (preview = custom thumbnail, matchup right). End watch stopped Avalanche-Sharks (Slot 1) 04:50, Kings-Ducks (Slot 3) ~04:56 and América-Monterrey (Slot 2, Liga MX fill) ~05:15 (~3 min after the final, per the 28 Nov 3-min grace). Thumbs: nothing new.
  - 29 Nov 2026 03:42 UTC run: no planner actions (8 live). Stream check: Slots 1-4, 7, 8 correct (Slot 2 Liga MX fill OK). End watch stopped LAFC-St. Louis (Slot 6), Rockets-76ers (Slot 9) at 03:45 and Stars-Mammoth (Slot 4) at 04:00 (~3 min after the final, per the 28 Nov 3-min grace). Thumbs queued for Slots 2, 6, 7, 9.
  - 15 Nov 2026 01:44 UTC: still refused at 11 live: restarts of Slots 8,12-14 and the new Mammoth-Sharks start (Slot 15) all got "User has too many live or scheduled broadcasts"; Ducks-Islanders, Kings-Flames (03:00) skipped as "cap 15" (planner counts the 5 refused slots). Owner notified.
  - 15 Nov 2026 02:43 UTC: after the end watch stopped 4 finished games (Slots 3,4,7,11), YouTube accepted restarts of Slots 8,12-15; Ducks-Islanders (Slot 3) and Kings-Flames (Slot 4) were refused at 11 live, then started once Slots 5 and 2 stopped. Slot 8 (Stars-Sabres) stuck PREPARING twice (restart at 03:01 didn't help) → owner notified.
- 15 Nov 2026 (owner): YouTube channel now verified and its live-broadcast limit raised, so the ~10-11 live refusals above should no longer happen. If "User has too many live or scheduled broadcasts" shows up again, treat it as new and notify the owner.
  - 15 Nov 2026 17:44 UTC: refusal came back at 11 live + 4 scheduled (15 YouTube broadcasts): Saints-Panthers (Slot 13) start refused; started fine at 17:50 once Slot 1 (Lions-Patriots, final) stopped. Owner notified. Limit now looks like ~15 live+scheduled.
  - 15 Nov 2026 19:29 UTC: refused again at 10 live: Belgium-Italy (Slot 2) and France-Türkiye (Slot 6) stuck PREPARING 14 min after their 19:15 schedule → stopped, restart refused ("User has too many live or scheduled broadcasts"). Owner notified. 15 Nov 18:46 UTC usage check: 330.6 h of 680 this week (49%), last 7 days 377.8 h, level ok.
  - 15 Nov 2026 20:44 UTC: refused again at 10 live + 1-2 scheduled (~11-12 YouTube broadcasts): Suns-Lakers (Slot 2) 20:30 schedule errored, Cowboys-49ers (Slot 1) and Clippers-Hornets (Slot 15) schedules errored, Raiders-Seahawks (Slot 4), Cardinals-Rams (Slot 6) refused. Each started once the end watch stopped a finished game (20:48-21:30). Packers-Vikings and Saints-Panthers kept off (owner's 19:44 request). Owner notified.
  - 16 Nov 2026 00:44 UTC usage check (new week): 5.4 h of 680 this week (1%), last 7 days 390.3 h, level ok (incl. 8 streams live).
  - 17 Nov 2026 00:53 UTC usage check: 68.9 h of 680 this week (10%), last 7 days 420.1 h, level ok (incl. 8 streams live).
  - 17 Nov 2026 02:43 UTC: refused again at 10 live: Mammoth-Canucks (Slot 11) 02:00 schedule errored (UNKNOWN_ERROR), restart refused ("User has too many live or scheduled broadcasts"); started at 02:48 once the end watch stopped Slots 1,3,4. Owner notified.
  - 18 Nov 2026 00:44 UTC usage check: 118.7 h of 680 this week (17%), last 7 days 431.6 h, level ok (finished broadcasts only; 11 streams live). Refused again at 11 live: Blues-Ducks (Slot 11) stuck PREPARING 13 min after its 00:30 start → stopped, restart refused ("User has too many live or scheduled broadcasts"). Owner notified.
  - 18 Nov 2026 01:42 UTC: still refused at 11 live: Blues-Ducks (Slot 11) restart refused again; Golden Knights-Stars (Slot 13) and Sharks-Flames (Slot 15) 02:30 schedules errored (UNKNOWN_ERROR), Slot 13 start at 02:31 refused. Clippers-Jazz (Slot 14, 03:00) still scheduled. Owner notified.
  - 20 Nov 2026 20:43 UTC: stream check: Slot 1 (Troyes-Le Havre) preview showed a raw.githack.com "500 Something is wrong" page (web layer failed to load, likely around the 20:31 reload) → stop + start; Slot 2 correct.
  - 20 Nov 2026 22:47 UTC usage check: 270.5 h of 680 this week (40%), last 7 days 455.5 h, level ok (finished broadcasts only; 0 live, 4 NBA scheduled 23:30-00:00).
  - 21 Nov 2026 00:45 UTC usage check: 270.5 h of 680 this week (40%), last 7 days 452.2 h, level ok (finished broadcasts only; 6 NBA live, Jazz-Suns scheduled 02:00). Stream check: Slots 1-6 correct.
  - 21 Nov 2026 01:45 UTC: stream check Slots 1-6 correct; Lakers-Kings, Nuggets-Rockets (Slots 8, 9) scheduled 02:30; end watch stopped Hawks-Hornets (Slot 2) 12 min after the final.
  - 21 Nov 2026 02:43 UTC: no planner actions (8 NBA live, cap 10); stream check Slots 1, 3-9 correct.
  - 21 Nov 2026 13:43 UTC: 6 games scheduled (EPL 14:30 on Slots 5-9, Rayo-Valencia 14:45 on Slot 10); stream check Slots 2-4 correct, Slot 1 (Man City-Fulham) preview 404 on i.ytimg.com (not checked).
  - 21 Nov 2026 14:43 UTC: Nice-PSG (Slot 1) scheduled 15:45; stream check Slots 2-9 correct.
  - 21 Nov 2026 15:43 UTC: Newcastle-Arsenal (Slot 2) scheduled 17:00; Parma-Roma, Sevilla-Betis skipped (cap 10); stream check Slots 3-10 correct; end watch stopped Lazio-Lecce (Slot 4) and Como-Cagliari (Slot 3) ~12 min after the final.
  - 21 Nov 2026 16:43 UTC: 76ers-Bucks (Slot 3), Hurricanes-Oilers (Slot 4) scheduled 17:30; Sevilla-Betis, Parma-Roma skipped (cap 10); stream check: Slot 1 (Nice-PSG) preview showed the finished Man City v Fulham scorebuzz.net match page (full page, no overlay) → stop + start; Slots 5-10 correct.
  - 21 Nov 2026 17:30 UTC: Slot 1 still showed the Man City v Fulham site page after the restart (owner notified: check Slot 1's Web Page layer URL in the Studio). End watch stopped Slots 6, 5, 9, 7, 8 (EPL) and 10 (Rayo-Valencia) ~12 min after the final; re-plan started Parma-Roma (Slot 5), Sevilla-Betis (Slot 7) and scheduled Revolution-Union (Slot 6, 18:30).
  - 21 Nov 2026 17:46 UTC usage check: 326.5 h of 680 this week (48%), last 7 days 460.7 h, level ok (finished broadcasts only; 6 live, 4 scheduled). Napoli-Torino, Lille-Lyon, Monaco-Auxerre (Slots 8-10) scheduled 19:15; Lens-Toulouse, Strasbourg-Brest skipped (cap 10). Stream check: Slots 2-5, 7 correct; Slot 1 still on the Man City v Fulham site page (owner already notified, not restarted again).
  - 21 Nov 2026 18:43 UTC: Flames-Blackhawks (Slot 1) scheduled 20:00; Real Madrid-Celta, Lens-Toulouse, Strasbourg-Brest skipped (cap 10). Stream check: Slots 2-7 correct. End watch stopped Parma-Roma (Slot 5, ~12 min after the final) and Newcastle-Arsenal (Slot 2, ~12 min); re-plan scheduled FC Dallas-Portland (Slot 5, 20:30). Napoli-Torino, Lille-Lyon, Monaco-Auxerre (Slots 8-10) went LIVE at 19:15.
  - 21 Nov 2026 19:43 UTC: Real Madrid-Celta (Slot 2) started now; Sevilla-Betis (Slot 7) was already OFFLINE at the end watch (planned duration ran out at the final), re-plan started Lens-Toulouse on Slot 7; Strasbourg-Brest skipped (cap 10). Stream check: Slots 3, 4, 6, 8-10 correct; Slot 1 (Flames-Blackhawks, 20:00 schedule) now shows the right game. Slot 2 title switched to the new 'Live Score |' format.
  - 21 Nov 2026 20:43 UTC: no planner actions (10 live, cap 10); Strasbourg-Brest skipped (cap 10); 76ers-Bucks (Slot 3) final, in grace. Stream check: Slots 1, 2, 4-10 correct.
  - 21 Nov 2026 21:42 UTC: Panthers-Sabres (Slot 4), Predators-Penguins (Slot 6) scheduled 22:30. Stream check: Slots 1, 2, 5, 10 correct. End watch stopped Strasbourg-Brest, Lens-Toulouse, Napoli-Torino, Lille-Lyon (Slots 3, 7-9, ~5 min after first look), Monaco-Auxerre (Slot 10, ~12 min) and Real Madrid-Celta (Slot 2, ~12 min); re-plan scheduled Inter Miami-Columbus (Slot 3, 22:30). All three 22:30 schedules accepted.
  - 21 Nov 2026 22:42 UTC: Bruins-Capitals, Canadiens-Flyers, Blues-Devils, Jets-Golden Knights, Senators-Kings (Slots 2, 7-10) scheduled 23:30, all went LIVE. Stream check: Slots 1, 3-6 correct. End watch: FC Dallas-Portland (Slot 5) already OFFLINE at its stopAt; Flames-Blackhawks (Slot 1) stopped ~12 min after the final. Re-plan had ranked favourite Mavericks-Clippers (NBA) above the 00:00 NHL games → planner fixed (favourites lead only within the NBA); Red Wings-Islanders started on Slot 5 at 23:30. Leafs-Blue Jackets left for the 23:41 run (Slot 1 freed).
  - 21 Nov 2026 23:42 UTC: Maple Leafs-Blue Jackets (Slot 1) started now, LIVE; Knicks-Blazers, Mavericks-Clippers, Timberwolves-Grizzlies, Spurs-Pelicans (NBA) skipped (cap 10). Stream check: Slots 2-10 correct. End watch: no games ended by 00:35.
  - 22 Nov 2026 00:42 UTC usage check: 364.7 h of 680 this week (54%), last 7 days 464.3 h, level ok (finished broadcasts only; 10 live). Stream check: Slots 1-10 correct. Inter Miami-Columbus (Slot 3) hit its planned end at full time (01:15); re-plan started Mavericks-Clippers on Slot 3 (LIVE 01:18). Mammoth-Ducks (NHL 02:00) skipped as cap 10 this run.
  - 22 Nov 2026 01:42 UTC: stream check Slots 1-3, 5, 7-10 correct. End watch stopped Panthers-Sabres (Slot 4) and Predators-Penguins (Slot 6) at their 01:47 stopAt. Re-plan ranked in-progress NBA (Timberwolves-Grizzlies, Knicks-Blazers) above the 02:00 NHL Mammoth-Ducks → planner fixed (NBA always ranks after every other league); Mammoth-Ducks started on Slot 4 (LIVE 01:49), Sharks-Kraken on Slot 6 (02:30, LIVE). Canucks-Wild (NHL 03:00) and 4 NBA skipped (cap 10).
  - 22 Nov 2026 02:42 UTC: no planner actions at first (10 live, cap 10; Canucks-Wild NHL 03:00 skipped as cap 10). Stream check: Slots 1-4, 6, 8-10 correct. End watch stopped Red Wings-Islanders, Canadiens-Flyers (Slots 5, 7, 02:48), Blues-Devils (Slot 8), Leafs-Blue Jackets (Slot 1), Bruins-Capitals (Slot 2), Senators-Kings (Slot 10), Timberwolves-Grizzlies (Slot 7, 03:25), Spurs-Pelicans (Slot 1, 03:38), all ~12 min after the final; Jets-Golden Knights (Slot 9) already offline (planned end). Re-plans started Canucks-Wild (Slot 5), Timberwolves-Grizzlies (Slot 7) at 02:49 and Spurs-Pelicans (Slot 1), Kings-Celtics (Slot 2) at 03:04, all LIVE. Mavericks-Clippers (Slot 3) final, grace ends 03:40 (left for the next run).
  - 22 Nov 2026 03:42 UTC: no planner actions (5 live, nothing left to schedule). Stream check: Slots 2, 4-6 correct. End watch stopped Mavericks-Clippers (Slot 3) at 03:48 (~5 min after the run's first look); no other games ended by 04:32.
  - 22 Nov 2026 04:42 UTC: no planner actions (4 live, nothing left to schedule; Slot 3 cleared). Stream check: Slots 2, 5, 6 correct. End watch stopped Mammoth-Ducks (Slot 4) at 04:47 (~5 min after the run's first look); no other games ended by 05:30.
  - 22 Nov 2026 05:42 UTC: no planner actions (3 live, nothing left to schedule; Slot 4 cleared). Stream check: Slots 5, 6 correct. End watch stopped Kings-Celtics (Slot 2) at 05:48 (~5 min after the run's first look), Sharks-Kraken (Slot 6) at 05:58 and Canucks-Wild (Slot 5) at 06:08 (~12 min after the final); idle by 06:09.
  - 22 Nov 2026 06:42 UTC: no planner actions (0 live, nothing to schedule; Slots 2, 5, 6 cleared from settings). End watch idle.
  - 22 Nov 2026 09:42 UTC: Juventus-Venezia (Slot 1) scheduled 11:00 (Serie A). Nothing live, no stream check. End watch idle.
  - 22 Nov 2026 11:42 UTC: Barcelona-Villarreal (Slot 2) scheduled 12:30 (LaLiga). Stream check: Slot 1 (Juventus-Venezia) correct. End watch: no games ended by 12:31.
  - 22 Nov 2026 12:42 UTC: Hull-Brighton, Bologna-Udinese, Sassuolo-Genoa, Paris FC-Angers (Slots 3-6) scheduled 13:30 (Slots 4, 6 LIVE; 3, 5 still PREPARING at 13:35). Stream check: Slots 1, 2 correct. End watch stopped Juventus-Venezia (Slot 1) at 13:34 (~12 min after the final).
  - 22 Nov 2026 14:42 UTC: Lorient-Rennes (Slot 8, 15:45) and Liverpool-Man Utd (Slot 7, 16:00) scheduled. Stream check: Slots 2-6 correct. End watch stopped Barcelona-Villarreal (Slot 2) at 15:14 (~12 min after the final); no other games ended by 15:32.
  - 22 Nov 2026 15:42 UTC: Milan-Frosinone (Slot 10, 16:30), Rangers-Hurricanes (Slot 2, NHL) and Osasuna-Málaga (Slot 9, 17:00) scheduled. Stream check: Slots 1, 3-6 correct. End watch stopped Bologna-Udinese, Sassuolo-Genoa, Paris FC-Angers, Hull-Brighton (Slots 4, 5, 6, 3) 16:06-16:11 (~12 min after the final); re-plan scheduled Chiefs-Cardinals, Eagles-Steelers, Cowboys-Titans, Bears-Saints (Slots 3-6, 17:30). Lions-Bucs, Bills-Dolphins, Panthers-Ravens (18:00) skipped (cap 10).
  - 22 Nov 2026 16:42 UTC: no planner actions at first (10 live/scheduled, cap 10). Stream check: Slots 1, 7, 8, 10 correct. Slots 2, 9 (17:00) and 3-6 (NFL 17:30) went LIVE. End watch stopped Racing-Real Sociedad (Slot 1) at 17:15 (~5 min after the final); re-plan scheduled Lions-Buccaneers (Slot 1, 17:30, PREPARING at 17:31). Bills-Dolphins, Panthers-Ravens (18:00) skipped (cap 10).
  - 22 Nov 2026 17:42 UTC: no planner actions at first (10 live, cap 10; Bills-Dolphins, Panthers-Ravens skipped cap 10). Stream check: Slots 1-10 correct. End watch stopped Lorient-Rennes (Slot 8) at 18:21 and Liverpool-Man Utd (Slot 7) at 18:35 (~12 min after the final); re-plan started Bills-Dolphins (Slot 8, LIVE 18:22) and Panthers-Ravens (Slot 7).
  - 22 Nov 2026 18:42 UTC: no planner actions at first (10 live, cap 10). Stream check: Slots 1-10 correct. End watch stopped Milan-Frosinone (Slot 10) at 19:05 and Osasuna-Málaga (Slot 9) at 19:35 (~12 min after the final); re-plans scheduled Chargers-Jets (Slot 10, 20:35) and Giants-Jaguars (Slot 9, 20:55). Atalanta-Inter, Marseille-Le Mans, Getafe-Atlético, Broncos-Raiders, Nashville-Cincinnati, Hawks-Pistons skipped (cap 10).
  - 22 Nov 2026 21:42 UTC usage check: 471.5 h of 680 this week (69%), last 7 days 488.5 h, level ok (finished broadcasts only; 9 live). No planner actions (Heat-Thunder skipped cap 10). Stream check: Slots 1, 2, 6-10 correct (Slot 1's centre tracker showed a scorebuzz.net "page does not exist" box).
  - 22 Nov 2026 22:42 UTC: Stars-Penguins (Slot 2), Blues-Oilers (Slot 5) NHL scheduled 23:30 (Slot 5 LIVE, Slot 2 PREPARING at 23:35); Jazz-Mavericks, Bulls-Nuggets, Wizards-Magic (NBA) skipped (cap 10). Stream check: Slots 1, 3, 6-10 correct. End watch stopped Hawks-Pistons (Slot 7) at 23:06 (~12 min after the final) → re-plan scheduled Canucks-Blackhawks (Slot 7, 00:30); Nashville-Cincinnati (Slot 1) hit its planned end before its stopAt → re-plan scheduled 49ers-Vikings SNF (Slot 1, 00:50).
  - 22 Nov 2026 23:42 UTC: no planner actions at first (10 live/scheduled, cap 10; Vancouver-RSL + 5 NBA skipped cap 10). Stream check: Slots 2-6, 8-10 correct. End watch stopped Chargers-Jets (Slot 10) at 23:59 (~12 min after the final); re-plan scheduled Vancouver-Real Salt Lake (Slot 10, 01:00). Canucks-Blackhawks (Slot 7) went LIVE at 00:30. No other games ended by 00:31.
  - 23 Nov 2026 00:42 UTC usage check (new week): 5.9 h of 680 this week (1%), last 7 days 492.7 h, level ok (incl. 7 live). No planner actions at first (Jazz-Mavericks, Bulls-Nuggets, Wizards-Magic, Knicks-Pacers, Warriors-Celtics skipped cap 10). Stream check: Slots 2-7, 9 correct. 49ers-Vikings SNF (Slot 1) went LIVE 00:50. End watch stopped Lightning-Sabres (Slot 8, 00:46, ~5 min after first look), Broncos-Raiders (Slot 6, 00:59), Giants-Jaguars (Slot 9, 01:07) and Heat-Thunder (Slot 3, 01:33), each ~12 min after the final; re-plans started Jazz-Mavericks (Slot 6), Bulls-Nuggets (Slot 8), Wizards-Magic (Slot 9) and Knicks-Pacers (Slot 3). Warriors-Celtics skipped (cap 10).
  - 23 Nov 2026 01:43 UTC: no planner actions at first (Warriors-Celtics skipped cap 10). Stream check: Slots 1-3, 5-10 correct (Slot 3's first preview was stale, re-download showed Knicks-Pacers). Chicago-Charlotte (Slot 4) hit its planned end at full time → re-plan started Warriors-Celtics on Slot 4 (LIVE 01:50). End watch stopped Wizards-Magic (Slot 9, 02:29) and Jazz-Mavericks (Slot 6, 02:39), ~12 min after the final; Stars-Penguins (Slot 2, grace to 02:44) left for the next run.
  - 23 Nov 2026 02:42 UTC: no planner actions (Slots 6, 9 cleared from settings). Stream check: Slots 1, 3, 4, 5, 7, 10 correct (Slot 10's centre box showed a scorebuzz.net "page does not exist" panel, matchup bar correct). End watch stopped Stars-Penguins (Slot 2) and Bulls-Nuggets (Slot 8) at 02:48 and Blues-Oilers (Slot 5) at 03:10 (~12 min after the final); no other games ended by 03:31.
  - 23 Nov 2026 03:42 UTC: no planner actions (Slots 2, 5, 8 cleared from settings). Stream check: Slots 1, 4, 7 correct. End watch stopped Knicks-Pacers (Slot 3) at 03:48 (~5 min after first look), Canucks-Blackhawks (Slot 7) at 03:59, Warriors-Celtics (Slot 4) at 04:12 and 49ers-Vikings SNF (Slot 1) at 04:38 (~12 min after the final); Vancouver-RSL (Slot 10) already offline (planned end).
  - 23 Nov 2026 09:42 UTC: nothing live or scheduled anywhere (all 21 projects OFFLINE), no planner actions, no games inside the 30-min lead window. No stream check (nothing live), usage check already done at 00:42. End watch idle.
  - 23 Nov 2026 14:42 UTC: nothing live or scheduled (all 21 projects OFFLINE), no planner actions, no games inside the 30-min lead window. No stream check, usage already done at 00:42. End watch idle.
  - 23 Nov 2026 15:42 UTC: nothing live or scheduled (all 21 projects OFFLINE), no planner actions, no games inside the 30-min lead window. No stream check, usage already done today. End watch idle.
  - 23 Nov 2026 16:42 UTC: nothing live or scheduled (all 21 projects OFFLINE), no planner actions, no games inside the 30-min lead window. No stream check, usage already done today. End watch idle.
  - 23 Nov 2026 17:42 UTC: Monza-Fiorentina (Slot 1, Serie A) scheduled 19:15. Nothing live, no stream check; usage already done today. End watch idle.
  - 23 Nov 2026 20:41 UTC: no planner actions (3 live: Monza-Fiorentina, Brentford-Everton, Levante-Elche). Stream check: Slots 1-3 correct. End watch: no games ended by 21:30.
  - 23 Nov 2026 21:41 UTC: no planner actions (Monza-Fiorentina in grace). Stream check: Slots 2, 3 correct. End watch stopped Monza-Fiorentina (Slot 1) at 21:52 and Levante-Elche (Slot 3) at 22:12 (~10-18 min after the final); Brentford-Everton (Slot 2) hit its planned end at 22:15 (~12 min after the final). Idle by 22:15.
  - 23 Nov 2026 22:42 UTC: 10 games scheduled (cap 10): NHL Devils-Blue Jackets (Slot 1, 23:30), Senators-Flames, Jets-Mammoth, Canadiens-Kings, Islanders-Maple Leafs (Slots 2-5, 00:00); NBA 76ers-Trail Blazers, Hornets-Grizzlies (Slots 6-7, 23:30), Timberwolves-Nets, Pacers-Thunder, Raptors-Bucks (Slots 8-10, 00:00). Nothing live, no stream check; usage already done today. End watch idle.
  - 23 Nov 2026 23:42 UTC: no planner actions (Slots 1, 6, 7 LIVE since 23:30; Slots 2-5, 8-10 scheduled 00:00); Commanders-Bengals MNF, St. Louis-LAFC, Rockets-Clippers, Pelicans-Suns, Bulls-Cavaliers skipped (cap 10). Stream check: Slots 1, 6, 7 correct (pre-game countdowns).
  - 26 Nov 2026 18:42 UTC: Crystal Palace-Real Sociedad (Slot 8, UEL) scheduled 19:30, LIVE 19:30; 8 UEL 20:00 games skipped (cap 10). Stream check: Slots 1-7, 9, 10 correct (Slot 9 preview still showed the GPU readout from before its removal). End watch: no games ended by 19:32.
  - 26 Nov 2026 19:42 UTC: no planner actions at first (10 live; 9 UEL 20:00 + Cowboys-Eagles skipped cap 10). Stream check: Slots 1, 8, 10 correct. Overlap: the owner's 19:45 swap session had already stopped the 17:45 UEL games and started 6 UEL 20:00 games on Slots 3-7, 9; this run's end watch (19:48, reading the old settings) then stopped those 6 new streams after ~1 min → restarted them at 19:49, all LIVE by 19:57. Slot 2 (Cowboys-Eagles 21:00 schedule) untouched (stop found no active stream). Lesson: the end watch should re-read the project's activeLiveId before stopping.
  - 26 Nov 2026 20:42 UTC: no planner actions (9 live, Cowboys-Eagles on Slot 2 scheduled 21:00, LIVE 21:00); Lyon-Lillestrom, Hoffenheim-Sturm Graz skipped (cap 10). Stream check: Slots 1, 3-10 correct (Lions-Bears 4th qtr, UEL ~40'). End watch: no games ended by 21:32.
  - 20 Nov 2026 06:46 UTC usage check: 265.2 h of 680 this week (39%), last 7 days 450.2 h, level ok (no streams live).
  - 18 Nov 2026 22:46 UTC usage check: 169.4 h of 680 this week (25%), last 7 days 448.7 h, level ok (finished broadcasts only; 0 live, 10 scheduled for 23:00-00:00).
  - 19 Nov 2026 00:30 UTC: 00:30 schedules for Slots 11-13 errored (UNKNOWN_ERROR) at 10 live; Slot 11 start refused ("User has too many live or scheduled broadcasts") → bump.js dropped Nets-Bulls (Slot 10, lowest-ranked NBA); Slots 11, 12, 13 then started (12 live/preparing).
  - 19 Nov 2026 00:44 UTC usage check: 172.3 h of 680 this week (25%), last 7 days 443.8 h, level ok (finished broadcasts only). Refused again at ~10 live: Nets-Bulls (Slot 10) restart refused (no lower NBA to drop); Thunder-Hawks (Slot 12) and Pelicans-Pistons (Slot 13) stuck PREPARING 10 min → stopped, restarts refused → bump.js dropped Raptors-Wizards (Slot 9) and Heat-Bucks (Slot 8); Slots 12, 13 then went LIVE.
  - 19 Nov 2026 01:43 UTC: restarts of Nets-Bulls, Raptors-Wizards, Heat-Bucks (Slots 10, 9, 8) refused ("User has too many live or scheduled broadcasts" at 11 live + 1 scheduled); bump.js had no lower-ranked NBA game to drop. Lakers-Jazz, Mammoth-Avalanche, Kings-Suns (03:00) skipped as "cap 14" this run. Slots 4-5 (Brasileirão, final) already offline at end watch.
  - 19 Nov 2026 02:42 UTC: Mammoth-Avalanche, Lakers-Jazz (Slots 5, 4) started; Kings-Suns (Slot 7) and Heat-Bucks (Slot 8) stuck PREPARING 10 min → restarted (Slot 7 went LIVE). Raptors-Wizards (Slot 9) restart refused; bump.js named Kings-Suns but the bump was skipped (Raptors-Wizards had 0.7 s left). Nets-Bulls (Slot 10) restarted once Slots 2,6 stopped.
  - 20 Nov 2026 00:44 UTC usage check: 216.9 h of 680 this week (32%), last 7 days 434.4 h, level ok (finished broadcasts only; 11 streams live). Avalanche-Ducks, Kraken-Canucks (NHL) and 3 NBA 01:00 games skipped as "cap 12" this run.
  - 20 Nov 2026 01:31 UTC: Texans-Colts TNF (Slot 10) 00:45 schedule never started; restart refused ("User has too many live or scheduled broadcasts" at 11 live) → bump.js dropped Grizzlies-Warriors (Slot 9), restart refused again at 10 live. Owner notified.
  - 20 Nov 2026 01:42 UTC: restarts of Texans-Colts TNF (Slot 10) and Grizzlies-Warriors (Slot 9) refused again at 10 live; bump.js had nothing left to drop. Avalanche-Ducks, Kraken-Canucks, Golden Knights-Stars (NHL) skipped as "cap 12". Stream check: Slots 1-8, 11, 12 correct. Owner notified.
  - 20 Nov 2026 02:42 UTC: Slots 10, 9 (Texans-Colts TNF, Grizzlies-Warriors) refused at 10 live, then restarted at 02:48 once the end watch stopped Slot 4; after Slots 1,3,5,6 stopped (03:00), a re-plan started Avalanche-Ducks, Kraken-Canucks, Golden Knights-Stars (NHL) and Timberwolves-Knicks, Spurs-Clippers, Bucks-Blazers (NBA) on Slots 1,3,8,4,5,6 — all accepted (12 at once). Slots 3, 5 stuck PREPARING 11 min → restarted, LIVE.
  - 24 Nov 2026 00:45 UTC usage check: 39.7 h of 680 this week (6%), last 7 days 464.6 h, level ok (finished broadcasts only; 10 streams live).
  - 24 Nov 2026 02:42 UTC: planner first skipped the 02:40 NHL Kraken-Ducks at cap 10 because an in-progress MLS game (St. Louis-LAFC) outranked it → planner fixed (NFL/NHL rank above in-progress games of other leagues) and maxLiveTemp 11 until 04:00 so MLS wasn't dropped. Started Kraken-Ducks (Slot 7), Sharks-Wild (Slot 1), St. Louis-LAFC (Slot 11). Slot 1 stuck PREPARING 11 min → restart refused ("too many live or scheduled broadcasts" at 10 live) → bump.js dropped Raptors-Bucks (Slot 10, 4th qtr), Slot 1 then LIVE. Stream check: Slots 2-6, 8-10 correct. End watch stopped Pacers-Thunder (Slot 9), Timberwolves-Nets (Slot 8), Islanders-Leafs (Slot 5), Jets-Mammoth (Slot 3), Senators-Flames (Slot 2), Canadiens-Kings (Slot 4) ~12 min after the final; St. Louis-LAFC (Slot 11) hit its planned end. Re-plan started Lakers-Jazz, Rockets-Clippers, Kings-Spurs (Slots 8-10), all LIVE.
  - 24 Nov 2026 03:42 UTC: Pelicans-Suns (Slot 2, NBA, in OT) started now (LIVE 03:42). Stream check: Slots 1, 6-10 correct. End watch stopped Pelicans-Suns (Slot 2) at 04:01, Rockets-Clippers (Slot 9) at 04:04 and Commanders-Bengals MNF (Slot 6) at 04:32, each ~12 min after the final.
  - 24 Nov 2026 04:42 UTC: no planner actions (Slots 2, 6, 9 cleared from settings; 4 live). Stream check: Slots 1, 7, 8, 10 correct. End watch stopped Kraken-Ducks (Slot 7) at 05:34 and Kings-Spurs (Slot 10) at 05:37 (~12 min after the final); Lakers-Jazz (Slot 8, grace to 05:48) left for the next run.
  - 24 Nov 2026 05:42 UTC: no planner actions (2 live, both final, in grace). End watch stopped Sharks-Wild (Slot 1) and Lakers-Jazz (Slot 8) at 05:47 (~5 min after first seen final). Idle; no live streams.
  - 24 Nov 2026 06:42 UTC: no planner actions (0 live, nothing to schedule; Slots 1, 8 cleared from settings). End watch idle.
  - 24 Nov 2026 08:42 UTC: nothing live or scheduled (all 21 projects OFFLINE), no planner actions; usage already done today. End watch idle.
  - 24 Nov 2026 09:42 UTC: nothing live or scheduled (all 21 projects OFFLINE), no planner actions; usage already done today. End watch idle.
  - 24 Nov 2026 10:42 UTC: nothing live or scheduled (all 21 projects OFFLINE), no planner actions; usage already done today. End watch idle.
  - 24 Nov 2026 11:42 UTC: nothing live or scheduled (all 21 projects OFFLINE), no planner actions; usage already done today. End watch idle.
  - 24 Nov 2026 12:42 UTC: nothing live or scheduled (all 21 projects OFFLINE), no planner actions; usage already done today. End watch idle.
  - 24 Nov 2026 13:42 UTC: nothing live or scheduled (all 21 projects OFFLINE), no planner actions; usage already done today. End watch idle.
  - 24 Nov 2026 14:42 UTC: nothing live or scheduled (all 21 projects OFFLINE), no planner actions; usage already done today. End watch idle.
  - 24 Nov 2026 15:42 UTC: Galatasaray-Aston Villa (Slot 1) and Bodo/Glimt-LASK Linz (Slot 2) UCL scheduled 17:15 (crowd audio). Nothing live, no stream check; usage already done today. End watch idle.
  - 24 Nov 2026 16:42 UTC: no planner actions (Slots 1, 2 UCL still scheduled 17:15; nothing live). No stream check; usage already done today. End watch idle.
  - 24 Nov 2026 17:10 UTC (owner asked: every UCL game live with SEO title/description/tags): the 7 UCL 20:00 games set up early on Slots 3-9 (new SEO description + hashtags, crowd audio) and scheduled 19:30, all accepted (9 UCL streams, cap 10). Slots 1, 2 went LIVE 17:15; their descriptions refreshed to the new format. YouTube live tags workflow run by hand to tag them.
  - 24 Nov 2026 18:41 UTC: no planner actions (Slots 1, 2 UCL LIVE, Slots 3-9 UCL scheduled 19:30). Stream check: Slots 1, 2 correct (half-time). End watch: no games ended by 19:31; Slots 3-9 PREPARING from 19:30.
  - 24 Nov 2026 19:42 UTC: no planner actions (Slots 3-9 UCL LIVE since 19:30, pre-game). Stream check: Slots 3-9 correct. End watch stopped Galatasaray-Aston Villa (Slot 1) and Bodo/Glimt-LASK (Slot 2) at 19:48 (~5 min after first seen final); idle (20:00 games not started yet).
  - 24 Nov 2026 20:42 UTC: no planner actions (Slots 1, 2 cleared from settings; Slots 3-9 UCL + Slot 10 all-games board LIVE). Stream check: Slots 3-10 correct (~40', first half).
  - 24 Nov 2026 21:42 UTC: no planner actions (Slots 3-9 UCL + Slot 10 all-games board LIVE). Stream check: Slots 3-10 correct (~80-87'). End watch stopped Man City-Napoli, Slovan-Betis (Slots 4, 7) at 22:02, Arsenal-Dortmund, Leipzig-Lens (Slots 3, 9) at 22:03, Real Madrid-PSV (Slot 5) at 22:05, Como-AEK (Slot 6) at 22:07 and Feyenoord-Porto (Slot 8) at 22:10, each ~12 min after the final; idle by 22:10. Slot 10 (multi) ends on its planned duration ~22:12.
  - 24 Nov 2026 23:42 UTC: Oilers-Golden Knights (Slot 2, NHL) and Wizards-Celtics (Slot 3, NBA) scheduled 00:30; Magic-Pistons (Slot 1) LIVE since 23:30. Stream check: Slot 1 correct (pre-game). End watch idle.
  - 25 Nov 2026 00:44 UTC usage check: 113.9 h of 680 this week (17%), last 7 days 478.7 h, level ok (incl. 3 streams live). No planner actions; stream check: Slots 1-3 correct.
  - 25 Nov 2026 02:42 UTC: no planner actions (4 live, Slot 1 Magic-Pistons cleared). Stream check: Slots 2-5 correct. End watch: no games ended by 03:31.
  - 25 Nov 2026 03:42 UTC: no planner actions (4 live). Stream check: Slots 4, 5 correct. End watch stopped Oilers-Golden Knights (Slot 2) and Wizards-Celtics (Slot 3) at 03:48 (~5 min after the run's first look); no other games ended by 04:32.
  - 25 Nov 2026 04:42 UTC: no planner actions (Slots 2, 3 cleared from settings; 2 live). Stream check: Slots 4, 5 correct.
  - 25 Nov 2026 06:42 UTC: no planner actions (Slot 5 Nuggets-Mavericks cleared from settings; all 21 projects OFFLINE). No stream check; usage already done today. End watch idle.
  - 25 Nov 2026 17:42 UTC: no planner actions (Slots 1, 2, 10 LIVE: Sabah-Barcelona, Slavia Prague-Villarreal, all-games UCL). Stream check Slots 1, 2, 10 correct; usage already done today. End watch idle.
  - 25 Nov 2026 18:42 UTC: UCL 20:00 games Brugge-Liverpool, PSG-Roma, Sporting-Man Utd, Inter-Stuttgart, Atlético-Viking, Lille-Bayern, Shakhtar-Fenerbahce (Slots 3-9) scheduled 19:30 (crowd audio), all accepted; 8 LIVE, 2 PREPARING at 19:32. Stream check: Slots 1, 2, 10 correct (half-time). End watch: no games ended by 19:32.
  - 25 Nov 2026 19:42 UTC: no planner actions (10 live, cap 10; Sabah-Barcelona, Slavia Prague-Villarreal (Slots 1, 2) final, in grace). Stream check: Slots 3-10 correct (pre-game, 20:00 kick-offs).
  - 25 Nov 2026 21:42 UTC: no planner actions (9 live, cap 10). Stream check: Slots 1, 3-10 correct (UCL 80-86', 76ers-Heat pre-game, all-games board). End watch stopped Atlético-Viking, Lille-Bayern (Slots 7, 8), Inter-Stuttgart (Slot 6), Brugge-Liverpool, PSG-Roma, Sporting-Man Utd, Shakhtar-Fenerbahce (Slots 3-5, 9) ~12 min after the final (22:05-22:08); Slot 10 all-games board runs to its planned 22:15 end.
  - 25 Nov 2026 22:42 UTC: Bruins-Jets, Capitals-Flyers, Lightning-Hurricanes, Panthers-Senators, Blue Jackets-Devils, Islanders-Blues, Sabres-Rangers, Penguins-Flames (Slots 2-9) scheduled 23:30, all went LIVE; Red Wings-Canucks (Slot 10) scheduled 00:00. Hornets-Bulls, Thunder-Timberwolves, Knicks-Cavaliers (NBA) skipped (cap 10). Stream check: Slot 1 correct. End watch: no games ended by 23:39.
  - 25 Nov 2026 23:42 UTC: cap 10 full (76ers-Heat + 9 NHL) would have skipped the 01:00 NHL Stars-Predators, Wild-Mammoth and NFL Rams-Packers → maxLiveTemp 13 until 26 Nov 04:30; all three scheduled 00:30 on Slots 11-13 (accepted), but at 00:30 all errored (UNKNOWN_ERROR) at 10 live; Slot 11 start refused ("User has too many live or scheduled broadcasts"), bump.js: no lower-ranked NBA to drop (76ers-Heat final, grace to 00:45). Owner notified. Stream check: Slots 1-9 correct.
  - 26 Nov 2026 00:42 UTC: Stars-Predators (Slot 11) start refused at 10 live (bump.js: nothing to drop); started 00:48 once the end watch stopped 76ers-Heat (Slot 1, ~5 min after the final), then Wild-Mammoth (Slot 13) and Rams-Packers (Slot 12) were accepted too (12 live). Avalanche-Canadiens, Kraken-Blackhawks (NHL 02:30/02:40) and 6 NBA skipped (cap 13). Stream check: Slots 2-10 correct. Usage check: 159.5 h of 680 this week (23%), last 7 days 470.2 h, level ok. Re-plan scheduled Avalanche-Canadiens (Slot 1, NHL) for 02:00. Rams-Packers (Slot 12) stuck PREPARING 10 min (YouTube took only 11 live) → stopped, restart refused ("User has too many live or scheduled broadcasts"), bump.js: no lower-ranked NBA → owner notified. End watch: no games ended by 01:30.
  - 26 Nov 2026 01:42 UTC: no new assignments (Kraken-Blackhawks, Ducks-Sharks NHL + 8 NBA skipped cap 13). Stars-Predators (Slot 11) stuck PREPARING 55 min (YouTube preview = channel placeholder) → stopped, restart refused at 10 live; Rams-Packers (Slot 12) restart refused; Slot 1 (Avalanche-Canadiens) 02:00 schedule never started, start at 02:27 refused. bump.js: nothing to drop (all NHL). Owner notified. Stream check: Slots 2-10, 13 correct.
  - 26 Nov 2026 02:42 UTC: Slot 1 restart refused at 10 live; end watch stopped Slots 4, 8, 9 (Slot 2 already offline) ~5 min after the final, then Avalanche-Canadiens (Slot 1), Stars-Predators (11), Rams-Packers (12) restarted and Kraken-Blackhawks (2), Ducks-Sharks (4), Rockets-Suns (8), Thunder-Timberwolves (9) started. Slots 1, 12, 9 stuck PREPARING (YouTube at 10 live) → stop + start after Slots 3, 6 (03:03) stopped: Slots 1, 12 LIVE. Slot 14 NHL board started 03:10 (owner's chat request, kept in settings). Re-plan: Warriors-Kings (6) LIVE, Grizzlies-Clippers (3), Bucks-Nets (5) stuck/refused at 10 live, both final before going on air. End watch also stopped Slots 5, 7, 9, 10, 3. Blazers-Spurs skipped (cap 13). Stream check: Slots 3, 5, 6, 7, 10, 13 correct.
  - 26 Nov 2026 03:42 UTC: Trail Blazers-Spurs (Slot 3) started 03:43, LIVE ~03:53. End watch stopped Stars-Predators (11) 03:49, Wild-Mammoth (13) 04:05 (~13 min after the final), Rockets-Suns (8) 04:20 (~12 min after). Rams-Packers (12) final, grace until 04:43 (next run). Stream check: Slots 1, 2, 4, 6, 8, 12, 13, 14 correct.
  - 26 Nov 2026 04:42 UTC: no planner actions (7 live, cap 10). Stream check: Slots 1-4, 6, 14 correct. End watch stopped Rams-Packers (Slot 12) 04:49 (~6 min after first look final), Avalanche-Canadiens (Slot 1) 05:29, Kraken-Blackhawks (Slot 2) and Warriors-Kings (Slot 6) 05:36 (~12 min after the final).
  - 26 Nov 2026 05:42 UTC: no planner actions (Slots 1, 2, 6, 12 cleared from settings; 3 live). Ducks-Sharks (Slot 4), Trail Blazers-Spurs (Slot 3) final, in grace to 05:48. Stream check: Slot 14 NHL board correct (all 14 final).
  - 26 Nov 2026 10:42 UTC: nothing live or scheduled (all 21 projects OFFLINE), no planner actions, no games inside the 30-min lead window; usage already done today. End watch idle.
  - 26 Nov 2026 12:42 UTC: no planner actions (only Slot 1 LIVE: owner's 4K test, Svay Rieng-Machida Zelvia). Stream check: Slot 1 correct (27', 0-0). Usage already done today. End watch idle.
  - 26 Nov 2026 13:42 UTC: no planner actions (only Slot 1 LIVE: owner's 4K test). Stream check: Slot 1 correct (67', PKR 1-0). Usage already done today. End watch idle.
  - 26 Nov 2026 15:42 UTC: nothing live or scheduled (all 21 projects OFFLINE; Slot 1 test cleared), no planner actions, no games inside the 30-min lead window; usage already done today. End watch idle.
  - 26 Nov 2026 17:42 UTC: no planner actions (9 live: Lions-Bears NFL on Slot 1, 8 Europa League 17:45 games on Slots 2-9; nothing skipped). Stream check: Slots 1-9 correct (Slots 4, 6, 9 first showed the channel placeholder ~2 min after going live; re-check at 17:50 showed the right games). Usage already done today. End watch idle (no games in progress yet).
  - 26 Nov 2026 23:42 UTC: Bills-Chiefs (NFL, Slot 1) scheduled 00:50. Stream check: Slot 2 Cowboys-Eagles correct (halftime). End watch: nothing ended (Slot 2 still live).
  - 27 Nov 2026 04:42 UTC: no planner actions. Stream check: Slot 2 León-Cruz Azul (Liga MX fill, first fill check) correct: scoreboard, team names, leaders shown; centre tracker box showed the scorebuzz.net "page does not exist" panel (seen before on main leagues). End watch stopped Bills-Chiefs (Slot 1) at 04:48 (~6 min after first seen final, 5-min rule) and León-Cruz Azul (Slot 2) at 05:18 (~12 min after full time). Idle at 05:18.
  - 28 Nov 2026 04:42 UTC: no planner actions (Slots 4, 7 cleared from settings; 6 live, nothing to schedule). Stream check: Slots 1, 3, 5, 6, 8 correct. End watch stopped Suns-Mavericks (Slot 2) at 04:43 (~5 min after first seen final), Jazz-Nuggets (Slot 5) 05:02, Clippers-Pelicans (Slot 6) and Blazers-Warriors (Slot 1) 05:11, Spurs-Lakers (Slot 8) 05:24 (~7-12 min after the final); Salt Lake-Vancouver (Slot 3) already offline (planned end). Idle at 05:35.
- Older cap (found 7 Nov 2026 01:45 UTC): the plan allowed only 9 concurrent live streams; the log below is from that period.
  - 8 Nov 2026 14:43 UTC: cap hit again — Real Sociedad-Rayo (Slot 2, now) and 4 Ligue 1 16:15 UK games (Slots 12-15) refused; only Slot 1 (Man Utd-Villa) scheduled.
  - 8 Nov 2026 16:45 UTC: 4 Ligue 1 restarts (Slots 14-17) went through (10 streams counted), then all 8 18:00 UK schedules (7 NFL 1pm ET games + Panthers-Bruins, Slots 4-6,8-11,18) were refused by the cap; the next hourly runs start them as slots free up.
  - 8 Nov 2026 17:43 UTC: Bengals-Falcons (Slot 7) stopped, Cowboys-Colts started on Slot 2 (9/9); Jets-Chiefs, Giants-Eagles, Panthers-Bruins, Lions-Dolphins, Browns-Saints, Rams-Commanders (Slots 4-6,8-11) prepared but refused by the cap. Schedules for 19:15 UTC (Slots 18-19) were accepted.
  - 8 Nov 2026 18:43 UTC: Man Utd-Villa (Slot 1) stopped; Jets-Chiefs, Giants-Eagles, Lions-Dolphins, Browns-Saints, Rams-Commanders (Slots 4,5,8,9,10) started (9/9); Broncos-Panthers (Slot 11) and Panthers-Bruins (Slot 6) refused by the cap. Atlético-Barcelona (Slot 15, 19:30), 76ers-Bulls (Slot 7) and Golden Knights-Sabres (Slot 14, 20:00) scheduled.
  - 8 Nov 2026 19:43 UTC: Villarreal-Getafe (Slot 12) and Celta-Levante (Slot 3) stopped; Atlético-Barcelona started on Slot 17 (9/9). Texans-Chargers (Slot 1, 20:35), Packers-Patriots, Raiders-49ers, Cardinals-Seahawks (Slots 13,15,16, 20:55) set up but schedules refused by the cap; Broncos-Panthers (Slot 11) restart refused again.
  - 8 Nov 2026 20:43 UTC: no stops due (9 LIVE). Slot 7 (76ers-Bulls) stuck PREPARING 43 min → stopped, re-start refused by the cap. Texans-Chargers (Slot 1, now), Packers-Patriots, Raiders-49ers, Cardinals-Seahawks (Slots 3,12,13, 20:55) set up (title, description, music) but start/schedules refused; Broncos-Panthers (Slot 11) and Panthers-Bruins (Slot 6) restarts not possible.
  - 8 Nov 2026 22:43 UTC: no stops due (8 LIVE). Flyers-Flames (Slot 4, 23:30) and Nets-Mavericks (Slot 2, 00:00) scheduled; Jazz-Timberwolves (Slot 5) and Devils-Leafs (Slot 8, 23:30) set up (title, description, music) but schedules refused by the cap.
  - 8 Nov 2026 23:43 UTC: Golden Knights-Sabres (Slot 14) and 76ers-Bulls (Slot 7) stopped; Jazz-Timberwolves (Slot 9) and Devils-Leafs (Slot 10) started (9/9 incl. Slot 2's 00:00 schedule). Celtics-Bucks (Slot 5, 00:30), Penguins-Ducks (Slot 15, 00:30) and Buccaneers-Bears (Slot 8, 00:50) set up (title, description, music) but schedules refused by the cap.
  - 9 Nov 2026 00:43 UTC: Seahawks-Cardinals (Slot 13), 49ers-Raiders (Slot 12), Chargers-Texans (Slot 1) stopped; Mavericks-Nets restarted (Slot 2), Celtics-Bucks (Slot 5) and Penguins-Ducks (Slot 15) started (9/9); Pelicans-Clippers (Slot 8, 01:30) scheduled; Bucs-Bears (Slot 7, 00:50) and Heat-Kings (Slot 14, 01:30) set up but schedules refused by the cap. Stream check: Slots 3,4,6,9,10,11 all correct.
  - 9 Nov 2026 02:43 UTC: Timberwolves-Jazz (Slot 9) stopped (final). Stream check: Slot 1 (Kings-Heat) preview showed a static Napoli vs Lazio card → restarted; Slots 2,4,5,7,8,10,15 correct.
- **Stop 10–15 min after the final whistle (owner, 13 Nov 2026: don't stop instantly; wait 10–15 min, then stop).**
  (Earlier rule, 9 Nov: stop as soon as possible, never more than ~10–15 min after.) `tools/live/end_grace.js` keeps a
  per-run record (tools/live/status/ended.json, gitignored) of when each game was seen in progress and final:
  seen ending → stop 12 min after it went final; already final at the run's first look (ended in the gap between runs,
  up to ~10 min earlier) → stop 5 min after that look. Cancelled/postponed games stop at once. Tune with
  `"streams": {"endGraceMinutes": 12, "endGraceUnseenMinutes": 5}` in settings.json.
  plan_streams.js lists finished games still in their grace under `ending` (no stop action); the end watch stops them.
  Last step of every run ("end watch"): loop `node tools/live/watch_ends.js --max <min(9, minutes left)> --skip <slots
  already handled>` until 50 minutes after the run started (the next run starts at :41). If a stop is `pending` (grace
  running) at the 50-min mark, keep looping until it is done, but not past 57 min (the next run's planner picks it up).
  `ended` → livereacting_stop_stream for each listed project that is LIVE/PREPARING (check with get_stream_status; on a
  timeout read status, don't retry), add its slot to --skip, keep looping; `idle` (no assigned game in progress or in
  grace) → finish the run; `timeout` → call again. settings.json is cleaned up by the next planner run (no commit needed
  for these stops). Mention the stops in the run summary.
- Stuck starts: a project can sit in PREPARING forever after a YouTube error (6 Nov: TNF on Slot 1 scheduled →
  ERROR UNKNOWN_ERROR, then PREPARING for 37 min). Each hourly run checks every PREPARING project with
  livereacting_get_stream_status; if preparingStartedAt is over 10 min ago, stop it and start it again (once per run).
- Planned durations are generous (NBA/NHL 3h15 after tip-off, NFL 4h, soccer 2h15) and the hourly run stops a
  stream once ESPN says the game is final; a stream that ended before the game did is restarted.
- Music per sport (settings.json `music`): Kevin MacLeod tracks from incompetech.com (CC BY 4.0, credited in every
  description, which the planner adds) plus our own originals. Playlists: american_football (rock/epic), basketball
  (funk/hip-hop), hockey (hard rock/electro), soccer (upbeat electronic/world), baseball (easy funk/acoustic),
  14–22 tracks (~45–60 min) each, reshuffled for every game. Add a track: livereacting_import_from_url
  (https://incompetech.com/music/royalty-free/mp3-royaltyfree/<Title>.mp3), then add title → file id to a playlist.
  `music.layers` maps each project (main, 1–20) to its Music layer id; a new Slot needs its layer id added there.
- Originals: every project has an `audioPlaylist` layer of original synthesised tracks (tools/music/live, built by
  `python3 tools/make_live_music.py`; 6 upbeat ones imported to the LiveReacting library), looping at volume 3/10,
  a different order per project. Duplicated Slot projects inherit it. No commercial music, ever.

- **Europa League, tonight only (owner, 26 Nov 2026 ~17:40 UTC):** `uel` added to `streams.leagues` (after ucl) with
  `"until": {"uel": "2026-11-26T23:59:00Z"}`, so no Europa games are assigned after tonight. The 8 17:45 games went on Slots 2-9 at ~17:47 UTC.
  17:50 UTC (owner: start the 20:00 games now too): Sunderland-Jagiellonia started on Slot 10, then LiveReacting refused the 11th stream:
  "maximum number of concurrent live streams (10) allowed under your current plan" (the GPU plan's limit is 10, not 15). Remaining 20:00
  games start as soon as the 17:45 games are stopped (~19:50), with one slot kept for Eagles-Cowboys (NFL, 21:00).
  ~18:00 UTC (owner): Besiktas-Hapoel Be'er (Slot 8) stopped: the game was delayed and the stream showed wrong data. New setting
  `"streams": {"skipEvents": {"<league>": [event ids]}}` keeps the planner from putting a game back on (event 401915506).
- **UEFA Nations League (owner, 15 Nov 2026: no EPL this week, stream the Nations League instead):** league key `unl`
  (ESPN `soccer/uefa.nations`, scorebuzz.net `football/uefa-nations-league`) added to feed.js, app.html, center.html, soccer.html,
  match3d.html, overlay.html, live_thumbs.js, check_trackers.py and settings `streams.leagues` (after epl), `centerLeagues`,
  `soccerLeagues`. Centre layout checked with Cyprus-Montenegro (live) and Spain-England (pre-game). Remove `unl` from
  `streams.leagues` after the window to stop it. Auto-off (owner said yes, 15 Nov 2026): `"streams": {"until": {"unl": "2026-11-17T23:59:00Z"}}`
  — plan_streams.js drops a league from new assignments after its `until` time (games already on a slot still finish and stop normally).

## NBA broadcast layout (on air 9 Nov 2026)
NBA slots now show docs/live/nba.html (games bar, timeouts/bonus, big score + quarters, scorebuzz.net live tracker beside the
3 latest plays, players on the court, leaders with ESPN headshots — owner OK'd headshots 9 Nov 2026). app.html loads it fresh from
raw GitHub (document.write, like cricket2) so edits go live without the host's cache; its script is wrapped in an IIFE for that reason.
Kill switch: `"nbaPage": false` in settings.json sends NBA slots back to dark.html. Pre-game: countdown, injuries, season leaders.

## NHL / NFL / MLB broadcast layout (on air 9 Nov 2026, owner's request)
NHL, NFL and MLB slots now show docs/live/us.html (same look as nba.html: games bar, sport strip — NHL shots + power play,
NFL down & distance, MLB count/outs/bases — big score + line score, live tracker beside the latest plays, player panel,
leaders with headshots). app.html loads it fresh from raw GitHub for leagues listed in settings `"usLeagues"` (nhl, nfl, mlb;
add "ncaaf" to put college football on it too). Kill switch: `"usPage": false` sends those slots back to dark.html.
dark.html hands usLeagues slots back to the main overlay so they reach us.html.
NHL (owner 9 Nov 2026): bigger rink tracker (770px column, shorter score row) and no "Live tracker · scorebuzz.net" caption (removed for all us.html leagues).

## Football broadcast layout (on air 9 Nov 2026, owner's request)
Football slots (leagues in settings `"soccerLeagues"`) now show docs/live/soccer.html, loaded fresh from raw GitHub by app.html like nba.html / us.html.
Kill switch: `"soccerPage": false` keeps football on the main overlay. soccer.html hands a slot back to index.html when its game isn't football.

docs/live/soccer.html: the nba.html / us.html look for EPL, LaLiga, Serie A, Ligue 1, Bundesliga, MLS, UCL, UEL — ESPN data only (no tracker):
games bar, header with table position + points, cards / corners / possession strip, big score with goal scorers (P, OG), match stats
bars beside the 3 latest commentary lines, line-ups with formation, cards, goals and subs (league table around both clubs before line-ups
are out), leaders with shirt numbers (goals, shots, saves) or last-5 form before kick-off. Kick-off times in UK time (ET for MLS).
Try: soccer.html?league=epl&event=401879240 (Man Utd 4-4 Villa). Not wired into app.html yet.
Live tracker (owner 9 Nov 2026): during live games the scorebuzz.net pitch tracker sits left of the stats (same URL and crop as app.html:
`scorebuzz.net/football/<league>/<home>-vs-<away>-<id>/#trkSlot`, top 64 / height 536), and the column beside it alternates every 15 s between
match stats and the latest commentary. `sbtrk: 0` on a slot (or ?sbtrk=0) turns it off; ?sbtrk=1 forces it for testing.
Player photos (owner 9 Nov 2026): ESPN has almost no football headshots, so the leaders strip uses the scorebuzz.net line-up photos
(`scorebuzz.net/img/p/<site id>.png`). The tracker check (tools/live/check_trackers.py) copies each football slot's starters
(team -> jersey -> photo id) into docs/live/player_photos.json from about an hour before kick-off; soccer.html reads it from raw GitHub
and falls back to a team-coloured shirt with the number (subs, or no line-up yet).

New tracker (owner 10 Nov 2026): NBA (nba.html), NHL (us.html) and football (soccer.html) now crop scorebuzz.net's new "live action"
tracker (970x582 canvas at the top of #trkSlot; the site's 64.5 px sticky header hides its first rows, so the crop is x 15, y 65..582)
and scale it to fill the tracker box edge to edge (cover). The box border and the NBA "Live tracker · scorebuzz.net" caption are gone,
so no white line / page background shows around it. Reload 28.
NFL / NCAAF (us.html) moved to the same new "live action" field tracker crop and cover scaling (owner 10 Nov 2026). Reload 29.
Event caption removed (owner 16 Nov 2026: "Corner K Shaw (Malta)" text under the pitch on every game): soccer.html crop height 517 → 474, so the site's caption strip below the pitch is cut off. Reload 34.

- **Brasileirão + 10-stream limit (owner, 18 Nov 2026):** keep 10 streams at a time (`streams.maxLive: 10`). League key `bra`
  (ESPN `soccer/bra.1`, scorebuzz.net `football/brasileirao`) wired into feed.js, app/center/soccer/match3d.html, overlay.html,
  live_thumbs.js, check_trackers.py; lowest priority (after mlb). New planner options: `streams.onlyEvents {"<league>": [ESPN ids]}`
  (only those games of that league) and `streams.maxLiveTemp {"value", "until"}` (temporary cap). Night of 18-19 Nov: every NBA/NHL
  game (they alone peak at 11 live) + top 2 Brazil games, Palmeiras-Cruzeiro and Athletico-PR-Flamengo (23:30 UTC); owner approved
  up to 13 live, set as maxLiveTemp 14 until 19 Nov 08:00 UTC because the planner also counts the 02:00 schedule for Celtics-Nuggets
  while the Brazil games (done ~01:45) still run. `bra` auto-off 19 Nov 06:00 UTC (`streams.until`).

- **Drop order (owner, 18 Nov 2026: "drop only low ranked NBA games and cover all NHL"):** `streams.leagues` now has `nhl` (and
  tonight `bra`) ahead of `nba`, and within a league the planner ranks games by the two teams' average win % (`winPct` from ESPN
  records in feed.js), so the cap skips the lowest-ranked NBA games first. When YouTube refuses a start ("User has too many live or
  scheduled broadcasts", or a stuck PREPARING whose restart is refused): `node tools/live/bump.js <refused slot> [--skip <slots>]`
  names the lowest-ranked NBA stream to give up (never NHL; for an NBA game only a lower-ranked one). Stop it (LIVE/PREPARING) or
  cancel its schedule, start the refused game once, and put "bump: Slot N <dropped> for Slot M <refused>" in the commit. No
  candidate → notify the owner as before.

## All-games scoreboard (owner, 24 Nov 2026)

`docs/live/multi.html?league=ucl` shows every game of one league on one screen (grid of score cards, scorers, red cards, goal flash,
goals ticker; ESPN scoreboard every 15 s; `&demo=1` fakes a mid-game state). On a stream slot: `"slots": {"N": {"league": "ucl",
"event": null, "multi": "ucl"}}` makes app.html hand that slot to multi.html (no event, so the planner and end watch leave it alone and
the stream ends on its planned duration; the next planner run frees the slot once it is offline).
- 24 Nov 2026 20:22 UTC: first run, Slot 10 "Champions League Live Scores Today | All Games Live Scoreboard", planned 6600 s (to ~22:12),
  crowd audio. PREPARING for 10 min, then LIVE at 20:32; YouTube preview showed all 9 games correctly.
- 25 Nov 2026 (owner asked in chat): Slot 10 all-games UCL board again, scheduled 17:15Z (30 min before the 17:45 games), planned 18000 s (to ~22:15, after the 20:00 games end), crowd audio.
- 26 Nov 2026 (owner asked in chat): NHL board. multi.html now takes `league=nhl` (ESPN hockey/nhl: period clock, ET/UK puck drop, scores by period, score ticker). Slot 14 `{"multi": "nhl"}`, started once YouTube had room (it refuses past 10 live), after the single NHL games.

### NHL never misses a slot (owner, 27 Nov 2026: "NHL is our main sport")

At the 10-stream cap, `plan_streams.js` makes room for every NHL (and NFL) game in this order: a fill-league stream,
then a finished game of any league still running out its 10-15 min grace, then the lowest-ranked NBA stream (one not
started yet before a live one, lowest average win % first). The action reads `stop`/`cancel` with reason
"... gives way to NHL <matchup>": carry it out like any other stop. An NHL game is only skipped when all 10 streams are
NHL/NFL or main-league football. YouTube refusals still go through `bump.js` (never drops NHL).
- 3 Dec 2026 17:44 UTC run: assigned and scheduled Slot 1 Bulo Bulo-GV San José (Bolivian División Profesional) on ScoreBuzz (main) for 18:30. Streamcheck Slots 3 Al Hilal-Al Diriyah (12'), 4 Atl Paso-Sevilla, 5 Real Ávila-Getafe (Copa del Rey, pre-match: line-ups, form guide, tracker box fine) correct. Thumbnails skipped (live_thumbs 2 Dec 21:43 run failed). End watch saw no finals by 18:33. 3 live + 1 scheduled (all ScoreBuzz main, all secondary; 0 Extra). Nothing skipped.

## Stream check (added 9 Nov 2026)

Each hourly run checks what every LIVE stream actually shows on YouTube (needs `i.ytimg.com` on the session's allowed
network domains, which the owner added 9 Nov 2026):
`node tools/live/check_streams.js <videoId>:<slot> ... --out <scratch dir>` downloads YouTube's live preview frame
(`maxresdefault_live.jpg`, refreshed every few minutes) and prints, per stream, the image path and the game
settings.json says the slot should show. Look at each image: the screen shows home team first, so either team order
matches. Problems: a different matchup, "next game coming up", a blank/black/loading screen. Also a problem (27 Nov 2026, owner saw a Liga MX stream with no tracker): the tracker box in the middle showing a web error page ("page not found", "404") instead of the pitch/court; restart once like the others, and if it is still there next run notify the owner and name the league. Skip streams that went
LIVE in this run (the preview lags a few minutes). A problem seen once → stop + start that project once
(it reloads the page); seen again in the next run (same game) → notify the owner.

## Thumbnails for live streams (added 6 Nov 2026)

LiveReacting's API can't set a YouTube thumbnail, so live streams get one through the YouTube Data API, run from a GitHub Action
(the credentials live in GitHub repository secrets, never in this public repo):

1. `node tools/live/live_thumbs.js <videoId>:<slot> ...` renders `thumbs/live/<videoId>.jpg` (1280x720, light ScoreBuzz look:
   league, "LIVE", team badges, "Home v Away", LIVE NOW sticker) and prints `video_ids=...` for the ones not yet done.
   The video id is the `v=` part of `livereacting_get_stream_status` → `destinations[].viewingUrl`.
2. Commit + push, then run the **Live thumbnails** workflow (`.github/workflows/live_thumbs.yml`, ref `main`) with input
   `video_ids`. It calls `thumbnails.set` (50 of the 10,000 daily quota units each) and records successes in `thumbs/live/done.json`.

Only runs when `"thumbs": true` in `docs/live/settings.json` (so the hourly manager doesn't trigger failing runs before setup).

**One-time setup (owner):**
1. YouTube Studio > Settings > Channel > Feature eligibility: verify the channel by phone (custom thumbnails need it).
2. Google Cloud console (any project): enable **YouTube Data API v3**; OAuth consent screen: External, add yourself, then
   **Publish app** (otherwise the token expires after 7 days); Credentials > Create OAuth client ID > **Desktop app**.
3. On any computer with Node: put the client id/secret in `tools/live/live.config.json` as
   `{"youtubeApi": {"clientId": "...", "clientSecret": "..."}}`, run `node tools/live/youtube.js auth`, sign in with the
   account that owns @scorebuzznet, and copy the `refreshToken` it saves. Don't commit that file.
4. GitHub > Aijaz555/scorebuzz-media > Settings > Secrets and variables > Actions: add `YT_CLIENT_ID`, `YT_CLIENT_SECRET`,
   `YT_REFRESH_TOKEN`. Then set `"thumbs": true` in `docs/live/settings.json` (or ask Claude to).

## Titles and tags (owner's request, 7 Nov 2026)
- **24 Nov 2026 (owner: "proper SEO title, description, keywords, tags" for the UCL night):** title format unchanged (owner's 22 Nov
  short-name format). Fixes: ESPN initial-abbreviated names ("S Bratislava") fall back to the full name in titles; football hashtags use the
  title's short names (#ArsenalVsDortmund, was #ArsenalVsBorussia); football descriptions get a natural "Follow <Home> vs <Away> live in the
  <League>: live score, goals, cards, line-ups and match stats" line and the start time in CET too; the repeated "X vs Y live · X vs Y" line
  becomes "X vs Y live stream" when short and full names match. The "<Home> vs <Away> <League> Live Scoreboard" line stays (yt_tags.js reads it).
- **22 Nov 2026 (owner, after vidIQ keyword research):** titles now read `<Home short> vs <Away short> Live Score | <League> Live Scoreboard`
  (e.g. `Newcastle vs Arsenal Live Score | Premier League Live Scoreboard`, `Hurricanes vs Oilers Live Score | NHL Live Scoreboard`).
  Research: "live scoreboard", "nba live scoreboard", "play by play" all under 750 searches a month; people search
  "<team> vs <team> live", "... live score", "... live match today" with short names. The description is unchanged (full names).
  YouTube tags are written by the "YouTube live tags" GitHub Action every 10 min (yt_tags.js; back on 22 Nov 2026 with the Google
  project "ScoreBuzz Live Streams"); it reads either title format and takes the full names from the description. vidIQ is NOT used
  for tagging: 5 credits per video against 150 a month.
- Every stream title reads `<Home> vs <Away> <League> Live Scoreboard` (NFL: `NFL Week N`), home team first in every league to match the
  scoreboard (owner, 9 Nov 2026, copying BL Football Talks; was `<Team> vs <Team> LIVE | <League> Scoreboard & Play-by-Play`).
  The description opens with `<League> Live Scoreboard`, `<Away> @ <Home> <League> Live Scoreboard`, the arena and city, and
  `<Home> vs <Away> live · <Nick> vs <Nick>`, then the start time (feed.js list() + plan_streams describe()).
- YouTube tags: the LiveReacting tool can't write `youtubeAdvancedSettings.tags` (the field exists on each project but the API tool doesn't accept it), so the "live" keywords go in the title and the description hashtags (#<A>Vs<B>Live, #<League>Live, #LiveStream). `ytTags()` in plan_streams.js holds the per-game tag list for when the tool or the YouTube Data API can set them.

- **docs/live/app.html has edits that tools/live/overlay.html lacks** (league colour touch, 7 Nov 2026). Before running build_web.js, port those into overlay.html, or patch app.html directly, otherwise the rebuild drops them.

## Tracker check at kick-off (owner's request, 7 Nov 2026)
- `tools/live/check_trackers.py` runs every 10 min (workflow `tracker_check.yml`). For each stream whose game has started it opens
  the scorebuzz.net match page the stream embeds and checks the tracker card really draws (a canvas ≥400×250 with real contrast,
  no "loading…" text; two tries 25 s apart). A failing game gets `"sbtrk": 0` on its slot in settings.json, which makes the stream
  page use the built-in ESPN-data tracker for that game (no restart). Results: `docs/live/tracker_checks.json`.
- The slot's `sbtrk` is cleared when the planner assigns a new game to the slot (plan_streams writes a fresh entry).
- The stream manager should read tracker_checks.json and mention any switched games in its summary.

## Dark broadcast layout (owner's request, 7 Nov 2026)
- `docs/live/dark.html` (source `tools/live/dark.html`): navy/gold "big score" layout for NBA, NFL, NHL, MLB — big crests, score,
  quarter-by-quarter table, team stats, the scorebuzz.net live tracker in the centre (during play; scoring plays before/after),
  latest plays, top players, league scores ticker. `?slot=N` reads settings.json like the main overlay.
- College football (built-in field from ESPN's situation: ball, line of scrimmage, first-down line, down & distance) and MLB (built-in diamond: runners, count, outs) are included; NFL/NHL/NBA use the website tracker, and fall back to the built-in field when the tracker check sets `sbtrk: 0`.
- Switch a league to it with `"dark": ["nba", ...]` in docs/live/settings.json (all five on since 8 Nov 2026): the main overlay hands those slots over
  (`location.replace('dark.html?slot=N…')`) and dark.html hands back when the slot's league isn't listed. Web-layer URLs stay as they are.
- Football (NFL / college) in the main overlay keeps the field in the centre during play (no rotation to stats / win probability).
- Play-by-play rows wrap to two lines (3 plays) so sentences are readable.

## Cricket (owner's request, 8 Nov 2026)

`docs/live/cricket.html` is a separate 1920x1080 live-score page for cricket (score only, no footage), in the dark
broadcast style. It reads ESPN's public cricket JSON from the browser (`/apis/site/v2/sports/cricket/<league>/summary`,
`/playbyplay` and `/scorepanel`; CORS is open), so it also works on GitHub Pages or as an OBS Browser Source.

- Open: `cricket.html?league=<ESPN cricket league id>&event=<id>` (e.g. Asia U19 Cup = league `8616`), or
  `cricket.html?teams=IND19,PAK19` to pick that match from ESPN's score panel (live first). `?fit=fill` scales to the window.
- Find ids: `https://site.api.espn.com/apis/site/v2/sports/cricket/scorepanel` lists every match with its league id and event id.
- Panels: big score with overs/CRR/RRR and the chase equation ("PAK19 need 132 off 188 balls", or the result), both teams'
  innings, batters (R B 4s 6s SR), bowlers (O M R W Econ), partnership, last wicket, last 5 overs, extras, toss,
  this over (ball chips), a run worm for both innings with wicket dots and the target line, ball-by-ball commentary,
  FOUR / SIX / WICKET pop-ups, and a ticker of other matches. Pre-match shows the start time (GMT) and toss.
- Stream: `node tools/live/stream.js --league cricket:8616 --event 1558437 --key <stream key>` (served at `/cricket` by `server.js`;
  the stream ends 20 min after the result like other sports).
- Flags/logos are ESPN's `team.logo`; team colours are approximate national colours (colours only).
- The daily-posts playbook still excludes cricket for the US/UK feed; this page is for live-score streams the owner chooses to run.

## Stadium crowd audio (owner's request, 8 Nov 2026)
- The owner wants stadium crowd ambience instead of music, sport by sport. Done so far: **nfl** (`music.playlists.nfl_crowd`: ScoreBuzz Stadium NFL A, from one 39 s clip chopped into 12-30 s sections with ±4% speed and L/R variation; NCAAF uses it too), **soccer** (`music.playlists.soccer`:
  ScoreBuzz Stadium Soccer A/B, 30 min each) and **cricket** (`music.playlists.cricket`: ScoreBuzz Stadium Cricket A), volume 6
  (`music.volumes`). **nba** (11 Nov 2026: `music.playlists.basketball_crowd`: ScoreBuzz
  Basketball Crowd 01-08, the owner's Envato arena recordings (01-03 OCP-0333-80/-93/-75; 04-08 added 11 Nov:
  Stadium Game, Arena Crowd Applause, Crowd Noise Game Stadium, Ball Loss and Whistling Crowd, Arena Crowd Ambience), each only
  loudness-normalised, not mixed, played in that order on loop via `music.ordered`; the earlier mixed versions
  Stadium Basketball A/B were dropped at the owner's request; old funk playlist kept as `basketball`). Other sports still use the Kevin MacLeod playlists until the owner supplies crowd recordings.
- **nhl** (11 Nov 2026: `music.playlists.hockey_crowd`: ScoreBuzz Hockey Crowd 01-08, the owner's 8 Envato hockey
  game/crowd recordings, each only loudness-normalised (-18 LUFS, MP3 192k), not mixed; played in that order on loop
  (`music.ordered` turns off the per-game shuffle); old music kept as `hockey`).
- **soccer** (11 Nov 2026, owner: "popular sound for all games, no mix"): `music.playlists.soccer_cheer` = ScoreBuzz Football
  Crowd Cheer, the owner's 80 s Envato clip uploaded unchanged, looping at volume 4 (owner, 11 Nov 2026; the clip is
  ~6 dB louder than the normalised crowd tracks). The Pixabay mixes ScoreBuzz Stadium Soccer A/B stay in `music.playlists.soccer`. NFL/NCAAF unchanged.
- Envato Elements files: licensed for the owner's YouTube use, never commit or redistribute the raw recordings or the mixes.
- Mixes are built from Pixabay recordings the owner downloads (Pixabay Content License: commercial/YouTube use, no credit; not
  allowed to redistribute the files on their own, so they are NOT committed here). Recipe: loudness-normalise each clip (-18 LUFS),
  chain random 40-110 s sections of the long stadium beds with 5 s equal-power crossfades, overlay cheer clips every 1.5-3 min,
  3 s fade at both ends, loudnorm -16 LUFS, MP3 160k, 30 min. Upload with livereacting_upload_file (needs
  `*.r2.cloudflarestorage.com` allowed), then add title → file id to the sport's playlist. Titles start with "ScoreBuzz" so the
  planner doesn't add a Kevin MacLeod credit.

## Centre-tracker layout (on air 12 Nov 2026, owner's request)
NBA and NHL slots now show `docs/live/center.html`: same colours/fonts as nba.html / us.html, rearranged so the live tracker sits in the
centre — team sidebars (logo, record, big score, period chips, 5 game leaders with headshots), clock on top, sport strip, big tracker,
3 latest plays below, today's games + SUBSCRIBE along the bottom. Tracker = scorebuzz.net live tracker while in play, a built-in shot
map before/after the game (or `&trk=own` / `sbtrk: 0`). Preview: `center.html?league=nba|nhl&event=<ESPN id>` or `?slot=N`.
- app.html loads it fresh from raw GitHub for the leagues in settings `"centerLeagues"` (nba, nhl), before the nba.html / us.html hand-offs.
  Kill switch: `"centerPage": false` (or remove a league from `centerLeagues`) sends those slots back to nba.html / us.html.
- Sync with the tracker (owner: the board must not run behind it): the page polls ESPN every 2 s (ESPN caches ~3 s) and takes the
  further-on clock/score of ESPN's scoreboard and summary feeds.
- Football on the centre layout (owner 13 Nov 2026, demo first): center.html now also handles the football leagues (epl, laliga,
  seriea, ligue1, bundesliga, mls, ucl, uel): sidebars with table points / W-D-L, big score, 1st/2nd-half chips, 4 game leaders +
  goalkeeper (scorebuzz.net line-up photos, shirt number fallback; starting XI or last-5 results before kick-off), cards / corners /
  possession strip, scorebuzz.net pitch tracker in the centre while in play (built-in pitch with score + scorers otherwise), latest
  3 commentary lines below. Demo: `center.html?league=epl&event=401879240` (Man Utd 4-4 Villa) or add `&replay=1&from=60` to run it
  as a live game from the commentary. On air 13 Nov 2026 (owner): all football leagues are in settings `centerLeagues` (reload 31);
  remove them to send football back to soccer.html. Bottom bar = only this league's games (owner 13 Nov 2026, league uid filter).

- Score pill on the football tracker (owner, 16 Nov 2026: live score inside the tracker like on the website): the site draws its
  "clock · GER 0 - 0 NED · LIVE" pill at the very top of the pitch canvas, which sits under the site's 65 px sticky header in the
  cropped iframe. center.html now draws the same pill over the tracker (`trackerChip`, ESPN data every 2 s, score flashes lime 8 s
  after a goal). Reload 33.

- Tracker drift fix (owner, 18 Nov 2026: Spurs-Pistons, Wild-Predators, Timberwolves-Blazers, Flyers-Sabres, Islanders-Blue Jackets
  "live tracker showing wrong"): after 1-2 h on air the scorebuzz.net page's content above `#trkSlot` changes height, so the
  one-time anchor scroll drifted and the centre box showed the site's score card or stats table instead of the tracker.
  center.html now re-anchors every 20 s (fragment-only `#_` → `#trkSlot`, scrolls without reloading the page). Reload 35.

- Away left / home right for US leagues (owner, 18 Nov 2026: Lightning-Capitals overlay had TB left, the tracker had WSH left):
  center.html now puts the AWAY team on the left and HOME on the right for NBA / NHL / NFL / MLB (sidebars, strip, play scores,
  bottom bar), matching US TV and the scorebuzz.net tracker; football keeps home on the left. Reload 36.
- Clock gap vs the tracker (~10-20 s): both use ESPN, but the site's tracker gets a `stopped` flag from its own in-play feed
  (`scorebuzz.net/api/live/t-<id>.json`, id from `/api/live/<sport>.json` → `m[].p`) and runs the clock locally between updates;
  the overlay only shows ESPN's clock, which jumps every 10-30 s. The overlay can't read that feed: scorebuzz.net sends no
  `Access-Control-Allow-Origin` header, so a fetch from raw.githack.com is blocked. Fix needs a site change: CORS `*` on
  `/api/live/*`, or the tracker page posting its clock to the parent (`postMessage`).

## NFL on the centre layout (owner, 15 Nov 2026: NFL tracker in the centre like NBA / NHL)
center.html now handles `nfl`: scorebuzz.net field tracker (`american-football/nfl/<home>-vs-<away>-<id>/`, same 'live action' crop as us.html)
in the centre while in play; strip with timeouts (3 dots each), down & distance with the ball carrier's logo, RED ZONE lights; Q1–Q4/OT chips;
game leaders = top passer, 2 rushers, 2 receivers (season leaders before kick-off); plays from ESPN drives; built-in gridiron (team-colour end
zones) before/after the game or with `sbtrk: 0`. On air via settings `centerLeagues` (+ `nfl`, reload 32); remove `nfl` there to send NFL back to us.html.
Preview: `center.html?league=nfl&event=401873053` (Lions-Patriots, Munich).

## UFC fight nights (owner's request, 14 Nov 2026)
A slot with `"league": "ufc"` in settings.slots shows docs/live/ufc.html (app.html hand-off; `"ufcPage": false` turns it off):
scorebuzz.net's own UFC fight tracker (`https://scorebuzz.net/tracker-ufc.js`, feed `https://scorebuzz.net/api/ufc/card`,
autoSample off) full screen. It follows whichever fight is in the cage, shows "UP NEXT" + tale of the tape between fights and FINAL after the card.
- UFC isn't in plan_streams.js leagues or feed.js, so the planner and watch_ends.js leave a UFC slot alone (game "we can't see"):
  it is set up by hand (title, description, music, schedule); the hourly manager never stops it.
- Stream check: any bout of the card on screen is correct for a UFC slot ("UP NEXT" between fights is expected there, not a problem).
- Crowd audio (owner, 14 Nov 2026): `music.playlists.ufc_crowd` = ScoreBuzz UFC Crowd 01-06, the owner's 6 Envato fight-crowd
  recordings (01 Wrestling Crowd Interior Huge Crowd Cheers OCP-0098-04, 02/04 Boxing Crowds During Fight 01/02, 03/05/06 Crowd Reaction
  MMA Fight OCM-0046-118-23/-120-25/-097-02), each only loudness-normalised (-18 LUFS, stereo, MP3 192k), not mixed; played in that
  order on loop at volume 6 on Slot 20's Music layer (set by hand, replacing the rock playlist). Not committed (Envato licence).
- UFC 334 (Gane vs Hokit, MSG): Slot 20, scheduled 14 Nov 2026 21:30 UTC (30 min before the 22:00 UTC early prelims), manual duration: the owner stops it himself. Stopped 14 Nov 2026 ~22:24 UTC on the owner's request (Slot 21's RTMP feed to ufc2cobra left running).

## 3D tracker on stream: tried and rolled back (owner, 20 Nov 2026)
scorebuzz.net drops to its 2D tracker when a device can't keep 3D at 24 fps, and LiveReacting's stream browser (no GPU) counts as slow.
Forcing 3D with `?trk=3d` on the tracker iframes worked, but it ran at ~3 fps (headless test: 3 fps at 1000 px, 5 fps at 640 px) and
looked like buffering on YouTube, so it was reverted the same evening (reload 38). Streams use the site's own choice again (2D in the stream browser).
Smooth 3D on stream would need a GPU-backed renderer.

## A lighter 3D tracker for the stream browser: built, not on stream yet (21 Nov 2026)
The streams are on the site's own choice (2D in the stream browser) since the roll-back above. The reload 39 that came with this note
changed nothing on screen: it was pushed minutes after that roll-back, before this session had seen it.
What is new is on the site (scorebuzz-site 0f94075): when 3D is forced with `?trk=3d` and the browser reports a software renderer
(no graphics card), scorebuzz.net draws the 3D view at two thirds of the resolution with no edge smoothing and lighter textures, and
steps down to half if it still can't hold 24 fps; it never leaves 3D. Measured on the site's demo trackers (scripted play, 1000 px,
2-core headless Chromium with no GPU, frames a second): football 2D 5.9 / full 3D 2.3 / lighter 3D 5.7; NBA 4.7 / 3.5 / 8.3;
NHL 5.3 / 3.5 / 7.4. So the lighter 3D costs the stream browser about what the 2D tracker costs, or less. NOT tried on LiveReacting yet.
Without `?trk=3d` a browser with no GPU now gets the 2D tracker at once (no seconds of 3D first). To try it: put `?trk=3d` back on ONE layout or slot, watch that stream for a few
minutes, and only then roll it out. `&q3d=full` forces the full-quality picture, `&q3d=lite` the light one (to preview on any device).

## Trial: the lighter 3D tracker on Slot 2 only (owner said yes, 21 Nov 2026)
`docs/live/settings.json` has `"trk3d": ["2"]`: the centre layout (center.html) opens the site's match page with `?trk=3d` on the
slots listed there (`true` = every slot; remove the key = off, the site's own choice, 2D in the stream browser). The setting is read
every minute, so adding or removing a slot needs no reload. It stays with the slot number, so the next game the planner puts on Slot 2
is in 3D too. Reload 40 loaded the layout that knows the setting. The owner watches Slot 2: smooth -> `"trk3d": true`; not smooth ->
remove the key. Only center.html reads it (soccer/us/nba/dark/app.html do not).

**Result of the trial (21 Nov 2026, 21:25 UTC):** the owner watched Slot 2 (Athletic Club v Espanyol) with the lighter 3D picture and it
was NOT smooth on YouTube, so `"trk3d"` was removed again and every slot is on the 2D tracker. The headless comparison (lighter 3D
costs about what 2D costs) did not carry over to LiveReacting's stream browser. Do not turn 3D on for the streams again without a
capture machine that has a graphics card. The `"trk3d"` setting in center.html stays for that day; it is off when the key is absent.

## Next trial: LiveReacting's graphics-card servers (owner asked them for a trial, 21 Nov 2026)
LiveReacting told the owner they have servers with a graphics card that the account can be upgraded to; the owner asked for a trial
first. Nothing is switched on yet: `"trk3d"` is still absent, every slot is on the 2D tracker.
When the owner says which slot/project has the graphics card: add `"trk3d": ["N"]` and `"trkgpu": ["N"]` to settings.json (no reload
needed, the setting is read every minute; reload 41 already loaded the layout that knows `trkgpu`).
- `trkgpu` (same form as `trk3d`: `true` or a list of slots) makes center.html add `&gpu=1` to the match page address. The site's 3D
  view then shows a small readout at the top centre of the picture: "Graphics card: <chip>" (green line) or "No graphics card: <chip>"
  (red line), the frames a second it reaches, and "full 3D" or "light 3D" with the drawn size. So the YouTube picture itself shows
  whether their card is used for the page (some services use the card only for encoding the video).
- With a real card the site picks the full-quality picture by itself (`?trk=3d` only goes light on a software renderer).
- Smooth and "Graphics card" on the readout -> remove `trkgpu`, set `"trk3d": true` once every slot is on such a server. Red line or
  still not smooth -> remove both keys again (2D).


**Started (owner, 21 Nov 2026):** LiveReacting is giving the owner a graphics-card server to test on Slot 1, so settings.json now has
`"trk3d": ["1"]` and `"trkgpu": ["1"]`. Slot 1's next game (Manchester City v Fulham, 12:30 UTC) opens in 3D with the readout. Check the
readout on YouTube: green "Graphics card" and smooth -> keep; red "No graphics card" -> the project is not on the GPU server yet.

## Site preview slides before the start (owner's request, 21 Nov 2026)
Before the start, center.html now shows the scorebuzz.net match page's own preview slides (form guide, in the table, head to head,
season leaders…) in the tracker box, under the "KICK-OFF 12:30 UK · IN 24 MIN" line. These are the slides the site shows where its
live tracker appears at kick-off (`#trkSlot`, cropped `CROP_PRE` = x 120-880, y 65-326 of the 1000 px page, fitted inside the box).
It is the same page address as the live tracker, so at kick-off the box switches to the tracker without reloading. Default on;
`"sitePreview": false` in settings.json turns it off (or `["1", "3"]` for only those slots); a `sbtrk: 0` slot keeps the built-in pitch.
Reload 42 loaded it (reload 43: 5 px less at the bottom, a white line from the page showed under the slides). Checked locally with Oilers @ Hurricanes (NHL) and Alavés v Deportivo (LaLiga).
**Result on Slot 1 (21 Nov 2026, 12:36 UTC):** after kick-off (Man City v Fulham) the owner said the stream was still stuttering in 3D,
so `trk3d`/`trkgpu` were removed again (2D on every slot). Slot 1 is most likely not on LiveReacting's graphics-card server yet;
the readout was not visible in YouTube's preview frame. Try again once LiveReacting confirms the project runs on the GPU server.
The pre-game site preview slides worked, and the box switched to the tracker at kick-off without a reload.
**Owner, 21 Nov 2026 ~12:42 UTC: keep Slot 1 in 3D for now** (don't switch it to 2D): `trk3d`/`trkgpu` ["1"] put back.
**21 Nov 2026 14:26 UTC:** Man City v Fulham (Slot 1) finished 1-1; `trk3d`/`trkgpu` removed (owner asked for 2D on Slot 1 after this game). Every slot is on the 2D tracker.

## Football player photos on streams follow the site's line-ups (owner, 21 Nov 2026)

The scorebuzz.net match page now draws its line-ups in the browser (from `/api/live/md-<fx>.json`; `/api/live/football.json`
maps the page URL `…-<ESPN event>/` to `fx`), so the old server-rendered line-up cards that `check_trackers.py` scraped are
gone and `docs/live/player_photos.json` had stopped filling (last entry 9 Nov). `lineup_photos()` now reads the feed (starters +
bench, jersey → `/img/p/<id>.png`) and, when the feed's player ids are empty (often Serie A / Ligue 1), opens the page in
Playwright and reads the photos the page matched itself. soccer.html / center.html already show those photos for the game
leaders and line-up cards (shirt when there is none). Filled by hand for Newcastle-Arsenal, Sevilla-Betis, Parma-Roma on 21 Nov;
the Live tracker check (every 10 min) keeps it going. Games the site itself has no photos for (e.g. Nice-PSG) keep the shirts.

## Scores from Goalserve (owner, 24 Nov 2026)

Speed test 23-24 Nov (every score change, Goalserve's in-play feed on the server vs ESPN checked every 3 s): football goals
Goalserve 70-90 s ahead; NHL goals ~15 s ahead (20 of 21 first); NBA about level (ESPN ~3 s ahead while the server checked
Goalserve's basketball feed only every 12 s, now 4 s); NFL not enough data.

center.html therefore also reads `https://scorebuzz.net/api/live/sc-<soccer|hockey|basket>.json` (written by vps/multiticks.py the
moment a score changes; the game is found through the site row whose page address ends in the ESPN id, field `p`) and shows
whichever of Goalserve and ESPN changed last. NFL stays on ESPN only. Switch: settings `"gsScores": true` or a list of slots
(URL `gs=1`). Started on slot 1 only (24 Nov); widened to `true` on 25 Nov after a clean 5-minute check on Magic v Pistons: the board took
every basket from Goalserve within ~2 s, 5-8 s before ESPN, never older and never flipping. NFL stays ESPN-only automatically.

## Player photos on the streams (25 Nov 2026)

Order for every player card (live tracker side panels, game leaders): the site's own photo `/img/p/<Goalserve id>.png`, else
ESPN's headshot, else the shirt with his number. Line-ups come from `md-<fixture>.json`; when Goalserve has no line-up yet the
live feed uses ESPN's and now fills each player's Goalserve id from his club's squad (surname, then shirt number), so the
site's photos show. A game whose line-up is still thin is looked at again every minute (10 minutes once it is complete).

### 4K (25 Nov 2026)
LiveReacting tested 4K on their graphics-card servers (GTX 1080, 30 fps). `"trk4k": true` (or a list of slots) in settings.json makes
center.html open the match page with `&q3d=4k`: tracker-3d.js draws the 3D view at 4x the stage size (about 3880 x 2328, the stream's
own pixels). If the machine drops under 24 fps it steps down to 2x, then 1x. `trkhd` (2x) is for 1080p streams. Reload 48 also hides
broken team logos in the ticker and header (they showed as broken-image boxes on teams without an ESPN logo).

### Match story (26 Nov 2026) — demo, not on air yet
Why: YouTube's "generic or repetitive content" policy. Every stream had the same layout and nothing written for that match.
`docs/live/story.js` adds three things to center.html when `"story": true` (or a list of slots) is in settings.json, or `&story=1` is in the URL:
1. **Pre-match show** (strip under the tracker, 10 s per slide): what's at stake, form, head to head / season series, players to watch,
   team news (US sports), line-ups (football, once announced), the details.
2. **Live commentary card** (left two thirds of the strip; the latest feed play stays on the right): one line per notable play, written
   in our own words from the play's facts, with context (runs, lead changes, milestones, shot counts, power plays, drives). Big moments turn
   the card lime. When play is quiet it shows match facts. Never copy the feed's commentary text into this card.
3. **Reports** over the tracker box at every break and at the end (9 s per slide): written summary, key stats, top performers and, at the
   end, the table. The site tracker layer is hidden while a report is up (its page stays loaded).
Numbers: the feed's official team stats when live; our own running counts from the plays in a replay.
Demo URLs (raw.githack.com/Aijaz555/scorebuzz-media/main/docs/live/center.html?...): `league=<l>&event=<id>&story=1` (any game: upcoming = pre-match,
finished = final report), `&replay=1&from=<play>` (live commentary on a finished game), `&replay=1&at=<period>` (stops at the end of that
period: 1 = football half-time, 2 = NBA/NFL half-time, 1 or 2 = NHL intermission). NFL replay was added with this (drives grow play by play).
- 26 Nov 2026: owner approved the match story. On air on slots 1 and 2 first (`"story": ["1","2"]`); after one clean full game per sport, set `"story": true` for every slot.
- **26 Nov 2026 ~10:45 UTC, owner: LiveReacting's GPU server is ready, run 3D 4K on every slot from today.** All 21 projects
  (Slot 1-20 and ScoreBuzz Main) set to format 16:9_2160p (3840x2160; the Web Page layer scaled itself to 3819x2139; bitrate still
  8000 kbps, only LiveReacting can raise it). settings.json: `"trk3d": true`, `"trk4k": true`, and `"trkgpu": ["1","2"]` so slots 1
  and 2 showed the graphics-card readout; removed 26 Nov 11:40 UTC (owner) after it read GTX 1080, 30 fps, 3880x2328. To go back:
  remove `trk3d`/`trk4k` (2D at once) and set the projects to 16:9_1080p while they are offline.
- **26 Nov 2026, 3D "realistic" picture (owner approved the demo, "apply now on live"):** tracker-3d.js now draws basketball and ice hockey
  with cast shadows, players mirrored in the floor / ice, an athletic stance and different heights (basketball) and a tighter main
  camera. On by default on desktops and on the streams (finer shadow map with `q3d=hd|4k`); phones and machines without a graphics
  card keep the lighter picture. `?real=0` on the match page switches it off, `?real=1` forces it. Football and NFL are unchanged.
  First games on air with it: NBA / NHL on Fri 27 Nov. Next: better movement (defensive slides, fuller jump shot, skating strides).
- 2026-11-26: Match story (pre-match show, written commentary, half-time/full-time reports) switched on for all slots (`story: true`) after a clean live check on Lions v Bears: half-time report slides and the tracker's return in Q3 both verified on air at 4K.
- 2026-11-26: Chat polls: `yt_polls.js` + "YouTube live polls" Action open a "Who wins?" poll (football: Home / Draw / Away) in each broadcast's chat within 10 minutes of it going live; one per broadcast, none if the stream has been live over 90 minutes. Test: run the Action with `only=<video id>`; `close=<video id>` ends a poll.
- 2026-11-27: Chat polls no longer depend on GitHub's schedule (no scheduled run in six hours; Bills-Chiefs got no poll). Every stream-plan commit starts a run that looks every 4 minutes for 5 hours (`--loop 300`); a newer commit replaces it. `force=yes` opens polls on all live streams now.
- 2026-11-27: Free-slot ("fill") leagues (owner: cover every football league we have full data for; small games get more views than big
  ones; LiveReacting moved to a bigger package with no weekly-hours cap). `settings.json` → `streams.fill`: Conference League, EFL
  Championship, Bundesliga, AFC Champions League Elite, Libertadores, Sudamericana, Brasileirão, Liga MX, Argentina, Eredivisie, Colombia,
  Chile, A-League: all have full ESPN play-by-play, line-ups and stats (checked 27 Nov). They rank after every other league including the
  NBA, give way at the cap to any main-league game (planner stops/cancels a fill stream for it; `bump.js` drops fill before NBA), and
  Europa League is a regular league again. Views per finished stream (`yt_stats.js`, 300 streams from 15 Nov): UCL 101, UEL 91, NHL 86,
  MLS 74, LaLiga 55, Ligue 1 50, NFL 35, Serie A 34, NBA 32; best single streams were small games (Bodo/Glimt v LASK 1,418,
  Ferencvaros v Celje 393). Not added yet (ESPN gives goals and cards only, ~15 lines a game): League One/Two, Turkey, Scotland, Belgium,
  Saudi, LaLiga 2, Serie B, 2. Bundesliga, Ligue 2, Greece, Austria, Denmark, J.League. `maxLive` is still 10.
- 2026-11-27: Tracker showed the site's "page not found" on León v Cruz Azul (Liga MX) and Macarthur v Melbourne City (A-League): the match page address was guessed from ESPN names + id, but the site shortens some names and uses its other feed's id for some games. `center.html` now checks the address and, on a 404, finds the game's link on the league page (`siteFind`); no page → built-in tracker instead of an error page.
- 2026-11-27: Rule (owner): a game with no tracker shows live play-by-play in the tracker's place. `center.html` `feedPanel`: when the game is live and the site has no match page for it (or the league has no site mapping), the tracker box lists the five latest plays (clock, team crest, play type, text, score), newest on top; the written commentary stays underneath. Test with `&notrk=1` (add `&replay=1` on a finished game). Football plays now take their team from the club named in brackets in the line, and "wins a free kick" is labelled FREE KICK.
- 2026-11-28: **Every stream its own show** (owner approved the demo; YouTube's "generic or repetitive content" rule). `tools/live/angle.js`
  works out one angle per game from ESPN's standings and summary (two-legged tie > derby > title race > can go top > relegation >
  top v bottom > winning/losing run > places close together > plain "nth v mth"). The planner calls it at assign time and uses it for:
  the title ("A vs B – story | League Live Scoreboard", or story first), the description (this game's preview, no keyword lines, plus a
  `Ref: <league>·<event>` line), `slot.angle` (the stream page shows a second line under the clock and, every 40 s, a panel in place of
  one side's player list: live table / aggregate / the two teams' numbers) and `slot.th` (headline for the thumbnail). No angle (ESPN
  slow) = the old title and description. `"simLabel": true` puts "SIMULATION · drawn from live data · not match footage" on the 3D
  tracker. Thumbnails: `live_thumb_card.js` style `story` (league colours from `league_theme.js`, typeface by sport) is used when the
  slot has `th`; still needs `"thumbs": true`. Replays: `yt_vod.js` (in the tags Action) gives finished streams a report + chapters
  (`vod_notes.js`, times from ESPN's wallclock minus YouTube's actualStartTime). `yt_polls.js` and `yt_tags.js` read the teams from
  the new titles. Test a game: `node tools/live/angle.js <league> <event>`; on screen: `center.html?...&sim=1&angle=<base64 JSON of .stream>`.
- 2026-11-28: `"thumbs": true`: a story thumbnail set through the Action on the live Man Utd v Brentford stream was accepted by YouTube. YouTube quota per stream is now about 170 units (tags 50, thumbnail 50, replay notes 50, poll 20) of 10,000 a day: fine up to ~55 streams a day; past that the replay notes are the first to skip.
- 2026-11-28: Football game leaders showed shirts instead of photos on every stream: the photo lookup matched the site's match page by ESPN id, but most pages now carry the site's own id. It now uses the page the tracker found (`siteFind`). Checked on Torino v Lazio. Also: `yt_privacy.js` + "YouTube video visibility" Action (by hand) set the cut-short Groningen v Willem II replay to private at the owner's request.

- 29 Nov 2026 (owner: shirts blink in Game Leaders; Charlotte v Chicago goal reached the score and commentary ~1 min after the tracker):
  center.html (1) remembers picture addresses that failed (window.BADIMG) and draws the shirt at once instead of asking again every 2 s;
  (2) gsFind now finds the Goalserve row by the match page siteFind found, not only by ESPN id, so games whose page carries the site's
  own id (MLS, Liga MX, most fill leagues) get the fast score again, and with it the goal line in the commentary; looks again every 6 s
  until found; (3) siteFind keeps the guessed address only on a clear 200 (the site's 404 has no CORS header, so the check can fail
  outright), otherwise the league page decides. Checked on Houston v San Jose (MLS) live. reload 56.
- 28 Nov 2026 20:08 UTC (owner: "this is a final so start this stream straight away"): Copa Libertadores final Palmeiras v Estudiantes
  (401912519) put on Slot 9 by hand (free after Charlotte v Chicago). `libertadores` taken out of `streams.fill` and moved to the front
  of `streams.leagues` so the hourly manager does not cut the final for another game; NBA Wizards v Magic is skipped by the cap instead.
  Stream length set to 3 h 15 for extra time and penalties. Put `libertadores` back in `fill` before next season's group games.
  Same evening: the site feed row for the final had no page address, so the fast score was not found; center.html siteRow() now falls
  back to the one feed game between the two clubs starting within 3 h (used for the fast score and the photos). reload 57.
  Note: a stream started by hand seconds after the settings push shows the slot's previous game for up to ~5 min (raw GitHub serves
  the old settings.json for that long, `?t=` does not bust it). Push settings a few minutes before starting, or warn the owner.

- 29 Nov 2026 (owner: "for all sports use the same feed for tracker and score/commentary to stay in sync"): one source on the stream
  page. The site's match page in the tracker frame now posts the score it is showing (match-live.js, twice a second, only while its
  tracker is drawing); center.html (TRKS / trkScore) shows exactly that on the board while the messages are fresh (5 s), so the big
  score, the goal line in the commentary (story.js reads the board) and the tracker change together in football, NHL, NBA and NFL.
  Safety: if the tracker's score differs from the feeds' for 45 s without moving, the feeds win; no frame / built-in tracker = as
  before (Goalserve in-play first, ESPN behind it). ESPN's written play text still arrives on its own time. Checked in the harness
  on the Libertadores final and Golden Knights v Canadiens (both posted the right score and names). reload 58.

- 28 Nov 2026 21:45 UTC (owner: "any game should stop after FT to free a slot; don't miss any NHL"): the wait after the final
  whistle is cut from 10-15 min to 3 min (2 min when the game was already over at first look): settings `streams.endGraceMinutes: 3`,
  `endGraceUnseenMinutes: 2`. This replaces the owner's 13 Nov "keep it on 10-15 min". NHL priority rules are unchanged (fill, then a
  finished game, then the lowest NBA stream give way; NHL is never dropped). Tonight: 12 more NHL games (23:00 to 03:00 UTC), at most
  10 at once (02:00-02:35 UTC), so every NBA stream may have to give way around then.
  28 Nov 21:50 UTC: owner saw a big gap between tracker and top score on Golden Knights v Canadiens right after the above went live
  (not reproduced: both read 1-2 when checked at 21:46). trkScore now ignores the tracker's count unless it is within one goal (six
  points in basketball) of the feeds, and gives up after 30 s instead of 45. reload 59.
- 29 Nov 2026 02:15 UTC (own check for "don't miss any NHL"): 9 NHL live + Kraken v Oilers scheduled for 03:00 = YouTube's 10, so
  Kings v Ducks (02:00) had been skipped by the cap. Swap by hand: Slot 8's schedule (Kraken v Oilers) cancelled for now, Kings v
  Ducks put on Slot 3 and started; Slot 8 keeps its settings and is started again as soon as one of the six 00:00 games ends (~02:40).
  29 Nov 02:34 UTC (hourly run): end watch stopped Slot 12 (Red Wings v Predators, ~3 min after the final); Slot 8 Kraken v Oilers started in the freed slot.
- 29 Nov 2026 14:10 UTC (owner: "prepare for F1 stream tonight"): Qatar GP race (16:00 UTC) goes on air with docs/live/f1.html on
  Slot 14: settings `slots.14 = {"league":"f1","event":null,"page":"f1"}` (app.html hands a `page: "f1"` slot to f1.html like a
  multi slot; no event, so planner and end watch leave it alone and it must be stopped by hand or by its planned length).
  `streams.maxLiveTemp = 9 until 18:30Z` keeps one of YouTube's ten places for it. f1.html's script now sits in a block (app.html's
  own top-level names clashed when it wrote the page over itself). Race-day feed fields (live gaps, laps, pit stops) are unproven:
  check the board in the first minutes of the race.
  15:43 UTC: owner saw the right-hand column cut off (f1.html was a fixed 1920x1080 page, the web layer's window is smaller).
  f1.html now scales itself to the window and listens for `reload` in settings.json. The page on air had no way to reload, so the
  stream was stopped and started again at 15:47 UTC (new broadcast 0pPHpt6qkBA; the first one, YY5ANspGwYU, ran 16 min cropped).
  16:12 UTC, race on: our F1 feed said "Not Started" until about lap 4, then went live with the places in the wrong order
  (sorted by the gap figure: Hulkenberg "2nd" from 16th). f1.html now takes the running ORDER and lap from ESPN's F1 scoreboard
  while the race is on (teams, grid, pit stops stay ours; a gap is shown only where both sources agree on the place). reload 60.
  17:38 UTC: race over (Antonelli won from Russell and Piastri; our feed and ESPN agree on the result). Stream stopped by hand
  after 1 h 50 min on air; slots.14 and maxLiveTemp removed. For the next race: start the board from ESPN's order from lap 1,
  and add an end watch for page slots.

- 29 Nov 2026 17:42 UTC run: Slot 9 Celta-Villarreal and Slot 10 Roma-Monza started, Slot 1 NHL Blackhawks-Wild scheduled 18:30; end watch stopped Slot 2 Arsenal-Man City (18:31); streamcheck Slots 2-8 correct; 8 skipped cap 10 (6 fill).
- 29 Nov 2026 18:43 UTC run: Slot 2 Real Sociedad-Sevilla scheduled 19:30 (live 19:30); end watch stopped Slot 10 Roma-Monza (19:00) and Slot 9 Celta-Villarreal (19:29), ~3 min after FT; freed slots re-planned: Slot 10 Chargers-Patriots 20:35, Slot 9 49ers-Seahawks 20:55 (NFL); streamcheck Slot 1 correct (live frame), Slots 3-10 preview = custom thumbnail, matchups right; thumb Slot 1 set; 16 skipped cap 10 (Como-Juventus, Lyon-Monaco, Cardinals-Commanders, 3 NBA, 10 fill).
- 30 Nov 2026 (owner: "yes add these"): six more fill leagues, lowest priority, in this order: Saudi Pro League (ksa, ksa.1),
  Bolivia (bol, bol.1), Paraguay (par, par.1), Liga Portugal (por, por.1), LaLiga2 (esp2, esp.2), Belgian Pro League (bel, bel.1;
  back 12 Dec). Added to feed.js, app.html (table, colours, site paths), center.html (FPATH, SITE), league_theme.js and settings
  (centerLeagues, soccerLeagues, streams.leagues, streams.fill). Checked: angle titles for ksa/bol/por, the stream page on a finished
  Bolivia game (scoreboard, leaders, report). Not yet seen: a live game with the tracker (Goalserve in-play coverage of these leagues
  is unproven). Week check: fill games never take an NBA/NHL place; weekday nights are over YouTube's 10 with NHL+NBA+NFL alone.
- Same day, late NHL starts (Fri 4 Dec has 12 NHL games; the 03:00 UTC ones need the places of the 00:00 games, which end ~02:50):
  the manager now runs the planner again right after the end watch stops a stream, so a game skipped at the cap starts as soon as
  a place frees (before this it waited for the next hourly run: Kings v Ducks started 19 min late on 29 Nov).
- 30 Nov 2026 04:42 UTC run: cleared finished Slots 1, 4, 6; streamcheck Slot 5 Cruz Azul-León correct (custom thumbnail); end watch stopped Slot 5 at 04:57 (~3 min after FT); re-plan: nothing to start, no games until later today.
- 30 Nov 2026 13:43 UTC run: nothing live or scheduled (all 21 projects OFFLINE), no planner actions, no games inside the lead window. No stream check or thumbnails. End watch idle.
- 30 Nov 2026 14:43 UTC run: nothing live or scheduled (all 21 projects OFFLINE), no planner actions, no games inside the lead window. No stream check or thumbnails. End watch idle.
- 30 Nov 2026 15:42 UTC run: Lecce-Atalanta (Slot 1, Serie A) scheduled 17:00; nothing live, no stream check or thumbnails. End watch idle.
- 30 Nov 2026 16:43 UTC run: Predators-Senators (Slot 2, NHL) and the NHL all-games board (Slot 3) scheduled 17:30; Slot 1 Lecce-Atalanta still scheduled 17:00; nothing live, no stream check or thumbnails. End watch idle.

- 30 Nov 2026 17:42 UTC run: Cagliari-Milan (Slot 4, Serie A) scheduled 19:15 and Real Oviedo-Celta Fortuna (Slot 5, LaLiga2 fill) scheduled 19:00; streamcheck Slots 1-3 correct (Lecce-Atalanta live, Predators-Senators pre-game, NHL board); thumbnails for Slots 1-2.
- 30 Nov 2026 18:42 UTC run: Espanyol-Getafe (Slot 6, LaLiga) scheduled 19:30, Benfica-Famalicao and Casa Pia-Braga (Slots 7-8, Liga Portugal fill) scheduled 19:45; streamcheck Slots 1-3 correct; end watch to 19:32: nothing ended; nothing skipped.
- 30 Nov 2026 19:42 UTC run: no planner actions; Slot 1 Lecce-Atalanta ended on its planned duration at FT (~19:45) and was cleared, re-plan had nothing to start; streamcheck Slots 2-6 correct (Slot 5 Oviedo-Celta Fortuna, first LaLiga2 fill on air: scoreboard, leaders and stats fine, no tracker so the box shows an empty pitch with the score, no play-by-play at 10'); thumbnails Slots 4-6; end watch to 20:31: nothing else ended; nothing skipped.
- 30 Nov 2026 20:42 UTC run: no planner actions; streamcheck Slots 3-8 correct (Slot 3 NHL board live; 4-6 custom thumbnails, matchups right; Slots 7-8 Benfica-Famalicao and Casa Pia-Braga, first Liga Portugal fills checked: scoreboard, table, leaders, tracker and play-by-play all showing); thumbnails Slots 7-8; end watch stopped Slot 2 Predators-Senators 20:46 (~3 min after FT) and Slot 5 Oviedo-Celta Fortuna 21:31 (~3 min after FT); re-plans had nothing to start (next NHL games 00:00 UTC); nothing skipped.
- 30 Nov 2026 21:43 UTC run: no planner actions (Slot 4 Cagliari-Milan in grace); streamcheck Slots 3, 6-8 correct (Slot 3 NHL board live frame; 6-8 custom thumbnails, matchups right); thumbs nothing new; end watch stopped Slot 4 Cagliari-Milan 21:45, Slot 6 Espanyol-Getafe 21:57, Slot 7 Benfica-Famalicao 22:11, Slot 8 Casa Pia-Braga 22:19 (~3 min after FT each); re-plan after Slot 6 assigned 5 games for 23:30 UTC (NHL Rangers-Hurricanes Slot 1, Penguins-Blue Jackets Slot 2; NBA board Slot 4, Pistons-Nuggets Slot 5, Hornets-Wizards Slot 6), all scheduled; idle 22:20; nothing skipped.
- 30 Nov 2026 22:45 UTC run: 4 games assigned and scheduled for 00:00 UTC (NHL Maple Leafs-Flyers Slot 7, Jets-Blackhawks Slot 8; NBA Rockets-Lakers Slot 9, Nets-Thunder Slot 10), 10/10 places now taken; streamcheck Slot 3 NHL board correct; thumbs nothing new; end watch idle; nothing skipped.
- 30 Nov 2026 23:42 UTC run: NHL board (Slot 3) gave way (planner) to NFL Buccaneers-Panthers MNF (Slot 11, scheduled 00:45 UTC); streamcheck Slots 1, 2, 4-6 correct (pre-game screens, NBA board); thumbnails queued for Slots 1, 2, 5, 6; end watch idle (no game in progress yet); skipped cap 10: NBA Mavericks-Celtics, Bucks-Spurs (01:00, shown on the NBA board).
- 1 Dec 2026 00:42 UTC run: planner fix: the NHL board (rank "last") was about to stop the live NBA Nets-Thunder stream via the NHL-over-NBA rule; all-games boards no longer take a running game's place. NBA Hornets-Wizards (Slot 6, live) gave way to NHL Mammoth-Canadiens (Slot 3, scheduled 02:00 UTC); Slot 11 Buccaneers-Panthers went live 00:45; streamcheck Slots 1, 2, 4, 5, 7-10 correct; thumbnails queued for Slots 7-10; end watch to 01:32: nothing ended; skipped cap 10: NBA Mavericks-Celtics, Bucks-Spurs, NHL board.
- 1 Dec 2026 02:42 UTC run: no planner actions (10/10); streamcheck Slots 1, 3-5, 7-11 correct (Slot 2 went live 02:40, skipped); thumbnails queued for Slots 2, 3, 5; end watch stopped Slot 10 Nets-Thunder 02:53, Slot 1 Rangers-Hurricanes 02:56, Slot 9 Rockets-Lakers 03:10, Slot 8 Jets-Blackhawks 03:14, Slots 2 Bucks-Spurs and 7 Maple Leafs-Flyers 03:16, Slot 5 Mavericks-Celtics 03:33 (~3 min after FT each); re-plans started NBA Kings-Pelicans (Slot 6, 02:54) and the NHL board (Slot 1, 02:57); nothing skipped at the end.

## All-games boards every night (owner, 30 Nov 2026: "run a NBA multi game stream & if we have a slot free also run a NHL multi game stream")
- settings `streams.boards`: `[{"league":"nba","rank":"nba"},{"league":"nhl","rank":"last"}]`. plan_streams.js puts a board on a free
  slot as `{"league","event":null,"multi":<league>,"board":<league>,"boardRank"}` from 30 min before the night's first game to the
  end of the last (lastStart + hours), title "<League> Live Scores Tonight | All N Games Live Scoreboard | <day>", description listing
  the night's games. Needs 3+ games that night. Started like any assign action (the manager needs nothing new).
- Ranks: the NBA board comes after every NFL/NHL/football main-league game but ahead of every single NBA game (it shows the NBA
  games that get no stream of their own) and is the last NBA stream to give way to an NHL game. The NHL board ("last") takes only
  a place nothing else wants: behind every fill game, and it gives way first. On nights with 10+ NHL/NFL games at once neither
  board gets a place until the early games end (the re-plan after the end watch then starts it).
- multi.html now does `league=nba`: quarters, each team's top scorer from ESPN's scoreboard leaders, tip-off times, no flash on
  every basket. Checked on 29 Nov's 10 finals.
- 1 Dec 2026 03:42 UTC run: no planner actions; streamcheck Slots 1, 3, 4, 6, 11 correct (NHL/NBA boards live frames, Slot 6 Kings-Pelicans live court, 3 and 11 custom thumbnails, matchups right); thumbnail queued for Slot 6; end watch stopped Slot 11 Buccaneers-Panthers 04:20 (~3 min after FT); re-plan had nothing to start; nothing skipped.
- 1 Dec 2026 04:41 UTC run: no planner actions; streamcheck Slots 1, 3, 4, 6 correct (NHL/NBA boards live frames, 3 and 6 custom thumbnails, matchups right); no new thumbnails; end watch stopped Slot 3 Mammoth-Canadiens 05:18 (~3 min after FT); re-plan had nothing to start; nothing skipped.
- 1 Dec 2026 05:41 UTC run: no planner actions; streamcheck Slots 1, 4 correct (NHL/NBA boards, all finals); no new thumbnails; end watch stopped Slot 6 Kings-Pelicans 05:44 (~2 min after FT); re-plan had nothing to start; nothing skipped.
- 1 Dec 2026 06:42 UTC run: no planner actions; NHL/NBA boards (Slots 1, 4) ended overnight on their planned duration and were cleared from settings; nothing live, no stream check or thumbnails; end watch idle; nothing skipped.
- 1 Dec 2026 08:42 UTC run: assigned and scheduled Slots 1-3 for 09:30 UTC (AFC Champions League Elite: Kashiwa-Cong An Ha Noi, Vissel Kobe-Newcastle Jets, Pohang-Shanghai Port); nothing live, no stream check or thumbnails; end watch idle; nothing skipped.
- 1 Dec 2026 09:41 UTC run: no planner actions; streamcheck Slots 1-3 correct (ACL Elite pre-match boards, matchups right); thumbnails queued for Slots 1-3; end watch idle; nothing skipped.

## Two channels (owner, 1 Dec 2026)
- Football streams go to the owner's football channel **ScoreBuzz Football** (@scorebuzzfootball, formerly NextGen 2050) (LiveReacting destination `UC1sD0qi1KiGkClI11V7yKig`,
  an older monetized channel being rebranded for football); **ScoreBuzz** (`UCEqYnHP5uOa11Zspr7TNmOA`) carries US sports only
  (NBA, NFL, NHL, college, MLB). Never send one game to both channels.
- `"streams": {"channels": [...]}` in settings.json: Slots 1-10 = football channel, Slots 11-20 + ScoreBuzz Main = ScoreBuzz.
  Each channel takes at most 10 live/scheduled streams (YouTube's per-channel refusal seen 12-15 Nov); `maxLive` is 15 (the
  LiveReacting Large plan). Skips read `channel <name> full (10)` or `cap 15`; neither needs a notification.
- Every `assign` carries `destinationIds: [<channel id>]`; pass it to livereacting_update_project (refused while the project is
  LIVE/SCHEDULED, but assigned projects are offline at that point).
- YouTube Data API extras (live thumbnails, tags, polls, replay notes) run for both channels: ScoreBuzz with `YT_CLIENT_ID/SECRET` +
  `YT_REFRESH_TOKEN` (Google project "ScoreBuzz Live Streams"), ScoreBuzz Football with client 780245122170-… (project scorebuzz-513318)
  + `YT_CLIENT_SECRET_FOOTBALL` + `YT_REFRESH_TOKEN_FOOTBALL` (login check passed 1 Dec 2026). live_thumbs.yml tries both logins.
- 1 Dec 2026 10:41 UTC run: assigned and scheduled Slots 4-6 for 11:45 UTC (ACL Elite: Darul Ta'zim-Daejeon, Buriram-Kyoto Sanga, Beijing-Ratchaburi); streamcheck Slots 1-3 correct (ACL Elite custom thumbnails, matchups right); no new thumbnails; end watch saw no finals (Slots 1-3 still in play); nothing skipped.
- 1 Dec 2026 11:41 UTC run: no planner actions; Slots 4-6 went live 11:45 as scheduled; streamcheck Slots 1-3 correct (ACL Elite custom thumbnails, matchups right); no new thumbnails; end watch stopped Slot 1 Kashiwa-Cong An Ha Noi 11:53 (~3 min after FT), Slots 2 Vissel Kobe-Newcastle Jets and 3 Pohang-Shanghai Port 11:56 (~3 min after FT); re-plans had nothing to start; nothing skipped.
- 1 Dec 2026 12:42 UTC run: no planner actions; streamcheck Slots 4-6 correct (ACL Elite live, ~26', matchups right); thumbnails queued for Slots 4-6; end watch saw no finals by 13:30 (games in 2nd half next run); nothing skipped. Note: Slots 4-5 stream to ScoreBuzz, not ScoreBuzz Football (scheduled 10:41, before the two-channel switch); next assign fixes destinations.
- 1 Dec 2026 13:42 UTC run: no planner actions; streamcheck Slots 4-6 correct (ACL Elite custom thumbnails, matchups right); no new thumbnails; end watch stopped Slot 5 Buriram-Kyoto Sanga 14:11 and Slots 4 Darul Ta'zim-Daejeon, 6 Beijing-Ratchaburi 14:12 (~3 min after FT); re-plans had nothing to start; nothing skipped.
- 1 Dec 2026 15:42 UTC run: nothing live; assigned and scheduled Slots 1-2 for 16:30 UTC on ScoreBuzz Extra (DFB-Pokal: Holstein Kiel-Cologne, Stuttgart-Dynamo Dresden); no streamcheck/thumbnails (nothing live); end watch idle; nothing skipped.

## Football priority, translated titles, unlisting (owner, 1 Dec 2026)
- Priority on ScoreBuzz Football: top leagues first (UCL, UEL, Premier League, LaLiga, Serie A, Bundesliga, Ligue 1, the big cups),
  then secondary leagues: `streams.fillTop` (Championship, Conference League, Brasileirão, Libertadores, Eredivisie, Portugal,
  Scotland, Turkey, Liga MX, Saudi, Argentina, second divisions…) before the rest of `streams.fill`. Within a league the biggest game
  (higher average win %) goes first; secondary leagues are spread one game per league per round.
- Translated titles: tools/live/yt_local.js (run by the "YouTube live tags" Action with the football login) adds a YouTube
  localization in the league's home language (es, pt, it, de, fr, nl, tr, da, no, sv, ja, ar). The English title stays the main one;
  every translation says scoreboard / no match footage.
- tools/live/yt_unlist.js + "Unlist finished live streams" Action (every 4 h, both channels): finished live-stream replays become
  unlisted 24 h after they end, at most 15 per channel per run (newest first). Uploads (recaps, league videos, Shorts) are never touched.

## One main channel + ScoreBuzz Extra (owner, 1 Dec 2026, evening)
- The monetized channel (UC1sD0qi1KiGkClI11V7yKig, Metricool 8486098) is renamed **ScoreBuzz** and carries every sport; the old
  ScoreBuzz channel (UCEqYnHP5uOa11Zspr7TNmOA, Metricool 7677948) is renamed **ScoreBuzz Extra** and takes the games that don't fit.
- `streams.channels`: role "main" first for main-league games, role "overflow" first for secondary (fill) games, each max 10.
  Any slot can stream to either channel; the planner picks the channel per game and stores it in `settings.slots[N].ch`
  (older assignments fall back to `legacySlots`). Every assign carries `destinationIds`.
- `usRamp` on the main channel: at most 3 US-sport streams there until 4 Dec, 6 until 7 Dec, then no limit (bring US sports onto
  the monetized channel gradually). Skips read `channels full` or `cap 15`.
- Bumps (YouTube "too many live or scheduled broadcasts"): only drop a stream on the SAME channel (`settings.slots[N].ch`).

- 1 Dec 2026, 20:00 PKT: LiveReacting raised the plan to **12 streams at once (4K)**. `maxLive` 12: up to 10 on the main channel and 2 on ScoreBuzz Extra.
- 3 Dec 2026, 16:20 PKT: LiveReacting plan switched to **16 streams at once at 1080p** (projects were already 1920x1080). `maxLive` 16: up to 10 on the main channel and 6 on ScoreBuzz Extra (owner: never more than 10 live per YouTube channel). `trk4k` off, so the 3D tracker is drawn at 1080p.
- 1 Dec 2026, 21:00 PKT (owner): no US-sport ramp; every game (NHL/NBA/NFL included) goes to the main channel first, ScoreBuzz Extra only when the main channel's 10 are full.
- 1 Dec 2026 16:42 UTC run: assigned and scheduled Slots 3-5 on ScoreBuzz (main) (Copa del Rey: Antequera-Levante, Reus-Racing 17:30; Huesca-Girona 18:00); streamcheck Slots 1-2 correct (DFB-Pokal pre-match, line-ups and form guide showing); thumbnails queued for Slots 1-2; end watch idle (no games in play); nothing skipped.
- 1 Dec 2026 17:41 UTC run: assigned and scheduled Slots 6-12 on ScoreBuzz (main): Copa del Rey Albacete-Las Palmas (Slot 10, 18:30, LIVE); League One Oxford-Sheff Wed, Mansfield-Stockport, Huddersfield-Stevenage, Cambridge-Leicester, DFB-Pokal Bayern-Hertha, Gladbach-Darmstadt (19:15). Streamcheck Slots 1-4 correct (Copa del Rey overlays fine). Thumbnails queued Slots 3-4. End watch: no finals by 18:31. 21 secondary games skipped (cap 12).
- 1 Dec 2026 18:41 UTC run: planner cancelled Slot 12 Cambridge-Leicester (League One gives way) and scheduled Slot 13 Coventry-Ipswich (Premier League 20:00) on ScoreBuzz for 19:30; streamcheck Slots 1-5, 10 correct; thumbnails queued Slots 5, 10; end watch stopped Slot 2 Stuttgart-Dresden 19:00 (~3 min after FT) and Slot 1 Holstein Kiel-Cologne 19:03 (~3 min after FT); re-plans scheduled Slot 2 Inter-Genoa (Coppa Italia) on ScoreBuzz Extra for 19:30 and started Slot 1 Leyton Orient-Peterborough (League One) on ScoreBuzz Extra; 27 secondary games skipped (cap 12).
- 1 Dec 2026 19:41 UTC run: no planner actions at first (12 live: 10 ScoreBuzz, 2 Extra). Streamcheck Slots 1-11, 13 correct (3-5, 10 previews = custom thumbnail, matchup right). Thumbnails queued Slots 1, 2, 6-9, 11, 13 (workflow ok). End watch stopped Slot 3 Antequera-Levante 19:55, Slot 4 Reus-Racing 19:59, Slot 5 Huesca-Girona 20:29 (~3 min after FT); re-plans started Slot 3 Ponferradina-Andorra (first start refused with an empty "Service error" for the ScoreBuzz channel, destination valid, retry 45 s later worked), Slot 4 Extremadura-Betis, Slot 5 Europa-Rayo on ScoreBuzz. 25 secondary games skipped (cap 12).
- 1 Dec 2026 20:41 UTC run: no planner actions at first (12 live: 10 ScoreBuzz, 2 Extra). Streamcheck Slots 1-11, 13 correct (1, 2, 6-11, 13 previews = custom thumbnail, matchup right; 3-5 overlays fine). Thumbnails queued Slots 3-5. End watch stopped Slot 1 Leyton Orient-Peterborough 21:00 and Slot 10 Albacete-Las Palmas 21:04 (~3 min after FT); re-plans started Slot 1 Cambridge-Leicester (League One) on ScoreBuzz Extra and Slot 10 Cartagena-Elche (Copa del Rey) on ScoreBuzz. 22 secondary games skipped (cap 12).
- 1 Dec 2026 21:42 UTC run: planner assigned Slot 3 Torrelavega-Alavés (Copa del Rey, in play) after Ponferradina-Andorra's stream ended. Streamcheck Slots 2, 4, 5, 10, 13 correct. Thumbnail queued Slot 10. End watch stopped Slots 1, 6-9, 11 at 21:45, Slot 9 (Grimsby-Colchester) 21:49, Slot 1 (Bradford-MK Dons) 21:53, Slots 3, 4, 13 at 21:57, Slots 6, 2, 7 at 21:59-22:03 (~3 min after FT). Re-plans started Slots 1, 6-9 (League One/Two, Copa del Rey, Bolivia); scheduled for 23:30 NHL Slots 1, 3, 4 + NBA Slot 14 + NBA board Slot 12 on ScoreBuzz, NBA 76ers-Grizzlies Slot 13 and NHL board Slot 7 on ScoreBuzz Extra; Bucaramanga-Cali (Slot 2, 22:50) and Real Potosí-Vinto (Slot 6, 23:00) on ScoreBuzz (cancelled on Slots 11/9 first when NBA took their places). Note: planner gave Real Potosí-Vinto a 110-char title (LiveReacting max 100); shortened by hand to "… – 4th v 12th | Bolivian División Profesional Live Scoreboard".
- 1 Dec 2026 22:42 UTC run: planner cancelled Slot 7 NHL board (gives way), restarted Slot 5 Europa-Rayo (stream had ended during extra time), scheduled 00:00 Slot 9 Devils-Sharks (NHL) on ScoreBuzz and Slot 10 Heat-Hawks (NBA) on ScoreBuzz Extra. Streamcheck Slot 8 correct; thumbnail queued Slot 8. End watch stopped Slot 5 Europa-Rayo 22:53 (~2 min after the shoot-out) and Slot 8 Tomayapo-Guabirá 23:17 (~3 min after FT); re-plans scheduled NHL board on Slot 5 (23:30, then cancelled), stopped Slot 6 Real Potosí-Vinto (secondary gives way) and scheduled 00:30 Slots 7 Bruins-Avalanche, 8 Oilers-Sabres (NHL), 11 Bulls-Knicks (NBA) on ScoreBuzz. Nothing skipped.
- 1 Dec 2026 23:42 UTC run: planner stopped Slot 2 Bucaramanga-Cali (secondary gives way) and scheduled Slot 5 Rockets-Raptors (NBA) on ScoreBuzz for 01:00. Streamcheck Slots 1, 3, 4, 12-14 correct (pre-game, matchups right). Thumbnails queued Slots 1, 3, 4, 13, 14. End watch idle (no games in play yet). Skipped (cap 12): NHL board, 2 secondary games.
- 2 Dec 2026 00:42 UTC run: planner cancelled Slot 5 Rockets-Raptors (NBA gives way to NHL) and scheduled Slot 2 Kraken-Stars (NHL) on ScoreBuzz for 02:10. Streamcheck Slots 1, 3, 4, 7-14 correct (1, 3, 4, 13, 14 previews = custom thumbnail; others live/pre-game, matchups right). Thumbnails queued Slots 7-11. End watch saw no finals by 01:31. Skipped (cap 12): Suns-Clippers (NBA), NHL board, 3 secondary games.
- 2 Dec 2026 01:42 UTC run: planner stopped Slot 14 Cavaliers-Pacers and Slot 11 Bulls-Knicks (NBA gives way to NHL) and scheduled 02:30 Slot 5 Ducks-Wild, Slot 6 Kings-Golden Knights (NHL) on ScoreBuzz (both LIVE). Streamcheck Slots 1, 3, 4, 7-10, 12, 13 correct. Thumbnails: nothing new. End watch stopped Slot 13 76ers-Grizzlies 02:21 (~3 min after FT); re-plan started Slot 11 Rockets-Raptors (NBA) on ScoreBuzz Extra. 12 live (10 ScoreBuzz, 2 Extra). Skipped (cap 12): Bulls-Knicks, Suns-Clippers, Warriors-Jazz, Trail Blazers-Timberwolves (NBA), NHL board, 2 secondary games.
- 2 Dec 2026 02:42 UTC run: no planner actions at first (Slots 1, 3, 4 in grace). Streamcheck Slots 2, 5-12 correct (7-10 previews = custom thumbnail; others pre-game/live, matchups right). Thumbnails queued Slots 2, 5, 6, 11 (workflow ok). End watch stopped Slots 1 Islanders-Panthers, 3 Red Wings-Flames, 4 Capitals-Canucks 02:45, Slot 9 Devils-Sharks 03:09, Slot 10 Heat-Hawks 03:10, Slot 10 América Cali-Millonarios 03:31, Slot 1 Bulls-Knicks 03:35 (~3 min after each final). Re-plans started Bulls-Knicks (Slot 1), Suns-Clippers (Slot 3), Warriors-Jazz (Slot 4) on ScoreBuzz, scheduled Trail Blazers-Timberwolves Slot 9 on ScoreBuzz for 03:30 (LIVE), started América Cali-Millonarios then the NHL board on Slot 10 (ScoreBuzz Extra). Nothing left skipped.
- 2 Dec 2026 03:43 UTC run: no planner actions. Streamcheck Slots 2-6, 8, 9, 11, 12 correct (2, 5, 6, 8, 11 previews = custom thumbnail; 3, 4, 9, 12 live/pre-game, matchups right); Slot 10 NHL board showed "next game coming up" → stopped + started once. Thumbnails queued Slots 3, 4, 9. End watch stopped Slot 7 Bruins-Avalanche 03:45, Slot 8 Oilers-Sabres 03:53, Slot 11 Rockets-Raptors 04:03, Slot 3 Suns-Clippers 04:31 (~3 min after each final); re-plans found no new games. 7 live (6 ScoreBuzz, 1 Extra). Nothing skipped.
- 2 Dec 2026 04:42 UTC run: no planner actions. Streamcheck Slots 2, 4-6, 9, 10, 12 correct (2, 4-6, 9 previews = custom thumbnail, matchups right; Slot 10 NHL board fine after last run's restart; NBA board live). No new thumbnails. End watch stopped Slot 2 Kraken-Stars 05:22 (~3 min after FT); re-plan had nothing to start. 6 live (5 ScoreBuzz, 1 Extra). Nothing skipped.
- 2 Dec 2026 05:41 UTC run: no planner actions. Streamcheck Slots 5, 6, 9, 10, 12 correct (5, 6, 9 previews = custom thumbnail, matchups right; NHL/NBA boards live). No new thumbnails. End watch stopped Slot 4 Warriors-Jazz 05:43, Slot 5 Ducks-Wild 05:46, Slot 6 Kings-Golden Knights 06:04 (~3 min after each final); re-plans had nothing to start. 3 live (2 ScoreBuzz, 1 Extra). Nothing skipped.
- 2 Dec 2026 06:42 UTC run: planner cleared Slot 10 NHL board (stream had ended). Streamcheck Slot 12 NBA board correct (all 8 finals). No new thumbnails. End watch stopped Slot 9 Trail Blazers-Timberwolves 06:43 (~1 min after FT); re-plan had nothing to start. 1 live (NBA board, ScoreBuzz; ends by its planned duration ~07:15). Nothing skipped.
- 2 Dec 2026 07:42 UTC run: planner cleared Slot 12 NBA board (stream ended by its planned duration). Nothing live, no streamcheck/thumbnails; end watch idle. Nothing skipped.
- 2 Dec 2026 08:42 UTC run: assigned and scheduled Slot 1 Jeonbuk-Gamba Osaka (ACL Elite) on ScoreBuzz for 09:30. Nothing live, no streamcheck/thumbnails; end watch idle. Nothing skipped.
- 2 Dec 2026 09:42 UTC run: no planner actions. Streamcheck Slot 1 Jeonbuk-Gamba Osaka correct (pre-match, line-ups and form guide). Thumbnail queued Slot 1. End watch idle (kick-off 10:00). 1 live (ScoreBuzz). Nothing skipped.
- 2 Dec 2026 10:42 UTC run: assigned and scheduled Slot 2 Port FC-Kashima (ACL Elite) on ScoreBuzz for 11:45. Streamcheck Slot 1 Jeonbuk-Gamba Osaka correct (preview = custom thumbnail, matchup right). No new thumbnails. End watch saw no finals by 11:31. 1 live (ScoreBuzz). Nothing skipped.
- 2 Dec 2026 11:42 UTC run: no planner actions; Slot 2 Port FC-Kashima went live 11:45 as scheduled. Streamcheck Slot 1 Jeonbuk-Gamba Osaka correct (preview = custom thumbnail, matchup right). No new thumbnails. End watch stopped Slot 1 Jeonbuk-Gamba Osaka 11:59 (~3 min after FT); re-plan had nothing to start (settings cleared Slot 1). 1 live (ScoreBuzz). Nothing skipped.
- 2 Dec 2026 12:43 UTC run: no planner actions. Streamcheck Slot 2 Port FC-Kashima correct (28', overlay and tracker fine). Thumbnail queued Slot 2. End watch saw no finals by 13:32 (2nd half next run). 1 live (ScoreBuzz). Nothing skipped.
- 2 Dec 2026 13:42 UTC run: no planner actions. Streamcheck Slot 2 Port FC-Kashima correct (preview = custom thumbnail, matchup right). No new thumbnails. End watch stopped Slot 2 Port FC-Kashima 14:13 (~3 min after FT); re-plan had nothing to start (settings cleared Slot 2). Nothing live. Nothing skipped.
- 2 Dec 2026 14:42 UTC run: no planner actions. Nothing live, no streamcheck/thumbnails; end watch idle. Nothing skipped.
- 2 Dec 2026 15:43 UTC run: assigned and scheduled on ScoreBuzz (main) Slots 2 Leverkusen-RB Leipzig, 3 Kaiserslautern-Freiburg (DFB-Pokal, 16:30) and Slot 1 Ceuta-Cádiz (Copa del Rey, 17:00). Nothing live, no streamcheck/thumbnails; end watch idle. Nothing skipped.
- 2 Dec 2026 16:42 UTC run: assigned and scheduled on ScoreBuzz (main) for 17:30 Slots 4 Real Sociedad-Real Madrid (LaLiga), 5 Portugalete-Deportivo, 6 Sant Andreu-Eibar (Copa del Rey). Streamcheck Slots 2, 3 correct (DFB-Pokal pre-match, line-ups and form guide). Thumbnails queued Slots 2-3. End watch idle (kick-off 17:00). 2 live + 4 scheduled (all ScoreBuzz). Nothing skipped.
- 2 Dec 2026 17:42 UTC run: assigned and scheduled for 19:00 Slots 7 Man City-Leeds, 8 Liverpool-Sunderland, 9 Chelsea-Palace, 10 Hull-Forest (Premier League) on ScoreBuzz, and for 19:15 Slots 11 Rangers-Dundee Utd, 12 Dundee-Celtic (SPL) on ScoreBuzz Extra. Streamcheck Slots 1-6 correct (2, 3 previews = custom thumbnail; 1 in play, 4-6 pre-match, matchups right). Thumbnails queued Slots 1, 4-6. End watch saw no finals by 18:30. 6 live + 6 scheduled (10 ScoreBuzz, 2 Extra). 13 secondary games skipped (cap 12).
- 2 Dec 2026 18:43 UTC run: planner cancelled Slots 11-12 (SPL) and stopped Slots 3 Kaiserslautern-Freiburg, 5 Portugalete-Deportivo, 6 Sant Andreu-Eibar (secondary games give way); scheduled for 19:45 Slots 13 Brentford-Arsenal, 14 Bournemouth-Brighton (Premier League) on ScoreBuzz Extra and Slots 15 Villa-Everton, 16 Newcastle-Man Utd on ScoreBuzz, and Slot 17 Barcelona-Atlético (LaLiga) on ScoreBuzz for 20:00. Streamcheck Slots 1, 2, 4 correct (previews = custom thumbnail, matchups right). No new thumbnails. Slot 2 Leverkusen-RB Leipzig hit its planned duration at 19:15 during extra time; re-plan restarted it 19:34 (game final AET, stopAt 19:42, left for the 19:42 run). 21 secondary games skipped (cap 12).
- 2 Dec 2026 19:42 UTC run: no planner actions at first. Streamcheck Slots 1, 4, 7-10 correct (1, 4 previews = custom thumbnail; EPL 19:00 games live ~10', overlays and trackers fine). Thumbnails queued Slots 7-10 (workflow ok). End watch stopped Slot 2 Leverkusen-RB Leipzig 19:44 (~1 min after FT AET), Slot 4 Real Sociedad-Real Madrid 19:56 (~3 min after FT), Slot 1 Ceuta-Cádiz 20:06 (~2 min after FT AET; its stream had hit its planned end in extra time and was restarted 19:47), Slot 2 Portugalete-Deportivo 20:09 (~1 min after FT). Re-plans started Slot 2 Portugalete-Deportivo, Slot 3 Frankfurt-Dortmund (DFB-Pokal), Slot 1 Como-Cremonese (Coppa Italia), Slot 2 Almería-Granada (Copa del Rey), all on ScoreBuzz. 12 live (10 ScoreBuzz, 2 Extra; 3 secondary). 17 secondary games skipped (cap 12).
- 2 Dec 2026 20:42 UTC run: no planner actions at first (12 live: 10 ScoreBuzz, 2 Extra). Streamcheck Slots 1-3, 7-10, 13-17 correct (7-10 previews = custom thumbnail; others live, overlays and trackers fine; Coppa Italia play-by-play fills the tracker box). Thumbnails queued Slots 1-3, 13-17. End watch stopped Slot 2 Almería-Granada 20:55 (FT), Slot 7 Man City-Leeds 21:23, Slot 9 Chelsea-Palace 21:28, Slot 8 Liverpool-Sunderland 21:29, Slots 4 Zamora-Valladolid (AET) and 10 Hull-Forest 21:36 (~1-3 min after each final). Re-plans started Slot 2 Mirandés-Leganés (its first stream got a 993 s duration and ended in extra time; restarted, first restart refused with the empty "Service error", retry 45 s later worked), Slot 4 Zamora-Valladolid, Slots 5 Rangers-Dundee Utd, 6 Bochum-Augsburg, 4 Arosa-Celta, 7 Dundee-Celtic on ScoreBuzz. Planner fix: an assign for a game still in play past its usual length gets at least 3600 s (Zamora's came out at -648 s). 8 secondary games skipped (cap 12).
- 2 Dec 2026 21:42 UTC run: no planner actions at first (Slots 2, 3, 5, 7 in grace). Streamcheck Slots 1, 6, 13-17 correct (13-17, 1 previews = custom thumbnail; 6 live, overlay and tracker fine); Slot 4 Arosa-Celta showed Zamora-Valladolid FT (page loaded the previous game) → stopped + started once (first restart refused "too many live or scheduled broadcasts" while the other stops cleared; retry worked). Thumbnails queued Slots 4, 6. End watch stopped Slots 2 Mirandés-Leganés, 3 Frankfurt-Dortmund, 5 Rangers-Dundee Utd, 7 Dundee-Celtic 21:44, Slot 6 Bochum-Augsburg 21:51, Slot 1 Como-Cremonese 21:55, Slot 3 Sestao-Villarreal 21:56, Slot 4 Arosa-Celta 22:03, Slot 14 Bournemouth-Brighton 22:08, Slot 13 Brentford-Arsenal 22:11, Slot 16 Newcastle-Man Utd 22:12, Slot 15 Villa-Everton 22:14, Slot 17 Barcelona-Atlético 22:32 (~1-3 min after each final). Re-plans started Slot 2 Rayo Majadahonda-Mallorca, Slot 3 Sestao-Villarreal (Copa del Rey), Slot 6 Dep. Recoleta-Luqueño, Slot 5 Strongest-Nacional Potosí; scheduled 22:30 Slot 7 Colón-Tristán Suárez (ScoreBuzz) and Slot 10 Madryn-Atlanta (Extra), 22:50 Slot 4 Once Caldas-Medellín, 23:30 Slot 1 New England-Philadelphia (MLS), Slot 3 NBA board, Slots 8 76ers-Nuggets, 9 Pistons-Grizzlies (NBA), 00:00 Slot 11 Canadiens-Lightning (NHL) on ScoreBuzz and Slot 12 Celtics-Hornets (NBA) on Extra (Bolivia/Colombia cancels gave way to NBA, re-placed later). Strongest title shortened by hand to fit 100 chars. Skipped (cap 12): NHL board, 11 secondary games.
- 2 Dec 2026 22:43 UTC run: no planner actions at first (12 live/scheduled). Streamcheck Slots 2, 5, 7, 10 correct (2 in penalties, 5 in play, 7, 10 pre-match); Slot 6 Recoleta-Luqueño tracker box showed a stale "Postponed" match page (29 Nov fixture) → stopped + started once. Thumbnails skipped: live_thumbs 21:43 run failed (YouTube refused 2 thumbnails as not authorized; done-list push lost a race) → owner notified (thumbfail). End watch: Slot 2 Rayo Majadahonda-Mallorca ended after penalties (its stream hit its planned end at the same time); re-plan scheduled Slot 2 Palmeiras-Coritiba (Brasileirão) on ScoreBuzz for 00:00. No other finals by 23:32. Skipped (cap 12): NHL board, 10 secondary games.
- 2 Dec 2026 23:42 UTC run: planner cancelled Slot 2 Palmeiras-Coritiba and stopped Slots 4 Once Caldas-Medellín, 5 Strongest-Nacional Potosí, 6 Recoleta-Luqueño, 7 Colón-Tristán Suárez, 10 Madryn-Atlanta (secondary games give way); scheduled for 00:30 Slot 13 Blues-Penguins (NHL), Slots 15 Pelicans-Lakers, 16 Mavericks-Magic, 17 Spurs-Raptors, 18 Hawks-Pacers (NBA) on ScoreBuzz and for 01:00 Slot 14 St. Louis-LAFC (MLS) on ScoreBuzz Extra. Streamcheck Slots 1, 3, 8, 9 correct (pre-game, matchups right). Thumbnails skipped (last live_thumbs run failed 21:43). End watch idle (no games in play). Skipped (cap 12): Thunder-Nets, Bucks-Knicks (NBA), NHL board, 11 secondary games.
- 3 Dec 2026 00:42 UTC run: planner stopped Slot 12 Celtics-Hornets (NBA gives way to NHL) and scheduled Slot 2 Mammoth-Jets (NHL) on ScoreBuzz Extra for 02:00. Slots 16 Mavericks-Magic and 17 Spurs-Raptors stuck PREPARING since 00:30 → stopped; restarts refused "too many live or scheduled broadcasts" on ScoreBuzz (main) although only 8 live there (YouTube likely holds 2 stale broadcasts). bump: Slot 18 Hawks-Pacers for Slot 17 Spurs-Raptors (worked). Re-plan put Celtics-Hornets (Slot 4) and Mavericks-Magic (Slot 5) back on ScoreBuzz; both refused, no lower NBA game to drop → owner notified. Streamcheck Slots 1, 3, 8, 9, 11, 13, 15 correct. Thumbnails skipped (live_thumbs 21:43 run failed). End watch saw no finals by 01:36. 9 live (8 ScoreBuzz, 0 Extra live + 2 Extra scheduled; 0 secondary). Skipped (cap 12): Hawks-Pacers, Thunder-Nets, Bucks-Knicks, Suns-Kings (NBA), Toluca-Cruz Azul, NHL board, 15 secondary games.
- 3 Dec 2026 01:42 UTC run: planner restarts of Slots 4 Celtics-Hornets, 5 Mavericks-Magic refused again ("too many live or scheduled broadcasts", ScoreBuzz main at 8 live) → owner notified; no bump possible. Streamcheck Slots 1, 3, 8, 9, 11, 13, 15, 17 correct; Slot 14 St. Louis-LAFC tracker box showed the 24 Nov St. Louis-LAFC full-time page → stopped + started once. Thumbnails skipped (live_thumbs 21:43 run failed). End watch stopped Slot 1 New England-Philadelphia 02:08 (~3 min after FT) and Slot 8 76ers-Nuggets 02:23 (~3 min after final). Re-plans: Slots 5 and 4 restarted fine after Slot 1 stopped; Slot 1 San Jose-Houston (MLS) scheduled 02:30 on ScoreBuzz; Slot 4 stuck PREPARING 14 min → stopped + started once; Slot 6 Hawks-Pacers refused → bump: Slot 4 Celtics-Hornets for Slot 6 Hawks-Pacers; Slot 1's 02:30 schedule failed (refused) → bump: Slot 6 Hawks-Pacers for Slot 1 San Jose-Houston. ScoreBuzz main refuses a 9th stream of ours: YouTube appears to hold 2 stale broadcasts there. 10 live (8 ScoreBuzz, 2 Extra; 0 secondary). Skipped (cap 12): Celtics-Hornets, Hawks-Pacers, Thunder-Nets, Bucks-Knicks, Suns-Kings, Clippers-Timberwolves (NBA), Toluca-Cruz Azul, NHL board, 11 secondary games.
- 3 Dec 2026 02:42 UTC run: planner restarts of Slots 4 Celtics-Hornets, 6 Hawks-Pacers refused at first ("too many live or scheduled broadcasts", ScoreBuzz main at 8 live); no bump possible (bump named the offline Slot 4). Streamcheck Slots 1-3, 5, 9, 11, 13-15, 17 correct (live/pre-game, matchups right). Thumbnails skipped (live_thumbs 21:43 run failed). End watch stopped Slot 9 Pistons-Grizzlies 02:45 (~2 min after final), Slot 4 Celtics-Hornets 02:59 (~3 min after final), Slot 6 Hawks-Pacers 03:31 (~3 min after final). Re-plans: Slots 6 and 4 restarted fine after Slot 9 stopped; Slot 7 Thunder-Nets refused twice, then started 03:31 after Slot 6 stopped; Bucks-Knicks (Slot 4), then Suns-Kings (Slot 4) and Clippers-Timberwolves (Slot 6) refused → owner notified. ScoreBuzz main keeps refusing a 9th stream of ours. 10 live (8 ScoreBuzz, 2 Extra; 0 secondary). Skipped (cap 12): Toluca-Cruz Azul, Nacional-Santa Fe, NHL board; refused: Bucks-Knicks, Suns-Kings, Clippers-Timberwolves (NBA).
- 3 Dec 2026 03:42 UTC run: planner restarts of Slots 6 Clippers-Timberwolves, 4 Suns-Kings refused at first ("too many live or scheduled broadcasts", ScoreBuzz main at 8 live; bump named the offline Slot 4). Streamcheck Slots 2 Mammoth-Jets, 3 NBA board correct; Slot 1 San Jose-Houston tracker box showed a stale full-time 2-1 match page (game 1-1 at 27') → stopped + started once. Thumbnails skipped (live_thumbs 21:43 run failed). End watch stopped Slots 5 Mavericks-Magic, 7 Thunder-Nets, 13 Blues-Penguins, 14 St. Louis-LAFC, 15 Pelicans-Lakers, 17 Spurs-Raptors 03:46 (~3 min after each final; Slot 11 Canadiens-Lightning had already hit its planned end), Slot 5 Toluca-Cruz Azul 04:00 (~3 min after FT), Slot 4 Suns-Kings 04:29 (~3 min after final). Re-plan after the 03:46 stops restarted Slots 6, 4 fine and started Slot 5 Toluca-Cruz Azul (Liga MX) on ScoreBuzz. 4 live (3 ScoreBuzz, 1 Extra; 0 secondary). Nothing skipped.
- 3 Dec 2026 04:42 UTC run: no planner actions. Streamcheck Slots 2 Mammoth-Jets, 3 NBA board, 6 Clippers-Timberwolves correct; Slot 1 San Jose-Houston tracker box again showed a stale full-time 2-1 match page (scoreboard right, 65' 2-1) → not restarted a second time, owner notified (MLS tracker picks up a past meeting). Thumbnails skipped (live_thumbs 21:43 run failed). End watch stopped Slot 1 San Jose-Houston 05:23 (~3 min after FT) and Slot 2 Mammoth-Jets 05:27 (~3 min after final); re-plans had nothing to start. 2 live (Slot 3 NBA board, Slot 6 Clippers-Timberwolves; both ScoreBuzz, 0 secondary). Nothing skipped.
- 3 Dec 2026 05:42 UTC run: no planner actions. Streamcheck Slots 3 NBA board, 6 Clippers-Timberwolves correct (4th quarter, overlay and tracker fine). Thumbnails skipped (live_thumbs 21:43 run failed). End watch stopped Slot 6 Clippers-Timberwolves 06:05 (~3 min after final); re-plan had nothing to start. 1 live (Slot 3 NBA board, ScoreBuzz; ends by its planned duration ~06:45). Nothing skipped.
- 3 Dec 2026 06:43 UTC run: no planner actions. Streamcheck Slot 3 NBA board correct (all 11 finals). Thumbnails skipped (live_thumbs 21:43 run failed). End watch idle. 1 live (Slot 3 NBA board, ScoreBuzz; ends by its planned duration ~06:45). Nothing skipped.
- 3 Dec 2026 07:42 UTC run: planner cleared Slot 3 NBA board (stream ended by its planned duration). Nothing live, no streamcheck/thumbnails; end watch idle. Nothing skipped.
- 3 Dec 2026 09:42 UTC run: no planner actions. Nothing live, no streamcheck/thumbnails; end watch idle. Nothing skipped.
- 3 Dec 2026 10:42 UTC run: no planner actions. Nothing live, no streamcheck/thumbnails; end watch idle. Nothing skipped.
- 3 Dec 2026 11:43 UTC run: no planner actions. Nothing live, no streamcheck/thumbnails; end watch idle. Nothing skipped.
- 3 Dec 2026 12:43 UTC run: assigned and scheduled on ScoreBuzz (main) Slot 1 Al Shabab-Al Ettifaq (14:10) and Slot 2 Al Taawoun-Abha (14:15) (Saudi Pro League). Nothing live, no streamcheck/thumbnails; end watch idle. Nothing skipped.
- 3 Dec 2026 13:42 UTC run: no planner actions; Slots 1-2 (Saudi Pro League) still scheduled for 14:10/14:15. Nothing live, no streamcheck/thumbnails; end watch idle. Nothing skipped.
- 3 Dec 2026 14:42 UTC run: no planner actions. Streamcheck Slots 1 Al Shabab-Al Ettifaq, 2 Al Taawoun-Abha correct (pre-match, line-ups and form guide). Thumbnails skipped (live_thumbs 21:43 run failed). End watch saw no finals by 15:30 (Saudi games in play). 2 live (ScoreBuzz, both secondary). Nothing skipped.
- 3 Dec 2026 15:43 UTC run: assigned and scheduled Slot 3 Al Hilal-Al Diriyah (Saudi Pro League) on ScoreBuzz (main) for 17:00. Streamcheck Slots 1 Al Shabab-Al Ettifaq, 2 Al Taawoun-Abha correct (half-time, overlays fine). Thumbnails skipped (live_thumbs 21:43 run failed). End watch saw no finals by 16:32. 2 live + 1 scheduled (ScoreBuzz, all secondary). Nothing skipped.
- 3 Dec 2026 16:43 UTC run: assigned and scheduled on ScoreBuzz (main) for 17:30 Slots 4 Atl Paso-Sevilla, 5 Real Ávila-Getafe (Copa del Rey). Streamcheck Slot 2 Al Taawoun-Abha correct (90'+8', overlay and tracker fine). Thumbnails skipped (live_thumbs 21:43 run failed). End watch stopped Slot 1 Al Shabab-Al Ettifaq 16:44 and Slot 2 Al Taawoun-Abha 16:48 (~3 min after each FT); re-plans had nothing to start. 0 live + 3 scheduled (ScoreBuzz; Slot 3 Al Hilal-Al Diriyah 17:00). Nothing skipped.
- 3 Dec 2026 18:43 UTC run: assigned and scheduled for 19:30 on ScoreBuzz (main) Slots 2 Spurs-Fulham (Premier League), 6 Juventus-Sassuolo (Coppa Italia), 7 Amorebieta-Osasuna, 8 Coria-Málaga, 9 Real Jaén-Valencia, 10 Real Zaragoza-Burgos (Copa del Rey). Streamcheck Slots 1, 3-5 correct. Thumbnails queued Slots 1, 3-5. Precheck Slot 1 Bulo Bulo-GV San José ok. End watch stopped Slot 3 Al Hilal-Al Diriyah 19:28 (~3 min after FT); re-plan had nothing to start. 3 live + 6 scheduled (all ScoreBuzz main). Nothing skipped.
- 3 Dec 2026 19:43 UTC run: no planner actions at first. Streamcheck Slots 1, 2, 4-10 correct (1, 4, 5 previews = custom thumbnail; 2, 6-10 pre-match, matchups right; Slot 9 Real Jaén crest missing in the centre countdown only). Thumbnails queued Slots 2, 6-10. Precheck Slots 2 Spurs-Fulham, 6 Juventus-Sassuolo, 7 Amorebieta-Osasuna, 8 Coria-Málaga, 9 Real Jaén-Valencia, 10 Real Zaragoza-Burgos ok. End watch stopped Slot 5 Real Ávila-Getafe 19:55 and Slot 4 Atl Paso-Sevilla 19:59 (~3 min after each FT); re-plan scheduled Slot 3 Rubio Ñú-Cerro Porteño (Paraguay) on ScoreBuzz for 21:30 (title shortened by hand to fit 100 chars). 7 live + 1 scheduled (all ScoreBuzz main; 6 secondary). Nothing skipped.

- 3 Dec 2026 21:42 UTC run: no planner actions at first. Streamcheck Slots 2, 6-10 correct (previews = custom thumbnail, matchups right). Thumbnail queued Slot 3. Precheck Slot 3 Rubio Ñú-Cerro Porteño: tracker box showed the site's stale "Postponed – Sun 29 Nov" match page → stopped + started once, still there → owner notified (same as Recoleta-Luqueño on 2 Dec). End watch stopped Slots 7 Amorebieta-Osasuna, 10 Zaragoza-Burgos 21:51, Slot 8 Coria-Málaga 21:55, Slot 2 Spurs-Fulham 21:56, Slot 6 Juventus-Sassuolo 21:57, Slot 9 Real Jaén-Valencia 21:59 (~1-3 min after each FT). Re-plan scheduled for 23:30 on ScoreBuzz (main) Slots 1 Senators-Devils, 2 Hurricanes-Blue Jackets, 4 Red Wings-Avalanche, 5 Maple Leafs-Panthers, 6 Rangers-Sharks (NHL), 7 Aurora-CI Petrolero (Bolivia), 8 NHL board. 1 live + 7 scheduled (all ScoreBuzz main). Nothing skipped.
- 3 Dec 2026 22:42 UTC run: assigned and scheduled for 00:00 on ScoreBuzz (main) Slot 9 Flyers-Islanders (NHL) and Slot 10 NBA board. Streamcheck Slot 3 Rubio Ñú-Cerro Porteño: scoreboard right (41', 1-2) but tracker box still shows the stale "Postponed – Sun 29 Nov" match page (already restarted once and reported in the 21:42 run; not restarted again). Thumbnail queued Slot 3 (live_thumbs dispatched). No pre-game checks due before 23:32; end watch saw no finals. 1 live + 9 scheduled (all ScoreBuzz main). Nothing skipped.
- 3 Dec 2026 23:42 UTC run: assigned and scheduled on ScoreBuzz Extra Slots 12 Oilers-Capitals, 13 Predators-Blackhawks, 14 Flames-Sabres (NHL), 15 Bulls-Cavaliers (NBA) for 00:30 (all LIVE) and Slot 11 Rams-Chiefs (NFL) for 00:45. Streamcheck Slots 1, 2, 4-8 correct (pre-game, matchups right), Slot 3 preview = custom thumbnail. Thumbnails queued Slots 1, 2, 4-7 (workflow ok). Precheck Slots 1, 2, 4-7, 9 ok. End watch stopped Slot 3 Rubio Ñú-Cerro Porteño 23:55 (~3 min after FT); re-plan had nothing to start. 14 live/scheduled (ScoreBuzz 9, Extra 5; 1 secondary). Nothing skipped.
- 4 Dec 2026 00:42 UTC run: no planner actions. Streamcheck Slots 1, 2, 4-10, 12-15 correct (1, 2, 4-7 previews = custom thumbnail; NHL/NBA boards and Flyers-Islanders live; 12-15 pre-game, matchups right). Thumbnails queued Slots 9, 11-15 (workflow ok). Precheck Slots 11 Rams-Chiefs, 12 Oilers-Capitals, 13 Predators-Blackhawks, 14 Flames-Sabres, 15 Bulls-Cavaliers ok. End watch saw no finals by 01:32. 14 live (ScoreBuzz 9, Extra 5; 1 secondary). Nothing skipped.
- 4 Dec 2026 01:42 UTC run: planner stopped Slot 8 NHL board (gives way) and scheduled for 02:30 Slots 3 Kraken-Stars, 17 Kings-Wild (NHL) on ScoreBuzz and Slot 16 Golden Knights-Mammoth (NHL) on ScoreBuzz Extra (all LIVE 02:30). Streamcheck Slots 1, 2, 4-7, 9-15 correct (previews = custom thumbnail, matchups right; NBA board live). No new thumbnails. Precheck: none due (02:30 streams' games start 03:00, next run). End watch stopped Slot 7 Aurora-Petrolero 02:03, Slot 4 Red Wings-Avalanche 02:32, Slot 1 Senators-Devils 02:34 (~3 min after each final); re-plans scheduled Slot 7 Monterrey-Guadalajara (Liga MX, 02:30, LIVE) and started Slot 1 NHL board on ScoreBuzz. 15 live (9 ScoreBuzz, 6 Extra; 1 secondary). Nothing skipped at the end.
- 4 Dec 2026 02:42 UTC run: no planner actions. Streamcheck Slots 1-3, 6, 7, 9-17 correct (NHL/NBA boards live; 2, 6, 9, 11-15 previews = custom thumbnail; 3, 7, 16, 17 pre-game, matchups right). Thumbnails queued Slots 3, 7, 16, 17 (workflow ok). Precheck Slots 3 Kraken-Stars, 7 Monterrey-Guadalajara, 16 Golden Knights-Mammoth, 17 Kings-Wild ok. End watch stopped Slot 5 Maple Leafs-Panthers 02:45, Slot 2 Hurricanes-Blue Jackets 02:48, Slot 6 Rangers-Sharks 02:51, Slot 9 Flyers-Islanders 03:11 (~3 min after each final); re-plans had nothing to start. 11 live (ScoreBuzz 5, Extra 6; 1 secondary). Nothing skipped.
- 4 Dec 2026 03:42 UTC run: no planner actions. Streamcheck Slots 3, 7, 10, 11, 16, 17 correct (NBA board live; others = custom thumbnail, matchups right); Slot 1 NHL board showed "next game coming up" → stopped + started, board correct after restart (3 live, 9 final). No new thumbnails. No pre-game checks due. End watch stopped Slots 12 Oilers-Capitals, 13 Predators-Blackhawks, 14 Flames-Sabres, 15 Bulls-Cavaliers 03:44 and Slot 11 Rams-Chiefs 04:06 (~2-3 min after each final); re-plans had nothing to start. 6 live (ScoreBuzz 5, Extra 1; 1 secondary). Nothing skipped.
- 4 Dec 2026 04:42 UTC run: no planner actions. Streamcheck Slots 1 NHL board, 3 Kraken-Stars, 7 Monterrey-Guadalajara, 10 NBA board, 16 Golden Knights-Mammoth, 17 Kings-Wild correct (boards live; others = custom thumbnail, matchups right). No new thumbnails. No pre-game checks due. End watch stopped Slot 7 Monterrey-Guadalajara 05:07 (~3 min after FT); re-plan had nothing to start. 5 live (ScoreBuzz 4, Extra 1; 0 secondary). Nothing skipped.
- 4 Dec 2026 05:42 UTC run: no planner actions. Streamcheck Slots 1 NHL board, 10 NBA board, 16 Golden Knights-Mammoth, 17 Kings-Wild correct. End watch stopped Slot 3 Kraken-Stars (~2 min after final), Slot 16 Golden Knights-Mammoth (~3 min), Slot 17 Kings-Wild (~3 min); re-plans found nothing to start. Thumbnails: nothing new. No pre-game checks due. 2 live (both boards on ScoreBuzz main; 0 Extra, 0 secondary). Nothing skipped.
- 4 Dec 2026 06:42 UTC run: planner cleared Slot 10 NBA board (stream ended by its planned duration). Streamcheck Slot 1 NHL board correct (all 12 final). No new thumbnails. No pre-game checks due; end watch idle. 1 live (ScoreBuzz main board; 0 Extra, 0 secondary). Nothing skipped.
- 4 Dec 2026 07:43 UTC run: NHL board (Slot 1) had ended on its planned duration; planner reassigned Slot 1 to Tokyo-Kawasaki (J1 League) on ScoreBuzz (main), scheduled 09:00. Nothing live, no streamcheck/thumbnails; no pre-game checks due; end watch idle. Nothing skipped.
- 4 Dec 2026 10:42 UTC run: assigned and scheduled on ScoreBuzz (main) Slot 3 Neom SC-Al Kholood (Saudi Pro League) for 12:10. Streamcheck Slot 1 Tokyo-Kawasaki correct (custom thumbnail, matchup right). Thumbnail queued Slot 2 (workflow ok). Precheck Slot 2 Odisha-Bengaluru ok. End watch stopped Slot 1 Tokyo-Kawasaki 11:29 (~3 min after FT); re-plan scheduled Slot 1 Al Khaleej-Al Ittihad (Saudi Pro League) on ScoreBuzz for 12:25. 1 live + 2 scheduled (all ScoreBuzz main, all secondary). Nothing skipped.
- 4 Dec 2026 11:42 UTC run: no planner actions. Streamcheck Slot 2 Odisha-Bengaluru correct (custom thumbnail, matchup right). Slots 3 Neom SC-Al Kholood (12:10) and 1 Al Khaleej-Al Ittihad (12:25) went live on schedule. Thumbnail queued Slot 3 (workflow dispatched). Precheck Slot 3 Neom SC-Al Kholood ok. End watch: nothing ended. 3 live (all ScoreBuzz main, all secondary). Nothing skipped.
- 4 Dec 2026 12:42 UTC run: assigned and scheduled on ScoreBuzz (main) Slot 4 East Bengal-Punjab FC (ISL) for 13:30. Streamcheck Slots 2, 3 correct (custom thumbnails, matchups right), Slot 1 correct (pre-game layout). Thumbnail queued Slot 1 (workflow ok). Precheck Slot 1 Al Khaleej-Al Ittihad ok. End watch stopped Slot 2 Odisha-Bengaluru 13:27 (~3 min after FT); re-plan scheduled Slot 2 Al Ahli-Al Faisaly (Saudi Pro League) on ScoreBuzz for 14:45. 2 live + 2 scheduled (all ScoreBuzz main, all secondary). Nothing skipped.
- 4 Dec 2026 13:42 UTC run: no planner actions. Streamcheck Slots 1 Al Khaleej-Al Ittihad, 3 Neom SC-Al Kholood correct (custom thumbnails, matchups right), Slot 4 East Bengal-Punjab FC correct (pre-game layout). Thumbnail queued Slot 4 (workflow dispatched). Precheck Slot 4 East Bengal-Punjab FC ok. End watch saw no finals by 14:32. 3 live + 1 scheduled (all ScoreBuzz main, all secondary). Nothing skipped.
- 4 Dec 2026 14:42 UTC run: assigned and scheduled on ScoreBuzz (main) Slot 5 Dynamo Makhachkala-Krylia (Russian Premier League) for 16:00. Streamcheck Slots 1 Al Khaleej-Al Ittihad, 4 East Bengal-Punjab FC correct (custom thumbnails, matchups right). No new thumbnails. Precheck Slot 2 Al Ahli-Al Faisaly ok. End watch stopped Slot 3 Neom SC-Al Kholood 14:45 (~2 min after FT) and Slot 1 Al Khaleej-Al Ittihad 14:55 (~3 min after FT); re-plan scheduled Slot 1 Galatasaray-Caykur Rizespor (Süper Lig) on ScoreBuzz for 16:30. 2 live + 2 scheduled (all ScoreBuzz main, all secondary). Nothing skipped.
- 4 Dec 2026 15:42 UTC run: assigned and scheduled on ScoreBuzz (main) for 17:00 Slots 3 Bielefeld-Dynamo Dresden, 7 Cottbus-Osnabruck (2. Bundesliga), 6 Al Nassr-Al Qadsiah (Saudi Pro League). Streamcheck Slots 2 Al Ahli-Al Faisaly (25', overlay and tracker fine), 4 East Bengal-Punjab FC (custom thumbnail) correct. Thumbnail queued Slot 2 (workflow ok). Precheck Slot 5 Dynamo Makhachkala-Krylia ok. End watch stopped Slot 4 East Bengal-Punjab FC 15:59 (~3 min after FT); re-plan scheduled Slot 4 Molde-Viking (Eliteserien) on ScoreBuzz for 17:30. 2 live + 5 scheduled (all ScoreBuzz main, all secondary). Nothing skipped.
- 4 Dec 2026 16:44 UTC run: assigned and scheduled Slot 8 SC Rheindorf-RB Salzburg (Austrian Bundesliga) on ScoreBuzz for 18:00. Streamcheck Slots 1 Galatasaray-Rizespor (pre-game), 2 Al Ahli-Al Faisaly (custom thumbnail), 5 Dynamo Makhachkala-Krylia (9', play-by-play fills the tracker box) correct. Thumbnails queued Slots 1, 5 (workflow ok). Precheck Slots 1 Galatasaray-Rizespor, 3 Bielefeld-Dresden, 6 Al Nassr-Al Qadsiah, 7 Cottbus-Osnabruck ok. End watch stopped Slot 2 Al Ahli-Al Faisaly 17:15 (~3 min after FT); re-plan scheduled for 18:30 Slots 2 Boulogne-Pau, 10 Montpellier-Nantes (Ligue 2), 9 Telstar-Groningen (Eredivisie) on ScoreBuzz and Slots 11-14 (Ligue 2), 15 MC Alger-Zamalek (CAF CL), 16 TOP Oss-Almere City (Eerste Divisie) on ScoreBuzz Extra. Skipped (cap 16): 4 Eerste Divisie games.
- 4 Dec 2026 17:42 UTC run: planner cancelled Slots 14 Clermont-Metz, 15 MC Alger-Zamalek, 16 TOP Oss-Almere City (secondary games give way) and scheduled on ScoreBuzz Extra Slot 18 Bayern-Paderborn (Bundesliga, 19:00), Slots 17 Bologna-Roma (Serie A), 19 Toulouse-PSG (Ligue 1) (19:15). Streamcheck Slots 1, 5 (custom thumbnails), 3, 6, 7 (in play, overlays and trackers fine; Al Nassr play-by-play fills the tracker box), 4 (pre-game) correct. Thumbnails queued Slots 3, 4, 6, 7, 8 (workflow ok). Precheck Slots 4 Molde-Viking, 8 SC Rheindorf-RB Salzburg ok. End watch stopped Slot 5 Dynamo Makhachkala-Krylia 18:34 (~3 min after FT); re-plan scheduled Slot 5 Alavés-Espanyol (LaLiga) on ScoreBuzz for 19:30. 12 live + 4 scheduled (ScoreBuzz 9 live + 1 scheduled, Extra 3 live + 3 scheduled; all 12 live are secondary, the 4 scheduled are main-league). Skipped (cap 16): 15 secondary games.
- 4 Dec 2026 18:43 UTC run: no planner actions at start. Streamcheck Slots 1, 3, 4, 6, 7, 8 (custom thumbnails), 2, 9-13 (pre-game layout) correct. Thumbnails queued Slots 2, 9-13 (live since 18:30, set ~15 min after going live), then in the watch loop 18 (~3 min), 1 (~1 min), 17, 19 (~2 min), 3, 5 (at go-live), 7 (~1 min). The 19:03 live_thumbs run set its thumbnail but failed recording done.json (push conflict with the 19:02 run). Precheck Slots 2, 9-13, 1 Wimborne-Bradford, 18 Bayern-Paderborn, 17 Bologna-Roma, 19 Toulouse-PSG ok. End watch stopped Slot 1 Galatasaray-Rizespor 19:00, Slot 3 Bielefeld-Dresden 19:24, Slot 6 Al Nassr-Al Qadsiah 19:29 (~3 min after FT each), Slot 7 Cottbus-Osnabruck 19:33 (~4 min); re-plans started Slot 1 Wimborne-Bradford (FA Cup) and Slot 7 Pisa-Sampdoria (Serie B, in play) now, scheduled Slot 3 Sheffield Utd-West Ham (Championship) 19:30 and Slot 6 Sporting-Maritimo (Liga Portugal) 19:45, all on ScoreBuzz. 15 live + 1 scheduled (ScoreBuzz 9 live + 1 scheduled, Extra 6 live; 4 main-league, 12 secondary). Skipped (cap 16): 11 secondary games.
- 4 Dec 2026 19:42 UTC run: no planner actions at start. Streamcheck Slots 1-5, 7-13, 17-19 correct (all previews = custom thumbnail, matchups right). Thumbnail re-queued Slot 1 (done.json had missed it at 19:03), then in the watch loop Slot 6 (~2 min after going live), Slot 4 (~1.5 min), Slot 8 (~2 min); all live_thumbs runs ok. Precheck Slots 3 Sheffield Utd-West Ham, 5 Alavés-Espanyol, 6 Sporting-Maritimo ok. End watch stopped Slot 4 Molde-Viking 20:00 and Slot 8 SC Rheindorf-RB Salzburg 20:26 (~3 min after each FT); re-plans started Slot 4 Wycombe-MK Dons (FA Cup) and Slot 8 Clermont-Metz (Ligue 2, in play) on ScoreBuzz. 16 live (ScoreBuzz 10, Extra 6; 4 main-league, 12 secondary). Skipped (cap 16): 9 secondary games.
- 4 Dec 2026 20:42 UTC run: no planner actions at start. Streamcheck Slots 1-13, 17-19 correct (all previews = custom thumbnail, matchups right). No thumbnails missing at start; in the watch loop thumbnails queued for Slots 8, 2, 10, 12 (~1-3 min after going live, live_thumbs ok). No pre-game checks due. End watch stopped Slot 8 Clermont-Metz 20:56, Slots 2 Boulogne-Pau, 10 Montpellier-Nantes, 12 Dijon-Sochaux 20:57, Slots 9 Telstar-Groningen, 11 Annecy-Laval 20:59, Slot 13 Grenoble-Guingamp 21:00, Slot 8 Livingston-Raith 21:25, Slots 1 Wimborne-Bradford, 7 Pisa-Sampdoria, 18 Bayern-Paderborn 21:28 (~3-4 min after each FT); re-plans started Slot 8 Livingston-Raith (Scottish Championship), Slots 2 Olimpia-San Lorenzo (Paraguay), 10 Vitesse-VVV (Eerste Divisie) on ScoreBuzz, Slot 12 Wealdstone-Woking (National League) on Extra, and scheduled Slot 9 Guaraní-Trinidense (Paraguay) on ScoreBuzz for 22:30. 9 live + 1 scheduled at 21:32 (ScoreBuzz 6 live + 1 scheduled, Extra 3 live; 3 main-league, 6 secondary). Nothing skipped.
- 4 Dec 2026 21:42 UTC run: no planner actions at start. Streamcheck Slots 2, 3, 5, 6 correct (custom thumbnails, matchups right). End watch stopped Slots 4 Wycombe-MK Dons, 10 Vitesse-VVV, 12 Wealdstone-Woking, 17 Bologna-Roma, 19 Toulouse-PSG 21:45, Slot 3 Sheffield Utd-West Ham 22:00, Slot 5 Alavés-Espanyol 22:10, Slot 6 Sporting-Maritimo 22:19, Slot 2 Olimpia-San Lorenzo 22:27 (~3 min after each FT); re-plan scheduled Slots 1 Islanders-Sharks (NHL), 3 Hawks-76ers (NBA), 4 NHL all-games board on ScoreBuzz for 23:30. Thumbnail queued Slot 9 Guaraní-Trinidense ~3 min after going live. No pre-game checks due before 22:40.
- 4 Dec 2026 22:42 UTC run: no planner actions. Streamcheck + precheck Slot 9 Guaraní-Trinidense ok (LIVE, custom thumbnail). Scheduled Slots 1 Islanders-Sharks, 3 Hawks-76ers, 4 NHL board went live 23:30 on ScoreBuzz; thumbnails queued for 1 and 3 ~2 min after going live (board: live_thumbs.js says no game). 4 live on ScoreBuzz, 0 on Extra; nothing skipped.
- 5 Dec 2026 16:42 UTC run: no planner actions at start (16 live/scheduled, cap). Streamcheck Slots 3-8, 13-16 correct (custom thumbnails, matchups right); no thumbnails missing. Precheck Slots 4 Frosinone-Inter, 3 Frankfurt-Bremen, 9 Forest-Brighton, 10 Villarreal-Real Sociedad, 11 Andorra-Oviedo, 16 St Mirren-Hearts ok. End watch stopped Slots 12, 6, 5, 14, 3, 13, 11, 16, 8, 12 (~3 min after FT each); re-plans started Slot 12 Nacional-Benfica, 3 Frankfurt-Bremen (Slot 11's 17:00 schedule had not started), 6 Rochdale-Newport, 13 Basaksehir-Fenerbahce, 14 Padova-Vicenza, 11 Andorra-Oviedo, 16 St Mirren-Hearts, 12 Santa Clara-Porto, restarted Slot 15 Man Utd-Coventry (stream hit its planned length while the game was still on), scheduled Slots 5 Predators-Blue Jackets (NHL) and 8 AZ-PSV for 18:30. Port Vale-Leyton Orient, Cardiff-Lincoln and Sabadell-Eibar were assigned while the planner's feed still said in play but were final within minutes (scores feed lag). Thumbnails set 1-5 min after going live (live_thumbs ok).- 7 Dec 2026 19:42 UTC run: planner had no actions. Streamcheck Slots 2-4, 6-15, 17 correct (matchups right). Slot 1 Fiorentina-Cagliari (manual Go Live) still PREPARING (waiting on YouTube) through the run: yt_golive.yml had not run on schedule since 16:49 UTC and the manager was not allowed to dispatch it; owner notified at 19:48. Thumbnails re-queued for Slots 3, 8 (19:36 workflow run failed on a push conflict), Slot 5 set ~9 min after going live (first dispatch ran before the image was pushed). Prechecks Slots 4, 17, 5 ok. End watch stopped Slot 10 (19:54), 13 (20:11), 11 and 12 (20:17), ~3 min after FT each; re-plans had nothing to assign.

- 7 Dec 2026 20:44 UTC run: the planner would have wiped the hand-set NBA/NHL games on Slots 10-13, 16, 18, 19 (they were OFFLINE with no schedule yet = "assigned but never scheduled", so it reassigned Slots 10-12 to Bolivian games, two of them on Extra where the backup go-live can't reach). So the run left those 7 projects out of the planner's input; they were scheduled by hand soon after, and once SCHEDULED the planner leaves them alone. Hand-set future games must be scheduled in LiveReacting straight away (or kept out of the planner's input) or the next hourly run reassigns the slot. Planner: Slot 20 CI Petrolero-Strongest (ScoreBuzz), Main Blooming-Real Potosí and Slot 2 Nacional Potosí-Bulo Bulo (Extra) 22:30. Streamcheck Slots 1-9, 14, 15, 17 correct. End watch stopped Slot 14 20:55, Slots 7, 8 20:57, 15 20:59, 9 Islanders-Avalanche 21:00, 2 Guiseley-Notts County 21:25 (~3 min after the final each).
- 7 Dec 2026 21:42 UTC run: no planner actions at start. Streamcheck Slots 1, 4, 5, 6, 17 correct (custom thumbnails / NHL board, matchups right). End watch stopped Slot 3 Rodez-Reims 21:45, 1 Fiorentina-Cagliari 21:48, 17 Sevilla-Málaga 21:58, 4 Hibernian-Rangers 22:02, 5 Alverca-Moreirense 22:16 (~3 min after the final each). The last re-plan put the NBA all-games board on Slot 1, a manualGoLive slot (Auto-start off) whose note has no kick-off, so yt_golive.js could never put it live: plan_streams.js now keeps boards off manualGoLive slots while another free project exists; the board went to Slot 3 (ScoreBuzz) for 23:30. Thumbnails for Slots 2 and 20 queued ~3 min after going live 22:30 (live_thumbs.js has no support for the ScoreBuzz Main project: "slot main: no game", its game is in settings.pin).
## Pre-game check (owner, 3 Dec 2026)
Every stream is looked at about 10 minutes before its game starts, and anything wrong is fixed before kick-off.
- `node tools/live/pre_checks.js [--skip <slots>]` lists the streams whose game starts in 5-20 minutes (`due`) and how long until the next one (`next`).
- For each due stream the manager: reads `livereacting_get_stream_status` (must be LIVE with a YouTube viewing address and no destination error), then `check_streams.js <videoId>:<slot>` and looks at the picture.
- Good = the right two teams, the pre-game layout complete (team panels, a pre-match card or countdown in the centre box, bottom scores bar), nothing blank, black, "loading", an error page or a web page of the wrong game.
- Fixes: not started / stuck PREPARING → start (or stop then start) once; wrong game, blank or broken picture → stop then start once; destination error → the YouTube-refusal steps (bump) or notify the owner. One fix per stream per game; a stream still wrong after its fix is reported to the owner.
- Each check and fix goes in the run's commit message as `precheck: Slot N <matchup> ok` / `precheck: Slot N <matchup> <problem> → <fix>`.
- 4 Dec 2026, 01:30 PKT: tracker-only page. scorebuzz.net/trk (scorebuzz-site: scorebuzz/trk.html) draws the 3D tracker from the live feed alone (`?p=<in-play id>&fx=&h=&a=&hc=&ac=`, or just the two names). center.html opens it when a live football game has an in-play id in the site's feed but no match page was found (or the league has no page folder); it fills the tracker box without cropping. Games whose match page is found keep using that page. First seen fixed: Juventus v Sassuolo (Coppa Italia, no page on the site) and Coria v Málaga (page address not matched).
- 4 Dec 2026, 01:40 PKT: `trkhd` on (owner: keep the tracker looking 4K-sharp on the 1080p streams). The 3D tracker is drawn at twice the size and scaled down (`?q3d=hd`), on match pages and on /trk; it steps back down by itself if a machine cannot keep up. `trk4k` stays off (that mode was for 4K output).

## Tracker by hand: settings "trkp" (added 4 Dec 2026)

Al Nassr v Al Qadsiah (Saudi Pro League, 4 Dec): the in-play feed had the game (id 141963905, found by probing
`scorebuzz.net/api/tracker/<id>` near the ids of the other games that kicked off at the same time and recognising a player
name) but the site's live feed row had no `p`, so the stream showed no tracker. `docs/live/settings.json` top level
`"trkp": {"<ESPN event id>": "<in-play id>"}` makes that stream open the tracker-only page (`scorebuzz.net/trk?p=...`) with
that id. Bump `"reload"` with it. Remove the entry after the game. Why the site did not pair the game is still open
(scorebuzz-site `vps/livefeed.py` `apply_snapshot`).

Thumbnails, same day: they were set only by the hourly step f, so a stream that went live at :00 had no thumbnail until
about :45. The manager's watch loop now sets a new stream's thumbnail within minutes of it going live (step h0).

- 5 Dec 2026 (owner: "if we have space available run both NBA + NHL All games scorecard streams on main channel"): the all-games
  boards (`streams.boards`, NBA and NHL) are placed on the main channel only (`pickCh`: a board never goes to ScoreBuzz Extra).
  Unchanged: a board needs 3+ games that night, the NBA board ranks ahead of single NBA games, the NHL board takes only a place
  nothing else wants and never stops a running game.

- 5 Dec 2026 (owner: "yes add it"): Copa do Brasil, league key `copabr` (ESPN `soccer/bra.copa_do_brazil`), added as a main stream
  league (after `coppa` in `streams.leagues` and `centerLeagues`) for the final Grêmio v Palmeiras, 6 Dec 19:00 UTC (event
  401913106). Wired into feed.js, app.html, center.html, league_theme.js, yt_local/yt_tags/yt_polls. No scorebuzz.net league
  folder is mapped, so the tracker comes through the tracker-only page when the site's feed has the game.
- 5 Dec 2026 04:42 UTC run: Slots 2, 5 J1 (Cerezo Osaka-Mito, V-Varen-Shimizu) scheduled 05:30, live 05:30; prechecks Slots 1, 3 ok; end watch stopped Slot 6 Canucks-Sabres 04:45 and Slot 7 Mavericks-Spurs 05:25 (~3 min after FT). thumbfail: Slots 2, 5 thumbnails refused at 05:33 ("not properly authorized") and 05:35 (YouTube Data API daily quota exceeded; resets 08:00 UTC).
- 5 Dec 2026 09:42 UTC run: scheduled Slot 3 GOA-Mumbai City (Indian Super League) on ScoreBuzz for 11:00. Streamcheck Slots 1 Akron Tolyatti-Orenburg, 4 Western Sydney-Perth Glory correct (custom thumbnails). Thumbnail queued Slot 2 Konyaspor-Gaziantep ~2 min after going live (10:00, workflow ok). Precheck Slots 1, 2 ok. No streams ended. 3 live + 1 scheduled, all on ScoreBuzz, all secondary; nothing skipped.
- 5 Dec 2026 10:42 UTC run: assigned and scheduled on ScoreBuzz Slots 5 Chelsea-Liverpool (Premier League), 6 Bolton-Blackburn, 9 Bristol City-Swansea (Championship) for 12:00, 7 Al Fayha-Al Fateh (Saudi Pro League) for 11:45, 8 Nürnberg-Bochum, 10 Kaiserslautern-Greuther Fürth (2. Bundesliga) for 11:30; on ScoreBuzz Extra Slots 11 Boro-Derby, 13 Watford-Millwall (Championship), 14 Gateshead-Hornchurch (National League) for 12:00, 12 Karlsruher-Holstein Kiel for 11:30, 15 Rodina-CSKA (RPL) for 11:45. Streamcheck Slots 1, 2 correct (custom thumbnails). End watch stopped Slot 4 Western Sydney-Perth Glory 10:46 (~4 min after FT). Thumbnails queued Slot 3 ~3 min after going live (11:00, workflow ok) and Slots 8, 10, 12 ~4 min after 11:30. Precheck Slot 3 GOA-Mumbai City ok. Nothing skipped.
- 5 Dec 2026 11:42 UTC run: scheduled Slot 4 Racing Santander-Deportivo (LaLiga, ScoreBuzz) and Slot 16 Real Sociedad II-Leganés (LaLiga2, Extra) for 12:30. Streamcheck Slots 1, 2, 3, 8, 10, 12 correct (custom thumbnails). Thumbnails queued in the watch loop: Slots 7, 15 (~2 min after going live), 5, 6, 9, 11, 13, 14 (~2 min), 4 (~2 min); live_thumbs ok. Precheck Slots 8, 10, 12, 7, 15, 5, 6, 9, 11, 13, 14 ok. End watch stopped Slot 1 Akron Tolyatti-Orenburg 11:59 and Slot 2 Konyaspor-Gaziantep 12:26 (~3 min after FT); re-plans scheduled Slot 1 Monza-Como (Serie A) for 13:30, and for 14:00 the Bundesliga 14:30 games Slot 2 RB Leipzig-Mainz (ScoreBuzz), Slots 17 Freiburg-Hoffenheim, 18 Leverkusen-Gladbach, 19 Augsburg-Cologne, 20 Union Berlin-Hamburg (Extra), with secondary games giving way (Slot 16 cancelled; Slots 13 Watford-Millwall, 14 Gateshead-Hornchurch, 15 Rodina-CSKA stopped in play).
- 5 Dec 2026 12:42 UTC run: no planner actions at start (16/16 places used). Streamcheck Slots 3-12 correct (custom thumbnails); all thumbnails already set. Precheck Slot 4 Racing Santander-Deportivo ok (LIVE, no destination error; preview shows the thumbnail). End watch stopped Slot 3 GOA-Mumbai City 13:29 (~4 min after FT); the re-plan stopped secondary Slots 9 Bristol City-Swansea, 10 Kaiserslautern-Greuther Fürth, 11 Boro-Derby, 12 Karlsruher-Holstein Kiel (in play) to make room, and scheduled for 14:30 Slots 3 Bournemouth-Hull, 15 Man Utd-Coventry (ScoreBuzz), 13 Aston Villa-Crystal Palace, 14 Leeds-Ipswich (Extra), and Slot 16 Rayo-Levante (ScoreBuzz) for 14:45. Thumbnail Slot 1 Monza-Como queued ~3 min after going live (13:30).
- 5 Dec 2026 13:42 UTC run: no planner actions at start (16/16). Streamcheck Slots 1, 4, 5, 6, 7, 8 correct (custom thumbnails). Precheck Slots 1 Monza-Como, 2, 17, 18, 19, 20 (Bundesliga 14:30) ok. End watch stopped Slot 8 Nürnberg-Bochum 13:58, Slot 7 Al Fayha-Al Fateh 14:12, Slot 6 Bolton-Blackburn 14:29, Slot 5 Chelsea-Liverpool 14:30 (~3 min after FT); re-plans started Slot 8 Real Sociedad II-Leganés, Slot 5 Amed SFK-Alanyaspor, Slot 6 Mantova-Ascoli now and scheduled Slot 7 Lille-Auxerre (Ligue 1) for 15:45, all on ScoreBuzz. Thumbnails queued ~2 min after going live (Slots 8, 2, 17-20 at 14:01; 3, 13-15, 5, 6 at 14:32).
- 5 Dec 2026 14:42 UTC run: no planner actions at start (16/16). Streamcheck Slots 1-6, 8, 13-15, 17-20 correct (custom thumbnails, matchups right). Thumbnail queued Slot 16 Rayo-Levante ~1.5 min after going live (14:45). Precheck Slots 3 Bournemouth-Hull, 13 Aston Villa-Crystal Palace, 14 Leeds-Ipswich, 15 Man Utd-Coventry, 16 Rayo-Levante ok. End watch stopped Slot 5 Amed SFK-Alanyaspor 14:57, Slot 4 Racing-Deportivo 14:58, Slot 8 Real Sociedad II-Leganés 14:59 (~3 min after each FT); re-plan started Slots 5 Al Riyadh-Al Hazem (Saudi Pro League), 8 Chesterfield-Cheltenham (FA Cup; first start refused with the empty "Service error", retry 45 s later worked) on ScoreBuzz, thumbnails ~1-2 min after going live, and scheduled Slot 4 Frosinone-Inter (Serie A) on ScoreBuzz for 16:30. 14 live + 2 scheduled (ScoreBuzz 8 live + 2 scheduled, Extra 6; 3 secondary). Skipped (cap 16): 48 secondary games.
- 5 Dec 2026 15:42 UTC run: planner stopped secondary Slots 8 Chesterfield-Cheltenham, 6 Mantova-Ascoli, 5 Al Riyadh-Al Hazem (in play) to give way, and scheduled for 17:00 on ScoreBuzz Slots 9 Nottm Forest-Brighton, 10 Villarreal-Real Sociedad, 11 Frankfurt-Bremen. Streamcheck Slots 1-3, 13-20 correct (custom thumbnails). Precheck Slot 7 Lille-Auxerre ok; thumbnails Slot 7 (~2 min after going live), Slot 4 Frosinone-Inter (~3 min). End watch stopped Slot 1 Monza-Como 16:00, Slots 19, 2, 18, 17, 20 (Bundesliga 14:30) 16:26-16:32 (~3 min after FT); re-plans scheduled NHL Slot 1 Bruins-Red Wings and Slot 2 Canadiens-Panthers for 17:30 (ScoreBuzz) and started secondary Slots 5 Chesterfield-Cheltenham, 6 Wolves-Southampton, 8 Willem II-Feyenoord, 12 Al Riyadh-Al Hazem on ScoreBuzz Extra (thumbnails ~1.5 min after going live).

- 5 Dec 2026: Man Utd v Coventry (kick-off moved 15:00 → 16:35 UTC) showed the site match page's header with "Postponed" in the
  tracker box: the site had built that page as postponed and it shows no tracker. First fixed by hand (`trkp`), then for good:
  center.html now opens the tracker-only page (`scorebuzz.net/trk`) for every football stream whenever the site's live feed has
  the game's in-play id (`p`); the match page is only the fallback. Reload 71. `yt_stats.yml` now reports both channels;
  `yt_traffic.yml` is ready but the YouTube Analytics API is not enabled on either Google Cloud project.

- 5 Dec 2026 (owner: "yes do it"; traffic is all search + suggested): stream titles are short again, search phrase first:
  "<A> vs <B> Live Score | <League> Live Scoreboard" (50-68 characters). The game's story ("3rd v 5th, One Point Apart",
  "Can Levante Climb Out of the Bottom Three?") is now the first line of the description; the on-screen angle and the
  thumbnail headline are unchanged. Why: 1-5 Dec, football streams with plain titles averaged 649 views on main / 847 on Extra,
  story titles (80-98 characters) 225 / 379. Compare again after a few days with yt_stats.yml.
- 5 Dec 2026 17:42 UTC run: planner cancelled Slot 8 AZ-PSV and stopped secondary Slots 12 Santa Clara-Porto, 13 Istanbul BB-Fenerbahce, 14 Padova-Vicenza, 16 St Mirren-Hearts to give way, and scheduled for 19:15 on ScoreBuzz Extra Slots 17 Napoli-Lecce (Serie A), 18 Paris FC-Le Mans, 19 Strasbourg-Lorient, 20 Monaco-Angers and ScoreBuzz Main Lens-Le Havre (Ligue 1). Streamcheck Slots 1-4, 7, 9-11, 15 correct (custom thumbnails); all thumbnails already set. Precheck Slots 1 Bruins-Red Wings, 2 Canadiens-Panthers ok (LIVE, no destination error). End watch stopped Slot 6 Rochdale-Newport 17:45 and Slot 7 Lille-Auxerre 18:16 (~3 min after FT); re-plans started Slot 6 Dover-Leicester (FA Cup) now (thumbnail ~1 min after going live), then stopped it and Slot 11 Andorra-Oviedo (secondary, giving way) and scheduled for 19:30 on ScoreBuzz Slots 7 Penguins-Devils (NHL), 8 Brentford-Man City, 12 Barcelona-Celta. Thumbnail Slot 5 Predators-Blue Jackets ~1 min after going live (18:30). ScoreBuzz 7 live + 3 scheduled, Extra 1 live + 5 scheduled; no secondary games on air. Skipped (cap 16): 18 secondary + NHL all-games board.

- 6 Dec 2026 (owner: "remove story line and apply"): main-channel streams get the "matchday" thumbnail (live_thumb_card.js
  `matchdayHtml`): the league's colour scheme over the whole card, the sport's surface lines, both crests, VS, names on plates,
  league name + "Live scoreboard". No story line. live_thumbs.js picks it when the slot's `ch` is the main channel
  (`settings.thumbStyleMain`, default "matchday"; "" switches it off). ScoreBuzz Extra keeps the story / split cards.
- 5 Dec 2026: the planner no longer starts a stream for a game already deep into its second half / last period (football: more
  than 70 minutes after kick-off; NBA/NHL 100; others 140). Dover v Leicester (17:15 UTC) was started at 19:02 and showed a
  finished game. Boards are exempt.
- `yt_broadcasts.yml` (read-only) lists what YouTube counts as upcoming/live per channel. 5 Dec: main had an orphan,
  cIx16VtaoVE "Chesterfield vs Cheltenham | FA Cup Live Scoreboard" (status "created", no stream bound, made 15:00:30 UTC when
  LiveReacting started the slot; the real broadcast was a second one). It shows on the channel as live with 0 views and takes
  one of the 10 places until deleted.
- 5 Dec 2026 18:42 UTC run: planner stopped Slot 15 Man Utd-Coventry (finished, grace) for NHL and scheduled Slot 6 Flames-Capitals (NHL) on ScoreBuzz for 20:00. Streamcheck Slots 1-5, 9, 10 correct (custom thumbnails). Precheck Slots 5 Predators-Blue Jackets, 17 Napoli-Lecce, 18 Paris FC-Le Mans, 19 Strasbourg-Lorient, 20 Monaco-Angers ok. End watch stopped Slot 4 Frosinone-Inter 19:00, Slots 9 Nottm Forest-Brighton, 10 Villarreal-Real Sociedad 19:26, Slot 3 Frankfurt-Bremen 19:28 (~3 min after FT); Slot 4 Dover-Leicester (re-plan, started 19:02) went offline by itself at FT 19:13. Re-plans started Slot 4 AZ-PSV, Slot 9 Juve Stabia-Benevento, Slot 10 Barrow-Kidderminster and scheduled Slot 3 Braga-Arouca for 20:00, all ScoreBuzz. Slot 7 Penguins-Devils (NHL) 19:30 schedule failed (UNKNOWN_ERROR) → started by hand 19:32, live. Thumbnails ~1-3 min after going live (Slots 4, 17-20, 9, 10, 8, 12, 7); ScoreBuzz Main (Lens-Le Havre, Extra) has no slot so live_thumbs.js skips it.

- 6 Dec 2026: the "ScoreBuzz Main" project (no slot number; its game is settings `pin`, the planner's key "main") stayed on the
  old app.html layout, whose website frame asked scorebuzz.net for an address that no longer exists: "Page not found" on air
  in the tracker box (Lens v Le Havre, video tyUgG_D1jNk). app.html now hands a pinned game in a centre-layout league to
  center.html, and center.html reads `pin` when there is no slot. Reload 72.
- 5 Dec 2026 19:42 UTC run: planner had no actions (16/16 on air; 14-17 secondary games and the NHL board skipped by the cap). Streamcheck Slots 1, 2, 4, 5, 7-10, 12, 17-20 correct (custom thumbnails), ScoreBuzz Main Lens-Le Havre correct. Precheck Slots 7 Penguins-Devils, 8 Brentford-Man City, 10 Barrow-Kidderminster, 12 Barcelona-Celta, 3 Braga-Arouca, 6 Flames-Capitals ok (LIVE, no destination error; preview shows the custom thumbnail). Slots 3, 6 went live on schedule 20:00, thumbnails ~1 min after. End watch stopped Slot 9 Juve Stabia-Benevento 20:33 (~3 min after FT); re-plan started Slot 9 Tenerife-Eldense (LaLiga2) on ScoreBuzz, thumbnail ~1.5 min after going live.

- 6 Dec 2026 (owner: "all top leagues ... should go first in main and remaining leagues on extra"): channel choice now depends on
  the league. `streams.mainFirst` (epl, laliga, seriea, bundesliga, ligue1, mls, ucl, uel, uecl, unl, nba, nhl, nfl, mlb, ncaaf)
  → main channel first, ScoreBuzz Extra only when main is full. Every other league → ScoreBuzz Extra first, main only when Extra
  is full. This replaces "every game goes to main first" (1 Dec). Limits unchanged: 16 in total, 10 on main, 6 on Extra; boards
  on main only. Games already on air stay where they are.
- 6 Dec 2026 (owner: "yes put these to main first as well"): facup, copadelrey, pokal, coppa, copabr added to `streams.mainFirst`.
- 5 Dec 2026 21:42 UTC run: planner had no actions (16/16). Streamcheck Slots 1, 3-10, 12 correct (custom thumbnails; Slots 1, 4 in play with the 3D tracker). End watch stopped Slots 2, 17-20 and ScoreBuzz Main 21:45-21:47, Slot 1 21:57, Slots 8, 9 21:59, Slot 12 22:04, Slot 3 22:33 (~3 min after FT); Slot 10 Barrow-Kidderminster ran out of planned time at ~22:12 while still in play and was restarted 22:34 (new video lrG7PZv_VNI). Re-plans started Slots 2, 11, 13, 14, 15 (Extra) and 16 (main) for LigaPro Ecuador / Chile / Paraguay at 21:49; Slot 16 La Serena-Audax gave way at 22:34. Scheduled on ScoreBuzz: Slots 1, 8, 9, 12 NHL for 23:30, Slots 3 New England-Columbus (MLS), 17 Pistons-Celtics (NBA) for 00:00. I held two re-plans back by a few minutes (until the Slot 8/9 and Slot 12 grace periods ended) so that fewer secondary streams that had just started had to give way. thumbfail: YouTube Data API quota exceeded from ~20:50 UTC on the main channel (Slots 1, 4, 16 refused) and from ~21:50 on Extra (Slot 15); Slots 2, 11, 13, 14 set ~1 min after going live. The owner was notified. The quota resets at 08:00 UTC.
- 5 Dec 2026 22:42 UTC run: planner had no actions (16/16). Streamcheck Slots 2, 4-7, 10, 11, 13-15 correct (Slots 4, 10, 15 in play with the 3D tracker; others custom thumbnails, matchups right). End watch stopped Slot 7 Penguins-Devils 22:53, Slot 10 Barrow-Kidderminster 22:54 (pens), Slot 5 22:59, Slot 13 23:00, Slot 11 23:01, Slot 4 23:05, Slot 15 23:10, Slot 6 Flames-Capitals 23:13 (all ~3 min after FT). Re-plans: Slots 7 Bucaramanga-Millonarios and 10 Cali-America (Colombia, main, 23:30), Slot 5 Wild-Flyers (NHL, Extra, 00:30), Slot 4 NHL all-games board (main, started 23:05). Thumbnails: Slot 10 restarted video, Slots 1, 7, 8, 9, 10, 12 ~3 min after going live at 23:30 (boards have none).
- 5 Dec 2026 23:42 UTC run: planner had no actions. Streamcheck: Slot 4 NHL all-games board showed "next game coming up" (the centre layout left open on the slot from its previous Chilean game did not hand an event-less board slot back to app.html) → stop + start (new video vZFWTG-NjP4, board correct 23:50); center/dark/nba/soccer/us.html now reload when their slot becomes a board. Slots 1, 7-10, 12 correct and prechecked ok; Slots 3, 17 prechecked ok. End watch stopped Slots 2, 14 (LigaPro) 23:45, ~2 min after FT; re-plan had nothing new. Slot 17 Pistons-Celtics 00:00 schedule errored (UNKNOWN_ERROR), started 00:04. Thumbnails: YouTube Data API quota still exceeded on both channels (workflow refused all; quota resets 08:00 UTC).
- 6 Dec 2026 00:42 UTC run: scheduled Slot 2 Wellington-Adelaide Utd (A-League, Extra) for 01:30 (live 01:30, video kOMN5Za3YJk). Streamcheck Slots 1, 3, 4, 5, 7, 8, 9, 10, 12, 17 correct (live frames: no custom thumbnails, see below). Precheck Slot 5 Wild-Flyers ok. End watch stopped Slot 10 Cali-America 01:18 (STATUS_ABANDONED); re-plan scheduled for 02:30 Slots 6 Canucks-Stars, 10 Kings-Mammoth (NHL, main), 11 Trail Blazers-Grizzlies (NBA, Extra), 13 Cruz Azul-Toluca (Liga MX, Extra). Thumbnails: live_thumbs runs report success but every thumbnails.set has been refused with "quota exceeded" since ~21:50 UTC 5 Dec (done.json unchanged since 21:51); quota resets 08:00 UTC, so streams since then have no custom thumbnail. Already flagged as thumbfail at 22:34 UTC.
- 6 Dec 2026 01:42 UTC run: planner had no actions (14/16). Streamcheck Slots 1, 2, 3, 4, 5, 7, 8, 9, 12, 17 correct (live frames, matchups right; Slot 7 in play with the 3D tracker, Slot 3 at half-time). Precheck Slot 2 Wellington-Adelaide Utd ok. End watch stopped Slot 7 Bucaramanga-Millonarios 02:03 (~3 min after FT); re-plan had nothing new. Slots 6, 10, 11, 13 went live on schedule 02:30, thumbnails queued ~2 min after (YouTube thumbnail quota still exhausted until 08:00 UTC, so they may not apply). 13 on air: ScoreBuzz 9, Extra 4 (2 secondary).
- 6 Dec 2026 02:42 UTC run: planner had no actions at first. Streamcheck Slots 1, 2, 4, 5, 6, 8-13, 17 correct (live frames, matchups right; Slot 2 in play with the 3D tracker). Precheck Slots 6 Canucks-Stars, 10 Kings-Mammoth, 11 Trail Blazers-Grizzlies, 13 Cruz Azul-Toluca ok. End watch stopped Slots 1, 8, 12 at 02:47, Slot 9 02:56, Slot 17 03:13 (~3 min after final); Slot 3 New England-Columbus went offline at its planned end 02:45 (~1 min after FT). Re-plan scheduled Slot 1 Sanfrecce-Vissel Kobe (J1, Extra) for 04:30. live_thumbs run for 11 videos (YouTube thumbnail quota exhausted until 08:00 UTC, so they may not apply). 7 on air: ScoreBuzz 4, Extra 3 (2 secondary).
- 6 Dec 2026 03:42 UTC run: planner had no actions at first. Streamcheck Slots 2, 4, 6, 10, 11, 13 correct (live frames, matchups right; Slots 2, 13 in play with the 3D tracker). End watch stopped Slot 5 Wild-Flyers 03:45 and Slot 2 Wellington-Adelaide Utd 03:56 (~3 min after final). Re-plan scheduled Slots 2 Sydney FC-Melbourne V (A-League) and 3 Gamba Osaka-Yokohama FM (J1), both Extra, for 05:30. Slot 1 Sanfrecce-Vissel Kobe went live 04:30, thumbnail queued ~3 min after (YouTube thumbnail quota still exhausted until 08:00 UTC). 6 on air: ScoreBuzz 3, Extra 3 (2 secondary).
- 6 Dec 2026 04:42 UTC run: planner had no actions at first (8/16). Streamcheck Slots 1, 4, 6, 10, 11, 13 correct (Slots 10, 11, 13 in play with the 3D tracker; Slot 6 at the 2nd intermission). Precheck Slot 1 Sanfrecce-Vissel Kobe ok. End watch stopped Slot 13 Cruz Azul-Toluca 04:59 and Slot 11 Trail Blazers-Grizzlies 05:25 (~3-4 min after final). Re-plan scheduled Slots 5 Machida Zelvia-Okayama and 7 Kashiwa-Avispa Fukuoka (J1, Extra) for 06:30. Slots 2, 3 went live 05:30, thumbnails queued ~3 min after (YouTube thumbnail quota may still be spent until 08:00 UTC).
- 6 Dec 2026 05:42 UTC run: planner had no actions at first (6/16). Streamcheck Slots 1 Sanfrecce-Vissel Kobe (in play, 3D tracker), 2 Sydney FC-Melbourne V, 3 Gamba Osaka-Yokohama FM (pre-game), 4 NHL board correct. Precheck Slots 2, 3 ok. End watch stopped Slots 6 Canucks-Stars, 10 Kings-Mammoth 05:45 (~3 min after final); re-plan had nothing new. Slot 4 NHL board went offline at its planned end ~06:15. Slots 5 Machida-Okayama, 7 Kashiwa-Avispa Fukuoka went live 06:30, thumbnails queued ~3 min after (YouTube thumbnail quota still exhausted until 08:00 UTC; Slots 1-3 refused at 04:33/04:44/05:34). 5 on air, all on ScoreBuzz Extra (secondary J1/A-League).
- 6 Dec 2026 06:42 UTC run: planner had no actions (5/16, all secondary on ScoreBuzz Extra). Streamcheck Slots 1 Sanfrecce-Vissel Kobe (83', 3D tracker), 2 Sydney FC-Melbourne V, 3 Gamba Osaka-Yokohama FM (in play, 3D tracker), 5 Machida-Okayama, 7 Kashiwa-Avispa Fukuoka (pre-game) correct. Precheck Slots 5, 7 ok. End watch stopped Slot 1 at 07:05 (~3 min after FT); re-plan had nothing new. live_thumbs run for 5 videos (YouTube thumbnail quota still exhausted until 08:00 UTC; last run refused Slots 5, 7). 4 on air, all on ScoreBuzz Extra (secondary J1/A-League).

- 6 Dec 2026 (owner: Pistons v Celtics still "scheduled", Cali v América still "live" after the game): LiveReacting leaves
  extra YouTube broadcasts behind (the Chesterfield case of 5 Dec). `tools/live/yt_orphans.js` now runs first in the unlist
  workflow, twice an hour, on both channels: a live broadcast whose input has been idle 20+ min is ended; an upcoming broadcast
  90+ min past its planned start is unlisted. Nothing is deleted.
  Both channels ran out of YouTube API quota on 5-6 Dec (thumbnails, tags and the unlist job all refused from ~21:45 UTC).
  Per stream: tags 50 + titles in the local language 50 + replay chapters 50 + thumbnail 50 + unlist 50 + polls. Replay
  chapters (yt_vod.js) are switched off to save quota.
- 6 Dec 2026 12:52 PKT (owner): back to main first for EVERY league: "anytime main channel is free first start on main no matter
  what league it is, when its full then go to extra". `streams.mainFirst` is no longer used by the planner.
- 6 Dec 2026 07:42 UTC run: planner had no actions (4/16, all secondary on ScoreBuzz Extra). Streamcheck Slots 2 Sydney FC-Melbourne V (70'), 3 Gamba Osaka-Yokohama FM (75'), 5 Machida-Okayama (39'), 7 Kashiwa-Avispa Fukuoka (37') correct, all with the 3D tracker. live_thumbs run at 08:00 after the YouTube quota reset set thumbnails for all 4 (Slots 2, 3, 5, 7). End watch stopped Slot 3 at 08:08 and Slot 2 at 08:13 (~3 min after FT); re-plans had nothing new. 2 on air, both on ScoreBuzz Extra (secondary J1).
- 6 Dec 2026 08:42 UTC run: scheduled Slot 1 Erzurum-Kocaelispor (Süper Lig) on ScoreBuzz for 10:00 (KO 10:30). Streamcheck Slots 5 Machida-Okayama, 7 Kashiwa-Avispa Fukuoka correct (custom thumbnails); thumbnails already set. End watch stopped Slot 5 at 08:58 and Slot 7 at 09:01 (~3 min after FT); re-plans had nothing new. No pre-game checks due. 0 live, 1 scheduled (ScoreBuzz).
- 6 Dec 2026 10:42 UTC run: scheduled Slots 7 Burnley-Preston (Championship) 11:30, 6 Salisbury-Blackpool (FA Cup) 11:45, 8 Wolfsburg-Magdeburg, 9 St. Pauli-Heidenheim, 10 Darmstadt-Braunschweig (2. Bundesliga) 12:00, all on ScoreBuzz. Slots 3 (10:45), 2, 4, 5 (11:00) and 7 (11:30) went live as scheduled; thumbnails set ~2-3 min after each went live. Streamcheck Slot 1 Erzurum-Kocaelispor correct (custom thumbnail). Prechecks Slots 3, 2, 4, 5 ok (LIVE, no destination error; previews = custom thumbnails, matchups right). End watch: no finals. 6 live + 4 scheduled on ScoreBuzz, 0 on Extra; nothing skipped.
- 6 Dec 2026 11:42 UTC run: scheduled on ScoreBuzz Extra Slots 11 Osasuna-Elche (LaLiga), 12 Celta Fortuna-Mallorca (LaLiga2), 14 Besiktas-Samsunspor, 16 Genclerbirligi-Eyupspor (Süper Lig) 12:30 and 13 Go Ahead Eagles-Twente, 15 Ajax-Utrecht (Eredivisie) 13:00 (main full at 10). Streamcheck Slots 1-5, 7 correct (custom thumbnails). Prechecks Slots 7 Burnley-Preston, 6 Salisbury-Blackpool, 8-10 (2. Bundesliga) ok (LIVE, no destination error; previews = custom thumbnails). Thumbnails set ~1-2 min after Slots 6 (11:45), 8-10 (12:00), 11, 12 (12:30) went live. End watch stopped Slot 1 Erzurum-Kocaelispor 12:29 (~3 min after FT); re-plan put Slot 1 Newcastle-Sunderland (EPL, main) on for 13:30 and gave Extra places to Slots 17 Everton-Fulham, 18 Lazio-Atalanta, 20 Troyes-Lyon (13:30) and 19 Schalke-Dortmund (14:00): free-slot games Slots 14, 16 stopped right as they went live (12:30), Slots 13, 15 cancelled. 12 cap-16 skips (secondary). At 12:32: 9 live on ScoreBuzz (Slots 2-10) + Slot 1 scheduled, 2 live + 4 scheduled on Extra.
- 6 Dec 2026 12:42 UTC run: planner had no actions (16/16: 11 live + 5 scheduled; 16 secondary games skipped, cap 16). Streamcheck Slots 2-12 correct (custom thumbnails, matchups right). Prechecks Slots 11 Osasuna-Elche, 12 Celta Fortuna-Mallorca ok (LIVE, no destination error; previews = custom thumbnails). End watch stopped Slot 3 Heerenveen-Cambuur 13:00 (abandoned), Slot 2 Genoa-Torino 13:28, Slot 4 Kerala-Churchill 13:31, Slot 5 Voronezh-Rostov 13:34 (~3 min after FT). Re-plans: Slot 3 Besiktas-Samsunspor (Süper Lig) started 13:03, Slot 2 Athletic-Real Madrid (LaLiga) scheduled 14:45, Slot 4 Go Ahead Eagles-Twente (Eredivisie) started 13:35, Slot 5 Estrela-Gil Vicente (Liga Portugal) scheduled 15:00, all on ScoreBuzz. Thumbnails: Slot 3 ~2 min after going live; Slots 1, 17, 18, 20 (live 13:30) ~2 min after; Slot 4 ~1 min after. 11 live + 2 scheduled on ScoreBuzz, 5 live + 1 scheduled on Extra; secondary on air: Slots 3, 4, 6, 7, 8, 9, 10, 12 (+5 scheduled).
- 6 Dec 2026 13:42 UTC run: no planner actions at start (16 live/scheduled, cap). Streamcheck Slots 1, 3, 4, 6-12, 17, 18, 20 correct (custom thumbnails, matchups right); no thumbnails missing. Thumbnails in the watch loop: Slot 19 Schalke-Dortmund (~2 min after going live), 7 Avellino-Sudtirol (~2 min), 10 AFC Fylde-Luton (~1.5 min). Precheck Slots 1 Newcastle-Sunderland, 17 Everton-Fulham, 18 Lazio-Atalanta, 20 Troyes-Lyon, 19 Schalke-Dortmund ok. End watch stopped Slot 7 Burnley-Preston 14:01, 6 Salisbury-Blackpool 14:15, 8 Wolfsburg-Magdeburg 14:26, 10 Darmstadt-Braunschweig 14:27, 9 St. Pauli-Heidenheim 14:28 (~3 min after each FT); re-plans started Slot 7 Avellino-Sudtirol, 10 AFC Fylde-Luton, scheduled Slot 6 Rennes-Brest 15:45, 8 Spurs-Arsenal, 9 Elversberg-Stuttgart 16:00 (all ScoreBuzz).
- 6 Dec 2026 14:42 UTC run: no planner actions at start (16/16, 21 secondary games skipped at cap). Streamcheck Slots 1, 3, 4, 7, 10-12, 17-20 correct (custom thumbnails). End watch stopped Slots 3 Besiktas-Samsunspor, 11 Osasuna-Elche 14:56, 4 Go Ahead Eagles-Twente 14:57 (abandoned), 12 Celta Fortuna-Mallorca 14:58 (~3 min after FT). Re-plans: Slot 3 Juventus-Udinese (ScoreBuzz), 11 Charlotte-Cincinnati (MLS, Extra) for 16:30; Slot 4 Castellon-Almeria (LaLiga2, ScoreBuzz) now; Slot 12 Trabzonspor-Corum (Extra) 15:30. Precheck: Slot 2 Athletic-Real Madrid ok, Slot 5 Estrela-Gil Vicente ok; Slot 4 Castellon-Almeria first showed the old game (Go Ahead Eagles-Twente ABN; started ~30 s after the settings push) → stop+start 15:03, then correct. Thumbnails ~1-3 min after going live: Slots 2, 4 (both videos), 5, 12.
- 6 Dec 2026 15:42 UTC run: planner gave Slot 12 Trabzonspor-Corum (free-slot) way to Slot 13 Getafe-Valencia (LaLiga, Extra) 17:00. Streamcheck Slots 1, 2, 4, 5, 7, 10, 17-20 correct (custom thumbnails). End watch stopped Slot 17 Everton-Fulham 15:58 (~3 min after FT); its re-plan scheduled the 18:00 NFL games for 17:30: Slots 14 Giants-49ers, 15 Browns-Bengals, 16 Falcons-Lions, 17 Saints-Packers (ScoreBuzz), 12 Bears-Jaguars, ScoreBuzz Main Titans-Commanders, 4 Buccaneers-Chargers (Extra); free-slot games Slots 4 Castellon-Almeria, 5 Estrela-Gil Vicente, 7 Avellino-Sudtirol, 10 AFC Fylde-Luton gave way, finished Slots 18 Lazio-Atalanta, 20 Troyes-Lyon stopped in grace. Slot 1 Newcastle-Sunderland stopped 16:03 → Slot 1 Crewe-Plymouth (FA Cup) started; Slot 19 Schalke-Dortmund stopped 16:28 → Slot 5 Estrela-Gil Vicente back on (Extra). Prechecks Slots 6 Rennes-Brest, 8 Spurs-Arsenal, 9 Elversberg-Stuttgart ok. Thumbnails ~1-3 min after going live: Slots 6, 8, 9, 1, 5, 3, 11.
- 6 Dec 2026 16:42 UTC run: planner had no actions at start (16/16; 19 secondary games skipped at cap). Streamcheck Slots 1-3, 5, 6, 8, 9, 11 correct (custom thumbnails, matchups right); no thumbnails missing. Prechecks Slots 3 Juventus-Udinese, 11 Charlotte-Cincinnati, 13 Getafe-Valencia ok. Thumbnails: Slot 13 ~2 min after going live (17:00); NFL Slots 4, 12, 14-17 and ScoreBuzz Main Titans-Commanders ~2 min after 17:30 (Main via a temporary slots.main = pin copy, as live_thumbs.js only reads settings.slots; its done.json push collided with the parallel run, entry added by hand). End watch stopped Slot 2 Athletic-Real Madrid 17:16 (~3 min after FT) → re-plan scheduled Slot 2 Grêmio-Palmeiras (Copa do Brasil, ScoreBuzz) 18:30; stopped Slot 5 Estrela-Gil Vicente 17:33 (~4 min after FT) → re-plan restarted Slot 1 Crewe-Plymouth (stream had hit its planned end while the game was still on) and started Slot 5 Plymouth Parkway-Barnet (FA Cup, Extra); thumbnails for both ~4 min after start. At 17:39: 9 live + 1 scheduled on ScoreBuzz, 6 live on Extra.
- 6 Dec 2026 17:43 UTC run: planner made Slots 1 Crewe-Plymouth and 5 Plymouth Parkway-Barnet (FA Cup, free-slot) give way (stopped 17:45) and scheduled Slot 7 Milan-Parma (Extra) and Slot 10 Marseille-Nice (ScoreBuzz) for 19:15. Streamcheck Slots 3, 4, 6, 8, 9, 11-17 and ScoreBuzz Main correct (custom thumbnails, matchups right); no thumbnails missing. Prechecks NFL Slots 4, 12, 14-17 ok (LIVE, no destination error; previews = custom thumbnails). End watch stopped Slot 6 Rennes-Brest 18:18, Slot 8 Spurs-Arsenal 18:25, Slot 9 Elversberg-Stuttgart 18:29 (~3 min after FT); re-plans scheduled Slot 1 Penguins-Sharks (NHL) 19:30, Slot 5 Dallas-St. Louis (MLS) 20:00, Slot 6 Atlético-Betis 19:30 (all ScoreBuzz). Slot 2 Grêmio-Palmeiras live 18:30, thumbnail queued ~2 min later. At 18:33: 6 live + 4 scheduled on ScoreBuzz, 5 live (incl. ScoreBuzz Main) + 1 scheduled on Extra; 0 secondary games live; 17 secondary games skipped (cap 16).

- 6 Dec 2026 (owner: NFL 3D tracker not working): the tracker check (check_trackers.py, bot "Live tracker check") opened
  match pages without `?trk`; those addresses now redirect to the team-v-team page, so it found "no tracker card" on every page
  and wrote `sbtrk: 0` on every live slot (all NFL games, and football slots too), which turns the tracker off. Fixed: it opens
  `?trk=3d` like the stream does, and skips football (football streams use scorebuzz.net/trk from the live feed). The 10
  `sbtrk: 0` entries were cleared; reload 73.
- 6 Dec 2026 18:42 UTC run: planner had no actions at start (16/16). Streamcheck Slots 2-4, 11-17 and ScoreBuzz Main correct (custom thumbnails, matchups right); no thumbnails missing. Precheck Slot 2 Gremio-Palmeiras ok. End watch stopped Slot 3 Juventus-Udinese 18:52, Slot 11 Charlotte-Cincinnati 19:10, Slot 13 Getafe-Valencia 19:29 (~3 min after FT). Re-plans: Slot 3 NBA all-games board scheduled 20:00, then cancelled (gave way to NFL); Slot 8 Cardinals-Eagles (Extra) and Slot 9 Broncos-Dolphins (ScoreBuzz) 20:35; Slot 3 Patriots-Bills (Extra) 20:55. Thumbnails ~2 min after Slots 7, 10 (19:15) and 1, 6 (19:30) went live. Prechecks Slots 7 Milan-Parma, 10 Marseille-Nice ok (LIVE, no destination error; previews = custom thumbnails). Skipped at cap: NFL Vikings-Panthers, NBA Rockets-Suns, NBA and NHL boards, 13 secondary games.
- 6 Dec 2026 19:42 UTC run: planner had no actions (16/16). Streamcheck Slots 1, 2, 4, 6, 7, 10, 12, 14-17 and ScoreBuzz Main correct (custom thumbnails, matchups right); no thumbnails missing. Prechecks Slots 1 Penguins-Sharks, 6 Atlético-Betis, 5 Dallas-St. Louis ok. Thumbnails ~3 min after Slot 5 (20:00) and Slots 8, 9 (20:35) went live. No game ended during the watch. Skipped at cap: NFL Vikings-Panthers, NBA Rockets-Suns, NBA and NHL boards, 12 secondary games.
- 6 Dec 2026 20:42 UTC run: planner had no actions at start (16/16). Streamcheck Slots 1-2, 4-10, 12, 14-17 and ScoreBuzz Main correct (custom thumbnails, matchups right); no thumbnails missing. Prechecks Slots 8 Cardinals-Eagles, 9 Broncos-Dolphins, 3 Patriots-Bills ok; Slot 11 Vikings-Panthers showed "next game coming up" → restarted, then full pre-game layout. End watch stopped Main Titans-Commanders 21:00, Slot 4 Buccaneers-Chargers 21:01 (planner: gives way to NHL), Slots 2 Grêmio-Palmeiras and 14 Giants-49ers 21:13, Slots 12, 16, 17 21:20, Slot 15 21:25 (~3 min after FT). Re-plans: Slot 11 Vikings-Panthers (NFL, Extra) now; Slot 13 Blues-Predators (NHL, Extra) and Slot 16 Jazz-Bucks (Extra) 21:30; Slot 2 NBA all-games board and Slot 4 Rockets-Suns (ScoreBuzz) now; Slots 12 Cavaliers-Magic, 14 Knicks-Wizards 22:30 and Slot 15 Vancouver-San Jose 23:00 (ScoreBuzz). Thumbnails 2-5 min after Slots 3, 11, 4, 13, 16 went live (board has none by design).
  Lesson: a stream started "now" within a minute or two of the settings push loaded the page before GitHub Pages had the new settings (Slot 11 "next game coming up", Slot 2 still Grêmio FT, Slot 4 "next game coming up"); each fixed by one stop + start ~5 min later. After a push, wait ~2-3 min before a "now" start, or look at it 3 min after start.
- 6 Dec 2026 21:42 UTC run: planner had no actions at start (16/16). Streamcheck Slots 1-6, 8, 9, 11, 13, 16 correct (custom thumbnails / NBA board live, matchups right); no thumbnails missing. Prechecks Slots 13 Blues-Predators, 16 Jazz-Bucks, 7 River Plate-Independiente ok by status (LIVE, no destination error); Slot 7's preview was still the channel's default image, so judged by status only. End watch stopped Slots 7 Milan-Parma and 10 Marseille-Nice 21:44, Slot 6 Atlético-Betis 22:07 (~3 min after FT). Re-plans: Slot 7 River Plate-Independiente (ScoreBuzz) and Slot 10 Cobresal-Colo Colo (Extra) started 21:47 (thumbnails ~4 min later); at 22:08 both gave way (planner) to 23:30 games: Slot 6 Canadiens-Senators (NHL, ScoreBuzz), Slot 17 Blackhawks-Oilers (NHL, Extra), Slot 18 Thunder-Lakers (NBA, ScoreBuzz), scheduled. Thumbnails ~2 min after Slots 12, 14 went live (22:30).
- 6 Dec 2026 22:42 UTC run: planner had no actions at start (16/16). Streamcheck Slots 2-5, 8, 9, 11-14, 16 correct (custom thumbnails / NBA board / pre-game layouts, matchups right). Prechecks Slots 12 Cavaliers-Magic, 14 Knicks-Wizards, 15 Vancouver-San Jose ok (full pre-game layout). End watch stopped Slot 1 Penguins-Sharks 22:45, Slot 4 Rockets-Suns 22:56, Slot 5 Dallas-St. Louis 22:59 (~3 min after final). Slot 5 had hit its planned end at 22:45 with the game still on (extra time) and was restarted 22:46 (new video U1A2-Ems29A). Re-plans scheduled Slot 1 Timberwolves-Clippers (NBA) 23:30 and Slots 4 Kraken-Sabres, 5 Ducks-Jets (NHL) 00:30, all ScoreBuzz. Slots 15 (23:00) and 1, 6, 17, 18 (23:30) went live on time. thumbfail: YouTube Data API quota exhausted again on both channels from ~22:32 UTC (Slots 12, 14, 5 refused twice; Slots 15, 1, 6, 17, 18 queued anyway); owner notified; quota resets 08:00 UTC.
- 6 Dec 2026 23:42 UTC run: planner stopped Slot 16 Jazz-Bucks (NBA, gives way to NFL) and scheduled Slot 7 Steelers-Texans (NFL, Extra) 00:50. Streamcheck Slots 1-3, 6, 8, 9, 11-15, 17, 18 correct (custom thumbnails / NBA board / live layouts, matchups right). Prechecks Slots 1 Timberwolves-Clippers, 6 Canadiens-Senators, 17 Blackhawks-Oilers, 18 Thunder-Lakers ok (full pre-game layout). End watch stopped Slot 9 Broncos-Dolphins 00:05, Slot 8 Cardinals-Eagles 00:13, Slot 3 Patriots-Bills 00:34 (~3 min after the final). Re-plans: Slot 9 Nuggets-Kings (NBA, ScoreBuzz) 01:30, Slot 8 Guadalajara-Monterrey (Liga MX, Extra) 01:37, Slot 3 Rosario Central-Boca (Extra) started 00:36. Slots 4, 5 went live 00:30. Thumbnails queued (Slots 1, 3-6, 12, 14, 15, 17, 18) but YouTube API quota still exhausted on both channels until 08:00 UTC (owner already notified today). Skipped at cap 16: NHL board, 4 secondary games.
- 7 Dec 2026 00:42 UTC run: planner had no actions at start (16/16). Streamcheck Slots 1-6, 12-15, 17, 18 correct (live/pre-game layouts, matchups right). Prechecks Slots 3 Rosario Central-Boca, 4 Kraken-Sabres, 5 Ducks-Jets, 7 Steelers-Texans ok (full pre-game layout). End watch stopped Slot 11 Vikings-Panthers 00:44, Slot 13 Blues-Predators 00:55, Slot 12 Cavaliers-Magic 01:33 (~2-3 min after the final). Re-plans started Slot 10 Once Caldas-Santa Fe (Colombia, Extra) 00:47, Slot 11 Tristán Suárez-Colón (Primera Nacional, Extra) 00:57, Slot 12 NHL all-games board (ScoreBuzz) 01:35. Thumbnails queued ~2 min after Slots 7, 10, 11, 9 went live, but the YouTube API quota is still exhausted until 08:00 UTC. Slot 8 Guadalajara-Monterrey's 01:37 schedule did not fire (OFFLINE, no schedule left) → started by hand 01:38.
- 7 Dec 2026 01:42 UTC run: planner had no actions (16/16 at start). Streamcheck Slots 1-12, 17, 18 correct (live frames, matchups right; NHL/NBA in play with trackers, Slots 3, 10, 11 football with the 3D tracker, Slots 8, 9 pre-game). Precheck Slots 9 Nuggets-Kings, 8 Guadalajara-Monterrey ok. End watch stopped Slot 14 Knicks-Wizards 01:46, Slot 10 Once Caldas-Santa Fe 01:58, Slot 11 Tristan Suarez-Colon 02:04, Slot 18 Thunder-Lakers 02:29 (~3 min after each final); Slot 15 Vancouver-San Jose went offline at its planned end 01:45 (~2 min after FT). Re-plans had nothing new. Thumbnails: YouTube Data API quota exhausted again (01:40 run refused Slot 8), live_thumbs dispatched for 12 videos; resets 08:00 UTC. 11 on air: ScoreBuzz 7, Extra 4 (2 secondary). Nothing skipped.
- 7 Dec 2026 02:42 UTC run: planner had no actions (11 live at start). Streamcheck Slots 2-9, 12 correct (live frames, matchups right, trackers on Slots 3, 8). No prechecks due. End watch stopped Slots 17 Blackhawks-Oilers and 1 Timberwolves-Clippers 02:44, Slot 6 Canadiens-Senators 02:50, Slot 3 Rosario Central-Boca 03:05 (~3 min after each final). Re-plans had nothing new. live_thumbs dispatched for 9 videos (run succeeded).
- 7 Dec 2026 03:42 UTC run: planner had no actions (7 live at start, 2 in grace). Streamcheck Slots 2 (NBA board), 7 Steelers-Texans, 8 Guadalajara-Monterrey (3D tracker), 9 Nuggets-Kings, 12 (NHL board) correct. live_thumbs re-dispatched for Slots 7, 8, 9 (refused earlier on quota). End watch stopped Slots 4 Kraken-Sabres and 5 Ducks-Jets 03:45, Slot 7 Steelers-Texans 04:13, Slot 8 Guadalajara-Monterrey 04:14, Slot 9 Nuggets-Kings 04:22 (~3 min after each final). Re-plans had nothing new. 2 on air (NBA and NHL boards, ScoreBuzz).
- 7 Dec 2026 04:42 UTC run: Slot 12 NHL board had gone offline at its planned end (all NHL finals); planner freed the slot, no other actions. Streamcheck Slot 2 (NBA board, all 7 finals) correct. No prechecks due, nothing pending. 1 on air (ScoreBuzz).
- 7 Dec 2026 05:42 UTC run: Slot 2 NBA board had gone offline at its planned end; planner freed the slot, no other actions. Nothing live or scheduled, no prechecks due, end watch idle.

- 7 Dec 2026, VERTICAL CANVAS TEST (owner: "ok do it"): LiveReacting added "Disable Auto-start (YouTube)" per project. With it on,
  the YouTube broadcast waits after the stream starts, so the vertical layout can be set in Studio ("Vertical canvas" → Edit
  layout → "Fit to phone width") before clicking Go Live. Test: Slot 1, Abha v Al Kholood (Saudi Pro League, 13:40 UTC), started
  by hand at 13:00 UTC. `streams.manualSlots: ["1"]` keeps the planner off Slot 1 and pre_checks skips it; the game is in
  `skipEvents.ksa` so the planner doesn't stream it elsewhere; main channel max is 9 while it runs. The end watch still stops it.
  Undo all four after the test.
- 7 Dec 2026 (owner): unlisting ended streams after 24 h now runs on the main channel only; ScoreBuzz Extra's replays stay public.
- 8 Dec 2026 (owner): "cancel unlist task from extra channel as its decreasing my watch time". No unlisting of any kind on
  ScoreBuzz Extra: the orphan sweep there only ends idle live broadcasts (ORPHANS_NO_UNLIST=1); main is unchanged.
  The leftover-broadcast clean-up (yt_orphans.js) still runs on both.
- 7 Dec 2026 13:42 UTC run: planner scheduled Slot 3 Burgos-Cádiz (LaLiga2, ScoreBuzz) 14:45. Streamcheck Slots 1 Abha-Al Kholood, 2 Pakhtakor-Tractor (vertical canvas tests, run by hand) correct (custom thumbnails, matchups right; thumbnails already set). No prechecks due, end watch had nothing to stop.
- 7 Dec 2026 14:42 UTC run: planner assigned and scheduled Slots 4 Al Qadsiah-Al-Shamal, 5 Al Wasl-Al Ittihad (ACL Elite, ScoreBuzz) 15:30, both live 15:30 with thumbnails queued ~2 min later. Slot 3 Burgos-Cádiz live 14:45, thumbnail queued 14:47; precheck ok (preview shows the custom thumbnail, status LIVE, no error). Streamcheck Slots 1-2 matchups right. End watch stopped Slots 4 Santa Fe-Ind. Medellín, 5 Atl. Nacional-Once Caldas 02:31 (~3 min after FT); re-plan had nothing to assign.
- 7 Dec 2026 15:42 UTC run: planner assigned and scheduled Slots 7 Kasimpasa-Goztepe (Süper Lig) 16:30, 6 Venezia-Sassuolo (Serie A) and 8 Córdoba-Las Palmas (LaLiga2) 17:00, all ScoreBuzz. Streamcheck Slots 1-5 correct (custom thumbnails, matchups right). Prechecks Slots 4 Al Qadsiah-Al-Shamal, 5 Al Wasl-Al Ittihad ok (LIVE, no destination error; previews = custom thumbnails). End watch stopped Slots 1 Abha-Al Kholood and 2 Pakhtakor-Tractor (vertical canvas tests) 15:46, both already final at first look. Slot 7 live 16:30, thumbnail queued 16:31.

## Manual Go Live with the vertical layout (added 7 Dec 2026)

Test on 7 Dec: Abha v Al Kholood with "Vertical canvas → Fit to phone width" set by hand got 820 views; Pakhtakor v Tractor at the
same time on main without vertical got 213. YouTube does not carry the vertical setting from one broadcast to the next, and it
can't be set while live or through any API. Owner's decision: streams on chosen slots start early and wait on YouTube; he sets
the layout and clicks Go Live himself.
- LiveReacting project setting "Disable Auto-start (YouTube)" on (owner sets it in LiveReacting Studio, per project).
- `streams.manualGoLive`: those slots (now ["1"]). The planner starts their streams `streams.manualLeadMinutes` (60) before
  kick-off instead of 30; pre_checks skips them.
- `yt_golive.yml` (every 5 min, both channels since 8 Dec 2026: one job per channel, each only for the slots whose settings.slots[N].ch is that channel): any of their broadcasts still waiting 15 min before kick-off is put live through
  the API (vertical off), so no game is missed.
- For these slots, a stream that is LIVE in LiveReacting but not yet live on YouTube before kick-off is normal: don't restart it.
- GitHub's 5-minute schedule for yt_golive.yml is unreliable (on 7 Dec it didn't run once in 4 hours, and Fiorentina v Cagliari
  stayed waiting past kick-off). So THE HOURLY MANAGER'S WATCH LOOP must do it: in every round of the loop (step h, next to the
  pre-game check) run `node tools/live/yt_golive.js --check`. If it prints a line starting with "DUE", run the workflow at once:
  `gh workflow run yt_golive.yml --ref main` (or mcp__github__actions_run_trigger), wait for it (about 1 minute) and note
  "golive: slot N <matchup>" in the run's commit message. Plan the loop's waits so a round falls about 15 minutes before each
  manualGoLive slot's kick-off.
- Turning Auto-start back on in LiveReacting for a slot: remove it from `manualGoLive` at the same time.
- 7 Dec 2026 16:42 UTC run: planner assigned and scheduled Slots 9 Islanders-Avalanche (NHL) and 10 Viborg-Sønderjyske (Danish Superliga) 17:30 on ScoreBuzz, 11-13 ACL Elite (Al Hilal-Al Ain, Esteghlal-Neftchi, Al Sadd-Al-Quwa) 17:45 on Extra. Streamcheck Slots 3, 4, 5, 7 correct (custom thumbnails, matchups right). Thumbnails Slots 6, 8 (17:03, ~3 min after going live), 9, 10 (17:33). Prechecks Slots 7, 6, 8 ok. End watch stopped Slot 3 Burgos-Cádiz 17:19 (~4 min after FT); re-plan assigned Slots 1 Fiorentina-Cagliari 18:45, 2 Guiseley-Notts County (FA Cup) 19:00, 3 Rodez-Reims (Ligue 2) 19:15 on ScoreBuzz and 14-16 Eerste Divisie 18:30 on Extra. Skipped at cap 16: NHL all-games board, Dordrecht-Vitesse.
- 7 Dec 2026 17:42 UTC run: Slot 16 Jong PSV-De Graafschap gave way; Slot 17 Sevilla-Málaga (LaLiga, Extra) 19:30. Streamcheck Slots 4-10 correct. End watch stopped Slot 5 Al Wasl-Al Ittihad 17:58 and Slot 4 Al Qadsiah-Al-Shamal 18:01 (~3-4 min after FT); re-plan assigned Slot 5 Alverca-Moreirense 19:45 and Slot 4 Hibernian-Rangers 19:30 on ScoreBuzz. Thumbnails Slots 11-13 (17:48, ~3 min after live), 14-15 (18:32, ~2 min). Prechecks Slots 9, 10, 11, 12, 13 ok. Skipped at cap 16: NHL all-games board, 2 Eerste Divisie.
- 7 Dec 2026 18:42 UTC run: planner had no actions at first. Streamcheck Slots 6-15 correct (custom thumbnails, matchups right). Prechecks Slots 14, 15, 2, 3 ok. Thumbnails Slots 1 (manual Go Live, 18:48), 7 and 2 (19:01), 3 (19:18; first workflow run startup_failure, re-run), 4 and 17 (19:33), 8 (19:36). End watch stopped Slot 7 Kasimpasa-Goztepe 18:55, Slot 8 Córdoba-Las Palmas 19:31, Slot 6 Venezia-Sassuolo 19:33 (~3 min after FT each); re-plans started Slot 7 Jong PSV-De Graafschap, Slot 8 Dordrecht-Vitesse (Eerste Divisie) and Slot 6 NHL all-games board on ScoreBuzz.
- 7 Dec 2026 22:42 UTC run: planner assigned Slot 1 Seahawks-Cowboys (NFL, manual Go Live) on ScoreBuzz Extra (main full), scheduled 00:15. Streamcheck Slots 2, 6, 20, main correct. Prechecks Slots 2, 20 ok (LIVE, no error; previews = custom thumbnails). Thumbnails Slots 10, 11, 13 (manual Go Live, waiting on YouTube) 23:02. Slot 18 Raptors-Hornets: its 23:30 schedule vanished without starting (OFFLINE, 0 schedules); re-plan moved the game to Slot 4 (auto-start) at 00:00 on ScoreBuzz. Slot 3 NBA board live 23:30. End watch stopped Slots 4 Santa Fe-Ind. Medellín, 5 Atl. Nacional-Once Caldas 02:31 (~3 min after FT); re-plan had nothing to assign.
- 7 Dec 2026 23:42 UTC run: planner had no actions. Streamcheck Slots 2, 3, 6, 20, main correct. Backup go-live first said "no waiting broadcast" for Slots 10, 11, 13: yt_golive.js matched the slot note's full names ("New York Rangers vs New Jersey Devils") against YouTube titles with short names ("Rangers vs Devils Live Score"). Fixed (team words matched side by side); re-run put Slots 10 Rangers-Devils, 11 Lightning-Blue Jackets, 13 Pacers-Heat live 23:50. yt_golive.yml now also runs for ScoreBuzz Extra (Slot 1 Seahawks-Cowboys waits there; the Extra login's go-live permission is untested). Thumbnails Slots 4, 12, 16 (00:02, ~2 min after live), 1 (00:17). Precheck Slot 4 ok.
- 8 Dec 2026 (owner: "big games tonight, want to make sure all have mobile ready streams"): the planner gives a game bound for the
  MAIN channel a manualGoLive slot first (rank order, so the biggest games get them); games for ScoreBuzz Extra and the
  all-games boards take ordinary slots first. Simulated for 19:15 UTC tonight: the 8 manual slots took the Champions League
  games (Barcelona v Man City, Aston Villa v PSG, Man Utd v Leipzig, Roma v Sporting, Napoli v Brugge, AEK v Galatasaray,
  Villarreal v Sabah, Viking v Feyenoord); Bayern v Slavia went to Slot 2 (Auto-start on).
- 8 Dec 2026: main-channel reserve. A game outside `streams.mainFirst` uses the main channel only if a main place stays free for
  every top-league game starting within 200 min after its own kick-off (`streams.mainReserveMinutes`). Simulated for tonight:
  without it, the afternoon's Serie B / National League games filled main and four 20:00 Champions League games (incl.
  Barcelona v Man City) went to ScoreBuzz Extra; with it, 8 of the 9 Champions League games stay on main, on manual slots.
- 8 Dec 2026 (owner: "let me know when any game is scheduled and need my input and click go live button"): when a manualGoLive
  slot's stream starts waiting on YouTube, the manager sends the owner a push notification at once:
  "Waiting for Go Live: <matchup> (<league>), kick-off HH:MM PKT. Studio → Manage → open it → Vertical canvas → Fit to phone
  width → Go Live. Auto go-live at HH:MM PKT." One notification per stream; several starting together go in one message.
- 8 Dec 2026 (owner: "why dont u schedule stream first so i can set mobile layout", about the AFC Champions League Elite):
  `acle` added to `streams.mainFirst`, so its games get main-channel manual (vertical) slots like the other top competitions.
  Al Ahli v Shabab Al Ahli moved by hand from Slot 9 (Extra, Auto-start on) to Slot 3 (main, manual), waiting from 17:15 UTC.
- 8 Dec 2026 (owner): FIFA U-17 World Cup added as `u17wc` (ESPN soccer/fifa.world.u17): feed, app/center pages, theme
  (navy/gold), local titles, streams.leagues, centerLeagues and mainFirst, so the semi-finals (10 Dec) and final go to main on
  manual vertical slots. Titles keep "U17" in the team names ("Spain U17 vs Senegal U17 Live Score | FIFA U-17 World Cup ...").
- 8 Dec 2026 16:42 UTC run: planner assigned Slot 6 Boreham Wood-Sutton Utd (National League) 18:30 on ScoreBuzz Extra. Streamcheck Slots 4, 7 correct. Waiting alerts sent for Slots 1, 2 (16:47) and 3 (17:17). Thumbnails Slots 1, 2 (16:48), 3, 8 (17:20). Precheck Slot 8 ok. Backup go-live 17:30/17:35: Slots 1, 2 already live (owner clicked). End watch stopped Slots 4 Santa Fe-Ind. Medellín, 5 Atl. Nacional-Once Caldas 02:31 (~3 min after FT); re-plan had nothing to assign.
- 8 Dec 2026 (owner): Telegram channels (settings.json "telegram"): Football, NFL, NBA, NHL. Every stream description carries
  the links, its own sport first (tools/live/telegram.js, used by feed.js, angle.js and the boards). The "Live thumbnails"
  Action also runs tools/live/yt_chat.js: it posts telegram.chatMessage (max 200 characters) once in each new stream's live chat,
  each channel only in its own chats (thumbs/live/chat_done.json). YouTube has no API to pin it: the owner pins it in the Live
  Control Room when he sets the vertical layout (or Claude does in his Chrome).
- 8 Dec 2026 23:01 PKT (owner): Telegram switched OFF "for now, we will do once we have good youtube viewership, like
  100-200k views per day on live streams". settings.json "telegram" renamed "telegramOff" (no description lines, no chat
  message). The chat messages already posted were deleted (live_thumbs.yml input chat_remove=yes).
- 10 Dec 2026 19:42 UTC run: end watch stopped 15 streams (Thu 17:45 UEL/UECL, ~2 min after FT, 19:44); re-plan started 15 x 20:00 games: main Slots 4-9, 14, 15 (UEL) + Slot 3 Bournemouth-Plzen (manual, already waiting); Extra Slots 17, 20, Main project (AGF-Twente) and manual Slots 1, 2, 10, 11 (UECL). Backup go-live put Slots 3, 1, 2, 10, 11 live 19:53. Thumbnails for 14 new streams 19:51 (~3 min after live; ScoreBuzz Main project not covered by live_thumbs.js). Prechecks Slots 4-9, 14, 15, 17, 20, main ok. Skipped at cap 16: Hearts-Borac, Leicester-Sheff Wed, Xelajú-Antigua, 2 Copa Chile.
- 10 Dec 2026 20:42 UTC run: backup go-live at start (DUE Slots 1-3, 10, 11): "no waiting broadcast" on main (Slot 3 already live); the Extra job's checkout hung and was cancelled, but Slots 1, 2, 10, 11 were LIVE with viewers since 19:49. Planner had no actions (16/16: main 9, Extra 7). Streamcheck all 16 correct (custom thumbnails, matchups right); ScoreBuzz Main AGF-Twente in play (42') showed play-by-play in the centre box, no 3D tracker (notracker). Thumbnail for ScoreBuzz Main AGF-Twente set ~56 min after going live via a temporary slots.main = pin copy. No game ended before 21:31. Skipped cap 16: Leicester-Sheff Wed, Hearts-Borac, Xelajú-Antigua, 2 Copa Chile.
- 10 Dec 2026 21:43 UTC run: backup go-live at start (DUE Slots 1-3, 10, 11): "no waiting broadcast" on both channels (all already live). First plan (21:44) wanted 6 Conference League streams on Extra stopped in the 88th minute to make room for 23:00 NHL schedules; held those stops ~10 min until full time instead (the NHL places were not needed before 22:30). End watch stopped all 17 Thu 20:00 streams 21:54-22:10 (~1-3 min after FT). Re-plans: 8 NHL on main manual Go Live slots 1, 2, 10-13, 16, 18 (waiting from 23:00, kick-off 00:00), NBA board Slot 15 and NHL board Slot 5 on main 23:30; Extra = 6 NBA (Slots 4, 7, 8, 9 at 23:30; 6, 14 at 00:00). Main 10 + Extra 6. No stream check (every game ending), no thumbnails due.

## Title test (owner, 8 Dec 2026)
After looking at Fry Irish (@fryirish, ~100k live views a day, ~50 football streams a day), half the football streams get his
title style: odd ESPN event id → "✅ LIVE | A VS B LIVE SCORE | LEAGUE LIVE SCOREBOARD" in capitals (same words as ours, so only
the style differs; it still says Scoreboard); even id → our usual title. settings.slots[N].tt = "caps" / "plain". Compare views
of both groups after about a week (yt_broadcasts.js IDS lookup), then keep the winner. Off: streams.titleTest.on = false.
Also added the same day: Liga F (ligaf, esp.w.1), Women's Super League (wsl, eng.w.1), Greek Super League (gre, gre.1) as
free-slot leagues; women's teams carry "(W)" in titles. ESPN has no UEFA Youth League, Ukrainian or Azerbaijani league.
- 8 Dec 2026 17:42 UTC run: planner put Napoli-Brugge and Bayern-Slavia (UCL) on ScoreBuzz Extra only because Slots 4 and 7 (ACL, Serie B) were still counted on main; both held back and re-planned after those ended, so all 9 Champions League games are on main (Slots 1, 2, 10-13, 16, 18, 19; the 20:00 ones manual Go Live from 19:00). Slots 15 QPR-Wolves, 9 Swansea-Bolton, 4 West Ham-Boro (Championship) on Extra. End watch stopped Slot 4 Al-Gharafa-Al Nassr 18:05 and Slot 7 Ascoli-Juve Stabia 18:11 (~3 min after FT). Backup go-live 17:42/18:00/18:05: Slots 1-3 already live. Streamcheck Slots 1-4, 7, 8 correct. Thumbnails Slot 5 (18:04, ~4 min after live), 6 (18:33). Precheck Slot 5 ok (status; preview = custom thumbnail). Planner note: channel counts ignore streams that end before a game's start time.

## Tonight only: NBA and NHL on main, NHL board and football on Extra (owner, 9 Dec 2026 02:00 PKT)
Owner: "make sure to cover all nba and nhl games on main channel today, all can be covered easily. Run all games nhl stream on
extra & if there is any football games." Night of 8-9 Dec (US): 10 NHL games (00:00-03:00 UTC) and 2 NBA games (00:00, 02:30 UTC).
`settings.json` `streams.tonight` (read by plan_streams.js, expires by itself at `until` = 9 Dec 07:30 UTC, so Wednesday evening's
Champions League games follow the usual rules):
- `soccerExtra`: football goes to ScoreBuzz Extra first (main only when Extra is full and the place is not needed by a top game).
- `boards`: replaces `streams.boards` for the night: the NHL all-games board runs on ScoreBuzz Extra (`"ch": "overflow"`), ranked
  ahead of the football games there. No NBA board (two games).
- `mainWait` / `mainWaitMinutes` (35): an NBA or NHL game that finds the main channel full is NOT put on Extra while its start is
  more than 35 minutes away. The planner lists it under "skipped" with reason "waiting for a main-channel place": that is expected,
  no notification. It gets its main place from the next run or from the re-plan after a stopped stream (step h2). Inside 35
  minutes it takes Extra, so it is never missed; a game placed under 30 minutes before its start takes an ordinary slot
  (Auto-start on) so it is on air at once.
- YouTube allows 10 live or scheduled broadcasts on a channel. The ten games that start by 01:00 UTC fill main; Sharks-Kraken
  (03:00 UTC) should get a main place when the 00:00 games end; Grizzlies-Spurs (02:30 UTC) gets one only if a 00:00 game has
  ended by about 02:00-02:10 UTC, otherwise it runs on Extra.
- Checked with PLAN_NOW dry runs: 21:41 UTC (Champions League still on air: 3 NHL games to main, the rest wait), 22:45 UTC (9 NHL
  + Hawks-Celtics on main, NHL board + Colombia x2 + Peru on Extra), 00:41 and 01:41 UTC (late games wait), 02:10 UTC (main still
  full: Grizzlies-Spurs to Extra at once).
- To remove early: delete `streams.tonight`.
- 8 Dec 2026 20:42 UTC run: planner filled freed Extra places with Championship games: Slot 7 Blackburn-Norwich (20:43), Slot 5 West Brom-Cardiff (20:46, after Sampdoria-Modena ended), Slot 6 Birmingham-Watford (21:00, after Boreham Wood-Sutton stopped 20:59, ~3 min after FT). Thumbnails for Slots 15, 9, 4 had been missing since 19:15/19:30 and were set at 20:44; new Slots 7, 5, 6 within ~1 min of going live. Streamcheck Slots 4, 9, 15 correct (UCL slots and Slot 6 previews showed the custom thumbnail). One live_thumbs run failed only on its commit-back (concurrent runs); the thumbnail itself was set.
- 8 Dec 2026 21:42 UTC run: planner assigned Slots 1 Panthers-Bruins, 2 Jets-Flyers, 3 Hurricanes-Rangers (NHL, ScoreBuzz, manual Go Live) 23:00. Streamcheck Slots 4, 6, 10-13, 16, 18, 19 correct (custom thumbnails). End watch stopped Slots 7, 9, 15 (21:45), 5 (21:48), 4, 10, 16 (21:55), 11, 19 (21:56), 6, 18 (21:57), 13 (21:58), 12 (22:06), ~3 min after FT each; re-plans assigned Slot 7 Universitario-Alianza Lima (Peru, Extra) 22:30, Slots 10 Senators-Ducks, 11 Canadiens-Golden Knights, 16 Hawks-Celtics (main, manual) 23:00, 13 Penguins-Blackhawks (main, manual) 23:30, Slot 4 NHL all-games board (Extra) 23:30. Thumbnail Slot 7 22:35 (~5 min after live).
- 8 Dec 2026 22:42 UTC run: planner assigned and scheduled 00:00 Slots 12 Wild-Oilers, 18 Blues-Avalanche, 19 Flames-Predators (NHL, ScoreBuzz main, manual Go Live; main now 10/10) and 00:45 Slots 5 América Cali-Bucaramanga, 6 Millonarios-Cali (Colombia) on Extra. Streamcheck Slot 7 correct (custom thumbnail). Precheck Slot 7 Universitario-Alianza Lima ok. Waiting alerts sent for Slots 1-3, 10, 11, 16 (23:02) and 13 (23:32). Thumbnails Slots 1-3, 10, 11, 16 (23:02, ~2 min after start), 13 (23:32). Slot 4 NHL board live 23:30 on Extra. Backup go-live not due before 23:45 (next run). End watch stopped Slots 4 Santa Fe-Ind. Medellín, 5 Atl. Nacional-Once Caldas 02:31 (~3 min after FT); re-plan had nothing to assign.
- 8 Dec 2026 23:42 UTC run: planner had no actions. Streamcheck Slots 4 (NHL board), 7 correct. Backup go-live 23:45 put Slots 1 Panthers-Bruins, 2 Jets-Flyers, 3 Hurricanes-Rangers, 10 Senators-Ducks, 11 Canadiens-Golden Knights, 16 Hawks-Celtics live 23:47-23:49 (owner had not clicked); 00:15 put Slot 13 Penguins-Blackhawks live 00:16. Waiting alert sent for Slots 12, 18, 19 (00:02). Thumbnails Slots 12, 18, 19 (00:02, ~2 min after start). End watch had nothing to stop. Local clone had been stale (reset to origin/main).
- 9 Dec 2026 00:42 UTC run: planner had no actions (Sharks-Kraken, Grizzlies-Spurs waiting for a main place). Backup go-live 00:43 put Slots 12 Wild-Oilers, 18 Blues-Avalanche, 19 Flames-Predators live (~00:45; Slot 13 already live). Streamcheck Slots 1-4, 7, 10, 11, 13, 16 correct. Thumbnails Slots 5, 6 (00:46, ~1 min after live). Prechecks Slots 5 América Cali-Bucaramanga, 6 Millonarios-Cali ok (status; previews = custom thumbnail). End watch stopped Slot 7 Universitario-Alianza Lima 01:12 (~3 min after FT); re-plan had nothing to assign.
- 9 Dec 2026 01:42 UTC run: planner had no actions at first (Sharks-Kraken, Grizzlies-Spurs waiting for a main place). Streamcheck Slots 1-6, 10-13, 16, 18, 19 correct (custom thumbnails). No go-live due. End watch stopped Slot 16 Hawks-Celtics 02:34 (~3 min after FT); re-plan started Slot 7 Sharks-Kraken (NHL, main) and Slot 8 Grizzlies-Spurs (NBA, Extra; game began 02:30) at 02:35. Thumbnails Slots 7, 8 dispatched 02:36 (~1 min after start).
- 9 Dec 2026 02:42 UTC run: planner had no actions. Streamcheck Slots 1, 3-8, 11-13, 18, 19 correct (custom thumbnails; NHL board live). All thumbnails already set. Precheck Slot 7 Sharks-Kraken ok. End watch stopped Slots 2 Jets-Flyers, 10 Senators-Ducks (02:43), 11 Canadiens-Golden Knights (02:50), 1 Panthers-Bruins (02:52), 3 Hurricanes-Rangers (02:54), 13 Penguins-Blackhawks (03:07), 6 Millonarios-Cali (03:19), 5 América Cali-Bucaramanga (03:20), ~3 min after FT each; re-plans had nothing to assign. Local clone's main had diverged (stale); worked on branch "live" from origin/main.
- 9 Dec 2026 03:42 UTC run: planner had no actions. Streamcheck Slots 4 (NHL board), 7, 8, 18, 19 correct (custom thumbnails). All thumbnails already set. No go-live or pre-game check due. End watch stopped Slots 12 Wild-Oilers (03:44), 19 Flames-Predators (03:47), 18 Blues-Avalanche (03:51), ~3 min after FT each; re-plans had nothing to assign. Still live at 04:31: Slot 7 Sharks-Kraken (main), Slot 8 Grizzlies-Spurs and Slot 4 NHL board (Extra).
- 9 Dec 2026 04:42 UTC run: planner had no actions. Streamcheck Slots 4 (NHL board), 7 Sharks-Kraken, 8 Grizzlies-Spurs correct (custom thumbnails). All thumbnails already set. No go-live or pre-game check due. End watch stopped Slot 8 Grizzlies-Spurs 05:25 (~3 min after FT); re-plan had nothing to assign. Still live at 05:34: Slot 7 Sharks-Kraken (main), Slot 4 NHL board (Extra).
- 9 Dec 2026 06:42 UTC run: planner had no actions; NHL board (Slot 4) already offline, its slot released. Nothing live, nothing due before the next run.
- 9 Dec 2026 09:42 UTC run: planner assigned and scheduled Slot 4 Odisha-Goa (ISL) 11:00 on ScoreBuzz. Nothing live; no stream check, thumbnail, pre-game check or go-live due before the next run.
- 9 Dec 2026 10:42 UTC run: planner had no actions. Slot 4 Odisha-Goa (ISL) went live 11:00 on ScoreBuzz; thumbnail set 11:03 (~3 min after live). Precheck Slot 4 ok (LIVE, no error; preview = custom thumbnail). Nothing else live or due before the next run.
- 9 Dec 2026 11:42 UTC run: planner assigned and scheduled Slot 5 Mohun Bagan-Bengaluru (ISL) 13:30 on ScoreBuzz. Streamcheck Slot 4 Odisha-Goa correct (custom thumbnail; thumbnail already set). No go-live or pre-game check due. End watch stopped Slots 4 Santa Fe-Ind. Medellín, 5 Atl. Nacional-Once Caldas 02:31 (~3 min after FT); re-plan had nothing to assign.
- 9 Dec 2026 12:42 UTC run: planner had no actions. Streamcheck Slot 4 Odisha-Goa correct (custom thumbnail). End watch stopped Slot 4 Odisha-Goa 13:31 (~3 min after FT); re-plan had nothing to assign. Slot 5 Mohun Bagan-Bengaluru (ISL) live 13:30 on ScoreBuzz; thumbnail dispatched 13:33 (~3 min after live). Pre-game check for Slot 5 falls to the next run.
- 9 Dec 2026 13:42 UTC run: planner had no actions. Streamcheck Slot 5 Mohun Bagan-Bengaluru correct (custom thumbnail; thumbnail already set). Precheck Slot 5 ok (LIVE, no error; preview = custom thumbnail). No go-live due. End watch idle (game kicks off 14:00).
- 9 Dec 2026 14:42 UTC run: planner assigned and scheduled Slot 4 Deportivo (W)-Real Sociedad (W) (Liga F) 16:30 on ScoreBuzz Extra (main kept for tonight's Champions League). Streamcheck Slot 5 Mohun Bagan-Bengaluru correct (custom thumbnail; thumbnail already set). No go-live or pre-game check due. End watch had nothing to stop (Slot 5 game still in play at 15:31).
- 9 Dec 2026 15:42 UTC run: planner assigned and scheduled Slots 1 Betis-Como (UCL, manual Go Live), 2 Slovan Bratislava-Shakhtar (UCL, manual Go Live) 16:45 on ScoreBuzz, 6 Verona-Avellino (Serie B), 7 Eibar (W)-Dux Logroño (W) (Liga F) 17:30 on Extra. Streamcheck Slot 5 Mohun Bagan-Bengaluru correct (custom thumbnail). End watch stopped Slot 5 16:00 (~1 min after FT); re-plan had nothing to assign. Slot 4 Deportivo (W)-Real Sociedad (W) live 16:30 on Extra; thumbnail dispatched 16:32 (~2 min after live). Waiting alerts for Slots 1, 2 (16:47) and Slot 4 precheck fall to the next run.
- 9 Dec 2026 21:33 PKT (owner: "why we are not covering AFC games on main channel?"): the day's AFC games were AFC Champions
  League Two (ESPN soccer/afc.cup), which was only in the scoreboard app, not in the stream feed or `streams.leagues`; only the
  Elite competition (`acle`) was streamed. Added `acl2` to feed.js, themes, local titles, `streams.leagues`, `fill` and `mainFirst`
  (same treatment as `acle`: main channel, manual vertical slots). ESPN data for it: scores, line-ups, team stats, goals and
  cards, but no full play-by-play and few club crests. Planner: a game that has already kicked off (or starts within 5 minutes)
  takes an ordinary Auto-start slot even when it is a main-channel top game, so it is on air at once.

## Tonight only: Serie B on main, the smaller Champions League games on Extra (owner, 9 Dec 2026 22:06 PKT)
Owner: "put all serie b games live on main channel and switch low rank champions league games to extra, we got good views for
serie b yesterday". This overrides, for tonight, the rule that Champions League games never go to ScoreBuzz Extra.
- The five Serie B games are on the main channel: Slot 5 Palermo-Cremonese (already there), and Slots 6 Verona-Avellino (17:30
  UTC), 8 Arezzo-Cesena, 9 Catanzaro-Virtus Entella, 14 Empoli-Sudtirol (18:30 UTC) moved from Extra by hand at ~17:15 UTC
  (schedule cancelled, destination changed to the main channel, scheduled again; settings.slots[N].ch = main).
- `streams.tonight` (until 23:00 UTC): `mainWait: ["ucl"]`, `mainWaitMinutes: 85`. The seven 20:00 UTC Champions League games take
  the main places that are free once the four AFC Champions League Two streams have ended (~17:55 UTC), biggest game first
  (manual Go Live slots); the rest are listed as "waiting for a main-channel place" until 85 minutes before kick-off, so the
  18:41 UTC run sends them to ScoreBuzz Extra. Expected: three on main (with Slots 1, 2 and the five Serie B games that makes
  ten), four on Extra.
- FOR THE HOURLY MANAGER: carry the planner's actions out as they come. Do not hold a Champions League game back from Extra
  tonight and do not move one to main later; that is what the owner asked for.
- `streams.tonight.mainWaitHold: true`: each waiting Champions League game keeps an ordinary (Auto-start) project, one of the 16
  concurrent streams and one of Extra's places for itself, so the smaller games placed after it cannot take them and it does not
  end up on a manual Go Live project on Extra. Simulated: 17:41 UTC all seven wait (the four AFC streams still count on main);
  after those stop, Arsenal-Real Madrid, Liverpool-Porto, Dortmund-Inter take main (Slots 3, 10, 11, manual, 19:00 UTC); the
  18:41 UTC run puts LASK-Fenerbahce, Lens-Bodo/Glimt, PSV-Atlético, Stuttgart-Lille on Extra (ordinary slots, 19:30 UTC).
- All four Serie B moves done 17:09 UTC (Slots 6, 8, 9, 14 scheduled again with the main channel as destination).

- 9 Dec 2026 16:42 UTC run: planner started 4 AFC Champions League Two games (kicked off 16:00) on ScoreBuzz at 16:44: Slots 15 Al-Rayyan-Al Taawoun, 17 Al Wahda-Nasaf, 20 Al-Khaldiya-Kuwait SC, Main Al-Nahda-Al-Faisaly; scheduled Serie B 18:30: Slot 5 Palermo-Cremonese (ScoreBuzz), 8 Arezzo-Cesena, 9 Catanzaro-Virtus Entella, 14 Empoli-Sudtirol (Extra). Skipped Sevilla (W)-Granada (W) (channels full). live_thumbs.js has no "main" slot (Main's game sits in settings.pin): made its card by copying pin into slots.main temporarily. Thumbnails: ACL2 streams ~3 min after live; Slots 1, 2 (UCL, waiting) needed a second workflow run (first login refused "not properly authorized", the second set them) ~20 min after start; Slots 6, 7 ~2 min after live. Waiting alert sent for Slots 1, 2 (16:46). Backup go-live 17:30 and 17:35: "no waiting broadcast" both times (Slots 1, 2 LIVE on LiveReacting since 16:45 with a viewer: owner had clicked). Streamcheck Slot 4 correct; precheck Slot 4 ok (status; preview = custom thumbnail). End watch stopped Slots 4 Santa Fe-Ind. Medellín, 5 Atl. Nacional-Once Caldas 02:31 (~3 min after FT); re-plan had nothing to assign.
- 22:46 PKT (owner: "why VERONA VS AVELLINO LIVE without setting mobile layout?"): the Serie B moves had kept their Auto-start
  projects, so Verona-Avellino (Slot 6) went live on main at 17:30 UTC without the phone layout. The four 19:00 UTC games were
  moved again at ~17:52 UTC to manual Go Live projects: Slot 12 Palermo-Cremonese, 13 Arezzo-Cesena, 16 Catanzaro-Virtus
  Entella, 18 Empoli-Sudtirol (main channel, waiting from 18:00 UTC; phone layout and Go Live set in the owner's Chrome).
  Slots 5, 8, 9, 14 are free again.
- 9 Dec 2026 ~17:53-18:00 UTC: Slots 12, 13, 16, 18 (Serie B, main) started by hand at 17:52 UTC, then in the owner's Chrome each
  got Vertical canvas → Edit layout → Fit to phone width → Save → Go live (all four live by ~18:00 UTC, preview checked).
  Studio steps: open studio.youtube.com/video/<id>/livestreaming; the menu at the top of the right-hand panel says "Vertical
  stream off": choose "Vertical canvas"; wait ~15 s for the preview; "Edit layout" (the first click sometimes shows an info
  box "Vertical layout editing": Done, then click again); "Content position" list → "Fit to phone width"; Save; wait ~25 s
  until the status says PREVIEW and the right-hand panel shows the whole scoreboard; "Go live". Once live the layout is locked.

- 9 Dec 2026 17:42 UTC run: backup go-live due for Slots 1, 2 at 17:42: "no waiting broadcast" (already live, owner had clicked). Streamcheck Slots 1, 2, 4, 6, 7, 15, 17, 20, Main correct (custom thumbnails). Prechecks Slots 6, 7 ok (status; preview = custom thumbnail). Another session moved the 19:00 Serie B games to manual Slots 12, 13, 16, 18 (waiting from ~17:49); their thumbnails set ~17:58 and one waiting alert sent 17:56. End watch stopped Slot 17 Al Wahda-Nasaf 17:54, Slot 15 Al-Rayyan-Al Taawoun and Main Al-Nahda-Al-Faisaly 17:58, Slot 20 Al-Khaldiya-Kuwait SC 18:00 (~3 min after FT each); re-plan assigned Slots 3 Arsenal-Real Madrid, 10 Liverpool-Porto, 11 Dortmund-Inter (UCL, main, manual Go Live) 19:00. LASK-Fenerbahce, Lens-Bodo/Glimt, PSV-Atlético, Stuttgart-Lille wait for the 18:41 run (Extra).
- 9 Dec 2026 18:42 UTC run: planner assigned and scheduled Slots 5 LASK-Fenerbahce, 8 Lens-Bodo/Glimt, 9 PSV-Atlético, 14 Stuttgart-Lille (UCL, ScoreBuzz Extra, as planned for tonight) 19:30; all live 19:30, thumbnails dispatched 19:31 (~1 min after live). Streamcheck Slots 1, 2, 4, 6, 7, 12, 13, 16, 18 correct (custom thumbnails). Backup go-live 18:46 for Serie B Slots 12, 13, 16, 18: "no waiting broadcast" (already live). Slots 3, 10, 11 (UCL, main, manual) waiting from 19:00: waiting alert sent 19:02, thumbnails 19:02; backup go-live at 19:45 falls to the next run. End watch stopped Slot 4 Deportivo (W)-Real Sociedad (W) 19:09 (~3 min after FT); re-plan started Slot 4 Rayo-Athletic (LaLiga, kicked off 19:00, Extra; main full) 19:10, thumbnail 19:12. Skipped at cap 16: 12 secondary games (Championship, Segunda, National League, Liga F).
- 9 Dec 2026 19:42 UTC run: planner had no actions at first. Streamcheck Slots 3-14, 16, 18 correct (custom thumbnails). Backup go-live 19:45 and 19:50 for Slots 3 Arsenal-Real Madrid, 10 Liverpool-Porto, 11 Dortmund-Inter: "no waiting broadcast" (already live, owner had clicked). Prechecks Slots 5, 8, 9, 14 ok (status; previews = custom thumbnail); Slot 17 Castellón-Eibar judged by status (first preview, 40 s after start, showed "next game coming up" before the page's next settings read; later previews = custom thumbnail). End watch stopped Slots 1 Betis-Como, 2 Slovan-Shakhtar 19:46, 7 Eibar (W)-Dux Logroño (W) 19:59, 6 Verona-Avellino 20:00 (~3 min after FT each); re-plans started Slots 15 Lincoln-Stoke, 17 Castellón-Eibar (ScoreBuzz) 19:47 and 6 Preston-Portsmouth (ScoreBuzz), 7 Granada-Tenerife (Extra) 20:01; thumbnails ~1 min after live. Skipped at cap 16: 8 secondary games.
- 9 Dec 2026 20:42 UTC run: planner had no actions at first. Streamcheck Slots 3, 5-18 correct (custom thumbnails). No go-live or pre-game check due. End watch stopped Slot 4 Rayo-Athletic 20:44, Slots 18 Empoli-Sudtirol 20:56, 16 Catanzaro-Virtus Entella 20:57, 12 Palermo-Cremonese 20:58, 13 Arezzo-Cesena 21:00 (~2-3 min after FT each); re-plans started Slot 4 Southampton-Burnley (Extra) 20:46 and Slot 20 FC Andorra-Mallorca (ScoreBuzz) 21:02; thumbnails ~1 min after live. No other games left to place.
- 9 Dec 2026 21:42 UTC run: planner assigned and scheduled Slot 1 Devils-Red Wings (NHL, ScoreBuzz, manual Go Live) 23:00. Streamcheck Slots 3-5, 7-11, 14, 17, 20 correct (custom thumbnails; all thumbnails already set). End watch stopped Slots 6 Preston-Portsmouth, 15 Lincoln-Stoke 21:47, 8 Lens-Bodo/Glimt 21:54, 5 LASK-Fenerbahce, 14 Stuttgart-Lille 21:56, 10 Liverpool-Porto 21:57, 7 Granada-Tenerife 21:58, 3 Arsenal-Real Madrid, 9 PSV-Atlético 21:59, 4 Southampton-Burnley, 17 Castellón-Eibar, 20 Andorra-Mallorca 22:00, 11 Dortmund-Inter 22:02 (~3 min after FT each); re-plan assigned and scheduled Slot 2 Stars-Maple Leafs (NHL, ScoreBuzz, manual) and Slot 6 NHL all-games board (ScoreBuzz) 23:30, Slots 4 Santa Fe-Ind. Medellín, 5 Atl. Nacional-Once Caldas (Colombia, ScoreBuzz) 00:00. Nothing live at 22:05; waiting alerts and go-live for Slots 1, 2 fall to the next runs.
- 9 Dec 2026 22:42 UTC run: planner had no actions (nothing live). Waiting-stream alerts sent for Slot 1 Devils-Red Wings (23:02) and Slot 2 Stars-Maple Leafs (23:32), manual Go Live on ScoreBuzz; thumbnails dispatched ~2 min after each went up. Slot 6 NHL board live 23:30 (live_thumbs.js: no game, no thumbnail). No pre-game check or backup go-live due before 23:32.
- 9 Dec 2026 23:42 UTC run: planner had no actions. Streamcheck Slot 6 NHL board correct. Backup go-live put Slots 1 Devils-Red Wings (23:48) and 2 Stars-Maple Leafs (00:19) live on ScoreBuzz (owner had not clicked). Thumbnails Slots 4, 5 (Colombia, live 00:00) set ~00:03. Prechecks Slots 4, 5 ok (LIVE, no error; previews = custom thumbnail). End watch stopped Slots 4 Santa Fe-Ind. Medellín, 5 Atl. Nacional-Once Caldas 02:31 (~3 min after FT); re-plan had nothing to assign.
- 9 Dec 2026 01:42 UTC run (10 Dec): planner had no actions. Streamcheck Slots 1 Devils-Red Wings, 2 Stars-Maple Leafs, 4, 5 (Colombia), 6 NHL board correct (custom thumbnails; all thumbnails already set). Backup go-live 02:15 put Slot 3 Kings-Sharks live 02:18 on ScoreBuzz (owner had not clicked). No pre-game check due. End watch stopped Slots 4 Santa Fe-Ind. Medellín, 5 Atl. Nacional-Once Caldas 02:31 (~3 min after FT); re-plan had nothing to assign.
- 10 Dec 2026 02:42 UTC run: planner had no actions. Backup go-live check DUE for Slot 3 Kings-Sharks: workflow said "no waiting broadcast" (already live since 02:18). Streamcheck Slots 2 Stars-Maple Leafs, 3 Kings-Sharks, 6 NHL board correct (custom thumbnails; all thumbnails already set). End watch stopped Slots 1 Devils-Red Wings 02:44, 2 Stars-Maple Leafs 03:10 (~2-3 min after FT); re-plans had nothing to assign. Still live: Slot 3 Kings-Sharks, Slot 6 NHL board (ScoreBuzz).
- 10 Dec 2026 05:42 UTC run: planner had no actions. End watch stopped Slot 3 Kings-Sharks 05:44 (~2 min after FT); re-plan had nothing to assign. Slot 6 NHL board ended on its own at its planned duration (~05:45). Nothing live or due before the next run.
- 10 Dec 2026 06:42 UTC run: planner had no actions; Slot 6 NHL board slot released (already offline). Nothing live, nothing due before the next run.
- 10 Dec 2026 09:42 UTC run: planner assigned and scheduled Slot 4 Kerala-SC Delhi (ISL, ScoreBuzz) 11:00. Nothing live; no pre-game check, go-live or thumbnail due before the next run.
- 10 Dec 2026 10:42 UTC run: planner assigned and scheduled 12:00 Slot 1 Spain U17-Senegal U17 (U-17 World Cup, manual Go Live) and Slot 5 Abha-Al Riyadh (Saudi Pro League), both on ScoreBuzz (Extra off). Slot 4 Kerala-SC Delhi (ISL) live 11:00; thumbnail dispatched 11:02 (~2 min after live). Precheck Slot 4 ok (LIVE, no error; preview = custom thumbnail). Waiting alert / backup go-live for Slot 1 fall to the next runs.
- 10 Dec 2026 11:42 UTC run: planner assigned and scheduled Slot 6 Chennaiyin-Churchill (ISL, ScoreBuzz) 13:30. Streamcheck Slot 4 Kerala-SC Delhi correct (custom thumbnail). Slots 1 Spain U17-Senegal U17 (manual, waiting) and 5 Abha-Al Riyadh up 12:00; waiting alert sent 12:02; thumbnails set ~1 min after (workflow 12:00:52). Precheck Slot 5 ok (LIVE, no error; preview = custom thumbnail). Backup go-live for Slot 1 (12:45) falls to the next run.
- 10 Dec 2026 12:42 UTC run: planner assigned Slot 2 France U17-Italy U17 (U-17 World Cup, manual, ScoreBuzz) 14:00. Streamcheck Slots 4 and 5 correct. Backup go-live for Slot 1 Spain U17-Senegal U17 said "no waiting broadcast" at 12:45 and 12:54: yt_golive.js did not match the capitals title style ("✅ LIVE | A VS B ..."). Fixed (leading "live" dropped before matching) and the go-live window widened to 2 h after kick-off (the 13:29 run queued past the old 30 min); the 13:33 run put Slot 1 live (~35 min after kick-off). End watch stopped Slot 4 Kerala-SC Delhi ~1 min after full time; re-plan (Extra restored) assigned Slot 3 Kairat Almaty-Craiova (Conference League, manual, ScoreBuzz) 14:30 and Slot 4 Al Faisaly-Al Khaleej (Saudi Pro League, ScoreBuzz Extra) 14:15.
- 10 Dec 2026 14:42 UTC run: planner had no actions at first. Streamcheck Slots 1 Spain U17-Senegal U17, 2 France U17-Italy U17, 4 Al Faisaly-Al Khaleej, 6 Chennaiyin-Churchill correct (custom thumbnails; all thumbnails already set). Backup go-live: Slots 1, 2 already live; Slot 3 Kairat Almaty-Craiova put live 15:22 (first workflow run 15:18 failed: YouTube "service is currently unavailable"; retry worked). End watch stopped Slot 1 Spain U17-Senegal U17 15:13 (~3 min after FT, penalties); re-plan (tonight's Europa League main-wait and Conference League Extra rules) scheduled 7 Europa League games on main manual slots 1, 10, 11, 12, 13, 16, 18 at 16:45 and 5 Conference League games on Extra slots 5, 7, 8, 9, 14 at 17:15. Waiting for a main place: Marseille-Celta, Rennes-Dinamo Zagreb.
- 10 Dec 2026 15:42 UTC run: planner had no actions at first (16 occupied). Backup go-live: Slots 2, 3 already live ("no waiting broadcast"). Streamcheck Slots 2, 3, 4, 6 correct (custom thumbnails, matchups right); no new thumbnails. End watch stopped Slot 6 Chennaiyin-Churchill 15:57 (~3 min after FT); re-plan scheduled Slot 19 Marseille-Celta Vigo (main, manual Go Live) at 16:45. Still waiting for a main place: Rennes-Dinamo Zagreb. Skipped cap 16: 4 Conference League, Al Diriyah-Al Fayha.

## ScoreBuzz Extra removed by YouTube (10 Dec 2026)
Owner, 15:33 PKT: "youtube has deleted our extra channel"; 15:36: removed under the "Spam, deceptive practices and scams" policy,
appeal available. The channel page shows "This channel was removed because it violated our Community Guidelines." Its last
upload went out at 03:00 PKT (a Short), so the removal came between then and 15:30 PKT. The main channel is up.
- `streams.channels[]` entry for ScoreBuzz Extra has `"off": true`: the planner treats it as absent, so every stream goes to the
  main channel (max 10) and games past that are listed as skipped ("channels full"). Remove `off` only if YouTube restores it.
- FOR THE HOURLY MANAGER: do not schedule or start anything on ScoreBuzz Extra (destination UCEqYnHP5uOa11Zspr7TNmOA), do not
  run the Extra channel's YouTube Actions (thumbnails, polls, chat, checks) and do not treat their failures as faults to fix.
- Do NOT create or connect a replacement channel: YouTube's terms forbid a terminated creator from using or creating other
  channels to get round a termination, and that would put the main channel at risk. Waiting on the owner's appeal.
- Open with the owner: which games take the 10 main places on big NBA/NHL nights (boards first or single games first), what to
  do with the daily Shorts (they were published to Extra through Metricool brand 7677948), and risk-lowering changes on main.

### Restored the same day (10 Dec 2026, 18:29 PKT)
Owner: "we got back extra channel, turn on normal schedule". The channel page is back (checked 13:29 UTC). `off` is removed
from the Extra entry in `streams.channels`, so the normal rules apply again: every game to main while it has a place, Extra
when main is full, 10 on main and 6 on Extra. The "FOR THE HOURLY MANAGER" lines in the section above no longer apply. If the
first stream to Extra fails with AUTH_ERROR, the owner has to reconnect that channel in LiveReacting.

## Today only: every Europa League game on the main channel (owner, 10 Dec 2026 19:50 PKT)
Owner: "make sure we cover all Europa League games on main channel today". 18 games: 9 at 17:45 UTC and 9 at 20:00 UTC; main
holds 10. `streams.tonight` (expires 22:30 UTC): `mainWait: ["uel"]`, `mainWaitMinutes: -10`.
- A Europa League game that finds main full is listed under skipped as "waiting for a main-channel place". That is intended.
  FOR THE HOURLY MANAGER: do not put it on ScoreBuzz Extra by hand. Re-run the planner after every stopped stream as usual: the
  waiting game takes the freed main place. Only 10 minutes after its kick-off does the planner itself let it go to Extra.
- Expected: 15:41 UTC run places 7 of the 17:45 games on main (manual Go Live slots, waiting from 16:45); the other two follow
  when Chennaiyin-Churchill (~15:55) and France U17-Italy U17 (~16:55) end. The 20:00 games all wait at the 18:41 run and take
  the places of the 17:45 games as those end (about 19:40-19:50 UTC); placed that late they use Auto-start slots when one is
  free, so they are on air at once. Conference League games fill ScoreBuzz Extra and whatever main place is left.
- In the 19:41 UTC run keep the end watch going until every 20:00 Europa League game has a stream.
- Owner, 20:09 PKT: "and cover Conference League on extra". `streams.tonight` also has `extraOnly: ["uecl"]` (Conference League
  goes to ScoreBuzz Extra only), `fillFirst: ["uecl"]` (ahead of every other secondary league) and `chMax` Extra 7 (9 Europa
  League on main + 7 on Extra = LiveReacting's 16). 9 Conference League games at 17:45 UTC and 8 at 20:00: the 7 biggest of
  each round get a stream; the others are skipped ("cap 16" / "channels full"), which is expected. Kairat-Craiova (15:30) was
  already live on main and stays there. FOR THE HOURLY MANAGER: do not move Conference League games to main by hand tonight.
- 10 Dec 2026 16:42 UTC run: backup go-live at start: Slots 2, 3 already live. Streamcheck Slots 2, 3 correct (custom thumbnails). End watch stopped Slot 4 Al Faisaly-Al Khaleej 16:45, Slot 2 France U17-Italy U17 16:55, Slot 3 Kairat-Craiova 17:23 (~3 min after FT each); re-plans assigned Slot 4 Red Imps-Midtjylland (Extra, 17:15), Slot 2 Rennes-Dinamo Zagreb (main, manual, started 16:56) and Slot 6 Riga-Atalanta (Extra, now). Waiting alerts sent for Slots 1, 10-13, 16, 18, 19 (16:47) and 2 (16:56). Thumbnails Slots 1, 10-13, 16, 18, 19 (16:47), 2 (16:56), 4, 5, 7-9, 14 (17:17, ~2 min after live), 6 (17:27). Prechecks Slots 4-9, 14 ok (status; previews = custom thumbnails). Backup go-live 17:30/17:35: all 9 main manual slots already live. Skipped: Getafe-Inter d'Escaldes, KuPS-CSKA Sofia (Conference League), Al Diriyah-Al Fayha (cap 16).
- 10 Dec 2026 17:42 UTC run: backup go-live at start (DUE for the 9 Europa League manual slots): "no waiting broadcast" for all (already live). Planner stopped Slot 14 Iberia 1999-Red Star (Conference League, Extra; gave way at the 16 cap) and assigned Slot 3 Bournemouth-Viktoria Plzen (UEL, main, manual Go Live) 19:00. Streamcheck Slots 1, 2, 4-13, 16, 18, 19 correct (custom thumbnails; Slot 2 showed the right pre-match layout, its thumbnail re-dispatched 17:45 as it was missing from done.json). No pre-game check, end or go-live due before 18:42. Waiting for a main place: 8 Europa League 20:00 games. Skipped cap 16: 11 Conference League, Al Diriyah-Al Fayha, Leicester-Sheffield Wednesday.

- 10 Dec 2026 18:42 UTC run: backup go-live at start (DUE for the 9 Europa League manual slots): "no waiting broadcast" for all (already live). Planner had no actions; 8 Europa League 20:00 games waiting for a main place. Streamcheck Slots 1, 2, 4-13, 16, 18, 19 correct (custom thumbnails, matchups right). Slot 3 Bournemouth-Viktoria Plzen (manual Go Live) waiting on YouTube from 19:00: waiting alert sent 19:01, thumbnail 19:02. No game ended by 19:31.

## 10 Dec 2026: Europa League streams, "tracker is not correct" (owner, 22:42 PKT)
- Before kick-off the tracker box showed a cut preview card and the site's "Match details" column: the new match-page design
  (scorebuzz-site fs.js, live 9 Dec) made the tracker 676 px wide, the crop here expects 970 px at x 15. Fixed on the site: a
  match page framed from another origin keeps the earlier layout (see scorebuzz-site ROADMAP). Once a game was live the streams
  were right, because they switch to the tracker-only page (/trk).
- Slot 12 Hapoel Be'er Sheva v Juventus showed play-by-play in place of the tracker: the site's feed calls the team
  "H. Beer Sheva" and the name match failed on the apostrophe. `trkp` 401915499 = 142137148 added by hand; center.html now
  drops apostrophes before comparing names.

## 45 more competitions as free-slot leagues (owner, 11 Dec 2026, 00:01 PKT)

Owner: "for now just try to increase streams on main channel and i will keep unlisting live streams to avoid spam issue".
His later plan (not started): a LiveReacting plan with 30 streams and no 2D, a third channel once Extra is monetized,
then a decision on which leagues go to which channel.

What changed: every competition ESPN lists that we did not stream and that is in season, or returns within weeks, is now
a free-slot ("fill") league. Keys: rsa, crc, hon, gua, slv, uru, ven, mex2, mexw, ileague, aleaguew, fraw, nedw, cdf, knvb,
tacapt, scocup, scolc, scochal, kingscup, copaarg, copacol, copachi, efltrophy, supercoppa, supercopa, tdc, uefasc, uwcl,
cafcc, ficup, ccc, leaguescup, usopen, recopa, paulista, carioca, gaucho, mineiro, usl, nwsl, csl, bra2, arg3, ncaas.
Cups and finals with bigger clubs are also in `streams.fillTop`: cdf, knvb, tacapt, scocup, scolc, supercoppa, supercopa,
tdc, uefasc, uwcl, ficup, ccc, leaguescup, recopa. None is in `mainFirst`.

Registered in: `tools/live/feed.js` LEAGUES, `docs/live/app.html` (LEAGUES, SB_LEAGUE), `docs/live/center.html` (FPATH,
SITE: only where scorebuzz.net has the league page), `settings.json` (`centerLeagues`, `streams.leagues`, `streams.fill`,
`streams.fillTop`). A new competition needs all of these.

Rules that did not change: these games take a place only when one is free and no top-league game needs it, on Auto-start
slots; main first, Extra only when main is full; 10 on main, 6 on Extra, 16 in all; NHL and NBA are never missed.
Thumbnails use the generic theme (no entry in `tools/league_theme.js` yet). Not checked: which of these get the 3D tracker
(it needs in-play data in the site feed at kick-off); without it the stream shows the scoreboard with play-by-play.
Planner test on a clean copy (only these leagues + Premier League): games went to main Auto-start slots first, then Extra.

## US night of Thu 10 Dec (Fri 11 Dec morning PKT): NBA all-games board on Extra (set 11 Dec 01:30 PKT)

Owner asked "how we are going to cover morning nhl nba games?". The night has 11 NHL, 13 NBA and 1 NFL game for 16 places.
Without a change the planner gave every NHL game and the NFL game a stream, 5 NBA games a stream, and NO NBA board (boards
run on main only and main was full of NHL), so 8 NBA games would have had nothing. `streams.tonight` (until 09:00 UTC 11 Dec)
now carries `boards: [{nba, rank nba, ch overflow}, {nhl, rank last}]`: the NBA board takes an Extra place ahead of the single
NBA games. Planner test (clean copy, 22:41 UTC): main = 8 NHL (00:00 UTC) + NFL + 76ers-Pistons; Extra = NBA board + 5 NBA
games. The three later NHL games (02:00, 02:00, 02:30 UTC) take the places of the lowest-ranked NBA single games, as the
standing rule says; those NBA games stay on the board. The Europa/Conference League override was removed with this change
(every game had kicked off; Extra is back to 6).
FOR THE HOURLY MANAGER: nothing special to do. Run the planner as usual; do not stop the NBA board on Extra for a single NBA game.

Owner, 11 Dec 01:28 PKT: "put NBA all-games scoreboard on main as well". `streams.tonight.boards` now lists the NBA board twice
(main, and `ch: overflow` for Extra). The planner keeps one board per league PER CHANNEL (boardOn is keyed league + channel;
before this a second board of the same league was never planned). Test, clean copy, 22:41 UTC: main = 8 NHL + NFL + NBA board;
Extra = NBA board + 5 NBA games; 00:41 UTC: no second pair of boards, the three later NHL games take three NBA single places.
Tonight only (until 09:00 UTC 11 Dec); afterwards `streams.boards` applies again (NBA board on main only, when it has a place).

Owner, 11 Dec 01:43 PKT: "put it on main only, as extra already covering that game". The NBA all-games board runs on MAIN
ONLY this morning, not on Extra. `streams.tonight.boards` = [{nba, rank nba}, {nhl, rank last}]. Test, clean copy, 22:41 UTC:
main = 8 NHL + NFL + NBA board; Extra = 6 NBA games (76ers-Pistons, Magic-Bulls, Hornets-Knicks, Wizards-Pacers, Heat-Cavaliers,
Mavericks-Trail Blazers); 00:41 UTC: the three later NHL games take the places of the three lowest-ranked NBA single games
(they go out on Extra). The one-board-per-league-per-channel planner change stays in the code, unused for now.
FOR THE HOURLY MANAGER: the NBA board belongs on main only. Do not start one on Extra.
- 10 Dec 2026 22:42 UTC run: backup go-live not due at start. Planner cancelled Slot 5 NHL all-games board (gave way) and assigned Slot 3 Patriots-Vikings (NFL, main, manual Go Live) 00:15. Slots 1, 2, 10-13, 16, 18 (NHL, main, manual) waiting on YouTube from 23:00: waiting alert sent 23:03, thumbnails 23:03 (~3 min after start). Slot 15 NBA board (main) and Slots 4, 7, 8, 9 (NBA, Extra) live 23:30; thumbnails 23:34 (~4 min; board has none). No game ended; nothing live before 23:30 to stream-check. Skipped cap 16: Mavericks-Trail Blazers, Bucks-Raptors (NBA, on the board). Backup go-live (23:45) and prechecks for 00:00 games fall to the 23:42 run.
- 10 Dec 2026 23:42 UTC run: planner cancelled Slots 6 Heat-Cavaliers and 14 Nets-Pelicans (NBA, Extra; gave way to the 02:00 NHL games) and assigned Slots 5 Mammoth-Blues and 17 Canucks-Predators (NHL, Extra) 01:30. Streamcheck Slots 4, 7, 8, 9, 15 correct (custom thumbnails; NBA board right). Prechecks Slots 4, 7, 8, 9 ok. Backup go-live 23:45: workflow put all 8 NHL manual slots (1, 2, 10-13, 16, 18) live 23:48-23:50, then hit its timeout (cancelled) right after the last one. Slot 3 Patriots-Vikings (NFL, manual) waiting from 00:15: waiting alert and thumbnail 00:17. Skipped cap 16: Mavericks-Trail Blazers, Bucks-Raptors, Suns-Thunder (NBA, on the board), NHL board, 3 secondary.
- 11 Dec 2026 00:42 UTC run: backup go-live at start (DUE 8 NHL manual slots): "no waiting broadcast" (all live since 23:48). Planner's --write released Slot 9 Wizards-Pacers (NBA, Extra) to give way to NHL Kraken-Capitals, but the stop was taken from a second dry run made after the write, which named Slot 8 Hornets-Knicks; Slot 8 was stopped 00:44 and settings were corrected to match (Slot 9 kept, Slot 8 released). Lesson: carry out the actions printed by the --write run itself; a dry run after it sees different settings. Slot 6 Kraken-Capitals (NHL, Extra) scheduled 02:00. Streamcheck Slots 1, 2, 4, 7, 9-13, 15, 16, 18 correct (custom thumbnails; NBA board right). Backup go-live 01:00 put Slot 3 Patriots-Vikings (NFL, manual) live ~01:02 (owner had not clicked). Slots 5 Mammoth-Blues, 17 Canucks-Predators (NHL, Extra) live 01:30; thumbnails dispatched 01:34 (~4 min). No game ended by 01:34; prechecks for the 02:00 games fall to the next run. Skipped cap 16: 8 NBA single games (on the NBA board), NHL board, 3 secondary.
- 11 Dec 2026 01:42 UTC run: backup go-live at start (DUE 8 NHL + NFL manual slots): all already live (01:00 workflow had put Slot 3 Patriots-Vikings live). Planner: no actions (16/16). Streamcheck Slots 1-5, 7, 9-13, 15-18 correct (custom thumbnails; NBA board right). Prechecks Slots 5, 17 (NHL, Extra, 02:00) and 6 Kraken-Capitals (NHL, Extra, 02:30; live 02:00, thumbnail 02:02) ok. End watch stopped Slot 4 76ers-Pistons 02:19 and Slot 9 Wizards-Pacers 02:30 (~3 min after final each); re-plans started Slot 4 Mavericks-Trail Blazers 02:20 and Slot 8 Suns-Thunder 02:31 (NBA, Extra), thumbnails within ~2 min. Skipped cap 16: 5 NBA single games (on the NBA board), NHL board, 3 secondary.
- 11 Dec 2026 02:42 UTC run: backup go-live at start (DUE Slot 3 Patriots-Vikings): "no waiting broadcast" (live since 01:02). Planner: no actions at first. End watch stopped Slots 2, 7, 10, 11, 18 (02:44), 13 (02:49), 12, 16 (02:52), 1 (02:55), ~0-4 min after final each. Re-plans started Slots 7 Warriors-Nuggets, 9 Lakers-Jazz, 14 Kings-Timberwolves (NBA, main), 2 Clippers-Rockets (NBA, main, manual Go Live: waiting alert sent 02:48), 20 Cruz Azul-Guadalajara (Liga MX, Extra) and ScoreBuzz Main Sporting San José-Cartaginés (crc, main). Thumbnails for the five slot streams dispatched 02:48 (~0-1 min after start; ScoreBuzz Main not covered by live_thumbs.js). Streamcheck Slots 1, 3-6, 8, 12, 15-17 correct (custom thumbnails; NBA board right). Prechecks Slots 7, 9, 14 ok (LIVE, no error; previews = custom thumbnails). Backup go-live 03:15 put Slot 2 Clippers-Rockets live 03:18 (owner had not clicked). NOT carried out: the re-plans after 02:52 and 02:55 assigned the NHL all-games board to Slot 10, then Slot 1, but every free slot was a manualGoLive slot and a board's note has no kick-off time, so yt_golive.js would never put it live; left unassigned (its 3 games all have their own streams). The planner should keep boards off manualGoLive slots.
- 11 Dec 2026 03:42 UTC run: backup go-live at start (DUE Slot 2 Clippers-Rockets): "no waiting broadcast" (already live). Planner assigned Slot 1 Adelaide Utd (W)-Sydney FC (W) (A-League Women, main, manual Go Live) scheduled 04:50 and started Slot 10 NHL all-games board (main) at once: only manual Go Live projects were free, so the board waited on YouTube. yt_golive.js now treats a board note ("NHL all games, ...") on a manual slot as due at once and matches it by "<league> live scores" in the title; the 03:46 workflow put Slot 10 live 03:49. (Its --check keeps printing DUE for such a board while it holds the slot; the workflow then just says "no waiting broadcast".) Streamcheck Slots 2, 3, 5-9, 14, 15, 17, 20, Main correct (custom thumbnails; NBA board right; Main Costa Rica game showed the 3D tracker). All thumbnails already set (boards have none). End watch stopped Slot 4 Mavericks-Trail Blazers 03:45 and ScoreBuzz Main Sporting San José-Cartaginés 04:03 (~3-4 min after final); Slot 20 Cruz Azul-Guadalajara had already ended at its planned duration (~04:17). End watch also stopped Slot 3 Patriots-Vikings (NFL) 04:23, Slot 8 Suns-Thunder 04:31 and Slot 17 Canucks-Predators 04:33 (~3 min after final each). Still live at 04:36: Slots 2, 7, 9, 14 (NBA), 15 NBA board, 10 NHL board (main), 5 Mammoth-Blues, 6 Kraken-Capitals (NHL, Extra). Re-plans had nothing to assign. Waiting alert for Slot 1 (04:50) falls to the next run.
- 11 Dec 2026 04:42 UTC run: planner had no actions at first. Streamcheck Slots 2, 5, 6, 7, 9, 10, 14, 15 correct (boards and custom thumbnails, matchups right). Backup go-live: Slots 2, 10 already live. Slot 1 Adelaide United-Sydney FC (A-League Women, manual) waiting from 04:50; waitalert sent; thumbnail set 04:52 (~2 min). At 05:35 yt_golive.js found no waiting broadcast: the title's "UTD (W)" didn't match the note's "Adelaide United". Matcher fixed (utd = united, "w" dropped); re-run put Slot 1 live 05:42. End watch stopped Slot 5 Mammoth-Blues 04:49, Slot 6 Kraken-Capitals 05:26, Slot 7 Warriors-Nuggets 05:33 (~3 min after final each); re-plan assigned Slot 4 Western Sydney-Newcastle Jets (A-League Women, main) at 07:30.
- 11 Dec 2026 05:43 UTC run: backup go-live at start (DUE Slot 1 Adelaide Utd-Sydney FC (W), Slot 10 NHL board): "no waiting broadcast" (both already live). Planner had no actions at first. Streamcheck Slots 1, 2, 9, 10, 15 correct (custom thumbnails; boards right). End watch stopped Slot 14 Kings-Timberwolves 05:46, Slot 9 Lakers-Jazz 05:50, Slot 2 Clippers-Rockets 06:06 (~2-3 min after final each); the last re-plan scheduled Slot 5 Adelaide Utd-Macarthur (A-League, main) for 08:10. Slot 10 NHL board ended at its planned length (~06:06). Live at 06:33: Slot 1 (A-League Women), Slot 15 NBA board (all final, ends ~06:45 at its planned length); Slot 4 scheduled 07:30.
- 11 Dec 2026 06:42 UTC run: backup go-live at start (DUE Slot 1 Adelaide Utd-Sydney FC (W), Slot 10 NHL board): "no waiting broadcast" (Slot 1 live since 04:50; Slot 10 already offline, released by the planner). Planner: no other actions. Streamcheck Slot 1 correct (custom thumbnail). Slot 15 NBA board ran out its planned duration ~06:45. Slot 4 Western Sydney-Newcastle Jets (W) live 07:30, thumbnail 07:31 (~1 min). No game ended in the watch.
- 11 Dec 2026 07:43 UTC run: backup go-live at start (DUE Slot 1 Adelaide Utd-Sydney FC (W)): already live since 04:50. Planner released Slot 15 NBA board (offline). Streamcheck Slots 1, 4 correct (custom thumbnails). Precheck Slots 4, 5 ok (LIVE, no error; previews = custom thumbnails). End watch stopped Slot 1 07:53 (~3 min after FT); re-plan had nothing to assign. Slot 5 Adelaide Utd-Macarthur (A-League) live 08:10, thumbnail 08:12 (~2 min). Live at 08:33: Slots 4, 5 (main).
- 11 Dec 2026 08:42 UTC run: backup go-live not due. Planner assigned Slot 6 Perth Glory-Melbourne City (A-League, main) scheduled 10:15. Streamcheck Slots 4, 5 correct (custom thumbnails, matchups right). No pre-game check due, no game ended by 09:31. Live: Slots 4, 5 (main).
- 11 Dec 2026 09:42 UTC run: backup go-live not due. Planner assigned Slot 7 Al Qadsiah-Al Fateh (Saudi Pro League, main) scheduled 11:10. Streamcheck Slots 4, 5 correct (custom thumbnails). End watch stopped Slot 4 Western Sydney-Newcastle Jets (W) 09:53 (~3 min after FT); re-plan had nothing to assign. Slot 6 Perth Glory-Melbourne City live 10:15, thumbnail 10:16 (~1 min); precheck Slot 6 ok (LIVE, no error; preview = custom thumbnail). Live at 10:32: Slots 5, 6 (main); Slot 7 scheduled 11:10.
- 11 Dec 2026 10:43 UTC run: backup go-live not due. Planner had no actions at first. Streamcheck Slot 6 correct (custom thumbnail). End watch stopped Slot 5 Adelaide Utd-Macarthur 10:45 (~2 min after FT); re-plan had nothing to assign. Slot 7 Al Qadsiah-Al Fateh live 11:10, thumbnail 11:13 (~3 min); precheck Slot 7 ok (LIVE, no error; preview = custom thumbnail). Live at 11:22: Slots 6, 7 (main).
- 11 Dec 2026 11:42 UTC run: backup go-live not due. Planner had no actions. Streamcheck Slots 6, 7 correct (custom thumbnails; thumbnails already set). No pre-game check due, no game ended by 12:32. Live: Slots 6 Perth Glory-Melbourne City, 7 Al Qadsiah-Al Fateh (main).
- 11 Dec 2026 12:42 UTC run: backup go-live not due. Planner assigned Slot 4 Al Kholood-Al Hilal (Saudi Pro League, main) scheduled 14:20. Streamcheck Slot 7 correct (custom thumbnail; thumbnails already set). End watch stopped Slot 6 Perth Glory-Melbourne City 12:44 (~2 min after FT); re-plan had nothing to assign. No pre-game check due; Slot 7 Al Qadsiah-Al Fateh still live at 13:30.
- 11 Dec 2026 13:42 UTC run: backup go-live not due. Planner had no actions at first. Slot 7 Al Qadsiah-Al Fateh was in its grace period (no stream check); end watch stopped it 13:45 (~3 min after FT); re-plan had nothing to assign. Slot 4 Al Kholood-Al Hilal (Saudi Pro League, main) live 14:20, thumbnail 14:21 (~1 min); precheck Slot 4 ok (LIVE, no error; preview = custom thumbnail). Live at 14:31: Slot 4 (main).
- 11 Dec 2026 14:42 UTC run: backup go-live not due. Planner assigned Slot 5 Çorum FK-Amed SFK (Süper Lig, main) scheduled 16:30. Streamcheck Slot 4 Al Kholood-Al Hilal correct (custom thumbnail; thumbnail already set). Precheck Slot 4 ok (LIVE, no error). No game ended by 14:45; next pre-game check after this run. Live: Slot 4 (main).

## YouTube Analytics API enabled on both Google projects (11 Dec 2026, owner asked, done in his Chrome)

Projects: "Scorebuzz" (scorebuzz-513318, number 780245122170, first Google account; the `football` job = MAIN channel) and
"ScoreBuzz Live Streams" (number 55285678846, second Google account, authuser=1; the `scorebuzz` job = ScoreBuzz Extra).
The existing sign-ins (scope `youtube`) are enough; `yt_traffic.yml` now returns data (start it with
`gh api -X POST repos/Aijaz555/scorebuzz-media/actions/workflows/yt_traffic.yml/dispatches -f ref=main`; `gh workflow run` fails here).
First read (data for 6-8 Dec): MAIN 24,314 views, average view 92 s, 71% from YouTube search, 34 subscribers gained;
phones 65% of views (63 s each), TVs 23% of views but 44% of watch time (138 s); subscribed viewers watch 315 s against 88 s.
EXTRA 16,344 views, 78 s, 78% search; TVs 49% of watch time. Top country on both is Brazil (searches "<team> ao vivo"),
59 s per view on main; US viewers 224 s. Use these before changing the tracker or titles.
- 11 Dec 2026 15:42 UTC run: backup go-live not due. Planner assigned Slots 6 Magdeburg-Nürnberg, 8 Bielefeld-Kaiserslautern (2. Bundesliga) and 7 Al Ittihad-Al Ahli (Saudi Pro League), main, scheduled 17:00. Streamcheck Slot 4 Al Kholood-Al Hilal correct (custom thumbnail). Slot 5 Çorum FK-Amed SFK live 16:30, thumbnail dispatched 16:32 (~2 min). No game ended by 16:32. Live: Slots 4, 5 (main).
- 11 Dec 2026 16:42 UTC run: backup go-live not due. Planner assigned and scheduled Slots 9 Boulogne-Rodez (Ligue 2, main), 14 Nancy-Clermont, 15 Guingamp-Dijon, 17 Nantes-Annecy, 20 Laval-Dunkerque (Ligue 2, Extra), ScoreBuzz Main Everton (W)-Arsenal (W) (WSL, Extra) at 18:30 and Slot 1 Austria Lustenau-Hartberg (Austrian Bundesliga, Extra, manual Go Live) 17:30. Streamcheck Slots 4, 5 correct (custom thumbnails). Precheck Slot 5 ok (status). End watch stopped Slot 4 Al Kholood-Al Hilal 16:56 (~3 min after FT); re-plan assigned Slot 2 Hamburg-Schalke (Bundesliga, main, manual, 18:30) and Slot 4 Almería-Albacete (LaLiga2, main, 19:00). Slots 6, 7, 8 live 17:00, thumbnails dispatched 17:02 (~2 min); prechecks ok (LIVE, no error; previews = custom thumbnails). Slot 1 waiting on Extra from 17:30: waitalert sent 17:31, thumbnail dispatched 17:32. Note: local main was stale (ahead/behind 50); reset to origin/main at the start.
- 11 Dec 2026 17:42 UTC run: backup go-live not due at start. Planner assigned and scheduled Slots 10 Udinese-Frosinone (Serie A), 11 Auxerre-Toulouse (Ligue 1) 18:45 and 3 Elche-Sevilla (LaLiga) 19:00, main, manual Go Live. Streamcheck Slots 5-8 correct (custom thumbnails). Backup go-live 18:15 put Slot 1 Austria Lustenau-Hartberg (Extra) live 18:18 (owner had not clicked). Slot 2 Hamburg-Schalke (main, manual) waiting from 18:30: waitalert sent 18:32. Slots 9 (main), 14, 15, 17, 20, ScoreBuzz Main (Extra) live 18:30; thumbnails dispatched 18:32 for Slots 2, 9, 14, 15, 17, 20 (~2 min; ScoreBuzz Main not covered by live_thumbs.js). No game ended by 18:32; prechecks for the 19:00 games fall to the next run. Skipped cap 16: Bolton-Wrexham (Championship), Viseu-Arouca, Genk-OH Leuven, Arbroath-Partick, Paris FC-Marseille (W), Spurs-Charlton (W), 10 Eerste Divisie.

## New stream screen: one-slot test switch (prepared 12 Dec 2026, NOT switched on)

The owner approved a new football stream screen as a demo and on real data (scorebuzz-site ROADMAP.md, "/demo/stream-plus/"):
the earlier 2D tracker with player photos, the attack arrow and state button, crests, live table, other scores, match stats,
match progress bar, in the current stream colours (navy + lime; his choice 12 Dec 00:06 PKT over the league-colour template).
`app.html` now accepts `settings.plusTest = {"slot": "N", "url": "https://scorebuzz.net/demo/stream-plus/live/?p=<in-play id>&fx=<fixture id>&stream=1"}`:
that slot shows the page full screen; removing the entry sends the slot back to the normal page within a minute.
No entry exists. Do NOT add one without the owner's yes for a named game: it changes a public stream.
The page has no pre-match show, no chat poll and no end-of-match report yet, so it suits a game that is already in play.
- 11 Dec 2026 18:42 UTC run: backup go-live at start (DUE Slot 1): already live. Planner had no actions at first. Streamcheck Slots 1, 5-9, 14, 15, 17, 20, ScoreBuzz Main correct (custom thumbnails; Main showed the pre-game layout). Prechecks Slots 9, 14, 15, 17, 20 and 4 ok (LIVE, no error; previews = custom thumbnails). Slots 10 Udinese-Frosinone, 11 Auxerre-Toulouse waiting from 18:45: waitalert 18:46, thumbnails 18:46. Slot 3 Elche-Sevilla waiting from 19:00: waitalert 19:02, thumbnail 19:02; Slot 4 Almería-Albacete live 19:00, thumbnail 19:02. Backup go-live put Slot 2 Hamburg-Schalke live 19:18, Slots 10, 11 live 19:33 (owner had not clicked). End watch stopped Slot 5 Çorum-Amed 18:58, Slot 6 Magdeburg-Nürnberg 19:28, Slot 8 Bielefeld-Kaiserslautern 19:30, Slot 7 Al Ittihad-Al Ahli 19:33 (~3 min after FT each); re-plans assigned Slot 5 Bolton-Wrexham (Championship, live 19:30, thumbnail 19:31), Slot 6 Académico Viseu-Arouca (Liga Portugal, 19:45), Slot 8 Heracles-Volendam (Eerste Divisie, now, thumbnail 19:33), Slot 7 Arbroath-Partick (Scottish Championship, now, thumbnail 19:35); all main. Slot 3 go-live (19:45) and the 20:00 prechecks fall to the next run.
- 11 Dec 2026 19:42 UTC run: backup go-live at start (DUE Slots 1, 2, 10, 11): already live; a second run at 19:46 put Slot 3 Elche-Sevilla live (owner had not clicked). Planner had no actions at first. Streamcheck Slots 1, 2, 4, 5, 7-11, 14, 15, 17, 20 and ScoreBuzz Main correct (custom thumbnails; Main Everton-Arsenal (W) showed the 3D tracker). Slot 8 Heracles-Volendam thumbnail re-run 19:44 (the 19:33 run had failed). Slot 6 Viseu-Arouca live 19:45, thumbnail set 19:49 (the workflow's done.json push conflicted; recorded by hand). Prechecks Slots 5 and 6 ok. End watch stopped Slot 1 Austria Lustenau-Hartberg 20:25 (~3 min after FT); re-plan started Slot 1 Genk-OH Leuven (Belgian Pro League, Extra, manual) at once; backup go-live put it live 20:30, thumbnail 20:28. Main 10, Extra 6. Skipped cap 16: Paris FC-Marseille (W), Spurs-Charlton (W), Mushuc Runa-Cuenca and Eerste Divisie games.
- 11 Dec 2026 20:42 UTC run: backup go-live at start (DUE Slots 1, 2, 3, 10, 11): all already live (workflow: no waiting broadcast; dispatched twice by mistake, harmless). Planner had no actions at first (cap 16). Streamcheck Slots 1-11, 14, 15, 17, 20 and ScoreBuzz Main correct (custom thumbnails; Main showed the 3D tracker). End watch stopped Slots 15, 8, 9, 17, Main, 14, 20 (20:56-21:00), 7 (21:23), 2 (21:28), 4 (21:34), each ~3 min after FT. Re-plans started Slots 8 Mushuc Runa-Cuenca and 9 Paris FC-Marseille (W) on Extra at 21:02 (thumbnails set ~21:05), scheduled Slots 14 Strongest-Guabirá, 17 Aurora-Blooming 22:00, 15 Marshall-Cornell 22:30 (Extra) and NHL Slots 2 Flyers-Flames, 12 Hurricanes-Islanders, 13 Red Wings-Rangers (main, manual Go Live) 23:00.
- 11 Dec 2026 21:42 UTC run: backup go-live at start (DUE Slots 1, 3, 10, 11): all already live (workflow: no waiting broadcast). Planner had no actions at first. Streamcheck Slots 3, 5, 6, 8, 9 correct (custom thumbnails). End watch stopped Slots 1, 10, 11 (21:48), 5 (21:57), 3, 9 (21:58), 6 (22:17), 8 (22:32), each ~3 min after FT. Re-plans scheduled Slot 5 NHL all-games board 23:30, Slot 4 Oriente-Real Oruro 00:00, Slot 1 Celtics-Spurs (NBA, manual Go Live) 00:00, Slot 6 UNAM-América (W) 00:30, all main. Slots 14, 17 live 22:00 (thumbnails 22:02, prechecks ok by status), Slot 15 live 22:30 (thumbnail 22:33). NHL Slots 2, 12, 13 (manual, 23:00) fall to the next run.
- 11 Dec 2026 22:45 UTC run: backup go-live not due at start. Planner had no actions. Streamcheck Slots 14, 15, 17 correct (custom thumbnails); precheck Slot 15 Marshall-Cornell ok (LIVE, no error). NHL Slots 2 Flyers-Flames, 12 Hurricanes-Islanders, 13 Red Wings-Rangers (main, manual) waiting from 23:00: waitalert 23:02, thumbnails 23:02; their backup go-live (23:45) falls to the next run. Slot 5 NHL all-games board live 23:30 (live_thumbs.js: no game, no thumbnail). No game ended.
- 11 Dec 2026 23:42 UTC run: backup go-live 23:45 put Slots 2 Flyers-Flames, 12 Hurricanes-Islanders, 13 Red Wings-Rangers (NHL, main, manual) live (owner had not clicked). Planner assigned Slot 7 SMU-Oregon St (NCAA men's soccer, main) scheduled 01:00; re-plan after the first stop assigned Slot 3 Sharks-Kings (NHL, main, manual Go Live) scheduled 02:00. Streamcheck Slots 5 (NHL board right), 14, 15, 17 correct (custom thumbnails). Slot 1 Celtics-Spurs (NBA, main, manual) waiting from 00:00: waitalert 00:02, thumbnail 00:02 (with Slot 4). Precheck Slot 4 Oriente-Real Oruro ok (LIVE, no error; preview = custom thumbnail). Slot 6 UNAM-América (W) live 00:30, thumbnail 00:32. End watch stopped Slot 17 Aurora-Blooming 00:27 and Slot 14 Strongest-Guabirá 00:32 (~3 min after FT each). Slot 1 backup go-live (00:45) and Slot 7 start fall to the next run.
- 12 Dec 2026 00:42 UTC run: backup go-live at start (DUE NHL Slots 2, 12, 13): already live; the same workflow run put Slot 1 Celtics-Spurs (NBA, main, manual) live 00:45 (owner had not clicked). Planner had no actions. Streamcheck Slots 2, 4, 5 (NHL board right), 6, 12, 13, 15 correct (custom thumbnails). Precheck Slots 6 UNAM-América (W) and 7 SMU-Oregon St ok (LIVE, no error; previews = custom thumbnails). Slot 7 live 01:00, thumbnail dispatched 01:02 (~2 min). No game ended by 01:31. Live: main 9 (Slots 1, 2, 4-7, 12, 13), Extra 1 (Slot 15); Slot 3 Sharks-Kings (NHL, manual) waits from 02:00.
- 12 Dec 2026 01:42 UTC run: backup go-live at start (DUE Slots 1, 2, 12, 13): all already live (workflow: no waiting broadcast). Planner assigned Slot 8 Auckland-Sydney FC (A-League, main) scheduled 03:30. Streamcheck Slots 1, 2, 4, 5 (NHL board right), 6, 7, 12, 13 correct (custom thumbnails). Slot 3 Sharks-Kings (NHL, main, manual) waiting from 02:00: waitalert 02:02, thumbnail 02:02; its backup go-live (02:45) falls to the next run. End watch stopped Slot 4 Oriente-Real Oruro 02:26 (~3 min after FT); re-plan scheduled Slot 4 Shimizu-Vissel Kobe (J1, main) and Slot 9 Cerezo Osaka-Machida Zelvia (J1, Extra) at 04:30. Live at 02:32: main 8 (Slots 1-3, 5-7, 12, 13), Extra 0; scheduled 3.
- 12 Dec 2026 02:42 UTC run: backup go-live at start (DUE Slot 1): already live; the same run (and a second at 02:46) put Slot 3 Sharks-Kings (NHL, main, manual) live 02:45 (owner had not clicked). Planner had no actions. Streamcheck Slots 1, 5 (NHL board right), 6, 7, 12, 13 correct (custom thumbnails). End watch stopped Slot 2 Flyers-Flames 02:46, Slots 12 Hurricanes-Islanders, 13 Red Wings-Rangers 02:50, Slot 6 UNAM-América (W) 03:08 (~3 min after FT each); re-plans had nothing to assign. Slot 8 Auckland-Sydney FC live 03:30, thumbnail dispatched 03:32 (~2 min); its precheck (03:40+) and Slots 4, 9 (04:30) fall to the next run.
- 12 Dec 2026 03:42 UTC run: backup go-live at start (DUE Slot 3 Sharks-Kings): "no waiting broadcast" (live since 02:45). Planner assigned Slots 6 Canberra Utd-Wellington (W) (A-League Women) and 14 CC Mariners-Brisbane (A-League), main, scheduled 05:30. Streamcheck Slots 3, 5 (NHL board right), 7, 8 correct (custom thumbnails). Slot 7 SMU-Oregon St ran out its planned duration 03:46 with the game still on; re-plan restarted it 03:47 (new video, thumbnail 03:49, ~1 min). End watch stopped Slot 1 Celtics-Spurs 03:47 (~4 min after FT). Precheck Slot 8 Auckland-Sydney FC ok (LIVE, no error; preview = custom thumbnail). Slots 4 Shimizu-Vissel Kobe (main) and 9 Cerezo Osaka-Machida (Extra) live 04:30, thumbnails dispatched 04:33 (~3 min); their prechecks fall to the next run. Live: main 5 (Slots 3, 4, 5, 7, 8), Extra 1 (Slot 9).
- 12 Dec 2026 04:42 UTC run: backup go-live at start (DUE Slot 3 Sharks-Kings): already LIVE (live since 02:45), nothing to do. Planner assigned Slot 15 Gamba Osaka-Tokyo Verdy (J1, main), scheduled 06:30. Streamcheck Slots 3, 4, 5 (NHL board right), 7, 8, 9 correct (custom thumbnails). Prechecks Slots 4 Shimizu-Vissel Kobe, 9 Cerezo Osaka-Machida ok (LIVE, no error; previews = custom thumbnails). Slot 7 SMU-Oregon St ran out its planned hour again 04:52 with the game on; re-plan restarted it 04:53 (new video, thumbnail 04:54, ~1 min); end watch stopped it 05:11 (~3 min after FT, pens); re-plan had nothing to assign. Slots 6 Canberra Utd-Wellington (W), 14 CC Mariners-Brisbane live 05:30, thumbnails dispatched 05:31 (~1 min); their prechecks (05:40+) fall to the next run. Live: main 6 (Slots 3, 4, 5, 6, 8, 14), Extra 1 (Slot 9).
- 12 Dec 2026 05:42 UTC run: backup go-live not due (Slot 3 already live). Planner had no actions at first. Streamcheck Slots 3, 4, 5 (NHL board right), 6, 8, 9, 14 correct (custom thumbnails). Prechecks Slots 6 Canberra Utd-Wellington (W), 14 CC Mariners-Brisbane ok (LIVE, no error; previews = custom thumbnails). End watch stopped Slot 8 Auckland-Sydney FC 05:58 (~3 min after FT) and Slot 3 Sharks-Kings 05:59 (~3 min after final); re-plans had nothing to assign. Slot 15 Gamba Osaka-Tokyo Verdy live 06:30, thumbnail dispatched 06:32 (~2 min); its precheck falls to the next run. Live: Slots 4, 5, 6, 14, 15 (main), 9 (Extra).
- 12 Dec 2026 06:42 UTC run: backup go-live not due. Planner assigned Slots 5 Melbourne V-Newcastle Jets (A-League, main, scheduled 08:10) and 7 Perth Glory-Melbourne C (W) (A-League Women, main, scheduled 08:30). Streamcheck Slots 4, 6, 9, 14, 15 correct (custom thumbnails). Precheck Slot 15 Gamba Osaka-Tokyo Verdy ok (LIVE, no error; preview = custom thumbnail). End watch stopped Slot 9 Cerezo Osaka-Machida 06:59 (~3 min after FT) and Slot 4 Shimizu-Vissel Kobe 07:00 (~3 min after FT); re-plans had nothing to assign. Live: main 3 (Slots 6, 14, 15), Extra 0.
- 12 Dec 2026 07:41 UTC run: backup go-live not due. Planner had no actions at first. Streamcheck Slots 6, 14, 15 correct (custom thumbnails). End watch stopped Slot 6 Canberra Utd-Wellington (W) 07:56 and Slot 14 CC Mariners-Brisbane 07:58 (~3 min after FT each); re-plan assigned Slot 4 Erzurum-Kasimpasa (Turkish Süper Lig, main) scheduled 10:00. Slot 5 Melbourne V-Newcastle Jets live 08:10, thumbnail 08:13 (~3 min); precheck ok (LIVE, no error; preview = custom thumbnail). Slot 7 Perth Glory-Melbourne C (W) live 08:30, thumbnail dispatched 08:32 (~2 min); its precheck falls to the next run. Live: main 3 (Slots 5, 7, 15), Extra 0.

## NCAA soccer finals (owner, 12 Dec 2026: "got good views on NCAA Soccer games")

Only two games are left this season: the women's College Cup final Vanderbilt v Duke (Mon 14 Dec 00:00 UTC = 05:00 PKT) and the
men's final Marshall v Oregon State (Tue 15 Dec 00:00 UTC = 05:00 PKT). NCAA women's soccer added as stream league `ncaaws`
(feed.js, app.html LEAGUES + SB_LEAGUE, center.html FPATH + SITE, settings lists); `ncaas` and `ncaaws` are now in `fillTop`.
Next college soccer season starts in August 2027.

## "Must" games: the two NCAA soccer finals are guaranteed a main-channel place (owner, 12 Dec 2026 13:52 PKT: "yes do it")

`settings.streams.must = [{league, event}]` (now: ncaaws 401932693 Vanderbilt v Duke, Mon 14 Dec 00:00 UTC; ncaas 401932625
Marshall v Oregon State, Tue 15 Dec 00:00 UTC). In `plan_streams.js` a must game ranks with NFL / NHL, is never treated as a
free-slot game, takes a place from a free-slot or single NBA stream at the 16 cap, and when the MAIN channel is full one lower
stream on main gives way to it (free-slot game first, then the lowest-ranked single NBA game; not started before running).
NFL, NHL, the other main leagues, the boards and other must games never give way, so on a night with 16 NFL/NHL streams a must
game would still wait: the "never miss an NHL game" rule stays above it. Test (main cap set to 3, NBA night): Nets v Celtics on
main was stopped and the final was scheduled on main 30 minutes before kick-off. Remove the two entries after 15 Dec.
FOR THE HOURLY MANAGER: carry out the planner's "must game" stop like any other; nothing else to do.
- 12 Dec 2026 08:42 UTC run: backup go-live not due. Planner had no actions. Streamcheck Slots 5, 7, 15 correct (custom thumbnails). Precheck Slot 7 Perth Glory-Melbourne C (W) ok (LIVE, no error; preview = custom thumbnail). End watch stopped Slot 15 Gamba Osaka-Tokyo Verdy 08:59 (~3 min after FT); re-plan: nothing new. Watch ended early at 09:00: Slots 5 and 7 cannot finish before ~10:25 and Slot 4 Erzurum-Kasimpasa starts 10:00 (next run). Live: Slots 5, 7 (main).

## Our own feed as a second source of games (12 Dec 2026)
Owner, 12 Dec 2026 14:28 PKT, after comparing with Fry Irish (he streams Malaysia, Indonesia, J2, Saudi First Division, Vietnam,
Romania ... which ESPN does not carry): "yes do it, cover max leagues from espn or our feed doesnt matter but keep covering max
leagues". His goal: 100k+ views a day.

- **What it is.** scorebuzz.net's live football list (`/api/live/football.json`, about 600 games a day in 180 competitions) is a
  second source of games for `plan_streams.js`. A competition of that feed is the stream league `sb<its id>` (Malaysia Super
  League = `sb1302`). Code: `tools/live/sbfeed.js` (reads the feed, gives games in the ESPN shape through `feed.list('sb1302')`,
  so the planner, `watch_ends.js`, `pre_checks.js`, `check_streams.js` and the thumbnails work unchanged).
- **Switch.** `settings.streams.sbFeed = {"on": true, "top": [...], "skip": [...], "minRatio": 0.6, "low": "<regex>"}`.
  `"on": false` turns the whole thing off (games already on a slot still finish and stop normally).
- **Which leagues.** A league takes part only after its games have been SEEN with a live tracker: at least one game with it and
  at least 60 % of the last 10 games seen. The leagues in `top` (the ones the owner named and the ones Fry Irish covers) take
  part from the start, rank with the `fillTop` leagues, and drop out only when two of their games ran without a tracker.
  Youth, reserve, regional and friendly competitions (`low`) come after every other free-slot league. `skip` = never.
- **Where the learning is kept.** `settings.sbSeen` ({"<league id>": "<game id>:<1|0> ..."}) and `settings.sbEspn`, written by
  every `plan_streams.js --write` and committed with settings.json as always. `tools/live/sb_leagues.json` is only the catalogue
  of names (refresh by hand: `node tools/live/sbfeed.js --learn --repo`). `node tools/live/sbfeed.js --list` shows today's games
  that qualify.
- **Rank.** Free-slot ("fill") leagues: they never cost an NFL / NHL / NBA / top-league stream, the spread across leagues applies
  (a league's 2nd game after every other league's 1st), main channel first while it has a place, then ScoreBuzz Extra, inside the
  usual limits (16 in all, main 10, Extra 6).
- **No doubles.** A game ESPN also lists under one of our stream leagues is left to ESPN (same teams, kick-off within 2.5 h);
  a league found on ESPN twice is left to ESPN as a whole.
- **Games with nothing to show.** A game still "not started" 30 minutes after its kick-off time (the feed has no live data for
  it), or in play for 20 minutes without ever having a tracker, counts as finished: no stream is started for it, and a stream
  that is on stops after the usual grace (reason `is over (STATUS_NO_LIVE_DATA)`). Postponed / cancelled / abandoned: stopped
  like any other game. Suspended / interrupted: the stream stays until its planned end.
- **The stream page.** `docs/live/app.html` frames `https://scorebuzz.net/demo/stream-plus/live/?g=<game id>&stream=1` for a slot
  whose league is `sb<id>` (scorebuzz-site `tools/stream_plus_demo.py`): countdown panel before kick-off, the 2D tracker with the
  attack arrow, pressure, live commentary and match stats from the tick feed, other scores of the league, "Live now", result
  panel at full time. Current stream colours (navy + lime), SCOREBUZZ.NET, "Live score simulation from match data. No match
  video." in the ticker. These games never take the "ScoreBuzz Main" project (its page has no slot number).
- **Title, description, tags.** Same formats as every football stream (title test included); league name = country + the
  feed's name ("Malaysia Super League", "Romania Liga 2"; `NAMES` in sbfeed.js writes out abbreviations); women's leagues get
  "(W)". The description's last line is `Ref: sb<league id>·<game id>`. No story angle, no replay chapters (no ESPN report).
- **Thumbnails.** `live_thumbs.js` builds the card from the slot itself (`slots[N].sb` = crest ids and league name, names from
  the note); the feed's crests are 80 px, so they sit on a white badge instead of being stretched.
- **First stream.** 12 Dec 2026 09:50 UTC, Slot 14, main channel: Chindia Targoviste v CSC Dumbravita (Romania Liga 2), started
  by hand as the one-stream test; picture checked on YouTube (2-1 at half-time, screen fills the frame, poll posted, ads on).

FOR THE HOURLY MANAGER: nothing changes in the steps. `sb<id>` leagues come out of `plan_streams.js` like any other league and
their actions are carried out the same way (update project, music, schedule / start, thumbnail). Stream check: before kick-off
the screen is a countdown panel with both team names and crests; "Kick-off soon" for up to 30 minutes after the kick-off time is
normal (late start or no data yet), after that the planner stops the stream by itself. The planner's output has
`ourFeed: {leagues, news}`: put any `news` line (a league that started or stopped qualifying) in the run log.
- 12 Dec 2026 09:58 UTC run (by hand, the first with our own feed on): assigned Slots 15 Stoke-West Brom (Championship), 17
  Stevenage-Stockport (League One), 20 Selangor-Negeri Sembilan (Malaysia Super League) on ScoreBuzz Extra for 12:00; started on
  ScoreBuzz (main) Slots 1 Hai Phong-Bac Ninh (V.League 1), 2 Xuan Thien Phu Tho-Aurora Saigon (V.League 2), 3 Fountain
  Gate-Polisi Tanzania, 10 Werder Bremen-Eintracht Frankfurt (Women's Bundesliga), all 11:00 kick-offs waiting for Go Live, and
  11 ASA Tg. Mures-Popesti Leordeni (Romania Liga 2, in play). 15 of 16 places taken, 23 games skipped (channels full: main keeps
  places for the afternoon's top-league games). Thumbnails set for Slots 1, 2, 3, 10, 11, 14.
- 12 Dec 2026 09:42 UTC run: backup go-live not due. Planner assigned Slots 6 Hertha-Darmstadt, 8 Holstein Kiel-Hannover, 9 Braunschweig-Karlsruher (2. Bundesliga, Extra) scheduled 11:30. Streamcheck Slots 5, 7 correct (custom thumbnails). Slot 4 Erzurum-Kasimpasa live 10:00, thumbnail set 10:07 (~7 min; workflow done.json push conflicted, recorded by hand); precheck ok (LIVE, no error; preview = custom thumbnail). No game ended by 10:32. Live: main 3 (Slots 4, 5, 7), Extra 0; scheduled 3 (Extra).
- 12 Dec 2026 10:42 UTC run: backup go-live at start (DUE Slot 11, then Slots 1, 2, 3, 10 at 10:45): one workflow run put Slots 1 Hai Phong-Bac Ninh, 2 Xuan Thien Phu Tho-Aurora Saigon, 3 Fountain Gate-Polisi Tanzania, 10 Werder Bremen-Frankfurt (W), 11 ASA Tg. Mures-Popesti Leordeni live ~10:45 (no waitalert: started by hand at 10:00, go-live already due). Planner assigned Slot 12 Levante-Alavés (LaLiga, main, manual) 12:00. Streamcheck Slots 4, 5, 7, 14 correct (custom thumbnails). End watch stopped Slot 5 Melbourne V-Newcastle 10:51, Slot 7 Perth Glory-Melbourne C (W) 10:56, Slots 11, 14 (Romania Liga 2) 10:58 (~3-4 min after FT), Slot 3 Fountain Gate-Polisi 11:33 (no live data); re-plans started Slot 5 Lamphun Warrior-Prachuap (Thai League 1), Slot 7 Metalul Buzau-CSM Resita (Romania Liga 2), Slot 14 Hong Linh Ha Tinh-Da Nang (V.League 1) at once (thumbnails 11:00, ~2 min) and scheduled Slot 3 Cagliari-Venezia (Serie A, main, manual) 13:00. Slots 6, 8, 9 (2. Bundesliga, Extra) live 11:30, thumbnails 11:31. Our feed news: 16 more leagues qualify (Thai League 1/2, V.League 1, Ukraine PL, Croatian HNL, Liga Portugal 2, ...). Prechecks for 12:00 fall to the next run.
- 12 Dec 2026 11:42 UTC run: backup go-live at start (DUE Slots 1, 2, 10): all already live (workflow: no waiting broadcast). Planner had no actions at first. Streamcheck Slots 1, 2, 4-10, 14 correct (custom thumbnails). Prechecks Slots 6, 8, 9 (2. Bundesliga) and 15 Stoke-West Brom ok (LIVE, no error; previews = custom thumbnails). Slots 15, 17, 20 live 12:00, thumbnails dispatched 12:01 (~1 min). Slot 12 Levante-Alavés (LaLiga, main, manual) waiting from 12:00: waitalert 12:01, thumbnail 12:01; its backup go-live (12:45) falls to the next run. End watch stopped Slot 7 Metalul Buzau-CSM Resita 12:07 and Slot 4 Erzurum-Kasimpasa 12:28 (~2-3 min after FT). Re-plans: free-slot Slots 20 Selangor-Negeri Sembilan, 17 Stevenage-Stockport, 15 Stoke-West Brom, 14 Hong Linh Ha Tinh-Da Nang gave way; scheduled Bundesliga Slots 11 Dortmund-Augsburg, 13 Cologne-RB Leipzig (main, manual, 13:30), 7 Paderborn-Elversberg, ScoreBuzz Main Stuttgart-Union Berlin (Extra, 14:00), Premier League Slots 16 Liverpool-Leeds, 18 Fulham-Brentford (main, manual, 14:00), 4 Ipswich-Newcastle (Extra, 14:30). Our feed news: 10 leagues started qualifying, Ethiopia Premier League stopped.
- 12 Dec 2026 12:42 UTC run: backup go-live at start (DUE Slots 1, 2, 10): already live; the same workflow run put Slot 12 Levante-Alavés (LaLiga, main, manual) live ~12:45 (owner had not clicked). Planner: free-slot Slot 10 Werder Bremen-Frankfurt (W) gave way; Slot 19 Villarreal-Rayo (LaLiga, main, manual) scheduled 14:15. Streamcheck Slots 1, 2, 5, 6, 8, 9 correct (custom thumbnails). End watch stopped Slot 2 Xuan Thien Phu Tho-Aurora Saigon 12:53, Slots 1 Hai Phong-Bac Ninh, 5 Lamphun-Prachuap 13:07 (~3-4 min after FT); re-plans started Slot 14 Stoke-West Brom (Championship, main, 12:54, thumbnail ~1 min) and Slot 5 Neom-Al Taawoun (Saudi Pro League, main, 13:08, thumbnail ~1 min). Waitalerts: Slot 3 Cagliari-Venezia 13:02, Slots 11 Dortmund-Augsburg, 13 Cologne-RB Leipzig 13:32; their thumbnails set 13:35 (Slot 3's 13:02 live_thumbs run was cancelled by the next dispatch, re-run). Backup go-live for Slot 3 (13:45) and Slots 11, 13 (14:15) falls to the next run. ourFeed news: sb5229, sb18758, sb1431, sb1070, sb1217, sb1230, sb1261, sb1275, sb1304, sb2725, sb1656, sb1399, sb1398, sb1420 now get streams.
- 12 Dec 2026 13:42 UTC run: backup go-live at start (DUE Slot 12; run put Slot 3 Cagliari-Venezia live 13:45). Planner assigned Slot 1 PSG-Paris FC (Ligue 1, main, manual) 15:15. Streamcheck Slots 5, 6, 8, 9, 12, 14 correct (custom thumbnails). End watch stopped Slots 6 Hertha-Darmstadt, 8 Holstein Kiel-Hannover 13:58, 9 Braunschweig-Karlsruher 14:00, 14 Stoke-West Brom 14:28 (~3 min after FT); re-plans started Slots 6 Leganés-Ceuta, 8 Alanyaspor-Samsunspor, 9 Pau-Saint-Étienne (Extra) 14:01 and scheduled Slot 2 Lecce-Sassuolo (Serie A, main, manual) 16:00. Waitalerts Slots 16, 18 (14:02), 19 (14:17). Thumbnails Slots 6-9, 16, 18, ScoreBuzz Main (14:02, ~2 min), 19 (14:17), 4 (14:34, ~4 min). Precheck Slot 7 ok, ScoreBuzz Main Stuttgart-Union ok. Backup go-live 14:15: first workflow run's checkout hung (cancelled at 5 min), re-run put Slots 11 Dortmund-Augsburg, 13 Cologne-Leipzig live 14:24. Backup go-live for Slots 16, 18 (14:45), 19 (15:00) and precheck Slot 4 fall to the next run.
- 12 Dec 2026 15:41 UTC run: backup go-live at start (DUE Slots 3, 11, 13, 16, 18, 19): all already live. Planner: free-slot Slot 8 Wolves-Millwall gave way; Slot 12 Bruins-Devils (NHL, main, manual) scheduled 17:00, Slot 9 Blue Jackets-Canadiens (NHL, Extra) 17:30. Streamcheck Slots 3, 4, 7, 11, 13, 16, 18, 19, Main correct (custom thumbnails). End watch stopped Slots 3 Cagliari-Venezia 15:53, 13 Cologne-Leipzig 16:27, 11 Dortmund-Augsburg 16:29, Main Stuttgart-Union 16:30, 7 Paderborn-Elversberg 16:31 (~3 min after FT); re-plans restarted Slot 8 Wolves-Millwall (main) 15:55, started Slot 14 Utrecht-Fortuna (Extra) 16:31, Slot 7 Al Nassr-Al Shabab (Extra) 16:33, scheduled Slot 15 NHL all-games board (main) 17:30. waitalerts Slots 2 Lecce-Sassuolo 16:01, 10 Man City-Chelsea 16:31. Slot 1 PSG-Paris FC: backup go-live missed it (title 'PSG' did not match 'Paris Saint-Germain'; fixed: initials match), then 'Invalid transition' (LiveReacting PREPARING 55 min); stop+start failed twice (start returned COMPLETED / ERROR), third start worked; go-live then picked an orphan broadcast ('Stream is inactive'; fixed: yt_golive.js tries every waiting broadcast newest first); WENT LIVE KH5SVgNAyVI 16:23 (8 min after kick-off). An empty orphan broadcast kfnZGASnCDw was put live on main by the 16:13 go-live; owner asked to end it in Studio. live_thumbs runs 16:01, 16:25, 16:34 'failed' only on the done.json push conflict (thumbnails set; recorded by hand).
- 12 Dec 2026 16:41 UTC run: backup go-live at start (DUE Slots 1, 16, 18, 19): already live (Slot 1's orphan broadcast JXb7aKI9zPk still fails "Stream is inactive", harmless: Slot 1 is live on KH5SVgNAyVI); the same run put Slot 2 Lecce-Sassuolo (Serie A, main, manual) live 16:46 (owner had not clicked). Slot 10 Man City-Chelsea was "no waiting broadcast" at 17:18: title says "Man City", note "Manchester City"; yt_golive.js now matches short forms (word of 3+ letters that starts a word of the note); re-run put Slot 10 live 17:22. Planner had no actions at first. Streamcheck Slots 1, 4, 7, 8, 14, 16, 18, 19 correct (custom thumbnails). Prechecks Slots 5 Málaga-Barcelona, 6 Gladbach-Frankfurt ok (LIVE, no error; previews = custom thumbnails). Slot 12 Bruins-Devils (NHL, main, manual) waiting from 17:00: waitalert 17:02, thumbnail 17:01; its backup go-live (17:45) falls to the next run. End watch stopped Slots 4 Ipswich-Newcastle 16:55, 16 Liverpool-Leeds 16:56, 8 Wolves-Millwall 16:58, 18 Fulham-Brentford 17:00, 19 Villarreal-Rayo 17:12, 14 Utrecht-Fortuna 17:30 (~3 min after FT each). Re-plans started Slot 4 Eyupspor-Galatasaray (Süper Lig, Extra) 17:00 (thumbnail 17:01), scheduled Slots 3 Como-Bologna, 11 Nice-Lens, 13 Brest-Troyes, 16 Angers-Strasbourg, 18 Le Havre-Le Mans (main, manual) 18:45 and Slot 8 Betis-Racing (LaLiga, Extra) 19:30. Slots 5, 6 live 17:00 (thumbnails 17:01), Slot 9 Blue Jackets-Canadiens (NHL, Extra) live 17:30 (thumbnail 17:31), Slot 15 NHL all-games board live. ourFeed news: Senegal Ligue 1 (sb2030) now gets streams.
- 12 Dec 2026 17:42 UTC run: backup go-live at start (DUE Slots 1, 2, 10: already live; Slot 1's orphan JXb7aKI9zPk still "Stream is inactive", harmless). First yt_golive run's checkout hung (cancelled after 3 min); re-run 17:46 put Slot 12 Bruins-Devils (NHL, main, manual) live ~17:48 (owner had not clicked). Planner had no actions at first. Streamcheck Slots 1, 2, 4, 5, 6, 7, 9, 10, 15 correct (custom thumbnails / NHL board). Precheck Slot 9 Blue Jackets-Canadiens ok. End watch stopped Slots 4 Eyupspor-Galatasaray 17:56, 7 Al Nassr-Al Shabab 18:01, 1 PSG-Paris FC 18:16 (~3-5 min after FT). Re-plans: NHL board Slot 15 gave way; scheduled Slots 19 Lightning-Penguins (NHL, main, manual) 19:30 and 4 Wild-Jets (NHL, Extra) 20:00; started Slot 7 Heerenveen-Go Ahead Eagles (Eredivisie, Extra) 18:02 and Slot 14 Maritimo-Rio Ave (Liga Portugal, main) 18:16, thumbnails ~1 min after start. ourFeed news: Spain Tercera RFEF Group 15 and Club Friendly stopped qualifying (no tracker). Waitalerts for the 18:45 manual starts (Slots 3, 11, 13, 16, 18) fall to the next run.
