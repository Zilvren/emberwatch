import { crop } from './terrace.js';
import { esc } from './forms.js';
import { StrikeSequence, strikeSize, drawStrike } from '/shared/strike-motion.js';

function measurements(tables) {
    const atlas = tables['actor-atlases'];
    const tile = atlas.tiles.s04 ?? Object.values(atlas.tiles)[0];
    const width = 207,
        height = (width * tile[4]) / tile[3];
    return { width, height, tile, size: strikeSize(width, height, tables.motion.strike) };
}

function paint(tables, paths, t, interval) {
    const cfg = tables.motion.strike,
        palette = tables.theme.layers.BattleControls;
    const { size, width, height } = measurements(tables);
    return paths
        .map((path, index) => {
            const age = t - index * interval;
            if (age < 0 || age >= cfg.life) return '';
            const x = -width * 0.07 + size * path.x,
                y = height * 0.02 - size * path.y;
            const facets = [];
            drawStrike(age, size, cfg, (tone, alpha, front, back, r) => {
                const mid = (front + back) / 2;
                facets.push(
                    `<polygon points="${back},0 ${mid},${-r} ${front},0 ${mid},${r}" fill="${esc(palette[tone])}" opacity="${alpha}"/>`
                );
            });
            return `<g data-cut="${index + 1}" transform="translate(${x} ${y}) rotate(${-path.angle})">${facets.join('')}</g>`;
        })
        .join('');
}

export function strikeStage(tables) {
    const { width, height, tile } = measurements(tables),
        settings = tables.motion.strike;
    const art = crop(
        tables['actor-atlases'].directory + '/' + tile[0],
        tile.slice(1),
        '',
        `x="${-width / 2}" y="${-height / 2}" width="${width}" height="${height}"`
    );
    const pose = new StrikeSequence().next(0, settings);
    return `<svg id="strike-stage" role="img" aria-label="打击刀光与落点示意" viewBox="-192 -162 384 324" style="width:100%;height:100%;max-height:380px">${art}<g id="strike-strokes">${paint(tables, [pose], settings.reach, 0)}</g></svg>`;
}

export function strikePreviewFrame(host, tables, mode, time) {
    const group = host.querySelector('#strike-strokes');
    if (!group) return 0;
    const seq = new StrikeSequence(),
        settings = tables.motion.strike;
    const paths = Array.from({ length: mode === 'single' ? 1 : 6 }, () => seq.next(0, settings));
    const rate = mode === 'inspect' ? 0.25 : 1,
        gap = Math.max(settings.life + 0.035, 0.27);
    group.innerHTML = paint(tables, paths, (time - 0.08) * rate, gap);
    return 0.08 + ((paths.length - 1) * gap + settings.life) / rate;
}
