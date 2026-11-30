// Match recap video, step 5: the words that go with the upload. Reads <dir>/timed.json, writes <dir>/meta.json:
// title, description (what happened, chapters from the scene times, the "not footage" line), tags.
const fs = require('fs'); const dir = process.argv[2], R = JSON.parse(fs.readFileSync(dir + '/timed.json', 'utf8')), M = R.meta;
const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const NAME = { title: 'The result', form: 'Form coming in', lineups: 'Line-ups', momentum: 'How the match flowed', half: 'Half time', moments: 'Other big moments', shots: 'Every shot', stats: 'The numbers', table: 'The table now', next: 'Next up', outro: null };
const ch = []; for (const s of R.scenes) { const g = s.id === 'goal' ? R.goals[s.goal] : null, n = g ? `Goal: ${g.scorer} ${g.min}' (${g.h}-${g.a})` : NAME[s.id]; if (n) ch.push(`${mmss(s.id === 'title' ? 0 : s.t0)} ${n}`); }
const goalsLine = R.goals.length ? 'Goals: ' + R.goals.map((g) => `${g.scorer} ${g.min}'${g.pen ? ' (pen)' : g.own ? ' (og)' : ''} (${g.s === 'h' ? M.home.name : M.away.name})`).join(', ') + '.' : 'No goals.';
const date = new Date(M.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const tag = (s) => '#' + s.normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]/g, '');
const description = [
  `${M.home.name} vs ${M.away.name} ${M.home.score}-${M.away.score}: match recap from ${M.lg || M.league}, ${date}, at ${M.venue}${M.city ? ', ' + M.city : ''}.`, '',
  R.scenes[0].say.replace(/\b(nil|one|two|three|four|five|six|seven|eight|nine) (nil|one|two|three|four|five|six|seven|eight|nine)\b/g, () => `${Math.max(M.home.score, M.away.score)}-${Math.min(M.home.score, M.away.score)}`), goalsLine, '',
  `The ${M.home.name} vs ${M.away.name} highlights in data: every goal and how it was scored, the key moments, the flow of the game, every shot, the stats and what the result means for the table.`, '',
  'Chapters', ...ch, '',
  `Search terms: ${M.home.name} vs ${M.away.name} highlights, ${M.home.name} ${M.away.name} goals, ${M.lg || M.league} highlights, ${M.lg || M.league} results today.`, '',
  'This is a match recap built from match data. The pictures are graphics, not match footage.', '',
  'Live scores, tables and fixtures: https://scorebuzz.net', '',
  [tag(M.lg || M.league), tag(M.home.name), tag(M.away.name), '#MatchRecap'].join(' ')].join('\n');
// Facebook (owner, 30 Nov 2026: "upload videos on facebook too with proper seo"): Facebook search reads the video title and the
// first lines of the post, so the post opens with "<Home> vs <Away> <score>" and the story; no links (owner's rule for Facebook),
// chapters as plain times, a question to start comments, hashtags last.
const lgN = M.lg || M.league, tagF = [tag(lgN), tag(M.home.name), tag(M.away.name), tag(M.home.name + 'vs' + M.away.name), '#MatchRecap', '#Football'];
const fbText = [
  `${M.home.name} vs ${M.away.name} ${M.home.score}-${M.away.score} | ${lgN} match recap and highlights in data ⚽`, '',
  description.split('\n')[2], goalsLine, '',
  'Every goal and how it was scored, the key moments, every shot, the stats and the table after the result. Graphics drawn from match data, not match footage.', '',
  ...ch.slice(0, 12), '',
  M.home.score === M.away.score ? 'Was a draw the fair result? Tell us in the comments 👇' : `Did ${M.home.score > M.away.score ? M.home.name : M.away.name} deserve it? Tell us in the comments 👇`, '',
  tagF.join(' ')].join('\n');
const fbTitle = R.title.replace(/ \| ([^|]+) Match Recap$/, ' | $1 Match Recap & Highlights in Data').slice(0, 250);
fs.writeFileSync(dir + '/meta.json', JSON.stringify({ title: R.title, description, tags: R.tags, fbTitle, fbText, seconds: R.total, event: M.event, league: M.espn, home: M.home.name, away: M.away.name, score: `${M.home.score}-${M.away.score}`, date: M.date }, null, 1));
console.log(R.title + '\n\n' + description);
