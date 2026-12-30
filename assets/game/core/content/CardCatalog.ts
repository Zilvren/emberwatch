import limits from '../../../config/gameplay/limits.json';
import rewards from '../../../config/gameplay/rewards.json';
import { SUIT_CARDS, SUITS, suitCard } from './SuitCards';
import { isCardOwner, cardProfession, canChooseCardSuit } from './Professions';
/** Card catalog schema shared by the game and local editor; no engine dependencies. */
import { freezeData, snapshotData } from './ImmutableData';
import { RecipeDefinition, validateRecipes } from './RecipeCatalog';
import { isFistBattleReward, validateFistCard, validateFistSet, withFistVariants } from './FistCards';

import { CARD_RARITIES, CARD_RULE_SIZES, LABYRINTH_RULES, WARRIOR_RULES, type WarriorRule, type CardDefinition, type CardKind, type CardRarity,
    type CardRole, type EffectType, type LabyrinthCatalog, type LabyrinthRule } from './CardTypes';
import { phrases } from './GameText';
import { cardValues, displayCard, generatedCards } from './CardText';
import { textIssues,renderText } from './RuleText';
const say = phrases('CardCatalog');
export { CARD_RARITIES } from './CardTypes';
export type { CardDefinition, CardKind, CardRarity, CardRole, EffectType, LabyrinthCatalog,
    LabyrinthEffect, LabyrinthRule, RageEffect } from './CardTypes';

export const BLOOD_EROSION_PERCENT = limits.combat.bloodErosionPercent;
export const RAGE_LIMIT = limits.combat.rageLimit;
export const FIST_RECOVERY = limits.combat.fistRecovery;
export const TEMPORARY_FIST_RECOVERY = limits.combat.temporaryFistRecovery;
const maxWeight = limits.inventory.bagCapacity;
export interface Catalog {
    version: number;
    fixedReward: string;
    cards: CardDefinition[];
    recipes: RecipeDefinition[];
    labyrinth?: LabyrinthCatalog;
}

export const LABYRINTH_SPARE_PARTS = 'lab_spare_parts';

export function runtimeCardDefinitions(catalog: Catalog): CardDefinition[] {
    const cards = withFistVariants(catalog.cards);
    if (catalog.labyrinth) cards.push({
        ...rewards.spareParts, id: LABYRINTH_SPARE_PARTS, cost: 0,
        role: 'supply', initialCount: 0, reward: false, chapter: 'ashen-labyrinth',
        effect: { type: 'none', amount: 0 },
    });
    const byId:Record<string,CardDefinition>=Object.create(null);
    for(const card of cards) byId[card.id]=card;
    return cards.map(card=>displayCard(card,byId));
}
export function isBattleCard(card: Pick<CardDefinition, 'role'>): boolean {
    return card.role === 'basic' || card.role === 'normal';
}
export function isLabyrinthRewardCard(card?: CardDefinition): boolean {
    return card?.role === 'normal' && !card.synthesisOnly && (!card.fist || isFistBattleReward(card));
}
export function labyrinthCardRarity(
    card: CardDefinition,
    profile?: Pick<LabyrinthCatalog, 'starter' | 'discoveryPool'>
): CardRarity | undefined {
    if (card.role === 'supply') return card.rarity ?? 'common';
    if (card.role !== 'normal') return undefined;
    if ((profile?.discoveryPool.indexOf(card.id) ?? -1) >= 0 || card.fist?.type === 'finisher')
        return card.rarity ?? 'common';
    return profile?.starter[card.id] ? undefined : card.rarity;
}
export function carriedWeight(card: Pick<CardDefinition, 'role' | 'weight'>, packedWeight?: number): number {
    return card.role === 'supply' ? packedWeight ?? card.weight : 0;
}

