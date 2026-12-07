// Read-only: every broadcast YouTube still counts as upcoming or live on this login's channel, with its life-cycle status.
// A broadcast that LiveReacting created but never fed (status "ready"/"created" long after its game) still takes one of the
// channel's 10 places and shows on the channel as "Live" with 0 views.
const { YT_CLIENT_ID: id, YT_CLIENT_SECRET: secret, YT_REFRESH_TOKEN: refresh } = process.env;
(async () => {
  const t = await (await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: id, client_secret: secret, refresh_token: refresh, grant_type: 'refresh_token' }) })).json();
  if (!t.access_token) { console.log(`::error::oauth ${t.error}`); process.exit(1); }
  if (process.env.IDS) {      // look up given video ids: status, privacy, live times
    const j = await (await fetch(`https://www.googleapis.com/youtube/v3/videos?part=snippet,status,liveStreamingDetails,statistics&id=${process.env.IDS}`, { headers: { authorization: `Bearer ${t.access_token}` } })).json();
    for (const v of j.items || []) console.log(`VID ${v.id} | ${v.snippet.liveBroadcastContent} | ${v.status.privacyStatus}/${v.status.uploadStatus} | ch ${v.snippet.channelTitle} | sched ${v.liveStreamingDetails?.scheduledStartTime || ''} | start ${v.liveStreamingDetails?.actualStartTime || ''} | end ${v.liveStreamingDetails?.actualEndTime || ''} | views ${v.statistics?.viewCount} likes ${v.statistics?.likeCount} peak ${v.liveStreamingDetails?.concurrentViewers || ''} | ${v.snippet.title}`);
    if (j.error) console.log('ERR ' + j.error.message);
  }
  for (const st of ['upcoming', 'active']) {
    let page = '';
    do {
      const j = await (await fetch(`https://www.googleapis.com/youtube/v3/liveBroadcasts?part=snippet,status,contentDetails&broadcastStatus=${st}&maxResults=50${page ? '&pageToken=' + page : ''}`, { headers: { authorization: `Bearer ${t.access_token}` } })).json();
      if (j.error) { console.log(`ERR ${st} ${j.error.code} ${j.error.message}`); break; }
      for (const b of j.items || []) console.log(`BC ${st} | ${b.id} | ${b.status.lifeCycleStatus} | ${b.status.privacyStatus} | sched ${b.snippet.scheduledStartTime || ''} | start ${b.snippet.actualStartTime || ''} | made ${b.snippet.publishedAt || ''} | stream ${b.contentDetails?.boundStreamId ? 'bound' : 'none'} | ${b.snippet.title}`);
      page = j.nextPageToken || '';
    } while (page);
  }
})();
