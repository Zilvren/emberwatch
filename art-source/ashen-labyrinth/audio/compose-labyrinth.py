"""Original Ashen Labyrinth score and foley. Run with Python, NumPy and SciPy.
The output directory holds listening masters. Ordinary Pink builds use the imported game clips.
"""
from pathlib import Path
import argparse
import numpy as np
from scipy import signal
from scipy.io import wavfile

RATE = 44100
BEAT = 0.8
PERIOD = round(48 * BEAT * RATE)
TAU = 2 * np.pi
rng = np.random.default_rng(61203)

def timeline(seconds):
    return np.arange(round(seconds * RATE), dtype=np.float64) / RATE

def hz(note):
    return 440 * 2 ** ((note - 69) / 12)

def decay(t, attack, release):
    return -np.expm1(-t / attack) * np.exp(-t / release)

def noise(t, low, high):
    n = rng.normal(0, 1, len(t))
    sos = signal.butter(2, (low, high), fs=RATE, btype='bandpass', output='sos')
    n = signal.sosfilt(sos, n)
    return n / max(np.sqrt(np.mean(n * n)), 1e-8)

def smooth_end(x, seconds=.015):
    n = min(len(x), round(RATE * seconds))
    x[-n:] *= np.linspace(1, 0, n) ** 2
    return x

def stereo(x, pan):
    angle = (pan + 1) * np.pi / 4
    return x[:, None] * np.array([np.cos(angle), np.sin(angle)])

def add(bus, at, value):
    i = round(at * RATE) % len(bus)
    split = min(len(bus) - i, len(value))
    bus[i:i + split] += value[:split]
    if split < len(value):
        bus[:len(value) - split] += value[split:]

def string(note, life=1.3, hardness=.48):
    t = timeline(min(3.5, life * 3.5))
    f = hz(note) * 2 ** (rng.normal(0, 1.3) / 1200)
    point = .19 + rng.uniform(-.035, .035)
    phase = TAU * f * (t + .000045 * (1 - np.exp(-t / .025)))
    wave = np.zeros_like(t)
    for k in range(1, 18):
        # Damped harmonic modes of a string plucked off centre.
        a = np.sin(np.pi * k * point) * (.6 + .4*np.cos(k*.63)) / k ** 1.19
        fall = np.exp(-t * (.78 + k ** 1.25 * (.28 - .11*hardness)) / life)
        p = phase * k * (1 + .000025 * k*k)
        wave += a * fall * (.80*np.cos(p) + .20*np.cos(p*1.00125 + .13))
    wave *= -np.expm1(-t/.0038)
    wave += .038 * noise(t, 680, 3400 + 1700*hardness) * decay(t, .0016, .015)
    wave += .052 * np.sin(TAU*184*t + .2) * decay(t, .002, .044)
    return smooth_end(wave)

def bowed(note, seconds):
    t = timeline(seconds)
    f = hz(note)
    drift = .0015*np.sin(TAU*.63*t + rng.random()*4) + .001*np.sin(TAU*4.1*t)
    ph = TAU * np.cumsum(f*(1 + drift)) / RATE
    wave = np.zeros_like(t)
    for k, a in enumerate([.65, .35, .31, .135, .105, .054, .043, .025], 1):
        wave += a * np.sin(k*ph + .18*k + .12*np.sin(t*.75+k))
    envelope = np.minimum(np.clip(t/.61, 0, 1), np.clip((seconds-t)/.69, 0, 1))
    envelope = np.sin(envelope*np.pi/2)**2
    grain = .052 * noise(t, 380, 1580) * (.85 + .15*np.cos(TAU*3.7*t))
    return envelope * ((.82 + .1*np.sin(t*1.63))*wave + grain)

def bell(note):
    t = timeline(3.8)
    f = hz(note)
    modes = [(1, .60, 1.23), (1.505, .10, .56), (2.012, .25, .88),
             (2.73, .11, .46), (4.13, .08, .26), (5.38, .028, .14)]
    wave = sum(a*np.sin(TAU*f*r*t)*np.exp(-t/d) for r,a,d in modes)
    return smooth_end(wave * -np.expm1(-t/.006))

def drum(fund, size):
    t = timeline(.86 if size > .6 else .51)
    wave = np.zeros_like(t)
    for ratio, a, d in [(1,.8,.17), (1.58,.41,.10), (2.05,.25,.076),
                        (2.51,.21,.064), (3.33,.13,.055), (4.17,.08,.036)]:
        phase = TAU * ratio * (fund*t + fund*.016*(1-np.exp(-t/.037)))
        wave += a * np.sin(phase) * decay(t, .0033, d*(.81+.23*size))
    wave += .16*noise(t, 185, 1260)*decay(t, .0026, .028)
    return smooth_end(wave)

