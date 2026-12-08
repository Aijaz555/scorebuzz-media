// Cleans up broadcasts that LiveReacting left behind on YouTube (owner, 6 Dec 2026: "Pistons vs Celtics showing schedule yet",
// "Cali vs América ... live still with wrong score even game is over").
// LiveReacting sometimes creates two YouTube broadcasts for one start and feeds only one; when a stream stops, the other one
// stays "upcoming" (or "live" with a frozen last picture) on the channel, takes one of YouTube's places and confuses viewers.
//  - live, but its video input has been idle for 20+ minutes (or it has no input bound) → ended ("complete"), 50 units.
//    It then becomes an ordinary finished stream; the hourly unlist job hides it after 24 h like any other.
//  - upcoming, and its planned start passed 90+ minutes ago (the game is over or never got this broadcast) → unlisted, 50 units.
//    Nothing is deleted. ORPHANS_DRY=1 only lists.
const { YT_CLIENT_ID: id, YT_CLIENT_SECRET: secret, YT_REFRESH_TOKEN: refresh } = process.env;
const API = 'https://www.googleapis.com/youtube/v3', DRY = process.env.ORPHANS_DRY === '1';
const IDLE_MIN = 20, LATE_MIN = 90;
// owner, 8 Dec 2026: "cancel unlist task from extra channel as its decreasing my watch time": ORPHANS_NO_UNLIST=1 (set for
// ScoreBuzz Extra) keeps every video public; only idle live broadcasts are ended.
const NO_UNLIST = process.env.ORPHANS_NO_UNLIST === '1';
(async () => {
  const t = await (await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: id, client_secret: secret, refresh_token: refresh, grant_type: 'refresh_token' }) })).json();
  if (!t.access_token) { console.log(`::error::oauth ${t.error}`); process.exit(1); }
  const call = async (method, u, body) => { const r = await fetch(`${API}/${u}`, { method, headers: { authorization: `Bearer ${t.access_token}`, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error?.message || String(r.status)); return j; };
  const bc = [];
  for (const st of ['active', 'upcoming']) {
    let page = '';
    do { const j = await call('GET', `liveBroadcasts?part=snippet,status,contentDetails&broadcastStatus=${st}&broadcastType=all&maxResults=50${page ? '&pageToken=' + page : ''}`);
      bc.push(...(j.items || []).map((b) => ({ ...b, st }))); page = j.nextPageToken || ''; } while (page);
  }
  const sids = [...new Set(bc.map((b) => b.contentDetails?.boundStreamId).filter(Boolean))];
  const streams = new Map();
  for (let i = 0; i < sids.length; i += 50) {
    const j = await call('GET', `liveStreams?part=status&id=${sids.slice(i, i + 50).join(',')}`);
    for (const s of j.items || []) streams.set(s.id, s.status);
  }
  const now = Date.now();
  let acted = 0;
  for (const b of bc) {
    const s = b.contentDetails?.boundStreamId ? streams.get(b.contentDetails.boundStreamId) : null;
    const input = s ? `${s.streamStatus}/${s.healthStatus?.status || ''}` : 'no input';
    const started = Date.parse(b.snippet.actualStartTime || ''), sched = Date.parse(b.snippet.scheduledStartTime || '');
    let act = '';
    // a live broadcast whose input is idle: YouTube reports the input "inactive" / health "noData" once LiveReacting stopped
    if (b.st === 'active' && started && now - started > IDLE_MIN * 60e3 && (!s || s.streamStatus === 'inactive' || s.healthStatus?.status === 'noData')) act = 'end';
    if (b.st === 'upcoming' && sched && now - sched > LATE_MIN * 60e3 && b.status.privacyStatus === 'public' && !NO_UNLIST) act = 'unlist';
    console.log(`${act ? act.toUpperCase().padEnd(6) : 'ok    '} ${b.id} | ${b.status.lifeCycleStatus} | input ${input} | sched ${b.snippet.scheduledStartTime || ''} | ${b.snippet.title}`);
    if (!act || DRY) continue;
    try {
      if (act === 'end') await call('POST', `liveBroadcasts/transition?broadcastStatus=complete&id=${b.id}&part=status`);
      else {
        const v = (await call('GET', `videos?part=status&id=${b.id}`)).items?.[0]?.status || {};
        await call('PUT', 'videos?part=status', { id: b.id, status: { privacyStatus: 'unlisted', selfDeclaredMadeForKids: v.selfDeclaredMadeForKids ?? false, embeddable: v.embeddable, license: v.license, publicStatsViewable: v.publicStatsViewable } });
      }
      acted++; console.log(`  done: ${act}`);
    } catch (e) { console.log(`::warning::${b.id} ${act}: ${e.message}`); if (/quota/i.test(e.message)) break; }
  }
  console.log(`orphans handled: ${acted}`);
})().catch((e) => { console.log(`::error::${e.message}`); process.exit(1); });
