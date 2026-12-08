// ScoreBuzz Telegram channels (owner, 8 Dec 2026), from docs/live/settings.json "telegram".
// lines(league): description lines, the league's own sport first, then the others.
const fs = require('fs');
const path = require('path');
let T = {};
try { T = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'docs', 'live', 'settings.json'), 'utf8')).telegram || {}; } catch (e) { T = {}; }
const SPORTS = [['football', '⚽', 'Football'], ['nfl', '🏈', 'NFL'], ['nba', '🏀', 'NBA'], ['nhl', '🏒', 'NHL']];
const sportOf = (league, soccer) => (soccer ? 'football' : /^(nfl|ncaaf)$/.test(league) ? 'nfl' : /^(nba|ncaab|ncaam|wnba)$/.test(league) ? 'nba' : league === 'nhl' ? 'nhl' : '');
function lines(league, soccer) {
  const own = sportOf(league, soccer), have = SPORTS.filter(([k]) => T[k]);
  if (!have.length) return [];
  const first = have.find(([k]) => k === own);
  const rest = have.filter(([k]) => k !== own);
  return [
    first ? `Join our ${first[2]} Telegram channel for live alerts: ${T[first[0]]}` : 'Join ScoreBuzz on Telegram for live alerts:',
    ...(first ? ['More ScoreBuzz Telegram channels:'] : []),
    ...rest.map(([k, e, n]) => `${e} ${n}: ${T[k]}`),
  ];
}
module.exports = { lines, chatMessage: T.chatMessage || '', T };
