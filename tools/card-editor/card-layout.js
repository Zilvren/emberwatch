import { work, ui, mutate, put } from './workshop.js';
import { PROFESSIONS, templateLayout } from '/shared/professions.js';
import { dividerLayout } from '/shared/suit-face.js';

export const selectedLayout = () => templateLayout(PROFESSIONS[ui.profession].template);

// Positions are specified from the top left of the 224 × 340 design, just like the native theme.
const x = (n) => (n * 100) / 224 + '%';
const y = (n) => (n * 100) / 340 + '%';
const size = (n) => (n * 100) / 224 + 'cqw';
export function faceVariables({ layout, warriorLayout, card: c, layers }, template) {
    const l =
        templateLayout(template) === 'warriorLayout' ? { ...layout, ...warriorLayout } : layout;
    const p = layers.CardPresentation;
    const supply = layers.SupplyCardFace;
    const band = dividerLayout(l.dividerY, l.gemSize);
    return {
        'demo-title': p.title,
        'demo-ink': c.rules.ink,
        'demo-description': p.description,
        'demo-common': p.common,
        'demo-rare': p.rare,
        'demo-scarce': p.scarce,
        'demo-red': p.red,
        'demo-red-fabric': p.redFabric,
        'supply-title': supply.showNameLabelColor,
        'supply-price': supply.showValueLabelColor,
        'supply-unit': supply.unitColor,
        'supply-diamond': supply.diamondColor,
        'supply-story': supply.showDescriptionColor,
        'supply-title-shift': size(l.titleY - 236),
        'supply-facts-shift': size(l.effectOffset),
        'supply-story-shift': size(l.detailOffset),
        'seal-left': x(l.badgeX - l.costSealWidth / 2),
        'seal-top': y(l.badgeY + l.costSealOffsetY),
        'seal-w': x(l.costSealWidth),
        'seal-text': size(Math.round(l.costSealWidth * 0.5)),
        'mark-left': x(l.badgeX - l.weightWidth / 2),
        'mark-top': y(l.badgeY - l.weightWidth / 2),
        'mark-w': x(l.weightWidth),
        'mark-h': y(l.weightWidth),
        'mark-text': size((l.weightWidth * 27) / 66),
        'cloth-x': x(l.badgeX - l.curtainWidth / 2),
        'cloth-y': y(l.badgeY + l.curtainDrop - l.curtainHeight / 2),
        'cloth-w': x(l.curtainWidth),
        'cloth-h': y(l.curtainHeight),
        'art-top': y(3.4 + l.artOffset + (230 - l.artHeight) / 2),
        'art-height': y(l.artHeight - 21.24),
        'divider-x': x(112 - l.dividerWidth / 2),
        'divider-y': y(band.centerY - band.height / 2),
        'divider-h': y(band.height),
        'divider-w': x(l.dividerWidth),
        'gem-x': x(112 - l.gemSize / 2),
        'gem-y': y(band.relicY - l.gemSize / 2),
        'gem-w': x(l.gemSize),
        'gem-h': y(l.gemSize),
        'title-top': y(l.titleY - c.titleSize * 0.585),
        'face-title-size': size(c.titleSize),
        'long-size': size(c.titleSize * 0.87),
        'type-top': y(l.typeY - c.smallSize * 0.57),
        'type-size': size(c.smallSize),
        'effect-offset': y(l.effectOffset),
        'detail-offset': size(l.detailOffset - l.effectOffset),
        'effect-size': size(c.bodySize),
        'multi-size': size(c.bodySize * 0.91),
        'detail-size': size(c.descriptionSize * 0.94),
        'tight-size': size(c.bodySize * 0.77),
        'card-inset': x(c.padding),
    };
}
export function styleFace(node, theme) {
    for (const [key, v] of Object.entries(faceVariables(theme)))
        node.style.setProperty('--' + key, v);
}
const targets = [
    ['badge', 'badgeY', 'badgeX'],
    ['cloth', 'curtainDrop'],
    ['painting', 'artOffset'],
    ['face-title', 'titleY'],
    ['face-type', 'typeY'],
    ['face-divider', 'dividerY'],
    ['condition', 'dividerY'],
    ['detail-copy', 'detailOffset'],
    ['face-text', 'effectOffset'],
];
export function startLayoutDrag(event, commit) {
    const canvas = event.target.closest?.('#layout-card');
    if (!canvas || event.button !== 0 || !event.isPrimary || ui.saving) return;
    const selected = targets.find(([cls]) => event.target.closest('.' + cls));
    if (!selected) return;
    const face = canvas.querySelector('.face'),
        box = face.getBoundingClientRect();
    const theme = work.data.theme,
        keyName = templateLayout(face.dataset.template),
        l = theme[keyName],
        original = face.style.cssText,
        preview = { ...l },
        id = event.pointerId;
    const keys = selected.slice(1),
        info = canvas.querySelector('output');
    const rows = keys.map((key) => {
        const path = 'theme.' + keyName + '.' + key;
        return {
            key,
            path,
            shape: ui.authoring.parameters[path],
            field: document.querySelector('[data-bind="' + path + '"]'),
        };
    });
    const move = (e) => {
        if (e.pointerId !== id) return;
        const delta = [
            ((e.clientY - event.clientY) * 340) / box.height,
            ((e.clientX - event.clientX) * 224) / box.width,
        ];
        rows.forEach(({ shape: { min, max, step }, field, key }, index) => {
            const value = Math.round((l[key] + delta[index]) / step) * step;
            field.value = preview[key] = Math.max(min, Math.min(max, value));
        });
        styleFace(face, { ...theme, layout: { ...theme.layout, ...preview } });
        info.textContent = rows.map((r) => r.shape.label + ' ' + preview[r.key]).join('  ·  ');
    };
    const up = (e) => {
        if (e.pointerId !== id) return;
        canvas.removeEventListener('pointermove', move);
        canvas.removeEventListener('lostpointercapture', up);
        canvas.removeEventListener('pointercancel', up);
        canvas.removeEventListener('pointerup', up);
        canvas.classList.remove('dragging');
        info.textContent = '';
        if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
        if (!canvas.isConnected || theme !== work.data.theme) return;
        if (e.type === 'pointerup' && !ui.saving && keys.some((k) => preview[k] !== l[k])) {
            mutate('移动卡面元素', () => rows.forEach((r) => put(r.path, preview[r.key])));
            commit();
        } else {
            rows.forEach((r) => (r.field.value = l[r.key]));
            face.style.cssText = original;
        }
    };
    event.preventDefault();
    canvas.classList.add('dragging');
    canvas.setPointerCapture(id);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('lostpointercapture', up);
}
