import { sourceFor, visibleCard } from './value-fields.js';
import './supply-foil.js';
import { faceVariables } from './card-layout.js';
import textSource from '/shared/texts.js';
import motionSource from '/shared/motion.js';
import { cardViewModel } from '/shared/card-view.js';
import { curtainModel } from '/shared/curtain-model.js';
import { printSuitCard } from '/shared/suit-cards.js';
import { suitFace, dividerFrame, dividerLayout, suitDividerIndex, suitRuleLayout } from '/shared/suit-face.js';
import { ui, work } from './workshop.js';
import { careerCards, careerStock, dieLayers } from './card-ownership.js';
import { PROFESSIONS, cardProfession, cardTemplate } from '/shared/professions.js';
import { esc, icon, modal, note, heading, link, tabs } from './forms.js';

export const grades = { common: '普通', rare: '稀有', scarce: '罕见' };
export const supplyGrades = { common: '白色', rare: '蓝色', scarce: '金色', red: '红色' };
export const gradesFor = (role) => (role === 'supply' ? supplyGrades : grades);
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
    test: '测试占位图',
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
    if (key === 'test') return `<span class="${cls}" aria-hidden="true" style="--image:url('/art/test.png');--ratio:1.33333;--pos:50% 50%;--sheet:100% 100%"><i></i></span>`;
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
        labyrinthCatalog: { ...data.cards.labyrinth, starter: data.cards.labyrinth.warriorExtras },
        textRules: data.limits,
        bloodErosionPercent: data.limits.combat.bloodErosionPercent,
        profession: ui.profession,
        ...options,
    });
}

function curtainVariables(data, frame, rarity) {
    const atlas = data.artwork.curtainAtlas;
    const appearance = curtainModel(data.artwork, data.theme.curtains, frame, rarity);
    const position = ([x, y, width, height]) =>
        `${(x * 100) / (atlas.width - width)}% ${(y * 100) / (atlas.height - height)}%`;
    return {
        'curtain-fabric': position(appearance.fabric),
        'curtain-shadow': position(appearance.shadow),
        'curtain-sheet': `${(100 * atlas.width) / atlas.tileWidth}% ${(100 * atlas.height) / atlas.tileHeight}%`,
        'curtain-pad-x': `${(1 - appearance.widthScale) * 50}%`,
        'curtain-pad-y': `${(1 - appearance.heightScale) * 50}%`,
        'curtain-padded-w': `${appearance.widthScale * 100}%`,
        'curtain-padded-h': `${appearance.heightScale * 100}%`,
        'curtain-brightness': appearance.brightness,
        'curtain-lift': (appearance.lift * 100) / 340 + '%',
        'curtain-shadow-opacity': appearance.shadowOpacity,
        'curtain-shadow-x': `${(appearance.shadowX * 100) / 224}cqw`,
        'curtain-shadow-y': `${(appearance.shadowY * 100) / 224}cqw`,
    };
}

export function suitPicture(code, cls = 'thumb') {
    const spec = work.data['card-atlases'].paintings;
    const sheet = spec.sheets.find((s) => s.codes.includes(code));
    if (!sheet || !sheet.grid) return `<span class="${cls} no-art">${icon('image')}</span>`;
    const i = sheet.codes.indexOf(code),
        n = sheet.grid;
    const file = encodeURIComponent(spec.directory + '/' + sheet.name);
    const pos = (v) => (n === 1 ? 0 : (v * 100) / (n - 1));
    return `<span class="${cls} suit-art" aria-hidden="true" style="--image:url('/studio-art/${file}');--ratio:1;--pos:${pos(i % n)}% ${pos(Math.floor(i / n))}%;--sheet:${n * 100}% ${n * 100}%"><i></i></span>`;
}

export function warriorRelic(data) {
    const resource = data['starting-relic-art'].arsenal_heart.resource;
    return `<img class="warrior-relic" draggable="false" alt="" src="/studio-art/${encodeURIComponent(resource)}">`;
}

export function dieBand(data, mark, ready) {
    return dividerBand(data, 'die', mark, ready);
}

