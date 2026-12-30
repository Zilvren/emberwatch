import { crop } from './terrace.js';
import { intentPose, intentGlints, intentReturn } from '/shared/intent-motion.js';

function pose(frame) {
    const pair = [1, -1]
        .map(
            (side) =>
                `<use data-blade="${side}" href="#intent-sword" transform="translate(${side * frame.x} ${-frame.y}) rotate(${-frame.angle * side})"/>`
        )
        .join('');
    const glints = intentGlints(frame)
        .map(
            (shape) =>
                `<polygon points="${shape.map(([x, y]) => x + ',' + -y).join(' ')}" fill="#fff3cc" opacity="${frame.light}"/>`
        )
        .join('');
    return pair + glints;
}

export function intentStage(tables) {
    const hud = tables['battle-hud'];
    const tile = (key) => {
        const rect = hud.frames[key],
            [, , w, h] = rect;
        return crop(
            hud.resource,
            rect.map((v) => v * hud.density),
            '',
            `x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}"`
        );
    };
    const s = tables.motion.intent;
    return `<svg role="img" aria-label="交锋双剑与固定攻击数字" viewBox="-44 -46 126 88" style="width:95%;max-height:350px">
        <defs><g id="intent-sword">${tile('sword')}</g><g id="intent-rest">${tile('swords')}</g></defs>
        <g id="intent-demo"><g id="intent-blades">${pose(intentPose(s.opening, null, s))}</g>
        <text x="40" y="10" fill="#fff0d6" font-family="Cambria,serif" stroke="#151421" stroke-width="3" paint-order="stroke" font-weight="bold" text-anchor="middle" font-size="29">3</text></g>
    </svg>`;
}

export function intentPreviewFrame(host, tables, mode, time) {
    const group = host.querySelector('#intent-demo');
    if (!group) return 0;
    const s = tables.motion.intent,
        speed = mode === 'inspect' ? 1 / 6 : 1;
    const t = time * speed,
        hit = s.opening + s.swing,
        next = hit + s.exit + 0.12;
    const blades = group.querySelector('#intent-blades');
    if (t < next) {
        const frame = intentPose(t, t < hit ? null : t - hit, s);
        group.dataset.phase = t < hit ? 'open' : 'hit';
        group.setAttribute('opacity', frame.opacity);
        blades.innerHTML = pose(frame);
    } else {
        group.dataset.phase = 'return';
        group.setAttribute('opacity', intentReturn(t - next, s));
        blades.innerHTML = '<use href="#intent-rest"/>';
    }
    return (next + s.returnTime + 0.08) / speed;
}
