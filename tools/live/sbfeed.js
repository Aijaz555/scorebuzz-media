// OUR OWN FEED as a second source of games for the stream planner (owner, 12 Dec 2026: "cover max leagues from espn or our
// feed doesnt matter but keep covering max leagues"). ESPN has no current data for Malaysia, Indonesia, J2, Saudi First Division,
// Romania Liga 2 and many more; scorebuzz.net's live list has them, with a live tracker for most.
//
//   https://scorebuzz.net/api/live/football.json                today (UTC): every football game, {i,l,s,t,k,h,a,fx,hs,as,hid,aid,p,u}
//   https://scorebuzz.net/api/live/football-YYYY-MM-DD.json     the other days
//
// A competition of that feed is the stream league "sb<its id>" (Malaysia Super League = sb1302). feed.js registers every league
// in tools/live/sb_leagues.json under that key, and feed.list('sb1302') returns its games in the same shape as an ESPN league,
// so the planner, the end watch and the checks work unchanged. The stream page for such a slot is scorebuzz.net's stream screen
// (/demo/stream-plus/live/?g=<game id>&stream=1), framed by docs/live/app.html.
//
// tools/live/sb_leagues.json is LEARNED, not written by hand:
//   n, c        the league's name and country as the feed gives them
//   g           the last games seen in play: {"<game id>": 1 (the feed gave it a live tracker) | 0 (it did not)}
//   espn        the ESPN league key (feed.js) the same games were found under, when there is one: those games are left to ESPN
// A league gets streams from this feed only after its games have been SEEN with a tracker (see eligible()), because a stream
// without one would only show a score.
//
//   node tools/live/sbfeed.js --learn        read the feed and print what it teaches (nothing is written)
//   node tools/live/sbfeed.js --learn --repo the same, written to tools/live/sb_leagues.json (to refresh the catalogue by hand)
//   node tools/live/sbfeed.js --list         today's games of the leagues that qualify, soonest first
const fs = require('fs');
const path = require('path');

const SITE = 'https://scorebuzz.net';
const FILE = path.join(__dirname, 'sb_leagues.json');
const KEEP = 10;                       // games remembered per league

