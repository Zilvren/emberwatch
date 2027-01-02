import { esc, note } from './forms.js';
import { assetUrl } from './terrace.js';
import { face, professionCards } from './faces.js';
import { clipIndex, rewardClips, rewardImages } from '/shared/reward-art.js';
import { RewardGlow } from '/shared/reward-glow.js';
import { bloomRig, BranchWind } from '/shared/branch-wind.js';
import {
    board, boardLayout,
    lootRow,
    skipButton,
    lootPose,
    lootLayout,
    lootFocus,
    cardPose,
    victoryLayout,
    advanceHighlight,
    easeOut,
    fade,
} from '/shared/victory-motion.js';

const width = 1408,
    height = 880;
const isList = (mode) => mode === 'list' || mode === 'single' || mode === 'scavenge';
const art = name => assetUrl('art/scavenge/' + name);
const meadowHold = 2;

const bloomPreviews = new WeakMap();
function drawBlooms(root, tables, t) {
    if (!root.isConnected) return;
    const canvas = root.querySelector('[data-blooms]');
    const samples = tables['meadow-blooms'];
    const { width, height, scavenge } = tables['battle-breeze'];
    let rig = bloomPreviews.get(canvas);
    if (!rig) {
        canvas.width = samples.width;
        canvas.height = samples.height;
        const image = new Image();
        image.src = assetUrl(scavenge.atlas);
        rig = { ...bloomRig(samples), image };
        bloomPreviews.set(canvas, rig);
    }
    if (!rig.image.naturalWidth) return;
    const ctx = canvas.getContext('2d');
    const bed = samples.height - samples.top;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(rig.image, 0, 0, canvas.width, bed, 0, samples.top, canvas.width, bed);
    const wind = new BranchWind(scavenge);
    wind.sample(t);
    for (const b of rig.branches) {
        const [u, v, w, h, ox, oy] = rig.cuts[b.tile];
        const a = -wind.angle(b) * Math.PI / 180;
        const c = Math.cos(a), s = Math.sin(a);
        ctx.setTransform(c, s, -s, c, b.x * canvas.width / width, b.y * canvas.height / height);
        ctx.drawImage(rig.image, u, v, w, h, -ox, -oy, w, h);
    }
    ctx.resetTransform();
}

// Preview HTML is serialized before insertion. Populate the actual canvases only
// after connection, including the non-playing snapshot on the theme page.
const lightPreviews = new WeakMap();
customElements.define('reward-light', class extends HTMLElement {
    connectedCallback() {
        const grade = this.dataset.clip;
        const clip = rewardClips[grade];
        const root = this.closest('[data-mode]') ?? this;
        if (!lightPreviews.has(root)) lightPreviews.set(root, new Map());
        const cache = lightPreviews.get(root);
        if (!cache.has(grade)) {
            const motion = new RewardGlow(grade);
            const { pixels, width, height } = motion.brush;
            cache.set(grade, { motion, image: new ImageData(pixels, width, height) });
        }
        this.light = cache.get(grade);
        const place = (w, h) => `position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);
            width:${100*w/224}%;height:${100*h/340}%`;
        this.halo = new Image();
        this.halo.src = art(clip.halo);
        this.halo.style.cssText = place(clip.haloWidth, clip.height);
        this.replaceChildren(this.halo);
        this.layers = Array.from({ length: grade === 'rare' ? 2 : 1 }, (_, i) => {
            const canvas = document.createElement('canvas');
            canvas.width = this.light.image.width;
            canvas.height = this.light.image.height;
            canvas.style.cssText = place(clip.width, clip.detailHeight);
            if (i) canvas.style.transform += ' rotate(180deg)';
            this.append(canvas);
            return canvas.getContext('2d');
        });
        this.index = -1;
        this.sample(Number(this.dataset.time ?? 0));
    }
    sample(t) {
        const { motion, image } = this.light;
        motion.sample(t);
        if (this.index === motion.index) return;
        this.index = motion.index;
        this.halo.style.opacity = motion.alpha / 255;
        for (const ctx of this.layers) ctx.putImageData(image, 0, 0);
    }
});

function sheet(id) {
    const clip = rewardClips[id];
    if (!clip) return '';
    if (clip.halo) return `<reward-light data-clip="${id}" style="position:absolute;inset:0;
        pointer-events:none;z-index:${id === 'rare' ? 1 : -1}"></reward-light>`;
    const { name, columns, frames, width: w, height: h } = clip;
    const sx = clip.raster ? clip.raster.cellWidth / clip.raster.width : 1;
    const sy = clip.raster ? clip.raster.cellHeight / clip.raster.height : 1;
    return `<div data-clip="${id}" style="position:absolute;pointer-events:none;left:50%;top:50%;
        transform:translate(-50%,-50%);width:${100*w*sx/224}%;height:${100*h*sy/340}%;
        background-image:url('${art(name)}');background-size:${columns*100}% ${Math.ceil(frames/columns)*100}%;
        z-index:-1"></div>`;
}

