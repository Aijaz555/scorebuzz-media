// Facebook words for a recap that was made before meta.js wrote them (videos/recaps/<day>/<event>.json without fbText).
//   node tools/recap/fb_text.js videos/recaps/<day>/<event>.json   -> prints {"fbTitle": ..., "fbText": ...}
// Same rules as meta.js: opens with "<Home> vs <Away> <score>", no links, chapters, a question, hashtags last.
const fs = require('fs'); const m = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
if (m.fbText) { console.log(JSON.stringify({ fbTitle: m.fbTitle, fbText: m.fbText })); process.exit(0); }
const L = m.description.split('\n'), lg = (/\| ([^|]+) Match Recap$/.exec(m.title) || [])[1] || '';
const ch = L.slice(L.indexOf('Chapters') + 1).filter((x) => /^\d+:\d\d /.test(x)).slice(0, 12);
const [hs, as] = m.score.split('-').map(Number), tag = (s) => '#' + s.normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]/g, '');
const fbText = [`${m.home} vs ${m.away} ${m.score} | ${lg} match recap and highlights in data ⚽`, '', L[2], L.find((x) => /^Goals:|^No goals/.test(x)) || '', '',
  'Every goal and how it was scored, the key moments, every shot, the stats and the table after the result. Graphics drawn from match data, not match footage.', '',
  ...ch, '', hs === as ? 'Was a draw the fair result? Tell us in the comments 👇' : `Did ${hs > as ? m.home : m.away} deserve it? Tell us in the comments 👇`, '',
  [tag(lg), tag(m.home), tag(m.away), tag(m.home + 'vs' + m.away), '#MatchRecap', '#Football'].join(' ')].join('\n');
console.log(JSON.stringify({ fbTitle: m.title.replace(/ \| ([^|]+) Match Recap$/, ' | $1 Match Recap & Highlights in Data'), fbText }));
