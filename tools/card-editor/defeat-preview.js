import { pileLayout, defeatCardPose, reveal } from '/shared/defeat-motion.js';
import { face } from './faces.js';
import { assetUrl } from './terrace.js';
import { esc, note } from './forms.js';
import { renderText } from '/shared/rule-text.js';

const width = 1280;
export function defeatStage(tables, mode = 'full') {
    const cards = tables.cards.cards.filter((c) => c.role === 'supply');
    if (!cards.length) return note('当前草稿没有物资卡。');
    const words = tables.texts.groups.Defeat,
        colors = tables.theme.layers.Defeat;
    const scene = tables['battle-breeze'].scenes.surface;
    const planes = [...scene.planes, ...scene.still]
        .reverse()
        .map((key) => 'url(' + assetUrl(key) + ')')
        .join(',');
    const data = tables.limits.inventory;
    const group = (side, count) => {
        if (!count) return '';
        const layout = pileLayout(side, count, mode !== 'single');
        const title = words[side] + '　' + renderText(words.count, {}, [count]);
        return `<div data-defeat-side="${side}" data-count="${count}" style="position:absolute;left:${50 + (layout.x * 100) / width}%;top:50%;width:0">
        <div style="position:absolute;width:26cqw;transform:translate(-50%,-12.2cqw);color:${colors[side]};font-size:1.7cqw">${esc(title)}</div>
        ${Array.from({ length: layout.faces }, (_, i) => '<div data-print style="position:absolute;width:21.875cqw">' + face(cards[(i + Number(side === 'lost')) % cards.length]) + '</div>').join('')}
     </div>`;
    };
    const small = mode === 'small',
        single = mode === 'single';
    const root = document.createElement('div');
    root.id = 'defeat-demo';
    root.dataset.mode = mode;
    root.style.cssText =
        'width:100%;position:relative;overflow:hidden;container-type:inline-size;aspect-ratio:1280/820;color:' +
        colors.ink +
        ';font-family:var(--serif);text-align:center;font-weight:600';
    root.innerHTML = `
 <div data-world style="inset:-3%;position:absolute;background-size:cover;background-position:center;background-image:${planes}"></div>
 <div data-veil style="position:absolute;inset:0;background:${colors.veil}"></div>
 <div data-title style="position:absolute;top:16%;width:100%;font-size:3.6cqw;letter-spacing:.2em;color:${colors.title}">${esc(words.title)}</div>
 ${single ? '' : '<div style="position:absolute;top:28%;bottom:28%;left:50%;width:1px;background:linear-gradient(transparent,' + colors.line + ',transparent)"></div>'}
 ${group('kept', single ? 0 : small ? 1 : data.safeBoxCapacity)}${group('lost', small ? 2 : data.bagCapacity)}
 <div style="position:absolute;width:100%;bottom:17%;font-size:1.55cqw;color:${colors.kept}">${esc(words.camp)}　›</div>`;
    draw(root, tables.motion.defeat, 10);
    return root.outerHTML;
}
function draw(root, s, t) {
    const fade = reveal(t / s.enter);
    root.querySelector('[data-veil]').style.opacity = fade * s.veil;
    root.querySelector('[data-title]').style.opacity = fade;
    root.querySelector('[data-world]').style.filter =
        'blur(' + (s.blur * reveal(t / s.focusTime) * 100) / width + 'cqw)';
    root.querySelectorAll('[data-defeat-side]').forEach((el) => {
        const layout = pileLayout(
            el.dataset.defeatSide,
            Number(el.dataset.count),
            root.dataset.mode !== 'single'
        );
        el.querySelectorAll('[data-print]').forEach((card, i) => {
            const pose = defeatCardPose(layout, i, t, 0, s);
            card.style.transform =
                'translate(-50%, -50%) translate(' +
                (pose.x * 100) / width +
                'cqw,' +
                (-pose.y * 100) / width +
                'cqw) rotate(' +
                -pose.angle +
                'deg) scale(' +
                pose.scale +
                ')';
            card.style.opacity = pose.alpha;
            card.style.filter = 'brightness(' + (1-pose.dim) + ')';
        });
    });
    return Math.max(2, s.enter + 1);
}
export function defeatPreviewFrame(preview, tables, mode, t) {
    let root = preview.querySelector('#defeat-demo');
    if (!root) return 0;
    if (mode !== root.dataset.mode) {
        root.outerHTML = defeatStage(tables, mode);
        root = preview.querySelector('#defeat-demo');
    }
    return draw(root, tables.motion.defeat, t);
}
