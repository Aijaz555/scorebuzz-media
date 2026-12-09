// Facts video, step 3: film it. node record.js <dir with timed.json + voice.wav> <out.mp4> [--stills 3,20.5,...] [--music file]
// One encoded file per scene (several pages at once), joined without re-encoding; then voice and music are added.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), { spawn, execFileSync } = require('child_process');
const [dir, out] = process.argv.slice(2), arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const F = JSON.parse(fs.readFileSync(path.join(dir, 'timed.json'), 'utf8')), FPS = 30, W = 1920, H = 1080;
const html = 'file://' + path.join(__dirname, arg('--page') || 'desk.html');      // desk.html = broadcast package (v2); facts.html = first flat version
async function page(browser) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await ctx.addInitScript((f) => { window.FACTS = f; }, F);
  const p = await ctx.newPage(); await p.goto(html); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300); return p;
}
(async () => {
  const browser = await chromium.launch();
  if (arg('--stills')) {
    const p = await page(browser);
    for (const t of arg('--stills').split(',').map(Number)) { await p.evaluate((x) => window.setTime(x), t); await p.screenshot({ path: path.join(dir, `still_${String(t).replace('.', '_')}.jpg`), type: 'jpeg', quality: 90 }); }
    await browser.close(); return;
  }
  const jobs = F.scenes.map((s, i) => ({ i, f0: Math.round(s.t0 * FPS), f1: Math.round((s.t0 + s.dur) * FPS) }));
  const queue = jobs.slice(), files = [];
  const worker = async () => {
    const p = await page(browser);
    for (let j; (j = queue.shift());) {
      const tmp = path.join(dir, `scene${j.i}.part.mp4`), fin = path.join(dir, `scene${j.i}.mp4`);
      const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-r', String(FPS), tmp], { stdio: ['pipe', 'inherit', 'inherit'] });
      const done = new Promise((res, rej) => ff.on('exit', (c) => (c === 0 ? res() : rej(new Error('ffmpeg ' + c)))));
      for (let f = j.f0; f < j.f1; f++) {
        await p.evaluate((x) => window.setTime(x), f / FPS);
        const b = await p.screenshot({ type: 'jpeg', quality: 92 });
        if (!ff.stdin.write(b)) await new Promise((r) => ff.stdin.once('drain', r));
      }
      ff.stdin.end(); await done; fs.renameSync(tmp, fin); files[j.i] = fin; console.log('scene', j.i, j.f1 - j.f0, 'frames');
    }
  };
  await Promise.all([1, 2, 3, 4].map(worker)); await browser.close();
  const list = path.join(dir, 'list.txt'); fs.writeFileSync(list, files.map((f) => `file '${f}'`).join('\n'));
  const silent = path.join(dir, 'video.mp4');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', silent]);
  const music = arg('--music'), T = F.total;
  const a = music
    ? ['-stream_loop', '-1', '-i', music, '-filter_complex', `[2:a]volume=0.16,afade=t=in:d=1.5,afade=t=out:st=${T - 2.5}:d=2.5[m];[1:a][m]amix=inputs=2:normalize=0:duration=first,alimiter=limit=0.95[a]`, '-map', '0:v', '-map', '[a]']
    : ['-map', '0:v', '-map', '1:a'];
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', silent, '-i', path.join(dir, 'voice.wav'), ...a, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-t', String(T), '-movflags', '+faststart', out]);
  console.log('wrote', out, T, 's');
})();
