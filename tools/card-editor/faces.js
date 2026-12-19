import { sourceFor, visibleCard } from './value-fields.js';
import { faceVariables } from './card-layout.js';
import textSource from '/shared/texts.js';
import motionSource from '/shared/motion.js';
import { cardViewModel } from '/shared/card-view.js';
import { curtainModel } from '/shared/curtain-model.js';
import { ui, work } from './workshop.js';
import { esc, icon, modal, note, heading, link } from './forms.js';

export const grades = { common: '普通', rare: '稀有', scarce: '罕见' };
export const types = {
    attack: '攻击',
    skill: '防御 / 技能',
    weapon: '武器 / 能力',
    supply: '物资',
};
export const shapes = {
    attack: '交叉束紧',
    skill: '自然垂弧',
    weapon: '中央提帘',
    supply: '左提斜垂',
};
export const artLabels = {
    attack: '基础攻击',
    dodge: '基础躲避',
    knife: '刀具',
    evade: '强化躲避',
    repair: '修复',
    heavy: '重击',
    slash: '挥砍',
    cash: '旧币',
    rope: '麻绳',
    battery: '电池',
};
export const definitions = (data = work.data) =>
    Object.fromEntries(data.cards.cards.map((card) => [card.id, card]));
export const frameId = (card, data = work.data) => {
    const key = card.artKey || data.artwork.aliases[card.id] || card.id;
    return hasFrame(key) ? key : card.art;
};
export const hasFrame = (key) =>
    !!(
        Object.hasOwn(ui.art.paintings?.cards ?? {}, key) ||
        Object.hasOwn(ui.art.craft?.cards ?? {}, key)
    );
export const frameName = (key) => definitions()[key]?.name ?? artLabels[key] ?? key;

export function picture(card, cls = 'thumb', data = work.data) {
    const key = frameId(card, data);
    const painted = Object.hasOwn(ui.art.paintings?.cards ?? {}, key);
    const atlas = painted ? ui.art.paintings : ui.art.craft;
    const frame = atlas?.cards[key];
    if (!Array.isArray(frame)) return `<span class="${cls} no-art">${icon('image')}</span>`;
    const [x, y, w, h] = frame;
    const style = `--image:url('/art/${painted ? 'labyrinth-cards' : 'craft-items'}.png');--ratio:${w / h};--pos:${(x * 100) / (atlas.width - w)}% ${(y * 100) / (atlas.height - h)}%;--sheet:${(100 * atlas.width) / w}% ${(100 * atlas.height) / h}%`;
    return `<span class="${cls}" aria-hidden="true" style="${style}"><i></i></span>`;
}

export function modelFor(card, data = work.data, options = {}) {
    // These modules exist only in the editor tab. Each comparison side reads its own draft.
    sourceFor(data);
    textSource.groups = data.texts.groups;
    motionSource.cards = data.motion.cards;
    return cardViewModel(card, definitions(data), data.texts.groups.CardViewModel.costUnit, {
        field: true,
        labyrinth: true,
        labyrinthCatalog: data.cards.labyrinth,
        textRules: data.limits,
        bloodErosionPercent: data.limits.combat.bloodErosionPercent,
        ...options,
    });
}

function curtainVariables(data, frame, rarity) {
    const atlas = data.artwork.curtainAtlas;
    const appearance = curtainModel(data.artwork, data.theme.curtains, frame, rarity);
    const position = ([x, y, width, height]) =>
        `${x * 100 / (atlas.width - width)}% ${y * 100 / (atlas.height - height)}%`;
    return {
        'curtain-fabric': position(appearance.fabric),
        'curtain-shadow': position(appearance.shadow),
        'curtain-sheet': `${100 * atlas.width / atlas.tileWidth}% ${100 * atlas.height / atlas.tileHeight}%`,
        'curtain-pad-x': `${(1 - appearance.widthScale) * 50}%`,
        'curtain-pad-y': `${(1 - appearance.heightScale) * 50}%`,
        'curtain-padded-w': `${appearance.widthScale * 100}%`,
        'curtain-padded-h': `${appearance.heightScale * 100}%`,
        'curtain-brightness': appearance.brightness,
        'curtain-shadow-opacity': appearance.shadowOpacity,
        'curtain-shadow-x': `${appearance.shadowX * 100 / 224}cqw`,
        'curtain-shadow-y': `${appearance.shadowY * 100 / 224}cqw`,
    };
}

