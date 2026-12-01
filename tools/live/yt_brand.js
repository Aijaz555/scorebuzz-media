// Rebrands a YouTube channel from docs/brand/<name>.json (title, description, keywords, country, language) through the
// YouTube Data API, using the login in YT_CLIENT_ID / YT_CLIENT_SECRET / YT_REFRESH_TOKEN. Never prints the secrets.
//   node tools/live/yt_brand.js docs/brand/football.json [--apply]
// Without --apply it only shows what would change. channels.update replaces brandingSettings.channel as a whole, so the
// current values are read first and merged. YouTube may ignore a title change made through the API: the script reads the
// channel back and says so; the name, handle and profile picture are then changed in YouTube Studio.
const fs = require('fs');
const env = (k) => String(process.env[k] || '').trim();
(async () => {
  const want = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  const apply = process.argv.includes('--apply');
  const t = await (await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: env('YT_CLIENT_ID'), client_secret: env('YT_CLIENT_SECRET'), refresh_token: env('YT_REFRESH_TOKEN'), grant_type: 'refresh_token' }) })).json();
  if (!t.access_token) { console.log(`LOGIN FAILED: ${t.error || 'unknown'}`); process.exit(1); }
  const H = { authorization: `Bearer ${t.access_token}` };
  const get = async () => (await (await fetch('https://www.googleapis.com/youtube/v3/channels?part=snippet,brandingSettings&mine=true', { headers: H })).json());
  const c = await get();
  const ch = (c.items || [])[0];
  if (!ch) { console.log(`no channel: ${c.error ? c.error.message : 'none'}`); process.exit(1); }
  if (ch.id !== want.channelId) { console.log(`WRONG CHANNEL: signed in as ${ch.snippet.title} (${ch.id}), expected ${want.channelId}`); process.exit(1); }
  const cur = (ch.brandingSettings || {}).channel || {};
  console.log(`channel: ${ch.snippet.title} (${ch.id})`);
  const next = { ...cur, title: want.title, description: want.description, keywords: want.keywords, country: want.country, defaultLanguage: want.defaultLanguage };
  for (const k of ['title', 'description', 'keywords', 'country', 'defaultLanguage']) if ((cur[k] || '') !== (next[k] || '')) console.log(`- ${k}: ${JSON.stringify(cur[k] || '').slice(0, 120)}\n  → ${JSON.stringify(next[k]).slice(0, 120)}`);
  if (!apply) { console.log('dry run (add --apply to change it)'); return; }
  const r = await fetch('https://www.googleapis.com/youtube/v3/channels?part=brandingSettings', { method: 'PUT', headers: { ...H, 'content-type': 'application/json' },
    body: JSON.stringify({ id: ch.id, brandingSettings: { ...ch.brandingSettings, channel: next } }) });
  const j = await r.json();
  if (!r.ok) { console.log(`UPDATE FAILED: ${j.error ? j.error.message : r.status}`); process.exit(1); }
  const after = ((await get()).items || [])[0];
  console.log(`updated. name now: ${after.snippet.title}${after.snippet.title === want.title ? '' : ` (YouTube kept the old name: change it to "${want.title}" in YouTube Studio > Customization)`}`);
})().catch((e) => { console.log(`ERROR: ${e.message}`); process.exit(1); });
