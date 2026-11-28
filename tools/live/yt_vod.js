// After a stream ends: gives its replay page chapters (kick-off, every goal, half-time, full time) and a short written report.
// Runs in the "YouTube live tags" Action after the tags step (same sign-in). See tools/live/vod_notes.js for how the text is made.
// A stream is done once: it must be finished on YouTube, carry the planner's "Ref: <league>·<ESPN event>" line in its description,
// and not have "Chapters" yet. At most 8 a run (videos.update costs 50 of the 10,000 daily quota units).
// The title, tags and category are sent back unchanged; only the description changes (the preview stays underneath the report).
const { notes } = require('./vod_notes');
const { YT_CLIENT_ID: id, YT_CLIENT_SECRET: secret, YT_REFRESH_TOKEN: refresh } = process.env;
const API = 'https://www.googleapis.com/youtube/v3', MAX = 8;
(async () => {
  if (!id || !secret || !refresh) { console.log('::error::YouTube secrets are not set'); process.exit(1); }
  const t = await (await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: id, client_secret: secret, refresh_token: refresh, grant_type: 'refresh_token' }) })).json();
  if (!t.access_token) { console.log(`::error::oauth ${t.error}`); process.exit(1); }
  const call = async (method, u, body) => { const r = await fetch(`${API}/${u}`, { method, headers: { authorization: `Bearer ${t.access_token}`, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error?.message || String(r.status)); return j; };
  const done = await call('GET', 'liveBroadcasts?part=id&broadcastStatus=completed&broadcastType=all&maxResults=50');
  const ids = (done.items || []).map((b) => b.id); if (!ids.length) return;
  const vs = await call('GET', `videos?part=snippet,liveStreamingDetails&id=${ids.join(',')}`);
  let n = 0;
  { const it = vs.items || [], has = (re) => it.filter((v) => re.test(v.snippet?.description || '')).length;
    console.log(`finished streams seen: ${it.length}, with a Ref line: ${has(/^Ref: /m)}, already with chapters: ${has(/^Chapters$/m)}; newest: ${it.map((v) => v.liveStreamingDetails?.actualEndTime || '').sort().slice(-1)[0]}`); }
  for (const v of vs.items || []) {
    if (n >= MAX) break;
    const s = v.snippet || {}, d = v.liveStreamingDetails || {}, m = /^Ref: ([a-z0-9]+)·(\d+)\s*$/m.exec(s.description || '');
    if (!m || /^Chapters$/m.test(s.description || '') || !d.actualStartTime || !d.actualEndTime) continue;
    if (Date.now() - Date.parse(d.actualEndTime) > 48 * 3600e3) continue;
    let o; try { o = await notes(m[1], m[2], d.actualStartTime); } catch (e) { console.log(`wait      ${v.id}  ${s.title}  (${e.message})`); continue; }      // not final on ESPN yet: next run
    if (o.chapters.length < 3) { console.log(`thin      ${v.id}  ${s.title}`); continue; }
    // report + chapters on top; the pre-match preview (everything up to the "On this stream" line) stays below as "Before the game"
    const pre = String(s.description).split(/\n(?=On this stream:)/)[0].trim(), rest = String(s.description).split(/\n(?=More live scores)/)[1] || '';
    const body = [o.head, '', o.report.join(' '), '', 'Chapters', ...o.chapters.map((c) => `${c.t} ${c.label}`), '', 'Before the game', pre, '',
      'This is a live scoreboard replay. The 3D pictures are a simulation drawn from live data, not game footage.', '', rest.trim()].join('\n').slice(0, 4900);
    try {
      await call('PUT', 'videos?part=snippet', { id: v.id, snippet: { title: s.title, description: body, categoryId: s.categoryId || '17', tags: s.tags || [], defaultLanguage: s.defaultLanguage, defaultAudioLanguage: s.defaultAudioLanguage } });
      n++; console.log(`NOTES     ${v.id}  ${s.title}  (${o.chapters.length} chapters)`);
    } catch (e) { console.log(`::warning::${v.id}: ${e.message}`); }
  }
  console.log(`replays given notes: ${n}`);
})();
