// Designed 1280x720 thumbnails for the live scoreboard streams on YouTube.
//
// LiveReacting can't set a YouTube thumbnail, so the hourly live manager does it in two steps:
//   1. node tools/live/live_thumbs.js <videoId>:<slot> [<videoId>:<slot> ...]
//      renders thumbs/live/<videoId>.jpg (tools/live/live_thumb_card.js: stadium photo, crests, VS, red LIVE badge) for the game in that slot (docs/live/settings.json) and
//      prints the video ids that still need their thumbnail set (skips ones listed in thumbs/live/done.json).
//   2. commit + push, then run the "Live thumbnails" GitHub Action (.github/workflows/live_thumbs.yml)
//      with input video_ids = the printed ids. The Action uploads them with the YouTube Data API
//      (thumbnails.set) using the repository secrets YT_CLIENT_ID / YT_CLIENT_SECRET / YT_REFRESH_TOKEN,
//      and records successes in thumbs/live/done.json.
// The YouTube video id is the v= part of livereacting_get_stream_status → destinations[].viewingUrl.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..', '..');
const OUT = path.join(ROOT, 'thumbs', 'live');
const LEAGUES = {
  epl: ['soccer/eng.1', 'Premier League', 'football'], ucl: ['soccer/uefa.champions', 'Champions League', 'football'],
  uel: ['soccer/uefa.europa', 'Europa League', 'football'], unl: ['soccer/uefa.nations', 'Nations League', 'football'], bra: ['soccer/bra.1', 'Brasileirão', 'football'], laliga: ['soccer/esp.1', 'LaLiga', 'football'],
  seriea: ['soccer/ita.1', 'Serie A', 'football'], bundesliga: ['soccer/ger.1', 'Bundesliga', 'football'],
  ligue1: ['soccer/fra.1', 'Ligue 1', 'football'], mls: ['soccer/usa.1', 'MLS', 'football'],
  nfl: ['football/nfl', 'NFL', 'nfl'], ncaaf: ['football/college-football', 'College Football', 'nfl'],
  fcs: ['football/college-football', 'FCS Football', 'nfl'], ncaad2: ['football/college-football', 'Division II Football', 'nfl'],
  ncaab: ['basketball/mens-college-basketball', 'College Basketball', 'nba'], pwhl: ['hockey/pwhl', 'PWHL', 'nhl'],
  nba: ['basketball/nba', 'NBA', 'nba'], nhl: ['hockey/nhl', 'NHL', 'nhl'], mlb: ['baseball/mlb', 'MLB', 'mlb'],
};