function dividerBand(data, template, mark, ready) {
    const spec = data['card-atlases'].divider;
    const index = suitDividerIndex(mark, ready, template);
    const rect = dividerFrame(spec, index).map(Number);
    const warrior = template === 'standard';
    const dividerClass = warrior ? 'warrior-divider' : template === 'supply' ? 'supply-divider' : 'die-divider';
    return `<svg class="face-divider ${dividerClass}" aria-hidden="true" ${warrior ? 'data-rail-frame' : 'data-die-frame'}="${index}"
        viewBox="${rect.join(' ')}" preserveAspectRatio="none">
        ${dieLayers(data, template === 'die' ? mark : null, rect)}</svg>${
            warrior ? `<span class="condition">${warriorRelic(data)}</span>` : ''
        }`;
}

function ruleVariables(fit, theme, width, height) {
    const size = n => n * 100 / width + 'cqw';
    return {
        'rule-top': (fit.effect.center - fit.effect.line / 2) * 100 / height + '%',
        'rule-inset': (1 - fit.width / width) * 50 + '%',
        'rule-font': size(fit.effect.font),
        'rule-line': size(fit.effect.line),
        'rule-exhaust': theme.card.rules.accent,
        'exhaust-top': size((fit.exhaust?.center ?? 0) - fit.effect.center),
    };
}

