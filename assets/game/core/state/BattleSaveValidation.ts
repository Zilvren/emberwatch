import { validateWarriorBattle, validWarriorChoice } from './WarriorState';
import limits from '../../../config/gameplay/limits.json';
import { requireValue, integer, object, flag, list } from './SaveFields';
import type { GameState } from './GameState';
import { hasId, type GameScenario } from '../content/GameScenario';
import { expeditionStamina, isSuitScenario } from '../content/SuitExpedition';
import { relicBonus } from '../content/ExpeditionRelics';
import { DEFAULT_PROFESSION, usesDie } from '../content/Professions';
import { suitCard, usesNeutralScript } from '../content/SuitCards';
import { activeEffects, validateSuitState } from './SuitState';
import { validateEncounter } from '../queries/EncounterQueries';
import { validEnemyActions } from '../content/EnemyCatalog';
import { stepIntent, battleEnemies, hasLivingEnemy } from '../queries/BattleQueries';
import type { BattleEnemy } from './EnemyState';
import {
    FIST_MOVES,
    fistFinisherFor,
    fistMove,
    fistSupport,
    fistTargetMatches,
} from '../content/FistCards';
import type { CardDefinition } from '../content/CardCatalog';
import type { Battle, CombatCard } from '../RulesTypes';
const {
    calmLimit: CALM_LIMIT,
    calmPerTurn: CALM_PER_TURN,
    maxCalmLimit: MAX_CALM_LIMIT,
    maxStamina: MAX_BONUS_STAMINA,
} = limits.combat;

