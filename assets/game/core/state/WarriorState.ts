import limits from '../../../config/gameplay/limits.json';
import type { Battle, CombatCard, WarriorBattle } from '../RulesTypes';
import { WARRIOR_RULES, type CardDefinition, type WarriorRule } from '../content/CardTypes';
import { availableTo } from '../content/Professions';
import { warriorTarget } from '../queries/WarriorQueries';
import { integer, list, object, requireValue, flag, text } from './SaveFields';

type Cards = Readonly<Record<string, CardDefinition>>;

export function newWarriorBattle(): WarriorBattle {
    return {
        powers: {},
        armor: 0,
        pendingArmor: 0,
        chargeProgress: 0,
        charges: 0,
        freeWeapons: 0,
        temporaryPlays: 0,
        wrathBonus: 0,
        nextDraw: 0,
        nextStamina: 0,
        generated: 0,
        turnStrength: 0,
        attacks: 0,
    };
}

export function validateWarriorBattle(b: Battle, definitions: Cards): void {
    const w = b.warrior!;
    object(w, 'warrior battle');
    const initial = newWarriorBattle();
    for (const key of Object.keys(initial) as (keyof WarriorBattle)[]) {
        if (key !== 'powers') integer(w[key], 0, Number.MAX_SAFE_INTEGER, key);
    }
    integer(w.chargeProgress, 0, limits.combat.blockPerRage - 1, 'charge progress');
    const uses = (b.weapons ?? []).reduce((highest, card) => {
        const skill = definitions[card.kind].effect.warrior;
        return skill?.rule === 'shield' ? Math.max(highest, skill.extra!) : highest;
    }, 0);
    integer(w.charges, 0, uses, 'remaining charge uses');
    if (uses)
        requireValue(w.charges > 0 === (b.rage === limits.combat.rageLimit), 'charged shield');
    else requireValue(!w.chargeProgress && !b.rage, 'shield required for charge');
    object(w.powers, 'warrior powers');
    for (const key of Object.keys(w.powers) as WarriorRule[]) {
        requireValue(WARRIOR_RULES[key]?.[0] === 'power', 'power type');
        integer(w.powers[key], 1, Number.MAX_SAFE_INTEGER, 'power amount');
    }
    if (w.shocks !== undefined) {
        list(w.shocks, 10000, 'shock amounts');
        for (const amount of w.shocks) integer(amount, 1, Number.MAX_SAFE_INTEGER, 'shock damage');
    }
    requireValue(
        (w.shocks ?? []).reduce((n, a) => n + a, 0) === (w.powers.shock ?? 0),
        'shock stacks'
    );
    if (w.playedPair !== undefined) flag(w.playedPair, 'pair used');
    if (w.playedMove !== undefined) flag(w.playedMove, 'move used');
    if (w.freeCards !== undefined) {
        list(w.freeCards, limits.combat.handLimit, 'free cards');
        requireValue(
            w.freeCards.every((id) => b.hand.some((card) => card.id === id)),
            'free card in hand'
        );
    }
    requireValue((w.attacks === 1) === !!w.firstAttack, 'first attack');
    if (w.firstAttack) {
        const card = w.firstAttack;
        text(card.id, 'replay id', 80);
        flag(card.temporary, 'replay temporary');
        const d = definitions[card.kind];
        requireValue(d?.effect.type === 'damage' && availableTo(d, 'warrior'), 'replay attack');
        validateTemporaryStats(card);
    }
}

export function validateTemporaryStats(card: Partial<CombatCard>): void {
    if (card.free !== undefined)
        requireValue(card.temporary === true && card.free === true, 'free token');
    if (card.comboEligible !== undefined)
        requireValue(card.temporary === true && card.comboEligible === true, 'combo token');
    if (card.damageBonus !== undefined) {
        requireValue(card.temporary === true, 'temporary damage');
        integer(card.damageBonus, 0, Number.MAX_SAFE_INTEGER, 'damage snapshot');
    }
}

export function validWarriorChoice(b: Battle, definitions: Cards): boolean {
    const choice = b.cardChoice;
    if (!b.warrior || choice?.mode !== 'warrior') return false;
    if (choice.sourceId) {
        const source = b.hand.find((c) => c.id === choice.sourceId);
        const targets = source && warriorTarget(b, source, definitions);
        return (
            !!targets &&
            choice.action === targets.action &&
            choice.ids.every((id) => targets.ids.indexOf(id) >= 0)
        );
    }
    switch (choice.action) {
        case 'adapt-more':
        case 'surprise':
            if (choice.action === 'adapt-more') integer(choice.amount, 1, 999, 'stamina per card');
            return choice.ids.every((id) => b.hand.some((c) => c.id === id));
        case 'retrieve':
        case 'lastRetrieve':
            return choice.ids.every((id) =>
                b.discard.some(
                    (c) =>
                        c.id === id &&
                        (choice.action === 'lastRetrieve' ||
                            definitions[c.kind].fist?.type === 'move')
                )
            );
        case 'switch-result':
        case 'continue-combo':
            return choice.ids.every((id) => {
                const d = definitions[id];
                return (
                    d?.role === 'temporary' &&
                    availableTo(d, 'warrior') &&
                    d.fist?.type === 'move' &&
                    (choice.action === 'continue-combo' ||
                        limits.fist.stance.indexOf(d.fist.move) >= 0)
                );
            });
        default:
            return false;
    }
}
