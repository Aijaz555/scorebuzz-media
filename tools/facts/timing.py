#!/usr/bin/env python3
# Facts video, step 2: timings. python3 timing.py <facts.json> <lines.json> <voice dir with v0.mp3 ...> <out dir>
# Each scene lasts as long as its spoken line (plus a lead-in and a breath); every number, name, chip and bar appears when its
# cue words are spoken (their place in the line, as a share of the line's length). Writes <out>/timed.json and <out>/voice.wav.
import json, sys, subprocess, os
F, LINES, VDIR, OUT = sys.argv[1:5]
f = json.load(open(F)); lines = json.load(open(LINES)); os.makedirs(OUT, exist_ok=True)
assert len(lines) == len(f['scenes'])
t = 0.0; parts = []
for i, s in enumerate(f['scenes']):
    w = f'{OUT}/v{i}.wav'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f'{VDIR}/v{i}.mp3', '-af', 'loudnorm=I=-16:TP=-1.5', '-ar', '44100', '-ac', '1', w], check=True)
    a = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', w], capture_output=True, text=True).stdout)
    lead = 1.3 if s['type'] == 'intro' else 0.95
    tail = 2.6 if s['type'] == 'outro' else 1.1
    say = lines[i]
    def at(phrase, back=0.25):
        k = say.lower().find(phrase.lower())
        if k < 0: raise SystemExit(f'scene {i}: cue "{phrase}" is not in the line')
        return round(max(0.5, lead + a * k / len(say) - back), 2)
    if s['type'] == 'rec':
        c = s.pop('cue')
        s['at'] = {'big': at(c['big'], 0.1), 'who': at(c['who']), 'chips': [at(x) for x in c['chips']], 'bars': [at(x) for x in c['bars']]}
        s['at']['who'] = max(s['at']['who'], s['at']['big'] + 0.9)
        for k in ('chips', 'bars'):            # never before the number, never two at once
            prev = s['at']['big'] + 1.2
            for j, v in enumerate(s['at'][k]):
                s['at'][k][j] = round(max(v, prev), 2); prev = s['at'][k][j] + 0.45
    s.update(t0=round(t, 2), dur=round(a + lead + tail, 2), voiceAt=lead, voiceLen=round(a, 2), say=say)
    parts.append((w, t + lead)); t += s['dur']
f['total'] = round(t, 2)
json.dump(f, open(OUT + '/timed.json', 'w'), ensure_ascii=False, indent=1)
ins = []; flt = []
for i, (w, a0) in enumerate(parts):
    ins += ['-i', w]; flt.append(f'[{i}:a]aresample=44100,adelay={int(a0*1000)}:all=1[a{i}]')
flt.append(''.join(f'[a{i}]' for i in range(len(parts))) + f'amix=inputs={len(parts)}:normalize=0,apad=whole_dur={t}[o]')
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', *ins, '-filter_complex', ';'.join(flt), '-map', '[o]', '-t', str(t), OUT + '/voice.wav'], check=True)
print('total', round(t, 1), 's', [(s['type'], s.get('n', ''), s['dur']) for s in f['scenes']])