function frame(node, t) {
    const id = node.dataset.clip;
    if (rewardClips[id].halo) {
        if (node.isConnected) node.sample(t);
        else node.dataset.time = t;
        return;
    }
    const { columns, frames } = rewardClips[id], index = clipIndex(id, t);
    node.style.backgroundPosition = `${100 * (index % columns) / (columns - 1)}% ${100 * Math.floor(index / columns) / (Math.ceil(frames / columns) - 1)}%`;
}

function lootPreview(tables, mode, offers, supply) {
    const s = tables.motion.victory;
    const colors = tables.theme.layers.Victory,
        words = tables.texts.groups.Victory;
    const entries = mode === 'list' && offers.length ? [words.cards] : [];
    if (supply) entries.push(words.supplies);
    const layout = lootLayout(entries.length, s);
    const { scale, x, y, next } = boardLayout(width, height);
    const image = (id, w, h) => `<image href="${art(rewardImages[id])}" x="${-w/2-board.pad}" y="${-h/2-board.pad}"
        width="${w+2*board.pad}" height="${h+2*board.pad}"/>`;
    return `<svg viewBox="-704 -440 1408 880" style="position:absolute;inset:0;width:100%;height:100%;font-weight:bold" dominant-baseline="central" fill="${colors.title}">
        <g data-list><g transform="scale(${scale})">
        ${image('panel', board.width, board.height)}
        <text y="-300" text-anchor="middle" font-size="47" fill="${colors.line}">${esc(mode === 'scavenge' ? words.scavenge : words.loot)}</text>
        ${entries.map((name, i) => `<g data-list-row transform="translate(0 ${-layout.rows[i]})">
            <g data-bar>${image('row', lootRow.width, lootRow.height)}</g>
            <text x="${lootRow.nameX}" font-size="33" fill="${colors.ink}">${esc(name)}</text>
        </g>`).join('')}</g>
        <g transform="translate(${x} ${-y}) scale(${next})">${image('proceed', board.nextWidth, board.nextHeight)}
        <text text-anchor="middle" x="-4" fill="${colors.ink}" font-size="35">${esc(words.continue)}</text></g>
        </g></svg>`;
}
function drawLoot(root, s, pose, t) {
    const list = root.querySelector('[data-list]');
    list.style.opacity = pose.opacity;
    const start = Math.max(0.55, s.listIntro),
        over = t >= start && t < start + 0.8;
    const f = lootFocus(
        over ? 0 : t >= start + 0.8 ? 1 : 0,
        over,
        Math.max(0, t - start - (over ? 0 : 0.8)),
        s
    );
    const bar = list.querySelector('[data-bar]');
    if (bar) {
        bar.style.filter = `brightness(${1 + .11 * f.mix})`;
        bar.setAttribute('transform', `scale(${1 + .25 * (f.iconScale - 1)})`);
    }
    return start + 1.4;
}

