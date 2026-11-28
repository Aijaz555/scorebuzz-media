// Sets one video's visibility (private / unlisted / public). Nothing else about the video changes. Run by hand from the
// "YouTube video visibility" Action, only when the owner asks for a specific video. Never deletes.
const { YT_CLIENT_ID: id, YT_CLIENT_SECRET: secret, YT_REFRESH_TOKEN: refresh, VIDEO_ID: vid, PRIVACY: want } = process.env;
const API = 'https://www.googleapis.com/youtube/v3';
(async () => {
  if (!/^[\w-]{11}$/.test(vid || '') || !['private', 'unlisted', 'public'].includes(want)) { console.log('::error::video id or visibility is wrong'); process.exit(1); }
  const t = await (await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: id, client_secret: secret, refresh_token: refresh, grant_type: 'refresh_token' }) })).json();
  if (!t.access_token) { console.log(`::error::oauth ${t.error}`); process.exit(1); }
  const h = { authorization: `Bearer ${t.access_token}`, 'content-type': 'application/json' };
  const v = (await (await fetch(`${API}/videos?part=snippet,status&id=${vid}`, { headers: h })).json()).items?.[0];
  if (!v) { console.log('::error::video not found on this channel'); process.exit(1); }
  console.log(`BEFORE ${vid} | ${v.status.privacyStatus} | ${v.snippet.title}`);
  const r = await fetch(`${API}/videos?part=status`, { method: 'PUT', headers: h, body: JSON.stringify({ id: vid, status: { privacyStatus: want, selfDeclaredMadeForKids: v.status.selfDeclaredMadeForKids ?? false, embeddable: v.status.embeddable, license: v.status.license, publicStatsViewable: v.status.publicStatsViewable } }) });
  const j = await r.json();
  if (!r.ok) { console.log(`::error::${j.error?.message || r.status}`); process.exit(1); }
  console.log(`AFTER ${vid} | ${j.status.privacyStatus}`);
})();
