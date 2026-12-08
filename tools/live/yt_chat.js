// Posts the Telegram message (settings.json telegram.chatMessage) in the live chat of each video, once (owner, 8 Dec 2026:
// "create a msg which contains links of our all telegram channels ... pin that msg on top of live stream chat for every game").
// Pinning has no API: the owner (or Claude in his Chrome) pins it in the Live Control Room.
// Only videos that belong to the token's own channel are touched, so each channel posts only in its own chats.
// Runs in the "Live thumbnails" Action after the thumbnails. 50 quota units per message. Usage: VIDEO_IDS=id1,id2 node tools/live/yt_chat.js
const fs = require('fs');
const path = require('path');
const { chatMessage } = require('./telegram');
const DIR = path.join(__dirname, '..', '..', 'thumbs', 'live');
const { YT_CLIENT_ID: id, YT_CLIENT_SECRET: secret, YT_REFRESH_TOKEN: refresh, VIDEO_IDS = '' } = process.env;
const API = 'https://www.googleapis.com/youtube/v3';
const REMOVE = process.env.CHAT_REMOVE === '1'; // deletes the messages this script posted (ids in chat_done.json)
(async () => {
  if (!chatMessage && !REMOVE) { console.log('no telegram.chatMessage in settings.json'); return; }
  if ([...chatMessage].length > 200) { console.log('::error::telegram.chatMessage is over 200 characters'); process.exit(1); }
  const t = await (await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: id, client_secret: secret, refresh_token: refresh, grant_type: 'refresh_token' }) })).json();
  if (!t.access_token) { console.log(`::error::oauth ${t.error}`); process.exit(1); }
  const h = { authorization: `Bearer ${t.access_token}`, 'content-type': 'application/json' };
  const mine = (await (await fetch(`${API}/channels?part=id&mine=true`, { headers: h })).json()).items?.[0]?.id;
  const doneFile = path.join(DIR, 'chat_done.json');
  const done = fs.existsSync(doneFile) ? JSON.parse(fs.readFileSync(doneFile, 'utf8')) : {};
  if (REMOVE) {
    for (const v of VIDEO_IDS.split(',').map((s) => s.trim()).filter((v) => done[v])) {
      const r = await fetch(`${API}/liveChat/messages?id=${encodeURIComponent(done[v])}`, { method: 'DELETE', headers: h });
      if (r.ok || r.status === 404) { console.log(`REMOVED ${v}`); delete done[v]; } else console.log(`::warning::${v} remove: ${(await r.json().catch(() => ({}))).error?.message || r.status}`);
    }
    fs.writeFileSync(doneFile, JSON.stringify(done, null, 1) + '\n'); return;
  }
  const ids = VIDEO_IDS.split(',').map((s) => s.trim()).filter((v) => /^[\w-]{11}$/.test(v) && !done[v]);
  if (!ids.length) { console.log('nothing to post'); return; }
  const vids = (await (await fetch(`${API}/videos?part=snippet,liveStreamingDetails&id=${ids.join(',')}`, { headers: h })).json()).items || [];
  for (const v of vids) {
    if (v.snippet.channelId !== mine) continue;
    const chat = v.liveStreamingDetails?.activeLiveChatId;
    if (!chat) { console.log(`::warning::${v.id}: no active live chat`); continue; }
    const r = await fetch(`${API}/liveChat/messages?part=snippet`, { method: 'POST', headers: h,
      body: JSON.stringify({ snippet: { liveChatId: chat, type: 'textMessageEvent', textMessageDetails: { messageText: chatMessage } } }) });
    const j = await r.json().catch(() => ({}));
    if (r.ok) { done[v.id] = j.id || new Date().toISOString(); console.log(`CHAT ${v.id} | ${v.snippet.title}`); }
    else { console.log(`::warning::${v.id} chat: ${j.error?.message || r.status}`); if (/quota/i.test(j.error?.message || '')) break; }
  }
  fs.writeFileSync(doneFile, JSON.stringify(done, null, 1) + '\n');
})().catch((e) => { console.log(`::warning::${e.message}`); });
