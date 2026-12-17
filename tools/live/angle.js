// The "angle" of a game: the one story this stream is built around, worked out from ESPN's own numbers.
// (Owner, 28 Nov 2026: every stream must be its own show, not the same template with other team names.)
//
//   node tools/live/angle.js <league key> <ESPN event id>      -> JSON on stdout
//
// Output: { league, event, home, away, start, venue, facts[], angle: { type, tag, headline[], strap, title, lead },
//           module: what the stream shows on screen for this angle (live table / aggregate / head-to-head numbers) }
// Every sentence comes from a number in ESPN's standings or game summary (or the fixed list of derbies below); nothing is guessed.
// Angles, strongest first: two-legged tie (aggregate) > derby > title race > "can go top" > relegation > top v bottom >
// a winning / losing run > places close together > plain "nth v mth".
const feed = require('./feed');

const J = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`${r.status} ${u}`); return r.json(); };
const SITE = 'https://site.api.espn.com/apis/site/v2/sports', STAND = 'https://site.api.espn.com/apis/v2/sports';
const ord = (n) => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
const num = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const word = (n) => (n >= 0 && n < num.length ? num[n] : String(n));
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const pl = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const an = (w) => (/^[AEIOUÁÉÍÓÚ]/i.test(w) ? 'An' : 'A');

// Fixtures with a name of their own (public knowledge, not from the feed). Team names as ESPN writes them.
const DERBIES = [
  ['Everton', 'Liverpool', 'Merseyside derby'], ['Arsenal', 'Tottenham Hotspur', 'North London derby'], ['Manchester United', 'Manchester City', 'Manchester derby'],
  ['Sunderland', 'Newcastle United', 'Tyne-Wear derby'], ['Swansea City', 'Cardiff City', 'South Wales derby'], ['Celtic', 'Rangers', 'Old Firm'],
  ['Real Madrid', 'Barcelona', 'El Clásico'], ['Real Madrid', 'Atlético Madrid', 'Madrid derby'], ['Real Betis', 'Sevilla', 'Seville derby'],
  ['Internazionale', 'AC Milan', 'Milan derby'], ['AS Roma', 'Lazio', 'Rome derby'], ['Borussia Dortmund', 'Bayern Munich', 'Der Klassiker'],
  ['Marseille', 'Paris Saint-Germain', 'Le Classique'], ['América', 'Guadalajara', 'Clásico Nacional'], ['Boca Juniors', 'River Plate', 'Superclásico'],
  ['Florida Panthers', 'Tampa Bay Lightning', 'Battle of Florida'], ['Edmonton Oilers', 'Calgary Flames', 'Battle of Alberta'],
  ['New York Rangers', 'New York Islanders', 'Battle of New York'], ['Los Angeles Kings', 'Anaheim Ducks', 'Freeway Face-Off'],
  ['Pittsburgh Penguins', 'Philadelphia Flyers', 'Battle of Pennsylvania'], ['Montreal Canadiens', 'Toronto Maple Leafs', 'Original Six rivalry'],
  ['Los Angeles Lakers', 'Boston Celtics', 'Lakers-Celtics'], ['Los Angeles Lakers', 'LA Clippers', 'Battle of LA'], ['New York Knicks', 'Brooklyn Nets', 'Battle of New York'],
];
const derby = (a, b) => (DERBIES.find((d) => (d[0] === a && d[1] === b) || (d[0] === b && d[1] === a)) || [])[2] || '';

