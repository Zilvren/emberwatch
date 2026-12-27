import type { GameReadModel } from '../../core/GameReadModel';
import type { EnemyView } from '../../core/state/EnemyState';
import { activeEffects } from '../../core/state/SuitState';
import { SUIT_BALANCE } from '../../core/content/SuitExpedition';
import { phrases } from '../InterfaceText';
import hud from '../../../config/presentation/battle-hud.json';

const say = phrases('BattleVitals');
export type VitalIcon =
    'guard' | 'armor' | 'reduction' | 'prevent' | 'strength' | 'counter' | 'weak' | 'vulnerable';
export interface VitalEffect {
    icon: VitalIcon;
    amount: number;
}

export interface BattleVitalsView {
    hp: number;
    max: number;
    defense: VitalEffect;
    effects: VitalEffect[];
}

/** State attached to a combatant only. Do not turn innate abilities or class resources into badges. */
export function battleVitals(game: GameReadModel, enemy?: EnemyView): BattleVitalsView {
    const battle = game.battle!;
    const state = activeEffects(battle);
    const effects: VitalEffect[] = [];
    const add = (icon: VitalIcon, amount?: number) => {
        if (amount && amount > 0) effects.push({ icon, amount });
    };
    if (enemy) {
        add('weak', enemy.weak);
        add('vulnerable', enemy.vulnerable);
        return {
            hp: enemy.hp,
            max: enemy.maxHp,
            defense: { icon: 'armor', amount: enemy.armor ?? 0 },
            effects,
        };
    }
    add('reduction', state?.turn.reduction);
    add('prevent', state?.preventHits);
    add('strength', game.strength);
    add('counter', battle.fist?.counters.length);
    add('weak', state?.playerWeak);
    add('vulnerable', state?.playerVulnerable);
    return {
        hp: game.health,
        max: game.maxHealth,
        defense: { icon: 'guard', amount: battle.block },
        effects,
    };
}

export function vitalExplanation(effect: VitalEffect, player: boolean) {
    const { icon, amount } = effect;
    const entry = (name: string, value: string, body: string) => ({
        title: name + '    ' + value,
        body,
    });
    switch (icon) {
        case 'guard':
            return entry(say('guard'), say('points', amount), say('guardTip'));
        case 'armor':
            return entry(say('armor'), say('points', amount), say('armorTip'));
        case 'weak':
            return entry(say('weak'), say('turns', amount), say('weakTip'));
        case 'vulnerable':
            return entry(
                say('vulnerable'),
                say('turns', amount),
                say('vulnerableTip', player ? SUIT_BALANCE.vulnerablePercent - 100 : 50)
            );
        case 'reduction':
            return entry(say('reduction'), say('points', amount), say('reductionTip', amount));
        case 'prevent':
            return entry(say('prevent'), say('times', amount), say('preventTip'));
        case 'strength':
            return entry(say('strength'), say('points', amount), say('strengthTip'));
        case 'counter':
            return entry(say('counter'), say('times', amount), say('counterTip'));
    }
}

export function vitalSlots(count: number) {
    const { barWidth, statusGap } = hud.vitals;
    const step = Math.min(statusGap, (barWidth - 42) / Math.max(1, count - 1));
    return { first: 21 - barWidth / 2, step, scale: Math.min(1, step / 40) };
}
