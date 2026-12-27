'use strict';
const get = (id) => document.getElementById(id),
    clip = get('clip'),
    popup = get('detail'),
    full = get('full');
const el = (name, t = '') => {
    const n = document.createElement(name);
    n.textContent = t;
    return n;
};
const button = (name, fn) => {
    const b = el('button', name);
    b.onclick = fn;
    return b;
};
const json = async (path) => {
    const response = await fetch(path);
    if (!response.ok) throw Error('文件缺失 ' + path);
    return response.json();
};
let study,
    readings,
    active = '',
    data,
    playing = false,
    rate = 0.5;
const requests = new Map(),
    urls = new Map(),
    limited = matchMedia('(prefers-reduced-motion: reduce)').matches;
async function load(video, src) {
    requests.get(video)?.abort();
    const ctl = new AbortController();
    requests.set(video, ctl);
    const result = await fetch(src, { signal: ctl.signal });
    if (!result.ok) throw Error('无法读取录像 ' + src);
    const bytes = await result.arrayBuffer();
    if (ctl.signal.aborted) return false;
    if (urls.has(video)) URL.revokeObjectURL(urls.get(video));
    const blob = URL.createObjectURL(new Blob([bytes], { type: 'video/mp4' }));
    urls.set(video, blob);
    video.src = blob;
    video.playbackRate = rate;
    return new Promise((resolve, reject) => {
        ctl.signal.addEventListener('abort', () => resolve(false), { once: true });
        video.onloadeddata = () => resolve(!ctl.signal.aborted);
        video.onerror = () => reject(Error('浏览器无法解码录像'));
    });
}
const fail = (e) => {
    if (e.name === 'AbortError') return;
    get('progress').hidden = false;
    get('progress').textContent = e.message;
};
function action() {
    clip.paused ? clip.play().catch(fail) : clip.pause();
}
function seek(n) {
    clip.pause();
    clip.currentTime = Math.max(0, Math.min(data.frames - 1, n) + 0.08) / data.fps;
    draw(n);
}
function draw(n) {
    get('time').value = n;
    get('frame').textContent = (n / 60).toFixed(2) + ' 秒';
}
function monitor() {
    if (!clip.paused && data) draw(Math.min(data.frames - 1, Math.floor(clip.currentTime * 60)));
    requestAnimationFrame(monitor);
}
function setRate(v) {
    rate = v;
    clip.playbackRate = rate;
    full.playbackRate = rate;
    for (const b of get('speed').children)
        b.setAttribute('aria-pressed', String(Number(b.dataset.rate) === rate));
}
function markPlayback() {
    get('toggle').textContent = clip.paused ? '播放' : '暂停';
}
async function view(k) {
    playing = !clip.paused;
    clip.pause();
    get('title').textContent =
        k + '  ' + study.variants[k].name + '　·　' + study.scenes[active].name;
    popup.showModal();
    if (await load(full, '/' + active + '-' + (k === 'B' ? 'official' : k) + '.mp4')) {
        full.currentTime = clip.currentTime;
        full.playbackRate = rate;
        if (playing) await full.play();
    }
}
function describe(d) {
    const { start: s, end: e, scene } = d;
    if (scene === 'guard') return '格挡消耗 ' + (s.block - e.block) + '　·　生命保持 ' + e.hero;
    if (scene === 'partial')
        return '格挡消耗 ' + (s.block - e.block) + '　·　生命 ' + s.hero + ' → ' + e.hero;
    if (scene === 'area')
        return (
            '左侧生命 ' + s.shown + ' → ' + e.shown + '　·　右侧生命 ' + s.other + ' → ' + e.other
        );
    const hp = [s.shown, ...d.hitHealth];
    return (
        (s.armor ? '护甲 ' + s.armor + ' → ' + e.armor + '　·　' : '') + '生命 ' + hp.join(' → ')
    );
}
async function change(id) {
    active = id;
    const d = (data = readings[id]);
    clip.pause();
    get('progress').hidden = false;
    get('progress').textContent = '载入实机录像…';
    get('time').max = d.frames - 1;
    document.querySelector('.surface').style.aspectRatio = d.w * 3 + ' / ' + d.h;
    get('note').textContent = describe(d);
    for (const b of get('samples').children)
        b.setAttribute('aria-current', String(b.dataset.id === id));
    const labels =
        id === 'fast'
            ? ['前两击', '追击']
            : id === 'partial'
              ? ['第一击', '第二击']
              : d.times.length > 1
                ? ['第一击', '第二击']
                : ['命中'];
    get('marks').replaceChildren(
        ...d.times.map((frame, i) => button(labels[i], () => seek(frame + 3)))
    );
    for (const a of get('choices').querySelectorAll('a'))
        a.href = '/play.html?scene=' + id + '&v=' + a.dataset.v;
    history.replaceState(null, '', '?scene=' + id);
    clip.poster = '/' + id + '-strip.jpg';
    if (await load(clip, '/' + id + '-strip.mp4')) {
        get('progress').hidden = true;
        clip.playbackRate = rate;
        if (limited) seek(d.times.at(-1) + 3);
        else await clip.play();
    }
}
async function init() {
    [study, readings] = await Promise.all([json('/study.json'), json('/readings.json')]);
    for (const [id, s] of Object.entries(study.scenes)) {
        const b = button(s.name, () => change(id).catch(fail));
        b.dataset.id = id;
        get('samples').append(b);
    }
    for (const [k, v] of Object.entries(study.variants)) {
        const top = el('article'),
            title = el('h2');
        title.append(el('b', k), el('span', v.name), el('small', k === 'B' ? '已接入' : '留档'));
        top.append(title);
        get('titles').append(top);
        const a = el('article'),
            bar = el('div'),
            link = el('a', '试打 ' + k + '　↗');
        link.target = '_blank';
        link.rel = 'noopener';
        link.dataset.v = k;
        bar.className = 'actions';
        bar.append(button('看完整画面', () => view(k).catch(fail)));
        if (k === 'B') bar.append(link);
        a.append(el('p', v.caption), bar);
        get('choices').append(a);
    }
    const first = new URLSearchParams(location.search).get('scene') || 'split';
    clip.onplay = clip.onpause = markPlayback;
    get('toggle').onclick = clip.onclick = action;
    get('start').onclick = () => {
        clip.currentTime = 0;
        clip.play().catch(fail);
    };
    get('time').oninput = (e) => seek(Number(e.target.value));
    for (const b of get('speed').children) b.onclick = () => setRate(Number(b.dataset.rate));
    get('close').onclick = () => popup.close();
    popup.onclose = () => {
        requests.get(full)?.abort();
        full.pause();
        if (playing) clip.play().catch(fail);
    };
    window.addEventListener('keydown', (e) => {
        if (
            !data ||
            popup.open ||
            e.altKey ||
            e.ctrlKey ||
            e.metaKey ||
            e.target.tagName === 'INPUT'
        )
            return;
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault();
            seek(Math.floor(clip.currentTime * 60) + (e.key === 'ArrowRight' ? 1 : -1));
        } else if (e.code === 'Space' && e.target.tagName !== 'BUTTON') {
            e.preventDefault();
            action();
        }
    });
    monitor();
    await change(Object.hasOwn(readings, first) ? first : 'split');
}
init().catch(fail);