// One face for the inspector, comparison, drop grid, recipe and 12-template sheet.
export function face(card, options = {}) {
    const model = modelFor(card, options.data);
    const frame = options.type ?? model.frameType;
    const rarity = options.rarity ?? card.rarity ?? 'common';
    const supply = frame === 'supply';
    const special = supply || frame === 'weapon';
    const cost = supply ? (model.supplyWeight ?? card.weight) : model.cost;
    const title = model.displayTitle || '未命名';
    const effect = model.effect;
    const detail = model.description;
    const tight = effect.length > 13 && detail.length > 14;
    const headline = esc(effect).replace(
        /「[^」]+」/g,
        (name) => `<span class="card-ref">${name}</span>`
    );
    const label = options.type
        ? { skill: '技能', attack: '攻击', weapon: '武器', supply: '物资' }[frame]
        : model.plaqueLabel;
    const data = options.data ?? work.data;
    const styles = Object.entries({
        ...(data !== work.data ? faceVariables(data.theme) : {}),
        ...curtainVariables(data, frame, rarity),
    })
        .map(([k, v]) => '--' + k + ':' + v)
        .join(';');
    return `<span style="${esc(styles)}" class="face ${options.blank ? 'blank' : ''}" data-frame-type="${frame}" data-rarity="${rarity}" data-condition="${supply ? 'none' : (options.condition ?? model.conditionState)}" aria-label="${esc(title + ' · ' + effect)}" ${options.main ? 'id="preview-card"' : ''}>
        <span class="face-stone"></span>${options.blank ? '' : picture(card, 'painting', options.data)}
        <span class="face-rim"></span>
        <span class="cloth ${special ? 'drape' : ''}"></span>
        <span class="badge" title="${supply ? '负重' : '体力'}">${esc(cost)}</span>
        <span class="face-divider"></span><span class="condition"></span>
        <strong class="face-title ${title.length > 5 ? 'long' : ''}" ${options.main ? 'id="preview-name"' : ''}>${esc(title)}</strong>
        <span class="face-type">${esc(label)}</span>
        <span class="face-text ${tight ? 'tight' : ''}">
            <span ${options.main ? 'id="preview-effect"' : ''}>${headline}</span>
            ${detail ? `<small class="detail-copy">${esc(detail)}</small>` : ''}
        </span>
    </span>`;
}
export function showDetails(card) {
    const model = modelFor(card);
    modal(
        card.name || '卡面详情',
        `<div class="detail-layout">
        <div class="detail-face">${face(card, ui.preview)}</div>
        <div>${model.tooltips
            .map(
                (
                    row
                ) => `<section class="tooltip-entry"><h3>${esc(row.title)}<small>${esc(row.meta)}</small></h3>
            ${row.status ? note(row.status) : ''}<p>${esc(row.body)}</p></section>`
            )
            .join('')}
            ${card.summary ? note('卡面简述 · ' + visibleCard(card).summary) : ''}
        </div></div>`,
        '',
        'face-dialog'
    );
}
export function templatesPage() {
    const defs = definitions();
    const examples = {
        attack: 'lab_anchor',
        skill: 'lab_guard_vitals',
        weapon: 'dragon_slayer',
        supply: 'sealed_battery',
    };
    return `<section class="scroll-page" id="template-workspace">
        ${heading('grid', '手牌模板', '四种帘形区分类型，三种帘色区分稀有度。选择一张查看示例牌。', link('调整卡面排版', 'theme', 'theme.layout'))}
        <div class="template-sheet" id="template-matrix">${Object.entries(types)
            .map(([type, label]) => {
                const card =
                    defs[examples[type]] ??
                    work.data.cards.cards.find((c) => modelFor(c).frameType === type);
                return `<section><h2>${label}<small>${shapes[type]}</small></h2>
                ${
                    card
                        ? Object.entries(grades)
                              .map(
                                  ([
                                      rarity,
                                      name,
                                  ]) => `<button data-action="sample" data-key="${esc(card.id)}" data-grade="${rarity}">
                    ${face(card, { type, rarity, blank: true })}<span class="grade ${rarity}">${name}</span></button>`
                              )
                              .join('')
                        : note('此类型暂无卡牌')
                }</section>`;
            })
            .join('')}</div>
        ${note('四种帘形和三个品级使用同一原生图集。在主题的「帘布」页调整亮度与投影。')}
    </section>`;
}
