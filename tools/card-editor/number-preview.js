import { esc } from './forms.js';
import { damageFont, numberFrame, numberPose } from '/shared/damage-number-motion.js';
import { hitSpacing } from '/shared/vital-timeline.js';

// Illustrative contacts only. Motion, type, palette and wording come from the active draft.
function sample(tables, mode, time) {
    const { numbers: settings, vitals } = tables.motion;
    const palette = tables.theme.layers.BattleControls;
    const words = tables.texts.groups.GameDirector;
    const gap = hitSpacing(2, vitals);
    const values = { single: [6], double: [4, 6], rush: [4, 6, 7], guard: [0] }[mode];
    const lanes = [];
    let svg = '';
    for (const [index, loss] of values.entries()) {
        const follow = index === 2;
        const at = mode === 'rush' ? (follow ? gap * 0.6 : 0) : index * gap;
        const age = time - at;
        if (age < 0 || age >= settings.life) continue;
        const pose = numberPose(
            {
                slot: loss ? 0 : -1,
                index: follow ? 0 : index,
                count: follow ? 1 : Math.min(2, values.length),
                absorbed: values.length > 1 && !index ? 2 : 0,
                guard: 0,
                loss,
            },
            lanes,
            settings
        );
        lanes.push(pose.lane);
        const f = numberFrame(pose, age, settings);
        const text = loss ? words.hitLoss.replace('{0}', String(loss)) : words.blocked;
        const x = Math.max(-240 + settings.margin, Math.min(240 - settings.margin, f.x));
        svg += `<text opacity="${f.opacity / 255}" transform="translate(${x} ${-f.y}) scale(${f.scale})"
            font-size="${pose.size}" stroke-width="${settings.ink * 2}" stroke="${esc(palette.vitalHitInk)}"
            stroke-linejoin="round" paint-order="stroke" fill="${esc(palette[pose.color])}">${esc(text)}</text>`;
    }
    return svg;
}

export function numberStage(tables) {
    const gap = hitSpacing(2, tables.motion.vitals);
    return `<svg viewBox="-240 -230 480 360" id="damage-stage" role="img" aria-label="伤害数字错位停留"
         style="width:100%;max-width:600px;height:100%;max-height:380px">
         <g id="damage-floats" font-family="${esc(damageFont)}" font-weight="bold" text-anchor="middle" dominant-baseline="central">
             ${sample(tables, 'double', gap + 0.025)}
         </g>
    </svg>`;
}

export function numberPreviewFrame(host, tables, mode, time) {
    const group = host.querySelector('#damage-floats');
    if (!group) return 0;
    const t = time - 0.12;
    group.innerHTML = sample(tables, mode, t);
    return 0.12 + hitSpacing(2, tables.motion.vitals) + tables.motion.numbers.life;
}
