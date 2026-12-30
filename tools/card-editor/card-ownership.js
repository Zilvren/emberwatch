import {
    availableTo,
    canChooseCardSuit,
    cardProfession,
    isProfession,
    isSharedCard,
    PROFESSIONS,
} from '/shared/professions.js';
import { SUITS, printedSuit } from '/shared/suit-cards.js';
import { dividerDieBox, dividerFrame, suitDividerIndex, suitNames } from '/shared/suit-face.js';
import { esc, select, optionList } from './forms.js';
import { work, ui } from './workshop.js';

export function ownerOptions() {
    return [
        ...Object.keys(PROFESSIONS).map((key) => [key, work.data['camp-presentation'][key].name]),
        ['shared', '全职业共用'],
    ];
}

export const ownerName = (card) =>
    cardProfession(card) === 'shared'
        ? '全职业共用'
        : work.data['camp-presentation'][cardProfession(card)].name;

export const isOwnerPath = (path) =>
    /^(four-suit-cards\.\d+|cards\.cards\.\d+)\.profession$/.test(path);
export function cardGroup(row) {
    if (row.role === 'supply') return 'stock';
    if (row.role === 'temporary') return 'temporary';
    return cardProfession(row);
}
export const inGroup = (row, group) =>
    group === 'all' || group === cardGroup(row) ||
    (isProfession(group) && cardGroup(row) === 'shared');

export const suitOptions = {
    neutral: '无花色',
    ...Object.fromEntries(SUITS.map((symbol) => [symbol, symbol + ' ' + suitNames[symbol]])),
};
export const isCustomSuitPath = (path) => /^cards\.cards\.\d+\.suit$/.test(path);
export function suitKey(row) {
    if (!row.code)
        return canChooseCardSuit(row)
            ? (row.suit ?? 'neutral')
            : isSharedCard(row)
              ? 'neutral'
              : undefined;
    try {
        return printedSuit(row) ?? 'neutral';
    } catch {
        return 'neutral';
    }
}
export const suitValue = (key) => (key === 'neutral' ? null : key);
// The same atlas and crop are used for the relic, the printed card and the suit picker.
export function dieLayers(data, suit, rect) {
    const die = data['starting-relic-art'].four_suit_die;
    const band = data['card-atlases'].divider;
    const [x,y,w,h] = rect;
    const slot = die.faces.indexOf(suit);
    const box = dividerDieBox(w,h);
    const side = die.tileSize - 2*die.inset;
    const frame = [(slot%die.columns)*die.tileSize+die.inset,
        Math.floor(slot/die.columns)*die.tileSize+die.inset,side,side];
    const body = slot < 0 ? '' : `<svg x="${x+box.x}" y="${y+box.y}" width="${box.width}" height="${box.height}"
        viewBox="${frame.join(' ')}" preserveAspectRatio="none" data-die-suit="${suit}">
        <image href="/studio-art/${encodeURIComponent(die.resource)}"/></svg>`;
    return body + `<image href="/studio-art/${encodeURIComponent(band.resource)}"/>`;
}
export function newCardSuit() {
    const spec = work.data['card-atlases'].divider;
    const icons = Object.keys(suitOptions)
        .map((key) => {
            const suit = suitValue(key),
                index = suitDividerIndex(suit, false);
            const [x, y, w, h] = dividerFrame(spec, index).map(Number);
            const box = [x + (w - h) / 2, y, h, h].join(' ');
            const name = suit ? suitNames[suit] : '无花色';
            return `<label class="suit-choice">
            <input name="new-card-suit" type="radio" value="${key}" aria-label="${name}" ${suit ? '' : 'checked'}>
            <svg viewBox="${box}" data-die-frame="${index}" aria-hidden="true">
                ${dieLayers(work.data,suit,[x,y,w,h])}
            </svg><span>${name}</span></label>`;
        })
        .join('');
    return `<fieldset id="new-card-suit" class="suit-picker" hidden disabled><legend>花色</legend><div>${icons}</div></fieldset>`;
}

