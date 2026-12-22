# ScoreBuzz Facebook daily playbook

**Look (owner's request, 5 Nov 2026):** every card, Short, Reel, thumbnail and live stream uses the scorebuzz.net light theme: #f2f2f2 page, white cards, black header/footer bars, "Score" white + "Buzz" lime (#C6F432), blue accent (#2F80ED), dark text. The generators (tools/make_cards.js, make_shorts.js, make_thumbs.js, tools/live/overlay.html) already do this; don't reintroduce the old dark navy/green look.

**League colours (owner's request, 7 Nov 2026):** every card, Short, Reel and thumbnail about one competition uses that competition's own colour scheme, close to its official brand palette (Premier League purple/green/pink, LaLiga black/red, Bundesliga red, NFL navy/red, NBA blue/red, etc.), instead of the generic look: set `"league"` on every entry in posts.json / shorts.json / videos.json (keys: epl, ucl, uel, uecl, laliga, seriea, bundesliga, ligue1, mls, nfl, ncaaf, nba, nhl, mlb, ufc, f1 — see `tools/league_theme.js`). Leave it out only for mixed-league posts (e.g. a multi-sport round-up). Colours only: never a league's logo, wordmark artwork or proprietary font (trademarks); write the league name as plain text. The ScoreBuzz name and scorebuzz.net stay on everything.

Every day, publish 20–25 posts to the ScoreBuzz Facebook Page (Metricool brand `7677948`): **image posts and Reels only**
(owner's request, 5 Nov 2026: focus on images and Reels; no text-only or link posts).
- **~15–17 image posts**, each an original branded card (below).
- **~8–10 Reels**: the day's best vertical videos from `shorts/YYYY-MM-DD/` (results boards, big wins, records, upsets),
  posted as Facebook Reels with a Facebook-style caption (not the YouTube title) and the designed `.thumb.jpg` as cover.
- Alternate the two through the day (image, image, Reel, …) so the feed never runs 3+ of one kind in a row; put Reels in
  the evening UK / US prime-time slots, when Reels reach is highest.

**Crests and stadium photos (owner's request, 5 Nov 2026):**
- Team crests: put ESPN's `team.logo` URL in `homeLogo` / `awayLogo` on score cards, score scenes and board rows (cards and Shorts inline them).
- Stadium photos: set `venue` (ESPN `competitions[0].venue.fullName`) on cards and on each vertical Short; the generators add a photo banner from `photos/` with its licence credit. Photos come only from Wikimedia Commons under CC0 / public domain / CC BY / CC BY-SA (never NC/ND), fetched by the **Stadium photos** GitHub Action (`.github/workflows/photos.yml`), because the agent sandbox can't reach Commons. Each day: `node tools/photos_wanted.js 1 2`; if `photos/wanted.json` is non-empty, commit + push it, run the workflow (`actions_run_trigger`, workflow `photos.yml`, ref `main`), wait for it to finish (≈5 min), `git pull`, and look at any new photos before using them: if one shows identifiable people up close or is poor, add its file name to `photos/blocked.json` under its slug and delete the .jpg/.json.
- **Never** use photos of players, coaches or other people, and never official posters, broadcaster graphics or agency photos (Getty/AP/Reuters), even if they look free.

## Audience and mix
- Audience: **US and UK sports fans**. Not South Asia. No cricket unless it is a huge global story.
- Mix per day (about 22 posts):
  - **Football ~45% (≈10):** Premier League first, then Champions League / Europa League, LaLiga, Serie A, Bundesliga, MLS. Results, table changes, big-match previews, transfer/manager news, title-race polls.
  - **US sports ~45% (≈10):** NFL, NBA, NHL, MLB (in season), spread by what is happening: last night's results, tonight's slates, big storylines, standings.
  - **Extras ~10% (≈2):** UFC/MMA, F1/NASCAR, only when there is a real result or headline.

## Timing (all scheduled in Asia/Karachi time in Metricool)
- Run at ~09:45 PKT. Schedule posts from **11:00 PKT to 09:30 PKT the next day** (06:00 UK → 23:30 ET).
- Roughly one post per hour, never two within 30 minutes.
- UK morning/afternoon slots (11:00–20:00 PKT) → football first.
- US afternoon/evening slots (20:00–09:30 PKT) → US sports first; "tonight" slates go out 1–3 hours before the first game (ET).
- Time-sensitive claims (series leads, "tonight", "one win away") must still be true at the scheduled time. If a game finishes before the post goes out, write it as a result instead, or don't schedule it.

## Facts: accuracy rules
- Scores/schedules: use `fetch_sports_data` (scores, standings) for epl, la_liga, serie_a, bundesliga, champions_league, mls, nfl, nba, nhl, mlb, mma, nascar.
- News: `WebSearch`, then **open the page with WebFetch** before using a fact. Never post a fact taken only from a search snippet.
- Never invent quotes, injuries, transfers, odds, or stats. If unsure, leave it out.
- Write in our own words. Do not copy article text. No club logos, no player photos, no match footage.
- Convert times correctly (US DST ends first Sunday of November; UK clocks change last Sunday of October). Label times "ET" or "GMT".

## Captions
- 1–4 short lines: hook with emoji → the fact → a question to drive comments. Then 2–4 hashtags.
- **No link in the first comment** (owner's request, 5 Nov 2026): send `firstCommentText: ""` on every Facebook post and Reel. No links in captions either; the scorebuzz.net name on the card/video is enough.
- Vary wording and post types day to day; avoid identical openings.

## Cards
1. Write `cards/YYYY-MM-DD/posts.json` (see the format at the top of `tools/make_cards.js`; see `cards/2026-10-28/posts.json` for a full example). Each post: `id`, `time` (PKT, `YYYY-MM-DDTHH:MM:SS`), `sport` (football|nfl|nba|nhl|mlb|mma|racing|other), `kind` (score|headline|list), card fields, `caption`.
2. `node tools/make_cards.js cards/YYYY-MM-DD/posts.json cards/YYYY-MM-DD`
3. Look at a contact sheet of the cards before publishing (text must fit; fix long headlines).
4. Commit and push to `main` in `Aijaz555/scorebuzz-media`.
5. Image URL: `https://raw.githubusercontent.com/Aijaz555/scorebuzz-media/main/cards/YYYY-MM-DD/<id>.png` (the agent workspace proxy may return 403 for raw.githubusercontent.com; that is expected, Metricool can fetch it).

## Scheduling (Metricool `createScheduledPost`)
- Reels: same as below but `facebookData: {"type":"REEL"}`, the Short's MP4 (commit-pinned raw URL) in `media`,
  `videoThumbnailUrl` = its `.thumb.jpg`, caption in `text` (hook + question + 2–4 hashtags incl. #Reels), `firstCommentText: ""` (no link).
  Count Reels toward the 20–25 Facebook total. The same video may also be a YouTube Short (that's fine).
- Image posts: `blogId: "7677948"`, provider `facebook`, `facebookData: {"type":"POST"}`, `autoPublish: true`, the card URL in `media`, caption in `text`, `firstCommentText: ""` (no link comment), `publicationDate.timezone: "Asia/Karachi"`.
- Confirm each response shows a `static.metricool.com` media URL (Metricool copied the image).
- Before scheduling, call `getScheduledPosts` for the window and skip slots that already have a post. Count those existing posts toward the 20–25 target for the window, so the Page never gets more than ~25 posts in 24 hours.

## Report
At the end, send the user a short summary: number of posts scheduled, the mix, and anything skipped or uncertain.

# YouTube (ScoreBuzz channel @scorebuzznet)

**Split changed by the owner, 30 Nov 2026 ("reduce the number of shorts and increase the number of videos with proper seo title, description, keywords, thumbnails"): of the 12 uploads allowed in any rolling 24 hours, the daily task now uploads at most 3 Shorts and the match recap task up to 8 match recap videos (see "Match recap videos"); the Tuesday league videos count inside the 12. Where the text below still says 8 Shorts, read 3.**

## Match recap videos (owner, 29-30 Nov 2026)

**Channel (owner, 1 Dec 2026):** football recaps go to **ScoreBuzz Football** (@scorebuzzfootball, UC1sD0qi1KiGkClI11V7yKig) = Metricool brand **8486098**. The main ScoreBuzz channel (brand 7677948) is US sports only. Facebook recap posts stay on the Scorebuzz page (brand 7677948). Recaps published before 1 Dec stay on ScoreBuzz.
- What: a 2-4 minute 1080p video for a big football match that has just finished, made only from match data (no footage, crests or photos): result, form, line-ups, match flow, every goal with where it was scored from, other big moments, shot map, stats, table, next fixtures. A voice reads a script written from the facts; the same words are on screen.
- Made on GitHub: workflow `recap.yml` (inputs `league` = ESPN code such as `eng.1`, `event` = ESPN id) commits `videos/recaps/<UTC date>/<event>.mp4`, `.jpg` (thumbnail) and `.json` (title, description with chapters, tags) and marks the event in `videos/recaps/done.json`. It refuses a match whose goals do not add up to the official score. About 8-10 minutes per video. Scripts and notes: `tools/recap/`.
- Which matches: `node tools/recap/pick_recaps.js --max N` (finished 10 minutes to 14 hours ago, not yet made, biggest first: league weight, big clubs, goals).
- Voice (owner's choice, 30 Nov 2026): Microsoft Edge's read-aloud neural voice `en-GB-RyanNeural` through edge-tts. It is free but not licensed for commercial publishing; the owner chose to start with it and may replace it with a paid voice (ElevenLabs or Azure Speech key as a GitHub secret).
- Wording (owner, 30 Nov 2026: "add keywords like highlights in the description for ranking"): the TITLE says "Match Recap", never "highlights" or "full match" (the video has no footage, and a title that promises footage is misleading metadata on YouTube and drives viewers away in seconds). The DESCRIPTION and TAGS do carry "<Home> vs <Away> highlights", "<League> highlights" and "goals" search phrases, written honestly ("the highlights in data"); the builder adds them. Title pattern set by the builder: `<Home> vs <Away> <score> | <hook> | <League> Match Recap` (the search people type first). Tags come from the builder too. Do not rewrite them by hand unless something is wrong.
- Facebook (owner, 30 Nov 2026: "upload videos on facebook too with proper seo"): every recap also goes to the Facebook page as a video post (facebookData type POST with the video title `fbTitle`, text `fbText` from the .json, or `node tools/recap/fb_text.js <json>` for older ones): opens with "<Home> vs <Away> <score>", no links (Facebook rule), chapters, a question, hashtags. Same time as the YouTube upload or the next time that is at least 20 minutes from any other Facebook post; at most 8 recap videos a day on Facebook, on top of the daily Facebook posts.
- Publishing (Metricool, brand 7677948): YouTube: `type: "video"`, category SPORTS, not made for kids, `isAiGeneratedContent: false`, media and `videoThumbnailUrl` as commit-pinned raw GitHub URLs, text = the description from the `.json`. At most 8 recaps and 12 YouTube uploads of any kind in any rolling 24 hours. SPEED (owner, 30 Nov 2026: "video should be published as soon as the game ended"): a recap goes out as soon as it is made: at least 30 minutes from any other YouTube upload (was 90), recaps before Shorts, newest match first; the recap task runs every 30 minutes and the video takes about 10 minutes to make, so a recap is normally public 20-50 minutes after the final whistle. Log every scheduled recap in `videos/recaps/log.json`.

**Cap set by the owner (6 Nov 2026), raised 8 Nov 2026: at most 12 YouTube uploads in any rolling 24 hours — at most 8 Shorts/recaps from the daily task, the rest kept for match-day table videos** (see "League table / results / fixtures videos"). Original note: at most 8 uploads, including weekly recap videos on Tuesdays and Fridays (see "Long videos" below). At 15/day YouTube rejected uploads with "The user has exceeded the number of videos they may upload" (6 failed on 5–6 Nov), and the owner doesn't want the channel treated as spam. Count uploads already published in the previous 24 hours, space them ~2–2.5 h apart (never within 90 min), and send extra vertical videos to Facebook as Reels only. Publishing goes through Metricool (same brand `7677948`), so it only works on a paid Metricool plan; on the free plan, build and commit but do not schedule.

## Table after the match videos (owner, 22 Dec 2026)

Owner, 22 Dec 2026, after looking at the channel Salvation EPL Fixtures (about 1.7M views a month from "table updated today" videos posted minutes after each game, music only): "we need such kind of videos to get views", and "do it" to this plan. It reverses the 26 Nov stop **for the Premier League and the Champions League league phase only**, and in our own form:
- What: as soon as a Premier League game (or the games that kicked off together) or a Champions League league-phase slot has finished, one 16:9 video of about 2-3 minutes on **ScoreBuzz Football** (brand 8486098): the result(s) with scorers, who moved in the table (worked out by taking the results back out of the table), the full updated table with the teams that just played marked, their last five, title race and relegation (or top eight and the cut), earlier results, the games still to play or the next fixtures, a question about the winner.
- Each video is told from its game: headline, title, movers, form and question all change, so two videos are never the same apart from the date. Title: `<Home> <score> <Away>: <what it did to the table> | <League> Table Updated Today | ...` (the search phrase stays, the story leads). Never the bare "<League> Table Updated Today <date>".
- Sound: music only, no voice, a different track each time from `tools/music/library/` (Kevin MacLeod, CC BY 4.0, credit line in the description), at full level (`MUSIC_FULL=1`). Never a commercial song.
- Thumbnail: banner, FULL TIME panel with the two crests and the score, the table with the two teams marked, the headline and the two moves. Crests only: no player photos, no league logo, no stadium photo.
- Made on GitHub: workflow `table.yml` (input `league` = `epl` or `ucl`; `events` only for tests) runs `tools/table_after.js`, renders, adds music and commits `videos/tables/<UTC date>/<id>.mp4`, `.jpg`, `.json` and marks the games in `videos/tables/done.json`. About 10 minutes. The builder refuses while a game of that league is still being played, and waits up to 8 minutes for ESPN's table to include the result (it checks every team that played against its own list of results).
- `node tools/table_after.js --check` lists leagues with finished games that have no video yet (`ready` false while another game is on).
- Publishing: by the hourly recap task, YouTube only (no Facebook), counted inside the 12 uploads per 24 hours, at most 5 table videos per 24 hours, 30 minutes from any other upload, the table video before the recap of the same game. A table video is only published while ESPN's table still equals the one in its `.json`; otherwise it is out of date and is skipped. Log: `videos/tables/log.json`.
- Other leagues: not made (their table videos get a small fraction of the views). The weekly league story videos carry on as before.

## Shorts
- Generator: `node tools/make_shorts.js shorts/YYYY-MM-DD/shorts.json shorts/YYYY-MM-DD [id ...]` → `<id>.mp4` (1080x1920, 12–20 s) + `<id>.jpg` thumbnail. Scene types and fields are documented at the top of the script; see `shorts/2026-10-29/shorts.json`.
- Same accuracy rules as Facebook: every fact from a page opened with WebFetch, no invented quotes/stats, no logos/photos/footage.
- Every Short must be different: vary the scene types and the angle (result, table, stat of the day, preview, title race, poll question). Never re-post the same template with only names swapped; YouTube's inauthentic-content policy targets mass-produced, repetitive videos.
- Hook in the first 2 seconds, one idea per Short, end on a question.
- Title ≤ 70 chars ending `#shorts`, search phrase first; description = 2–4 keyword-rich sentences + `https://scorebuzz.net` + 3–4 hashtags; 8–12 tags (see "Search keywords" below).
- Mix like Facebook (~45% football, ~45% US sports, ~10% UFC/F1). Spread the (at most 8) uploads roughly every 2–2.5 h across 11:00–09:30 PKT, never within 90 min of each other. Only the strongest, most distinct videos go to YouTube.
- **Results boards (owner's request, 1 Nov 2026):** for round-ups of several results, use the `board` scene (format modelled on a fast-growing UCL score-prediction Short): kicker + big title + yellow badge ("FULL TIME"/"RESULTS") over a white fixture card; each score drops in with a bounce and a pop sound, home then away, one fixture every ~1.7–2.2 s; a full-board hold, then the `cta` Like/Comment/Share end card. 6–11 fixtures, 18–32 s. Home team on the left. No crests: abbreviation badges only. Run `tools/add_music.sh` as usual; it mixes the pops in automatically from `<id>.sfx.json` (sound made by `tools/make_pop.py`, original). Make at least one board per day (league matchday, Top 25 Saturday, NBA/NHL night), and use it for previews too ("score prediction" boards with a question, never presented as results). Example: `n15-cfb-board` in `shorts/2026-11-01/shorts.json`.
- Every Short gets a music bed too: after rendering, run `tools/add_music.sh shorts/<day>/<id>.mp4 <hype|anthem|drama> <tmp>` and replace the file before pushing (same beds and rules as TikTok).
- Optional voiceover: set `voice` to an MP3 path. vidIQ voiceover costs 14 credits per 1,000 characters, so it can't cover daily volume on the current plan.

## Evergreen history, records & facts (owner's request, 6 Nov 2026)
- **Weekdays (Mon–Fri): 2–3 of the day's vertical videos are evergreen** history/record/fact Shorts, aimed at going viral. They go to YouTube (inside the 8-upload cap) and Facebook as Reels; weekends stay news/results-only.
- Angles that travel: "On this day" (a famous match or record from this date), all-time records ("Most Premier League goals ever", "Longest NFL winning streaks"), countries' achievements ("Every country that has won the World Cup", "Brazil: 5 World Cups"), list/history ("Every Super Bowl winner since 2000", "Every F1 champion since 2010"), unbelievable stats ("Only X players have ever…"), and "Did you know?" facts. Tie them to the week's news when possible (e.g. a record McDavid is chasing, a country's World Cup history before a qualifier).
- Same US/UK sports mix; prefer football, NFL, NBA, NHL, F1, UFC, World Cup/Olympics. No cricket.
- **Accuracy is everything:** every number, date and name must come from a page opened with WebFetch (official league/governing-body records, Wikipedia record lists checked against a second source when in doubt) or from ESPN JSON. Phrase records with a date ("as of Nov 2026"). Never guess a stat to make a fact more dramatic; if two sources disagree, leave it out.
- Format: hook in 1–2 s as a question or claim ("Only ONE country has won 5 World Cups"), then `list`/`table`/`stat`/`text` scenes counting up to the answer, end on a question ("Who's next?"). No player photos, no flags of disputed territories, no logos except ESPN team crests on score/board scenes. Stadium photos are fine.
- Keep a log so nothing repeats: add each evergreen video's topic to `shorts/evergreen_log.json` (`[{"date","id","topic"}]`) and check it before picking a topic; don't repeat a topic within 60 days, and don't use the same template two days running.
- Titles follow the normal formula ("Every Country That Has Won the World Cup 🏆 #WorldCup #shorts"); Facebook Reel captions: hook + one surprising fact + a question + 2–4 hashtags.

## What gets views (vidIQ research, 31 Oct 2026)
- Small sports channels break out with: weekly recaps ("Everything you missed from NFL Week X"), "3 biggest takeaways"/instant reactions, college football recaps, comebacks/upsets, records ("one point short of Lemieux"), and list/history Shorts ("Every Premier League winner").
- Titles: hook first, a number or name, one emoji, then 1–2 hashtags + #shorts (e.g. "McDavid Falls ONE Point Short of Mario Lemieux's Record 😮 #NHL #shorts").
- Cover every big sport the US/UK audience follows: NFL, college football (Saturdays), NBA, NHL, F1, UFC, Premier League, LaLiga, Serie A, Bundesliga.
- Publish results within hours, previews 1–3 hours before kick-off; end every Short on a question.
- Scores can come straight from ESPN's scoreboard/summary JSON (site.api.espn.com), which is allowed in this environment.

## Search keywords: titles, descriptions, tags (owner's request, 7 Nov 2026)
Goal: get found in YouTube/Google search, not just the Shorts feed. Sports search is dominated by a few phrase shapes; use them every time.
- **Phrase shapes people search:** "<Team> vs <Team>" (both orders appear in tags), "<Team> vs <Team> live / score / result / predictions", "<player name>" (+ "stats", "today", "<team>"), "<league> table / standings / results today / scores today", "<league> week N predictions / picks", "<team> game today", "who won <Team> vs <Team>". Use full team names once, short names after (Man City, Spurs, Cavs).
- **Title:** start with the search phrase (matchup, player name or "<League> table/results"), then the hook. Main keyword in the first ~40 characters, ≤70 chars, one emoji, end `#shorts`. Example: "LeBron Held to 8 in Cleveland Return | Cavaliers vs 76ers 😬 #shorts" (not "LeBron's homecoming didn't go to plan").
- **Description (2–4 sentences + link + hashtags):** first sentence repeats the main keyword naturally ("The Anaheim Ducks beat the Calgary Flames 5–3…"), then the key facts with every team and player name spelled out, final score, league and competition (NBA Cup, Week 9). Link line also keyworded ("Ducks vs Flames final score and NHL scores: https://scorebuzz.net"). 3–4 hashtags; the first three show above the title, so lead with the player/team and league.
- **Tags (8–12):** matchup both orders, each team, player names, "<league> scores today", "<league> week N", event names, "scorebuzz". Never list keywords in the description (YouTube spam policy), never tag teams/players who aren't in the video, never "highlights"/"full match" (we show no footage).
- **Facebook captions:** same names in the first line (Facebook search and hashtags), 2–4 hashtags led by team/player.
- **Live streams:** titles "<Team> vs <Team> LIVE | <League> Scoreboard & Play-by-Play" (tools/live/feed.js).
- **Keyword bank:** `docs/keywords.md` (vidIQ data, 7 Nov 2026): team and star names are the biggest searches; "premier league predictions" (+76%) on prediction boards; "nfl shorts" in NFL tags; never generic "live score"/"live match" (cricket/South Asia traffic). vidIQ keyword research costs 5 credits a call (≈150/month), so don't use it in daily runs.

## Long videos: weekly recaps (owner's request, 4 Nov 2026)
- **Only on some days, not daily** (YouTube's upload limit). Fixed days, all times PKT:
  - **Tuesday:** a football weekend recap (Premier League, LaLiga, Serie A, Bundesliga) at ~13:00, and an NFL week recap after Monday Night Football at ~22:00.
  - **Friday:** an NBA/NHL week in review at ~22:00.
  - (First week only: the football and NFL Week 8 recaps go out Thu 5 Nov and the NBA/NHL review Fri 6 Nov.)
- Length 3–5 minutes (180–300 s), 1920x1080: `node tools/make_shorts.js videos/YYYY-MM-DD/videos.json videos/YYYY-MM-DD` with `"format": "video"`. It renders at about 3x real time, so run it in the background (`nohup … &`). Example: `videos/2026-11-04/videos.json`.
- **No voiceover** (owner's choice): on-screen text, scores and tables carry the story. Give each text/score scene 6–9 s and each table 8–11 s so it can be read. Then add a music bed with `tools/add_music.sh` (original royalty-free beds only, never commercial songs). Don't use `board` scenes in wide format, because they're built for vertical; use a `table` with cols `["",""]` and rows `["", "Home v Away", hs, as]` for results lists, with at most ~11 rows per table.
- Research: every score and scorer comes from ESPN JSON (scoreboard + summary). Story details come from the ESPN/AP game story in the summary's `article`, or from a page opened with WebFetch. Frame stats in time ("as of 3 Nov", "through Week 8") so they stay true when the video goes out.
- **Count them toward the day's targets**: each long video counts as 1 of the 15 YouTube uploads and 1 of the ≤25 Facebook posts for its day, so a Tuesday has 6 Shorts and a Friday has 7 (8-upload cap).
- Post each long video on **YouTube** (`type: "video"`, title ≤100 chars, chapters optional) **and the Facebook Page** (same MP4, `facebookData: {"type":"POST","title": <title>}`, caption = 2–3 lines + question + hashtags, no first-comment link), at least 1 hour apart on the two networks.

## Thumbnails (owner's request, 5 Nov 2026)
- Every Short and long video gets a designed thumbnail, not a video frame: add a `thumb` object to each entry in `shorts.json` / `videos.json` and run `node tools/make_thumbs.js <json> <dir>` → `<id>.thumb.jpg` (1080x1920 Shorts, 1280x720 videos). Fields are documented at the top of the script.
- Formula: yellow kicker (league/event) → one giant number or score (`big`, ≤ 6–8 chars; team abbreviation badges optional) → a 2–5 word hook with one *highlighted* word (+ one emoji) → a red corner sticker (RECORD, FINAL, TONIGHT, COMEBACK, UPSET…). One idea per thumbnail, and it must say something the title doesn't repeat word for word.
- Same accuracy rules: the number and hook must be true facts from the Short. No logos, crests or player photos.
- Check a contact sheet (nothing clipped or overlapping), commit, then pass the commit-pinned URL as `videoThumbnailUrl` in `createScheduledPost` for YouTube long videos (`type: "video"`, incl. match-day table videos) and Facebook Reels/video posts. **Never for YouTube Shorts (`type: "short"`)** (owner, 18 Nov 2026): YouTube rejects custom Shorts thumbnails set from outside Studio, so Metricool emailed "published with some warnings: Could not upload its thumbnail" every day. Leave `videoThumbnailUrl` out of YouTube Short posts; still build the Short's `.thumb.jpg` (it's the Facebook Reel cover).

## Scheduling (Metricool `createScheduledPost`)
- provider `youtube` (Shorts: no `videoThumbnailUrl`, see Thumbnails), `youtubeData: {"title": ..., "type": "short"|"video", "privacy": "public", "tags": [...], "category": "SPORTS", "madeForKids": false, "isAiGeneratedContent": false}`, media = `https://raw.githubusercontent.com/Aijaz555/scorebuzz-media/main/shorts/YYYY-MM-DD/<id>.mp4`, text = description.

# TikTok (@scorebuzznet, connected in Metricool brand 7677948)

> **PAUSED by the owner on 1 Nov 2026.** TikTok rejected posts as "high spamming risk" and the failures caused error emails. Do not create or schedule TikTok posts until the owner turns this back on. The notes below are kept for reference.

- Post **5 TikToks per day**, the strongest of the day's Shorts (records, upsets, late drama, big previews). New accounts get flagged for spam at high volume.
- Same MP4 as the Short, but **not at the same time** as YouTube: aim for US evening (7–10pm ET), US lunchtime before NFL/NBA slates, and UK lunchtime/afternoon for football. ET = PKT − 10 in US winter time (PKT − 9 in summer).
- Caption, written for TikTok: a hook line in caps or with one emoji ("89th minute. Bayern thought they'd won it… then Fábio Silva 😱"), the fact in one line, a question, then 4–5 lowercase hashtags (sport, league, team, player, #football/#sports). No #shorts, no links (they aren't clickable).
- Metricool `createScheduledPost`: provider `tiktok`, `tiktokData: {"title": <short hook, required>, "privacyOption": "PUBLIC_TO_EVERYONE", "disableComment": false, "disableDuet": false, "disableStitch": false, "commercialContentThirdParty": false, "commercialContentOwnBrand": false, "autoAddMusic": false, "isAigc": false}`, media = the Short's raw.githubusercontent.com MP4 URL.
- What overperforms on TikTok (vidIQ, Oct 2026): drama hooks in the first 3 s ("IT ALL CAME DOWN TO THIS"), upsets, records, emotional moments, and trending audio. Every TikTok gets an original, royalty-free music bed made by `tools/make_music.py` (beds live in `tools/music/`: `hype` for results/upsets/NFL, `anthem` for big wins and goal-fests, `drama` for late drama, records and near misses). Mix with `tools/add_music.sh shorts/<day>/<id>.mp4 <bed> tiktok/<day>/<id>.mp4` and schedule the `tiktok/` file. Never put commercial or trending songs into the file: TikTok mutes or removes them.

## Weekly league story videos (owner's decision, 26 Nov 2026)
- **The daily "Table Updated Today" match-day videos are STOPPED.** YouTube's monetization policy does not pay channels for "generic or repetitive content" (looks made with a template, little variation between videos), and five near-identical 2-minute table videos a day with the same title pattern was the channel's biggest risk. Never run `league_pack.js --day` or `matchday_check.js` for uploads again, and never use the title pattern "<League> Table Updated Today <date>". (22 Dec 2026: the owner brought table videos back for the Premier League and Champions League in a new, story-led form: see "Table after the match videos". The old scripts and the bare title pattern stay retired.)
- Instead: **one video per league per week** (Premier League, LaLiga, Serie A, Bundesliga, Ligue 1), made by the scheduled task "ScoreBuzz weekly league story videos" on Tuesday morning UK. `league_pack.js <json> <from> <to> <leagues>` (matchweek mode) gives the data skeleton; the story is then written into each entry by hand: that week's headline as the hook, 3-5 written scenes (headline game, other storylines, what moved in the table, what to watch next), a story-led title ("Leeds Stun Chelsea 4-1, Arsenal Go 5 Clear | Premier League Matchweek 12 Recap"), a description in our own words and a closing question about that week. The five videos must not share a structure: order and mix of scenes follow each league's story.
- Every fact from ESPN JSON or a page opened with WebFetch. 3 videos go out Tuesday evening UK, 2 on Wednesday before midweek games, at least 90 min from any other upload, inside the 12-per-24h cap.
- The same rule applies to everything on the channel: a video must have its own topic, story and title. If a format can only be told apart from yesterday's by the date, don't upload it.

## League table / results / fixtures videos (owner's request, 8 Nov 2026) — build notes; the daily match-day part is retired, see above
- Modelled on "league table updated today" channels. One 16:9 video per league per finished matchweek: results → score cards for the 3 biggest games (scorers) → full table (2 parts, UCL/relegation zones) → next matchweek's fixtures (UK + ET) → CTA. Chapters go in the description automatically.
- Length 2.5–3 min (owner, 8 Nov 2026): every result gets its own score card with scorers, plus title-race and relegation scenes.
- Music (owner, 8 Nov 2026): a DIFFERENT free track per video, never the same bed. `node tools/music_pick.js <json> <dir> <id>` picks the least-recently-used Kevin MacLeod track from `tools/music/library/` (CC BY 4.0, downloaded by the "Music library" workflow `music.yml`; add titles to tracks.json and re-run it) and adds the credit line to the description. Don't use tools/add_music.sh for these.
- Build: `node tools/league_pack.js videos/<day>/videos.json <fromYYYYMMDD> <toYYYYMMDD> epl laliga seriea bundesliga ligue1` (refuses a league whose matchweek isn't finished), then `node tools/make_shorts.js …`, `node tools/music_pick.js …`, and `node tools/make_table_thumbs.js videos/<day>/videos.json videos/<day>` → `<id>.thumb.jpg` (FULL TIME panel + mini table + stadium photo) and `<id>.fixtures.thumb.jpg` (fixtures list + standings).
- Thumbnails use club crests and CC-licensed stadium photos only: no league logos, no player photos.
- **Match-day videos (owner, 8 Nov 2026): as soon as a league's games for the day are all finished, upload its "Table Updated Today" video within an hour** (that's when people search). The scheduled task "ScoreBuzz match-day table videos" runs every 30 min, 12:00–23:59 UK: `node tools/matchday_check.js` lists READY leagues → `node tools/league_pack.js videos/<UK date>/matchday.json --day <YYYYMMDD> <league…>` → render, music_pick, make_table_thumbs → publish ~10 min ahead via Metricool → `node tools/matchday_check.js --mark <league> <date> <note>`. They count toward the 12-upload cap (not the Shorts' 8); keep ≥30 min from any other upload.


- 8 Dec 2026: YouTube rejected a recap with "The request metadata specifies invalid video keywords" because its tags totalled 523 characters (limit 500; a tag with a space counts 2 extra, plus the commas). `build_recap.js` now trims tags to 470. Before scheduling, check the total and drop tags from the end if it is over 500. A recap whose YouTube post is in ERROR for this reason can be scheduled again as a new post with fewer tags (leave the failed post alone).
- 1 Dec 2026: recap thumbnails carry the two club crests and the competition's colours (owner's request); the video itself still has no crests or photos.
