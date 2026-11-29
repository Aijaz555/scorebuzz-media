#!/bin/bash
# Match recap video, step 2: the voice. Reads <dir>/recap.json, speaks each scene's line with piper (PIPER=<piper dir>,
# VOICE=<model.onnx>), sets each scene's length from its audio, and writes <dir>/voice.wav and <dir>/timed.json.
set -e
D=$1; PIPER=${PIPER:-/tmp/claude-0/piper/piper}; VOICE=${VOICE:-/tmp/claude-0/piper/ryan/en-us-ryan-medium.onnx}
python3 - "$D" "$PIPER" "$VOICE" <<'P'
import json,sys,subprocess,os
D,PIPER,VOICE=sys.argv[1:4]
r=json.load(open(D+'/recap.json')); MIN={'title':8,'form':8,'lineups':10,'momentum':11,'goal':13,'half':8,'moments':10,'shots':11,'stats':10,'table':8,'next':8,'outro':7}
t=0.0; parts=[]
for i,s in enumerate(r['scenes']):
    w=f'{D}/v{i}.wav'
    subprocess.run([PIPER+'/piper','--model',VOICE,'--length_scale','1.05','--output_file',w],input=s['say'].encode(),check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    a=float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',w],capture_output=True,text=True).stdout)
    lead=0.9 if s['id']!='title' else 1.4
    dur=round(max(MIN.get(s['id'],7), a+lead+1.3),2)
    s.update(t0=round(t,2),dur=dur,voiceAt=lead,voiceLen=round(a,2)); parts.append((w,t+lead)); t+=dur
r['total']=round(t,2); json.dump(r,open(D+'/timed.json','w'),ensure_ascii=False)
ins=[];flt=[]
for i,(w,at) in enumerate(parts): ins+=['-i',w]; flt.append(f'[{i}:a]aresample=44100,adelay={int(at*1000)}:all=1[a{i}]')
flt.append(''.join(f'[a{i}]' for i in range(len(parts)))+f'amix=inputs={len(parts)}:normalize=0,apad=whole_dur={t}[o]')
subprocess.run(['ffmpeg','-y','-loglevel','error',*ins,'-filter_complex',';'.join(flt),'-map','[o]','-t',str(t),D+'/voice.wav'],check=True)
print('total',t,[ (s['id'],s['dur']) for s in r['scenes']])
P
