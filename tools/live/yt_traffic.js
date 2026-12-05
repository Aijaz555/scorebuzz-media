// Read-only: where each channel's views came from in the last N days (traffic sources, search terms, countries, live vs
// replay). Needs the YouTube Analytics scope on the sign-in; prints the API's refusal if the login does not have it.
const { YT_CLIENT_ID: id, YT_CLIENT_SECRET: secret, YT_REFRESH_TOKEN: refresh } = process.env;
const DAYS = Number(process.env.DAYS || 5);
(async () => {
  const t = await (await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: id, client_secret: secret, refresh_token: refresh, grant_type: 'refresh_token' }) })).json();
  if (!t.access_token) { console.log(`::error::oauth ${t.error}`); process.exit(1); }
  console.log('SCOPE ' + t.scope);
  const day = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
  const q = async (label, p) => {
    const u = new URLSearchParams({ ids: 'channel==MINE', startDate: day(DAYS), endDate: day(0), ...p });
    const j = await (await fetch(`https://youtubeanalytics.googleapis.com/v2/reports?${u}`, { headers: { authorization: `Bearer ${t.access_token}` } })).json();
    if (j.error) { console.log(`ERR ${label} ${j.error.code} ${j.error.message}`); return; }
    console.log(`TABLE ${label} | ${(j.columnHeaders || []).map((h) => h.name).join(' | ')}`);
    for (const r of j.rows || []) console.log(`ROW ${label} | ${r.join(' | ')}`);
  };
  const m = 'views,estimatedMinutesWatched,averageViewDuration';
  await q('total', { metrics: m + ',subscribersGained,likes' });
  await q('source', { metrics: 'views,estimatedMinutesWatched', dimensions: 'insightTrafficSourceType', sort: '-views' });
  await q('live', { metrics: m, dimensions: 'liveOrOnDemand' });
  await q('country', { metrics: m, dimensions: 'country', sort: '-views', maxResults: '15' });
  await q('search', { metrics: 'views', dimensions: 'insightTrafficSourceDetail', filters: 'insightTrafficSourceType==YT_SEARCH', sort: '-views', maxResults: '25' });
  await q('subscribed', { metrics: m, dimensions: 'subscribedStatus' });
  await q('device', { metrics: m, dimensions: 'deviceType', sort: '-views' });
  await q('day', { metrics: 'views,estimatedMinutesWatched,averageViewDuration', dimensions: 'day' });
})();
