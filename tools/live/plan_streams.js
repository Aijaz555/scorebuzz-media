// Stream manager planner: decides which LiveReacting project streams which game, so every game in the
// chosen leagues gets its own stream that starts `leadMinutes` before kick-off and ends when it is over.
// Claude runs this every hour (scheduled task) and then carries out the actions with the LiveReacting tools.
//
//   node tools/live/plan_streams.js projects.json [--write]
//
// projects.json = the raw result of livereacting_list_projects ({"projects": [...]}) or just the array.
// Projects named "ScoreBuzz Main" (web page ?auto=1, steered by settings.pin) and "Slot N" (web page ?slot=N,
// steered by settings.slots[N]) form the pool. --write saves the new assignments to docs/live/settings.json.
//
// Prints JSON: { actions: [...], skipped: [...], pool: {...} }. Action types, in the order to run them:
//   stop      livereacting_stop_stream(projectId)             game is over and its 10-15 min grace has passed
//             (end_grace.js; until then the game is listed under "ending" and watch_ends.js stops it), or cancelled
//   cancel    livereacting_cancel_schedules(projectId)        scheduled for a game that is off
//   restart   livereacting_update_project(duration) + start   stream ended early but the game is still on
//   assign    commit+push settings.json FIRST, then livereacting_update_project(projectId, title, description,
//             duration) and either livereacting_schedule_stream(projectId, [at]) or, if at = "now",
//             livereacting_start_stream(projectId)
const fs = require('fs');
const path = require('path');
const feed = require('./feed');
const { angle, description: angleText } = require('./angle');
const endGrace = require('./end_grace');

const SETTINGS = path.join(__dirname, '..', '..', 'docs', 'live', 'settings.json');
const settings = JSON.parse(fs.readFileSync(SETTINGS, 'utf8'));
const cfg = {
  // priority order: when there are more games than projects, earlier leagues win
  leagues: ['nfl', 'nba', 'epl', 'ucl', 'ncaaf', 'nhl', 'laliga', 'seriea', 'ligue1', 'mls', 'mlb'],
  leadMinutes: 30,
  lookaheadMinutes: 95,                         // plan streams that start before the next hourly run (+ margin)
  ncaafTop: 10,                                 // college: only games with a top-10 team
  maxLive: 16,                                  // LiveReacting plan: 16 concurrent 1080p streams (3 Dec 2026); YouTube: at most 10 live per channel (settings channels[].max)
  // planned stream length after kick-off, in hours (generous: overtime; the hourly run stops it early when it ends)
  hours: { nfl: 4, ncaaf: 4.5, nba: 3.25, nhl: 3.25, mlb: 3.75, soccer: 2.25 },
  ...(settings.streams || {}),
};
const now = process.env.PLAN_NOW ? Date.parse(process.env.PLAN_NOW) : Date.now();
const MIN = 60000;
// "streams": {"until": {"<league>": "<ISO time>"}} stops new assignments for a league after that time
// (e.g. a tournament window: UEFA Nations League until the end of the November 2026 break)
// "streams": {"maxLiveTemp": {"value": N, "until": "<ISO>"}} overrides maxLive until that time (e.g. one busy night)
if (cfg.maxLiveTemp && now < Date.parse(cfg.maxLiveTemp.until)) cfg.maxLive = cfg.maxLiveTemp.value;
if (cfg.until) cfg.leagues = cfg.leagues.filter((l) => !cfg.until[l] || now < Date.parse(cfg.until[l]));
// "streams": {"tonight": {"until": "<ISO>", "soccerExtra": true, "boards": [{"league", "rank", "ch": "overflow"}]}} (owner,
// 9 Dec 2026 02:00 PKT: "cover all nba and nhl games on main channel today, all can be covered easily. Run all games nhl stream
// on extra & if there is any football games"): until that time football games go to ScoreBuzz Extra first (the main channel only
// when Extra is full and a main place is not needed by a top-league game), and `boards` replaces streams.boards; a board with
// "ch": "overflow" runs on ScoreBuzz Extra instead of the main channel. After `until` the usual rules apply again.
// "mainWait": ["nba", "nhl"] + "mainWaitMinutes": N: a game of those leagues that finds the main channel full is not sent to Extra
// while its start is more than N minutes away; it is listed under "skipped" (reason "waiting for a main-channel place") and placed
// by the next run, or by the re-plan that follows a stopped stream. Inside N minutes it takes Extra as usual, so it is never missed.
const TN = cfg.tonight && cfg.tonight.until && now < Date.parse(cfg.tonight.until) ? cfg.tonight : null;
// OUR OWN FEED (owner, 12 Dec 2026: "cover max leagues from espn or our feed doesnt matter but keep covering max leagues").
// "streams": {"sbFeed": {"on": true, "top": ["<our league id>", ...], "skip": [...], "low": "<regex on the league name>", "minRatio": 0.6}}
// adds the competitions of scorebuzz.net's own live list as free-slot leagues "sb<id>" (tools/live/sbfeed.js): the ones ESPN has no
// current data for (Malaysia, Indonesia, J2, Saudi First Division, Romania Liga 2 ...). A league takes part once its games have
// been seen with a live tracker (tools/live/sb_leagues.json, learned on every run); the leagues in `top` (the ones the owner
// named) take part from the start, rank with the fillTop leagues, and drop out only if two of their games ran without a tracker.
// `low` (youth, reserve and friendly competitions by default) come after every other free-slot league. A game that ESPN also
// lists under one of our stream leagues is left to ESPN (same teams, kick-off within 2.5 h), and so is a league seen there twice.
const sbfeed = feed.sbfeed;
const SB = cfg.sbFeed && cfg.sbFeed.on ? cfg.sbFeed : null;
const SBLOW = new Set(), SBTOP = new Set(), ESPN_LEAGUES = cfg.leagues.slice();
const isSb = (lg) => /^sb\d+$/.test(String(lg));
const iso = (t) => new Date(t).toISOString().replace(/\.\d+Z$/, 'Z');
// Staggered starts (18 Dec 2026): 9 main streams scheduled for the same second hit YouTube's PLATFORM_RATE_LIMITED and
// one broadcast stayed empty. Each slot starts (slot number mod 12) x 20 s after the round time, the same on every run.
const stag = (name) => ((parseInt(String(name).replace(/\D/g, ''), 10) || 0) % 12) * 20e3;
const favs = (settings.teams || []).map((t) => String(t).toUpperCase());

function hoursFor(league) {
  return cfg.hours[league] ?? (feed.LEAGUES[league]?.soccer ? cfg.hours.soccer : cfg.hours[{ fcs: 'ncaaf', ncaad2: 'ncaaf', pwhl: 'nhl' }[league]] ?? (league === 'ncaab' ? 2.75 : 3.5));
}