def paper():
    t = timeline(.54)
    out = np.zeros_like(t)
    # Three card edges briefly separate as a fan of cards arrives in the hand.
    for at, width, weight in [(.023,.055,.72),(.126,.065,.92),(.256,.077,.86)]:
        s = np.maximum(0, t-at)
        brush = (noise(t, 1150, 5300)*.64 + noise(t, 530, 1730)*.36)
        envelope = (s > 0) * (s/width)**1.9 * np.exp(-2.05*s/width)
        rasp = .84 + .16*np.cos(TAU*(100*s + 280*s*s))
        out += 2.9*weight*brush*envelope*rasp
        end = np.maximum(0,t-at-width*.95)
        flex = np.sin(TAU*(840*end-2.8*(1-np.exp(-end/.018))))
        out += (end>0)*weight*.19*flex*decay(end,.0008,.010)
    return smooth_end(out)

def wings():
    t = timeline(1.01)
    out = np.zeros_like(t)
    # Paired strokes grow nearer, then settle, with a soft powdery after-stroke.
    for i, at in enumerate([.02,.14,.254,.363,.468,.572,.69,.828]):
        w = [.19,.35,.65,.88,1.0,.84,.55,.26][i]
        s = np.maximum(0, t-at)
        brush = .64*noise(t, 260, 790) + .34*noise(t, 910, 2000)
        out += w*(s>0)*brush*decay(s,.009,.028)
        back = np.maximum(0,t-at-.045)
        out += .42*w*(back>0)*noise(t, 450, 1500)*decay(back,.006,.018)
        out += .17*w*np.sin(TAU*(132*s+1.8*(1-np.exp(-s/.032))))*decay(s,.009,.04)
    return smooth_end(out)

def room_response(channel):
    t = timeline(1.6)
    tail = noise(t, 190, 2450 + channel*170)
    ir = (.0021 * tail * np.exp(-t/.31) * (1 - np.exp(-t/.066))) * (t > .020)
    times = [.018,.032,.058,.079,.109,.167,.206,.281]
    gains = [.16,-.13,.12,.095,-.081,.055,.042,-.031]
    for j, (dt, gain) in enumerate(zip(times,gains)):
        i = round((dt + channel * (.004 if j%2 else .007))*RATE)
        ir[i] += gain
    return smooth_end(ir)

ROOM = [room_response(0), room_response(1)]

def wet(bus):
    output = np.zeros_like(bus)
    for c in range(2):
        send = bus[:,c]*.75 + bus[:,1-c]*.25
        tail = signal.fftconvolve(send,ROOM[c])
        output[:,c] = tail[:len(bus)]
        output[:len(tail)-len(bus),c] += tail[len(bus):]
    return output

# The returning four notes are D, A, E-flat, D. The middle phrase answers a fifth higher.
MELODY = [
    (.41,62,.92), (1.72,57,.62), (2.83,63,.80), (3.40,62,.77),
    (4.75,53,.69), (6.25,57,.65), (7.4,60,.43),
    (8.45,62,.88), (9.75,57,.55), (11.0,65,.67),
    (12.45,64,.57), (13.14,63,.66), (14.42,62,.75),
    (16.48,69,.69), (17.76,65,.54), (18.81,70,.66), (19.42,69,.63),
    (21.15,62,.69), (22.75,65,.56), (23.39,67,.40),
    (24.43,69,.62), (26.05,67,.50), (27.3,63,.66),
    (28.65,62,.76), (30.28,57,.48),
    (32.39,62,.91), (33.70,57,.62), (34.86,63,.80), (35.42,62,.74),
    (37.15,60,.54), (38.7,53,.52), (40.37,55,.65), (41.69,58,.48),
    (43.10,57,.55), (44.39,63,.59), (45.39,62,.74), (46.83,50,.41)
]
ROOTS = [38,34,38,36,41,39,43,38,38,34,43,38]