export function victoryStage(tables, mode = 'picker', id = 'victory-demo') {
    const supplies = tables.cards.cards.filter((c) => c.role === 'supply');
    const offers = mode === 'supply' ? ['rare', 'scarce', 'red'].map((grade, i) =>
        supplies.find(c => c.rarity === grade) ?? supplies[i]).filter(Boolean) : professionCards().slice(0, 3);
    if (!offers.length) return note(mode === 'supply' ? '暂无物资卡。' : '当前职业没有战斗牌。');
    const scene = tables['battle-breeze'].scenes.surface;
    const planes = [...scene.planes, ...scene.still]
        .reverse()
        .map((key) => 'url("' + assetUrl(key) + '")')
        .join(',');
    const colors = tables.theme.layers.Victory,
        words = tables.texts.groups.Victory;
    const button = tables.theme.button.variants.secondary;
    const list = isList(mode);
    const root = document.createElement('div');
    root.id = id;
    root.dataset.mode = mode;
    root.style.cssText =
        'position:relative;container-type:inline-size;overflow:hidden;width:100%;aspect-ratio:1.6;font-family:var(--serif);text-align:center;color:' +
        colors.title;
    root.innerHTML = `
   <div data-world style="position:absolute;inset:-2%;background-size:cover;background-position:center">
       ${mode === 'scavenge' ? '<canvas data-blooms style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover"></canvas>' : ''}
   </div>
   ${mode === 'scavenge' ? `<div style="position:absolute;left:69%;top:69%;width:4.8%;aspect-ratio:224/340;transform:translate(-50%,-50%)">${sheet('pack')}</div>` : ''}
   <div data-shade style="position:absolute;inset:0;background:${colors.veil}"></div>
   <div data-heading ${list ? 'hidden' : ''} style="position:absolute;width:100%;font-weight:bold;transform:translateY(-50%)">${esc(words.title)}</div>
   ${
       list
           ? lootPreview(tables, mode, offers, supplies[0])
           : offers
                 .map(
                     (c) =>
                         '<div data-offer style="position:absolute;width:19.89%;transform-origin:center">' +
                         sheet(c.rarity) + face(c, { foil: mode === 'supply' && c.rarity === 'red' }) +
                         '</div>'
                 )
                 .join('') +
             `<div data-foot style="position:absolute;left:50%;transform:translate(-50%,-50%);font-size:1.42cqw;
             width:${100 * skipButton.width / width}%;line-height:${100 * skipButton.height / width}cqw;
             border:1px solid ${button.line};color:${button.text};background:${button.fill}">${esc(words.skip)}</div>`
   }
 `;
    root.querySelector('[data-world]').style.backgroundImage = mode === 'scavenge'
        ? `url("${art(rewardImages.meadow)}")` : planes;
    draw(root, tables, mode, id === 'loot-theme' ? 1 : 10);
    return root.outerHTML;
}
function draw(root, tables, mode, t) {
    const s = tables.motion.victory;
    const entries = Array.from(root.querySelectorAll('[data-offer]'));
    const n = entries.length,
        layout = victoryLayout(width, height, n, s);
    const list = isList(mode),
        title = root.querySelector('[data-heading]');
    const u = easeOut(t / s.titleTime);
    const opening = mode === 'scavenge' ? meadowHold + rewardClips.pack.duration : 0;
    const age = Math.max(0, t - opening);
    if (mode === 'scavenge') drawBlooms(root, tables, t);
    root.querySelectorAll('[data-clip]').forEach(node => frame(node, opening ? Math.max(0, t - meadowHold) : t));
    title.style.top = 50 - (100 * (layout.top - 70 * (1 - u))) / height + '%';
    title.style.fontSize = (s.titleSize * (list ? 0.84 : 1) * 100) / width + 'cqw';
    title.style.opacity = fade(t / 0.25);
    root.querySelector('[data-world]').style.filter =
        'blur(' + (s.blur * fade(age / s.focusTime) * 100) / width + 'cqw)';
    if (list) {
        const pose = lootPose(age, s);
        root.querySelector('[data-shade]').style.opacity = pose.shade;
        return drawLoot(root, s, pose, age) + opening;
    }
    root.querySelector('[data-shade]').style.opacity = s.veil * (0.25 + 0.75 * easeOut(t / 0.5));
    root.querySelector('[data-foot]').style.top = 50 - (layout.foot * 100) / height + '%';
    const first = mode !== 'supply';
    const start = (first ? s.delay + s.intro : s.next) + (n - 1) * s.stagger;
    const emphasis = advanceHighlight(0, 1, Math.max(0, t - start), s);
    entries.forEach((node, i) => {
        const focus = i === Math.floor(n / 2);
        const hover = mode === 'hover' ? emphasis : 0;
        const dim = focus ? 0 : hover * (1 - s.others);
        const pose = cardPose(i, n, layout, t, first, focus ? hover : 0, dim, s);
        node.style.left = 50 + (100 * pose.x) / width + '%';
        node.style.top = 50 - (100 * pose.y) / height + '%';
        const tilt = node.querySelector('supply-foil') ? ` perspective(54cqw) rotateY(${9.35 * Math.sin(t * Math.PI / 4)}deg)` : '';
        node.style.transform = 'translate(-50%,-50%) scale(' + pose.scale + ')' + tilt;
        node.style.opacity = pose.opacity;
    });
    return Math.max(s.titleTime, s.focusTime, start + 1, mode === 'supply' ? 8 : 0);
}
export function victoryPreviewFrame(preview, tables, mode, t) {
    let root = preview.querySelector('#victory-demo');
    if (!root) return 0;
    if (root.dataset.mode !== mode) {
        root.outerHTML = victoryStage(tables, mode);
        root = preview.querySelector('#victory-demo');
    }
    return draw(root, tables, mode, t);
}