// ESPN shortens some clubs to an initial ("S Bratislava"): nobody searches that, so those keep the full name (same rule as feed.js)
// youth teams keep "U17" ("Spain U17"), like feed.js (owner, 8 Dec 2026: U-17 World Cup)
// colleges are known by the school ("BYU", "Montana State"), never the mascot; the PWHL by the full club name (13 Dec 2026)
let LG_NOW = '';
const nick = (t) => { if (['ncaaf', 'fcs', 'ncaad2', 'ncaab'].includes(LG_NOW)) return String(t.location || t.shortDisplayName || t.displayName).trim(); if (LG_NOW === 'pwhl') return String(t.displayName || t.name).trim(); if (/\bU-?\d\d\b/i.test(t.displayName || '')) return String(t.displayName).trim(); const s = String(t.shortDisplayName || t.name || t.displayName).trim(); return /^[A-Z]\.? \S/.test(s) ? (t.displayName || t.name || s) : s; };
const teamOf = (c) => { const t = c.team || {}; return { id: String(c.id || t.id), name: t.displayName, short: nick(t), abbr: t.abbreviation, color: t.color || '', alt: t.alternateColor || '', logo: (t.logos || [])[0]?.href || t.logo || '' }; };
const stat = (e, k, disp) => { const s = (e.stats || []).find((x) => x.name === k); return s ? (disp ? s.displayValue : s.value) : undefined; };

// last five results (all competitions), newest last: "WWDLW"
const formOf = (sum, id) => { const f = (sum.lastFiveGames || []).find((x) => String(x.team?.id) === id); return f ? (f.events || []).map((e) => e.gameResult || '').join('') : ''; };
const runOf = (form) => { const m = /(W+|L+|D+)$/.exec(form) || ['']; return { k: m[0][0] || '', n: m[0].length }; };