export function validateSavedBattle(
    s: GameState,
    scenario: GameScenario,
    definitions: Readonly<Record<string, CardDefinition>>,
    validateCard: (card: CombatCard) => void
): void {
    const fistUnlocks = s.fistUnlocks ?? [];
    requireValue((s.phase === 'battle') === (s.battle !== null), 'battle phase');
    if (s.battle) {
        const b = s.battle;
        object(b, 'battle');
        if (b.companions !== undefined) {
            list(b.companions, 1, 'companions');
            requireValue(
                !!(s.expeditionMap || s.extractionMap) && b.companions.length === 1,
                'encounter formation'
            );
        }
        const members=battleEnemies(b as Battle);
        const group=members.length>1?members.map(e=>e.enemy).join('+'):'';
        for (const [slot,member] of members.entries()){
            validateBattleEnemy(member, scenario, !!b.companions);
            const e=member.encounter;
            requireValue(e?.version===b.encounter?.version,'encounter rules version');
            if(e?.version===2)requireValue(e.group===group&&e.slot===slot&&
                e.companionAlive===members.some((other,i)=>i!==slot&&other.hp>0),'encounter formation state');
        }
        requireValue(hasLivingEnemy(b), 'living enemy');
        if (b.pendingEnemy !== undefined) {
            integer(b.pendingEnemy, 1, b.companions?.length ?? 0, 'pending enemy');
            requireValue(
                !!b.companions &&
                    b.companions[b.pendingEnemy - 1].hp > 0 &&
                    b.stamina === 0 &&
                    !b.cardChoice &&
                    b.calm?.deferred !== 'scheduled',
                'pending enemy action'
            );
        }
        integer(b.turn, 1, 1000000, 'turn');
        const opening = b.turn === 1;
        const extraBlock = opening ? relicBonus(s, 'scale_shield') : 0;
        const extraStamina = opening ? relicBonus(s, 'wind_wheel') : 0;
        integer(b.block, 0, b.suit ? Number.MAX_SAFE_INTEGER : 100000 + extraBlock, 'block');
        integer(b.equippedTurn, 0, b.turn, 'equippedTurn');
        const budget = expeditionStamina(s.entryTier, isSuitScenario(scenario));
        integer(b.maxStamina, budget, budget, 'maxStamina');
        integer(b.stamina, 0, b.suit ? Number.MAX_SAFE_INTEGER : MAX_BONUS_STAMINA + extraStamina, 'stamina');
        flag(b.attackedThisTurn, 'attack history');
        for (const [name, cards] of [
            ['draw', b.draw],
            ['hand', b.hand],
            ['discard', b.discard],
        ] as const) {
            list(cards, name === 'hand' ? limits.combat.handLimit : 10000, name);
            cards.forEach((card) => validateCard(card));
        }
        if (b.weapon !== null && b.weapons === undefined) {
            validateCard(b.weapon);
            requireValue(definitions[b.weapon.kind].effect.type === 'equip', 'weapon');
        }
        if (b.weapons !== undefined) {
            list(b.weapons, limits.combat.weaponCapacity, 'weapons');
            b.weapons.forEach((card) => {
                validateCard(card);
                requireValue(definitions[card.kind].effect.type === 'equip', 'weapons entry');
            });
            requireValue(
                b.weapons.reduce(
                    (slots, card) => slots + (definitions[card.kind].weaponSlots ?? 1),
                    0
                ) <= limits.combat.weaponCapacity,
                'weapon slots'
            );
        }
        if (b.gainedStrength !== undefined)
            integer(b.gainedStrength, 0, Number.MAX_SAFE_INTEGER, 'gained strength');
        if (b.rage !== undefined) integer(b.rage, 0, limits.combat.rageLimit, 'rage');
        if (b.lastDefenseCardKind !== undefined)
            requireValue(
                Object.prototype.hasOwnProperty.call(definitions, b.lastDefenseCardKind),
                'last defense card'
            );
        if (isSuitScenario(scenario)) {
            const skipped = b.calm?.skippedEnemyTurns ?? 0;
            integer(skipped, 0, b.turn - 1, 'deferred enemy turns');
            battleEnemies(b).forEach((member, slot) => {
                if (member.hp <= 0) return;
                const acted = slot < (b.pendingEnemy ?? 0);
                requireValue(member.encounter?.acted === acted &&
                    member.encounter.round === b.turn - skipped + Number(acted), 'encounter turn');
            });
        }
        const current = isSuitScenario(scenario);
        const die = current && usesDie(s.profession ?? DEFAULT_PROFESSION);
        requireValue(!!b.warrior === (current && s.profession === 'warrior'),'warrior profession');
        if (b.warrior) validateWarriorBattle(b,definitions);
        const scripted = current && !die && s.cards.some(c=>usesNeutralScript(c.kind));
        requireValue((b.suit !== undefined) === die && (b.cardEffects !== undefined) === scripted, 'profession combat state');
        if (die || scripted) {
            const effects = activeEffects(b)!;
            requireValue(validateSuitState(effects,b.hand,die,definitions), 'card effects');
            requireValue(!effects.choice || (!b.cardChoice && b.pendingEnemy === undefined), 'pending player decision');
            requireValue(effects.turn.retained.every(id=>b.hand.some(card=>card.id===id)), 'retained cards');
            for (const op of effects.stack) {
                if (op.step === 'finish' || (op.step === 'play' && op.auto)) validateCard(op.card);
            }
            if (die && !s.cards.some(c=>definitions[c.kind].role !== 'supply' && !suitCard(c.kind))) {
                requireValue(!b.cardChoice && !b.fist && !b.calm && !b.weapon &&
                    !b.weapons?.length && !b.pendingEquip, 'four-suit combat');
                return;
            }
        }
        const calm = b.calm!;
        object(calm, 'calm');
        integer(calm.limit, CALM_LIMIT, MAX_CALM_LIMIT, 'calm limit');
        integer(calm.persistent, 0, calm.limit, 'persistent calm');
        integer(calm.temporary, 0, calm.limit - calm.persistent, 'temporary calm');
        integer(calm.applied, 0, CALM_PER_TURN, 'calm applied this turn');
        integer(calm.spent, 0, MAX_CALM_LIMIT + CALM_PER_TURN, 'calm spent this turn');
        integer(calm.guardPerLayer, 0, 12, 'guard per layer');
        integer(calm.drawOnDefer, 0, limits.combat.drawOnDeferLimit, 'draw on defer');
        integer(calm.counter, 0, 12, 'deferred counter');
        flag(calm.calibrated, 'calibrated');
        flag(calm.freeSkill, 'free skill');
        requireValue([null, 'scheduled', 'extra-turn'].indexOf(calm.deferred) >= 0, 'defer state');
        requireValue(
            calm.retained === null || b.hand.some((c) => c.id === calm.retained),
            'retained hand card'
        );
        validateFistBattle(b, definitions, fistUnlocks);
        if (b.cardChoice !== undefined) {
            const choice = b.cardChoice;
            object(choice, 'combat card choice');
            list(choice.ids, 10000, 'combat choice ids');
            const choices =
                choice.mode === 'discard-to-top'
                    ? b.discard
                    : choice.mode === 'retain-hand'
                      ? b.hand
                      : choice.mode === 'replace-weapon'
                        ? (b.weapons ?? (b.weapon ? [b.weapon] : []))
                        : null;
            requireValue(
                choice.ids.length > 0 &&
                    new Set(choice.ids).size === choice.ids.length &&
                    (choices
                        ? choice.ids.every((id) => choices.some((c) => c.id === id))
                        : choice.mode === 'warrior' ? validWarriorChoice(b,definitions) : isFistChoiceValid(b, definitions)),
                'combat choice'
            );
            if (choice.mode === 'replace-weapon')
                requireValue(
                    b.hand.some(
                        (card) =>
                            card.id === b.pendingEquip &&
                            definitions[card.kind].effect.type === 'equip'
                    ),
                    'pending equip'
                );
            else requireValue(b.pendingEquip === undefined, 'pending equip');
        } else requireValue(b.pendingEquip === undefined, 'pending equip');
    }
}

