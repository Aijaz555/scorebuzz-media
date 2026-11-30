// Match recap videos: which finished matches to make next.
//   node tools/recap/pick_recaps.js [--max 4] [--hours 14]
// Looks at ESPN's scoreboards for the leagues below, keeps matches that finished between 10 minutes and --hours ago and are not
// in videos/recaps/done.json, and prints the best --max as JSON, biggest first. Football only (the recap builder is football).
const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process');
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i >= 0 ? +a[i + 1] : d; }, MAX = opt('max', 4), HOURS = opt('hours', 14), MINAGO = opt('min', 10);
const LEAGUES = { 'eng.1': 10, 'uefa.champions': 10, 'esp.1': 8, 'ita.1': 7, 'ger.1': 7, 'fra.1': 6, 'uefa.europa': 6, 'usa.1': 6, 'conmebol.libertadores': 5, 'eng.2': 4, 'ned.1': 3, 'mex.1': 3, 'bra.1': 3 };
const BIG = /Real Madrid|Barcelona|Atl[eé]tico|Manchester|Liverpool|Arsenal|Chelsea|Tottenham|Newcastle|Bayern|Dortmund|Juventus|Inter|Milan|Napoli|Roma|Paris|PSG|Marseille|Inter Miami|LAFC|LA Galaxy|Ajax|Benfica|Porto|Flamengo|Palmeiras|Boca|River/i;
const DONE = path.join(__dirname, '..', '..', 'videos', 'recaps', 'done.json'); let done = {}; try { done = JSON.parse(fs.readFileSync(DONE, 'utf8')); } catch (e) { /* first run */ }
const J = (u) => { try { return JSON.parse(execFileSync('curl', ['-s', '--compressed', '-m', '20', u], { maxBuffer: 6e7 }).toString()); } catch (e) { return {}; } };
const ymd = (t) => new Date(t).toISOString().slice(0, 10).replace(/-/g, ''), now = Date.now(), out = [];
for (const [lg, w] of Object.entries(LEAGUES)) for (const day of [...new Set([ymd(now - 86400e3), ymd(now)])]) {
  for (const e of J(`https://site.api.espn.com/apis/site/v2/sports/soccer/${lg}/scoreboard?dates=${day}`).events || []) {
    const c = e.competitions?.[0], st = e.status?.type; if (!c || st?.state !== 'post' || !st.completed || done[e.id]) continue;
    const end = Date.parse(e.date) + 112 * 60e3 + (/AET|Pen/i.test(st.shortDetail || '') ? 45 * 60e3 : 0), ago = (now - end) / 60e3; if (ago < MINAGO || ago > HOURS * 60) continue;
    const H = c.competitors.find((x) => x.homeAway === 'home'), A = c.competitors.find((x) => x.homeAway === 'away'), hs = +H.score, as = +A.score;
    const big = (BIG.test(H.team.displayName) ? 1 : 0) + (BIG.test(A.team.displayName) ? 1 : 0);
    const score = w + big * 4 + Math.min(6, hs + as) * 0.8 + (Math.abs(hs - as) <= 1 ? 1 : 0) - (hs + as === 0 ? 3 : 0) - ago / 240;
    out.push({ league: lg, event: e.id, name: `${H.team.displayName} ${hs}-${as} ${A.team.displayName}`, endedMinAgo: Math.round(ago), score: +score.toFixed(1) });
  } }
out.sort((x, y) => y.score - x.score);
console.log(JSON.stringify(out.slice(0, MAX), null, 1));
