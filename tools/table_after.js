// "Table after the match" videos (owner, 22 Dec 2026): as soon as a Premier League or Champions League (league phase)
// game, or a set of games that kicked off together, has finished, one 16:9 video: the result(s) with scorers, what
// changed in the table (who climbed, who dropped), the full updated table, form, the rest of the round and what is next.
// Music only, no voice (tools/music_pick.js, a different free track each time). Each video is told from that game:
// its own headline, title, movers and question, so no two are the same. All data from ESPN JSON.
//
//   node tools/table_after.js --check                 -> JSON list of leagues with finished games that have no video yet
//   node tools/table_after.js <league> <dir> [--events id,id]   -> writes <dir>/videos.json (one entry) and <dir>/<id>.json (meta)
//       league: epl | ucl. Refuses (exit 2) while a game of that league is still being played, and (exit 3) while
//       ESPN's table does not yet include the result.
//   then: make_shorts.js, music_pick.js, make_table_thumbs.js (see .github/workflows/table.yml)
// State: videos/tables/done.json { <event id>: { id, day, made } } written by the workflow.
const fs = require('fs');
const path = require('path');

const L = {
  epl: { espn: 'eng.1', name: 'Premier League', short: 'EPL', round: 'Matchweek', tag: '#PremierLeague', zones: { ucl: 4, rel: 3 },
    topNote: 'Top 4: Champions League places', botNote: 'Bottom 3: relegation zone' },
  ucl: { espn: 'uefa.champions', name: 'Champions League', short: 'UCL', round: 'Matchday', tag: '#ChampionsLeague', zones: { ucl: 8, rel: 12 },
    topNote: 'Top 8: straight to the round of 16', botNote: '25th to 36th: eliminated', phase: 'league-phase' },
};
const BIG = /Real Madrid|Barcelona|Atl[eé]tico|Man(chester)? (City|United|Utd)|Liverpool|Arsenal|Chelsea|Tottenham|Spurs|Newcastle|Bayern|Dortmund|Juventus|Inter|Milan|Napoli|Paris|PSG/i;
const DONE = path.join(__dirname, '..', 'videos', 'tables', 'done.json');
const get = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`${r.status} ${u}`); return r.json(); };
const ymd = (d) => d.toISOString().slice(0, 10).replace(/-/g, '');
const ukYmd = (d) => d.toLocaleDateString('en-CA', { timeZone: 'Europe/London' }).replace(/-/g, '');
const fmtDay = (iso) => new Date(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Europe/London' });
const fmtUK = (iso) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' });
const fmtET = (iso) => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' });
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const ord = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;
const chunk = (a, n) => { const k = Math.ceil(a.length / Math.ceil(a.length / n)); const o = []; for (let i = 0; i < a.length; i += k) o.push(a.slice(i, i + k)); return o; };
const sideOf = (c) => ({ h: c.competitors.find((x) => x.homeAway === 'home'), a: c.competitors.find((x) => x.homeAway === 'away') });
const off = (e) => /POSTPONED|CANCELED|ABANDONED/.test(e.status.type.name);

async function days(base, from, to) {
  const out = [], seen = new Set();
  for (let d = new Date(from); ymd(d) <= ymd(to); d = new Date(d.getTime() + 864e5)) {
    for (const e of (await get(`${base}/scoreboard?dates=${ymd(d)}`)).events || []) if (!seen.has(e.id)) { seen.add(e.id); out.push(e); }
  }
  return out;
}

// the games a video would cover: finished, kicked off in the last `hours`, no video yet; none while a game is on
async function slot(key, hours = 6) {
  const lg = L[key], base = `https://site.api.espn.com/apis/site/v2/sports/soccer/${lg.espn}`;
  const now = new Date();
  const ev = (await days(base, new Date(now - 864e5), now)).filter((e) => !off(e) && (!lg.phase || e.season?.slug === lg.phase));
  const live = ev.filter((e) => e.status.type.state === 'in');
  const done = fs.existsSync(DONE) ? JSON.parse(fs.readFileSync(DONE, 'utf8')) : {};
  const fin = ev.filter((e) => e.status.type.completed && !done[e.id] && now - new Date(e.date) < hours * 36e5).sort((x, y) => x.date.localeCompare(y.date));
  return { live, fin };
}

async function build(key, dir, forced) {
  const lg = L[key], base = `https://site.api.espn.com/apis/site/v2/sports/soccer/${lg.espn}`;
  let games;
  if (forced) {
    games = [];
    for (const id of forced) { const s = await get(`${base}/summary?event=${id}`); const d = new Date(s.header.competitions[0].date); games.push(...(await days(base, d, d)).filter((e) => e.id === id)); }
  } else {
    const s = await slot(key);
    if (s.live.length) { console.error(`${key}: still playing (${s.live.map((e) => e.shortName).join(', ')})`); process.exit(2); }
    games = s.fin;
  }
  games = games.filter((e) => e.status.type.completed);
  if (!games.length) { console.error(`${key}: no finished game without a video`); process.exit(2); }

  const res = games.map((e) => {
    const c = e.competitions[0], { h, a } = sideOf(c);
    const goals = (c.details || []).filter((d) => d.scoringPlay).map((d) => ({
      team: d.team?.id, who: (d.athletesInvolved || [])[0]?.shortName || (d.athletesInvolved || [])[0]?.displayName, min: d.clock?.displayValue,
      og: /own goal/i.test(d.type?.text || ''), pen: /penalty/i.test(d.type?.text || ''),
    }));
    return { id: e.id, date: e.date, home: h.team.shortDisplayName, ha: h.team.abbreviation, hl: h.team.logo, hs: +h.score, away: a.team.shortDisplayName, aa: a.team.abbreviation, al: a.team.logo, as: +a.score,
      venue: c.venue?.fullName, hid: h.team.id, aid: a.team.id, goals, big: (BIG.test(h.team.displayName) ? 1 : 0) + (BIG.test(a.team.displayName) ? 1 : 0) };
  });
  for (const r of res) if (r.goals.length !== r.hs + r.as) console.error(`note: ${r.home} v ${r.away}: ${r.goals.length} scorers listed for ${r.hs + r.as} goals`);

  const st = await get(`https://site.api.espn.com/apis/v2/sports/soccer/${lg.espn}/standings`);
  const entries = st.children[0].standings.entries.map((e) => {
    const s = Object.fromEntries(e.stats.map((x) => [x.name, x.displayValue]));
    return { id: e.team.id, rank: +s.rank, logo: (e.team.logos || [])[0]?.href, team: e.team.shortDisplayName, p: +s.gamesPlayed, w: +s.wins, d: +s.ties, l: +s.losses, gf: +s.pointsFor, ga: +s.pointsAgainst, gdn: +s.pointsFor - +s.pointsAgainst, gd: s.pointDifferential, pts: +s.points };
  }).sort((x, y) => x.rank - y.rank);
  const E = Object.fromEntries(entries.map((e) => [e.id, e]));

  // is the result in the table yet? every team that just played: its own results (team schedule) must add up to its table row
  const form = {};
  for (const r of res) for (const tid of [r.hid, r.aid]) {
    const e = E[tid]; if (!e) throw new Error(`team ${tid} is not in the ${lg.name} table`);
    const sc = await get(`${base}/teams/${tid}/schedule`);
    const played = sc.events.filter((x) => x.competitions[0].status.type.completed && (!lg.phase || String(x.seasonType?.slug || x.seasonType?.name || x.season?.slug || '').toLowerCase().replace(/ /g, '-') === lg.phase))
      .sort((x, y) => x.date.localeCompare(y.date)).map((x) => {
        const me = x.competitions[0].competitors.find((c) => c.team.id === tid), op = x.competitions[0].competitors.find((c) => c.team.id !== tid);
        const f = +(me.score?.value ?? me.score?.displayValue ?? me.score), g = +(op.score?.value ?? op.score?.displayValue ?? op.score);
        return f > g ? 'W' : f < g ? 'L' : 'D';
      });
    const pts = played.reduce((s, x) => s + (x === 'W' ? 3 : x === 'D' ? 1 : 0), 0);
    if (played.length !== e.p || pts !== e.pts) {
      // the table is behind when it shows fewer games than the team has played; anything else is a data fault
      console.error(`${key}: table not updated yet for ${e.team} (table: ${e.p} games ${e.pts} pts, results: ${played.length} games ${pts} pts)`);
      process.exit(3);
    }
    form[tid] = played.slice(-5);
  }

  // the table before these games: take the results back out, then order by points, goal difference, goals scored
  const prev = entries.map((e) => ({ ...e }));
  const P = Object.fromEntries(prev.map((e) => [e.id, e]));
  for (const r of res) {
    const h = P[r.hid], a = P[r.aid];
    h.p--; a.p--; h.gf -= r.hs; h.ga -= r.as; a.gf -= r.as; a.ga -= r.hs; h.gdn = h.gf - h.ga; a.gdn = a.gf - a.ga;
    h.pts -= r.hs > r.as ? 3 : r.hs === r.as ? 1 : 0; a.pts -= r.as > r.hs ? 3 : r.hs === r.as ? 1 : 0;
  }
  prev.sort((x, y) => y.pts - x.pts || y.gdn - x.gdn || y.gf - x.gf || x.rank - y.rank).forEach((e, i) => { e.was = i + 1; });
  for (const e of entries) e.was = P[e.id].was;
  const justPlayed = new Set(res.flatMap((r) => [r.hid, r.aid]));
  const movers = entries.filter((e) => justPlayed.has(e.id)).sort((x, y) => (y.was - y.rank) - (x.was - x.rank) || x.rank - y.rank);

  const n = entries.length, rel = n - lg.zones.rel, leader = entries[0], second = entries[1];
  const gp = Math.max(...entries.filter((e) => justPlayed.has(e.id)).map((e) => e.p));
  const mw = `${lg.round} ${gp}`;
  const dayName = fmtDay(res[res.length - 1].date);

  // the game the video leads with: big clubs, then goals, then margin
  const lead = [...res].sort((x, y) => y.big - x.big || (y.hs + y.as) - (x.hs + x.as) || Math.abs(y.hs - y.as) - Math.abs(x.hs - x.as))[0];
  const win = lead.hs === lead.as ? null : E[lead.hs > lead.as ? lead.hid : lead.aid], lose = win && E[lead.hs > lead.as ? lead.aid : lead.hid];
  const place = (e) => (e.rank === 1 ? (e.was === 1 ? 'Stay Top' : 'Go Top') : e.rank < e.was ? `Climb to ${ord(e.rank)}` : e.rank > e.was ? `Drop to ${ord(e.rank)}` : `Stay ${ord(e.rank)}`);
  const scoreline = `${lead.home} ${lead.hs}-${lead.as} ${lead.away}`;
  let story;
  if (win) story = lose.rank > rel && key === 'epl' && lose.rank >= lose.was && win.rank === win.was ? `${lose.team} ${lose.rank === n ? 'Stay Bottom' : 'in the Bottom 3'}` : `${win.team} ${place(win)}`;
  else { const hi = E[lead.hid].rank < E[lead.aid].rank ? E[lead.hid] : E[lead.aid]; story = `${hi.team} ${place(hi)}`; }
  const headline = `${scoreline}: ${story}`;
  const titles = [
    `${headline} | ${lg.name} Table Updated Today | ${lg.short} Standings ${mw}`,
    `${headline} | ${lg.name} Table Updated Today | ${mw}`,
    `${headline} | ${lg.name} Table Updated Today | ${lg.short}`,
    `${headline} | ${lg.name} Table Updated Today`,
    `${scoreline} | ${lg.name} Table Updated Today | ${mw}`,
    `${scoreline} | ${lg.name} Table Today`,
  ];
  const title = titles.find((t) => t.length <= 100) || titles[titles.length - 1].slice(0, 100);

  const scorers = (r, id) => {
    const m = new Map();
    for (const g of r.goals.filter((x) => x.team === id)) { const k = `${g.who}${g.og ? ' (og)' : ''}`; m.set(k, [...(m.get(k) || []), `${g.min}${g.pen ? ' pen' : ''}`]); }
    return [...m].map(([k, v]) => `${k} ${v.join(', ')}`).join(' · ');
  };

  // the rest of this round already played (last 4 days), and what is still to come
  const first = new Date(res[0].date), last = new Date(res[res.length - 1].date);
  const ids = new Set(res.map((r) => r.id));
  const inPhase = (e) => !lg.phase || e.season?.slug === lg.phase;
  const earlier = (await days(base, new Date(first - 4 * 864e5), first)).filter((e) => e.status.type.completed && !off(e) && !ids.has(e.id) && e.date < res[0].date && inPhase(e))
    .sort((x, y) => x.date.localeCompare(y.date)).map((e) => { const { h, a } = sideOf(e.competitions[0]); return ['', `${h.team.shortDisplayName} v ${a.team.shortDisplayName}`, +h.score, +a.score]; });
  const fx = (await days(base, last, new Date(+last + 50 * 864e5))).filter((e) => e.status.type.state === 'pre' && !off(e) && inPhase(e)).sort((x, y) => x.date.localeCompare(y.date));
  const next = [];
  for (const e of fx) { if (next.length >= 10 || (next.length && new Date(e.date) - new Date(next[next.length - 1].date) > 3 * 864e5)) break; next.push(e); }
  const sameRound = next.length && new Date(next[0].date) - last < 3 * 864e5;
  const fxLabel = sameRound ? `Still to play · ${mw}` : 'Next fixtures';

  const scenes = [], chapters = []; let t = 0;
  const push = (sc, chap) => { if (chap) chapters.push(`${mmss(Math.round(t))} ${chap}`); scenes.push(sc); t += sc.dur; };
  const cards = [lead, ...res.filter((r) => r !== lead).sort((x, y) => y.big - x.big || (y.hs + y.as) - (x.hs + x.as))].slice(0, 6);
  const moveTxt = (e) => (e.rank === e.was ? `stay ${ord(e.rank)}` : `${ord(e.was)} → ${ord(e.rank)}`);
  push({ type: 'hook', dur: 6, kicker: `${lg.name} · ${mw} · ${dayName}`, title: story.replace(/\b(Stay|Go|Climb|Drop|in the|to|Top|Bottom)\b/g, (w) => w.toLowerCase()), sub: `${lead.home} ${lead.hs}–${lead.as} ${lead.away} · full time · the updated table` }, 'Intro');
  if (res.length > 1) chunk(res, 10).forEach((part, i) => push({ type: 'table', dur: 12, label: `${lg.name} · ${dayName} results${i ? ' (cont.)' : ''}`, cols: ['', ''], rows: part.map((r) => ['', `${r.home} v ${r.away}`, r.hs, r.as]) }, i ? null : `${dayName} results`));
  const cardDur = cards.length === 1 ? 14 : cards.length <= 3 ? 11 : 8;
  cards.forEach((r, i) => {
    const hsco = scorers(r, r.hid), asco = scorers(r, r.aid);
    const note = [hsco && `${r.ha}: ${hsco}`, asco && `${r.aa}: ${asco}`].filter(Boolean).join('  |  ') || 'No goals';
    push({ type: 'score', dur: cardDur, label: `${lg.name} · ${fmtDay(r.date)}${r.venue ? ` · ${r.venue}` : ''}`, home: r.home, homeAbbr: r.ha, homeLogo: r.hl, homeScore: r.hs, away: r.away, awayAbbr: r.aa, awayLogo: r.al, awayScore: r.as, status: 'FULL TIME', note: note.length > 200 ? note.slice(0, 197) + '…' : note }, i ? null : (res.length > 1 ? 'The goals' : `${r.home} v ${r.away}`));
  });
  push({ type: 'list', dur: 11, label: `What changed in the table · ${mw}`, rows: movers.slice(0, 6).map((e) => [e.team, moveTxt(e), `${e.pts} pts`]) }, 'What changed');
  const row = (e) => [e.rank, e.team, e.p, e.w, e.d, e.l, e.gd, e.pts];
  const per = n > 24 ? 9 : Math.ceil(n / 2), parts = chunk(entries, per), tdur = n > 24 ? 13 : 20;
  parts.forEach((part, i) => {
    const hasTop = part.some((e) => e.rank <= lg.zones.ucl), hasBot = part.some((e) => e.rank > rel);
    push({ type: 'table', dur: tdur, label: `${lg.name} table · ${dayName} (${part[0].rank}–${part[part.length - 1].rank})`, cols: ['P', 'W', 'D', 'L', 'GD', 'PTS'], rows: part.map(row),
      highlight: part.filter((e) => e.rank <= lg.zones.ucl).map((e) => e.rank), danger: part.filter((e) => e.rank > rel).map((e) => e.rank), played: part.filter((e) => justPlayed.has(e.id)).map((e) => e.rank),
      note: [hasTop && lg.topNote, hasBot && lg.botNote, part.some((e) => justPlayed.has(e.id)) && '● played today'].filter(Boolean).join('  ·  ') }, i ? null : `${lg.name} table`);
  });
  const fm = cards.slice(0, 3).flatMap((r) => [r.hid, r.aid]).map((id) => [E[id].team, form[id].join('  '), `${ord(E[id].rank)}`]);
  push({ type: 'list', dur: 10, label: `Form · last ${Math.min(5, gp)} ${lg.name} games`, rows: fm.slice(0, 6) }, 'Form');
  const gap = leader.pts - second.pts;
  if (key === 'epl') {
    push({ type: 'text', dur: 8, label: 'Title race', title: gap ? `${leader.team} lead by ${gap} point${gap > 1 ? 's' : ''}` : `${leader.team} top on goal difference`, sub: `${second.team} are second on ${second.pts} points; ${leader.team} have played ${leader.p}, ${second.team} ${second.p}` }, 'Title race & relegation');
    const safe = entries[rel - 1];
    push({ type: 'text', dur: 8, label: 'Relegation zone', title: `${entries[n - 1].team} bottom on ${entries[n - 1].pts} points`, sub: `In the drop zone: ${entries.slice(rel).map((e) => `${e.team} ${e.pts}`).join(' · ')}. ${safe.team} are first above it on ${safe.pts}.` });
  } else {
    const e8 = entries[lg.zones.ucl - 1], e9 = entries[lg.zones.ucl], e24 = entries[rel - 1], e25 = entries[rel];
    push({ type: 'text', dur: 8, label: 'Top eight', title: `${leader.team} top on ${leader.pts} points`, sub: `${e8.team} hold the last automatic place on ${e8.pts}; ${e9.team} are 9th on ${e9.pts}` }, 'Top eight & the cut');
    push({ type: 'text', dur: 8, label: 'The cut', title: `${e24.team} hold the last play-off place`, sub: `${e24.team} are 24th on ${e24.pts} points; ${e25.team} are 25th on ${e25.pts}` });
  }
  if (earlier.length) push({ type: 'table', dur: 12, label: `${lg.name} · earlier results`, cols: ['', ''], rows: earlier.slice(-10) }, 'Earlier results');
  if (next.length) chunk(next, 5).forEach((part, i) => push({ type: 'list', dur: 11, label: `${lg.name} · ${fxLabel} (UK · ET)${i ? ' cont.' : ''}`, rows: part.map((e) => { const { h, a } = sideOf(e.competitions[0]); return [fmtDay(e.date), `${h.team.shortDisplayName} v ${a.team.shortDisplayName}`, `${fmtUK(e.date)} · ${fmtET(e.date)}`]; }) }, i ? null : fxLabel));
  const asked = win || E[lead.hid];
  push({ type: 'cta', dur: 6, title: `Where will ${asked.team} finish this season?`, sub: 'Tell us in the comments' });

  const lastId = res.map((r) => r.id).sort().pop();
  const id = `${key}-${ukYmd(new Date(res[res.length - 1].date))}-${lastId}`;
  const moved = movers.filter((e) => e.rank !== e.was).slice(0, 4).map((e) => `${e.team} ${e.rank < e.was ? 'up' : 'down'} from ${ord(e.was)} to ${ord(e.rank)}`);
  const goalsLine = (r) => { const g = [scorers(r, r.hid) && `${r.home}: ${scorers(r, r.hid)}`, scorers(r, r.aid) && `${r.away}: ${scorers(r, r.aid)}`].filter(Boolean).join('; '); return g ? ` (${g})` : ''; };
  const lc = lg.name.toLowerCase();
  const v = {
    id, sport: 'football', league: key, format: 'video', tagText: lg.name.toUpperCase(), title,
    description: [
      `${lg.name} table updated today, ${dayName}: ${res.map((r) => `${r.home} ${r.hs}–${r.as} ${r.away}${res.length <= 3 ? goalsLine(r) : ''}`).join(', ')}. ${moved.length ? `${moved.join('; ')}. ` : ''}${leader.team} are top on ${leader.pts} points after ${leader.p} games.`,
      `In this video: the result${res.length > 1 ? 's' : ''} and scorers, who moved in the ${lg.name} standings, the full table after ${mw}, recent form${next.length ? ` and ${sameRound ? 'the games still to play' : 'the next fixtures'}` : ''}.`,
      chapters.join('\n'),
      `${lg.name} live scores, table and fixtures: https://scorebuzz.net`,
      `${lg.tag} #Football #${lc.replace(/ /g, '')}table #ScoreBuzz`,
    ].join('\n\n'),
    tags: [`${lc} table`, `${lc} table updated today`, `${lg.short.toLowerCase()} table`, `${lc} standings`, `${lc} results today`, `${lg.short.toLowerCase()} results today`, `${lead.home} vs ${lead.away}`, `${lead.home} ${lead.away}`, `${lc} ${mw.toLowerCase()}`, `${lc} table today`, `${lc} fixtures`, 'scorebuzz'],
    tt: {
      league: key, name: lg.name, mw: gp, round: lg.round, zones: lg.zones,
      result: { home: lead.home, homeLogo: lead.hl, hs: lead.hs, away: lead.away, awayLogo: lead.al, as: lead.as },
      table: entries.map((e) => ({ rank: e.rank, team: e.team, logo: e.logo, p: e.p, gd: e.gd, pts: e.pts, played: justPlayed.has(e.id) })),
      fixtures: [],
      story: { lines: story.toUpperCase(), sub: `${dayName} · ${mw}`, movers: [E[lead.hid], E[lead.aid]].sort((x, y) => (y.was - y.rank) - (x.was - x.rank)).map((e) => ({ team: e.team, logo: e.logo, text: e.rank === e.was ? `STAY ${ord(e.rank).toUpperCase()}` : `${ord(e.was).toUpperCase()} → ${ord(e.rank).toUpperCase()}`, dir: Math.sign(e.was - e.rank) })) },
    },
    scenes,
    events: res.map((r) => r.id), lastKickoff: res[res.length - 1].date, score: `${lead.home} ${lead.hs}-${lead.as} ${lead.away}`,
  };
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'videos.json'), JSON.stringify([v], null, 2));
  console.log(JSON.stringify({ id, title, seconds: scenes.reduce((s, x) => s + x.dur, 0), scenes: scenes.length, events: v.events }));
}

(async () => {
  const a = process.argv.slice(2);
  if (a[0] === '--check') {
    const out = [];
    for (const key of Object.keys(L)) {
      try {
        const s = await slot(key);
        if (s.fin.length) out.push({ league: key, ready: !s.live.length, playing: s.live.map((e) => e.shortName), games: s.fin.map((e) => e.shortName), events: s.fin.map((e) => e.id),
          lastKickoff: s.fin[s.fin.length - 1].date, kickoffMinAgo: Math.round((Date.now() - new Date(s.fin[s.fin.length - 1].date)) / 6e4) });
      } catch (e) { out.push({ league: key, error: e.message }); }
    }
    console.log(JSON.stringify(out));
    return;
  }
  const [key, dir] = a; const i = a.indexOf('--events');
  if (!L[key] || !dir) { console.error('usage: table_after.js --check | <epl|ucl> <dir> [--events id,id]'); process.exit(1); }
  await build(key, dir, i > 0 ? a[i + 1].split(',') : null);
})().catch((e) => { console.error(e.message); process.exit(1); });
