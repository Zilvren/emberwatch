import { esc, note } from './forms.js';
import { assetUrl, crop } from './terrace.js';
import { face, professionCards } from './faces.js';
import { renderText } from '/shared/rule-text.js';
import {
    lootRow,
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
const isList = (mode) => mode === 'list' || mode === 'single';

function lootPreview(tables, mode, offers, supply) {
    const hud = tables['battle-hud'],
        s = tables.motion.victory;
    const colors = tables.theme.layers.Victory,
        words = tables.texts.groups.Victory;
    const entries = [
        [
            'cards',
            words.cards,
            offers.length === 1 ? offers[0].name : renderText(words.choose, {}, [offers.length]),
        ],
    ];
    if (supply) entries.push(['bag', words.supplies, supply.name]);
    if (mode === 'single' && entries.length > 1) entries.shift();
    const layout = lootLayout(entries.length, s);
    const gradient = (id, tone) =>
        `<linearGradient id="${id}"><stop stop-color="${tone}" stop-opacity="0"/><stop offset=".5" stop-color="${tone}"/><stop offset="1" stop-color="${tone}" stop-opacity="0"/></linearGradient>`;
    const line = (width, y, h, fill, opacity = 1) =>
        `<rect x="${-width / 2}" y="${y}" width="${width}" height="${h}" fill="url(#${fill})" opacity="${opacity}"/>`;
    return `<svg viewBox="-704 -440 1408 880" style="position:absolute;inset:0;width:100%;height:100%;font-weight:bold" dominant-baseline="central" fill="${colors.title}">
        <defs>${gradient('loot-line', colors.divider)}${gradient('loot-tint', colors.rowTint)}</defs>
        <g data-list>
        ${layout.rules.map((r) => line(lootRow.lineWidth, -r.y - 1, 1, 'loot-line', r.alpha / 255)).join('')}
        ${entries
            .map(([icon, name, detail], i) => {
                const glyph = crop(
                    hud.resource,
                    hud.frames[icon].map((n) => n * hud.density),
                    '',
                    `x="${-lootRow.icon / 2}" y="${-lootRow.icon / 2}" width="${lootRow.icon}" height="${lootRow.icon}"`
                );
                return `<g data-list-row transform="translate(0 ${-layout.rows[i]})">
                <g data-tint opacity="0">${line(lootRow.width, -25, 50, 'loot-tint')}</g>
                <g transform="translate(${lootRow.iconX} 0)"><g data-glyph>${glyph}</g></g>
                <text x="${lootRow.nameX}" font-size="22">${esc(name)}</text>
                <text data-detail x="${lootRow.detailX}" font-size="18" fill="${colors.detail}" text-anchor="end">${esc(detail)}</text>
                <text data-arrow x="${lootRow.arrowX}" font-size="23" text-anchor="middle" fill="${colors.line}">›</text>
            </g>`;
            })
            .join('')}
        <text text-anchor="middle" y="${-layout.proceedY}" fill="${colors.line}" font-size="20">${esc(words.continue)} ›</text>
        </g></svg>`;
}
function drawLoot(root, s, colors, pose, t) {
    const list = root.querySelector('[data-list]');
    list.setAttribute('transform', 'translate(0 ' + -pose.listY + ')');
    list.style.opacity = pose.opacity;
    const start = Math.max(0.55, s.listIntro),
        over = t >= start && t < start + 0.8;
    const f = lootFocus(
        over ? 0 : t >= start + 0.8 ? 1 : 0,
        over,
        Math.max(0, t - start - (over ? 0 : 0.8)),
        s
    );
    list.querySelector('[data-tint]').style.opacity = f.mix;
    list.querySelector('[data-glyph]').setAttribute('transform', 'scale(' + f.iconScale + ')');
    list.querySelector('[data-arrow]').setAttribute('x', f.arrowX);
    list.querySelector('[data-detail]').style.fill =
        'color-mix(in srgb, ' +
        colors.detailFocus +
        ' ' +
        f.mix * 100 +
        '%, ' +
        colors.detail +
        ')';
    return start + 1.4;
}

export function victoryStage(tables, mode = 'picker', id = 'victory-demo') {
    const offers = professionCards().slice(0, 3);
    if (!offers.length) return note('当前职业没有战斗牌。');
    const scene = tables['battle-breeze'].scenes.surface;
    const planes = [...scene.planes, ...scene.still]
        .reverse()
        .map((key) => 'url("' + assetUrl(key) + '")')
        .join(',');
    const colors = tables.theme.layers.Victory,
        words = tables.texts.groups.Victory;
    const item = tables.cards.cards.find((c) => c.role === 'supply');
    const list = isList(mode);
    const root = document.createElement('div');
    root.id = id;
    root.dataset.mode = mode;
    root.style.cssText =
        'position:relative;container-type:inline-size;overflow:hidden;width:100%;aspect-ratio:1.6;font-family:var(--serif);text-align:center;color:' +
        colors.title;
    root.innerHTML = `
   <div data-world style="position:absolute;inset:-2%;background-size:cover;background-position:center"></div>
   <div data-shade style="position:absolute;inset:0;background:${colors.veil}"></div>
   <div data-heading style="position:absolute;width:100%;letter-spacing:.2em;font-weight:bold;transform:translateY(-50%)">${esc(list ? words.loot : words.title)}</div>
   ${
       list
           ? lootPreview(tables, mode, offers, item)
           : offers
                 .map(
                     (c) =>
                         '<div data-offer style="position:absolute;width:19.89%;transform-origin:center">' +
                         face(c) +
                         '</div>'
                 )
                 .join('') +
             `<div data-foot style="position:absolute;width:100%;font-size:1.42cqw;transform:translateY(-50%)">
      <span style="display:inline-block;width:11.2%;line-height:2.98cqw;border:1px solid ${colors.rim};color:${mode === 'chosen' ? colors.ink : colors.muted};background:${mode === 'chosen' ? colors.button : colors.disabled}">${esc(mode === 'chosen' ? words.deck : words.take)}</span>
      <span style="position:absolute;left:73%;line-height:3cqw;color:${colors.skip}">${esc(words.skip)}</span></div>`
   }
 `;
    root.querySelector('[data-world]').style.backgroundImage = planes;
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
    const pose = list ? lootPose(t, s) : null;
    title.style.top = 50 - (100 * (pose ? pose.titleY : layout.top - 70 * (1 - u))) / height + '%';
    title.style.fontSize = (s.titleSize * (list ? 0.84 : 1) * 100) / width + 'cqw';
    title.style.opacity = fade(t / 0.25);
    root.querySelector('[data-world]').style.filter =
        'blur(' + (s.blur * fade(t / s.focusTime) * 100) / width + 'cqw)';
    root.querySelector('[data-shade]').style.opacity = s.veil * (0.25 + 0.75 * easeOut(t / 0.5));
    if (list) return drawLoot(root, s, tables.theme.layers.Victory, pose, t);
    root.querySelector('[data-foot]').style.top = 50 - (layout.foot * 100) / height + '%';
    const start = s.delay + s.intro + (n - 1) * s.stagger;
    const emphasis = advanceHighlight(0, 1, Math.max(0, t - start), s);
    entries.forEach((node, i) => {
        const focus = i === Math.floor(n / 2),
            on = mode === 'hover',
            chosen = mode === 'chosen';
        const dim = focus ? 0 : emphasis * (on ? 1 - s.others : chosen ? 1 - s.unselected : 0);
        const pose = cardPose(
            i,
            n,
            layout,
            t,
            mode !== 'chosen',
            chosen && focus ? emphasis : 0,
            on && focus ? emphasis : 0,
            dim,
            s
        );
        node.style.left = 50 + (100 * pose.x) / width + '%';
        node.style.top = 50 - (100 * pose.y) / height + '%';
        node.style.transform = 'translate(-50%,-50%) scale(' + pose.scale + ')';
        node.style.opacity = pose.opacity;
    });
    return Math.max(s.titleTime, s.focusTime, start + 1);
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
