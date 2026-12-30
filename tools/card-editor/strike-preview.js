import { crop } from './terrace.js';
import { esc } from './forms.js';
import { StrikeSequence, strikeSize } from '/shared/strike-motion.js';
import { drawBlade } from '/shared/breakthrough-motion.js';
import { seriesBlade, seriesPart, seriesPath, seriesSpacing } from '/shared/strike-series.js';

function measurements(tables) {
    const atlas = tables['actor-atlases'];
    const tile = atlas.tiles.s04 ?? Object.values(atlas.tiles)[0];
    const width = 207,
        height = (width * tile[4]) / tile[3];
    return { width, height, tile, size: strikeSize(width, height, tables.motion.strike) };
}

function cuts(tables, count, series = false) {
    const { strike, breakthrough } = tables.motion;
    const seq = new StrikeSequence();
    const gap = seriesSpacing(count, breakthrough, tables.motion.vitals.comboLimit);
    return Array.from({ length: count }, (_, index) => {
        const part = series ? seriesPart(index, count) : undefined;
        const beat = series ? { index, count, gap, grouped: false } : undefined;
        return {
            path: seq.next(0, strike, part ? (p) => seriesPath(p, part, beat) : undefined),
            blade: seriesBlade(strike, breakthrough, part, beat),
        };
    });
}
function paint(tables, paths, t, interval) {
    const palette = tables.theme.layers.BattleControls;
    const { size, width, height } = measurements(tables);
    return paths
        .map(({ path, blade }, index) => {
            const age = t - index * interval;
            if (age < 0) return '';
            const x = -width * 0.07 + size * path.x,
                y = height * 0.02 - size * path.y;
            const facets = [];
            drawBlade(
                age,
                size,
                blade,
                (tone, alpha, front, back, r) => {
                    const mid = (front + back) / 2;
                    facets.push(
                        `<polygon points="${back},0 ${mid},${-r} ${front},0 ${mid},${r}" fill="${esc(palette[tone])}" opacity="${alpha}"/>`
                    );
                },
                interval
            );
            if (!facets.length) return '';
            return `<g data-cut="${index + 1}" transform="translate(${x} ${y}) rotate(${-path.angle})">${facets.join('')}</g>`;
        })
        .join('');
}

export function strikeStage(tables, double = false) {
    const { width, height, tile } = measurements(tables),
        settings = tables.motion.strike;
    const art = crop(
        tables['actor-atlases'].directory + '/' + tile[0],
        tile.slice(1),
        '',
        `x="${-width / 2}" y="${-height / 2}" width="${width}" height="${height}"`
    );
    const paths = cuts(tables, double ? 2 : 1, double);
    const gap = tables.motion.breakthrough.gap;
    const at = double
        ? gap + Math.min(paths[1].blade.cut.reach, tables.motion.breakthrough.crossing * 0.75)
        : settings.reach;
    return `<svg id="strike-stage" role="img" aria-label="${double ? '破局双斩' : '打击刀光'}与落点示意" viewBox="-192 -162 384 324" style="width:100%;height:100%;max-height:380px">${art}<g id="strike-strokes">${paint(tables, paths, at, gap)}</g></svg>`;
}

export function strikePreviewFrame(host, tables, mode, time, double = false) {
    const group = host.querySelector('#strike-strokes');
    if (!group) return 0;
    const { strike: settings, breakthrough } = tables.motion;
    const count = double ? Number(mode) || 2 : mode === 'single' ? 1 : 6;
    const paths = cuts(tables, count, double);
    const rate = mode === 'inspect' ? 0.25 : 1,
        gap = double
            ? seriesSpacing(count, breakthrough, tables.motion.vitals.comboLimit)
            : Math.max(settings.life + 0.035, 0.27);
    group.innerHTML = paint(tables, paths, (time - 0.08) * rate, gap);
    const tail = double
        ? Math.max(breakthrough.crossing * 2.25, paths[count - 1].blade.cut.life)
        : settings.life;
    return 0.08 + ((paths.length - 1) * gap + tail) / rate;
}