/** Normalize runtime card weight so only supply items occupy bag capacity. */
export function playableCard(card: CardDefinition): CardDefinition {
    const weight = carriedWeight(card);
    return weight === card.weight ? card : { ...card, weight };
}
export const ART_IDS = ['attack', 'dodge', 'knife', 'evade', 'repair', 'heavy', 'slash', 'cash', 'rope', 'battery', 'test'];
export const EFFECT_NAMES: Record<EffectType, string> = {
    damage: say('damage'),
    block: say('block'),
    heal: say('heal'),
    equip: say('equip'),
    draw: say('draw'),
    strength: say('strength'),
    skill: say('skill'),
    power: say('power'),
    none: say('none'),
};
export const SYSTEM_ROLES: Record<string, CardRole> = {
    attack: 'basic',
    dodge: 'basic',
    cash: 'cash',
    slash: 'temporary',
};
export const CARD: Record<CardKind, CardDefinition> = Object.create(null);
export const REWARD_POOL: CardKind[] = [];
export const INITIAL_DECK: CardKind[] = [];
let current: Catalog | null = null;

/** Explicit overrides let a one-slot weapon enable charge without changing its size. */
export function chargesRage(card: Pick<CardDefinition, 'weaponSlots' | 'rageWeapon'>): boolean {
    return card.rageWeapon ?? (card.weaponSlots ?? 1) >= 2;
}
export { generatedCards } from './CardText';

export function blockAmount(effect: CardDefinition['effect']): number {
    return effect.type === 'block' ? effect.amount : effect.block ?? 0;
}

export function hasBlockEffect(effect: CardDefinition['effect']): boolean {
    return blockAmount(effect) > 0;
}

export class CatalogError extends Error {
    constructor(public readonly issues: string[]) {
        super(issues.join('\n'));
        this.name = 'CatalogError';
    }
}

