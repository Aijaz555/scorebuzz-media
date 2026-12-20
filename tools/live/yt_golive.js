// Backup Go Live for streams whose YouTube Auto-start is off (owner, 7 Dec 2026).
// Slots in settings.streams.manualGoLive start 60 minutes before kick-off and wait on YouTube so the owner can set the vertical
// layout ("Fit to phone width") and click Go Live in Studio. If one is still waiting GOLIVE_MIN (15) minutes before its kick-off,
// this puts it live through the API (vertical stays as it is), so no game is missed. 50 units per stream it has to go live.
// Read-only when nothing is due: one list call per run.
const fs = require('fs'), path = require('path');
const { YT_CLIENT_ID: id, YT_CLIENT_SECRET: secret, YT_REFRESH_TOKEN: refresh } = process.env;
const API = 'https://www.googleapis.com/youtube/v3', GOLIVE_MIN = Number(process.env.GOLIVE_MIN || 15);
const settings = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'docs', 'live', 'settings.json'), 'utf8'));
const manual = ((settings.streams || {}).manualGoLive || []).map(String);
const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
(async () => {
  if (!manual.length) { console.log('no manual go-live slots'); return; }
  // the games on those slots: "<Home> vs <Away>, <kick-off ISO>"
  // YT_CH (set per channel job by yt_golive.yml): only the slots whose stream goes to that channel
  const games = manual.map((k) => ({ k, sl: (settings.slots || {})[k] })).filter((x) => x.sl && x.sl.note && (!process.env.YT_CH || !x.sl.ch || x.sl.ch === process.env.YT_CH))
    .map(({ k, sl }) => { const m = sl.note.match(/^(.*), (\d{4}-\d\d-\d\dT[\d:]+Z)$/); if (m) return { k, match: norm(m[1]), kick: Date.parse(m[2]), ref: sl.event ? `Ref: ${sl.league}·${sl.event}` : null };
      // an all-games board on a manual slot ("NHL all games, Thursday, December 10"): no kick-off, so it is due at once (11 Dec 2026)
      const b = sl.note.match(/^(\w+) all games, /); return b ? { k, match: norm(b[1]) + ' live scores', kick: Date.now(), board: true } : null; }).filter(Boolean);
  const due = games.filter((g) => g.kick - Date.now() <= GOLIVE_MIN * 60e3 && Date.now() - g.kick < 180 * 60e3); // up to 3 h after kick-off (was 2 h; 20 Dec 2026: Slot 12 restarted in extra time): a broadcast still waiting then is put live late rather than never
  if (!due.length) { console.log('nothing due:', games.map((g) => `${g.k} ${g.match} in ${Math.round((g.kick - Date.now()) / 60e3)} min`).join('; ')); return; }
  // --check (used by the hourly manager's watch loop, which has no YouTube login): only say whether a go-live is due now
  if (process.argv.includes('--check')) { console.log('DUE ' + due.map((g) => `slot ${g.k} ${g.match}`).join('; ')); return; }
  const t = await (await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: id, client_secret: secret, refresh_token: refresh, grant_type: 'refresh_token' }) })).json();
  if (!t.access_token) { console.log(`::error::oauth ${t.error}`); process.exit(1); }
  const call = async (method, u) => { const r = await fetch(`${API}/${u}`, { method, headers: { authorization: `Bearer ${t.access_token}` } });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error?.message || String(r.status)); return j; };
  const up = (await call('GET', 'liveBroadcasts?part=snippet,status,contentDetails&broadcastStatus=upcoming&broadcastType=all&maxResults=50')).items || [];
  for (const g of due) {
    // titles use short names ("Rangers vs Devils Live Score | NHL ..."), notes full names ("New York Rangers vs New Jersey Devils")
    // titles may also shorten "United" to "Utd" and mark women's teams "(W)" ("ADELAIDE UTD (W) VS SYDNEY FC (W)", 11 Dec 2026)
    const sides = (s) => s.split(' vs ').map((x) => x.split(' ').filter((w) => w && w !== 'w').map((w) => (w === 'utd' ? 'united' : w)));
    // initials count too: "PSG vs Paris FC" is "Paris Saint-Germain vs Paris FC" (12 Dec 2026, Slot 1 was missed by the backup go-live)
        // short forms count too: "Man City vs Chelsea" is "Manchester City vs Chelsea" (12 Dec 2026, Slot 10 was not found at kick-off minus 15)
    // a word may also be the initials of words in a row: "CC Mariners" is "Central Coast Mariners" (13 Dec 2026, Slot 10 not found);
    // and a plural short name: "Urawa Reds" is "Urawa Red Diamonds" (13 Dec 2026, Slot 11)
    const ini = (w, b) => w.length >= 2 && b.some((_, i) => b.slice(i, i + w.length).map((x) => x[0]).join('') === w);
    // and abbreviations by dropped letters: "Nottm Forest" is "Nottingham Forest" (13 Dec 2026, Slot 12 not found)
    const abbr = (w, b) => w.length >= 4 && b.some((x) => x[0] === w[0] && x.length > w.length && [...w].reduce((i, c) => (i < 0 ? i : x.indexOf(c, i) < 0 ? -1 : x.indexOf(c, i) + 1), 0) > 0);
    // and a shared stem: "Rennes" is "Stade Rennais" (13 Dec 2026, Slot 13 not found)
    const stem = (w, b) => w.length >= 5 && b.some((x) => x.length >= 5 && x.slice(0, 4) === w.slice(0, 4));
    // and a nickname that is the end of a full-name word: "Spurs" is "Tottenham Hotspur" (14 Dec 2026, Slot 2 Hull-Spurs not found)
    const tail = (w, b) => w.length >= 5 && b.some((x) => x.length > w.length - 1 && x.endsWith(w.replace(/s$/, '')));
    const sub1 = (a, b) => a.length > 0 && (a.every((w) => b.includes(w) || (w.length >= 3 && b.some((x) => x.startsWith(w) || (x.length >= 3 && w === x + 's'))) || ini(w, b) || abbr(w, b) || stem(w, b) || tail(w, b)) || (a.length === 1 && a[0].length > 1 && a[0] === b.map((w) => w[0]).join('')));
    // a title name may add a word the note lacks when its first word matches a one-word note name: "Inter Milan" is "Internazionale" (13 Dec 2026, Slot 16)
    const sub = (a, b) => sub1(a, b) || (a.length >= 2 && b.length === 1 && a[0].length >= 4 && sub1([a[0]], b));
    // the capitals title style starts "✅ LIVE | A VS B LIVE SCORE ...": drop that leading "live" before matching
    const same = (title) => { const t = norm(title).replace(/^live /, ''); if (t.startsWith(g.match)) return true;
      const h = sides(norm(String(title).split(/live score/i)[0]).replace(/^live /, '')), m = sides(g.match);
      return h.length === 2 && m.length === 2 && ((sub(h[0], m[0]) && sub(h[1], m[1])) || (sub(h[0], m[1]) && sub(h[1], m[0]))); };
    // every waiting broadcast of this game, newest first: a failed LiveReacting restart can leave an older one waiting with no
    // video ("Stream is inactive"), so try each until one goes live (12 Dec 2026, Slot 1 PSG-Paris FC)
    // first of all the game's own reference, the last line of every description ("Ref: copadelrey·401938082"): exact whatever the names
    // (16 Dec 2026, Slot 16: the title's "Reus FCR" was not found for the note's "Reus FC Reddis")
    const byRef = (x) => !!g.ref && String(x.snippet.description || '').split('\n').some((l) => l.trim() === g.ref);
    const cands = up.filter((x) => (byRef(x) || same(x.snippet.title)) && ['ready', 'testing', 'testStarting'].includes(x.status.lifeCycleStatus))
      .sort((a, b) => String(b.snippet.publishedAt || '').localeCompare(String(a.snippet.publishedAt || '')));
    if (!cands.length) { console.log(`slot ${g.k} ${g.match}: no waiting broadcast (already live, or not started yet)`); continue; }
    for (const b of cands) {
      try {
        if (b.status.lifeCycleStatus === 'ready' && b.contentDetails?.monitorStream?.enableMonitorStream) {
          await call('POST', `liveBroadcasts/transition?broadcastStatus=testing&id=${b.id}&part=status`);
          await new Promise((r) => setTimeout(r, 15000));
        }
        await call('POST', `liveBroadcasts/transition?broadcastStatus=live&id=${b.id}&part=status`);
        console.log(`WENT LIVE slot ${g.k} ${b.id} | ${b.snippet.title}`);
        break;
      } catch (e) { console.log(`::warning::slot ${g.k} ${b.id} go-live failed: ${e.message}`); }
    }
  }
})().catch((e) => { console.log(`::error::${e.message}`); process.exit(1); });
