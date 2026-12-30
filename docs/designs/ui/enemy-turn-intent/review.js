'use strict';
const $ = (id) => document.getElementById(id),
    film = $('film'),
    rail = $('rail');
const cache = new Map(),
    reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
let rate = 0.5,
    playing = !reduce,
    loading = true,
    version = '',
    frame = 0,
    data,
    run = 0;
const pressed = (el, flag) => el.setAttribute('aria-pressed', String(flag));
const fmt = (n) => String(n).padStart(3, '0');
function fail(e) {
    if (e.name !== 'AbortError') $('error').textContent = e.message;
}
async function read(url) {
    const r = await fetch(url);
    if (!r.ok) throw Error('无法加载 ' + url);
    return r;
}
function playback() {
    film.playbackRate = rate;
    $('toggle').textContent = playing ? '暂停' : '播放';
    if (loading) return;
    if (playing) film.play().catch(fail);
    else film.pause();
}
function speed(value) {
    rate = value;
    document
        .querySelectorAll('[data-speed]')
        .forEach((el) => pressed(el, Number(el.dataset.speed) === value));
    playback();
}
function display(n) {
    frame = Math.max(0, Math.min(n, data.frames - 1));
    $('frame').value = fmt(frame);
    rail.value = frame;
}
function seek(n) {
    playing = false;
    playback();
    display(n);
    if (!loading) film.currentTime = (frame + 0.25) / data.fps;
}
function toggle() {
    playing = !playing;
    playback();
}
async function select(key) {
    if (key === version) return;
    const token = ++run;
    version = key;
    loading = true;
    film.pause();
    document.querySelectorAll('[data-key]').forEach((el) => pressed(el, el.dataset.key === key));
    const id = key === 'comparison' ? study.defaultMode || 'B' : key;
    $('trial').href = 'play.html?mode=' + id;
    $('trial').firstChild.nodeValue =
        '试打 ' + (id === 'base' ? '原版' : id + ' · ' + study.options[id].name);
    if (!cache.has(key))
        cache.set(
            key,
            read(key + '.mp4')
                .then((r) => r.arrayBuffer())
                .then((b) => URL.createObjectURL(new Blob([b], { type: 'video/mp4' })))
        );
    const url = await cache.get(key);
    if (token !== run) return;
    film.onloadedmetadata = () => {
        if (token !== run) return;
        film.currentTime = (frame + 0.25) / data.fps;
        loading = false;
        playback();
    };
    film.src = url;
}
let study;
async function initReview() {
    [study, data] = await Promise.all(
        ['study.json', 'timing.json'].map(async (n) => (await read(n)).json())
    );
    if (study.title) {
        document.title = study.title + ' · THE END';
        document.querySelector('h1').textContent = study.title;
    }
    const variants = {
        comparison: study.comparison ?? { name: '四版同屏', note: '同一回合，切换时保留当前帧' },
        ...study.options,
    };
    const buttons = [];
    rail.max = data.frames - 1;
    for (const [key, v] of Object.entries(variants)) {
        const btn = document.createElement('button');
        btn.dataset.key = key;
        btn.innerHTML =
            '<b>' +
            (key === 'base' ? '00' : key === 'comparison' ? '▦' : key) +
            '</b><em>' +
            v.name +
            '</em><small>' +
            v.note +
            '</small>';
        btn.onclick = () => select(key).catch(fail);
        $('modes').append(btn);
        buttons.push(btn);
    }
    const [first, last] = data.events.filter((e) => e.event === 'hit');
    const moments = data.moments ?? [
        ['鸦起手', first.frame - 4],
        ['鸦命中', first.frame],
        ['蜥起手', last.frame - 4],
        ['蜥命中', last.frame],
    ];
    for (const [name, n] of moments) {
        const b = document.createElement('button');
        b.textContent = name;
        b.onclick = () => seek(n);
        $('moments').append(b);
    }
    $('prev').onclick = () => seek(frame - 1);
    $('next').onclick = () => seek(frame + 1);
    rail.oninput = () => seek(+rail.value);
    $('toggle').onclick = film.onclick = toggle;
    for (const b of document.querySelectorAll('[data-speed]'))
        b.onclick = () => speed(+b.dataset.speed);
    document.addEventListener('keydown', (e) => {
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.preventDefault();
            seek(frame + (e.key === 'ArrowRight' ? 1 : -1));
        }
        if (e.key === ' ' && e.target === document.body) {
            e.preventDefault();
            toggle();
        }
        if ('12345'.includes(e.key)) buttons[Number(e.key) - 1]?.click();
    });
    film.onerror = () => fail(Error('无法播放当前版本'));
    function sync() {
        if (playing && !loading && !film.seeking) display(Math.floor(film.currentTime * data.fps));
        requestAnimationFrame(sync);
    }
    display(reduce ? moments[0][1] : 0);
    sync();
    speed(study.initialSpeed ?? rate);
    const wanted = new URLSearchParams(location.search).get('view');
    await select(Object.hasOwn(variants, wanted) ? wanted : (study.initialView ?? 'comparison'));
}
initReview().catch(fail);