(async () => {
  const pairs = process.argv.slice(2).map((a) => a.split(':')).filter((p) => p.length === 2);
  if (!pairs.length) { console.error('usage: node tools/live/live_thumbs.js <videoId>:<slot> ...'); process.exit(1); }
  const settings = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs', 'live', 'settings.json'), 'utf8'));
  fs.mkdirSync(OUT, { recursive: true });
  const doneFile = path.join(OUT, 'done.json');
  const done = fs.existsSync(doneFile) ? JSON.parse(fs.readFileSync(doneFile, 'utf8')) : {};
  const specs = [], todo = [];
  for (const [vid, slot] of pairs) {
    const sl = slot === 'main' ? settings.pin : (settings.slots || {})[slot];   // "main" = the ScoreBuzz Main project (settings.pin)
    if (!sl || !sl.event) { console.error(`slot ${slot}: no game`); continue; }
    if (done[vid]) continue;
    const FL = require('./feed').LEAGUES[sl.league];      // leagues added after this list (free-slot football) come from the planner's own table
    // a game of OUR OWN feed (league "sb<id>", tools/live/sbfeed.js): names from the slot's note, crests from scorebuzz.net
    if ((FL && FL.sb) || /^sb\d+$/.test(String(sl.league))) {
      const [hn, an] = String(sl.note || '').replace(/,\s*\d{4}-\d\d-\d\dT.*$/, '').split(' vs ');
      if (!hn || !an) { console.error(`slot ${slot}: no team names`); continue; }
      const sd = (n, id) => ({ name: n, short: n, nick: n, city: '', abbr: n.replace(/[^A-Za-z0-9 ]/g, '').split(' ').filter(Boolean).map((w) => w[0]).join('').slice(0, 3).toUpperCase() || n.slice(0, 3).toUpperCase(), logo: id ? `https://scorebuzz.net/img/t/${id}.png` : undefined, small: true });
      const mainId = ((settings.streams || {}).channels || [])[0]?.id, mdS = sl.ch && sl.ch === mainId ? (settings.thumbStyleMain ?? 'matchday') : '';
      specs.push({ id: vid, sport: 'football', style: mdS || settings.thumbStyle || 'split', leagueKey: sl.league, league: (sl.sb && sl.sb.lg) || (FL && FL.name) || 'Football', home: sd(hn, sl.sb && sl.sb.hid), away: sd(an, sl.sb && sl.sb.aid) });
      todo.push(vid); continue;
    }
    const [lgPath, lgName, sport] = LEAGUES[sl.league] || (FL ? [FL.path, FL.name || FL.label, FL.soccer ? 'football' : sl.league] : []);
    if (!lgPath) { console.error(`slot ${slot}: unknown league ${sl.league}`); continue; }
    let j;
    try { j = await (await fetch(`https://site.api.espn.com/apis/site/v2/sports/${lgPath}/summary?event=${sl.event}`)).json(); }
    catch (e) { console.error(`slot ${slot}: ESPN ${e.message}`); continue; }
    const comp = j.header?.competitions?.[0];
    const by = (ha) => comp?.competitors?.find((c) => c.homeAway === ha)?.team || {};
    const home = by('home'), away = by('away');
    if (!home.abbreviation || !away.abbreviation) { console.error(`slot ${slot}: teams not found`); continue; }
    const soccer = sport === 'football';
    const short = (t) => t.shortDisplayName || t.name || t.abbreviation;
    // logo for a team-colour background: ESPN's "primary_logo_on_primary_color" when there is one, else the dark variant
    const relLogo = (t, ...rels) => (t.logos || []).find((l) => rels.every((r) => (l.rel || []).includes(r)))?.href;
    const onColor = (t) => relLogo(t, 'primary_logo_on_primary_color') || relLogo(t, 'dark') || undefined;
    const side = (t) => ({ logoOnColor: onColor(t), name: short(t), abbr: t.abbreviation, logo: (t.logos && t.logos[0] && t.logos[0].href) || t.logo, color: t.color, alternateColor: t.alternateColor, city: soccer ? '' : (t.location || ''), nick: soccer ? short(t) : ['ncaaf', 'fcs', 'ncaad2', 'ncaab'].includes(sl.league) ? (t.location || short(t)) : (t.name || short(t)) });      // colleges: the school ("Texas Tech"), not the mascot
    // soccer lists home first; US sports away first ("Away at Home"), the card shows them left to right
    const [L, R] = soccer ? [home, away] : [away, home];
    // a slot with an angle (tools/live/angle.js) gets the "story" card: this game's own headline in the league's colours
    const th = sl.th && Array.isArray(sl.th.headline) && sl.th.headline.length ? sl.th : null;
    // owner, 6 Dec 2026: the main channel's streams get the league-themed "matchday" card (crests, VS, names; no story line);
    // settings.json "thumbStyleMain" names another style or "" to switch it off. ScoreBuzz Extra keeps the story / split cards.
    const mainCh = ((settings.streams || {}).channels || [])[0]?.id, md = sl.ch && sl.ch === mainCh ? (settings.thumbStyleMain ?? 'matchday') : '';
    specs.push({ id: vid, sport, style: md || (th ? 'story' : settings.thumbStyle || 'split'), leagueKey: sl.league, league: lgName, venue: j.gameInfo?.venue?.fullName, home: { ...side(L), short: short(L) }, away: { ...side(R), short: short(R) }, ...(th ? { tag: th.tag, headline: th.headline } : {}) });
    todo.push(vid);
  }
  if (!specs.length) { console.log('nothing to do'); return; }
  const f = path.join(OUT, '.spec.json');
  fs.writeFileSync(f, JSON.stringify(specs, null, 1));
  execFileSync(process.execPath, [path.join(__dirname, 'live_thumb_card.js'), f, OUT], { stdio: 'inherit', timeout: 120000 });
  fs.unlinkSync(f);
  console.log(`video_ids=${todo.join(',')}`);
})();