async function soccer(L, key, id, sum, H, A, out) {
  const comp = sum.header.competitions[0], facts = out.facts, cands = [];
  // ---- table ----
  let rows = [];
  try {
    const st = await J(`${STAND}/${L.path}/standings`);
    const groups = (st.children || []).map((c) => c.standings?.entries || []).filter((g) => g.length);
    const g = groups.find((x) => x.some((e) => String(e.team.id) === H.id) && x.some((e) => String(e.team.id) === A.id)) || [];
    rows = g.map((e) => ({ id: String(e.team.id), n: e.team.shortDisplayName || e.team.displayName, ab: e.team.abbreviation, p: stat(e, 'gamesPlayed') || 0, gd: stat(e, 'pointDifferential') || 0, gf: stat(e, 'pointsFor') || 0, pts: stat(e, 'points') || 0, r: stat(e, 'rank') || 0, note: e.note?.description || '' }))
      .sort((a, b) => a.r - b.r);
  } catch (e) { /* cups have no table */ }
  const h = rows.find((r) => r.id === H.id), a = rows.find((r) => r.id === A.id), n = rows.length, lname = L.name || L.label;
  // 3 Dec 2026 (San Jose v Houston, an MLS play-off game 3, went out as "European places · as it stands"): play-offs are told by the
  // season's name or a series on the game, not only by ESPN's type 3
  const tie = !!sum.header.competitions[0].leg || sum.header.season?.type === 3 || /play-?offs?|final|knock-?out|liguilla|repechage/i.test(sum.header.season?.name || '') || !!(comp.series || []).length;      // a knock-out tie or play-off game: the league table is over, so no table angles
  if (h && a && !tie) out.tbl = { h, a };
  if (h && a && tie) facts.push(`In the regular season ${H.short} finished ${ord(h.r)} (${pl(h.pts, 'point')}) and ${A.short} ${ord(a.r)} (${a.pts}).`);
  if (h && a && h.p >= 6 && !tie) {
    const hi = h.r < a.r ? h : a, lo = hi === h ? a : h, HI = hi === h ? H : A, LO = hi === h ? A : H, gap = hi.pts - lo.pts, top = rows[0];
    facts.push(`${HI.short} are ${ord(hi.r)} with ${pl(hi.pts, 'point')} from ${pl(hi.p, 'game')}; ${LO.short} are ${ord(lo.r)} with ${lo.pts}.`);
    const mod = { type: 'table', title: `${lname} · as it stands`, h: H.id, a: A.id, rows: rows.map((r) => ({ id: r.id, n: r.n, p: r.p, gd: r.gd, gf: r.gf, pts: r.pts })) };
    if (hi.r === 1 && lo.r <= 4 && gap <= 9) {
      facts.push(`${an(HI.short)} ${HI.short} win takes the gap to ${gap + 3}; ${an(LO.short).toLowerCase()} ${LO.short} win cuts it to ${Math.max(gap - 3, 0)}.`);
      cands.push({ type: 'title-race', score: 86, tag: 'Title race', headline: [`${gap + 3} clear`, `or back to ${Math.max(gap - 3, 0)}?`], strap: `${HI.short} lead ${LO.short} by ${gap} before kick-off`,
        title: `${H.short} vs ${A.short} – Title Race: ${gap + 3} Clear or Back to ${Math.max(gap - 3, 0)}?`, lead: `First against ${ord(lo.r)} in the ${lname}, with ${pl(gap, 'point')} between them.`, module: mod });
    } else if (hi.r <= 3 && lo.r <= 3) {
      cands.push({ type: 'title-race', score: 84, tag: 'Top of the table', headline: [`${ord(hi.r)} v ${ord(lo.r)}`, `${pl(gap, 'point')} apart`], strap: `${ord(hi.r)} v ${ord(lo.r)}: ${pl(gap, 'point')} between them`,
        title: `${H.short} vs ${A.short} – ${ord(hi.r)} v ${ord(lo.r)} at the Top of the ${lname}`, lead: `Two of the top three meet in the ${lname}.`, module: mod });
    }
    for (const [x, X] of [[h, H], [a, A]]) {      // can either side go top with a win?
      if (x.r > 1 && x !== top && top.id !== H.id && top.id !== A.id && (x.pts + 3 > top.pts || (x.pts + 3 === top.pts && x.gd + 1 > top.gd))) {
        facts.push(`${X.short} go top of the ${lname} with a win (${top.n} lead on ${top.pts}).`);
        cands.push({ type: 'go-top', score: 80, tag: 'Top spot', headline: [`Can ${X.short}`, 'go top?'], strap: `${X.short} go top with a win`, title: `Can ${X.short} Go Top? ${H.short} vs ${A.short}`, lead: `${X.short} can finish the day top of the ${lname}.`, module: mod });
      }
    }
    if (n >= 16 && h.r > n - 6 && a.r > n - 6) {
      facts.push(`Both sides are in the bottom six.`);
      cands.push({ type: 'relegation', score: 76, tag: 'Relegation fight', headline: [`${ord(hi.r)} v ${ord(lo.r)}`, 'at the bottom'], strap: `${ord(hi.r)} v ${ord(lo.r)}: both in the bottom six`, title: `${H.short} vs ${A.short} – ${ord(hi.r)} v ${ord(lo.r)} in the Fight to Stay Up`, lead: `A game between two sides in the bottom six of the ${lname}.`, module: mod });
    } else if (n >= 16) {
      const safe = rows[n - 4];      // the last safe place
      for (const [x, X] of [[h, H], [a, A]]) if (x.r > n - 3 && safe && x.pts + 3 >= safe.pts) {
        facts.push(`${X.short} start in the bottom three, ${pl(safe.pts - x.pts, 'point')} from safety.`);
        cands.push({ type: 'relegation', score: 66, tag: 'Relegation fight', headline: [`Can ${X.short}`, 'climb out?'], strap: `${X.short} can leave the bottom three with a win`, title: `Can ${X.short} Climb Out of the Bottom Three? ${H.short} vs ${A.short}`, lead: `${X.short} can climb out of the bottom three today.`, module: mod });
      }
    }
    if (hi.r <= 3 && n >= 16 && lo.r > n - 3) cands.push({ type: 'top-bottom', score: 52, tag: 'Top v bottom', headline: [`${ord(hi.r)} v ${ord(lo.r)}`, `${pl(gap, 'point')} apart`], strap: `${ord(hi.r)} against ${ord(lo.r)}`, title: `${H.short} vs ${A.short} – ${ord(hi.r)} Against ${ord(lo.r)}`, lead: `${ord(hi.r)} play ${ord(lo.r)} in the ${lname}.`, module: mod });
    if (Math.abs(h.r - a.r) <= 3 && gap <= 3 && hi.r >= 2 && hi.r <= 8) cands.push({ type: 'places', score: 48, tag: /^soccer\/(eng|esp|ita|ger|fra|ned|por|bel|tur|sco|aut|den|nor|swe|sui|gre|rus)\./.test(L.path) ? 'European places' : 'Race for the top places', headline: [`${ord(hi.r)} v ${ord(lo.r)}`, gap ? `${pl(gap, 'point')} apart` : 'level on points'], strap: `${ord(hi.r)} v ${ord(lo.r)}, ${gap ? pl(gap, 'point') + ' apart' : 'level on points'}`, title: `${H.short} vs ${A.short} – ${ord(hi.r)} v ${ord(lo.r)}, ${gap ? cap(word(gap)) + (gap === 1 ? ' Point' : ' Points') + ' Apart' : 'Level on Points'}`, lead: `${ord(hi.r)} against ${ord(lo.r)}, with ${gap ? pl(gap, 'point') : 'nothing'} between them.`, module: mod });
    cands.push({ type: 'table', score: 12, tag: lname, headline: [`${ord(h.r)} v ${ord(a.r)}`, gap ? `${pl(gap, 'point')} apart` : 'level on points'], strap: `${ord(h.r)} v ${ord(a.r)} in the ${lname}`, title: `${H.short} vs ${A.short} – ${ord(h.r)} v ${ord(a.r)}, ${gap ? `${gap} ${gap === 1 ? 'Point' : 'Points'} Apart` : 'Level on Points'}`, lead: `${ord(h.r)} host ${ord(a.r)} in the ${lname}.`, module: mod });
  }
  // ---- two-legged tie ----
  const ser = (comp.series || [])[0];
  if (comp.leg?.value === 2 && ser) {
    const first = (ser.events || []).map((e) => String(e.id)).find((x) => x !== String(id));
    try {
      const f = (await J(`${SITE}/${L.path}/summary?event=${first}`)).header.competitions[0], sc = {};
      for (const c of f.competitors) sc[String(c.id)] = Number(c.score) || 0;
      const fh = f.competitors.find((c) => c.homeAway === 'home'), fa = f.competitors.find((c) => c.homeAway === 'away'), nm = (c) => (String(c.id) === H.id ? H.short : A.short);
      const ah = sc[H.id], aa = sc[A.id], round = String(ser.title || '').split(' - ').pop(), next = /quarter/i.test(round) ? 'the semi-finals' : /semi/i.test(round) ? 'the final' : 'the next round';
      const tag = `${round.replace(/Quarterfinals?/i, 'Quarter-final').replace(/Semifinals?/i, 'Semi-final')} · 2nd leg`;
      facts.push(`First leg: ${nm(fh)} ${sc[String(fh.id)]}-${sc[String(fa.id)]} ${nm(fa)}.`);
      const mod = { type: 'agg', title: tag, first: `1st leg: ${nm(fh)} ${sc[String(fh.id)]}–${sc[String(fa.id)]} ${nm(fa)}`, base: [ah, aa] };
      if (ah === aa) cands.push({ type: 'aggregate', score: 100, tag, headline: [`${ah}–${aa} after leg one`, `winner reaches ${next.replace('semi-finals', 'semis')}`], strap: `Level at ${ah}–${aa} on aggregate`, title: `${H.short} vs ${A.short} – 2nd Leg, Level at ${ah}-${aa}: Who Reaches ${next.replace(/\b(semi-finals|final|next round)\b/, (w) => w.replace(/\b\w/g, (c) => c.toUpperCase()))}?`, lead: `Second leg of the ${round.toLowerCase()}, level at ${ah}-${aa} after the first game: whoever wins tonight is through to ${next}.`, module: mod });
      else { const U = ah > aa ? H : A, D = U === H ? A : H, d = Math.abs(ah - aa);
        cands.push({ type: 'aggregate', score: 100, tag, headline: [`${U.short} lead ${Math.max(ah, aa)}–${Math.min(ah, aa)}`, `can ${D.short} turn it round?`], strap: `${U.short} lead ${Math.max(ah, aa)}–${Math.min(ah, aa)} on aggregate`, title: `${H.short} vs ${A.short} – 2nd Leg: ${U.short} Lead ${Math.max(ah, aa)}-${Math.min(ah, aa)}, Can ${D.short} Turn It Round?`, lead: `Second leg of the ${round.toLowerCase()}: ${U.short} bring a ${Math.max(ah, aa)}-${Math.min(ah, aa)} lead, so ${D.short} need to win by ${d > 1 ? `${word(d)} just to level the tie` : 'one to level the tie'}.`, module: mod }); }
    } catch (e) { /* first leg not readable: no aggregate angle */ }
  }
  return cands;
}

