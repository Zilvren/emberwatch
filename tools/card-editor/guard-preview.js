import { esc } from './forms.js';
import { crop } from './terrace.js';
import { guardFrame, guardPlates } from '/shared/guard-motion.js';
import { shieldShards } from '/shared/vital-timeline.js';

const points = (shape) => shape.map(([x, y]) => x + ',' + -y).join(' ');
function pose(tables, kind, age, amount) {
    const style = tables.theme.layers.BattleControls;
    if (kind === 'break')
        return shieldShards(age, tables.motion.vitals)
            .map(
                (part) =>
                    `<polygon points="${points(part.points)}" fill="${esc(part.tint)}" fill-opacity="${part.alpha / 255}"/>`
            )
            .join('');
    const frame = guardFrame(kind, age, amount, tables.motion.guard);
    const icon = '<use href="#guard-tile"/>';
    const glint = (shape, tone, alpha) =>
        `<polygon points="${points(shape)}" fill="${esc(style[tone])}" fill-opacity="${alpha}"/>`;
    const copies = frame?.pieces
        .map(
            ({ x, y, angle, edge }, i) =>
                `<g data-piece="${i}" transform="translate(${x} ${-y}) rotate(${-angle})" clip-path="url(#guard-cut-${i})">${icon}${glint(guardPlates[i].seam, edge, 0.8)}</g>`
        )
        .join('');
    const gleam = frame?.glints.map((g) => glint(g.shape, g.tone, g.alpha)).join('') ?? '';
    return `<g transform="scale(${frame?.sx ?? 1} ${frame?.sy ?? 1})">${copies || icon}${gleam}</g>
  <text id="guard-value" text-anchor="middle" transform="scale(${frame?.digit ?? 1})" font-family="Cambria,serif" font-size="19" y="7" fill="${esc(style.vitalGuard)}" stroke="${esc(style.vitalStroke)}" stroke-width="2" paint-order="stroke" font-weight="bold">${amount}</text>`;
}

export function guardStage(tables) {
    const hud = tables['battle-hud'];
    const [, , w, h] = hud.frames.guard;
    const tile = crop(
        hud.resource,
        hud.frames.guard.map((x) => x * hud.density),
        '',
        `x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}"`
    );
    const clips = guardPlates
        .map(
            (p, i) =>
                `<clipPath id="guard-cut-${i}"><polygon points="${points(p.mask)}"/></clipPath>`
        )
        .join('');
    return `<svg viewBox="-65 -46 130 92" role="img" aria-label="格挡盾面合拢、叠加与挡伤" style="width:95%; max-height:350px">
  <defs><g id="guard-tile">${tile}</g>${clips}</defs>
  <g id="guard-demo">${pose(tables, 'gain', tables.motion.guard.arrival * 0.58, 5)}</g>
 </svg>`;
}

export function guardPreviewFrame(host, tables, mode, time) {
    const node = host.querySelector('#guard-demo');
    if (!node) return 0;
    const { duration, press } = tables.motion.guard;
    const ordered = [
        ['gain', 0, 5],
        ['stack', duration + 0.24, 10],
        ['absorb', 2 * duration + 0.48, 5],
        ['break', 2 * duration + press + 0.8, 0],
    ];
    const rate = mode === 'inspect' ? 0.35 : 1;
    const phases =
        mode === 'stack' ? [['stack', 0, 10]] : mode === 'absorb' ? [['absorb', 0, 5]] : ordered;
    const t = time * rate;
    const [kind, start, amount] = phases.filter((row) => row[1] <= t).at(-1) ?? phases[0];
    node.dataset.phase = kind;
    node.innerHTML = pose(tables, kind, t - start, amount);
    const [last, at] = phases.at(-1);
    const tail =
        last === 'break' ? tables.motion.vitals.shatterTime : last === 'absorb' ? press : duration;
    return (at + tail + 0.15) / rate;
}