// per-sport music (playlists listed in music.ordered keep their order): a freshly shuffled copy of that sport's playlist for the project's Music layer
function musicFor(g, key) {
  const M = settings.music || {};
  const sport = feed.LEAGUES[g.league]?.soccer ? 'soccer' : g.league;
  const pl = (M.sports || {})[sport] || (M.sports || {})[feed.LEAGUES[g.league]?.sport];      // a league without its own entry uses its sport's (ncaab → nba, pwhl → nhl)
  const list = Object.entries((M.playlists || {})[pl] || {});
  if (!(M.ordered || []).includes(pl)) for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  const layerId = (M.layers || {})[key];
  return list.length && layerId ? { layerId, volume: (M.volumes || {})[pl] ?? M.volume ?? 3, titles: list.map((x) => x[0]), files: list.map((x) => ({ fileId: x[1] })) } : null;
}

const tagify = (x) => String(x).normalize('NFD').replace(/[^A-Za-z0-9 ]/g, '').split(/\s+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join('');
function hashtags(g) {
  const L = feed.LEAGUES[g.league] || {};
  const [t1, t2] = g.matchup.split(' vs ');
  // US teams by nickname (Lakers), football clubs by city/club name (Leeds, Man City, Real Madrid), not 'United'/'Hotspur'
  const TWO = /^(Manchester|Real|Atletico|Atlético|Athletic|Inter|AC|AS|Aston|West|Nottingham|Crystal|Sheffield|Paris|Red|New|Sporting|Rayo|Celta|San|Las|St\.?)$/;
  const nick = (t) => { const w = t.replace(/^(FC|AFC|CF|SC|CD|UD|RC|SD|SSC|US|OGC|RC) /, '').split(' '); return !L.soccer ? t.split(' ').pop() : TWO.test(w[0]) && w[1] ? w[0].replace('Manchester', 'Man') + ' ' + w[1] : w[0]; };
  // football: the same short names as the title (Dortmund, Man City, RB Leipzig), without FC/AFC (24 Nov 2026: was
  // first word only, which gave #ArsenalVsBorussia)
  const short = (i, t) => (L.soccer && g.short?.[i] ? g.short[i].replace(/^(FC|AFC|CF|SC|SSC) /, '') : nick(t));
  const n1 = short(0, t1), n2 = short(1, t2);
  const lg = tagify(L.name || L.label || g.league.toUpperCase());
  return [...new Set([`#${lg}`, `#${tagify(n1)}Vs${tagify(n2)}`, `#${tagify(t1)}`, `#${tagify(t2)}`, `#${tagify(n1)}Vs${tagify(n2)}Live`, `#${lg}Live`, '#LiveStream', L.soccer ? '#Football' : '', '#ScoreBuzz'].filter(Boolean))];
}

// YouTube tags, for when the API (or the Studio) can take them: league, both teams, matchup and generic live-score terms
function ytTags(g) {
  const L = feed.LEAGUES[g.league] || {};
  const [t1, t2] = g.matchup.split(' vs ');
  const lg = L.name || L.label;
  return [`${g.matchup} live`, g.matchup, `${t1} vs ${t2} live stream`, `${t1} live`, `${t2} live`, `${lg} live`, `${lg} live stream`, `${lg} live score`, `${t1} game today`, `${t2} game today`, 'live scoreboard', 'play by play', 'scorebuzz'];
}

function describe(g, music) {
  const t = new Date(g.start);
  const et = t.toLocaleString('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', minute: '2-digit' });
  const uk = t.toLocaleString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' });
  const lines = g.description.split('\n').filter((l) => !l.startsWith('#') && l !== undefined);
  const blank = lines.indexOf('');
  // football also gets Central European time (most UCL/LaLiga/Serie A viewers)
  const cet = t.toLocaleString('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' });
  lines.splice(blank < 0 ? 1 : blank, 0, `Start: ${et} ET / ${uk} UK${feed.LEAGUES[g.league]?.soccer ? ` / ${cet} CET` : ''}.`);
  // hashtags: YouTube shows the first three above the title and indexes them like tags (the LiveReacting API
  // can't set YouTube tags or category, so the per-game keywords live here and in the title)
  lines.push(hashtags(g).join(' '));
  lines.push(...musicCredit(music));
  return lines.join('\n');
}
// the licence line the music needs, whatever the rest of the description says
function musicCredit(music) {
  const kevin = (music?.titles || []).filter((t) => !t.startsWith('ScoreBuzz'));
  return kevin.length ? ['', 'Music by Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0 (https://creativecommons.org/licenses/by/4.0/):', kevin.join(' · ')] : [];
}

async function games(extra) {
  const out = new Map();
  const ymd = (t) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'America/New_York' }).replace(/-/g, '');
  for (const lg of [...new Set([...cfg.leagues, ...extra])]) {
    if (!feed.LEAGUES[lg]) continue;
    if (feed.LEAGUES[lg].sb) { try { for (const g of await feed.list(lg)) out.set(`${lg}:${g.id}`, g); } catch (e) { /* feed hiccup */ } continue; }
    for (const day of [ymd(now - 86400e3), ymd(now), ymd(now + 86400e3)]) {
      try { for (const g of await feed.list(lg, day)) out.set(`${lg}:${g.id}`, g); } catch (e) { /* no games / ESPN hiccup */ }
    }
  }
  return out;
}

