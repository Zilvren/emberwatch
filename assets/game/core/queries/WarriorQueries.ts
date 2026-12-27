import { blockAmount, type CardDefinition } from '../content/CardCatalog';
import type { Battle, CombatCard, CombatCardChoice, WarriorBattle } from '../RulesTypes';
import type { BattleEnemy } from '../state/EnemyState';
import { battleEnemies } from './BattleQueries';

type Cards = Readonly<Record<string, CardDefinition>>;
type Choice = Extract<CombatCardChoice, { mode: 'warrior' }>;

/** Select costs before spending the source card. Cancelling leaves all zones untouched. */
export function warriorTarget(b: Battle, source: CombatCard, cards: Cards): Choice | undefined {
    const action = cards[source.kind].effect.warrior?.rule;
    let targets: CombatCard[];
    switch (action) {
        case 'trade':
            targets = b.hand.filter((c) => c.temporary && c !== source);
            break;
        case 'adapt':
            targets = b.hand.filter((c) => c.id !== source.id);
            break;
        case 'fetchWeapon':
            targets = [...b.draw, ...b.discard].filter(
                (c) => cards[c.kind].effect.type === 'equip'
            );
            break;
        case 'copyAttack':
            targets = b.draw.filter((c) => !c.temporary && cards[c.kind].effect.type === 'damage');
            break;
        default:
            return;
    }
    return { mode: 'warrior', action, sourceId: source.id, ids: targets.map((c) => c.id) };
}

export function safeToBuild(b: Battle): boolean {
    return battleEnemies(b).every((e) => !e.hp || e.intent !== 'attack');
}

export function weakenedDamage(
    w: Pick<WarriorBattle, 'powers'> | undefined,
    enemy: Pick<BattleEnemy, 'bloodErosionTurns'>,
    amount: number
): number {
    if (!enemy.bloodErosionTurns || !w?.powers.bloodWeak) return amount;
    return Math.ceil((amount * (100 - w.powers.bloodWeak)) / 100);
}

export function warriorBlock(b: Battle, d: CardDefinition): number {
    const skill = d.effect.warrior;
    return (
        blockAmount(d.effect) + (skill?.rule === 'safeBlock' && safeToBuild(b) ? skill.value! : 0)
    );
}

export function chargeDirection(b: Battle, d: CardDefinition, damage: number) {
    if (!b.warrior?.charges) return;
    const block = warriorBlock(b, d) * (d.effect.warrior?.rule === 'doubleBlock' ? 2 : 1);
    if (d.effect.type === 'damage' && (!block || damage > block)) return 'attack';
    if (block) return 'block';
}
