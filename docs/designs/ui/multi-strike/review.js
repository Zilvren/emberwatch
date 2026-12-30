'use strict';
const el = (id) => document.getElementById(id),
    video = el('movie'),
    seek = el('seek'),
    q = new URLSearchParams(location.search);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const pressed = (b, yes) => b.setAttribute('aria-pressed', String(yes));
const get = async (path) => {
    const r = await fetch('/' + path);
    if (!r.ok) throw Error('读取失败 ' + path);
    return r.json();
};
const btn = (text, fn) => {
    const n = document.createElement('button');
    n.textContent = text;
    n.onclick = fn;
    return n;
};
let time,
    cfg,
    id,
    rate = 1,
    url,
    task,
    loading = false,
    resume = true,
    frame = 0;
function issue(e) {
    if (e.name === 'AbortError') return;
    el('wait').hidden = false;
    el('wait').textContent = e.message;
}
function count(x) {
    el('x').value = x;
    el('n').textContent = x + ' 段';
    el('trial').href = '/play.html?mode=ramp&x=' + x;
    el('explain').textContent =
        x === 1
            ? '《打击》 · 单刀'
            : x === 2
              ? '《破局》 · 轻重交叉'
              : '《满轮清算》 · 基础 3 段，样本预设已满轮 ' + (x - 3) + ' 次';
}
function refresh() {
    if (!time) return;
    if (!loading)
        frame = Math.min(time.frames - 1, Math.floor(video.currentTime * time.fps + 0.001));
    seek.value = frame;
    el('play').textContent = video.paused ? '播放' : '暂停';
    el('clock').textContent = (frame / time.fps).toFixed(2) + ' s';
    const r = time.recordings[id] || time.recordings.x8;
    const fired = r.beats.filter((n) => n <= frame).length;
    for (const [i, b] of [...el('beats').children].entries()) pressed(b, i === fired - 1);
    el('stat').textContent =
        id === 'grid'
            ? '同步出牌　·　按右侧序号定位八连斩'
            : id === 'all'
              ? '散牌飞掷　·　双目标同时命中'
              : r.name +
                '　·　第 ' +
                fired +
                ' / ' +
                r.count +
                ' 刀　·　' +
                r.bars[0] +
                ' → ' +
                r.final[0];
}
function sync() {
    if (!video.paused && !loading) refresh();
    requestAnimationFrame(sync);
}
function jump(n) {
    resume = false;
    video.pause();
    frame = Math.max(0, Math.min(time.frames - 1, n));
    if (!loading) video.currentTime = (frame + 0.08) / time.fps;
    refresh();
}
function rateTo(v) {
    rate = v;
    video.playbackRate = rate;
    for (const n of el('rates').children) pressed(n, rate === Number(n.dataset.rate));
}
function play() {
    if (loading) return;
    if (video.paused) video.play().catch(issue);
    else video.pause();
}
async function show(key) {
    if (key === id) return;
    if (!id) {
        resume = !reduce;
        frame = reduce ? time.recordings.x8.beats[0] + 1 : 0;
    } else if (!loading) {
        resume = !video.paused;
        frame = +seek.value;
    }
    task?.abort();
    const request = (task = new AbortController());
    id = key;
    loading = true;
    video.pause();
    el('stage').dataset.view = id;
    const r = time.recordings[id] || time.recordings.x8;
    for (const b of el('clips').children) pressed(b, b.dataset.id === id);
    el('beats').replaceChildren(
        ...r.beats.map((n, i) =>
            btn(id === 'all' ? ['左', '右'][i] : String(i + 1), () => jump(n + 1))
        )
    );
    if (id.startsWith('x')) count(r.count);
    refresh();
    history.replaceState(null, '', '?view=' + key);
    el('wait').hidden = false;
    el('wait').textContent = '载入录像…';
    const reply = await fetch('/' + id + '.mp4', { signal: request.signal });
    if (!reply.ok) throw Error('录像载入失败');
    const bytes = await reply.arrayBuffer();
    if (request !== task) return;
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(new Blob([bytes], { type: 'video/mp4' }));
    video.poster = '/' + id + '.jpg';
    video.onloadeddata = () => {
        if (request !== task) return;
        video.onloadeddata = null;
        video.playbackRate = rate;
        video.currentTime = (frame + 0.08) / time.fps;
        el('wait').hidden = true;
        loading = false;
        refresh();
        if (resume) video.play().catch(issue);
    };
    video.onerror = () => issue(Error('浏览器解码失败'));
    video.src = url;
}
async function init() {
    [time, cfg] = await Promise.all([get('timing.json'), get('study.json')]);
    const list = ['grid', ...Object.keys(time.recordings)];
    for (const k of list) {
        const n = btn(
            k === 'grid'
                ? '3 / 5 / 8 同屏'
                : k.startsWith('x')
                  ? k.slice(1) + ' 段'
                  : time.recordings[k].name,
            () => show(k).catch(issue)
        );
        n.dataset.id = k;
        el('clips').append(n);
    }
    seek.max = time.frames - 1;
    seek.oninput = () => jump(+seek.value);
    video.onclick = el('play').onclick = play;
    el('replay').onclick = () => {
        jump(0);
        if (loading) resume = true;
        else video.play().catch(issue);
    };
    for (const n of el('rates').children) n.onclick = () => rateTo(+n.dataset.rate);
    el('x').max = cfg.max;
    el('x').oninput = () => count(+el('x').value);
    count(8);
    video.onpause = video.onplay = video.onseeked = refresh;
    addEventListener('keydown', (e) => {
        if (e.target.tagName === 'INPUT' || e.metaKey || e.ctrlKey || e.altKey) return;
        if (e.code === 'Space' && e.target.tagName !== 'BUTTON') {
            e.preventDefault();
            play();
        }
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault();
            jump(frame + (e.key === 'ArrowLeft' ? -1 : 1));
        }
    });
    rateTo(1);
    sync();
    await show(list.includes(q.get('view')) ? q.get('view') : 'grid');
}
init().catch(issue);
