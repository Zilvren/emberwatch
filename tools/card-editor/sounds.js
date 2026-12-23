import { ui, work } from './workshop.js';
import {
    $,
    all,
    esc,
    icon,
    btn,
    tabs,
    grid,
    heading,
    sect,
    note,
    select,
    notice,
} from './forms.js';
import { numbers, parameter } from './distribution.js';
const labels = {
    campfire: '营地炉火',
    exploration: '探索配乐',
    battle: '战斗配乐',
    moth: '怪物入场',
    dieStrike: '铜骰初落',
    dieBounce: '铜骰回弹',
    dieTap: '铜骰轻碰',
    dieSettle: '铜骰收势',
    draw: '抽牌',
    discard: '弃牌',
    tap: '点按',
    attack: '攻击',
    block: '格挡',
    heal: '回复',
    loot: '拾取',
    enemy: '敌人行动',
};
const clipNames = {
    'labyrinth-exploration.ogg': '探索配乐',
    'labyrinth-battle.ogg': '战斗配乐',
    'campfire.wav': '营火环境声',
    'draw-cards.wav': '抽牌 · 翻页',
    'discard-cards.wav': '弃牌 · 翻页',
    'ash-moth-arrival.wav': '灰灯蛾 · 入场',
    'die-strike.wav': '铜骰 · 初落',
    'die-bounce.wav': '铜骰 · 回弹',
    'die-tap.wav': '铜骰 · 轻碰',
    'die-settle.wav': '铜骰 · 收势',
};
const audio = () => work.data.sound;
const choose = (k) =>
    select(
        '使用录音',
        k === 'campfire' ? 'sound.campfire.file' : 'sound.files.' + k,
        ui.authoring.media.sound.map((f) => [f, clipNames[f] ?? f])
    );
const listen = (k, label = '试听') => btn(label, 'auth-listen', 'play', k);
let context,
    playing = [],
    ticket = 0;
const cache = new Map();
export function stopSound() {
    ticket++;
    for (const node of playing) {
        try {
            node.stop();
        } catch {}
        node.disconnect();
    }
    playing = [];
    if ($('#audio-now')) $('#audio-now').textContent = '未播放';
    $('#audio-meter')?.classList.remove('active');
}
function tone(cfg, when) {
    if (!cfg.peak || cfg.attack >= cfg.seconds) return;
    const osc = context.createOscillator(),
        gain = context.createGain();
    osc.type = cfg.wave;
    osc.frequency.setValueAtTime(cfg.start, when);
    osc.frequency.exponentialRampToValueAtTime(cfg.end, when + cfg.seconds);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(cfg.peak, when + cfg.attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + cfg.seconds);
    osc.connect(gain).connect(context.destination);
    osc.start(when);
    osc.stop(when + cfg.seconds + 0.01);
    playing.push(osc);
}
async function loadFile(file) {
    if (!cache.has(file))
        cache.set(
            file,
            fetch('/media/sound/' + file)
                .then((r) => {
                    if (!r.ok) throw new Error('录音无法打开');
                    return r.arrayBuffer();
                })
                .then((bytes) => context.decodeAudioData(bytes))
        );
    try {
        return await cache.get(file);
    } catch (e) {
        cache.delete(file);
        throw e;
    }
}
function recorded(buffer, key, i, start, series) {
    const s = audio(),
        cfg = s[key],
        source = context.createBufferSource(),
        gain = context.createGain();
    const run = i % s.mix.runLength;
    const when =
        start +
        (series
            ? i *
              (key === 'draw'
                  ? work.data.motion.flight.drawSpacing
                  : work.data.motion.flight.discardSpacing)
            : 0);
    const value = cfg ? cfg.volume * Math.pow(s.mix.runFade, run) : s.mix[key];
    const fade =
        key === 'campfire'
            ? s.campfire.fadeIn
            : ['exploration', 'battle'].includes(key)
              ? s.mix.crossfade
              : 0;
    source.buffer = buffer;
    if (fade) {
        gain.gain.setValueAtTime(0, when);
        gain.gain.linearRampToValueAtTime(value, when + fade);
    } else gain.gain.value = value;
    if (key === 'draw' || key === 'discard') {
        source.playbackRate.value =
            Math.max(cfg.rateMin ?? 0.1, cfg.rate + run * cfg.rateStep) *
            (1 + (Math.random() * 2 - 1) * s.mix.pitchJitter);
        const pan = context.createStereoPanner();
        pan.pan.value = Math.max(cfg.panMin, Math.min(cfg.panMax, cfg.pan + run * cfg.panStep));
        source.connect(pan).connect(gain);
    } else source.connect(gain);
    gain.connect(context.destination);
    source.start(when);
    if (buffer.duration > 10) {
        gain.gain.setValueAtTime(value, when + 9.6);
        gain.gain.linearRampToValueAtTime(0, when + 10);
        source.stop(when + 10);
    }
    playing.push(source);
}
export async function listenTo(key) {
    stopSound();
    if (!key) return;
    const series = key.startsWith('run-');
    key = key.replace('run-', '');
    const id = ticket;
    try {
        context ??= new AudioContext();
        await context.resume();
        if (ticket !== id) return;
        $('#audio-now').textContent = '载入中…';
        if (audio().tones[key]) tone(audio().tones[key], context.currentTime);
        else {
            const file = key === 'campfire' ? audio().campfire.file : audio().files[key];
            const buffer = await loadFile(file);
            if (ticket !== id) return;
            const start = context.currentTime;
            for (let i = 0; i < (series ? 4 : 1); i++) recorded(buffer, key, i, start, series);
        }
        if (!playing.length) return stopSound();
        $('#audio-now').textContent = labels[key] + (series ? ' · 连续四张' : '');
        $('#audio-meter').classList.add('active');
        let left = playing.length;
        for (const node of playing)
            node.onended = () => {
                if (!--left && ticket === id) stopSound();
            };
    } catch {
        if (ticket === id) {
            stopSound();
            notice('试听失败，请检查音频设置和浏览器播放权限。', true);
        }
    }
}
const volumePaths = {
    campfire: 'sound.campfire.volume',
    exploration: 'sound.mix.exploration',
    battle: 'sound.mix.battle',
    moth: 'sound.mix.moth',
    draw: 'sound.draw.volume',
    discard: 'sound.discard.volume',
    dieStrike: 'sound.mix.dieStrike',
    dieBounce: 'sound.mix.dieBounce',
    dieTap: 'sound.mix.dieTap',
    dieSettle: 'sound.mix.dieSettle',
};
const mixRow = (key) => `<article class="sheet track">
        <div class="section-head"><h2>${icon({ campfire: 'flame', exploration: 'map', battle: 'cross', moth: 'skull', draw: 'cards', discard: 'layers' }[key] ?? 'layers')}${labels[key]}</h2>${listen(key)}</div>
        <div class="fader">
            <input type="range" min="0" max="1" step=".001" aria-label="${labels[key]}混音" data-bind="${volumePaths[key]}" data-field="gain-${key}" value="${key === 'campfire' ? audio().campfire.volume : (audio().mix[key] ?? audio()[key].volume)}">
            ${parameter(volumePaths[key], { plain: true, label: labels[key] })}
        </div>${choose(key)}</article>`;