(async () => {
  const file = process.argv[2];
  if (!file) { console.error('usage: node tools/live/plan_streams.js projects.json [--write]'); process.exit(1); }
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  const keyed = (Array.isArray(raw) ? raw : raw.projects || []).map((p) => {
    const m = /^slot\s*(\d+)$/i.exec(String(p.name).trim());
    const key = /^scorebuzz main$/i.test(String(p.name).trim()) ? 'main' : m ? m[1] : null;
    return key ? { ...p, key } : null;
  }).filter(Boolean);
  // 21 Dec 2026: manualSlots projects still hold a place on their YouTube channel (the darts board on Slot 19 made main 11 live
  // and YouTube refused Athletic-Betis), so the per-channel count below includes them
  const manualP = keyed.filter((p) => ((settings.streams || {}).manualSlots || []).map(String).includes(p.key));
  const projects = keyed
    // streams.manualSlots: projects run by hand (owner, 7 Dec 2026: vertical-canvas test with "Disable Auto-start" on Slot 1).
    // The planner neither assigns, starts, stops nor cancels them; the end watch still stops them after the final whistle.
    .filter((p) => !((settings.streams || {}).manualSlots || []).map(String).includes(p.key));

  const slots = { ...(settings.slots || {}) };
  let sbNews = [];
  if (SB) {
    try { const r = await sbfeed.learn(); sbNews = r.news || []; } catch (e) { /* the feed is down: the leagues learned so far still count */ }
    sbfeed.register(feed.LEAGUES);
    const Ln = sbfeed.learned(), skip = new Set((SB.skip || []).map(String)), top = (SB.top || []).map(String);
    const low = new RegExp(SB.low || 'U\\d\\d|Primavera|Reserve|Youth|Premier League 2|Premier League Cup|Friendly|Regionalliga|Tercera|Segunda Rfef|Serie D|3\\. Lig|Amateur|National Division 1', 'i');
    const bad = (lid) => { const v = Object.values((Ln[lid] || {}).g || {}); return v.length >= 2 && !v.some(Boolean); };
    const ok = (lid) => !skip.has(lid) && Ln[lid] && (sbfeed.eligible(lid, SB.minRatio) || (top.includes(lid) && !bad(lid)));
    const keys = top.filter(ok).map((l) => 'sb' + l);
    keys.forEach((k) => SBTOP.add(k));
    const rest = Object.keys(Ln).filter((l) => ok(l) && !top.includes(l));
    const isLow = (l) => low.test(`${Ln[l].c} ${Ln[l].n}`);
    for (const l of rest.filter((l) => !isLow(l))) keys.push('sb' + l);
    for (const l of rest.filter(isLow)) { keys.push('sb' + l); SBLOW.add('sb' + l); }
    cfg.leagues = [...cfg.leagues, ...keys.filter((k) => !cfg.leagues.includes(k))];
    cfg.fill = [...(cfg.fill || []), ...keys];
    cfg.fillTop = [...(cfg.fillTop || []), ...SBTOP];
  }
  // also look up leagues of games already on a project (e.g. a pinned Europa League match) so they can be stopped
  const all = await games([settings.pin, ...Object.values(slots)].filter(Boolean).map((a) => a.league));
  if (SB) {
    const espn = [...all.values()].filter((g) => !g.sb && feed.LEAGUES[g.league] && feed.LEAGUES[g.league].soccer && ESPN_LEAGUES.includes(g.league));
    const Ln = sbfeed.learned(); const seenLg = new Set();
    for (const g of all.values()) {
      if (!g.sb) continue;
      const hit = espn.find((e) => sbfeed.sameGame(g, e, !!feed.LEAGUES[e.league].women));
      const e = Ln[g.sb.lid] || {};
      if (hit) {
        g.dupOf = `${hit.league}:${hit.id}`;
        // remember the ESPN league these games are found under (counted once a run per league); twice = the whole league is ESPN's
        if (!seenLg.has(g.sb.lid)) { seenLg.add(g.sb.lid); if (e.espn === hit.league) { if ((e.en || 0) < 9) e.en = (e.en || 0) + 1; } else { e.espn = hit.league; e.en = 1; } }
      } else if (e.espn && (e.en || 0) >= 2 && ESPN_LEAGUES.includes(e.espn)) g.dupOf = e.espn;
    }
  }
  const getA = (k) => (k === 'main' ? settings.pin : slots[k]) || null;
  const setA = (k, v) => { if (k === 'main') settings.pin = v; else if (v) slots[k] = v; else delete slots[k]; };

  const actions = [];
  const busy = new Set();     // game keys already covered by a project
  const free = [];
  const OFF = /CANCELED|CANCELLED|POSTPONED|ABANDONED|FORFEIT/;
  const ending = [];          // finished games still in their grace period: watch_ends.js stops them
  const est = endGrace.load();
  const grace = endGrace.graceOf(settings);
  for (const p of projects) {
    const a = getA(p.key);
    const gk = a ? `${a.league}:${a.event}` : null;
    const g = gk ? all.get(gk) : null;
    const st = p.liveStatus;
    const running = st === 'LIVE' || st === 'PREPARING';
    const over = g && (g.state === 'post' || OFF.test(g.status));
    if (running) {
      const o = g && !OFF.test(g.status) ? endGrace.observe(est, gk, over, grace, now) : null;
      if (over && o && !o.due) { ending.push({ project: p.name, matchup: g.matchup, status: g.status, stopAt: iso(o.stopAt) }); busy.add(gk); }
      else if (over) { actions.push({ type: 'stop', projectId: p.id, project: p.name, reason: `${g.matchup} is over (${g.status})` }); setA(p.key, null); }
      else if (gk) busy.add(gk);   // still on (or a game we can't see: leave it alone)
      continue;
    }
    if (st === 'SCHEDULED' || p.scheduledLivesCount > 0) {
      if (over) { actions.push({ type: 'cancel', projectId: p.id, project: p.name, reason: `${g.matchup} is off (${g.status})` }); setA(p.key, null); }
      else if (gk) busy.add(gk);
      continue;
    }
    // offline with no schedule
    if (g && g.state === 'in') {
      const left = Math.max(60 * MIN, new Date(g.start).getTime() + hoursFor(g.league) * 3600e3 - now);
      actions.push({ type: 'restart', projectId: p.id, project: p.name, title: g.title, durationSec: Math.round(left / 1000), reason: `${g.matchup} still live, stream had ended` });
      busy.add(gk);
      continue;
    }
    if (g && g.state === 'pre') {     // assigned but never scheduled (failed run): reassign below
      setA(p.key, null);
    } else if (a) setA(p.key, null);
    free.push(p);
  }

  // concurrency cap: running + scheduled + restarted projects all count against maxLive; new games beyond it go
  // to skipped (lowest priority first, since `want` is sorted by priority)
  const stopped = new Set(actions.filter((x) => x.type === 'stop' || x.type === 'cancel').map((x) => x.projectId));
  let occupied = projects.filter((p) => !stopped.has(p.id) && (p.liveStatus === 'LIVE' || p.liveStatus === 'PREPARING' || p.liveStatus === 'SCHEDULED' || p.scheduledLivesCount > 0)).length
    + actions.filter((x) => x.type === 'restart').length;

  const fav = (g) => g.abbrs.some((x) => favs.includes(String(x).toUpperCase()));
  const pri = (g) => cfg.leagues.indexOf(g.league);
  const favX = (g) => g.league !== 'nba' && fav(g);
  // NFL and NHL rank ahead of every other league even when those games are already in progress (24 Nov 2026: an
  // in-progress MLS game had pushed the 02:40 NHL Kraken-Ducks out at the cap; owner, 18 Nov: never miss an NHL game)
  // "streams": {"must": [{"league": "ncaaws", "event": "<ESPN id>"}]} (owner, 12 Dec 2026, the two NCAA soccer finals: "guaranteed a
  // place on main whatever else is on"): that game ranks with NFL / NHL, is never a free-slot game, and when the main channel is
  // full a lower stream on main gives way to it (a free-slot game first, then the lowest-ranked single NBA game).
  const MUST = new Set((cfg.must || []).map((m) => `${m.league}:${m.event}`)), must = (g) => !g.board && MUST.has(`${g.league}:${g.id}`);
  const top = (g) => (g.league === 'nfl' || g.league === 'nhl' || must(g)) ? 1 : 0;
  // "streams": {"fill": [leagues]} (owner, 27 Nov 2026: cover every football league we have full data for; small games get
  // more views than big ones): these take only the slots nothing else wants, after every other league including the NBA
  // owner, 23 Dec 2026 ("check which streams got high views today on main, cover those on main"): streams.hot = the leagues
  // whose streams get the most views (tools/live/yt_league_views.js, both channels). They rank with the main leagues (ahead of
  // every other free-slot league), never wait behind the main-league reserve, and take a main place from an ordinary free-slot
  // game that is not on air yet when main is full.
  const HOT = new Set(cfg.hot || []);
  const fill = (g) => (g.board ? (g.rank === 'last' ? 1 : 0) : must(g) ? 0 : HOT.has(g.league) ? 0 : (cfg.fill || []).includes(g.league) ? 1 : 0);
  // NBA ranks after the other main leagues (below); college basketball (22 Dec 2026, no longer a free-slot league) ranks with it,
  // after the NBA games by league order, so a busy college night never pushes NBA games off the main channel
  const LAST = (g) => (g.league === 'nba' || g.league === 'ncaab') ? 1 : 0;
  const want = [...all.values()].filter((g) => {
    if (!cfg.leagues.includes(g.league) || busy.has(`${g.league}:${g.id}`) || OFF.test(g.status)) return false;
    if (g.league === 'ncaaf' && g.rank > cfg.ncaafTop) return false;
    // "rankTop": {"ncaab": 25} = only games with a team ranked that high or better (college basketball has 100 games a day)
    if (cfg.rankTop && cfg.rankTop[g.league] && g.rank > cfg.rankTop[g.league]) return false;
    // a game whose teams are not known yet ("TBA vs TBA", "TBD")
    if (/\b(TBA|TBD)\b/.test(g.matchup)) return false;
    // our own feed: not a game ESPN streams, not one that is postponed / suspended, and once it is 10 minutes old only with a tracker
    if (g.sb && (g.dupOf || g.sb.x || (g.state === 'in' && !g.sb.p && now - new Date(g.start).getTime() > 10 * MIN))) return false;
    // "streams": {"onlyEvents": {"<league>": [ESPN event ids]}} streams only those games of that league (e.g. top Brasileirão games)
    if (cfg.onlyEvents && cfg.onlyEvents[g.league] && !cfg.onlyEvents[g.league].map(String).includes(String(g.id))) return false;
    // "streams": {"skipEvents": {"<league>": [ESPN event ids]}} never streams those games (owner, 26 Nov 2026: a delayed game showing wrong data)
    if (cfg.skipEvents && cfg.skipEvents[g.league] && cfg.skipEvents[g.league].map(String).includes(String(g.id))) return false;
    // 5 Dec 2026 (Dover v Leicester got a new stream at 19:02 UTC for a 17:15 kick-off and went on air for the last minutes):
    // a game that is not on air yet is not started once it is well into its second half / final period
    if (g.state === 'in') return !!g.board || now - new Date(g.start).getTime() < (feed.LEAGUES[g.league] && feed.LEAGUES[g.league].soccer ? 70 : g.league === 'nba' || g.league === 'nhl' ? 100 : 140) * MIN;
    // slots with YouTube Auto-start off (streams.manualGoLive) start earlier (streams.manualLeadMinutes), so look that far ahead
    const leadMax = (cfg.manualGoLive || []).length ? Math.max(cfg.leadMinutes, cfg.manualLeadMinutes || cfg.leadMinutes) : cfg.leadMinutes;
    return g.state === 'pre' && new Date(g.start).getTime() - leadMax * MIN <= now + cfg.lookaheadMinutes * MIN;
  }).sort((a, b) => fill(a) - fill(b) || LAST(a) - LAST(b) || top(b) - top(a) || (b.state === 'in') - (a.state === 'in') || favX(b) - favX(a) || pri(a) - pri(b) || fav(b) - fav(a) || (b.winPct ?? 0.5) - (a.winPct ?? 0.5) || a.start.localeCompare(b.start));
  // FILL SPREAD (owner, 1 Dec 2026: "cover the maximum football leagues possible"): among fill games, a league's 2nd game only
  // comes after every other league's 1st, its 3rd after every 2nd, and so on (streams already running count), so the free
  // places go to as many different leagues as possible. Order inside each round keeps the sort above.
  {
    const run = {};
    for (const q of projects) { const a = getA(q.key); if (a && !a.board && (cfg.fill || []).includes(a.league) && !stopped.has(q.id) && (q.liveStatus === 'LIVE' || q.liveStatus === 'PREPARING' || q.liveStatus === 'SCHEDULED' || q.scheduledLivesCount > 0)) run[a.league] = (run[a.league] || 0) + 1; }
    const firstFill = want.findIndex((g) => fill(g));
    if (firstFill >= 0) {
      const head = want.slice(0, firstFill), tail = want.slice(firstFill), seen = { ...run };
      // streams.tonight.fillFirst (10 Dec 2026, Conference League on Extra): these secondary leagues come before every other
      // secondary league tonight, all of their games, without the spread across leagues
      const ff = (g) => !!(TN && Array.isArray(TN.fillFirst) && TN.fillFirst.includes(g.league));
      const fills = tail.filter((g) => fill(g) && !g.board).map((g, i) => ({ g, i, round: ff(g) ? 0 : (seen[g.league] = (seen[g.league] || 0) + 1) }));
      // owner, 1 Dec 2026: secondary leagues in two tiers (streams.fillTop first), each league's biggest game first (the sort
      // above already orders a league's games by the two teams' win %), spread so many leagues get a place
      const tier = (g) => (ff(g) ? -1 : (cfg.fillTop || []).includes(g.league) ? 0 : SBLOW.has(g.league) ? 2 : 1);
      fills.sort((a, b) => tier(a.g) - tier(b.g) || a.round - b.round || a.i - b.i);
      const rest = tail.filter((g) => !(fill(g) && !g.board));
      want.length = 0; want.push(...head, ...fills.map((x) => x.g), ...rest);
    }
  }
  // NBA always ranks after every other league, even when its games are already in progress (22 Nov 2026: an in-progress
  // NBA game had pushed the 02:00 NHL Mammoth-Ducks out at the cap)
  // favourite NBA teams lead only within the NBA, never ahead of NHL (owner, 18 Nov 2026: never miss an NHL game; drop only NBA)
  // within a league, better teams (higher average win %) first, so the cap drops the lowest-ranked games (owner, 18 Nov 2026)

  // ALL-GAMES BOARDS (owner, 30 Nov 2026: "run a NBA multi game stream & if we have a slot free also run a NHL multi game stream").
  // "streams": {"boards": [{"league": "nba", "rank": "nba"}, {"league": "nhl", "rank": "last"}]}: one stream showing every game of
  // that league tonight (docs/live/multi.html), from 30 min before the first game to the end of the last. rank "nba" = ahead of
  // every single NBA game (it shows the NBA games that get no stream of their own) but behind every other main league; rank
  // "last" = only a place nothing else wants (behind every fill game, and the first to give way). Needs 3+ games that night.
  const XID = ((cfg.channels || []).find((c) => c.role === 'overflow' && !c.off) || {}).id || '';      // ScoreBuzz Extra, when it is in use
  const boardOn = new Set(projects.filter((q) => { const a = getA(q.key); return a && a.board && (q.liveStatus === 'LIVE' || q.liveStatus === 'PREPARING' || q.liveStatus === 'SCHEDULED' || q.scheduledLivesCount > 0) && !stopped.has(q.id); }).map((q) => { const a = getA(q.key); return `${a.board}:${XID && a.ch === XID ? 'overflow' : ''}`; }));      // per channel (11 Dec 2026: the NBA board on main AND on Extra)
  for (const b of (TN && Array.isArray(TN.boards) ? TN.boards : cfg.boards) || []) {
    const bk = `${b.league}:${b.ch === 'overflow' && XID ? 'overflow' : ''}`;
    if (!feed.LEAGUES[b.league] || boardOn.has(bk)) continue;
    boardOn.add(bk);
    const night = [...all.values()].filter((g) => g.league === b.league && !OFF.test(g.status) && g.state !== 'post' && new Date(g.start).getTime() < now + 16 * 3600e3 && new Date(g.start).getTime() > now - 6 * 3600e3);
    if (night.length < 3) continue;
    const first = Math.min(...night.map((g) => new Date(g.start).getTime())), last = Math.max(...night.map((g) => new Date(g.start).getTime()));
    if (first - cfg.leadMinutes * MIN > now + cfg.lookaheadMinutes * MIN) continue;
    const L = feed.LEAGUES[b.league], name = L.name || L.label;
    const bg = { board: b.league, rank: b.rank || 'last', league: b.league, id: null, state: night.some((g) => g.state === 'in') ? 'in' : 'pre', start: iso(first), lastStart: last, matchup: `${name} all games (${night.length})`, winPct: 9, abbrs: [], night, ch: b.ch || '' };
    if (bg.rank === 'nba') { const i = want.findIndex((g) => g.league === 'nba' || fill(g)); want.splice(i < 0 ? want.length : i, 0, bg); } else want.push(bg);
  }
  // CHANNELS (owner, 1 Dec 2026: football on its own YouTube channel, ScoreBuzz = US sports only).
  // "streams": {"channels": [{"name", "id" (LiveReacting destination id), "sport": "soccer"|"other", "slots": ["1",..,"main"],
  // "max": N}]}: a game only takes a free project of its channel, at most `max` streams per channel (YouTube refuses new
  // broadcasts past ~10 live/scheduled on one channel), and each assign carries destinationIds so the project streams there.
  const CH = Array.isArray(cfg.channels) && cfg.channels.length ? cfg.channels : null;
  // owner, 1 Dec 2026 (evening): ONE main channel for every sport (the monetized "ScoreBuzz", role "main") and "ScoreBuzz Extra"
  // (role "overflow") for games that don't fit. Any slot can stream to either channel: the channel is chosen per game and kept in
  // settings.slots[N].ch; slots assigned before this change fall back to their old fixed range (c.legacySlots).
  const chById = (id) => (CH ? CH.find((c) => c.id === id) || null : null);
  const chOf = (key) => { if (!CH) return null; const a = getA(key); if (a && a.ch) return chById(a.ch);
    return CH.find((c) => (c.legacySlots || []).map(String).includes(String(key))) || null; };
  const MAIN = CH ? CH.find((c) => c.role === 'main') || CH[0] : null, OVER = CH ? CH.find((c) => c.role === 'overflow' && !c.off) || null : null;   // "off": true = channel unavailable (10 Dec 2026: YouTube removed ScoreBuzz Extra), nothing new is placed on it
  const busyP = (q) => q.liveStatus === 'LIVE' || q.liveStatus === 'PREPARING' || q.liveStatus === 'SCHEDULED' || q.scheduledLivesCount > 0;
  const chAdded = new Map(), usAdded = new Map();
  const restartIds = () => new Set(actions.filter((x) => x.type === 'restart').map((x) => x.projectId));
  const onCh = (c) => projects.filter((q) => chOf(q.key) === c && !stopped.has(q.id) && !gone.has(q.id) && (busyP(q) || restartIds().has(q.id)))
    .concat(manualP.filter((q) => chOf(q.key) === c && busyP(q)));
  const chUsed = (c) => onCh(c).length + (chAdded.get(c) || 0);
  const isUS = (lg) => !feed.LEAGUES[lg]?.soccer;
  const usUsed = (c) => onCh(c).filter((q) => isUS(getA(q.key)?.league || '')).length + (usAdded.get(c) || 0);
  // "usRamp": [["<ISO>", N], ...] on the main channel: until that time at most N US-sport streams there (owner agreed to bring US
  // sports onto the monetized channel gradually over a week)
  const usCap = (c) => { for (const [until, n] of c.usRamp || []) if (now < Date.parse(until)) return n; return Infinity; };
  const pickCh = (g) => {
    if (!CH) return null;
    // owner, 1 Dec 2026 21:00 PKT: every game goes to the main channel; ScoreBuzz Extra only when the main channel is full
    // owner, 5 Dec 2026: the NBA and NHL all-games boards run on the main channel only, when it has a place
    // owner, 6 Dec 2026: the top leagues (settings streams.mainFirst: the big five, MLS, European club competitions, NBA, NHL,
    // NFL, MLB, college football) go to the main channel first and to Extra only when main is full; every other league goes
    // to ScoreBuzz Extra first and to main only when Extra is full
    // owner, 6 Dec 2026 12:52 PKT (replaces the rule above): "anytime main channel is free first start on main no matter what
    // league it is, when its full then go to extra" (J1 did well on main on 5 Dec). The top leagues still rank first for the
    // places (league order), so they are placed before the others. streams.mainFirst is kept but no longer used.
    // owner, 9 Dec 2026 (streams.tonight): a board marked "ch": "overflow" runs on ScoreBuzz Extra; football goes to Extra first
    const soc = !!(feed.LEAGUES[g.league] && feed.LEAGUES[g.league].soccer);
    // owner, 10 Dec 2026 ("and cover Conference League on extra"): streams.tonight.extraOnly leagues go to ScoreBuzz Extra only
    const xOnly = !!(TN && OVER && !g.board && Array.isArray(TN.extraOnly) && TN.extraOnly.includes(g.league));
    const order = xOnly ? [OVER] : g.board ? [g.ch === 'overflow' && OVER ? OVER : MAIN] : TN && TN.soccerExtra && soc && OVER ? [OVER, MAIN] : [MAIN, OVER];
    // owner, 8 Dec 2026 ("big games tonight, want to make sure all have mobile ready streams"): a game outside the top leagues
    // (streams.mainFirst) uses the main channel only if that still leaves a main place for every top-league game starting in
    // the 200 minutes after its own kick-off (streams.mainReserveMinutes), so an afternoon of secondary games can't push the evening's Champions League,
    // NBA or NHL games onto ScoreBuzz Extra.
    const topLg = (lg) => !Array.isArray(cfg.mainFirst) || cfg.mainFirst.includes(lg) || HOT.has(lg);
    const reserve = () => {
      if (topLg(g.league) || must(g)) return 0;
      // a secondary game holds its slot until about 2 h after its kick-off, so count the top games that start before then (+1 h lead)
      const horizon = Math.max(now, new Date(g.start).getTime()) + (cfg.mainReserveMinutes || 200) * MIN;
      return [...all.values()].filter((x) => (topLg(x.league) || must(x)) && cfg.leagues.includes(x.league) && !placed.has(`${x.league}:${x.id}`) && !busy.has(`${x.league}:${x.id}`)
        && x.state === 'pre' && new Date(x.start).getTime() <= horizon && !(cfg.skipEvents?.[x.league] || []).map(String).includes(String(x.id))
        && !(cfg.rankTop?.[x.league] && x.rank > cfg.rankTop[x.league]) && !(x.league === 'ncaaf' && x.rank > cfg.ncaafTop) && !/\b(TBA|TBD)\b/.test(x.matchup || '')).length;      // only games that would really get a stream
    };
    for (const c of order.filter(Boolean)) {
      // streams.tonight.chMax {"<channel id>": N}: that channel's limit for tonight (10 Dec 2026: Extra 7 while main keeps 9 for
      // the Europa League, still 16 streams in all)
      const mx = (TN && TN.chMax && TN.chMax[c.id]) || c.max;
      if (mx && chUsed(c) + (c === MAIN ? reserve() : 0) >= mx) continue;
      if (isUS(g.league) && usUsed(c) >= usCap(c)) continue;
      return c;
    }
    return null;
  };
  // slots first; Main last (it is the "best game" channel and falls back to auto when unassigned)
  free.sort((a, b) => (a.key === 'main') - (b.key === 'main') || Number(a.key) - Number(b.key));
  const skipped = [];
  const gone = new Set();
  const placed = new Set();      // games given a project in this run (for the main-channel reserve)
  for (const g of want) {
    // streams.tonight.mainWait (owner, 9 Dec 2026: every NBA and NHL game on the main channel): main is full now, the game is
    // still far enough away: leave it for the next run instead of putting it on ScoreBuzz Extra
    // owner, 10 Dec 2026 ("make sure we cover all Europa League games on main channel today"): a negative mainWaitMinutes keeps
    // the game waiting for a main place until that many minutes AFTER kick-off (the place comes when an earlier game ends and
    // the manager re-plans); only then may it go to ScoreBuzz Extra, so it is not left without a stream
    const mwMin = TN && Number.isFinite(TN.mainWaitMinutes) ? TN.mainWaitMinutes : 35;
    if (TN && MAIN && OVER && !g.board && Array.isArray(TN.mainWait) && TN.mainWait.includes(g.league) && (g.state === 'pre' || (mwMin < 0 && g.state === 'in'))
      && new Date(g.start).getTime() - now > mwMin * MIN && MAIN.max && chUsed(MAIN) >= MAIN.max) {
      // streams.tonight.mainWaitHold (9 Dec 2026 22:06 PKT, Champions League games that end up on Extra): the game will need a
      // stream later, so keep it one now: an ordinary (Auto-start) project, one of the concurrent streams and one of Extra's
      // places are left unused by the smaller games placed after it. Otherwise it found only manual Go Live projects free
      // and waited on Extra, where the backup go-live is unproven.
      if (TN.mainWaitHold) {
        const mgh = (cfg.manualGoLive || []).map(String), hi = free.findIndex((x) => !mgh.includes(x.key));
        if (hi >= 0) free.splice(hi, 1);
        occupied++; chAdded.set(OVER, (chAdded.get(OVER) || 0) + 1);
      }
      skipped.push({ league: g.league, event: g.id, matchup: g.matchup, start: g.start, reason: 'waiting for a main-channel place' }); continue;
    }
    // at the cap, a game from the main leagues takes the place of a free-slot ("fill") stream: one that has not started yet
    // if there is one, else a running one (27 Nov 2026: fill games must never cost an NFL / NHL / NBA / top-league stream)
    if (occupied >= cfg.maxLive && !fill(g)) {
      const cands = projects.filter((q) => !stopped.has(q.id) && !gone.has(q.id) && !MUST.has(`${getA(q.key)?.league}:${getA(q.key)?.event}`) && (((cfg.fill || []).includes(getA(q.key)?.league) && !HOT.has(getA(q.key)?.league) && !getA(q.key)?.board) || getA(q.key)?.boardRank === 'last')
        && (q.liveStatus === 'LIVE' || q.liveStatus === 'PREPARING' || q.liveStatus === 'SCHEDULED' || q.scheduledLivesCount > 0)
        && !(HOT.has(g.league) && (q.liveStatus === 'LIVE' || q.liveStatus === 'PREPARING')));      // a high-views league game never cuts a stream already on air
      const live = (q) => (q.liveStatus === 'LIVE' || q.liveStatus === 'PREPARING') ? 1 : 0;
      // 19 Dec 2026: only a stream whose place this game can really use gives way (the NHL board on main was stopped for an FCS
      // game that may not take a main place, so the game stayed "channels full" and the board was started again)
      const helps = (q) => { if (!CH) return true; gone.add(q.id); const ok = !!pickCh(g); gone.delete(q.id); return ok; };
      const q = cands.sort((x, y) => live(x) - live(y)).find(helps);
      if (q) {
        const was = getA(q.key);
        actions.push({ type: live(q) ? 'stop' : 'cancel', projectId: q.id, project: q.name, reason: `free-slot game (${was.note || was.league}) gives way to ${g.matchup}` });
        setA(q.key, null); gone.add(q.id); occupied--;
      }
    }
    // still at the cap and this is an NHL / NFL game: the lowest-ranked NBA stream gives way (owner, 18 + 27 Nov 2026:
    // never miss an NHL game; drop fill games first, then only the lowest-ranked NBA games). Finished NBA games still in
    // their grace period (any league) go first, then NBA games not started yet, then live ones; lowest average win % first.
    // an all-games board never takes a running game's place (rank "last" = only a place nothing else wants; 1 Dec 2026: the NHL
    // board had stopped the live Nets-Thunder stream)
    if (occupied >= cfg.maxLive && top(g) && !g.board) {
      const restarting = new Set(actions.filter((x) => x.type === 'restart').map((x) => x.projectId));
      const nbaG = (q) => { const a = getA(q.key); return a && a.league === 'nba' ? (a.board ? { winPct: 9, matchup: 'NBA all games' } : all.get(`nba:${a.event}`)) : null; };      // the NBA board goes last
      const live = (q) => (q.liveStatus === 'LIVE' || q.liveStatus === 'PREPARING') ? 1 : 0;
      // a game of any league that is already over and only running out its 10-15 min grace gives way before any NBA game
      const graceP = (q) => ending.some((e) => e.project === q.name);
      const stage = (q) => graceP(q) ? 0 : live(q) ? 2 : 1;
      const cands = projects.filter((q) => !stopped.has(q.id) && !gone.has(q.id) && !restarting.has(q.id) && (graceP(q) || getA(q.key)?.league === 'nba')
        && (q.liveStatus === 'LIVE' || q.liveStatus === 'PREPARING' || q.liveStatus === 'SCHEDULED' || q.scheduledLivesCount > 0));
      const q = cands.sort((x, y) => stage(x) - stage(y) || ((nbaG(x)?.winPct ?? 0.5) - (nbaG(y)?.winPct ?? 0.5)))[0];
      if (q) {
        const was = getA(q.key);
        const wg = nbaG(q);
        const what = graceP(q) ? `finished game (${ending.find((e) => e.project === q.name).matchup}, grace period)` : `NBA game (${wg ? wg.matchup : was.note || was.event})`;
        actions.push({ type: live(q) ? 'stop' : 'cancel', projectId: q.id, project: q.name, reason: `${what} gives way to ${g.league.toUpperCase()} ${g.matchup}` });
        const i = ending.findIndex((e) => e.project === q.name); if (i >= 0) ending.splice(i, 1);
        setA(q.key, null); gone.add(q.id); occupied--;
      }
    }
    // a "must" game and the main channel is full: one lower stream ON MAIN gives way, so the game gets a main place and the
    // other game can be planned again on ScoreBuzz Extra. Free-slot games first, then single NBA games (lowest win % first);
    // streams not started yet before running ones. NFL, NHL, the other main leagues, boards and other must games never give way.
    if (must(g) && MAIN && MAIN.max && chUsed(MAIN) >= MAIN.max) {
      const liveM = (q) => (q.liveStatus === 'LIVE' || q.liveStatus === 'PREPARING') ? 1 : 0;
      const kind = (q) => { const a = getA(q.key); if (!a || a.board || MUST.has(`${a.league}:${a.event}`)) return 9; return (cfg.fill || []).includes(a.league) ? 0 : a.league === 'nba' ? 1 : 9; };
      const wp = (q) => { const a = getA(q.key), x = a && all.get(`${a.league}:${a.event}`); return x && x.winPct != null ? x.winPct : 0.5; };
      const q = onCh(MAIN).filter((x) => kind(x) < 9).sort((x, y) => kind(x) - kind(y) || liveM(x) - liveM(y) || wp(x) - wp(y))[0];
      if (q) {
        const was = getA(q.key);
        actions.push({ type: liveM(q) ? 'stop' : 'cancel', projectId: q.id, project: q.name, reason: `${was.note || was.league} gives its main-channel place to ${g.matchup} (must game)` });
        const i = ending.findIndex((e) => e.project === q.name); if (i >= 0) ending.splice(i, 1);
        setA(q.key, null); gone.add(q.id); occupied--;
      }
    }
    // owner, 22 Dec 2026 ("make sure to stream majority of USA events like college basketball on main channel"), streams.usMain:
    // a US-sport game that finds the main channel full takes the place of a secondary football (free-slot) game on main that is
    // NOT on air yet; that game is planned again and goes to ScoreBuzz Extra. Streams already on air are never cut.
    if (((cfg.usMain && isUS(g.league)) || HOT.has(g.league)) && !g.board && MAIN && MAIN.max && chUsed(MAIN) >= MAIN.max) {
      const q = onCh(MAIN).filter((x) => { const a = getA(x.key); return a && !a.board && !MUST.has(`${a.league}:${a.event}`) && !isUS(a.league) && !HOT.has(a.league) && (cfg.fill || []).includes(a.league)
        && !(x.liveStatus === 'LIVE' || x.liveStatus === 'PREPARING') && !restartIds().has(x.id); })
        .sort((x, y) => { const ax = all.get(`${getA(x.key).league}:${getA(x.key).event}`), ay = all.get(`${getA(y.key).league}:${getA(y.key).event}`); return new Date(ay?.start || 0) - new Date(ax?.start || 0); })[0];
      if (q) {
        const was = getA(q.key);
        actions.push({ type: 'cancel', projectId: q.id, project: q.name, reason: `${was.note || was.league} (not on air yet) gives its main-channel place to ${HOT.has(g.league) ? 'high-views league ' : ''}${g.league.toUpperCase()} ${g.matchup}` });
        setA(q.key, null); gone.add(q.id); occupied--;
      }
    }
    if (occupied >= cfg.maxLive) { skipped.push({ league: g.league, event: g.id, matchup: g.matchup, start: g.start, reason: `cap ${cfg.maxLive}` }); continue; }
    const c = pickCh(g);
    if (CH && !c) { skipped.push({ league: g.league, event: g.id, matchup: g.matchup, start: g.start, reason: 'channels full' }); continue; }
    // an all-games board has no kick-off in its note, so yt_golive.js can't put it live: keep it off manualGoLive slots
    // (YouTube Auto-start off) while another free project exists (7 Dec 2026: the NBA board was about to land on Slot 1)
    // owner, 8 Dec 2026 ("big games tonight, want to make sure all have mobile ready streams"): a game going to the MAIN channel
    // takes a manualGoLive slot first (Auto-start off: the owner can set the vertical layout); games for Extra and boards take
    // an ordinary slot first. Games are placed in rank order, so the biggest main-channel games get the manual slots.
    const MG = (cfg.manualGoLive || []).map(String), toMain = !!(c && MAIN && c.id === MAIN.id && !g.board && (!Array.isArray(cfg.mainFirst) || cfg.mainFirst.includes(g.league)));   // top leagues only (streams.mainFirst)
    // streams.tonight: a game placed less than 30 min before its start (it waited for a main place) takes an ordinary slot
    // (YouTube Auto-start on), so it is on air at once instead of waiting for Go Live
    // 9 Dec 2026: the same for any game that has already kicked off or starts within 5 minutes (a competition added while its
    // games were in play: AFC Champions League Two): there is no time left to wait for Go Live
    const late = new Date(g.start).getTime() - now < (TN ? 30 : 5) * MIN;
    // a game of our own feed never takes the "ScoreBuzz Main" project: its page has no slot number to frame our stream screen
    // nor does an all-games board: without a slot number app.html ignores pin.multi and shows some single game (17 Dec 2026)
    const fits = (x) => !(g.sb || g.board) || x.key !== 'main';
    // streams.goLiveOut {"<channel id>": "<until, ISO>"} (15 Dec 2026): that channel's YouTube API quota is used up, so the backup
    // go-live can't put a manualGoLive slot live there. Until then its games take an ordinary (Auto-start) slot, and games for
    // the other channel take the manual ones (their backup go-live still works) so the ordinary slots last.
    const isOut = (id) => now < (Date.parse((cfg.goLiveOut || {})[id]) || 0), anyOut = Object.keys(cfg.goLiveOut || {}).some(isOut);
    const wantMG = c && isOut(c.id) ? false : anyOut && !g.board ? true : toMain && !late;
    let mi = free.findIndex((x) => fits(x) && (wantMG ? MG.includes(x.key) : !MG.includes(x.key)));
    if (mi < 0) mi = free.findIndex(fits);
    const p = mi < 0 ? null : free.splice(mi, 1)[0];
    if (!p) { skipped.push({ league: g.league, event: g.id, matchup: g.matchup, start: g.start, reason: 'no free project' }); continue; }
    occupied++;
    placed.add(`${g.league}:${g.id}`);
    if (c) { chAdded.set(c, (chAdded.get(c) || 0) + 1); if (isUS(g.league)) usAdded.set(c, (usAdded.get(c) || 0) + 1); }
    const dest = c && c.id ? { destinationIds: [c.id], channel: c.name } : {};
    if (g.board) {
      const L = feed.LEAGUES[g.league], name = L.name || L.label, startAt = new Date(g.start).getTime() - cfg.leadMinutes * MIN;
      const endAt = g.lastStart + hoursFor(g.league) * 3600e3, at = startAt - now > 4 * MIN ? iso(startAt + stag(p.name)) : 'now';
      const day = new Date(g.lastStart).toLocaleDateString('en-US', { timeZone: 'America/New_York', weekday: 'long', month: 'long', day: 'numeric' });
      setA(p.key, { league: g.league, event: null, multi: g.league, board: g.league, boardRank: g.rank, note: `${name} all games, ${day}`, ...(c ? { ch: c.id } : {}) });
      const music = musicFor(g, p.key);
      const list = g.night.slice().sort((x, y) => x.start.localeCompare(y.start)).map((x) => `${new Date(x.start).toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' })} ET · ${x.matchup}`);
      const title = `${name} Live Scores Tonight | All ${g.night.length} Games Live Scoreboard | ${day}`.slice(0, 100);
      const descr = [`Every ${name} game tonight on one live scoreboard: ${day}.`, '', 'Live scores, the clock and scores by period for every game, updated every few seconds, with a scores ticker along the bottom.', '', 'Tonight:', ...list, '',
        'This is a live scoreboard drawn from game data. It does not show game footage.', '', 'More live scores, standings and schedules: https://scorebuzz.net', '', ...(() => { const t = require('./telegram').lines(g.league, false); return t.length ? [...t, ''] : []; })(), `#${name.replace(/\W/g, '')} #${name.replace(/\W/g, '')}Scores #ScoreBuzz`, ...musicCredit(music)].join('\n');
      const tags = [`${name} live scores`, `${name} scores tonight`, `${name} live`, `${name} games tonight`, `${name} scoreboard`, 'live scores', ...g.night.slice(0, 8).map((x) => x.matchup)];
      actions.push({ type: 'assign', ...dest, projectId: p.id, project: p.name, league: g.league, event: null, board: g.league, title, angle: 'board', description: descr, tags, category: 'Sports', durationSec: Math.min(Math.round((endAt - Math.max(now, startAt)) / 1000), 9 * 3600), at,
        music: music && { layerId: music.layerId, volume: music.volume, files: music.files } });
      continue;
    }
    const kick = new Date(g.start).getTime();
    // owner, 7 Dec 2026: on slots with YouTube Auto-start off the stream waits on YouTube until the owner sets the vertical layout
    // ("Fit to phone width") and clicks Go Live, so it starts streams.manualLeadMinutes (60) before kick-off instead of 30;
    // tools/live/yt_golive.js puts any still waiting 15 minutes before kick-off live by itself
    const manual = (cfg.manualGoLive || []).map(String).includes(p.key);
    const startAt = kick - (manual ? cfg.manualLeadMinutes || 60 : cfg.leadMinutes) * MIN;
    const endAt = kick + hoursFor(g.league) * 3600e3;
    const at = startAt - now > 4 * MIN ? iso(startAt + stag(p.name)) : 'now';
    // a game still in play past its usual length (extra time, pens) gets at least an hour, like a restart; the end watch stops it at the final
    const dur = Math.max(g.state === 'in' ? 3600 : 60, Math.round((endAt - Math.max(now, startAt)) / 1000));
    // this game's own angle (tools/live/angle.js; owner 28 Nov 2026): the title and description lead with its story, the stream page
    // shows it on screen (slot.angle), the thumbnail carries its headline (slot.th) and the replay gets chapters + a report (the Ref line)
    let ang = null;
    if (!g.sb) try { ang = await Promise.race([angle(g.league, g.id), new Promise((_, no) => setTimeout(() => no(new Error('slow')), 20000))]); } catch (e) { ang = null; }
    const ref = `Ref: ${g.league}·${g.id}`;
    // owner, 8 Dec 2026 (after looking at Fry Irish, ~100k views a day): title test on football. Odd ESPN event id → the
    // capitals style "✅ LIVE | A VS B LIVE SCORE | LEAGUE LIVE SCOREBOARD" (same words as ours, so only the style differs);
    // even → our usual title. The slot keeps tt so views can be compared (tools/live/LIVE.md "Title test").
    const L0 = feed.LEAGUES[g.league] || {};
    const tt = cfg.titleTest?.on && L0.soccer && g.short ? (Number(g.id) % 2 ? 'caps' : 'plain') : '';
    const capsTitle = tt === 'caps' ? (() => { const sn = (x) => String(x).trim() + (L0.women && !/\(W\)$/.test(String(x).trim()) ? ' (W)' : '');
      const t = `✅ LIVE | ${sn(g.short[0])} VS ${sn(g.short[1])} LIVE SCORE | ${L0.name || L0.label} LIVE SCOREBOARD`.toUpperCase();
      return t.length <= 100 ? t : `✅ LIVE | ${sn(g.short[0])} VS ${sn(g.short[1])} | LIVE SCOREBOARD`.toUpperCase().slice(0, 100); })() : '';
    // college leagues whose stream shows the website's tracker (docs/live/app.html SB_LEAGUE): the site does not build a page
    // for every game, so look before the stream starts; without the page the slot carries sbtrk: 0 = built-in court / field
    const SITE_US = { ncaaf: 'american-football/college-football', fcs: 'american-football/college-football', ncaab: 'basketball/ncaa-basketball' };
    // "siteTrackerOff": ["ncaab"] keeps a league on the built-in court / field until its site tracker has been checked on a live game
    let noSite = (cfg.siteTrackerOff || []).includes(g.league);
    if (!noSite && SITE_US[g.league] && g.site) {
      try { const r = await fetch(`https://scorebuzz.net/${SITE_US[g.league]}/${g.site}/`, { method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(10000) }); noSite = r.status !== 200; } catch (e) { noSite = true; }
    }
    setA(p.key, { league: g.league, event: g.id, note: `${g.matchup}, ${iso(kick)}`, ...(c ? { ch: c.id } : {}), ...(tt ? { tt } : {}), ...(noSite ? { sbtrk: 0 } : {}), ...(g.sb ? { sb: { hid: g.sb.hid, aid: g.sb.aid, fx: g.sb.fx, lg: (feed.LEAGUES[g.league] || {}).name || '' } } : {}), ...(ang && ang.stream && ang.stream.strap ? { angle: ang.stream, th: { tag: ang.angle.tag, headline: ang.angle.headline } } : {}) });
    const music = musicFor(g, p.key);
    const descr = ang ? [angleText(ang), ...musicCredit(music), '', ref].join('\n') : `${describe(g, music)}\n\n${ref}`;
    actions.push({ type: 'assign', ...dest, projectId: p.id, project: p.name, league: g.league, event: g.id, title: capsTitle || (ang ? ang.title : g.title), angle: ang ? ang.angle.type : '', description: descr, tags: ytTags(g), category: 'Sports', durationSec: Math.min(dur, 8 * 3600 - 120), at,
      music: music && { layerId: music.layerId, volume: music.volume, files: music.files } });
  }

  settings.slots = Object.fromEntries(Object.entries(slots).sort((a, b) => Number(a[0]) - Number(b[0])));
  // what this run learned about our own feed's leagues travels in settings.json (see tools/live/sbfeed.js)
  if (SB) { const pk = sbfeed.pack(); settings.sbSeen = pk.sbSeen; settings.sbEspn = pk.sbEspn; }
  if (process.argv.includes('--write')) { fs.writeFileSync(SETTINGS, JSON.stringify(settings, null, 1) + '\n'); endGrace.save(est); }
  console.log(JSON.stringify({
    now: iso(now), actions, ending, skipped, ...(SB ? { ourFeed: { leagues: cfg.leagues.filter(isSb).length, news: sbNews } } : {}),
    pool: { projects: projects.length, free_after: free.length, occupied, maxLive: cfg.maxLive },
    note: skipped.some((x) => x.reason === 'no free project') ? `${skipped.filter((x) => x.reason === 'no free project').length} game(s) had no free project: add more "Slot N" projects in LiveReacting`
      : skipped.length ? `${skipped.length} game(s) skipped by the ${cfg.maxLive}-stream cap` : undefined,
  }, null, 2));
})();