async function american(L, key, id, sum, H, A, out) {
  const facts = out.facts, cands = [], sport = L.path.split('/')[0];
  let rows = [];
  try {
    const st = await J(`${STAND}/${L.path}/standings`);
    for (const conf of st.children || []) for (const e of conf.standings?.entries || []) rows.push({ id: String(e.team.id), conf: (conf.name || '').replace(' Conference', '').replace('Eastern', 'East').replace('Western', 'West'), rec: String(stat(e, 'overall', 1) || '').split(',')[0], pts: stat(e, 'points'), seed: stat(e, 'playoffSeed') || 0, streak: String(stat(e, 'streak', 1) || ''), l10: String(stat(e, 'Last Ten Games', 1) || '').split(',')[0] });
  } catch (e) { /* no table */ }
  const h = rows.find((r) => r.id === H.id), a = rows.find((r) => r.id === A.id);
  const run = (r) => { const m = /^([WL])(\d+)$/.exec(r?.streak || ''); return m ? { k: m[1], n: +m[2] } : { k: '', n: 0 }; };
  const ss = (sum.seasonseries || []).find((x) => /season/i.test(x.type || '') || /season series/i.test(x.title || '') || /series/i.test(x.summary || ''));
  const played = (ss?.events || []).filter((e) => e.status === 'post' || e.statusType?.completed || e.competitors?.some((c) => c.winner)).length;
  const dName = derby(H.name, A.name);
  const mod = { type: 'duel', title: dName || 'Tale of the tape', rows: [] };
  if (h && a) {
    mod.rows.push({ k: 'Record', h: h.rec, a: a.rec }, { k: `${h.conf === a.conf ? h.conf : 'Conf.'} seed`, h: ord(h.seed), a: ord(a.seed) }, { k: 'Streak', h: h.streak, a: a.streak });
    if (h.l10 && a.l10) mod.rows.push({ k: 'Last 10', h: h.l10, a: a.l10 });
    facts.push(`The ${H.short} are ${h.rec} (${ord(h.seed)} in the ${h.conf}); the ${A.short} are ${a.rec} (${ord(a.seed)} in the ${a.conf}).`);
  }
  const fh = formOf(sum, H.id), fa = formOf(sum, A.id);
  if (fh && fa) mod.rows.push({ k: 'Last 5', h: fh, a: fa });
  if (ss?.summary) { mod.note = `Season series: ${played ? ss.summary : 'first meeting'}`; facts.push(played ? `Season series so far: ${ss.summary.replace(/^Series /, '')}.` : 'This is their first meeting of the season.'); }
  const rh = run(h), ra = run(a), runTxt = (X, r) => `The ${X.short} have ${r.k === 'W' ? 'won' : 'lost'} ${word(r.n)} in a row`;
  if (rh.n >= 3) facts.push(runTxt(H, rh) + '.'); if (ra.n >= 3) facts.push(runTxt(A, ra) + '.');
  const big = rh.n >= ra.n ? [H, rh, A, ra] : [A, ra, H, rh];
  if (dName) {
    const two = rh.n >= 3 && ra.n >= 3 && rh.k !== ra.k;
    cands.push({ type: 'derby', score: 90, tag: dName, headline: two ? [`${word(Math.max(rh.n, ra.n))} wins in a row`.replace(/^./, (c) => c.toUpperCase()), `v ${word(rh.k === 'W' ? ra.n : rh.n)} defeats`] : [dName, h && a ? `${ord(a.seed)} v ${ord(h.seed)} in the ${h.conf}` : ''],
      strap: two ? `${(rh.k === 'W' ? H : A).short} on ${word(rh.k === 'W' ? rh.n : ra.n)} straight wins, ${(rh.k === 'W' ? A : H).short} on ${word(rh.k === 'W' ? ra.n : rh.n)} defeats` : `${dName}: ${H.short} v ${A.short}`,
      title: `${H.short} vs ${A.short} – ${dName}${two ? `: ${rh.k === 'W' ? rh.n : ra.n} Wins in a Row v ${rh.k === 'W' ? ra.n : rh.n} Defeats` : h && a ? `: ${ord(h.seed)} v ${ord(a.seed)} in the ${h.conf}` : ''}`,
      lead: `The ${dName}${h && a && h.conf === a.conf ? `, and ${ord(h.seed)} against ${ord(a.seed)} in the ${h.conf}` : ''}.`, module: mod });
  }
  if (big[1].n >= 4) { const [X, r, Y] = big;
    cands.push({ type: 'streak', score: 68 + r.n, tag: r.k === 'W' ? 'Winning run' : 'Losing run', headline: r.k === 'W' ? [`${word(r.n)} wins in a row`.replace(/^./, (c) => c.toUpperCase()), `can the ${Y.short} stop it?`] : [`${word(r.n)} defeats in a row`.replace(/^./, (c) => c.toUpperCase()), `can the ${X.short} end it?`],
      strap: runTxt(X, r).replace(/^The /, ''), title: r.k === 'W' ? `${H.short} vs ${A.short} – Can ${Y.short} End ${X.short}' ${cap(word(r.n))}-Game Winning Run?`.replace("s' ", "s' ") : `${H.short} vs ${A.short} – ${X.short} Try to End a ${cap(word(r.n))}-Game Losing Run`, lead: r.k === 'W' ? `Can anyone stop the ${X.short}?` : `The ${X.short} need a win badly.`, module: mod });
  }
  if (h && a && h.conf === a.conf && h.seed <= 3 && a.seed <= 3) cands.push({ type: 'top', score: 74, tag: `Top of the ${h.conf}`, headline: [`${ord(Math.min(h.seed, a.seed))} v ${ord(Math.max(h.seed, a.seed))}`, `in the ${h.conf}`], strap: `${ord(h.seed)} v ${ord(a.seed)} in the ${h.conf}`, title: `${H.short} vs ${A.short} – ${ord(Math.min(h.seed, a.seed))} v ${ord(Math.max(h.seed, a.seed))} in the ${h.conf}`, lead: `Two of the top three in the ${h.conf} meet.`, module: mod });
  if (played >= 1 && ss?.summary) cands.push({ type: 'series', score: 40, tag: 'Season series', headline: [`Meeting ${word(played + 1)}`, ss.summary.replace(/^Series /, '')], strap: `Season series: ${ss.summary}`, title: `${H.short} vs ${A.short} – Meeting ${cap(word(played + 1))} of the Season (${ss.summary})`, lead: `The ${ord(played + 1)} meeting of the season.`, module: mod });
  if (h && a) cands.push({ type: 'table', score: 10, tag: L.name || L.label, headline: [`${a.rec} v ${h.rec}`, h.conf === a.conf ? `${ord(a.seed)} v ${ord(h.seed)} in the ${h.conf}` : ''], strap: `${H.short} ${h.rec}, ${A.short} ${a.rec}`, title: `${H.short} vs ${A.short} – ${h.rec} Against ${a.rec}`, lead: `${H.short} (${h.rec}) host ${A.short} (${a.rec}).`, module: mod });
  return cands;
}