function mix() {
    return `<div class="tracks">${Object.keys(volumePaths).map(mixRow).join('')}</div>
    <div class="sheet mix-settings">${sect('投骰时的战斗配乐', grid(parameter('sound.mix.dieFadeOut'), parameter('sound.mix.dieFadeIn')))}</div>
    <div class="sheet mix-settings">${sect('衔接与延迟', grid(parameter('sound.campfire.fadeIn'), parameter('sound.mix.crossfade'), parameter('sound.mix.cueWindow'), parameter('sound.mix.cardWindow')) + note('音量范围 0～1。试听最长 10 秒，只有进入真实对局时才按游戏节拍切换配乐。'))}</div>`;
}
function cards() {
    return `<div class="sheet">${sect('连续出牌', numbers('sound.mix', 'runLength runFade pitchJitter') + note('连续播放按每次保留的音量衰减。连续试听按动效页的时间间隔播放四次。'))}</div>
    <div class="sides">${['draw', 'discard']
        .map(
            (k) => `<div class="sheet">
        ${sect(labels[k], numbers('sound.' + k, 'runWindow rate rateStep pan panStep panMin panMax' + (k === 'discard' ? ' rateMin' : '')), listen('run-' + k, '连续试听'))}
        ${sect('录音不可用时的合成翻页声', numbers('sound.fallback.' + k, 'start end seconds peak'))}
    </div>`
        )
        .join('')}</div>`;
}
function entry() {
    return `<div class="sheet">${sect('入场提示', note('每场战斗取前排物种。恢复存档时不会重复播放。取消全部勾选可关闭。'), listen('moth'))}
    <div class="entry-picks">${Object.entries(work.data.encounters.enemies)
        .map(
            ([id, c]) =>
                `<label class="pick"><img src="/portraits/${esc(c.actorId)}.png" alt=""><span>${esc(c.title)}</span>
         <input type="checkbox" data-bind="@arrival.${esc(id)}" aria-label="${esc(c.title + '入场提示')}" ${audio().arrivals.includes(id) ? 'checked' : ''}></label>`
        )
        .join('')}</div></div>`;
}
function tones() {
    return `<div class="tracks">${Object.keys(audio().tones)
        .map((key) => {
            const prefix = 'sound.tones.' + key;
            return `<div class="sheet">${sect(
                labels[key],
                select('波形', prefix + '.wave', {
                    sine: '正弦波',
                    triangle: '三角波',
                    square: '方波',
                    sawtooth: '锯齿波',
                }) + numbers(prefix, 'start end seconds attack peak'),
                listen(key)
            )}</div>`;
        })
        .join('')}</div>`;
}
export function soundPage() {
    const render = { mix, entry, cards, tones }[ui.soundTab];
    return `<section class="collection-page">
    <div class="collection-tools">${heading(
        'sound',
        '声音',
        '',
        tabs(
            'soundTab',
            [
                ['mix', '混音与录音'],
                ['cards', '翻牌变化'],
                ['tones', '短音效'],
                ['entry', '怪物入场'],
            ],
            'segmented'
        )
    )}</div>
    <div class="scroll-page" data-scroll="sounds-${ui.soundTab}"><div class="page-limit audio-work">${render()}</div></div>
    <footer class="listen-bar"><div id="audio-meter">${Array.from({ length: 14 }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</div><span id="audio-now">未播放</span>
        ${btn('停止试听', 'auth-sound-stop', 'stop')}</footer>
 </section>`;
}
export function soundInput(el) {
    stopSound();
    for (const peer of all('[data-bind]'))
        if (el && peer !== el && peer.dataset.bind === el.dataset.bind) peer.value = el.value;
}
document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopSound();
});