export function validateCatalog(raw: unknown): Catalog {
    const issues: string[] = [];
    if (!raw || typeof raw !== 'object') throw new CatalogError(['卡牌配置必须是对象。']);
    const input = raw as Record<string, unknown>;
    if (input.version !== 1) issues.push('不支持的配置版本。');
    if (!Array.isArray(input.cards) || input.cards.length < 4 || input.cards.length > 200) {
        throw new CatalogError(['卡牌数量必须为 4～200 张。']);
    }
    const seen = new Set<string>();
    const cards: CardDefinition[] = [];
    const integer = (value: unknown, min: number, max: number) =>
        Number.isInteger(value) && Number(value) >= min && Number(value) <= max;
    for (let index = 0; index < input.cards.length; index++) {
        const card = input.cards[index];
        if (!card || typeof card !== 'object') {
            issues.push(`第 ${index + 1} 张牌格式错误。`);
            continue;
        }
        const label =
            typeof card.name === 'string' && card.name ? card.name : `第 ${index + 1} 张牌`;
        if (
            typeof card.id !== 'string' ||
            !/^[a-z][a-z0-9_-]{1,47}$/.test(card.id) ||
            card.id in Object.prototype
        )
            issues.push(`${label}：ID 需为 2～48 位小写字母、数字、下划线或短横线，首位为字母。`);
        if (seen.has(card.id)) issues.push(`${label}：ID「${card.id}」重复。`);
        if (card.id === LABYRINTH_SPARE_PARTS) issues.push(`${label}：该 ID 由系统备用物资使用。`);
        seen.add(card.id);
        if (card.profession !== undefined && !isCardOwner(card.profession))
            issues.push(`${label}：所属职业无效。`);
        if (card.suit !== undefined && (!canChooseCardSuit(card) ||
            (card.suit !== null && !SUITS.some(symbol => symbol === card.suit))))
            issues.push(`${label}：魔术师战斗牌的花色可选黑桃、方片、梅花、红桃或无花色。`);
        if (typeof card.name !== 'string' || !card.name.trim() || card.name.length > 18)
            issues.push(`${label}：名称需为 1～18 个字符。`);
        if (typeof card.tag !== 'string' || card.tag.length > 1024)
            issues.push(`${label}：分类说明不能超过 32 个字符。`);
        if (typeof card.text !== 'string' || card.text.length > 2048)
            issues.push(`${label}：详细描述需为 80 字以内的文本。`);
        if (card.summary !== undefined && typeof card.summary !== 'string')
            issues.push(`${label}：简述需为文本。`);
        if (card.ruleFontSize !== undefined && CARD_RULE_SIZES.indexOf(card.ruleFontSize) < 0)
            issues.push(`${label}的描述字号需为 8～15.5 号，按半号调整。`);
        if (!integer(card.cost, 0, 99)) issues.push(`${label}：费用需为 0～99 的整数。`);
        if (!integer(card.weight, 0, maxWeight)) issues.push(`${label}：重量需为 0～${maxWeight} 的整数。`);
        if (!integer(card.initialCount, 0, 8)) issues.push(`${label}：初始数量需为 0～8 的整数。`);
        if (typeof card.reward !== 'boolean') issues.push(`${label}：奖励池设置无效。`);
        if (card.rarity !== undefined &&
            (CARD_RARITIES.indexOf(card.rarity) < 0 || (card.role !== 'normal' && card.role !== 'supply')))
            issues.push(`${label}：战斗卡与物资卡的稀有度须为普通、稀有或罕见。`);
        if (card.rewardWeight !== undefined &&
            (typeof card.rewardWeight !== 'number' || !Number.isFinite(card.rewardWeight) ||
                card.rewardWeight < 0.01 || card.rewardWeight > 100))
            issues.push(`${label}：奖励权重需为 0.01～100 的数值。`);
        if (card.weaponSlots !== undefined && !integer(card.weaponSlots, 1, limits.combat.weaponCapacity))
            issues.push(`${label}：武器槽占用数需为 1～${limits.combat.weaponCapacity} 的整数。`);
        if ((card.rageWeapon !== undefined && (card.effect?.type !== 'equip' || typeof card.rageWeapon !== 'boolean')) ||
            (card.generateEvery !== undefined && (card.effect?.type !== 'equip' || !integer(card.generateEvery, 1, 99))))
            issues.push(`${label}：武器蓄势开关或生成间隔无效。`);
        if (card.chapter !== undefined && (card.chapter !== 'ashen-labyrinth' || card.initialCount !== 0 ||
            !(card.role === 'supply' || (card.role === 'normal' && !card.reward))))
            issues.push(`${label}：地下迷宫战斗牌通过起手和发现牌组投放，物资卡通过搜刮投放。`);
        if (card.art !== undefined && ART_IDS.indexOf(card.art) < 0) issues.push(`${label}：请选择现有插画。`);
        if (card.artKey !== undefined &&
            (typeof card.artKey !== 'string' || !/^[a-z][a-z0-9_-]{0,63}$/.test(card.artKey)))
            issues.push(`${label}：专用插画编号无效。`);
        if (card.color !== undefined && (typeof card.color !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(card.color)))
            issues.push(`${label}：颜色格式无效。`);
        if (['basic', 'normal', 'temporary', 'cash', 'supply'].indexOf(card.role) < 0)
            issues.push(`${label}：卡牌身份无效。`);
        if (card.canSynthesize !== undefined && typeof card.canSynthesize !== 'boolean')
            issues.push(`${label}：合成材料设置无效。`);
        if (card.canSynthesize && (card.chapter || !isBattleCard(card)))
            issues.push(`${label}：只有合成探索可用的战斗卡可以作为材料。`);
        if (card.synthesisOnly !== undefined &&
            (card.synthesisOnly !== true || card.chapter || card.initialCount ||
                (card.role !== 'normal' && card.role !== 'temporary')))
            issues.push(`${label}：合成探索专用牌应为普通牌或临时牌，且不加入初始牌组。`);
        if (card.oncePerBattle !== undefined &&
            (card.oncePerBattle !== true || !isBattleCard(card) ||
                ['heal', 'strength', 'skill', 'block', 'draw'].indexOf(card.effect?.type) < 0))
            issues.push(`${label}：消耗需要配置在技能牌上。`);
        if (card.supplyValue !== undefined && !integer(card.supplyValue, 1, 999))
            issues.push(`${label}：兑换物资点需为 1～999 的整数。`);
        if (Object.prototype.hasOwnProperty.call(SYSTEM_ROLES, card.id)) {
            if (card.role !== SYSTEM_ROLES[card.id])
                issues.push(`${label}：系统卡牌的身份不能更改。`);
        } else if (card.role === 'basic' || card.role === 'cash')
            issues.push(`${label}：新卡请选择普通牌、临时牌或物资牌。`);
        const effect = card.effect;
        if (
            !effect ||
            typeof effect !== 'object' ||
            !Object.prototype.hasOwnProperty.call(EFFECT_NAMES, effect.type)
        ) {
            issues.push(`${label}：效果类型无效。`);
            continue;
        }
        if (
            ['damage', 'block', 'heal', 'draw', 'strength'].indexOf(effect.type) >= 0 &&
            !integer(effect.amount, 1, 999)
        )
            issues.push(`${label}：效果数值需为 1～999 的整数。`);
        if (effect.block !== undefined && !integer(effect.block, 1, 999))
            issues.push(`${label}：复合格挡数值需为 1～999 的整数。`);
        if (['equip', 'none', 'skill', 'power'].indexOf(effect.type) >= 0 && effect.amount !== 0)
            issues.push(`${label}：此类型的效果数值应为 0。`);
        if (effect.block !== undefined && effect.type !== 'damage')
            issues.push(`${label}：只有伤害牌可以同时配置格挡效果。`);
        if (effect.hits !== undefined && (effect.type !== 'damage' || !integer(effect.hits, 2, 20)))
            issues.push(`${label}：多段攻击的段数需为 2～20。`);
        if (effect.equippedStrength !== undefined &&
            (effect.type !== 'equip' || !integer(effect.equippedStrength, 1, 999)))
            issues.push(`${label}：武器的装备力量需为 1～999 的整数。`);
        const fist = validateFistCard(card, issues);
        const warrior = effect.warrior;
        if (warrior !== undefined) {
            const rule = warrior?.rule as WarriorRule;
            const spec = Object.prototype.hasOwnProperty.call(WARRIOR_RULES, rule) && WARRIOR_RULES[rule];
            if (!spec || spec[0].split('|').indexOf(effect.type) < 0 || effect.labyrinth ||
                (spec[1] >= 1 ? !integer(warrior.value, 1, 999) : warrior.value !== undefined) ||
                (spec[1] === 2 ? !integer(warrior.extra, 1, 999) : warrior.extra !== undefined) ||
                (rule === 'bloodWeak' && warrior.value > 100))
                issues.push(label + '：战士牌的机制、类型或数值无效。');
        }
        const addition = effect.labyrinth;
        if (addition !== undefined) {
            const types = addition && Object.prototype.hasOwnProperty.call(LABYRINTH_RULES, addition.rule)
                ? LABYRINTH_RULES[addition.rule as LabyrinthRule] as readonly string[]
                : [];
            if (card.chapter !== 'ashen-labyrinth' || types.indexOf(effect.type) < 0 ||
                !integer(addition?.amount, 1, 12) ||
                (addition.rule === 'calm-block' ? !integer(addition.threshold, 1, 12) : addition.threshold !== undefined))
                issues.push(`${label}：地下迷宫的附加效果、数值或条件无效。`);
        } else if ((effect.type === 'skill' || effect.type === 'power') && !fist && !warrior)
            issues.push(`${label}：技能和能力需要配置可执行的效果。`);
        if (
            (effect.bonusWhen !== undefined || effect.bonus !== undefined) &&
            (effect.type !== 'damage' ||
                ['after-attack', 'behind-cover'].indexOf(effect.bonusWhen) < 0 ||
                !integer(effect.bonus, 1, 99))
        )
            issues.push(`${label}：攻击加成的触发条件或数值无效。`);
        if (
            effect.extraDraw !== undefined &&
            (effect.type !== 'damage' || !integer(effect.extraDraw, 1, 6))
        )
            issues.push(`${label}：追加抽牌须为攻击效果，数量为 1～6。`);
        if (effect.rage !== undefined) {
            const rage = effect.rage;
            if (effect.type !== 'damage' || !integer(rage.threshold, 1, 20))
                issues.push(`${label}：蓄势效果必须配置在伤害牌上，并设置有效阈值。`);
            if (rage.damage !== undefined && !integer(rage.damage, 1, 999))
                issues.push(`${label}：蓄势强化伤害需为 1～999 的整数。`);
            if (
                rage.damagePercentMaxHp !== undefined &&
                (typeof rage.damagePercentMaxHp !== 'number' || rage.damagePercentMaxHp <= 0 || rage.damagePercentMaxHp > 1)
            )
                issues.push(`${label}：蓄势百分比伤害需为 0～1 之间的小数。`);
            if (rage.copyDefenseTimes !== undefined && !integer(rage.copyDefenseTimes, 1, 9))
                issues.push(`${label}：防御复制次数需为 1～9 的整数。`);
        }
        if (
            card.role === 'temporary' &&
            (card.initialCount !== 0 ||
                card.reward ||
                card.weight !== 0 ||
                ['damage', 'block', 'heal'].indexOf(effect.type) < 0)
        )
            issues.push(
                `${label}：临时牌重量为 0，不进入初始卡组或奖励池，效果限于伤害、格挡和修复。`
            );
        if (card.role !== 'normal' && card.role !== 'supply' && card.reward)
            issues.push(`${label}：只有普通牌和物资牌能进入奖励池。`);
        if (card.role === 'supply' && (card.initialCount || card.cost || effect.type !== 'none'))
            issues.push(`${label}：物资牌只从搜刮获得，初始数量和费用为 0，效果请选择“无”。`);
        if (card.role === 'supply' && !integer(card.weight, 1, maxWeight))
            issues.push(`${label}：物资卡重量需为 1～${maxWeight} 的整数。`);
        if (card.role === 'supply' && !integer(card.supplyValue ?? 1, 1, 999))
            issues.push(`${label}：物资牌必须设置 1～999 点兑换值。`);
        if (effect.type === 'none' && card.role !== 'cash' && card.role !== 'supply')
            issues.push(`${label}：普通牌需要可执行的效果。`);
        if (card.weaponSlots !== undefined && effect.type !== 'equip')
            issues.push(`${label}：只有武器牌可以配置武器槽占用数。`);
        if (
            card.id === 'attack' &&
            (effect.type !== 'damage' ||
                card.cost !== 0 ||
                card.weight !== 0 ||
                card.initialCount < 1)
        )
            issues.push('基础攻击必须保留免费、零重量的伤害能力，并至少初始携带一张。');
        if (
            card.id === 'dodge' &&
            (effect.type !== 'block' ||
                card.cost !== 0 ||
                card.weight !== 0 ||
                card.initialCount < 1)
        )
            issues.push('基础躲避必须保留免费、零重量的格挡能力，并至少初始携带一张。');
        if (
            card.id === 'cash' &&
            (effect.type !== 'none' || card.cost !== 0 || card.initialCount !== 1)
        )
            issues.push('现金必须保留一张初始遗物，费用为 0。');
        if (card.id === 'slash' && effect.type !== 'damage') issues.push('挥砍必须保留伤害效果。');
        cards.push({
            id: card.id,
            profession: cardProfession(card),
            ...(card.suit !== undefined ? { suit: card.suit } : {}),
            name: typeof card.name === 'string' ? card.name.trim() : '',
            tag: card.tag,
            cost: card.cost,
            weight: card.weight,
            text: card.text,
            ...(typeof card.summary === 'string' && card.summary.trim()
                ? { summary: card.summary.trim() }
                : {}),
            color: card.color,
            art: card.art,
            ...(card.artKey ? { artKey: card.artKey } : {}),
            ...(card.ruleFontSize !== undefined ? { ruleFontSize: card.ruleFontSize } : {}),
            role: card.role,
            initialCount: card.initialCount,
            reward: card.reward,
            ...(card.rarity !== undefined ? { rarity: card.rarity } : {}),
            ...(card.rewardWeight !== undefined ? { rewardWeight: card.rewardWeight } : {}),
            ...(card.synthesisOnly ? { synthesisOnly: true } : {}),
            ...(card.oncePerBattle ? { oncePerBattle: true } : {}),
            ...(effect.type === 'equip' ? { weaponSlots: card.weaponSlots ?? 1 } : {}),
            ...(card.rageWeapon !== undefined ? { rageWeapon: card.rageWeapon } : {}),
            ...(card.generateEvery !== undefined ? { generateEvery: card.generateEvery } : {}),
            ...(card.role === 'supply' ? { supplyValue: card.supplyValue ?? 1 } : {}),
            ...(card.canSynthesize === true ? { canSynthesize: true } : {}),
            ...(card.chapter ? { chapter: card.chapter } : {}),
            ...(fist ? { fist } : {}),
            effect: {
                type: effect.type,
                amount: effect.amount,
                ...(effect.hits !== undefined ? { hits: effect.hits } : {}),
                ...(effect.equippedStrength !== undefined ? { equippedStrength: effect.equippedStrength } : {}),
                ...(effect.type === 'equip'
                    ? {
                          ...(Array.isArray(effect.generatedCards)
                              ? { generatedCards: effect.generatedCards.slice() }
                              : {}),
                          ...(effect.generatedCard ? { generatedCard: effect.generatedCard } : {}),
                      }
                    : {}),
                ...(effect.block !== undefined ? { block: effect.block } : {}),
                ...(effect.bonusWhen ? { bonusWhen: effect.bonusWhen, bonus: effect.bonus } : {}),
                ...(effect.extraDraw ? { extraDraw: effect.extraDraw } : {}),
                ...(warrior ? { warrior: { ...warrior } } : {}),
                ...(effect.rage ? { rage: { ...effect.rage } } : {}),
                ...(addition ? { labyrinth: {
                    rule: addition.rule,
                    amount: addition.amount,
                    ...(addition.threshold === undefined ? {} : { threshold: addition.threshold }),
                } } : {}),
            },
        });
    }
    for (const id of Object.keys(SYSTEM_ROLES))
        if (!seen.has(id)) issues.push(`系统卡牌「${id}」不能删除。`);
    const definitions: Record<string, CardDefinition> = Object.create(null);
    for (const card of cards) definitions[card.id] = card;
    validateFistSet(cards, issues);
    for(const card of cards) {
        const fields=cardValues(card,definitions);
        for(const [key,label,max] of [['tag','分类标签',32],['text','详细描述',80],['summary','卡面简述',Infinity]] as const){
            const line=card[key];
            if(typeof line!=='string')continue;
            for(const issue of textIssues(line,fields))issues.push(card.name+'：'+label+' · '+issue);
            if(renderText(line,fields).length>max)issues.push(card.name+'：'+label+'显示长度超过 '+max+' 字。');
        }
    }
    for (const card of cards) {
        if (card.effect.type !== 'equip') continue;
        const generated = generatedCards(card.effect);
        if (card.effect.warrior?.rule === 'bound-fist' || card.effect.warrior?.rule === 'random-fist') {
            if (generated.length || !cards.some(c => c.fist?.type === 'move'))
                issues.push(card.name + '：拳套需要基础拳牌，由招式决定生成牌。');
            continue;
        }
        if (!generated.length) issues.push(`${card.name}：装备至少需要引用一张临时生成牌。`);
        if (new Set(generated).size !== generated.length)
            issues.push(`${card.name}：装备生成牌不能重复配置。`);
        for (const id of generated)
            if (definitions[id]?.role !== 'temporary')
                issues.push(`${card.name}：装备必须引用存在的临时牌「${id}」。`);
    }
    if (typeof input.fixedReward !== 'string' || definitions[input.fixedReward]?.role !== 'normal' ||
        definitions[input.fixedReward]?.chapter || definitions[input.fixedReward]?.synthesisOnly || definitions[input.fixedReward]?.fist)
        issues.push('固定搜刮奖励必须引用一张存在的普通牌。');
    if (!cards.some((card) => card.role === 'normal' && card.reward))
        issues.push('奖励池至少需要一张普通牌。');
    if (cards.reduce((sum, card) => sum + card.initialCount, 0) > 30)
        issues.push('初始卡牌数量不能超过 30 张。');
    const recipes = validateRecipes(input.recipes, definitions, issues);
    const rawLabyrinth = input.labyrinth as { starter?: Record<string, number>; warriorSharedStarter?: boolean; warriorExtras?: Record<string, number>; discoveryPool?: unknown; enemyActions?: unknown } | undefined;
    let labyrinth: LabyrinthCatalog | undefined;
    if (rawLabyrinth !== undefined) {
        const eligibleStarter = (value: unknown) =>
            typeof value === 'string' && definitions[value]?.chapter === 'ashen-labyrinth' && definitions[value].role === 'normal';
        const eligibleReward = (value: unknown) =>
            typeof value === 'string' && isLabyrinthRewardCard(definitions[value]);
        const starter = rawLabyrinth?.starter;
        if (!starter || typeof starter !== 'object' || Array.isArray(starter) ||
            !Object.keys(starter).length ||
            Object.keys(starter).some((id) => !eligibleStarter(id) || !integer(starter[id], 1, 20)) ||
            !Object.keys(starter).some((id) => definitions[id]?.effect.type === 'damage'))
            issues.push('地下迷宫的基础牌组无效，至少需要一张攻击牌。');
        const extra = rawLabyrinth.warriorExtras;
        const warriorSharedStarter = rawLabyrinth.warriorSharedStarter;
        if (warriorSharedStarter !== undefined && typeof warriorSharedStarter !== 'boolean')
            issues.push('战士共用起手开关必须为布尔值。');
        if (extra !== undefined && (!extra || typeof extra !== 'object' || Array.isArray(extra) ||
            Object.keys(extra).some(id => !eligibleReward(id) || !integer(extra[id], 1, 20))))
            issues.push('追加初始牌需要引用现有普通战斗牌，每种 1 至 20 张。');
        const discoveryPool = rawLabyrinth?.discoveryPool;
        if (!Array.isArray(discoveryPool) || new Set(discoveryPool).size !== discoveryPool.length ||
            !discoveryPool.every(eligibleReward))
            issues.push('焦土迷宫奖励池需要引用不同的普通战斗牌。');
        else labyrinth = { ...(warriorSharedStarter !== undefined ? { warriorSharedStarter } : {}), starter: { ...starter }, warriorExtras: { ...extra }, discoveryPool: [...discoveryPool] };
        if (rawLabyrinth?.enemyActions !== undefined)
            issues.push('怪物动作已移到 enemies.json，请在怪物动作页单独编辑。');
    }
    if (issues.length) throw new CatalogError(issues);
    return {
        version: 1,
        fixedReward: String(input.fixedReward),
        cards,
        recipes,
        ...(labyrinth ? { labyrinth } : {}),
    };
}

