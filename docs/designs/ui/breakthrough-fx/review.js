'use strict';
const byId = (id) => document.getElementById(id);
const video = byId('movie'),
    scrub = byId('scrub'),
    params = new URLSearchParams(location.search);
const button = (s, fn) => {
    const n = document.createElement('button');
    n.textContent = s;
    n.onclick = fn;
    return n;
};
const set = (el, value) => el.setAttribute('aria-pressed', String(value));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let clock,
    study,
    mode,
    scene,
    current,
    url,
    loading = false,
    autoplay = false,
    frame = 0,
    rate = 0.5,
    abort;
function fail(err) {
    if (err.name === 'AbortError') return;
    byId('wait').hidden = false;
    byId('wait').textContent = err.message;
}
const get = async (path) => {
    const data = await fetch('/' + path);
    if (!data.ok) throw Error('未能读取 ' + path);
    return data.json();
};
function now() {
    if (!clock) return;
    frame = loading
        ? frame
        : Math.max(
              0,
              Math.min(clock.frames - 1, Math.floor(video.currentTime * clock.fps + 0.005))
          );
    scrub.value = frame;
    byId('clock').textContent = (frame / clock.fps).toFixed(2) + ' s';
    byId('play').textContent = video.paused ? '播放' : '暂停';
    for (const btn of byId('beats').children) set(btn, frame === Number(btn.dataset.frame));
}
function monitor() {
    if (!video.paused) now();
    requestAnimationFrame(monitor);
}
function seek(n) {
    autoplay = false;
    video.pause();
    frame = Math.min(clock.frames - 1, Math.max(n, 0));
    if (!loading) video.currentTime = (frame + 0.07) / clock.fps;
    now();
}
function speed(v) {
    rate = v;
    video.playbackRate = v;
    for (const n of byId('rates').children) set(n, +n.dataset.rate === v);
}
function toggle() {
    if (loading) return;
    if (video.paused) video.play().catch(fail);
    else video.pause();
}
function replay() {
    seek(0);
    if (loading) autoplay = true;
    else video.play().catch(fail);
}
function controls() {
    const data = current.data.A;
    const note =
        (scene === 'shell' ? '余甲 2　·　' : '无甲　·　') +
        '首击 −' +
        data.amounts[0] +
        '　→　易伤 1　→　次击 −' +
        data.amounts[1];
    byId('note').textContent = note;
    byId('stage').dataset.view = mode;
    for (const n of byId('targets').children) set(n, n.dataset.scene === scene);
    for (const n of byId('views').children) set(n, n.dataset.view === mode);
    for (const n of byId('variants').children) {
        n.classList.toggle('active', n.dataset.mode === mode);
        n.querySelector('a').href = '/play.html?mode=' + n.dataset.mode + '&scene=' + scene;
    }
    history.replaceState(null, '', '?scene=' + scene + '&view=' + mode);
}
async function watch(next, view) {
    if (mode === view && scene === next) return;
    if (!mode) {
        autoplay = !reduced;
        frame = reduced ? clock.scenes[next].steps[1][1] : 0;
    } else if (!loading) {
        autoplay = !video.paused;
        frame = +scrub.value;
    }
    mode = view;
    scene = next;
    current = clock.scenes[next];
    loading = true;
    abort?.abort();
    const request = (abort = new AbortController());
    video.pause();
    controls();
    now();
    byId('wait').hidden = false;
    byId('wait').textContent = '载入录像…';
    const src = '/' + scene + '-' + mode;
    const data = await fetch(src + '.mp4', { signal: request.signal });
    if (!data.ok) throw Error('录像无法播放');
    const bytes = await data.arrayBuffer();
    if (request !== abort) return;
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(new Blob([bytes], { type: 'video/mp4' }));
    video.poster = src + '.jpg';
    video.onloadeddata = () => {
        if (request !== abort) return;
        video.onloadeddata = null;
        video.playbackRate = rate;
        video.currentTime = (frame + 0.07) / clock.fps;
        loading = false;
        now();
        byId('wait').hidden = true;
        if (autoplay) video.play().catch(fail);
    };
    video.onerror = () => fail(Error('浏览器无法解码录像'));
    video.src = url;
}
async function init() {
    [study, clock] = await Promise.all([get('study.json'), get('timing.json')]);
    const inputMode = params.get('view'),
        initial = Object.hasOwn(clock.scenes, params.get('scene')) ? params.get('scene') : 'forge';
    const view = Object.hasOwn(study.modes, inputMode) ? inputMode : 'grid';
    for (const [name, n] of clock.scenes[initial].steps) {
        const b = button(name, () => seek(n));
        b.dataset.frame = n;
        b.title = '第 ' + (n + 1) + ' 帧';
        byId('beats').append(b);
    }
    for (const [k, v] of Object.entries(study.modes)) {
        if (k === 'base') continue;
        const item = document.createElement('article'),
            row = document.createElement('div'),
            letter = document.createElement('b');
        const title = button('', () => watch(scene, k).catch(fail)),
            link = document.createElement('a'),
            text = document.createElement('p');
        letter.textContent = k;
        title.append(letter, document.createTextNode(v.title));
        link.textContent = '实机试打 ↗';
        link.target = '_blank';
        link.rel = 'noopener';
        link.setAttribute('aria-label', '试打' + v.title);
        item.dataset.mode = k;
        text.textContent = v.note;
        row.append(title, link);
        item.append(row, text);
        byId('variants').append(item);
    }
    for (const b of byId('targets').children)
        b.onclick = () => watch(b.dataset.scene, mode).catch(fail);
    for (const b of byId('views').children)
        b.onclick = () => watch(scene, b.dataset.view).catch(fail);
    for (const b of byId('rates').children) b.onclick = () => speed(+b.dataset.rate);
    scrub.max = clock.frames - 1;
    scrub.oninput = () => seek(+scrub.value);
    video.onclick = byId('play').onclick = toggle;
    byId('again').onclick = replay;
    video.onplay = video.onpause = video.onseeked = now;
    window.addEventListener('keydown', (e) => {
        if (e.ctrlKey || e.altKey || e.metaKey || e.target.tagName === 'INPUT') return;
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.preventDefault();
            seek(frame + (e.key === 'ArrowLeft' ? -1 : 1));
        }
        if (e.code === 'Space' && e.target.tagName !== 'BUTTON') {
            e.preventDefault();
            toggle();
        }
        if (['0', '1', '2', '3'].includes(e.key))
            watch(scene, ['base', 'A', 'B', 'C'][+e.key]).catch(fail);
    });
    speed(rate);
    monitor();
    await watch(initial, view);
}
init().catch(fail);
