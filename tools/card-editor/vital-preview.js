import { esc } from './forms.js';
import { crop } from './terrace.js';
import { hitSpacing, shieldShards, vitalFrame } from '/shared/vital-timeline.js';

// A timing study, not a combat simulator. The SVG uses the same atlas and the game's curves.
export function vitalStage(tables) {
    const hud = tables['battle-hud'],
        w = hud.vitals.barWidth;
    const tile = (name, x, y, width, height) =>
        crop(
            hud.resource,
            hud.frames[name].map((n) => n * hud.density),
            '',
            `x="${x}" y="${y}" width="${width}" height="${height}"`
        );
    const shield = w / 2 - hud.vitals.defenseOffset;
    const tone = tables.theme.layers.BattleControls;
    return `<svg viewBox="-44 -72 ${w + 68} 144" id="hit-vitals" role="img" aria-label="生命条与护甲碎裂节奏" style="width:94%;max-width:580px">
      <defs><clipPath id="hit-mask"><rect id="hit-size" x="0" y="-5" width="${w}" height="10"/></clipPath></defs>
      <g id="hit-body">
         <text x="0" y="-13" fill="${esc(tone.vitalName)}" font-size="12" id="hit-count">受击示意</text>
         <text x="${w}" y="-13" text-anchor="end" fill="${esc(tone.vitalNumber)}" font-size="14" font-weight="bold" id="hit-life">100%</text>
         ${tile('meter', -14, -12, w + 28, 24)}
         <g clip-path="url(#hit-mask)">${tile('blood', 0, -4, w, 8)}</g>
         <rect id="hit-trail" y="-2.7" height="5.4" width="0" fill="${esc(tone.vitalTrail)}"/>
         <g transform="translate(${shield},-9)">
            <g id="hit-shield">${tile('armor', -22, -22, 44, 44)}</g>
            <g id="hit-fragments" transform="scale(1,-1)"></g>
         </g>
      </g></svg>`;
}
export function vitalPreviewFrame(host, tables, count, t) {
    const timing = tables.motion.vitals,
        style = tables.theme.layers.BattleControls;
    const gap = hitSpacing(count, timing),
        width = tables['battle-hud'].vitals.barWidth;
    const age = t - 0.26;
    const duration =
        0.26 +
        Math.max(
            timing.shatterTime,
            (count - 1) * gap + Math.max(timing.recoilTime, timing.trailHold + timing.trailTime)
        );
    if (age < 0) return duration;
    const index = Math.min(count - 1, Math.floor(age / gap));
    const remaining = (step) => width * (1 - (0.75 * (step + 1)) / count);
    let edge = width;
    for (let j = 0; j < index; j++) edge = vitalFrame(edge, remaining(j), gap, false, timing).edge;
    const current = remaining(index);
    const frame = vitalFrame(edge, current, age - index * gap, index === count - 1, timing);
    const find = (id) => host.querySelector('#hit-' + id);
    find('count').textContent = '第 ' + (index + 1) + ' 击';
    find('life').textContent = Math.round((current / width) * 100) + '%';
    find('size').setAttribute('width', current);
    find('body').setAttribute(
        'transform',
        'translate(' + 0.64 * frame.recoil + ' ' + frame.recoil + ')'
    );
    const trail = find('trail');
    trail.setAttribute('x', current);
    trail.setAttribute('width', Math.max(0, frame.edge - current));
    trail.style.fill =
        'color-mix(in srgb,' +
        style.vitalFlash +
        ' ' +
        100 * frame.flash +
        '%,' +
        style.vitalTrail +
        ')';
    trail.style.opacity = 0.86 + 0.14 * frame.flash;
    find('shield').style.display = 'none';
    find('fragments').innerHTML = shieldShards(age, timing)
        .map(
            (part) =>
                `<polygon fill="${part.tint}" fill-opacity="${part.alpha / 255}" points="${part.points.map((p) => p.join(',')).join(' ')}"/>`
        )
        .join('');
    return duration;
}