// One face for the inspector, comparison, drop grid and template sheet.
export function face(card, options = {}) {
    const profession = options.profession ?? ui.profession;
    if (card.code) {
        try {
            textSource.groups = (options.data ?? work.data).texts.groups;
            const printed = printSuitCard(card, !!options.plus);
            const model = suitFace(printed, {}, profession);
            const frameType =
                printed.type === 'power'
                    ? 'weapon'
                    : printed.type === 'attack'
                      ? 'attack'
                      : 'skill';
            options = {
                ...options,
                model: { ...model, displayTitle: model.title, frameType, conditionState: 'none' },
                mark: printed.suit,
                painting: suitPicture(card.code, 'painting'),
                rarity: options.rarity ?? (printed.rarity === 'basic' ? 'common' : printed.rarity),
            };
        } catch (err) {
            return note(err.message);
        }
    }
    const model = options.model ?? modelFor(card, options.data);
    const frame = options.type ?? model.frameType;
    const rarity = options.rarity ?? card.rarity ?? 'common';
    const supply = card.role === 'supply' || model.supplyWeight !== undefined;
    const foil = supply && options.foil;
    const fullBleed = foil && rarity === 'red';
    const template = supply ? 'supply' : cardTemplate(card, profession);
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
    const name = `<strong class="face-title ${title.length > (supply ? 8 : 5) ? 'long' : ''}" ${options.main ? 'id="preview-name"' : ''}>${esc(title)}</strong>`;
    const copy = detail && !fullBleed ? `<small class="detail-copy">${esc(detail)}</small>` : '';
    const effectId = options.main ? 'id="preview-effect"' : '';
    const data = options.data ?? work.data;
    const printedRule = template === 'die';
    const hand = !!options.hand && !supply;
    const [width, height] = hand ? [174, 258] : [224, 340];
    const requested = model.ruleFontSize;
    const fit = printedRule ? suitRuleLayout(effect, detail, width, height, data.theme.card, hand, requested) : null;
    const custom = requested === undefined ? null : requested * 100 / width + 'cqw';
    const report = hand && (options.reportSize || options.main) && fit
        ? `<span class="rule-size-preview">${requested > fit.effect.font
            ? '空间有限，手牌显示 ' + fit.effect.font + ' 号' : '手牌正文 ' + fit.effect.font + ' 号'}</span>`
        : '';
    const body = fit?.detail.text ?? detail;
    const footer = supply
        ? `<span class="supply-panel">${name}
              <span class="face-text supply-facts" ${effectId}>
                  <span class="supply-category">${esc(model.plaqueLabel)}</span><i aria-hidden="true"></i>
                  <span class="supply-price"><b>${esc(model.supplyPrice)}</b> ${esc(model.supplyUnit)}</span>
              </span>${copy}
           </span>`
        : `${name}<span class="face-type">${esc(label)}</span>
           <span class="face-text ${printedRule ? 'printed-rule' : tight ? 'tight' : ''}" ${fit ? 'data-rule-size="' + fit.effect.font + '"' : ''}>
               <span ${effectId}>${headline}</span>
               ${body ? `<small class="detail-copy">${esc(body)}</small>` : ''}
               ${fit?.exhaust ? `<small class="exhaust-keyword">${esc(fit.exhaust.text)}</small>` : ''}
           </span>`;
    const glossary = printedRule ? model.tooltips.filter(t => t.kind === 'keyword')
        .map(t => t.title + ' · ' + t.body).join('\n') : '';
    const styles = Object.entries({
        ...(data !== work.data || template === 'standard'
            ? faceVariables(data.theme, template)
            : {}),
        ...curtainVariables(data, frame, rarity),
        ...(fit ? ruleVariables(fit, data.theme, width, height) : custom ? {
            'effect-size': custom, 'multi-size': custom, 'tight-size': custom, 'detail-size': custom,
        } : {}),
    })
        .map(([k, v]) => '--' + k + ':' + v)
        .join(';');
    return `<span style="${esc(styles)}" class="face ${options.hand && printedRule ? 'hand-preview' : ''} ${options.blank ? 'blank' : ''}${fullBleed ? ' full-bleed' : ''}" data-template="${template}" data-profession="${cardProfession(card)}" data-frame-type="${frame}" data-rarity="${rarity}" data-condition="${supply ? 'none' : (options.condition ?? model.conditionState)}" aria-label="${esc([title, effect, detail].filter(Boolean).join(' · '))}" ${glossary ? 'title="' + esc(glossary) + '"' : ''} ${options.main ? 'id="preview-card"' : ''}>
        <span class="face-stone"></span>${options.blank ? '' : (options.painting ?? picture(card, 'painting', options.data))}
        <span class="face-rim"></span>
        ${options.suitChoice ? '' : `<span class="cloth ${special ? 'drape' : ''}"></span>`}
        ${options.suitChoice || card.role === 'cash' ? '' : `<span class="badge" title="${supply ? '负重' : '体力'}">${esc(cost)}</span>`}
        ${
            fullBleed ? '' : dividerBand(
                data, template,
                Object.hasOwn(options, 'mark') ? options.mark : model.suitMark?.current,
                (options.condition ?? model.conditionState) === 'ready'
            )
        }
        ${footer}
        ${foil ? '<supply-foil aria-hidden="true"></supply-foil>' : ''}
    </span>${report}`;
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
export function professionTabs() {
    return tabs(
        'profession',
        Object.keys(PROFESSIONS).map((id) => [id, work.data['camp-presentation'][id].name]),
        'segmented'
    );
}

export function magicianPortrait() {
    const { figure, background } = work.data['camp-presentation'].magician;
    const url = (file) => '/studio-interface/' + encodeURIComponent(file);
    return `<div class="role-art">
        ${background ? `<img class="role-room" src="${url(background)}" alt="选人背景">` : ''}
        <img class="role-figure" src="${url(figure)}" alt="角色立绘">
    </div>`;
}

export const professionCards = careerCards;

export function templateSample(type) {
    if (type === 'supply')
        return careerStock()[0] ?? work.data.cards.cards.find((c) => c.role === 'supply');
    const rows = professionCards();
    const printed = rows.find((c) => c.type === (type === 'weapon' ? 'power' : type));
    if (printed) return printed;
    const effect = { attack: 'damage', skill: 'block', weapon: 'equip' }[type];
    const candidates = rows.filter((c) => c.role === 'normal' && c.effect.type === effect);
    return candidates.find((c) => work.data.cards.labyrinth.warriorExtras[c.id]) ?? candidates[0];
}

export function templatesPage() {
    return `<section class="scroll-page" id="template-workspace">
        ${heading('grid', '手牌模板', '四种帘形区分类型，战斗卡三档，物资卡四档。选择一张查看示例牌。', link('调整卡面排版', 'theme', 'theme.layout'))}
        <div class="section-head">${professionTabs()}${note(ui.profession === 'warrior' ? '战士的分隔线上显示固有遗物「百兵之心」。物资卡使用独立模板。' : '魔术师的分隔线上显示骰面。物资卡使用独立模板。')}</div>
        <div class="template-sheet" id="template-matrix">${Object.entries(types)
            .map(([type, label]) => {
                const card = templateSample(type);
                return `<section><h2>${label}<small>${shapes[type]}</small></h2>
                ${
                    card
                        ? Object.entries(gradesFor(type))
                              .map(
                                  ([
                                      rarity,
                                      name,
                                  ]) => `<button data-action="sample" data-key="${esc(card.code ?? card.id)}" data-grade="${rarity}">
                    ${face(card, { type, rarity, blank: true })}<span class="grade ${rarity}">${name}</span></button>`
                              )
                              .join('')
                        : note('此类型暂无卡牌')
                }</section>`;
            })
            .join('')}</div>
        ${note('四种帘形使用同一原生图集。在主题的「帘布」页调整亮度与投影。')}
    </section>`;
}
