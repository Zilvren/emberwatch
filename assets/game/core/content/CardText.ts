import { FIST_TARGET_COUNT, type CardDefinition } from './CardTypes';
import limits from '../../../config/gameplay/limits.json';
import { phrases } from './GameText';
import { gameValues, renderText, type Values } from './RuleText';

const say = phrases('CardText');

export function generatedCards(effect: CardDefinition['effect']): string[] {
    if (
        effect.generatedCard &&
        Array.isArray(effect.generatedCards) &&
        effect.generatedCards.length === 1 &&
        effect.generatedCards[0] !== effect.generatedCard
    )
        return [effect.generatedCard];
    if (Array.isArray(effect.generatedCards)) return effect.generatedCards.slice();
    return effect.generatedCard ? [effect.generatedCard] : [];
}

type Cards = Readonly<Record<string, CardDefinition>>;
type CombatCopy = Pick<typeof limits, 'combat' | 'fist'>;

function list(names: readonly string[], conjunction: string): string {
    return names.length <= 1
        ? names.join('')
        : names.slice(0, -1).join('、') + conjunction + names[names.length - 1];
}

export function moveNames(cards: Cards, moves: readonly string[], conjunction = '或'): string {
    const names: Record<string, string> = {};
    for (const id of Object.keys(cards)) {
        const card = cards[id];
        if (card.fist?.type === 'move' && card.role !== 'temporary')
            names[card.fist.move] = card.name;
    }
    return list(
        moves.map((key) => names[key] ?? key),
        conjunction
    );
}

export function fetchNames(cards: Cards, choices: readonly string[]): string {
    const names = moveNames(cards, choices);
    const hooks = ['left-hook', 'right-hook', 'uppercut'];
    return choices.length === hooks.length && hooks.every((id) => choices.indexOf(id) >= 0)
        ? say('hooks')
        : names;
}

function chainSizes(paths: Readonly<Record<string, string>>, target: string): string {
    const sizes = new Set<number>();
    for (const key of Object.keys(paths))
        if (paths[key] === target) sizes.add(key.split('+').length);
    return (
        [...sizes]
            .sort()
            .map((size) => '零一二三四五六七八九'[size] ?? String(size))
            .join('/') || say('unbound')
    );
}

export function cardValues(
    card: CardDefinition,
    definitions: Cards,
    shared: Values = gameValues,
    rules: CombatCopy = limits
): Values {
    const e = card.effect,
        f = card.fist;
    const values: Record<string, number | string> = {
        cost: card.cost,
        amount: e.amount,
        weight: card.role === 'supply' ? card.weight : 0,
        initialCount: card.initialCount,
        rewardWeight: card.rewardWeight ?? 1,
    };
    if (card.role === 'supply') values.supplyValue = card.supplyValue ?? 1;
    if (e.type === 'damage') {
        values.hits = e.hits ?? 1;
        values.total = e.amount * (e.hits ?? 1);
        values.block = e.block ?? 0;
        values.bonus = e.bonus ?? 0;
        values.extraDraw = e.extraDraw ?? 0;
        if (e.rage) {
            const rage = e.rage;
            values.rageThreshold = rage.threshold;
            values.rageWhen =
                rage.threshold === rules.combat.rageLimit
                    ? say('fullRage')
                    : say('threshold', rage.threshold);
            values.rageDamage = rage.damage ?? e.amount;
            values.ragePercent = Number(((rage.damagePercentMaxHp ?? 0) * 100).toFixed(10));
            values.copyTimes = rage.copyDefenseTimes ?? 0;
        }
    }
    if (e.type === 'block') values.block = e.amount;
    if (e.type === 'equip') {
        const every = card.generateEvery ?? 1;
        const ids = generatedCards(e);
        const names = ids.map((id) => definitions[id]?.name ?? id);
        values.weaponSlots = card.weaponSlots ?? 1;
        values.strength = e.equippedStrength ?? 0;
        values.generateEvery = every;
        values.generatedCount = names.length;
        values.generatedNames = list(names, '和');
        values.generation = every === 1 ? say('each') : say('period', every);
        values.firstGeneration = every === 1 ? say('next') : say('cycle', every);
    }
    if (e.warrior) {
        values.skillValue = e.warrior.value ?? 0;
        values.skillExtra = e.warrior.extra ?? 0;
        if (e.warrior.rule === 'blade')
            values.edgeCap = definitions[generatedCards(e)[0]]?.effect.warrior?.value ?? 0;
    }
    if (e.labyrinth) {
        values.labAmount = e.labyrinth.amount;
        if (e.labyrinth.threshold !== undefined) values.labThreshold = e.labyrinth.threshold;
    }
    if (f?.type === 'finisher') {
        values.comboSize = chainSizes(rules.fist.combos, f.combo);
        values.temporaryCost = f.temporaryCost;
        if (f.counter) {
            values.partial = f.counter.partial;
            values.extra = f.counter.extra;
            values.counterExtra = f.counter.extra ? say('retaliate', f.counter.extra) : '';
        }
        values.damagePerHit = f.damagePerHit ?? 0;
        values.blockPerCard = f.blockPerCard ?? 0;
    }
    if (f?.type === 'support') {
        values.pickCount = FIST_TARGET_COUNT;
        values.stanceMoves = moveNames(definitions, rules.fist.stance);
        values.fetchMoves = fetchNames(definitions, rules.fist.fetch);
    }
    return { ...values, ...shared };
}

/** Only source data keeps templates. Each installed runtime graph owns a rendered snapshot. */
export function displayCard(
    card: CardDefinition,
    definitions: Cards,
    shared: Values = gameValues,
    rules: CombatCopy = limits
): CardDefinition {
    if (![card.tag, card.text, card.summary].some((s) => s && s.indexOf('{') >= 0)) return card;
    const fields = cardValues(card, definitions, shared, rules);
    return {
        ...card,
        tag: renderText(card.tag, fields),
        text: renderText(card.text, fields),
        ...(card.summary === undefined ? {} : { summary: renderText(card.summary, fields) }),
    };
}
