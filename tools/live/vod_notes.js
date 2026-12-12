// What a finished stream's replay page gets (owner, 28 Nov 2026: every replay must be worth opening, not one more identical page):
// chapters at the real moments of the game (kick-off, every goal, half-time, full time) and a short written report.
//
//   node tools/live/vod_notes.js <league key> <ESPN event id> <stream start, ISO time from YouTube actualStartTime>
//
// Chapter time = ESPN's own clock time for the event (keyEvents / plays "wallclock") minus the moment the stream went on air.
// The scoreboard shows an event a little after it happens, so each chapter lands just before it appears on screen.
// Every sentence of the report comes from ESPN's final summary and standings; nothing is guessed.
const feed = require('./feed');

const J = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`${r.status} ${u}`); return r.json(); };
const SITE = 'https://site.api.espn.com/apis/site/v2/sports', STAND = 'https://site.api.espn.com/apis/v2/sports';
const ord = (n) => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
const hms = (sec) => { sec = Math.max(0, Math.round(sec)); const h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, s = sec % 60; return (h ? `${h}:${String(m).padStart(2, '0')}` : `${m}`) + `:${String(s).padStart(2, '0')}`; };
const last = (n) => String(n || '').trim().split(/\s+/).slice(-1)[0];
const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
const teamOf = (c) => { const t = c.team || {}; return { id: String(c.id || t.id), name: t.displayName, short: t.shortDisplayName || t.name || t.displayName, abbr: t.abbreviation, score: Number(c.score) || 0 }; };
const bstat = (sum, id, k) => { const t = (sum.boxscore?.teams || []).find((x) => String(x.team?.id) === id); const s = (t?.statistics || []).find((x) => x.name === k); return s ? s.displayValue : ''; };