const clean = (s) => String(s == null ? '' : s).replace(/�/g, '').replace(/\s+/g, ' ').trim();
// WHERE THE LEARNING IS KEPT. tools/live/sb_leagues.json is the catalogue (names, a first set of games); it is rewritten only
// by `--learn --repo`. What each planner run learns is kept in docs/live/settings.json, which the planner already writes and
// the manager already commits every run: "sbSeen": {"<league id>": "<game id>:<1|0> ..."} and "sbEspn": {"<league id>":
// "<ESPN league key>:<times seen>"}. Both are merged when this file is loaded, so no run leaves another changed file behind.
const SETTINGS = process.env.LIVE_SETTINGS || path.join(__dirname, '..', '..', 'docs', 'live', 'settings.json');
const readJ = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return {}; } };
function unpack(st) {
  const out = {};
  for (const [lid, str] of Object.entries((st && st.sbSeen) || {})) { const g = {}; for (const x of String(str).split(' ')) { const [id, f] = x.split(':'); if (id) g[id] = f === '1' ? 1 : 0; } out[lid] = { g }; }
  for (const [lid, str] of Object.entries((st && st.sbEspn) || {})) { const [k, n] = String(str).split(':'); (out[lid] = out[lid] || { g: {} }).espn = k; out[lid].en = Number(n) || 1; }
  return out;
}
function merge(a, b) {
  const out = JSON.parse(JSON.stringify(a));
  for (const [lid, v] of Object.entries(b)) {
    const e = out[lid] || (out[lid] = { n: v.n || '', c: v.c || '', g: {} });
    if (v.n) e.n = v.n; if (v.c) e.c = v.c; e.g = e.g || {};
    for (const [id, f] of Object.entries(v.g || {})) if (e.g[id] !== 1) e.g[id] = f;
    const ids = Object.keys(e.g).sort((x, y) => Number(x) - Number(y)); while (ids.length > KEEP) delete e.g[ids.shift()];
    if (v.espn && (!e.espn || (v.en || 0) >= (e.en || 0))) { e.espn = v.espn; e.en = v.en; }
  }
  return out;
}
let learned = merge(readJ(FILE), unpack(readJ(SETTINGS)));
// what a planner run stores in settings.json
function pack() {
  const sbSeen = {}, sbEspn = {};
  for (const [lid, e] of Object.entries(learned)) {
    const ids = Object.keys(e.g || {}); if (ids.length) sbSeen[lid] = ids.map((id) => `${id}:${e.g[id] ? 1 : 0}`).join(' ');
    if (e.espn) sbEspn[lid] = `${e.espn}:${e.en || 1}`;
  }
  return { sbSeen, sbEspn };
}
const persist = () => { try { fs.writeFileSync(FILE, JSON.stringify(Object.fromEntries(Object.entries(learned).sort((a, b) => Number(a[0]) - Number(b[0]))), null, 0).replace(/\},"/g, '},\n"') + '\n'); } catch (e) { /* read-only checkout */ } };

// "Malaysia Super League", "Japan J2 League", "Romania Liga 2"; a name that already says its country stays as it is
// names the feed abbreviates, written out (by our league id)
const NAMES = { 1098: 'Bangladesh Football League', 2556: 'Indian Super League', 1172: 'Croatian HNL', 1248: 'Hungarian NB I', 2014: 'Cambodian Premier League', 5229: "Women's Super League", 1656: 'Qatar Second Division',
  1431: 'UAE Pro League', 1982: 'UAE First Division', 1331: 'NIFL Premiership', 1329: 'NIFL Championship', 38080: 'TT Premier League', 18930: 'Antigua Premier League', 1367: 'Saudi First Division League', 1368: 'Saudi Pro League',
  1014: "Women's Bundesliga", 1012: 'French Première Ligue Women', 1019: 'Serie A Women', 1033: 'Liga F', 1274: 'J2 League', 3362: 'J3 League', 1271: 'J1 League', 19256: 'Indian Football League', 1111: 'Bosnian Premier League', 1300: 'Macedonian First League', 2479: 'Tanzanian Premier League', 1415: 'Thai League 1', 3415: 'Thai League 2' };
function leagueName(L, lid) {
  if (lid != null && NAMES[lid]) return NAMES[lid];
  const n = clean(L && L.n), c = clean(L && L.c);
  if (!n) return c || 'Football';
  const stage = n.replace(/\s+-\s+(Play ?Offs?|Relegation( Group)?|Promotion Group|First Stage.*|Apertura.*|Clausura.*|Super Final|Fall Season)$/i, '');
  return (c && c !== 'World' && !stage.toLowerCase().includes(c.toLowerCase()) ? c + ' ' : '') + stage;
}

// games seen with a live tracker (tools/live/status/sb_seen.json, not in the repository): a game that had one is never
// written off as "no tracker" when the in-play id drops out of the feed for a minute
const SEEN = path.join(__dirname, 'status', 'sb_seen.json');
let seen = (() => { try { return JSON.parse(fs.readFileSync(SEEN, 'utf8')); } catch (e) { return {}; } })();
function markSeen(rows) {
  let ch = false; const now = Date.now();
  for (const r of rows) if (r.p && !seen[r.i]) { seen[r.i] = now; ch = true; }
  if (!ch) return;
  for (const [k, t] of Object.entries(seen)) if (now - t > 2 * 864e5) delete seen[k];
  try { fs.mkdirSync(path.dirname(SEEN), { recursive: true }); fs.writeFileSync(SEEN, JSON.stringify(seen)); } catch (e) { /* read-only checkout */ }
}
// A game with nothing to show: still "not started" 30 minutes after its kick-off time (the feed has no live data for it), or
// in play for 20 minutes without ever having had a live tracker. The planner and the end watch treat it as finished, so no
// stream is started for it and one that is running stops after the usual grace.
// A game the feed has already shown in play with a live tracker (this run saw it, or settings list it with 1) that drops back to
// "not started" is the feed going wrong for a while (17 Dec 2026: Slots 2, 3, 9, 14 were stopped mid-game that way): it
// counts as in play until 2.5 hours after kick-off. A game never seen in play gets 45 minutes past kick-off (was 30) before
// it is written off, for late kick-offs (17 Dec: Gor Mahia-Ulinzi Stars).
function wasIn(r) { return !!seen[r.i] || (((learned[r.l] || {}).g || {})[String(r.i)] === 1); }
function dead(r) {
  const late = Date.now() - r.k * 1000;
  if (r.s === 'pre' && wasIn(r)) return late > 150 * 60000 ? 'no live data' : '';
  if (r.s === 'pre' && late > 45 * 60000) return 'no live data';
  if (r.s === 'in' && !r.p && late > 20 * 60000 && !seen[r.i] && ((learned[r.l] || {}).g || {})[r.i] !== 1) return 'no tracker';
  return '';
}
let memo = null, memoT = 0;
async function getJSON(url) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 20000);
  try { const r = await fetch(url, { signal: ctl.signal, headers: { 'user-agent': 'ScoreBuzz stream planner' } }); if (!r.ok) return null; return await r.json(); }
  catch (e) { return null; } finally { clearTimeout(t); }
}
// every row of yesterday, today and tomorrow (UTC), today's file winning; cached for `ttl` ms
async function load(ttl = 20000) {
  if (memo && Date.now() - memoT < ttl) return memo;
  const day = (o) => new Date(Date.now() + o * 864e5).toISOString().slice(0, 10);
  const docs = await Promise.all([`football-${day(-1)}.json`, `football-${day(1)}.json`, 'football.json'].map((f) => getJSON(`${SITE}/api/live/${f}?t=${Math.floor(Date.now() / 15000)}`)));
  if (!docs[2] && memo) return memo;                // today's file missing: keep what we had
  const rows = new Map(), leagues = {};
  for (const d of docs) { if (!d) continue; Object.assign(leagues, d.leagues || {}); for (const r of d.m || []) if (r && r.i && r.h && r.a) rows.set(String(r.i), r); }
  memo = { rows: [...rows.values()], leagues, ok: !!docs[2] }; memoT = Date.now();
  markSeen(memo.rows);
  return memo;
}

const X = [[/postp/i, 'STATUS_POSTPONED'], [/canc/i, 'STATUS_CANCELED'], [/aban/i, 'STATUS_ABANDONED'], [/award|w\.?o/i, 'STATUS_FORFEIT']];
function toGame(r, L) {
  const key = 'sb' + r.l, name = leagueName(L[r.l] || (learned[r.l] && { n: learned[r.l].n, c: learned[r.l].c }), r.l), women = /women|femen|\bfem\b|\(w\)/i.test(name);
  // women's teams arrive as "Werder Bremen W": the title says "(W)" once, the names elsewhere go without
  const bare = (x) => (women ? clean(x).replace(/\s*\(W\)$/i, '').replace(/ (W|Women)$/i, '') : clean(x));
  const h = bare(r.h), a = bare(r.a), W = women ? ' (W)' : '', nh = h + W, na = a + W;
  const off = r.s === 'x' ? (X.find(([re]) => re.test(r.t || '')) || [])[1] : null;
  // suspended / interrupted ("Susp.", "Int."): may resume, so a stream that is on stays on; no new stream is started for it
  const gone = dead(r);
  const state = gone ? 'post' : r.s === 'in' || (r.s === 'pre' && wasIn(r)) ? 'in' : r.s === 'post' ? 'post' : r.s === 'x' && !off && r.k * 1000 < Date.now() ? 'in' : 'pre';
  const title = `${nh} vs ${na} Live Score | ${name} Live Scoreboard`;
  return {
    league: key, id: String(r.i), start: new Date(r.k * 1000).toISOString().replace(/\.\d+Z$/, 'Z'), state,
    status: off || (gone ? 'STATUS_NO_LIVE_DATA' : r.s === 'post' ? 'STATUS_FULL_TIME' : r.s === 'in' || (r.s === 'pre' && wasIn(r)) ? 'STATUS_IN_PROGRESS' : r.s === 'x' ? 'STATUS_DELAYED' : 'STATUS_SCHEDULED'),
    abbrs: [], rank: 99, winPct: 0.5, matchup: `${h} vs ${a}`, short: [nh, na],
    title: title.length > 100 ? `${nh} vs ${na} Live Score | ${name}`.slice(0, 100) : title,
    sb: { lid: String(r.l), fx: r.fx ? String(r.fx) : '', hid: r.hid ? String(r.hid) : '', aid: r.aid ? String(r.aid) : '', p: r.p ? String(r.p) : '', u: r.u || '', x: r.s === 'x', dead: gone, t: r.t || '', hs: r.hs, as: r.as },
    description: [
      `${nh} vs ${na} live score today (${name})`,
      `${name} Live Scoreboard`,
      `${h} vs ${a} ${name} Live Scoreboard`,
      `${h} vs ${a} live stream`,
      '',
      `Follow ${h} vs ${a} live in the ${name}: live score, the match clock, a live match tracker with attacks and dangerous attacks, possession, shots and corners, updated every few seconds.`,
      '',
      'This stream is a live scoreboard. It does not show game footage.',
      '',
      'More live scores, fixtures and results: https://scorebuzz.net',
      '',
      `#${name.replace(/[^A-Za-z0-9]/g, '')} #LiveScore #ScoreBuzz`,
    ].join('\n'),
  };
}

// the league table entry feed.js registers for a learned league
function leagueEntry(lid) {
  const v = learned[lid] || {}, name = leagueName(v, lid);
  return { sb: String(lid), soccer: true, sport: 'football', periods: 2, name, label: name.toUpperCase(), country: clean(v.c), women: /women|femen|\(w\)/i.test(name) || undefined };
}
function register(LEAGUES) { for (const lid of Object.keys(learned)) if (!LEAGUES['sb' + lid] || !LEAGUES['sb' + lid].name) LEAGUES['sb' + lid] = leagueEntry(lid); return LEAGUES; }

// games of one "sb<id>" league (yesterday, today and tomorrow together: the planner's day argument is not needed)
async function list(key) {
  const lid = String(key).replace(/^sb/, ''), d = await load();
  return d.rows.filter((r) => String(r.l) === lid).map((r) => toGame(r, d.leagues));
}

// ---- learning ----
// read the feed, remember every league's name, and for each game in play whether it has a tracker. A game is only written
// down as "no tracker" once it is 10 minutes old (the in-play id arrives a little after kick-off).
async function learn({ repo = false } = {}) {
  const d = await load(0), news = [];
  if (!d || !d.ok) return { ok: false, news };
  let dirty = false;
  for (const [lid, L] of Object.entries(d.leagues)) {
    const n = clean(L.n), c = clean(L.c);
    if (!learned[lid]) { learned[lid] = { n, c, g: {} }; dirty = true; }
    else if (learned[lid].n !== n || learned[lid].c !== c) { learned[lid].n = n; learned[lid].c = c; dirty = true; }
  }
  for (const r of d.rows) {
    // also a "no": a game still shown as not started 15 minutes to 4 hours after its kick-off time (no live data for it at all)
    const stuck = r.s === 'pre' && Date.now() - r.k * 1000 > 15 * 60000 && Date.now() - r.k * 1000 < 4 * 3600e3;
    if ((r.s !== 'in' && !stuck) || !learned[r.l]) continue;
    const e = learned[r.l], id = String(r.i), was = e.g[id], min = parseInt(r.t, 10) || (/^ht$/i.test(r.t || '') ? 45 : 0);
    const flag = r.p ? 1 : (stuck || min >= 10 ? 0 : null);
    if (flag === null || was === flag || (was === 1 && flag === 0)) continue;
    const before = eligible(r.l);
    e.g[id] = flag;
    const ids = Object.keys(e.g).sort((x, y) => Number(x) - Number(y)); while (ids.length > KEEP) delete e.g[ids.shift()];
    dirty = true;
    if (eligible(r.l) !== before) news.push(`${leagueName(e, r.l)} (sb${r.l}): ${eligible(r.l) ? 'now gets streams (tracker seen)' : 'no longer gets streams (games without a tracker)'}`);
  }
  if (dirty && repo) persist();
  return { ok: true, news, dirty };
}

// a league qualifies once a tracker has been seen in its games: at least one game with it, and at least `minRatio` of the
// games remembered (default 0.6)
function eligible(lid, minRatio = 0.6) {
  const e = learned[String(lid)]; if (!e) return false;
  const v = Object.values(e.g || {}); if (!v.length) return false;
  const yes = v.filter(Boolean).length;
  return yes >= 1 && yes / v.length >= minRatio;
}

// ---- the same game on ESPN? ----
const STOP = new Set(['fc', 'cf', 'sc', 'ac', 'afc', 'cd', 'ud', 'fk', 'sk', 'if', 'bk', 'sv', 'club', 'the', 'del', 'des', 'and', 'city', 'united', 'town', 'sporting', 'real', 'deportivo', 'atletico', 'athletic', 'club']);
const norm = (s) => String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const toks = (s) => norm(s).split(' ').filter((w) => w.length >= 3 && !STOP.has(w));
const qual = (s) => { const n = ' ' + norm(s) + ' '; return (/ (w|women|femenino|feminino|fem) /.test(n) ? 'w' : '') + ((/ u ?(\d\d) /.exec(n) || [])[1] || '') + (/ (ii|b|2|reserves?|res) $/.test(n.replace(/ $/, ' ')) ? 'b' : ''); };
function side(a, b) {
  const na = norm(a), nb = norm(b); if (!na || !nb) return 0;
  if (na === nb) return 1;
  const ta = toks(a), tb = toks(b); if (!ta.length || !tb.length) return na.includes(nb) || nb.includes(na) ? 0.6 : 0;
  const hit = ta.filter((w) => tb.some((x) => x === w || (w.length >= 5 && x.length >= 5 && (x.startsWith(w.slice(0, 5)) || w.startsWith(x.slice(0, 5)))))).length;
  return hit / Math.min(ta.length, tb.length);
}
// g = one of our games (toGame), e = an ESPN game of the planner ({matchup: "Home vs Away", start, league})
function sameGame(g, e, women) {
  const dt = Math.abs(Date.parse(g.start) - Date.parse(e.start)); if (!(dt <= 150 * 60000)) return false;
  const [gh, ga] = g.matchup.split(' vs '), [eh, ea] = String(e.matchup).split(' vs ');
  if (qual(gh).replace('w', '') !== qual(eh).replace('w', '') || qual(ga).replace('w', '') !== qual(ea).replace('w', '')) return false;
  if (!!women !== /\(W\)/.test((g.short || []).join(' '))) return false;
  const s1 = side(gh, eh), s2 = side(ga, ea);
  if (s1 >= 0.5 && s2 >= 0.5) return true;
  if (dt <= 20 * 60000 && Math.max(s1, s2) >= 0.99 && Math.min(s1, s2) > 0) return true;
  // home and away the other way round (neutral venues)
  const r1 = side(gh, ea), r2 = side(ga, eh);
  return r1 >= 0.5 && r2 >= 0.5;
}

module.exports = { load, list, learn, eligible, register, leagueEntry, leagueName, toGame, sameGame, pack, learned: () => learned, FILE, SITE };

if (require.main === module) (async () => {
  if (process.argv.includes('--learn')) {
    const r = await learn({ repo: process.argv.includes('--repo') });
    const el = Object.keys(learned).filter((l) => eligible(l));
    console.log(JSON.stringify({ ok: r.ok, changed: !!r.dirty, news: r.news, leagues: Object.keys(learned).length, qualify: el.length }));
    return;
  }
  const d = await load(0), now = Date.now();
  const rows = d.rows.filter((r) => eligible(r.l) && !(learned[r.l] || {}).espn && (r.s === 'in' || (r.s === 'pre' && r.k * 1000 > now - 3600e3))).sort((a, b) => a.k - b.k);
  for (const r of rows.slice(0, 80)) console.log(`${new Date(r.k * 1000).toISOString().slice(11, 16)}Z  sb${r.l}  ${r.i}  ${r.s.padEnd(4)} ${leagueName(d.leagues[r.l], r.l)}: ${clean(r.h)} v ${clean(r.a)}${r.p ? '  [tracker]' : ''}`);
  console.log(`${rows.length} games in ${new Set(rows.map((r) => r.l)).size} leagues qualify`);
})();
