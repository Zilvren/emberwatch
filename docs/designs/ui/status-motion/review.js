'use strict';
const $ = (id) => document.getElementById(id),
    player = $('clip'),
    scrub = $('pos');
const query = new URLSearchParams(location.search),
    reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const modes = {
    live: '正式版采用 B 的入场、叠层、换位和退场，配合 C 的图标响应。',
    focus: '正式版局部。放大受击角色的状态栏，数字与图标均来自实机。',
    grid: '原版、A、B、C 为选稿留档，四个画面处于同一时刻。',
    '00': '原版留档。图标与层数直接更新。',
    A: '图标原地轻弹，层数变化时数字短暂放大，消失时淡出。',
    B: '图标先出现，数字稍后回落。原有状态平移让位，结束时向下收起。',
    C: '断剑摆动、裂盾张开再合拢、拳头上提。形状提示是哪项状态生效。',
};
const sceneCaptions = { enemy: '易伤与虚弱', hero: '战士力量', combo: '破局 · 双击' };
const effectText = {
    weak: '本次攻击减伤',
    strength: '提高此次攻击伤害',
    vulnerable: '本次受到的伤害增加',
};
function changeLabel(moment) {
    if (moment.kind === 'use') return '触发';
    if (moment.decay)
        return (
            '虚弱 ' +
            moment.from +
            '→' +
            moment.to +
            '　易伤 ' +
            moment.decay.from +
            '→' +
            moment.decay.to
        );
    return moment.from + ' → ' + moment.to;
}
let scene = 'enemy',
    mode = 'grid',
    speed = reduced ? 1 : 0.5,
    plan,
    timeline,
    config,
    promiseId = 0,
    source,
    active = -1;
const elt = (name, text = '') => {
    const el = document.createElement(name);
    el.textContent = text;
    return el;
};
const make = (label, click) => {
    const b = elt('button', label);
    b.onclick = click;
    return b;
};
function showError(e) {
    if (e.name === 'AbortError') return;
    $('loading').hidden = false;
    $('loading').textContent = e.message;
}
function sync() {
    const n = Math.max(
        0,
        Math.min(plan.frames - 1, Math.floor(player.currentTime * timeline.fps + 0.01))
    );
    scrub.value = n;
    $('clock').textContent = (n / timeline.fps).toFixed(2) + ' 秒';
    let i = -1;
    plan.beats.forEach((b, k) => {
        if (n >= b.at) i = k;
    });
    if (i !== active) {
        active = i;
        const moment = plan.beats[i];
        Array.from($('marks').children).forEach((b, k) =>
            b.setAttribute('aria-current', k === i ? 'true' : 'false')
        );
        $('event').textContent = moment
            ? moment.label +
              '　·　' +
              (moment.kind === 'use' ? effectText[moment.icon] : changeLabel(moment))
            : '准备出牌';
    }
}
function progress() {
    if (plan && !player.paused) sync();
    requestAnimationFrame(progress);
}
function jump(n) {
    player.pause();
    player.currentTime = (Math.max(0, Math.min(plan.frames - 1, n)) + 0.08) / timeline.fps;
    sync();
}
function toggle() {
    player.paused ? player.play().catch(showError) : player.pause();
}
function rate(value) {
    speed = value;
    player.playbackRate = speed;
    Array.from($('rates').children).forEach((b) =>
        b.setAttribute('aria-pressed', String(Number(b.dataset.rate) === speed))
    );
}
function launch() {
    $('launch').href = '/play.html?scene=' + scene;
}
let controller;
async function change(nextScene, nextMode, first = false) {
    const oldTime = nextScene === scene && !first ? player.currentTime : 0,
        running = first ? !reduced : !player.paused;
    player.pause();
    controller?.abort();
    controller = new AbortController();
    const ticket = ++promiseId;
    scene = nextScene;
    mode = nextMode;
    plan = timeline.scenes[scene];

    launch();
    active = -2;
    for (const b of $('scenes').children)
        b.setAttribute('aria-pressed', String(b.dataset.id === scene));
    for (const b of $('modes').children)
        b.setAttribute('aria-pressed', String(b.dataset.mode === mode));
    $('copy').textContent = modes[mode];
    scrub.max = plan.frames - 1;
    $('marks').replaceChildren(
        ...plan.beats.map((moment) => {
            const b = make('', () => jump(moment.frame));
            b.append(elt('span', moment.label), elt('span', changeLabel(moment)));
            return b;
        })
    );
    const id = scene + '-' + mode;
    history.replaceState(null, '', '?scene=' + scene + '&v=' + mode);
    $('loading').hidden = false;
    $('loading').textContent = '载入实机…';
    player.poster =
        '/' + scene + (['live', 'focus'].includes(mode) ? '-' + mode : '-grid') + '.jpg';
    const res = await fetch('/' + id + '.mp4', { signal: controller.signal });
    if (!res.ok) throw Error('缺少影片 ' + id);
    const bytes = await res.blob();
    if (ticket !== promiseId) return;
    if (source) URL.revokeObjectURL(source);
    source = URL.createObjectURL(new Blob([bytes], { type: 'video/mp4' }));
    player.onloadeddata = () => {
        if (ticket !== promiseId) return;
        $('loading').hidden = true;
        player.playbackRate = speed;
        player.currentTime = first && reduced ? plan.beats[0].frame / timeline.fps : oldTime;
        sync();
        if (running) player.play().catch(showError);
    };
    player.onerror = () => showError(Error('浏览器无法解码 ' + id));
    player.src = source;
}
async function init() {
    [config, timeline] = await Promise.all(
        ['/study.json', '/timing.json'].map(async (url) => (await fetch(url)).json())
    );
    for (const [id, title] of Object.entries(sceneCaptions)) {
        const b = make(title, () => change(id, mode).catch(showError));
        b.dataset.id = id;
        $('scenes').append(b);
    }
    for (const [id, title] of Object.entries({
        live: '正式战斗　B + C',
        focus: '局部放大',
        grid: '选稿对照',
        ...config.variants,
    })) {
        const label = typeof title === 'string' ? title : id + '　' + title.name;
        const b = make(label, () => change(scene, id).catch(showError));
        b.dataset.mode = id;
        $('modes').append(b);
    }

    $('restart').onclick = () => {
        player.currentTime = 0;
        player.play().catch(showError);
    };
    $('toggle').onclick = player.onclick = toggle;
    player.onplay = player.onpause = () => {
        $('toggle').textContent = player.paused ? '播放' : '暂停';
    };
    scrub.oninput = () => jump(+scrub.value);
    $('rates')
        .querySelectorAll('button')
        .forEach((b) => (b.onclick = () => rate(+b.dataset.rate)));
    rate(speed);
    progress();
    window.addEventListener('keydown', (e) => {
        if (e.target.matches('input,select') || e.ctrlKey || e.altKey || e.metaKey) return;
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault();
            jump(Number(scrub.value) + (e.key === 'ArrowRight' ? 1 : -1));
        } else if (e.code === 'Space' && e.target.tagName !== 'BUTTON') {
            e.preventDefault();
            toggle();
        }
    });
    await change(
        Object.hasOwn(timeline.scenes, query.get('scene')) ? query.get('scene') : 'enemy',
        Object.hasOwn(modes, query.get('v')) ? query.get('v') : 'live',
        true
    );
}
init().catch(showError);