function validateBattleEnemy(member: BattleEnemy, scenario: GameScenario, group: boolean): void {
    object(member, 'battle enemy');
    requireValue(hasId(scenario.enemies, member.enemy), 'enemy');
    integer(member.hp, group ? 0 : 1, 100000, 'hp');
    integer(member.maxHp, Math.max(1, member.hp), 100000, 'maxHp');
    if (member.armor !== undefined) integer(member.armor, 0, 100000, 'armor');
    if (member.hits !== undefined) integer(member.hits, 1, 20, 'hits');
    if (member.intentArmor !== undefined) integer(member.intentArmor, 0, 100000, 'intentArmor');
    if (member.intentGrowth !== undefined) integer(member.intentGrowth, 0, 1000, 'intentGrowth');
    if (isSuitScenario(scenario)) validateEncounter(member);
    else requireValue(member.encounter === undefined, 'legacy enemy');
    if (member.bloodErosionTurns !== undefined)
        integer(member.bloodErosionTurns, 0, Number.MAX_SAFE_INTEGER, 'blood erosion turns');
    integer(member.attack, 0, 100000, 'attack');
    integer(member.strongAttack, 0, 100000, 'strongAttack');
    flag(member.boosted, 'boosted');
    requireValue(member.intent === 'attack' || member.intent === 'prepare', 'intent');
    const sequence = member.enemySequence;
    if (sequence === undefined) return;
    object(sequence, 'enemy action sequence');
    requireValue(validEnemyActions(sequence.actions), 'enemy actions');
    integer(sequence.index, 0, sequence.actions.length - 1, 'enemy action index');
    integer(sequence.loopStart ?? 0, 0, sequence.actions.length - 1, 'enemy loop start');
    const planned = stepIntent(sequence.actions[sequence.index]);
    requireValue(
        member.intent === planned.intent && member.boosted === planned.boosted,
        'enemy action intent'
    );
}

