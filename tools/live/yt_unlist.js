// Unlists finished LIVE STREAM replays 24 hours after they end (owner, 1 Dec 2026: keep the public channel page for match recaps
// and league videos; the scoreboard replays stay watchable by link and keep their views and watch time). Never deletes, never
// touches uploads (recaps, league videos, Shorts): only videos that YouTube lists as completed live broadcasts of this login's channel.
// Newest first, so each day's streams are done on time; older ones are worked through a few per run.
// videos.update costs 50 quota units: at most MAX per run (UNLIST_MAX), the rest wait for the next run.
// UNLIST_DRY=1 only lists what it would change.
const { YT_CLIENT_ID: id, YT_CLIENT_SECRET: secret, YT_REFRESH_TOKEN: refresh } = process.env;
const API = 'https://www.googleapis.com/youtube/v3';
const MAX = Number(process.env.UNLIST_MAX || 15), AFTER_H = Number(process.env.UNLIST_AFTER_HOURS || 24), DRY = process.env.UNLIST_DRY === '1';
(async () => {
  if (!id || !secret || !refresh) { console.log('::error::YouTube secrets are not set'); process.exit(1); }
  const t = await (await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: id, client_secret: secret, refresh_token: refresh, grant_type: 'refresh_token' }) })).json();
  if (!t.access_token) { console.log(`::error::oauth ${t.error}`); process.exit(1); }
  const call = async (method, u, body) => { const r = await fetch(`${API}/${u}`, { method, headers: { authorization: `Bearer ${t.access_token}`, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error?.message || String(r.status)); return j; };
  const ch = (await call('GET', 'channels?part=snippet&mine=true')).items?.[0];
  console.log(`channel: ${ch ? ch.snippet.title : '?'}`);
  let page = '', due = [], seen = 0, pages = 0;
  do {
    const b = await call('GET', `liveBroadcasts?part=id&broadcastStatus=completed&broadcastType=all&maxResults=50${page ? `&pageToken=${page}` : ''}`);
    const ids = (b.items || []).map((x) => x.id); page = b.nextPageToken || ''; pages++;
    if (!ids.length) break;
    const vs = await call('GET', `videos?part=snippet,status,liveStreamingDetails&id=${ids.join(',')}`);
    for (const v of vs.items || []) {
      seen++;
      const end = Date.parse(v.liveStreamingDetails?.actualEndTime || '');
      if (v.status?.privacyStatus !== 'public' || !end || Date.now() - end < AFTER_H * 3600e3) continue;
      due.push({ v, end });
    }
  } while (page && pages < 20 && due.length < MAX * 4);
  due.sort((a, b) => b.end - a.end);
  console.log(`finished streams looked at: ${seen}, public and ended over ${AFTER_H} h ago: ${due.length}${due.length > MAX ? ` (doing ${MAX} now)` : ''}`);
  let ok = 0, bad = 0;
  for (const { v, end } of due.slice(0, MAX)) {
    const s = v.status;
    if (DRY) { console.log(`would unlist ${v.id}  ended ${new Date(end).toISOString().slice(0, 16)}  ${v.snippet.title}`); continue; }
    try {
      await call('PUT', 'videos?part=status', { id: v.id, status: { privacyStatus: 'unlisted', selfDeclaredMadeForKids: s.selfDeclaredMadeForKids ?? false, embeddable: s.embeddable, license: s.license, publicStatsViewable: s.publicStatsViewable } });
      ok++; console.log(`unlisted ${v.id}  ${v.snippet.title}`);
    } catch (e) { bad++; console.log(`::warning::${v.id}: ${e.message}`); if (/quota/i.test(e.message)) break; }
  }
  console.log(`done: ${ok} unlisted, ${bad} failed`);
  if (bad && !ok) process.exitCode = 1;
})().catch((e) => { console.log(`::error::${e.message}`); process.exit(1); });
