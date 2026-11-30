// Match recap video, step 4: frames and the finished file.
//   node tools/recap/record.js <dir with timed.json + voice.wav> <out.mp4> [--stills 3,20,45] [--fps 25] [--music file]
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process');
const a = process.argv.slice(2), dir = a[0], out = a[1], opt = (k, d) => { const i = a.indexOf('--' + k); return i > 0 ? a[i + 1] : d; };
const FPS = +opt('fps', 25), stills = opt('stills', ''), ROOT = path.join(__dirname, '..', '..');
const R = JSON.parse(fs.readFileSync(dir + '/timed.json', 'utf8'));
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  p.on('pageerror', (e) => console.log('PAGEERR', e.message));
  await p.route('**/*', (r) => { const u = new URL(r.request().url());
    if (u.pathname === '/') return r.fulfill({ status: 200, contentType: 'text/html', body: fs.readFileSync(path.join(__dirname, 'recap.html'), 'utf8').replace('<script>', `<script>window.RECAP=${JSON.stringify(R).replace(/</g, '\\u003c')};</script><script>`) });
    const f = path.join(__dirname, 'fonts', path.basename(u.pathname)); if (fs.existsSync(f)) return r.fulfill({ status: 200, body: fs.readFileSync(f), contentType: 'font/woff2' });      // Barlow Condensed and Inter (both SIL Open Font License), kept beside the tool
    if (u.hostname === 'a.espncdn.com' && /^\/(i|combiner)\//.test(u.pathname)) return r.continue();      // club crests for the thumbnail
    r.abort(); });
  await p.goto('http://sb.test/'); await p.waitForFunction('window.__ready === 1');
  if (a.includes('--thumb')) { await p.evaluate(() => Promise.resolve(__thumb())); await p.screenshot({ path: dir + '/thumb_full.jpg', type: 'jpeg', quality: 92 }); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', dir + '/thumb_full.jpg', '-vf', 'scale=1280:720', '-q:v', '3', out]); await b.close(); console.log('wrote', out); return; }
  if (stills) { for (const t of stills.split(',')) { await p.evaluate((x) => __draw(x), +t); await p.screenshot({ path: `${dir}/still_${t}.jpg`, type: 'jpeg', quality: 80 }); } await b.close(); return; }
  const fd = dir + '/frames'; fs.rmSync(fd, { recursive: true, force: true }); fs.mkdirSync(fd);
  const n = Math.ceil(R.total * FPS);
  for (let i = 0; i < n; i++) { await p.evaluate((x) => __draw(x), i / FPS); await p.screenshot({ path: `${fd}/${String(i).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 90 }); if (i % 500 === 0) console.log('frame', i, '/', n); }
  await b.close();
  const music = opt('music', path.join(ROOT, 'tools', 'music', 'drama.wav'));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', `${fd}/%05d.jpg`, '-i', dir + '/voice.wav', '-stream_loop', '-1', '-i', music,
    '-filter_complex', `[1:a]volume=1.25,alimiter=limit=0.95[v];[2:a]volume=0.10,afade=t=in:d=1.5,afade=t=out:st=${(R.total - 2.5).toFixed(2)}:d=2.5[m];[v][m]amix=inputs=2:normalize=0:duration=first[a]`,
    '-map', '0:v', '-map', '[a]', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-t', String(R.total), '-movflags', '+faststart', out]);
  fs.rmSync(fd, { recursive: true, force: true }); console.log('wrote', out);
})();
