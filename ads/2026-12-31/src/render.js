const {chromium}=require('/opt/npm-tools/node_modules/playwright');const {spawn}=require('child_process');
(async()=>{const [,,v,out]=process.argv;const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto('http://localhost:8822/v4.html?v='+v);await p.waitForTimeout(1500);const END=await p.evaluate(()=>END);
const ff=spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate','30','-i','-','-c:v','libx264','-pix_fmt','yuv420p','-crf','18','-preset','medium',out]);
const N=Math.round(END*30);
for(let f=0;f<N;f++){await p.evaluate(t=>window.setFrame(t),f/30);const buf=await p.screenshot({type:'jpeg',quality:92});if(!ff.stdin.write(buf))await new Promise(r=>ff.stdin.once('drain',r));}
ff.stdin.end();const code=await new Promise(r=>ff.on('close',r));await b.close();process.exit(code);})();