export function installCatalog(raw: unknown): Catalog {
    const next = snapshotData(validateCatalog(raw));
    const definitions = runtimeCardDefinitions(next).map(card => freezeData(playableCard(card)));
    for (const id of Object.keys(CARD)) delete CARD[id];
    REWARD_POOL.length = 0;
    INITIAL_DECK.length = 0;
    for (const card of definitions) {
        CARD[card.id] = card;
        if (card.reward && card.role !== 'supply' && !card.fist) REWARD_POOL.push(card.id);
        for (let count = 0; count < card.initialCount; count++) INITIAL_DECK.push(card.id);
    }
    for (const card of SUIT_CARDS) CARD[card.id] = card;
    current = next;
    return next;
}
export function getCatalog(): Catalog {
    if (!current) throw new Error('卡牌配置尚未加载。');
    return current;
}
export function effectSummary(
    card: CardDefinition,
    definitions: Record<string, CardDefinition> = CARD
): string {
    if (suitCard(card.id)) return card.text;
    const effect = card.effect;
    let primary = '';
    if (effect.type === 'damage') {
        primary = effect.hits ? say('multiHit', effect.amount, effect.hits) : say('hit', effect.amount);
        if (effect.block) primary += say('gainBlock', effect.block);
        if (effect.extraDraw) primary += say('extraDraw', effect.extraDraw);
    }
    if (effect.type === 'draw') primary = say('drawAmount', effect.amount);
    if (effect.type === 'block') primary = say('blockAmount', effect.amount);
    if (effect.type === 'strength') primary = say('gainStrength', effect.amount);
    if (effect.warrior && (effect.type === 'skill' || effect.type === 'power' ||
        (effect.type === 'equip' && !generatedCards(effect).length))) return displayCard(card, definitions).text;
    if (effect.type === 'skill' && card.fist?.type === 'support') return displayCard(card,definitions).text;
    if (effect.labyrinth) {
        const { rule, amount, threshold } = effect.labyrinth;
        const effects: Record<LabyrinthRule, string> = {
            'blood-erosion': say('erosion', amount),
            calm: say('calm', amount),
            'temporary-calm': say('temporaryCalm', amount),
            'gain-stamina': say('stamina', amount),
            'next-skill-free': say('freeSkill'),
            'calm-block': say('calmBlock', threshold, amount),
            'discard-to-top': say('discardToTop'),
            'draw-on-defer': say('drawOnDefer', amount),
            'temporary-to-block': say('convertBlock', amount),
            'raise-calm-limit': say('raiseCalm', amount),
            'calibrate-attack': say('calibrateAttack'),
            'block-per-spent-calm': say('blockSpent', amount),
            'deferred-damage': say('deferAttack', amount),
            'deferred-draw': say('deferDraw', amount),
            'retain-hand': say('retainCounter'),
            'deferred-counter': say('counter', amount),
        };
        return [primary, effects[rule]].filter(Boolean).join('，');
    }
    if (primary) return primary;
    if (effect.type === 'heal') return say('healAmount', effect.amount);
    if (effect.type === 'equip') {
        const generated = generatedCards(effect).map(
            (id) => definitions[id]?.name ?? id
        );
        const strength = effect.equippedStrength ? say('armedStrength', effect.equippedStrength) : '';
        const delay = card.generateEvery ?? 1;
        if (delay > 1) return say('intervalProducts', strength, delay, generated.join('」「'));
        return say('products', strength, generated.join('」「'));
    }
    return card.role === 'supply' ? say('redeem', card.supplyValue ?? 1) : say('discardLegacy');
}
export function cardReferences(catalog: Catalog, id: string): string[] {
    const card = catalog.cards.find((card) => card.id === id),
        refs: string[] = [];
    if (card?.initialCount) refs.push(`初始卡组 ${card.initialCount} 张`);
    if (card?.reward) refs.push('随机奖励池');
    if (card?.fist?.type === 'move' || card?.fist?.type === 'finisher') refs.push('拳流派连段');
    if (catalog.labyrinth?.starter[id]) refs.push(`存档兼容引用 ${catalog.labyrinth.starter[id]} 张`);
    if (catalog.labyrinth?.warriorExtras?.[id]) refs.push(`追加初始牌 ${catalog.labyrinth.warriorExtras[id]} 张`);
    if ((catalog.labyrinth?.discoveryPool.indexOf(id) ?? -1) >= 0) refs.push('战斗奖励池');
    if (catalog.fixedReward === id) refs.push('固定搜刮奖励');
    for (const source of catalog.cards)
        if (generatedCards(source.effect).indexOf(id) >= 0) refs.push(`${source.name}的生成牌`);
    for (const recipe of catalog.recipes ?? []) {
        if (recipe.materials.some(({ card }) => card === id)) refs.push(`配方 ${recipe.id} 的材料`);
        if (recipe.products.some(({ card }) => card === id)) refs.push(`配方 ${recipe.id} 的产物`);
    }
    return refs;
}

export type CardConditionState = 'none' | 'unmet' | 'ready';

const CONDITIONAL_LABYRINTH_RULES: ReadonlySet<string> = new Set([
    'calm-block',
    'temporary-to-block',
    'deferred-damage',
    'deferred-draw',
    'deferred-counter',
    'discard-to-top',
    'retain-hand',
]);

/** Whether this card has an explicit in-battle prerequisite that unlocks or boosts its effect. */
export function hasCardCondition(card: CardDefinition): boolean {
    if (suitCard(card.id)) return true;
    const effect = card.effect;
    if (effect.warrior && ['slash','dragonSlash','lastSweep','lastDraw','lastBlood','lastRetrieve','prepare',
        'safeBlock','payBlock','generatedFree','armed','veteran','bloodDraw'].indexOf(effect.warrior.rule) >= 0) return true;
    if (effect.bonusWhen || effect.rage) return true;
    if (effect.labyrinth && CONDITIONAL_LABYRINTH_RULES.has(effect.labyrinth.rule)) return true;
    return card.fist?.type === 'move' || card.fist?.type === 'support';
}
