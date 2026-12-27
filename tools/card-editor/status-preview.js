import { esc } from './forms.js';
import { crop } from './terrace.js';
import { arrangeStatuses, statusPose, statusShift, statusExit } from '/shared/status-motion.js';

// Real C2 artwork and runtime curves, isolated demonstration amounts.
const weak = { icon: 'weak', amount: 1 },
    shield = { icon: 'vulnerable', amount: 4 },
    power = { icon: 'strength', amount: 2 };
const group = [weak, shield, power];
function scene(tables, mode, age) {
    const t = tables.motion.status,
        hud = tables['battle-hud'].vitals;
    const slot = (previous, effects, at, instant = false) =>
        arrangeStatuses(previous, effects, 21, hud.statusGap, at, t, instant);
    let rows = slot([], group, 0, true),
        ghost = '',
        end = 0;
    if (mode === 'row') {
        const change = t.gain + 0.24,
            shift = change + t.stack + 0.24;
        rows = slot([], [{ ...shield, amount: 2 }], 0);
        if (age >= change) rows = slot(rows, [shield], change);
        if (age >= shift) rows = slot(rows, [weak, shield], shift);
        end = shift + t.slide + t.gain;
    } else if (mode === 'use') {
        for (const row of rows) row.usedAt = row.index * (t.trigger + 0.18);
        end = rows[2].usedAt + t.trigger;
    } else if (mode === 'expire') {
        const departure = statusExit(age, t);
        if (age < t.exit)
            ghost = `<use href="#status-weak" transform="translate(14 ${-departure.y}) scale(${departure.scale})" opacity="${departure.opacity / 255}"/>`;
        rows = slot(rows, [{ ...shield, amount: 3 }, power], 0);
        end = Math.max(t.exit * 0.29 + t.slide, t.exit, t.stack);
    }
    const rowArt = rows
        .map((row) => {
            const pose = statusPose(row.icon, row.change, age - row.at, age - row.usedAt, t);
            const pieces =
                pose.split > 0.02
                    ? [-1, 1]
                          .map(
                              (side) =>
                                  `<g transform="translate(${side * pose.split} 0)"><use href="#status-vulnerable" clip-path="url(#status-half-${side})"/></g>`
                          )
                          .join('')
                    : `<use href="#status-${row.icon}"/>`;
            return `<g data-effect="${row.icon}" transform="translate(${row.x + statusShift(row, age, t)} 0)" opacity="${pose.opacity / 255}">
      <g transform="translate(-7 ${-pose.lift}) rotate(${-pose.angle}) scale(${1.01 * pose.scale})">${pieces}</g>
      <text transform="translate(${11 + pose.nudge} ${-pose.bump}) scale(${pose.digit})" font-family="Cambria,Georgia,serif" font-size="18" text-anchor="middle" dominant-baseline="central" stroke-width="2" paint-order="stroke" font-weight="bold">${row.amount}</text>
    </g>`;
        })
        .join('');
    return { body: ghost + rowArt, end };
}
export function statusStage(tables) {
    const hud = tables['battle-hud'],
        theme = tables.theme.layers.BattleControls,
        w = hud.vitals.barWidth;
    const tile = (key, x, y, width, height) =>
        crop(
            hud.resource,
            hud.frames[key].map((n) => n * hud.density),
            '',
            `x="${x}" y="${y}" width="${width}" height="${height}"`
        );
    return `<svg id="status-study" viewBox="-35 -59 ${w + 70} 138" role="img" aria-label="状态变化示意" style="width:94%;max-width:580px">
 <defs>${group.map(({ icon }) => `<g id="status-${icon}">${tile(icon, -22, -22, 44, 44)}</g>`).join('')}
 <clipPath id="status-half--1"><rect x="-22" y="-22" width="22" height="44"/></clipPath>
 <clipPath id="status-half-1"><rect x="0" y="-22" width="22" height="44"/></clipPath></defs>
 <g fill="${esc(theme.vitalName)}" font-size="12"><text y="-14">状态示意</text></g>
 ${tile('meter', -14, -12, w + 28, 24)}${tile('blood', 0, -4, w, 8)}
 <g id="status-effects" transform="translate(0 ${hud.vitals.statusOffset})" fill="${esc(theme.vitalStack)}" stroke="${esc(theme.vitalStroke)}">${scene(tables, 'idle', 0).body}</g></svg>`;
}
export function statusPreviewFrame(host, tables, mode, time) {
    const target = host.querySelector('#status-effects');
    if (!target) return 0;
    const { body, end } = scene(tables, mode, time);
    target.innerHTML = body;
    target.dataset.playing = mode;
    return end;
}
