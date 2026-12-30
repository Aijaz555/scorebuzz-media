const {chromium}=require('/opt/npm-tools/node_modules/playwright');
const fs=require('fs');const {execFileSync}=require('child_process');
const [,,file,seq0,seq1,outdir,secs]=process.argv;let cap=+seq0;
function data(since){const s=JSON.parse(fs.readFileSync('data/'+file+'.json','utf8'));s.state='in';s.ticks=s.ticks.filter(t=>t.seq<=cap&&t.seq>since);s.ticks.forEach(t=>t.tick.finished=false);return s;}
(async()=>{fs.mkdirSync(outdir,{recursive:true});
const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY,bypass:'localhost,127.0.0.1'}});
const p=await b.newPage({viewport:{width:540,height:940},deviceScaleFactor:2});
await p.clock.install({time:new Date('2026-12-30T17:00:00Z')});
await p.route(/localhost:8821\/api\/espn/,r=>{const m=/since=(-?\d+)/.exec(r.request().url());r.fulfill({status:200,body:JSON.stringify(data(m?+m[1]:-1)),headers:{'content-type':'application/json'}});});
await p.route(/localhost:8821\/(?!m\.html|\?|$)[^?]+\.(js|json|css|png|svg|webp|jpg|woff2?)/,async r=>{const u=r.request().url().replace('http://localhost:8821','https://scorebuzz.net');try{const body=execFileSync('curl',['-s','--compressed','-m','30',u],{maxBuffer:1e8});const ext=u.split('?')[0].split('.').pop();const ct={js:'application/javascript',json:'application/json',css:'text/css',png:'image/png',svg:'image/svg+xml',webp:'image/webp',jpg:'image/jpeg',woff2:'font/woff2',woff:'font/woff'}[ext];await r.fulfill({status:200,body,headers:{'content-type':ct}});}catch(e){await r.abort();}});
p.on('pageerror',e=>console.log('ERR',e.message.slice(0,200)));
await p.goto('http://localhost:8821/m.html');
for(let i=0;i<40;i++){await p.clock.runFor(100);await p.waitForTimeout(150);}
cap=+seq1;const N=Math.round(+secs*30);
for(let f=0;f<N;f++){await p.clock.runFor(33);if(f%15===0)await p.waitForTimeout(30);
 await p.screenshot({path:`${outdir}/f_${String(f).padStart(4,'0')}.jpg`,type:'jpeg',quality:90,clip:{x:0,y:0,width:540,height:924}});}
await b.close();})();
