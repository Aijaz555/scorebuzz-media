// Match recap video, step 1: the data and the script.
//   node tools/recap/build_recap.js <espn league e.g. esp.1> <event id> <out dir>
// Reads ESPN's match summary and writes <out>/recap.json: everything recap.html draws (score, goals with the place each was
// scored from, a momentum line built from the match's own events, shot map, stats, table) and the narration, one line per scene.
// The narration is written here from the facts (never copied from the feed's commentary text). No footage, no photos; club crests only on the thumbnail (owner, 1 Dec 2026).
const fs = require('fs'); const { execFileSync } = require('child_process');
const [league, event, out] = process.argv.slice(2);
const J = (u) => JSON.parse(execFileSync('curl', ['-s', '--compressed', '-m', '25', u], { maxBuffer: 6e7 }).toString());
const d = J(`https://site.api.espn.com/apis/site/v2/sports/soccer/${league}/summary?event=${event}`);
const comp = d.header.competitions[0], H = comp.competitors.find((c) => c.homeAway === 'home'), A = comp.competitors.find((c) => c.homeAway === 'away');
const lum = (h) => { const n = parseInt(h, 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
const colour = (t, other) => { let c = (t.color || '888888').toLowerCase(), alt = (t.alternateColor || '').toLowerCase();
  if (c === '0000ff') c = '2f6bff'; if (lum(c) < 0.16 && alt && lum(alt) > 0.2) c = alt; if (other && c === other) c = alt || 'c8f03c'; return '#' + c; };
const hc = colour(H.team), ac = colour(A.team, hc.slice(1));
const logoOf = (c) => { const L = c.team.logos || []; const x = L.find((l) => (l.rel || []).includes('default')) || L[0]; return x ? x.href : (c.team.logo || ''); };
const team = (c, col) => ({ name: c.team.displayName, sn: c.team.shortDisplayName || c.team.displayName, abbr: c.team.abbreviation, color: col, score: +c.score, logo: logoOf(c) });      // the crest, for the thumbnail only (owner, 1 Dec 2026)
const M = { league: (d.header.league || {}).name || '', home: team(H, hc), away: team(A, ac), venue: d.gameInfo?.venue?.fullName || '', city: '',      // ESPN's venue city is sometimes wrong (Dortmund -> "Aue"): left out
  attendance: d.gameInfo?.attendance || 0, date: comp.date, event, espn: league };
const side = (name) => (name === H.team.displayName ? 'h' : name === A.team.displayName ? 'a' : null);
const plays = (d.commentary || []).map((x) => x.play).filter(Boolean);
const min = (p) => { const m = /(\d+)'(?:\+(\d+))?/.exec(p.clock?.displayValue || ''); return m ? +m[1] + (m[2] ? +m[2] : 0) * 0.01 : 0; };
const minSay = (p) => { const m = /(\d+)'(?:\+(\d+))?/.exec(p.clock?.displayValue || ''); return m ? (m[2] ? `${m[1]} plus ${m[2]}` : m[1]) : ''; };
// pitch: home attacks the right-hand goal. ESPN: X 0-100 toward the goal attacked, Y 0-100 with the attacker's left high.
const xy = (p, s) => (p.fieldPositionX == null ? null : s === 'h' ? [p.fieldPositionX, 100 - p.fieldPositionY] : [100 - p.fieldPositionX, p.fieldPositionY]);
const who = (p, i = 0) => p.participants?.[i]?.athlete?.displayName || '';
const last = (n) => { const w = String(n).trim().split(' '); return w.length > 1 ? w.slice(1).join(' ') : w[0]; };

// ---- momentum from the match's own events: 3-minute buckets, + home, - away ----
const W = { 'Goal': 5, 'Shot On Target': 3, 'Shot Hit Woodwork': 3, 'Shot Off Target': 2, 'Shot Blocked': 1.5, 'Corner Awarded': 1.2, 'Offside': 0.6, 'Penalty - Scored': 5, 'Penalty - Missed': 4, 'Penalty - Saved': 4 };
const mom = Array.from({ length: 32 }, () => 0);
const shots = [];
const GOALT = /^Goal( - .*)?$/; const kind = (t) => (GOALT.test(t || '') ? 'Goal' : t);      // 30 Nov 2026: ESPN also writes "Goal - Header", "Goal - Volley"
for (const p of plays) { const t = kind(p.type?.text), s = side(p.team?.displayName); if (!s) continue;
  const b = Math.min(31, Math.floor(Math.min(95.9, min(p)) / 3)); if (W[t]) mom[b] += (s === 'h' ? 1 : -1) * W[t];
  if (/^Shot|^Goal$|Penalty - /.test(t)) { const q = xy(p, s); if (q) shots.push({ x: +q[0].toFixed(1), y: +q[1].toFixed(1), s, k: /Goal|Scored/.test(t) ? 'goal' : /On Target|Saved/.test(t) ? 'on' : /Woodwork/.test(t) ? 'post' : /Blocked/.test(t) ? 'blk' : 'off', m: Math.floor(min(p)) }); } }

// ---- goals, each described from its attributes ----
let hs = 0, as = 0;
const NUM = ['nil', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const sayScore = (a, b) => `${NUM[a] ?? a} ${NUM[b] ?? b}`;
const goals = plays.filter((p) => /^Goal|Penalty - Scored|Own Goal/.test(p.type?.text || '')).map((p) => {
  const s = side(p.team?.displayName), tx = p.text || '', q = xy(p, s) || [s === 'h' ? 88 : 12, 50];
  // ESPN files an own goal under the side that GAINS it ("Own Goal by X, <his club>"), so the side is right as it stands
  const own = /own goal/i.test(p.type.text + ' ' + tx); if (s === 'h') hs++; else as++;
  const esc = (n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), run = new RegExp(esc(H.team.displayName) + ' (\\d+), ' + esc(A.team.displayName) + ' (\\d+)').exec(tx); if (run) { hs = +run[1]; as = +run[2]; }      // the running score as the feed states it
  const ownBy = own ? (/Own Goal by ([^,]+),/i.exec(tx) || [])[1] : '';
  const foot = /left footed/.test(tx) ? 'left' : /right footed/.test(tx) ? 'right' : /header/.test(tx) ? 'head' : '', pen = /penalty/i.test(p.type.text + tx);
  const from = /very close range/.test(tx) ? 'close' : /outside the box/.test(tx) ? 'outside' : /left side of the box/.test(tx) ? 'leftbox' : /right side of the box/.test(tx) ? 'rightbox' : /six yard box/.test(tx) ? 'six' : /centre of the box/.test(tx) ? 'centre' : /long range|more than \d+ yards/.test(tx) ? 'long' : '';
  const to = (/to the (bottom|top|high|centre)[a-z ]*?(left|right|centre)/.exec(tx) || []).slice(1).join(' ');
  const how = /fast break/.test(tx) ? 'break' : /following a corner/.test(tx) ? 'corner' : /set piece/.test(tx) ? 'setpiece' : /with a cross/.test(tx) ? 'cross' : /through ball/.test(tx) ? 'through' : /headed pass/.test(tx) ? 'headed' : pen ? 'penalty' : '';
  return { min: Math.floor(min(p)), minSay: minSay(p), s, scorer: ownBy || who(p, 0), assist: /Assisted by/.test(tx) ? who(p, 1) : '', x: +q[0].toFixed(1), y: +q[1].toFixed(1), gy: p.goalPositionY ?? 50,
    foot, from, to, how, pen, own, h: hs, a: as };
});
// never publish a wrong score: the goals found must add up to the official result
if (hs !== +H.score || as !== +A.score) { console.error(`goals found (${hs}-${as}) do not match the official score (${H.score}-${A.score}); no recap`); process.exit(2); }
const moments = plays.filter((p) => /Red Card|Woodwork|^VAR|Penalty - (Missed|Saved)/.test(p.type?.text || '')).map((p) => ({ min: Math.floor(min(p)), minSay: minSay(p), s: side(p.team?.displayName), type: p.type.text, who: /^VAR/.test(p.type.text) ? '' : who(p, 0), second: /second yellow/i.test(p.text || ''), noPen: /No Penalty/i.test(p.text || ''), post: /post/.test(p.text || '') ? 'post' : /bar/.test(p.text || '') ? 'bar' : 'woodwork' }));

// ---- stats and table ----
const st = (c) => Object.fromEntries((d.boxscore.teams.find((t) => t.team.displayName === c.team.displayName)?.statistics || []).map((s) => [s.name, +s.displayValue]));
const sh = st(H), sa = st(A);
const stats = [['Possession', Math.round(sh.possessionPct) + '%', Math.round(sa.possessionPct) + '%', sh.possessionPct, sa.possessionPct], ['Shots', sh.totalShots, sa.totalShots], ['On target', sh.shotsOnTarget, sa.shotsOnTarget],
  ['Corners', sh.wonCorners, sa.wonCorners], ['Passes', sh.totalPasses, sa.totalPasses], ['Saves', sh.saves, sa.saves], ['Fouls', sh.foulsCommitted, sa.foulsCommitted]].map((r) => ({ k: r[0], h: r[1], a: r[2], hv: r[3] ?? r[1], av: r[4] ?? r[2] }));
const ents = (d.standings?.groups?.[0]?.standings?.entries || []).map((e) => { const s = Object.fromEntries(e.stats.map((q) => [q.name, q.displayValue])); return { team: e.team, rank: +s.rank, p: +s.gamesPlayed, pts: +s.points, gd: s.pointDifferential, me: e.team === H.team.displayName ? 'h' : e.team === A.team.displayName ? 'a' : '' }; });
const rk = (s) => ents.find((e) => e.me === s) || {};
const show = new Set(); ents.forEach((e, i) => { if (e.me) [i - 1, i, i + 1].forEach((j) => j >= 0 && j < ents.length && show.add(j)); }); [0].forEach((j) => ents.length && show.add(j));
const table = ents.filter((_, i) => show.has(i));

// ---- before the match: form and line-ups; after it: what comes next ----
const form = (c) => { const t = (d.lastFiveGames || []).find((x) => x.team.displayName === c.team.displayName); return t ? t.events.map((e) => e.gameResult).filter(Boolean).slice(-5) : []; };
const fh = form(H), fa = form(A);
const xi = (c) => { const r = (d.rosters || []).find((x) => x.team?.displayName === c.team.displayName) || {}; const ab = (q) => String(q.position?.abbreviation || '').toUpperCase();
  // rows from the back by position, and within a row from the team's left to its right
  const depth = (q) => { const a = ab(q); return a === 'G' ? 0 : /^(CD|CB|SW|LB|RB|D)/.test(a) ? 1 : /WB/.test(a) ? 1.5 : /^DM/.test(a) ? 2 : /^(CM|LM|RM|M)/.test(a) ? 3 : /^AM/.test(a) ? 4 : /^(LW|RW|LF|RF)/.test(a) ? 4.5 : 5; };
  const wide = (q) => { const a = ab(q); return /-L$|^L/.test(a) ? 0 : /-R$|^R/.test(a) ? 2 : 1; };
  const st = (r.roster || []).filter((q) => q.starter).sort((a, b) => depth(a) - depth(b) || (+a.formationPlace || 99) - (+b.formationPlace || 99));
  const rows = [1, ...String(r.formation || '').split('-').map(Number)]; let i = 0; const out = [];
  for (const n of rows) { out.push(...st.slice(i, i + n).sort((a, b) => wide(a) - wide(b))); i += n; }
  return { f: r.formation || '', p: out.map((q) => ({ n: q.athlete.lastName || last(q.athlete.displayName), j: q.jersey || '' })) }; };
const lu = { h: xi(H), a: xi(A) };
const nextOf = (c) => { try { const j = J(`https://site.api.espn.com/apis/site/v2/sports/soccer/${league}/teams/${c.team.id}/schedule?fixture=true`); const e = (j.events || []).find((x) => Date.parse(x.date) > Date.parse(comp.date) + 3 * 3600e3); if (!e) return null;
  const cs = e.competitions[0].competitors, me = cs.find((x) => x.team.id === c.team.id), op = cs.find((x) => x.team.id !== c.team.id); return { opp: op.team.displayName, home: me.homeAway === 'home', date: e.date, day: new Date(e.date).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'Europe/London' }) }; } catch (e) { return null; } };
const nx = { h: nextOf(H), a: nextOf(A) };
const halfShots = { h: [0, 0], a: [0, 0] }; let htH = 0, htA = 0;
for (const p of plays) { const s = side(p.team?.displayName), t = p.type?.text || ''; if (s && (/^Shot/.test(t) || GOALT.test(t)) && p.period?.number <= 2) halfShots[s][p.period.number - 1]++; }

// ---- the script: one line per scene, written from the facts ----
const ORD = (n) => n + (n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th');
const pos = (n) => n + (/s$/i.test(n) ? "'" : "'s");
const hN = M.home.name, aN = M.away.name, win = hs > as ? 'h' : as > hs ? 'a' : '', WN = win === 'h' ? hN : aN, LN = win === 'h' ? aN : hN, lose = win === 'h' ? 'a' : 'h';
const ws = Math.max(hs, as), ls = Math.min(hs, as), rW = rk(win).rank, rL = rk(lose).rank;
const upset = win && rL && rW && rL <= 4 && rW - rL >= 4;
const scenes = [];
const fSay = (f) => f.split('-').map((n) => NUM[+n] || n).join(' ');
const runOf = (f) => { let n = 0; for (let i = f.length - 1; i >= 0 && f[i] === f[f.length - 1]; i--) n++; return n; };
const formLine = (n, f) => { const w = f.filter((x) => x === 'W').length, r = runOf(f), L = f[f.length - 1]; return !f.length ? '' : r >= 3 && L === 'W' ? `${n} came into this on ${NUM[r]} straight wins` : r >= 3 && L === 'L' ? `${n} had lost their last ${NUM[r]}` : `${n} had won ${NUM[w]} of their last ${NUM[f.length]}`; };
const say = (id, text, extra = {}) => scenes.push({ id, say: text.replace(/\s+/g, ' ').trim(), ...extra });
if (!win) say('title', `${hN} and ${aN} shared the points at ${M.venue}. It finished ${sayScore(hs, as)}.`);
else if (upset) say('title', `A shock at ${/^(Santiago|Estadio|Stade|Stadio)/.test(M.venue) ? 'the ' : ''}${M.venue}. ${LN}, ${ORD(rL)} in the table, beaten ${sayScore(ws, ls)} ${win === 'a' ? 'at home ' : ''}by ${WN}.`);
else say('title', `${WN} beat ${LN} ${sayScore(ws, ls)} at ${M.venue}.`);
if (fh.length && fa.length) say('form', `${formLine(hN, fh)}. ${formLine(aN, fa)}.`);
if (lu.h.p.length === 11 && lu.a.p.length === 11) say('lineups', `${hN} lined up in a ${fSay(lu.h.f)}. ${aN} went with a ${fSay(lu.a.f)}.`);
const sL = lose === 'h' ? sh : sa, sW = lose === 'h' ? sa : sh;
if (win && sL.possessionPct >= 60 && sL.totalShots >= sW.totalShots * 1.8) say('momentum', `${LN} had ${Math.round(sL.possessionPct)} percent of the ball and ${sL.totalShots} shots to ${pos(WN)} ${sW.totalShots}. This is how the pressure built, and how little came of it.`);
else say('momentum', `This is how the match flowed. ${hN} above the line, ${aN} below it, and the taller the bar, the bigger the chance.`);
const FROM = { close: 'from close range', outside: 'from outside the area', leftbox: 'from the left of the area', rightbox: 'from the right of the area', six: 'from inside the six yard box', centre: 'from the middle of the area', long: 'from long range' };
goals.forEach((g, i) => {
  const tn = g.s === 'h' ? hN : aN, lead = g.h === g.a ? `${tn} are level at ${sayScore(g.h, g.a)}` : (g.s === 'h' ? g.h - g.a : g.a - g.h) === 1 && Math.min(g.h, g.a) === 0 && g.h + g.a === 1 ? `${tn} lead` : (g.s === 'h' ? g.h > g.a : g.a > g.h) ? `${tn} lead ${sayScore(Math.max(g.h, g.a), Math.min(g.h, g.a))}` : `${tn} pull one back, and it is ${sayScore(Math.max(g.h, g.a), Math.min(g.h, g.a))}`;
  const verb = g.own ? `of ${g.s === 'h' ? aN : hN} turns the ball into his own net` : g.pen ? 'scores from the penalty spot' : g.foot === 'head' ? 'heads in' : g.foot ? [`finishes with his ${g.foot} foot`, `scores with his ${g.foot} foot`, `strikes with his ${g.foot} foot`, `puts it away with his ${g.foot} foot`][i % 4] : 'scores';
  const setup = g.how === 'break' ? ' at the end of a fast break' : g.how === 'corner' ? ' after a corner' : g.how === 'cross' ? ' from a cross' : g.how === 'through' ? ' from a through ball' : '';
  const ass = g.assist ? ` ${last(g.assist)} with the assist.` : '';
  say('goal', `${g.minSay} minutes. ${g.scorer} ${verb}${g.pen || g.own ? '' : ' ' + (FROM[g.from] || '')}${setup}.${ass} ${lead}.`, { goal: i });
});
{ const fg = goals.filter((g) => g.min <= 45 || /^45 plus/.test(g.minSay)), l = fg[fg.length - 1], h1 = l ? l.h : 0, a1 = l ? l.a : 0, at = scenes.findIndex((x) => x.id === 'goal' && goals[x.goal].min > 45 && !/^45 plus/.test(goals[x.goal].minSay));
  const line = `Half time. ${h1 === a1 ? `It was ${sayScore(h1, a1)}` : `${h1 > a1 ? hN : aN} led ${sayScore(Math.max(h1, a1), Math.min(h1, a1))}`}. ${hN} had ${halfShots.h[0]} shots in the first half, ${aN} ${halfShots.a[0]}.`.replace(/\s+/g, ' ');
  scenes.splice(at < 0 ? scenes.length : at, 0, { id: 'half', say: line, h: h1, a: a1 }); }
const mm = moments.map((m) => { const tn = m.s === 'h' ? hN : aN;
  return /Woodwork/.test(m.type) ? `${m.who} hit the ${m.post} for ${tn} on ${m.minSay} minutes` : /^VAR/.test(m.type) ? (m.noPen ? `a penalty for ${tn} was overturned by the video referee` : `the video referee stepped in on ${m.minSay} minutes`) : /Red/.test(m.type) ? `${m.who} was sent off${m.second ? ' for a second yellow card' : ''} on ${m.minSay} minutes` : `${m.who} missed a penalty on ${m.minSay} minutes`; });
if (mm.length) say('moments', `The other big moments. ${mm.join('. Then ')}.`.replace(/\. ([a-z])/g, (x, c) => '. ' + c.toUpperCase()));
say('shots', `Every shot of the match. ${hN} had ${sh.totalShots}, ${sh.shotsOnTarget} on target. ${aN} had ${sa.totalShots}, ${sa.shotsOnTarget} on target${win && sW.totalShots < sL.totalShots ? `, and scored with ${ws} of them` : ''}.`);
say('stats', `The numbers. Possession ${Math.round(sh.possessionPct)} percent to ${Math.round(sa.possessionPct)}. Corners ${sh.wonCorners} to ${sa.wonCorners}. ${sa.saves >= sh.saves ? `${pos(aN)} goalkeeper made ${sa.saves || 'no'} saves, ${pos(hN)} made ${sh.saves || 'none'}` : `${pos(hN)} goalkeeper made ${sh.saves} saves, ${pos(aN)} made ${sa.saves || 'none'}`}.`);
if (table.length && rk('h').rank) say('table', `In the table, ${hN} are ${ORD(rk('h').rank)} on ${rk('h').pts} points. ${aN} are ${ORD(rk('a').rank)} with ${rk('a').pts}.`);
{ const one = (n, x) => x ? `${n} ${x.home ? 'are at home to' : 'go to'} ${x.opp} on ${x.day}` : ''; const l = [one(hN, nx.h), one(aN, nx.a)].filter(Boolean); if (l.length) say('next', `Next up. ${l.join('. ')}.`); }
say('outro', `Line-ups, full stats and live scores for every match are at score buzz dot net.`);
// ---- title, thumbnail words, tags (the description and chapters are written by meta.js once the scene times are known) ----
const lg = M.league.replace(/^(Spanish|English|Italian|German|French|Dutch|Portuguese) /, '').replace(/^LALIGA$/, 'LaLiga'); M.lg = lg;
const lateWin = win && goals.length && goals[goals.length - 1].min >= 85 && goals[goals.length - 1].s === win && ws - ls === 1;
const short = (n) => n.replace(/^(FC|AFC|CF|AC|AS|SC|RC|RCD|CD|UD|SD) | (FC|CF|AFC|SC)$/g, '');
// SEO (owner 30 Nov 2026: "proper seo title, description, keywords"): the search people type is "<home> vs <away>", so the title
// starts with exactly that and the score, then the hook, then the league. Never "highlights" (no footage).
const SW = short(win ? (win === 'h' ? M.home.sn : M.away.sn) : M.home.sn), SL = short(win === 'h' ? M.away.sn : M.home.sn);
const vs = `${short(hN)} vs ${short(aN)} ${hs}-${as}`;
const hookT = !win ? (hs + as >= 4 ? `${hs + as}-Goal Draw` : hs + as === 0 ? 'Goalless Draw' : 'Points Shared') : upset ? `${SW} Stun ${SL}` : lateWin ? `Late Winner for ${SW}` : ws - ls >= 3 ? `${SW} Run Riot` : `${SW} Take the Points`;
let title = `${vs} | ${hookT} | ${lg} Match Recap`; if (title.length > 100) title = `${short(M.home.sn)} vs ${short(M.away.sn)} ${hs}-${as} | ${hookT} | ${lg} Match Recap`; if (title.length > 100) title = `${vs} | ${lg} Match Recap`;
const thumb = { hook: !win ? (hs + as >= 4 ? `${hs + as} goals shared` : 'Points shared') : upset ? `${SW} stun ${SL}` : lateWin ? `${SW} win it late` : ws - ls >= 3 ? `${SW} run riot` : `${SW} take the points`,
  hi: !win ? 'SHARED' : upset ? 'STUN' : lateWin ? 'LATE' : ws - ls >= 3 ? 'RIOT' : 'POINTS',
  sticker: upset ? 'UPSET' : hs + as >= 5 ? `${hs + as} GOALS` : lateWin ? 'LATE WINNER' : moments.some((m) => /Red/.test(m.type)) ? 'RED CARD' : 'FULL TIME' };
const scorers = [...new Set(goals.filter((g) => !g.own).map((g) => g.scorer))];
const yr = new Date(comp.date).getUTCFullYear();
const tags = [...new Set([`${short(hN)} vs ${short(aN)}`, `${short(aN)} vs ${short(hN)}`, short(hN), short(aN), `${short(hN)} vs ${short(aN)} ${hs}-${as}`, `${short(hN)} ${short(aN)} goals`, ...scorers.slice(0, 4),
  `${short(hN)} vs ${short(aN)} highlights`, `${short(hN)} ${short(aN)} highlights`, lg, `${lg} highlights`, `${lg} ${yr}`, `${lg} match recap`, `${short(hN)} ${short(aN)} recap`, 'match recap', 'scorebuzz'])].filter((t) => t.length <= 60).slice(0, 18);
// YouTube refuses the upload ("invalid video keywords") when the tags add up to more than 500 characters; a tag with a space counts 2 extra (8 Dec 2026)
const tagLen = (a) => a.reduce((n, t) => n + t.length + (/\s/.test(t) ? 2 : 0), 0) + a.length - 1;
while (tagLen(tags) > 470) tags.pop();
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(out + '/recap.json', JSON.stringify({ meta: M, mom, shots, goals, moments, stats, table, form: { h: fh, a: fa }, lineups: lu, next: nx, halfShots, title, thumb, tags, scorers, scenes }, null, 1));
console.log(scenes.map((s) => `[${s.id}] ${s.say}`).join('\n'));
