import { cardAccent, cardRuleFontSize, fallbackArt, illustrationKey } from './CardAppearance';
import limits from '../../../config/gameplay/limits.json';
import { displayCard, fetchNames, moveNames,cardValues } from '../../core/content/CardText';
import artwork from '../../../config/presentation/artwork.json';
import motion from '../../../config/presentation/motion.json';
import { ART_IDS, BLOOD_EROSION_PERCENT, CARD, CardDefinition, effectSummary, generatedCards, hasCardCondition, labyrinthCardRarity, playableCard, type CardConditionState, type CardRarity, type LabyrinthCatalog } from '../../core/content/CardCatalog';
import type { CardDesignReference } from './CardDesignReference';
import { suitCard } from '../../core/content/SuitCards';
import type { Suit } from '../../core/content/CardTypes';
import { cardTemplate, type Profession } from '../../core/content/Professions';
import { suitFace, suitNames, suitRuleLines, suitTerms, type SuitFaceContext, type SuitMark } from './SuitFace';
import { phrases } from '../InterfaceText';
const say = phrases('CardViewModel');

/** Explicit card-id -> atlas frame bindings so every card resolves to fitting native art (never mismatched fallbacks). */
export const CARD_ART_ALIASES: Readonly<Record<string, string>> = artwork.aliases;

export const CARD_ART_IDS = ART_IDS;
const keywordLabels: Record<string, string> = {
    get 'blood-erosion'() { return say('erosion'); },
    get basic() { return say('basic'); },
    get weapon() { return say('weapon'); },
    get consumable() { return say('consumable'); },
    get fist() { return say('fist'); },
    get combo() { return say('combo'); },
    get temporary() { return say('temporary'); },
    get supply() { return say('supply'); },
    get synthesis() { return say('synthesis'); },
    get 'synthesis-needed'() { return say('needed'); },
};
const keywordDescriptions: Record<string, string> = {
    get basic() { return say('basicTip'); },
    get weapon() { return say('weaponTip'); },
    get consumable() { return say('consumableTip'); },
    get fist() { return say('fistTip'); },
    get combo() { return say('comboTip'); },
    get temporary() { return say('temporaryTip'); },
    get supply() { return say('supplyTip'); },
    get synthesis() { return say('synthesisTip'); },
    get 'synthesis-needed'() { return say('neededTip'); },
};
export type CardFrameType = 'attack' | 'skill' | 'weapon' | 'supply';

export interface CardTooltipEntry {
    kind: 'detail' | 'generated' | 'keyword';
    title: string;
    meta?: string;
    status?: string;
    statusTone?: 'ready' | 'unmet';
    body: string;
}

interface DisplayInput {
    id: string;
    title: string;
    tag: string;
    frameType: CardFrameType;
    plaqueLabel: string;
    cost: number | null;
    costUnit: string;
    showCost: boolean;
    effect: string;
    description: string;
    ruleFontSize?: number;
    fullDescription: string;
    weight: string;
    supplyWeight?: number;
    supplyPrice?: string;
    foil?: boolean;
    art: string;
    artKey?: string;
    rarity?: CardRarity;
    accent: string;
    temporary: boolean;
    conditionState: CardConditionState;
    keywords: string[];
    tooltips: CardTooltipEntry[];
    suitMark?: SuitMark;
}
function keywordDescription(id: string, erosionPercent = BLOOD_EROSION_PERCENT) {
    return id === 'blood-erosion'
        ? say('erosionTip', erosionPercent, limits.combat.bloodErosionCap)
        : keywordDescriptions[id] ?? '';
}
function displayModel(input: DisplayInput, erosionPercent?: number, template = cardTemplate({
    id: input.id, role: input.supplyWeight !== undefined ? 'supply' : undefined
})) {
    const index = CARD_ART_IDS.indexOf(input.art);
    const labels = input.keywords.map((id) => keywordLabels[id] ?? id);
    const keywordText = input.suitMark ? '' : input.keywords
        .map((id) => `${keywordLabels[id] ?? id}：${keywordDescription(id, erosionPercent)}`)
        .join('\n');
    return {
        ...input,
        template,
        supplyUnit: input.supplyWeight !== undefined ? say('supplyUnit') : '',
        cost: input.cost === null ? '—' : String(input.cost),
        displayTitle: input.supplyWeight === undefined && input.title.length > 7 ? input.title.slice(0, 6) + '…' : input.title,
        fullDescription:
            (input.title.length > 7 ? input.title + '\n\n' : '') +
            input.fullDescription +
            (keywordText ? '\n\n' + keywordText : ''),
        longDescription: input.title.length > 7 || input.description.length > 24,
        art: index < 0 ? 'knife' : input.art,
        artIndex: index < 0 ? 2 : index,
        keywordIds: input.keywords,
        keywords: labels,
    };
}
export type CardDisplayModel = ReturnType<typeof displayModel>;

