'use strict';
const $ = (id) => document.getElementById(id),
    video = $('film'),
    seek = $('seek');
const query = new URLSearchParams(location.search);
const el = (tag, t = '') => {
    const n = document.createElement(tag);
    n.textContent = t;
    return n;
};
const btn = (name, fn) => {
    const n = el('button', name);
    n.onclick = fn;
    return n;
};
const get = async (path) => {
    const res = await fetch(path);
    if (!res.ok) throw Error('无法读取 ' + path);
    return res.json();
};
let view = 'live',
    scene,
    study,
    timing,
    limit = 0,
    read,
    rate = 1,
    blob,
    screenId = 0,
    request;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fail = (err) => {
    if (err.name === 'AbortError') return;
    $('wait').textContent = err.message;
    $('wait').hidden = false;
};
function panel() {
    $('play').textContent = video.paused ? '播放' : '暂停';
    $('tip').textContent =
        view === 'live'
            ? scene === 'series'
                ? '第 1–3 刀与第 4–6 刀分属两回合'
                : '01B　·　圆内变换落点'
            : view === 'grid'
              ? '历史选稿　·　同屏对照'
              : '历史选稿　·　' + view + ' ' + study.modes[view].name;
}
function update() {
    if (!read) return;
    const n = Math.floor(video.currentTime * timing.fps + 0.005);
    seek.value = Math.min(limit, n);
    $('clock').textContent = (Number(seek.value) / timing.fps).toFixed(2) + ' 秒';
}
function track() {
    if (!video.paused) update();
    requestAnimationFrame(track);
}
function jump(n) {
    video.pause();
    video.currentTime = (Math.max(0, Math.min(limit, n)) + 0.05) / timing.fps;
    update();
}
function play() {
    if (video.paused) video.play().catch(fail);
    else video.pause();
}
function again() {
    video.currentTime = 0;
    video.play().catch(fail);
}
function speed(s) {
    rate = s;
    video.playbackRate = s;
    for (const b of $('rates').children)
        b.setAttribute('aria-pressed', String(+b.dataset.rate === rate));
    panel();
}
function locate() {
    const marks = [];
    const add = (name, n) => marks.push(btn(name, () => jump(n)));
    if (scene === 'series') {
        read.contacts.forEach((h, i) => add('第' + (i + 1) + '刀', h.n + 2));
        $('beats').replaceChildren(...marks);
        return;
    }
    add('命中', read.first);
    add('展开', read.first + 3);
    add('收尖', read.first + 8);
    if (scene === 'double') add('第二刀', read.last + 3);
    add('消失', read.last + 16);
    $('beats').replaceChildren(...marks);
}
async function switchTo(name, key, fresh = false) {
    if (study.scenes[name].series || !timing.archive) key = 'live';
    const same = scene === name,
        time = same && !fresh ? video.currentTime : 0,
        resume = fresh ? !reduced : !video.paused;
    const ticket = ++screenId;
    request?.abort();
    request = new AbortController();
    scene = name;
    view = key;
    read = key === 'live' ? timing.scenes[scene] : timing.archive.scenes[scene];
    $('choices').hidden = !!study.scenes[name].series || !timing.archive;
    $('launch').href = '/play.html?scene=' + name + '&v=live';
    $('sample-note').textContent = study.scenes[name].series
        ? '关闭存档，手牌不足时临时补入《打击》'
        : '关闭存档，使用原有手牌';
    video.pause();
    limit = read.frames - 1;
    seek.max = limit;
    locate();
    panel();
    for (const b of $('scenes').children)
        b.setAttribute('aria-pressed', String(b.dataset.id === name));
    for (const child of $('modes').children) {
        const k = child.dataset.mode;
        child.classList.toggle('current', key === k);
        child.querySelector('button').setAttribute('aria-pressed', String(key === k));
    }
    for (const id of ['grid', 'live']) $(id).setAttribute('aria-pressed', String(key === id));
    history.replaceState(null, '', '?scene=' + name + '&v=' + key);
    $('wait').hidden = false;
    $('wait').textContent = '载入实机…';
    video.style.aspectRatio = key === 'grid' ? read.dims.join(' / ') : '1.6';
    video.poster = '/' + name + '-' + key + '.jpg';
    const res = await fetch('/' + name + '-' + key + '.mp4', { signal: request.signal });
    if (!res.ok) throw Error('没有找到当前录像');
    const bytes = await res.arrayBuffer();
    if (ticket !== screenId) return;
    if (blob) URL.revokeObjectURL(blob);
    blob = URL.createObjectURL(new Blob([bytes], { type: 'video/mp4' }));
    video.onloadeddata = () => {
        if (ticket !== screenId) return;
        $('wait').hidden = true;
        video.playbackRate = rate;
        video.currentTime = fresh && reduced ? (read.peak + 0.05) / timing.fps : time;
        update();
        if (resume) video.play().catch(fail);
    };
    video.onerror = () => fail(Error('当前浏览器无法加载视频'));
    video.src = blob;
}
async function init() {
    [study, timing] = await Promise.all([get('/study.json'), get('/release.json')]);
    if (timing.hasArchive) timing.archive = await get('/timing.json');
    for (const [id, row] of Object.entries(study.scenes).reverse()) {
        const n = btn(row.name, () => switchTo(id, view).catch(fail));
        n.dataset.id = id;
        $('scenes').insertBefore(n, $('launch'));
    }
    for (const [id, v] of Object.entries(study.modes)) {
        const box = el('article'),
            bar = el('div'),
            go = btn('', () => switchTo(scene, id).catch(fail));
        box.dataset.mode = id;
        go.append(el('b', id), document.createTextNode(v.name));
        go.title = '查看' + id + '完整战场';
        bar.append(go);
        box.append(bar, el('p', v.hint));
        $('modes').append(box);
    }
    video.onplay = video.onpause = panel;
    for (const id of ['grid', 'live']) $(id).onclick = () => switchTo(scene, id).catch(fail);
    video.onclick = $('play').onclick = play;
    $('again').onclick = again;
    seek.oninput = () => jump(+seek.value);
    for (const item of $('rates').children) item.onclick = () => speed(+item.dataset.rate);
    window.addEventListener('keydown', (e) => {
        if (e.target.tagName === 'INPUT' || e.altKey || e.ctrlKey || e.metaKey) return;
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.preventDefault();
            jump(+seek.value + (e.key === 'ArrowRight' ? 1 : -1));
        } else if (e.code === 'Space' && e.target.tagName !== 'BUTTON') {
            e.preventDefault();
            play();
        }
    });
    speed(rate);
    track();
    await switchTo(
        Object.hasOwn(study.scenes, query.get('scene')) ? query.get('scene') : 'series',
        query.get('v') === 'grid' || Object.hasOwn(study.modes, query.get('v'))
            ? query.get('v')
            : 'live',
        true
    );
}
init().catch(fail);