async function notes(key, id, startIso) {
  const L = feed.LEAGUES[key]; if (!L) throw new Error(`unknown league ${key}`);
  if (L.sb) throw new Error('a game of our own feed: no ESPN match report');
  const sum = await J(`${SITE}/${L.path}/summary?event=${id}`), comp = sum.header.competitions[0];
  if (comp.status?.type?.state !== 'post') throw new Error('game is not finished');
  const H = teamOf(comp.competitors.find((c) => c.homeAway === 'home')), A = teamOf(comp.competitors.find((c) => c.homeAway === 'away'));
  const t0 = Date.parse(startIso), at = (iso) => (Date.parse(iso) - t0) / 1000, lname = L.name || L.label, chapters = [], goals = [];
  const day = new Date(comp.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: L.soccer ? 'Europe/London' : 'America/New_York' });
  if (L.soccer) {
    chapters.push([0, 'Pre-match: line-ups, form and what is at stake']);
    for (const k of sum.keyEvents || []) {
      const ty = k.type?.text || '', w = k.wallclock; if (!w) continue;
      if (ty === 'Kickoff') chapters.push([at(w), 'Kick-off']);
      else if (/^Goal|Penalty - Scored|Own Goal/.test(ty)) {
        const m = /^(?:Goal!|Own Goal[^.]*\.)\s*(.+?) (\d+), (.+?) (\d+)\.\s*([^()]+?) \(([^)]+)\)/.exec(k.text || ''), who = (k.participants || [])[0]?.athlete?.displayName || (m && m[5]) || '';
        const side = String(k.team?.id) === H.id ? H : A, min = k.clock?.displayValue || '';
        const sc = m ? [+m[2], +m[4]] : null, g = { who, min, side, pen: /Penalty/.test(ty), og: /Own Goal/.test(ty), sc };
        goals.push(g);
        chapters.push([at(w), `GOAL ${sc ? `${H.short} ${sc[0]}–${sc[1]} ${A.short}` : side.short}: ${last(who)}${g.pen ? ' (pen)' : g.og ? ' (own goal)' : ''} ${min}`]);
      }
      else if (ty === 'Halftime') chapters.push([at(w), 'Half-time report']);
      else if (ty === 'Start 2nd Half') chapters.push([at(w), 'Second half']);
      else if (ty === 'Red Card') chapters.push([at(w), `Red card: ${last((k.participants || [])[0]?.athlete?.displayName)} (${(String(k.team?.id) === H.id ? H : A).short}) ${k.clock?.displayValue || ''}`]);
      else if (/^End Regular Time|^End Extra Time|^End of Game/.test(ty)) chapters.push([at(w), `Full time: ${H.short} ${H.score}–${A.score} ${A.short}, report and final stats`]);
    }
  } else {
    chapters.push([0, 'Pre-game: leaders, form and what is at stake']);
    const per = (n) => (key === 'nhl' ? (n > 3 ? 'Overtime' : `${ord(n)} period`) : n > 4 ? 'Overtime' : `${ord(n)} quarter`);
    let seen = 0;
    for (const p of sum.plays || []) {
      const w = p.wallclock, n = p.period?.number || 0; if (!w) continue;
      if (n > seen) { seen = n; chapters.push([at(w), n === 1 ? (key === 'nhl' ? 'Puck drop' : 'Tip-off') : per(n)]); }
      if (key === 'nhl' && p.scoringPlay && n <= 4 && !/shootout/i.test(p.type?.text || '')) {
        const who = (p.participants || [])[0]?.athlete?.displayName || String(p.text || '').split(' Goal')[0], side = String(p.team?.id) === H.id ? H : A;
        goals.push({ who, side, per: n, cl: p.clock?.displayValue || '', sc: [p.homeScore, p.awayScore] });
        chapters.push([at(w), `GOAL ${H.abbr} ${p.homeScore}–${p.awayScore} ${A.abbr}: ${last(who)} (${per(n).replace(' period', '')} ${p.clock?.displayValue || ''})`]);
      }
    }
    const end = (sum.plays || []).slice(-1)[0];
    if (end?.wallclock) chapters.push([at(end.wallclock) + 20, `Final: ${H.short} ${H.score}–${A.score} ${A.short}, report and leaders`]);
  }
  // YouTube: chapters start at 0:00, rise, and are at least 10 s apart
  const ch = []; for (const c of chapters.sort((x, y) => x[0] - y[0])) { if (c[0] < 0) continue; if (ch.length && c[0] - ch[ch.length - 1][0] < 10) c[0] = ch[ch.length - 1][0] + 10; ch.push(c); }

  // ---- the report ----
  const W = H.score > A.score ? H : A.score > H.score ? A : null, Lo = W === H ? A : H, d = Math.abs(H.score - A.score), venue = sum.gameInfo?.venue?.fullName || '', S = [];
  if (L.soccer) {
    S.push(W ? `${W.name} ${d >= 3 ? 'were comfortable winners over' : d === 2 ? 'beat' : 'edged past'} ${Lo.name}, ${Math.max(H.score, A.score)}–${Math.min(H.score, A.score)}${venue ? `${W === H ? ' at ' : ' away at '}${venue}` : ''}.`
      : `${H.name} and ${A.name} drew ${H.score}–${A.score}${venue ? ` at ${venue}` : ''}.`);
    if (goals.length) {
      const mins = (g) => g.min + (g.pen ? ' pen' : g.og ? ' own goal' : ''), who = [...new Set(goals.map((g) => g.who))];
      const by = (T) => [...new Set(goals.filter((g) => g.side === T).map((g) => g.who))].map((n) => `${last(n)} (${goals.filter((g) => g.side === T && g.who === n).map(mins).join(', ')})`);
      const first = goals[0], lastG = goals[goals.length - 1], hero = who.map((n) => [n, goals.filter((g) => g.who === n && !g.og)]).sort((x, y) => y[1].length - x[1].length)[0];
      const nums = (gs) => list(gs.map((g) => g.min.replace("'", '')));
      if (goals.length === 1) S.push(`The only goal came from ${first.who} on ${first.min.replace("'", '')} minutes.`);
      else if (hero[1].length >= 3) S.push(`${hero[0]} scored a hat-trick, on ${nums(hero[1])} minutes.`);
      else if (hero[1].length === 2) S.push(`${hero[0]} scored twice (${nums(hero[1])} minutes)${first.who !== hero[0] ? `, after ${last(first.who)} had opened the scoring on ${first.min.replace("'", '')}` : ''}.`);
      else S.push(`${first.who} opened the scoring on ${first.min.replace("'", '')} minutes, and ${last(lastG.who)} had the final word on ${lastG.min.replace("'", '')}.`);
      const hs = by(H), as = by(A); if (who.length > 1) S.push(`Goals: ${[hs.length ? `${H.short} – ${hs.join(', ')}` : '', as.length ? `${A.short} – ${as.join(', ')}` : ''].filter(Boolean).join('; ')}.`);
    } else S.push('Neither side found a goal.');
    const sh = [bstat(sum, H.id, 'totalShots'), bstat(sum, A.id, 'totalShots')], on = [bstat(sum, H.id, 'shotsOnTarget'), bstat(sum, A.id, 'shotsOnTarget')], po = [bstat(sum, H.id, 'possessionPct'), bstat(sum, A.id, 'possessionPct')];
    if (sh[0] && sh[1]) S.push(`${H.short} had ${sh[0]} shots (${on[0]} on target) to ${A.short}${/s$/i.test(A.short) ? "'" : "'s"} ${sh[1]} (${on[1]})${po[0] ? `, with ${Math.round(po[0])}% of the ball` : ''}.`);
    try { const st = await J(`${STAND}/${L.path}/standings`), es = (st.children || []).flatMap((c) => c.standings?.entries || []), row = (T) => { const e = es.find((x) => String(x.team.id) === T.id), v = (k) => (e?.stats || []).find((s) => s.name === k)?.value; return e ? { r: v('rank'), pts: v('points'), p: v('gamesPlayed') } : null; };
      const h = row(H), a = row(A); if (h && a && !comp.leg) S.push(`In the ${lname} table ${H.short} are ${ord(h.r)} on ${h.pts} points and ${A.short} ${ord(a.r)} on ${a.pts}.`); } catch (e) { /* cup tie */ }
  } else {
    const ot = (comp.status?.type?.detail || '').replace(/^Final\/?/, '');
    S.push(`The ${W.short} beat the ${Lo.short} ${Math.max(H.score, A.score)}–${Math.min(H.score, A.score)}${ot ? ` (${ot})` : ''}${venue ? ` at ${venue}` : ''}.`);
    if (key === 'nhl' && goals.length) {
      const pn = (n) => (n === 1 ? 'first' : n === 2 ? 'second' : n === 3 ? 'third' : 'overtime'), first = goals[0];
      const names = (T) => { const c = {}; for (const g of goals.filter((x) => x.side === T)) c[last(g.who)] = (c[last(g.who)] || 0) + 1; return list(Object.entries(c).map(([n, k]) => (k > 1 ? `${n} (${k})` : n))); };
      S.push(`${first.who} opened the scoring for the ${first.side.short} in the ${pn(first.per)} period.`);
      // did the winners come from behind? (the score after each goal is in the feed)
      const wi = W === H ? 0 : 1, behind = goals.map((g, i) => ({ i, g })).filter(({ g }) => g.sc[wi] < g.sc[1 - wi]).slice(-1)[0];
      if (behind) { const after = goals.slice(behind.i + 1).filter((g) => g.side === W).length; S.push(`The ${W.short} trailed ${behind.g.sc[1 - wi]}–${behind.g.sc[wi]} in the ${pn(behind.g.per)} period and scored the last ${after === 1 ? 'goal' : after === 2 ? 'two goals' : after + ' goals'} of the game.`.replace('scored the last goal of the game', 'answered')); }
      S.push(`Scorers: ${W.short} – ${names(W)}${goals.some((g) => g.side === Lo) ? `; ${Lo.short} – ${names(Lo)}` : ''}.`);
      const sog = [bstat(sum, H.id, 'shotsTotal') || bstat(sum, H.id, 'shots'), bstat(sum, A.id, 'shotsTotal') || bstat(sum, A.id, 'shots')]; if (sog[0] && sog[1]) S.push(`Shots on goal: ${H.short} ${sog[0]}, ${A.short} ${sog[1]}.`);
    }
    const rec = (T) => comp.competitors.find((c) => String(c.id) === T.id)?.record?.find((r) => r.type === 'total')?.summary;
    if (rec(H) && rec(A)) S.push(`The ${H.short} are now ${rec(H)}, the ${A.short} ${rec(A)}.`);
  }
  const head = `${L.soccer ? 'FULL TIME' : 'FINAL'}: ${H.short} ${H.score}–${A.score} ${A.short} · ${lname} · ${day}`;
  const description = [head, '', S.join(' '), '', 'Chapters', ...ch.map(([t, label]) => `${hms(t)} ${label}`), '',
    'This is a live scoreboard replay. The 3D pictures are a simulation drawn from live data, not game footage.', '', 'More live scores, fixtures and results: https://scorebuzz.net'].join('\n');
  return { league: key, event: String(id), start: startIso, home: H, away: A, head, report: S, chapters: ch.map(([t, label]) => ({ t: hms(t), label })), description };
}

module.exports = { notes };
if (require.main === module) notes(process.argv[2], process.argv[3], process.argv[4]).then((o) => console.log(JSON.stringify(o, null, 1))).catch((e) => { console.error(e.message); process.exit(1); });