/** Selection faces share the magician template without creating playable cards. */
export function suitSelectionFace(suit: Suit): CardDisplayModel {
    return displayModel({
        id: 'selection-' + suit,
        title: suitNames[suit],
        tag: '', frameType: 'skill', plaqueLabel: '',
        cost: null, costUnit: '', showCost: false,
        effect: '', description: '', fullDescription: '', weight: '',
        art: '', accent: '', temporary: false, conditionState: 'none',
        keywords: [], tooltips: [],
        suitMark: { original: suit, current: suit, hint: '', temporary: false },
    }, undefined, 'die');
}

export const CARD_RULES_START = .60;
export const CARD_READING_START = .19;

/** Measurements on the 224 × 340 supply face, shared with the editor preview. */
export function supplyPictureLayout(description: string, artRatio: number, blocked = false) {
    const available = blocked ? 205 : 225;
    const height = description ? (description.length > 42 ? 133 : 158) : Math.min(available, 200 / artRatio);
    const headingShift = description ? 0 : (available - height) / 2;
    const rulesStart = description || blocked ? (80 + headingShift + height + 4) / 340 : 1;
    return { height, headingShift, rulesStart };
}

export interface CardViewOptions {
    profession?: Profession;
    /** Draft percent in the workshop. A live session reads its compiled limit. */
    bloodErosionPercent?: number;
    textRules?:typeof limits;
    field?: boolean;
    labyrinth?: boolean;
    labyrinthCatalog?: Pick<LabyrinthCatalog, 'starter' | 'discoveryPool'>;
    runDeck?: boolean;
    neededForSynthesis?: boolean;
    packedWeight?: number;
    foil?: boolean;
    damage?: number;
    bloodErosionDamage?: number;
    boundMove?: string;
    block?: number;
    temporary?: boolean;
    cost?: number;
    rageReady?: boolean;
    conditionState?: CardConditionState;
    suit?: SuitFaceContext;
}

