import { esc } from './forms.js';
import { crop } from './terrace.js';
import { arrangeStatuses, statusPose, statusShift, statusExit, tornTicketFrames, wagerTearPose,
    chipDuration, chipGainPose, chipReadout, queueChips } from '/shared/status-motion.js';
import { tiles } from '/shared/magician-readout.js';

// Real C2 artwork and runtime curves, isolated demonstration amounts.
const weak = { icon: 'weak', amount: 1 },
    shield = { icon: 'vulnerable', amount: 4 },
    power = { icon: 'strength', amount: 2 };
const group = [weak, shield, power];
function lostTicket(tables, age) {
    const { magician, vitals } = tables['battle-hud'];
    const timing = tables.motion.status;
    const pose = wagerTearPose(Math.max(0, age - .32), timing);
    const rest = { x:0, y:0, scale:1, angle:0, shade:0, alpha:1 };
    const position = p => `translate(${p.x} ${-p.y}) rotate(${-p.angle}) scale(${p.scale})`;
    const cell = magician.cellSize, side = cell * magician.density;
    const tile = (index,p) => {
        if (!p || p.alpha <= 0) return '';
        const bounds = [index % magician.columns * side, Math.floor(index / magician.columns) * side, side, side];
        return `<g transform="${position(p)}" opacity="${p.alpha}" style="filter:grayscale(${p.shade > .54 ? 1 : 0}) brightness(${1-.32*p.shade})">${crop(
            magician.resource, bounds, '', `x="${-cell/2}" y="${-cell/2}" width="${cell}" height="${cell}"`
        )}</g>`;
    };
    const digit = (value,p) => `<text transform="translate(20 0) ${position(p)}" font-size="18" font-family="Cambria,Georgia,serif" text-anchor="middle" dominant-baseline="central" stroke-width="2" paint-order="stroke" font-weight="bold" opacity="${p.alpha}">${value}</text>`;
    const i = magician.badges.indexOf('♠♥');
    const [a,b] = tornTicketFrames(i,magician.badges);
    const pot = tile(tiles.badges + magician.badges.indexOf('chips'),rest) + digit(8,rest);
    const stake = tile(tiles.badges+i,pose.whole) + tile(a,pose.top) + tile(b,pose.bottom) + digit(5,pose.digit);
    return {
        body: `<g transform="translate(14 0)">${pot}</g><g data-effect="stake" transform="translate(${14+vitals.statusGap} 0)">${stake}</g>`,
        end: .32 + timing.tearDuration + .22,
    };
}
function chipReceipt(tables, mode, age) {
    const {magician} = tables['battle-hud'];
    const t = tables.motion.status;
    const count = mode === 'chip-one' ? 1 : mode === 'chip-many' ? 8 : 2;
    const rate = mode === 'chip-slow' ? .35 : 1;
    const time = (age - .27) * rate;
    const income = queueChips(undefined, 0, count, 6 + count, false, t);
    const pose = chipGainPose(time, income, t);
    const value = chipReadout(income, time, t);
    const side = magician.cellSize, pixels = side * magician.density;
    const frame = index => crop(magician.resource,
        [index % magician.columns * pixels, Math.floor(index / magician.columns) * pixels, pixels, pixels],
        '', `x="${-side/2}" y="${-side/2}" width="${side}" height="${side}"`);
    const drops = (pose?.drops ?? []).map(d => `<g data-chip-drop opacity="${d.opacity/255}"
        transform="translate(${d.x} ${-d.y}) rotate(${-d.angle}) scale(${d.scale})">${frame(tiles.singleChip)}</g>`).join('');
    const base = pose ?? {scale:1,scaleY:1,lift:0,angle:0,nudge:0,bump:0,digit:1};
    return {
        body: `<g data-effect="chips" transform="translate(14 0)">
            <g transform="translate(0 ${-base.lift}) rotate(${-base.angle}) scale(${base.scale*1.01} ${base.scaleY*1.01})">
                ${frame(tiles.badges+magician.badges.indexOf('chips'))}
            </g>
            <text transform="translate(${(income.to>=10?22:18)+base.nudge} ${-base.bump}) scale(${base.digit})"
                font-family="Cambria,Georgia,serif" font-size="${income.to>=10?16:18}" text-anchor="middle"
                dominant-baseline="central" stroke-width="2" paint-order="stroke" font-weight="bold">${value}</text>
            ${drops}
        </g>`,
        end: .27 + chipDuration(count,t) / rate + .16,
    };
}
function scene(tables, mode, age) {
    if (mode.startsWith('chip-')) return chipReceipt(tables,mode,age);
    if (mode === 'tear') return lostTicket(tables, age);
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
    if (mode.startsWith('chip-')) {
        const width = tables['battle-hud'].vitals.barWidth + 70;
        target.ownerSVGElement.setAttribute('viewBox',`-35 -90 ${width} 160`);
    }
    const { body, end } = scene(tables, mode, time);
    target.innerHTML = body;
    target.dataset.playing = mode;
    return end;
}