export function ownerField(row, path) {
    const hint =
        row.role === 'supply'
            ? '控制哪些职业能搜到这张物资。'
            : row.role === 'temporary'
              ? '战斗中由牌效生成，不加入普通奖励池。'
              : isSharedCard(row)
                ? '两个职业共用同一条记录，可切换模板预览。'
                : '';
    const missing = cardCount(row)
        ? Object.keys(PROFESSIONS)
              .filter(
                  (id) =>
                      !careerCards(id).some(
                          (c) =>
                              cardCount(c) > 0 &&
                              (c.type === 'attack' || c.effect?.type === 'damage')
                      )
              )
              .map((id) => work.data['camp-presentation'][id].name)
        : [];
    const warning = missing.length
        ? `<small class="owner-warning">${esc(missing.join('、'))}的初始牌组缺少攻击牌，请检查投放。</small>`
        : '';
    return `<div class="owner-control">${select('所属职业', path + 'profession', ownerOptions(), {
        value: cardProfession(row),
        hint,
    })}${
        canChooseCardSuit(row)
            ? select('花色', path + 'suit', suitOptions, {
                  value: suitKey(row),
                  hint: row.suit ? '改为战士或全职业共用时会清除花色。' : '',
              })
            : ''
    }${warning}</div>`;
}

export function newCardOwner(supply) {
    const initial = supply || ui.suitGroup === 'shared' ? 'shared' : ui.profession;
    return `<label class="owner-choice"><span>所属职业</span>
        <select id="new-card-profession" aria-label="所属职业">${optionList(ownerOptions(), initial)}</select></label>`;
}

// Follow the edited record, including when it leaves the active filter.
export function followCard(row, group = ui.suitGroup) {
    if (isProfession(cardProfession(row))) ui.profession = cardProfession(row);
    ui.suitGroup = inGroup(row, group) ? group : cardGroup(row);
    if (row.role === 'supply') ui.suitGroup = group === 'all' ? 'all' : 'stock';
    ui.revealCard = true;
}

export const extraStarts = () => work.data.cards.labyrinth.warriorExtras ?? {};
export const sharedStarterEnabled = (row, profession = ui.profession) =>
    !row.code || profession !== 'warrior' || !isSharedCard(row) || work.data.cards.labyrinth.warriorSharedStarter !== false;
function warriorStarter(row, profession) {
    if (profession !== 'warrior' || !row.code || !isSharedCard(row)) return;
    const id = 'suit_' + row.code.toLowerCase();
    if (Object.hasOwn(work.data.cards.labyrinth.starter, id)) return id;
}
export function starterField(row, fallback) {
    const id = warriorStarter(row, ui.profession);
    return id ? 'cards.labyrinth.starter.' + id : fallback;
}
export function cardCount(row, profession = ui.profession) {
    if (!sharedStarterEnabled(row, profession)) return 0;
    if (!row.code) return extraStarts()[row.id] ?? 0;
    const id = warriorStarter(row, profession);
    if (id) return work.data.cards.labyrinth.starter[id];
    return [row.starter ?? 0].flat().reduce((sum, n) => sum + n, 0);
}
export const inRewardPool = (row) =>
    row.code
        ? row.starter === undefined
        : row.role === 'supply'
          ? row.reward
          : work.data.cards.labyrinth.discoveryPool.includes(row.id);
export const cardRows = () => [...work.data['four-suit-cards'], ...work.data.cards.cards];
export const careerCards = (profession = ui.profession) =>
    cardRows().filter((row) => inGroup(row, profession));
export const careerRewards = (profession = ui.profession) =>
    careerCards(profession).filter(inRewardPool);
export const careerStock = (profession = ui.profession) =>
    work.data.cards.cards.filter((row) => row.role === 'supply' && availableTo(row, profession));
export const deckCount = (profession = ui.profession) =>
    careerCards(profession).reduce((sum, row) => sum + cardCount(row, profession), 0);

export function deploymentText(row) {
    const bits = [];
    if (row.role === 'temporary') bits.push('战斗中生成');
    else if (row.synthesisOnly) bits.push('仅合成');
    else if (row.fist?.type === 'finisher') bits.push('连段解锁');
    if (cardCount(row)) bits.push('起手 ×' + cardCount(row));
    if (inRewardPool(row)) bits.push('战斗奖励');
    return esc([ownerName(row), ...(bits.length ? bits : ['未投放'])].join(' · '));
}