/** Compatibility adapter for the existing teaching catalog and web editor. */
export function cardViewModel(
    data: CardDefinition,
    definitions: Readonly<Record<string, CardDefinition>> = CARD,
    costUnit = say('costUnit'),
    options: CardViewOptions = {}
): CardDisplayModel {
    const printed = suitCard(data.id);
    const template = cardTemplate(data, options.profession);
    const artKey = illustrationKey(data);
    if (printed) {
        const die = template === 'die';
        const face = suitFace(printed, die ? options.suit : { damage: options.damage }, options.profession);
        const state = die ? options.suit?.preview?.onSuitEffect : undefined;
        return displayModel({
            id: data.id,
            title: face.title,
            tag: data.tag,
            frameType: printed.type === 'power' ? 'weapon' : printed.type === 'attack' ? 'attack' : 'skill',
            plaqueLabel: face.plaqueLabel,
            cost: options.suit?.preview?.cost ?? options.cost ?? face.cost,
            costUnit: say('costUnit'),
            showCost: true,
            effect: face.effect,
            description: face.description,
            ruleFontSize: printed.ruleFontSize,
            fullDescription: face.fullDescription,
            weight: '',
            art: fallbackArt(data),
            rarity: data.rarity,
            accent: cardAccent(data),
            temporary: face.mark.temporary,
            conditionState: state === undefined ? 'none' : state ? 'ready' : 'unmet',
            keywords: face.keywords,
            tooltips: face.tooltips.slice(0, motion.cards.tooltipCount),
            suitMark: die ? face.mark : undefined,
        }, undefined, template);
    }
    const textRules=options.textRules ?? limits;
    data = playableCard(displayCard(data,definitions,undefined,textRules));
    const { labyrinth = true } = options;
    // Custom and shared magician cards use the same base text in hand and in the workshop.
    const damage = template === 'die' ? undefined :
        options.damage ?? (data.effect.type === 'damage' ? options.suit?.preview?.totalDamage : undefined);
    const cost = options.cost ?? options.suit?.preview?.cost;
    const mark = options.suit?.preview?.suit ?? options.suit?.current ?? data.suit ?? null;
    const colorLabel = template === 'die' ? (mark ? mark + suitNames[mark] : '无花色') : '';
    const activeMark = mark && options.suit?.preview
        ? (options.suit.preview.onSuit ? '当令' : '未当令') : '';
    const effect = effectSummary(data, definitions);
    // Manual notes may include the legacy equipment list. The generated effect already
    // includes both its interval and its products, so remove only that identical sentence.
    const equipment=data.effect.type==='equip'?cardValues(data,definitions,undefined,textRules):undefined;
    const productLine=equipment?String(equipment.generation)+'生成'+equipment.generatedNames:undefined;
    const detailLines=data.text.split('。').filter(line=>line.trim()!==productLine);
    if(detailLines[0]?.replace(/\s/g, '')===effect.replace(/\s/g,''))detailLines.shift();
    const detail=data.text===effect?'':detailLines.join('。').trim();
    const [baseEffect, ...additional] = data.effect.labyrinth ? effect.split('，') : [effect];
    const skill = data.effect.warrior;
    const generated = generatedCards(data.effect).map((id) => definitions[id]?.name ?? id);
    const hits = data.effect.hits ?? 1;
    const erosion = damage === undefined ? 0 : options.bloodErosionDamage ?? 0;
    const currentDamage = (damage ?? data.effect.amount * hits) - erosion;
    const attack = hits === 1 ? say('damage', currentDamage)
        : damage === undefined || ((data.fist || skill?.rule === 'wrath') && currentDamage % hits === 0) ? say('multiDamage', currentDamage / hits, hits)
        : say('totalDamage', currentDamage, hits);
    const supportHeadline = data.fist?.type === 'support' && data.effect.type === 'skill' ? {
        'fetch-hook': say('fetchHook',fetchNames(definitions,textRules.fist.fetch)),
        'switch-stance': say('switchStance',moveNames(definitions,textRules.fist.stance,'和')),
        'recover-stamina': say('recoverStamina'),
        'after-finisher': '',
        'continue-combo': say('continueCombo'),
    }[data.fist.action] : '';
    const abbreviate = baseEffect.length > 21 && !!data.effect.labyrinth;
    const primary =
        data.effect.type === 'equip'
            ? skill?.rule === 'bound-fist' ? options.boundMove ? say('boundMove',definitions[options.boundMove].name) : say('chooseMove')
                : skill?.rule === 'random-fist' ? say('randomMove') : say('generated', generated.join('」「'))
            : data.effect.type === 'block' && options.block !== undefined ? effectSummary({...data,effect:{...data.effect,amount:options.block}},definitions)
              : data.effect.type === 'damage'
                ? attack + (erosion ? say('trueDamage', erosion) : '') + (data.effect.block ? say('getBlock', data.effect.block) : '') +
                    (data.effect.extraDraw ? say('extraDraw', data.effect.extraDraw) : '')
              : supportHeadline || (abbreviate ? say('details') : baseEffect);
    const once = data.oncePerBattle ? say('once') : '';
    const context = [once, additional.join('，'), supportHeadline || abbreviate ? baseEffect : '', detail]
        .filter(Boolean).join('。');
    const weaponDescription = data.effect.type === 'equip' && !generated.length ? data.text
        : data.effect.type === 'equip' && generated.length
        ? (data.effect.equippedStrength ? say('equippedStrength', data.effect.equippedStrength) : '') +
            ((data.generateEvery ?? 1) > 1 ? say('interval', data.generateEvery) :
                generated.length === 1 ? say('eachOne',generated.length) : say('eachMany',generated.length))
        : '';
    const keywords =
        data.role === 'supply'
            ? ['supply']
            : data.role === 'basic'
              ? ['basic']
              : data.effect.type === 'equip'
                ? ['weapon']
                : [];
    if (data.effect.labyrinth?.rule === 'blood-erosion' || (skill &&
        ['bloodBlade','heroBlood','bloodWeak','bloodDamage','sweep','wrath','lastBlood','erosion','bloodDraw'].indexOf(skill.rule)>=0)) keywords.push('blood-erosion');
    if (data.canSynthesize) {
        keywords.push('synthesis');
        if (options.neededForSynthesis) keywords.push('synthesis-needed');
    }
    if (data.fist) {
        keywords.push('fist');
        if (data.role === 'temporary') keywords.push('temporary');
        else if (data.fist.type === 'move') keywords.push('combo');
    }
    const temporaryWeaponCard = (options.temporary || data.role === 'temporary') && !data.fist;
    const frameType: CardFrameType =
        data.role === 'supply' || data.role === 'cash'
            ? 'supply'
            : data.effect.type === 'equip' || data.effect.type === 'power'
              ? 'weapon'
              : data.effect.type === 'damage'
                ? 'attack'
                : 'skill';
    const plaqueLabel =
        data.role === 'supply'
            ? data.tag.replace(/^物资\s*·\s*/, '') || say('item')
            : data.role === 'cash'
              ? say('relic')
              : data.effect.type === 'equip'
                ? say('weapon')
                : data.effect.type === 'power'
                  ? say('power')
                  : data.effect.type === 'damage'
                    ? say('attack')
                    : say('skill');
    const conditionState = options.conditionState ?? (hasCardCondition(data) ? 'unmet' : 'none');
    const primaryEffect = data.role === 'supply' ? say('supplyValue', data.supplyValue ?? 1) : primary;
    const shortDescription =
        data.role === 'supply' ? data.text : data.summary ??
        (temporaryWeaponCard
            ? [context,say('dispose')].filter(Boolean).join('。')
            : weaponDescription + context);

    // Standard cards keep the detail plaque. A magician reads this text on the card itself.
    const tooltips: CardTooltipEntry[] = [];
    const compact = (text: string) => text.replace(/[\s。，、,.「」]/g, '');
    const mainMeta =
        data.role === 'supply'
            ? say('weight', options.packedWeight ?? data.weight, plaqueLabel)
            : data.role === 'cash'
              ? plaqueLabel
              : `${cost ?? data.cost} ${costUnit} · ${plaqueLabel}`;

    if (data.role === 'supply') {
        tooltips.push({
            kind: 'detail',
            title: data.name,
            meta: mainMeta,
            body: [primaryEffect, data.text].filter(Boolean).join('\n'),
        });
    } else {
        const leadEffect =
            data.effect.type === 'damage'
                ? [primaryEffect, ...additional].filter(Boolean).join('，')
                : data.effect.type === 'block' && options.block !== undefined ? primaryEffect : effect;
        const cleanDetailSentences = detail
            .split('。')
            .map((s) => s.trim())
            .filter((s) => s && !compact(leadEffect).includes(compact(s)) )
            .map((s) => s + '。')
            .join('');
        const bodyLines = [
            leadEffect,
            once,
            cleanDetailSentences,
            temporaryWeaponCard ? say('dispose') : '',
        ].filter(Boolean);
        tooltips.push({
            kind: 'detail',
            title: data.name,
            meta: [colorLabel,activeMark,mainMeta].filter(Boolean).join(' · '),
            ...(conditionState !== 'none'
                ? {
                      status: conditionState === 'ready' ? say('ready') : say('unmet'),
                      statusTone: conditionState,
                  }
                : {}),
            body: bodyLines.join('\n'),
        });
    }

    // Derivative / generated card previews (e.g. Knife -> Slash, Shield Spear -> Slash/Club/Thrust)
    const seenGenerated = new Set<string>();
    const products = options.boundMove ? [options.boundMove] : generatedCards(data.effect);
    for (const genId of products) {
        if (seenGenerated.has(genId)) continue;
        seenGenerated.add(genId);
        if (!definitions[genId]) continue;
        const gen=displayCard(definitions[genId],definitions,undefined,textRules);
        const genEffect = effectSummary(gen, definitions);
        const [genLead, ...genRest] = gen.text.split('。');
        const genDetail = compact(genLead) === compact(genEffect) ? genRest.join('。').trim() : gen.text;
        const genType = gen.effect.type === 'damage' ? say('attack') : gen.effect.type === 'equip' ? say('weapon') : say('skill');
        tooltips.push({
            kind: 'generated',
            title: say('derivative', gen.name),
            meta: `${gen.cost} ${costUnit} · ${gen.role === 'temporary' ? say('temporaryLabel') : genType}`,
            body: [genEffect, genDetail && !compact(genEffect).includes(compact(genDetail)) ? genDetail : '']
                .filter(Boolean)
                .join('\n'),
        });
    }

    // Meaningful keyword glossary entries (skip noisy 'basic'; merge 'synthesis' when 'synthesis-needed' is present)
    const seenKeywords = new Set<string>();
    const hasNeededSynthesis = keywords.indexOf('synthesis-needed') >= 0;
    for (const kw of keywords) {
        if (kw === 'basic') continue;
        if (kw === 'synthesis' && hasNeededSynthesis) continue;
        if (seenKeywords.has(kw)) continue;
        seenKeywords.add(kw);
        const desc = keywordDescription(kw, options.bloodErosionPercent);
        if (!desc) continue;
        tooltips.push({
            kind: 'keyword',
            title: keywordLabels[kw] ?? kw,
            body: desc,
        });
    }

    const suitMark = template === 'die' ? {
        original: data.suit ?? null, current: mark,
        onSuit: options.suit?.preview?.onSuit,
        temporary: data.role === 'temporary', hint: options.suit?.hint ?? '',
        retained: options.suit?.retained,
    } : undefined;
    const rules = suitMark ? suitRuleLines(tooltips[0].body) : [];
    if (suitMark) {
        const exhaust = !!data.oncePerBattle || data.effect.labyrinth?.rule === 'gain-stamina';
        if (exhaust) {
            const old = rules.indexOf(once);
            if (old >= 0) rules.splice(old, 1);
            if (rules[rules.length - 1] !== '消耗') rules.push('消耗');
        }
        const terms = suitTerms(tooltips[0].body, suitMark, data.effect.type === 'power',
            exhaust, options.suit?.preview?.copies);
        const other = tooltips.filter(t => t.kind === 'keyword' && !terms.some(m => m.title === t.title));
        tooltips.splice(0, tooltips.length, ...terms, ...other);
    }
    return displayModel({
        id: data.id,
        title: data.name,
        tag: data.tag,
        frameType,
        plaqueLabel,
        cost: cost ?? data.cost,
        costUnit,
        showCost: data.role !== 'cash' && data.role !== 'supply',
        effect: rules[0] ?? primaryEffect,
        description: rules.length ? rules.slice(1).join('\n') : shortDescription,
        ruleFontSize: cardRuleFontSize(data),
        fullDescription:
            effect +
            (temporaryWeaponCard
                ? (detail ? '\n' + detail : '') + say('temporaryDetails')
                : [once, detail].filter(Boolean).map((line) => '\n\n' + line).join('')),
        weight: data.role === 'temporary' ? say('temporary') : '',
        ...(data.role === 'supply' ? {
            supplyWeight: options.packedWeight ?? data.weight,
            foil: !!options.foil,
            supplyPrice: (data.supplyValue ?? 1).toLocaleString('en-US'),
        } : {}),
        art: fallbackArt(data),
        rarity: labyrinth ? labyrinthCardRarity(data, options.labyrinthCatalog) : undefined,
        ...(artKey ? { artKey } : data.fist && data.role === 'temporary' ? { artKey: data.id.replace(/_temp$/, '') } : {}),
        accent: cardAccent(data),
        temporary: options.temporary || data.role === 'temporary',
        conditionState,
        suitMark,
        keywords,
        tooltips: tooltips.slice(0, motion.cards.tooltipCount),
    }, options.bloodErosionPercent, template);
}

