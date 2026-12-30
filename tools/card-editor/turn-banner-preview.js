import { esc } from './forms.js';
import { renderText } from '/shared/rule-text.js';
import { bannerDuration, bannerFrame, bannerFacets } from '/shared/turn-banner-motion.js';

function title(tables, side, age) {
    const settings = tables.motion.turnBanner,
        colors = tables.theme.layers.TurnBanner;
    const words = tables.texts.groups;
    const letters = Array.from(words.TurnBanner[side]);
    const p = bannerFrame(side, age, letters.length, settings);
    const row = letters
        .map((ch, i) => `<text x="${i * p.pitch - p.half}" y="${-p.lift}">${esc(ch)}</text>`)
        .join('');
    const count =
        side === 'player'
            ? `<text y="${-p.numberY}" fill="${esc(colors.number)}" font-size="${settings.numberSize}">${esc(renderText(words.StatusBarModel.turn, {}, [2]))}</text>`
            : '';
    const line = bannerFacets(p.length)
        .map(
            (f) =>
                `<polygon points="${f.points.map(([x, y]) => x + ',' + -y).join(' ')}" fill="${esc(colors[side + (f.core ? 'Core' : 'Line')])}" fill-opacity="${f.alpha}"/>`
        )
        .join('');
    return `<g transform="translate(0 ${p.top})" opacity="${p.opacity}">
        <g font-family="SimSun,serif" font-weight="bold" text-anchor="middle" dominant-baseline="central"
            fill="${esc(colors[side + 'Ink'])}" font-size="${settings.fontSize}" stroke="${esc(colors.outline)}" stroke-width="2.6" paint-order="stroke" style="filter:drop-shadow(0 2px 4px ${esc(colors.shadow)})">${row}${count}</g>
        <g transform="translate(${p.inset} ${-p.lift})">${line}</g>
        <g transform="translate(${-p.inset} ${-p.lift}) scale(-1 1)">${line}</g>
    </g>`;
}

export function bannerStage(tables) {
    const s = tables.motion.turnBanner;
    return `<svg viewBox="-360 0 720 256" style="width:100%;max-height:320px" role="img" aria-label="回合交替题签">
      <defs><linearGradient id="turn-sky" x2="0" y2="1"><stop stop-color="#061328"/><stop offset="1" stop-color="#295081"/></linearGradient></defs>
      <rect x="-360" width="720" height="256" fill="url(#turn-sky)"/>
      <g id="turn-banner-demo" data-side="player">${title(tables, 'player', s.playerIn + s.playerHold / 2)}</g></svg>`;
}

export function bannerPreviewFrame(host, tables, mode, time) {
    const node = host.querySelector('#turn-banner-demo');
    if (!node) return 0;
    const speed = mode === 'inspect' ? 0.4 : 1;
    const t = time * speed,
        s = tables.motion.turnBanner;
    const both = mode === 'sequence' || mode === 'inspect';
    const next = both ? bannerDuration('enemy', s) + 0.45 : 0;
    const side = mode === 'enemy' || t < next ? 'enemy' : 'player';
    node.dataset.side = side;
    node.innerHTML = title(tables, side, t - (side === 'player' ? next : 0));
    return (next + bannerDuration(mode === 'enemy' ? 'enemy' : 'player', s) + 0.05) / speed;
}