async function angle(key, id) {
  LG_NOW = key;
  const L = feed.LEAGUES[key]; if (!L) throw new Error(`unknown league ${key}`);
  const sum = await J(`${SITE}/${L.path}/summary?event=${id}`), comp = sum.header.competitions[0];
  const H = teamOf(comp.competitors.find((c) => c.homeAway === 'home')), A = teamOf(comp.competitors.find((c) => c.homeAway === 'away'));
  if (L.women) for (const T of [H, A]) T.short += ' (W)'; // women's leagues: "Arsenal (W)" (owner, 8 Dec 2026)
  const out = { league: key, leagueName: L.name || L.label, event: String(id), home: H, away: A, start: comp.date, venue: sum.gameInfo?.venue?.fullName || '', facts: [] };
  const cands = L.soccer ? await soccer(L, key, id, sum, H, A, out) : await american(L, key, id, sum, H, A, out);
  // facts every game has: form, the men to watch, the last meetings
  const fh = formOf(sum, H.id), fa = formOf(sum, A.id), wins = (f) => (f.match(/W/g) || []).length;
  if (fh && fa && L.soccer) out.facts.push(`Last five in all competitions: ${H.short} ${fh.split('').join(' ')} (${pl(wins(fh), 'win')}), ${A.short} ${fa.split('').join(' ')} (${pl(wins(fa), 'win')}).`);
  if (L.soccer) { const dn = derby(H.name, A.name), t = out.tbl;      // a derby leads, with where the two sides stand
    if (dn) { const DN = dn.replace(/\b[a-z]/g, (c) => c.toUpperCase()), pos = t ? `${ord(t.h.r)} v ${ord(t.a.r)}` : '', gap = t ? Math.abs(t.h.pts - t.a.pts) : 0;
      cands.push({ type: 'derby', score: 90, tag: dn, headline: [dn, t ? `${pos}, ${gap ? pl(gap, 'point') + ' apart' : 'level on points'}` : ''], strap: t ? `${dn}: ${pos} in the ${out.leagueName}` : dn,
        title: `${H.short} vs ${A.short} – ${DN}${t ? `: ${pos}, ${gap ? `${gap} ${gap === 1 ? 'Point' : 'Points'} Apart` : 'Level on Points'}` : ''}`, lead: `The ${dn}.`, module: (cands[0] || {}).module }); } }
  const top = (T) => { const l = (sum.leaders || []).find((x) => String(x.team?.id) === T.id), c = (l?.leaders || []).find((x) => /goals|points/i.test(x.name)), p = c?.leaders?.[0];
    const v = p ? (/Goals:\s*(\d+)/.exec(p.displayValue || '') || [])[1] || p.displayValue : ''; return p ? { n: p.athlete?.displayName, v: String(v), k: /goals/i.test(c.name) ? 'goals' : /points/i.test(c.name) ? 'points' : c.displayName } : null; };
  const th = top(H), ta = top(A);
  if (th && ta && /^\d/.test(th.v) && /^\d/.test(ta.v)) out.facts.push(`Leading the way this season: ${th.n} (${th.v} ${th.k}) for ${L.soccer ? '' : 'the '}${H.short}, ${ta.n} (${ta.v} ${ta.k}) for ${L.soccer ? '' : 'the '}${A.short}.`);
  const hh = (sum.seasonseries || []).find((x) => x.type === 'head-to-head');
  if (hh?.summary && L.soccer) {      // "Series tied 2-2-1" / "AME leads series 2-1-2": wins-losses-draws from the leader's side
    const m = /(?:^Series tied|^(\w+) leads series) (\d+)-(\d+)-(\d+)/.exec(hh.summary), nMeet = hh.totalCompetitions || 5;
    if (m) { const lead = m[1] ? (m[1] === H.abbr ? H : m[1] === A.abbr ? A : null) : H, oth = lead === H ? A : H;
      if (lead) out.facts.push(`Their last ${word(nMeet)} meetings: ${lead.short} ${pl(+m[2], 'win')}, ${oth.short} ${m[3]}, ${pl(+m[4], 'draw')}.`); }
  }
  cands.sort((x, y) => y.score - x.score);
  const best = cands[0] || { type: 'default', tag: L.name || L.label, headline: [`${H.short} v ${A.short}`, ''], strap: '', title: `${H.short} vs ${A.short}`, lead: '', module: null };
  out.angle = { type: best.type, tag: best.tag, headline: best.headline.filter(Boolean), strap: best.strap, lead: best.lead, also: cands.slice(1, 4).map((c) => c.type) };
  // owner, 5 Dec 2026: short titles with the search phrase first ("Man Utd vs Coventry Live Score | Premier League Live Scoreboard").
  // The story titles ran to 80-98 characters, YouTube cut off the league, and they drew about a third of the views of plain
  // ones on both channels; the story now opens the description instead. "Live Scoreboard" always closes the title so nobody
  // expects match video.
  const title = `${H.short} vs ${A.short} Live Score | ${out.leagueName} Live Scoreboard`;
  out.story = best.title && best.title !== `${H.short} vs ${A.short}` ? best.title.replace(new RegExp('^' + `${H.short} vs ${A.short}`.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*[–-]\\s*'), '') : '';
  if (out.story.endsWith(` ${H.short} vs ${A.short}`)) out.story = out.story.slice(0, -` ${H.short} vs ${A.short}`.length).trim();      // "Can X Go Top? A vs B"
  out.title = title;
  out.module = best.module || null;
  out.stream = { tag: best.tag, strap: best.strap, mod: best.module || null };      // what docs/live/center.html reads (slot.angle)
  return out;
}

const ukTime = (iso, tz, lab) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: tz }) + ' ' + lab;
// The stream's description: this game's own preview first, then what the stream is (and is not). No keyword lines.
function description(o) {
  const L = feed.LEAGUES[o.league], when = L.soccer ? `Kick-off ${ukTime(o.start, 'Europe/London', 'UK')} / ${ukTime(o.start, 'America/New_York', 'ET')}` : `Starts ${ukTime(o.start, 'America/New_York', 'ET')}`;
  const tags = [`#${o.leagueName.replace(/[^A-Za-z0-9]/g, '')}`, `#${(o.home.abbr + o.away.abbr).replace(/[^A-Za-z0-9]/g, '')}`, '#ScoreBuzz'];
  return [
    ...(o.story ? [`${o.story}.`.replace(/([?!.])\.$/, '$1'), ''] : []),
    `${o.home.name} vs ${o.away.name} · ${o.leagueName} · ${when}${o.venue ? ' · ' + o.venue : ''}`,
    '',
    [o.angle.lead, ...o.facts].filter(Boolean).join(' '),
    '',
    `On this stream: live score and clock, a 3D ${L.soccer ? 'match' : 'game'} tracker, written commentary, ${L.soccer ? 'line-ups, match stats, half-time and full-time reports' : 'game leaders, play-by-play and period reports'}, and a "Who wins?" poll in the chat.`,
    '',
    'The 3D pictures are a simulation drawn from live data. This stream does not show game footage.',
    '',
    'More live scores, fixtures and results: https://scorebuzz.net',
    '',
    // owner, 8 Dec 2026: our Telegram channels, the game's own sport first
    ...(() => { const t = require('./telegram').lines(o.league, L.soccer); return t.length ? [...t, ''] : []; })(),
    tags.join(' '),
  ].join('\n');
}

module.exports = { angle, description };
if (require.main === module) angle(process.argv[2], process.argv[3]).then((o) => { o.description = description(o); console.log(JSON.stringify(o, null, 1)); }).catch((e) => { console.error(e.message); process.exit(1); });