/** Formal design preview. Missing spreadsheet costs remain missing rather than becoming zero. */
export function cardReferenceViewModel(data: CardDesignReference): CardDisplayModel {
    const eligibility = { yes: '进入战斗', no: '不进入战斗', configurable: '可配置入战斗' }[
        data.combatEligibility
    ];
    let primary = data.combatText
        .replace(/造成(\d+)点伤害/, '造成 $1 点伤害')
        .replace(/获得(\d+)点格挡/, '获得 $1 点格挡')
        .replace(/恢复(\d+)点血量.*/, '恢复 $1 点血量');
    if (data.keywords.indexOf('weapon') >= 0 && data.combatText.indexOf('生成') >= 0)
        primary = `生成「${data.combatText.split('生成').pop()}」`;
    if (data.combatEligibility === 'no') primary = data.utilityText || data.combatText;
    const detail =
        data.keywords.indexOf('weapon') >= 0
            ? '从下一回合开始生成。'
            : data.combatText.indexOf('恢复') >= 0 && data.combatText.indexOf('，') >= 0
              ? data.combatText.split('，').slice(1).join('，')
              : data.afterUse;
    const refFrameType: CardFrameType =
        data.combatEligibility === 'no'
            ? 'supply'
            : data.keywords.indexOf('weapon') >= 0
              ? 'weapon'
              : data.type.indexOf('攻击') >= 0
                ? 'attack'
                : 'skill';
    const refPlaqueLabel =
        refFrameType === 'supply'
            ? '物资'
            : refFrameType === 'weapon'
              ? '武器'
              : refFrameType === 'attack'
                ? '攻击'
                : '技能';
    return displayModel({
        id: data.id,
        title: data.name,
        tag:
            data.type +
            (data.combatEligibility === 'yes'
                ? ''
                : data.combatEligibility === 'no'
                  ? ' · 非战斗'
                  : ' · 可配置'),
        frameType: refFrameType,
        plaqueLabel: refPlaqueLabel,
        cost: data.staminaCost,
        costUnit: '体力',
        showCost: data.combatEligibility !== 'no',
        effect: primary,
        description: detail,
        fullDescription: [
            data.combatText,
            `战斗资格：${eligibility}`,
            data.combatEligibility !== 'no'
                ? `体力消耗：${data.staminaCost === null ? '待配置' : data.staminaCost}`
                : '',
            `使用后：${data.afterUse}`,
            `用途：${data.utilityText}`,
        ]
            .filter(Boolean)
            .join('\n\n'),
        weight: data.type === '战斗临时牌' ? '本场临时' : '',
        art: data.art,
        accent: '#aa9278',
        temporary: data.type === '战斗临时牌',
        conditionState: 'none',
        keywords: data.keywords,
        tooltips: [],
    });
}
