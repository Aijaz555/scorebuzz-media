#!/usr/bin/env node
// Pre-game check list (owner, 3 Dec 2026: "check every stream 10 mins before game ... if there is any issue fix it").
//   node tools/live/pre_checks.js [--from 5] [--to 20] [--skip 3,7,...]
// Prints one JSON line: {"due":[{slot, project, league, event, matchup, kickoff, minutesToKickoff}], "next": <minutes until the
// next game enters the window, or null>}. A stream is due when its game kicks off in --from..--to minutes (default 5-20, so a
// game is caught once even when the manager's loop comes round every ~9 minutes). --skip: slots already checked this run.
const fs = require('fs'), path = require('path');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const from = Number(arg('--from', 5)), to = Number(arg('--to', 20));
const skip = new Set(String(arg('--skip', '')).split(',').filter(Boolean));
const s = JSON.parse(fs.readFileSync(process.env.LIVE_SETTINGS || path.join(__dirname, '../../docs/live/settings.json'), 'utf8'));
const now = Date.now(), due = []; let next = null;
for (const [slot, cfg] of Object.entries(s.slots || {})) {
  if (!cfg || !cfg.event || skip.has(slot) || [...((s.streams || {}).manualSlots || []), ...((s.streams || {}).manualGoLive || [])].map(String).includes(slot)) continue;   // manual slots: go-live by hand
  const m = String(cfg.note || '').match(/^(.*?),\s*(\d{4}-\d\d-\d\dT[\d:.]+Z?)/); if (!m) continue;
  const mins = (Date.parse(m[2]) - now) / 60e3; if (isNaN(mins)) continue;
  if (mins >= from && mins <= to) due.push({ slot, project: 'Slot ' + slot, league: cfg.league, event: cfg.event, matchup: m[1], kickoff: m[2], minutesToKickoff: Math.round(mins) });
  else if (mins > to && (next === null || mins - to < next)) next = Math.ceil(mins - to);
}
console.log(JSON.stringify({ due, next }));