function validateFistBattle(
    battle: Battle,
    definitions: Readonly<Record<string, CardDefinition>>,
    unlocks: readonly string[]
): void {
    const fist = battle.fist;
    if (fist === undefined) return;
    object(fist, 'fist battle');
    list(fist.moves, 3, 'fist moves');
    requireValue(
        new Set(fist.moves).size === fist.moves.length &&
            fist.moves.every((move) => FIST_MOVES.indexOf(move) >= 0) &&
            !(fist.moves.indexOf('straight') >= 0 && fist.moves.indexOf('parry') >= 0),
        'fist sequence'
    );
    const combo = fistFinisherFor(fist.moves);
    if (combo) {
        const finisher = [...battle.hand, ...battle.draw].find(
            (card) => card.id === fist.finisherId
        );
        const definition = finisher && definitions[finisher.kind];
        requireValue(
            definition?.role === 'temporary' &&
                definition.fist?.type === 'finisher' &&
                definition.fist.combo === combo,
            'live fist finisher'
        );
    } else requireValue(fist.finisherId === undefined, 'idle fist sequence');
    if (fist.lastPlayed !== undefined) {
        object(fist.lastPlayed, 'last played card');
        const card = definitions[fist.lastPlayed.kind];
        flag(fist.lastPlayed.temporary, 'last played temporary');
        requireValue(
            !!card && (!card.fist || (battle.warrior && fist.lastPlayed.temporary && card.effect.type==='damage') || fist.lastPlayed.temporary === (card.role === 'temporary')),
            'last played kind'
        );
    }
    list(fist.unlockedHere, 7, 'battle finisher unlocks');
    requireValue(
        new Set(fist.unlockedHere).size === fist.unlockedHere.length &&
            fist.unlockedHere.every((kind) => unlocks.indexOf(kind) >= 0),
        'battle finisher unlocks'
    );
    integer(fist.damageBonus, 0, Number.MAX_SAFE_INTEGER, 'fist damage bonus');
    integer(fist.blockBonus, 0, Number.MAX_SAFE_INTEGER, 'fist block bonus');
    flag(fist.recoveredStamina, 'fist recovered stamina');
    list(fist.counters, 10000, 'fist counters');
    requireValue(
        fist.counters.every((source) => {
            const kind = typeof source === 'string' ? source : source?.copied;
            if (typeof kind !== 'string') return false;
            const card = definitions[kind]?.fist;
            return card?.type === 'finisher' && !!card.counter;
        }),
        'fist counter kinds'
    );
}

function isFistChoiceValid(
    battle: Battle,
    definitions: Readonly<Record<string, CardDefinition>>
): boolean {
    const choice = battle.cardChoice!;
    if (choice.mode === 'fist-discovery')
        return (
            !!battle.fist &&
            choice.ids.length <= limits.combat.comboChoices &&
            choice.ids.every(
                (kind) => definitions[kind]?.role === 'temporary' && !!fistMove(definitions[kind])
            )
        );
    if (choice.mode === 'deck-discovery') {
        const available = [...battle.draw, ...battle.discard];
        return (
            !!battle.fist &&
            choice.ids.length <= limits.combat.comboChoices &&
            choice.ids.every((id) =>
                available.some((card) => card.id === id && !card.temporary && !!card.origin)
            )
        );
    }
    if (choice.mode === 'switch-stance' || choice.mode === 'recover-stamina') {
        const mode = choice.mode;
        return (
            (mode !== 'recover-stamina' || !battle.fist?.recoveredStamina) &&
            battle.hand.some(
                (card) =>
                    card.id === choice.sourceId && fistSupport(definitions[card.kind]) === mode
            ) &&
            choice.ids.every((id) =>
                battle.hand.some(
                    (card) => card.id === id && fistTargetMatches(mode, definitions[card.kind])
                )
            )
        );
    }
    return false;
}
