import { esc } from './forms.js';
import { crop } from './terrace.js';
import { healingFrame } from '/shared/healing-motion.js';

// Use the draft card values, including the restore cap. No sampled hand is written to gameplay data.
function samples(tables, mode) {
    const amounts = tables.cards.cards.filter((c) => c.effect?.type === 'heal' && c.effect.amount > 0).slice(0, 2);
    // Keep both beats of the preview when only one healing card remains in the draft.
    if (amounts.length === 1) amounts.push(amounts[0]);
    const max = tables['suit-expedition'].startingHealth;
    const sum = amounts.reduce((n, c) => n + c.effect.amount, 0);
    const start = Math.max(
        1,
        max - (mode === 'limit' ? (amounts[0]?.effect.amount ?? 0) + 2 : sum + 8)
    );
    const c = tables.motion.healing;
    const gap = mode === 'rush' ? c.arrival * 0.65 : c.duration + 0.28;
    return { start, max, gap, amounts };
}

function draw(host, tables, mode, time) {
    const { start, max, gap, amounts } = samples(tables, mode);
    const c = tables.motion.healing,
        width = tables['battle-hud'].vitals.barWidth;
    let from = start / max,
        hp = start,
        age = -1,
        caption = '等待回复';
    for (const [i, card] of amounts.entries()) {
        const elapsed = time - 0.18 - i * gap;
        if (elapsed < 0 || hp === max) break;
        if (i > 0) from = healingFrame(from, hp / max, width, gap, c)?.range ?? hp / max;
        age = elapsed;
        const restored = Math.min(max - hp, card.effect.amount);
        hp += restored;
        caption = card.name + '　+' + restored;
    }
    const pose = healingFrame(from, hp / max, width, age, c);
    const style = tables.theme.layers.BattleControls;
    const fill = (pose?.range ?? hp / max) * width;
    const get = (id) => host.querySelector('#recovery-' + id);
    get('clip').setAttribute('width', fill);
    get('caption').textContent = caption;
    get('bar').setAttribute('transform', 'scale(1 ' + (pose?.height ?? 1) + ')');
    get('edge').innerHTML = (pose?.layers ?? [])
        .map(
            (l) =>
                `<polygon points="${l.points.map(([x, y]) => x + ',' + -y).join(' ')}" fill="${esc(style[l.tone])}" fill-opacity="${l.alpha}"/>`
        )
        .join('');
    get('value').setAttribute(
        'transform',
        `translate(-5 ${-11 - (pose?.lift ?? 0)}) scale(${pose?.digit ?? 1})`
    );
    get('value').textContent = hp;
    return 0.18 + (amounts.length - 1) * gap + c.duration + 0.18;
}

export function healingStage(tables) {
    const hud = tables['battle-hud'],
        w = hud.vitals.barWidth,
        theme = tables.theme.layers.BattleControls;
    const part = (key, width) => {
        const [, , , h] = hud.frames[key];
        return crop(
            hud.resource,
            hud.frames[key].map((n) => n * hud.density),
            '',
            `x="${-width / 2}" y="${-h / 2}" width="${width}" height="${h}"`
        );
    };
    const host = document.createElement('div');
    host.innerHTML = `<svg viewBox="${-w / 2 - 23} -60 ${w + 46} 115" role="img" aria-label="生命回复与血条轻微舒张" style="width:95%;max-height:360px">
      <defs><clipPath id="recovery-mask"><rect id="recovery-clip" x="${-w / 2}" y="-5" width="0" height="10"/></clipPath></defs>
      ${part('meter', (w * hud.frames.meter[2]) / hud.frames.blood[2])}
      <g id="recovery-bar">
        <g clip-path="url(#recovery-mask)">${part('blood', w)}</g>
        <g id="recovery-edge"></g>
      </g>
      <g font-family="Cambria,Georgia,serif" font-weight="bold" paint-order="stroke" stroke-width="1.4" stroke="${esc(theme.vitalStroke)}">
       <text text-anchor="end" font-size="21" id="recovery-value" fill="${esc(theme.vitalNumber)}"></text>
       <text x="-1" y="-11" font-size="17" fill="${esc(theme.vitalMax)}">/ ${+tables['suit-expedition'].startingHealth}</text>
      </g>
      <text id="recovery-caption" y="27" font-size="9" text-anchor="middle" fill="${esc(theme.vitalMax)}"></text>
    </svg>`;
    draw(
        host,
        tables,
        'sequence',
        0.18 + tables.motion.healing.duration + 0.28 + tables.motion.healing.duration * 0.24
    );
    return host.innerHTML;
}

export function healingPreviewFrame(host, tables, mode, time) {
    if (!host.querySelector('#recovery-bar')) return 0;
    const speed = mode === 'inspect' ? 0.25 : 1;
    return draw(host, tables, mode, time * speed) / speed;
}
