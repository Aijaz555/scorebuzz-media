// Deletes broadcasts that never went on air (owner's approval needed for each id: deletion is permanent).
// IDS=<videoId,videoId>. Refuses any broadcast that has started (actualStartTime) or whose status is not created/ready.
const { YT_CLIENT_ID: id, YT_CLIENT_SECRET: secret, YT_REFRESH_TOKEN: refresh, IDS } = process.env;
(async () => {
  const ids = String(IDS || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!ids.length) { console.log('no ids'); return; }
  const t = await (await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: id, client_secret: secret, refresh_token: refresh, grant_type: 'refresh_token' }) })).json();
  if (!t.access_token) { console.log(`::error::oauth ${t.error}`); process.exit(1); }
  const H = { authorization: `Bearer ${t.access_token}` };
  const j = await (await fetch(`https://www.googleapis.com/youtube/v3/liveBroadcasts?part=snippet,status&id=${ids.join(',')}`, { headers: H })).json();
  if (j.error) { console.log(`ERR list ${j.error.code} ${j.error.message}`); process.exit(1); }
  for (const want of ids) {
    const b = (j.items || []).find((x) => x.id === want);
    if (!b) { console.log(`SKIP ${want}: not on this channel`); continue; }
    if (b.snippet.actualStartTime || !['created', 'ready'].includes(b.status.lifeCycleStatus)) { console.log(`REFUSED ${want}: ${b.status.lifeCycleStatus}, started ${b.snippet.actualStartTime || 'no'}`); continue; }
    const r = await fetch(`https://www.googleapis.com/youtube/v3/liveBroadcasts?id=${want}`, { method: 'DELETE', headers: H });
    console.log(`${r.status === 204 ? 'DELETED' : 'FAILED ' + r.status + ' ' + (await r.text()).slice(0, 200)} ${want} | ${b.snippet.title}`);
  }
})();
