'use strict';
const el = (id) => document.getElementById(id),
    film = el('movie'),
    scrub = el('scrub');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const get = async (name) => {
    const r = await fetch('/' + name);
    if (!r.ok) throw Error('无法读取 ' + name);
    return r;
};
let timing,
    rate = 1,
    view,
    objectUrl,
    request,
    loading = false,
    targetFrame = 0,
    resume = false;
const element = (tag, label) => {
    const n = document.createElement(tag);
    if (label) n.textContent = label;
    return n;
};
const press = (button, state) => button.setAttribute('aria-pressed', String(state));
function note(error) {
    if (error.name === 'AbortError') return;
    el('wait').hidden = false;
    el('wait').textContent = error.message;
}
function read() {
    if (!timing) return;
    const f = loading
        ? targetFrame
        : Math.min(timing.frames - 1, Math.floor(film.currentTime * timing.fps + 0.001));
    scrub.value = f;
    el('clock').textContent =
        (f / timing.fps).toFixed(2) + ' / ' + ((timing.frames - 1) / timing.fps).toFixed(2);
    const { gain, stack, hit, expired, again, last, broken } = timing;
    const label =
        f < gain
            ? '等待出牌'
            : f < stack
              ? '首次获得　0 → 5'
              : f < hit
                ? '叠加格挡　5 → 10'
                : f < expired
                  ? '挡住一击　10 → 5'
                  : f < again
                    ? '回合交替'
                    : f < last
                      ? '再次获得　0 → 5'
                      : f < broken
                        ? '挡住首击　5 → 2'
                        : '格挡耗尽　2 → 0';
    el('state').textContent = label;
    for (const n of el('beats').children) press(n, Math.abs(+n.dataset.frame - f) <= 1);
}
function sync() {
    if (!film.paused && !loading) read();
    requestAnimationFrame(sync);
}
function seek(f) {
    targetFrame = Math.max(0, Math.min(timing.frames - 1, f));
    resume = false;
    film.pause();
    if (!loading) film.currentTime = (targetFrame + 0.05) / timing.fps;
    read();
}
function setRate(r) {
    rate = r;
    film.playbackRate = rate;
    for (const n of el('rates').children) press(n, +n.dataset.rate === rate);
}
function toggle() {
    if (loading) return;
    if (film.paused) film.play().catch(note);
    else film.pause();
}
async function select(id) {
    if (view === id) return;
    if (!view) {
        targetFrame = reduce ? timing.gain + 5 : 0;
        resume = !reduce;
    } else if (!loading) {
        targetFrame = Math.round(+scrub.value);
        resume = !film.paused;
    }
    view = id;
    loading = true;
    film.pause();
    read();
    request?.abort();
    const job = (request = new AbortController());
    el('viewer').dataset.view = id;
    el('wait').hidden = false;
    el('wait').textContent = '正在切换录像…';
    for (const n of el('views').children) press(n, id === n.dataset.mode);
    for (const n of el('variants').children) n.classList.toggle('current', n.dataset.mode === id);
    history.replaceState(null, '', '?view=' + id);
    const r = await fetch('/' + id + '.mp4', { signal: job.signal });
    if (!r.ok) throw Error('没有找到该录像');
    const bytes = await r.arrayBuffer();
    if (job !== request) return;
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = URL.createObjectURL(new Blob([bytes], { type: 'video/mp4' }));
    film.poster = '/' + id + '.jpg';
    film.onloadeddata = () => {
        if (job !== request) return;
        film.onloadeddata = null;
        film.playbackRate = rate;
        film.currentTime = (targetFrame + 0.05) / timing.fps;
        loading = false;
        el('wait').hidden = true;
        read();
        if (resume) film.play().catch(note);
    };
    film.onerror = () => note(Error('当前浏览器无法解码录像'));
    film.src = objectUrl;
}
async function init() {
    const decode = async (key) => (await get(key)).json();
    const cfg = await decode('study.json');
    timing = await decode('timing.json');
    scrub.max = timing.frames - 1;
    scrub.oninput = () => seek(+scrub.value);
    for (const [name, f] of timing.beats) {
        const n = element('button', name);
        n.dataset.frame = f;
        n.onclick = () => seek(f);
        el('beats').append(n);
    }
    for (const [id, row] of Object.entries(cfg.modes)) {
        if (id === 'base') continue;
        const box = element('article'),
            bar = element('div'),
            title = element('button'),
            a = element('a', '实机试打 ↗');
        box.dataset.mode = id;
        title.append(element('b', id), document.createTextNode(row.name));
        title.onclick = () => select(id).catch(note);
        a.target = '_blank';
        a.rel = 'noopener';
        a.href = '/play.html?mode=' + id;
        a.setAttribute('aria-label', '试打' + row.name);
        bar.append(title, a);
        box.append(bar, element('p', row.hint));
        el('variants').append(box);
    }
    for (const n of el('views').children) n.onclick = () => select(n.dataset.mode).catch(note);
    for (const n of el('rates').children) n.onclick = () => setRate(+n.dataset.rate);
    film.onplay = film.onpause = () => {
        el('play').textContent = film.paused ? '播放' : '暂停';
        read();
    };
    film.onclick = el('play').onclick = toggle;
    el('replay').onclick = () => {
        seek(0);
        if (loading) resume = true;
        else film.play().catch(note);
    };
    film.onseeked = read;
    window.addEventListener('keydown', (e) => {
        if (e.target.tagName === 'INPUT' || e.altKey || e.ctrlKey || e.metaKey) return;
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.preventDefault();
            seek(+scrub.value + (e.key === 'ArrowRight' ? 1 : -1));
        }
        if (e.code === 'Space' && e.target.tagName !== 'BUTTON') {
            e.preventDefault();
            toggle();
        }
        if (['1', '2', '3'].includes(e.key)) select('ABC'[+e.key - 1]).catch(note);
    });
    setRate(1);
    sync();
    const q = new URLSearchParams(location.search).get('view');
    await select(Object.hasOwn(cfg.modes, q) ? q : 'grid');
}
init().catch(note);
