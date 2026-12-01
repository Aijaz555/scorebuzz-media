// Views per league for finished live streams (both channels), from the planner's "Ref: <league>·<event>" line in each description.
// Prints a table: league, streams, total views, average, median, best stream. Read-only.
const { YT_CLIENT_ID: id, YT_CLIENT_SECRET: secret, YT_REFRESH_TOKEN: refresh } = process.env;
const API = 'https://www.googleapis.com/youtube/v3';
const DAYS = Number(process.env.DAYS || 14);
(async () => {
  const t = await (await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: id, client_secret: secret, refresh_token: refresh, grant_type: 'refresh_token' }) })).json();
  if (!t.access_token) { console.log(`oauth ${t.error}`); process.exit(1); }
  const get = async (u) => { const r = await fetch(`${API}/${u}`, { headers: { authorization: `Bearer ${t.access_token}` } }); const j = await r.json(); if (!r.ok) throw new Error(j.error?.message); return j; };
  const ch = (await get('channels?part=snippet&mine=true')).items[0];
  const since = Date.now() - DAYS * 864e5, rows = [];
  let page = '', n = 0;
  do {
    const b = await get(`liveBroadcasts?part=id&broadcastStatus=completed&broadcastType=all&maxResults=50${page ? `&pageToken=${page}` : ''}`);
    page = b.nextPageToken || ''; n++;
    const ids = (b.items || []).map((x) => x.id); if (!ids.length) break;
    const vs = await get(`videos?part=snippet,statistics,liveStreamingDetails&id=${ids.join(',')}`);
    let old = 0;
    for (const v of vs.items) {
      const end = Date.parse(v.liveStreamingDetails?.actualEndTime || v.snippet.publishedAt);
      if (end < since) { old++; continue; }
      const m = /^Ref: ([a-z0-9]+)·/m.exec(v.snippet.description || '');
      rows.push({ lg: m ? m[1] : '?', views: +(v.statistics.viewCount || 0), title: v.snippet.title, peak: +(v.liveStreamingDetails?.concurrentViewers || 0) });
    }
    if (old === vs.items.length) break;
  } while (page && n < 30);
  const by = {};
  for (const r of rows) (by[r.lg] = by[r.lg] || []).push(r);
  console.log(`== ${ch.snippet.title}: ${rows.length} finished streams in the last ${DAYS} days`);
  const out = Object.entries(by).map(([lg, rs]) => { const v = rs.map((r) => r.views).sort((a, b) => a - b); const tot = v.reduce((a, b) => a + b, 0);
    const best = rs.sort((a, b) => b.views - a.views)[0]; return { lg, n: rs.length, tot, avg: Math.round(tot / rs.length), med: v[Math.floor(v.length / 2)], best: `${best.views} ${best.title.slice(0, 50)}` }; });
  out.sort((a, b) => b.avg - a.avg);
  console.log('league        streams   total    avg  median  best');
  for (const o of out) console.log(`LV ${o.lg.padEnd(12)} ${String(o.n).padStart(5)} ${String(o.tot).padStart(7)} ${String(o.avg).padStart(6)} ${String(o.med).padStart(6)}  ${o.best}`);
})().catch((e) => { console.log(`error ${e.message}`); process.exit(1); });