def music(battle):
    front = np.zeros((PERIOD,2))
    bed = np.zeros_like(front)
    drums = np.zeros_like(front)
    for beat,note,strength in MELODY:
        jitter = rng.uniform(-.010,.010)
        phrase = string(note, .88 if battle else 1.18, .61 if battle else .44)
        add(front, beat*BEAT+jitter, stereo(phrase,.15)*strength*(.206 if battle else .242))
    for bar,note in enumerate(ROOTS):
        start = bar*4*BEAT
        add(bed, start-.19, stereo(bowed(note,3.80 + .07*(bar%3)),-.17)*(.061 if battle else .055))
        if bar in [0, 3, 4, 7, 8, 11]:
            add(bed,start+.27,stereo(bowed(note+7,2.72),.37)*.019)
        if battle:
            for k, level in [(0,1.0),(1.52,.47),(2.50,.72),(3.47,.39)]:
                if bar%4==3 and k>2.6:
                    continue
                root = note+12 + (7 if k==2.50 else 0)
                add(front,start+k*BEAT+.024,stereo(string(root,.39,.62),-.35)*level*.142)
            rhythm = [(0,.87,65),(1.49,.50,104),(2.52,.69,76)]
            if bar%4 in [1,2]:
                rhythm += [(3.25,.30,131),(3.51,.39,117)]
            if bar%4==3:
                rhythm = [(0,.79,67),(1.75,.40,103),(2.0,.52,84)]
            for off, strength, fund in rhythm:
                jitter = rng.uniform(-.011,.011)
                add(drums,start+off*BEAT+jitter,
                    stereo(drum(fund*rng.uniform(.98,1.025),strength), -.08 if fund<90 else .31)*strength*.167)
        else:
            if bar in [1,4,7,10]:
                add(front,start+1.42,stereo(string(note+12,1.42,.34),-.45)*.098)
    for beat,note in [(7.68,69),(15.54,62),(23.70,74),(31.53,69),(39.66,65),(47.25,57)]:
        add(front,beat*BEAT,stereo(bell(note),-.44)*(.028 if battle else .051))
    mix = front + bed + drums
    mix += wet(front*.83 + bed*.34 + drums*.25)
    return mix

def rms(x):
    return np.sqrt(np.mean(x*x))

def finish_music(x, db):
    x *= 10**(db/20) / rms(x)
    return x

def render_pcm(output_directory, name, x):
    assert np.isfinite(x).all()
    peak = np.max(abs(x))
    assert peak < .985, (name,peak)
    dither = (rng.random(x.shape) - rng.random(x.shape)) / 65536
    path = output_directory / (name + '.wav')
    wavfile.write(path, RATE, np.rint((x+dither)*32767).astype(np.int16))
    return (name, round(len(x)/RATE,3), round(20*np.log10(peak),2), round(20*np.log10(rms(x)),2))

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Render the two matching music loops, the two effects and their listening mix.")
    parser.add_argument("output_directory", type=Path, help="Directory for the rendered 44.1 kHz stereo WAV files")
    output_directory = parser.parse_args().output_directory
    output_directory.mkdir(parents=True, exist_ok=True)

    explore = finish_music(music(False), -24.3)
    battle = finish_music(music(True), -22.4)
    fan = paper()
    fan = stereo(fan / np.max(abs(fan))*.54, -.07)
    moth = wings()
    moth = stereo(moth / np.max(abs(moth))*.54, .31)
    out = [render_pcm(output_directory, '01-stone-corridor',explore), render_pcm(output_directory, '02-ash-moth-battle',battle),
           render_pcm(output_directory, '03-draw-cards',fan), render_pcm(output_directory, '04-ash-moth-arrival',moth)]
    length = round(25.6*RATE)
    t = np.arange(length)/RATE
    xf = np.clip((t - 9.13)/.91,0,1)
    demo = explore[:length]*np.cos(np.pi*xf[:,None]/2) + battle[:length]*np.sin(np.pi*xf[:,None]/2)
    for at, fx, gain in [(9.46,moth,1.23),(12.3,fan,1.35),(18.72,fan,1.22)]:
        add(demo,at,fx*gain)
    demo *= np.minimum(np.clip(t/.12,0,1), np.clip((len(t)/RATE-t)/1.4,0,1))[:,None]
    demo *= min(1.12,.86/np.max(abs(demo)))
    out.append(render_pcm(output_directory, '00-labyrinth-audition',demo))
    for row in out:
        print(row)
    print('Music loop edge step and 99th percentile ordinary step in dBFS:')
    for x in [explore,battle]:
        diff = np.max(abs(x[0]-x[-1]))
        ordinary = np.quantile(abs(np.diff(x,axis=0)),.99)
        print(round(20*np.log10(max(diff,1e-12)),2), round(20*np.log10(ordinary),2))
