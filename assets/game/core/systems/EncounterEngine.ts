import type { Battle, CombatCard } from '../RulesTypes';
import type { BattleEnemy } from '../state/EnemyState';
import type { CombatEvent } from '../state/CombatEvents';
import { createEncounterState } from '../state/EncounterState';
import { MONSTER_BOOK, attackCycle } from '../content/SuitEnemies';
import { openingArmor, projectMonsterTurn } from '../content/EncounterPatterns';
import { advanceMonsterActionPlan, createMonsterActionPlan } from '../content/EncounterOrders';
import { battleEnemies } from '../queries/BattleQueries';
import { encounterAttack, monsterTurn, monsterView, weakenedDamage } from '../queries/EncounterPlan';
import { PreviousEncounterEngine, type EncounterPorts } from './PreviousEncounterEngine';

type PlayType = 'attack' | 'skill' | 'power';

/** New encounters never change the cost, damage or block of a card. The three
 * optional responses can only lower the already advertised attack. */
export class EncounterEngine {
    private readonly previous?: PreviousEncounterEngine;

    constructor(
        private readonly b: Battle,
        private readonly ports: EncounterPorts
    ) {
        if (b.encounter && b.encounter.version !== 2)
            this.previous = new PreviousEncounterEngine(b, ports);
    }

    init(seed = 1): void {
        const all = battleEnemies(this.b);
        const group = all.length > 1 ? all.map((e) => e.enemy).join('+') : '';
        all.forEach((enemy, slot) => {
            const s = (enemy.encounter = createEncounterState(enemy.enemy, group, slot));
            enemy.intent = 'attack';
            enemy.boosted = false;
            enemy.armor = openingArmor(s.kind, MONSTER_BOOK);
            s.plan = createMonsterActionPlan(
                monsterView(enemy, s),
                attackCycle(s.kind, group, slot),
                MONSTER_BOOK,
                (seed + slot) >>> 0 || 1
            );
        });
        this.refresh();
    }

    beginTurn(): void {
        if (this.previous) return this.previous.beginTurn();
        for (const enemy of battleEnemies(this.b)) {
            const s = enemy.encounter;
            if (s?.version !== 2 || enemy.hp <= 0) continue;
            s.acted = false;
            delete s.cue;
            if (monsterTurn(enemy, s).offered > 0) {
                s.cue = {
                    index: 0,
                    saved: false,
                    done: false,
                    edge: '',
                    before: 0,
                    firstAttack: false,
                };
            }
        }
        this.refresh();
    }

    afterDraw(): void {
        if (this.previous) return this.previous.afterDraw();
        const s = this.b.encounter;
        if (s?.version === 2 && s.kind === 'e04' && s.cue) {
            if (this.b.hand.length < 2) s.cue.done = s.cue.saved = true;
            else s.cue.edge = this.b.hand[0].id;
        }
        this.refresh();
    }

    refresh(): void {
        if (this.previous) return this.previous.refresh();
        const foes = battleEnemies(this.b);
        const alive = foes.filter((e) => e.hp > 0).length;
        for (const e of foes) {
            const s = e.encounter;
            if (s?.version !== 2) continue;
            s.companionAlive = !!s.group && alive > Number(e.hp > 0);
            if (e.hp > 0) Object.assign(e, encounterAttack(e));
        }
    }

    adjustCost(amount: number, card: CombatCard): number {
        return this.previous?.adjustCost(amount, card) ?? amount;
    }
    adjustDamage(base: number, kind: string, target: BattleEnemy): number {
        return this.previous?.adjustDamage(base, kind, target) ?? base;
    }
    adjustBlock(base: number, kind: string, card?: Readonly<CombatCard>): number {
        return this.previous?.adjustBlock(base, kind, card) ?? base;
    }

    beforePlay(card: CombatCard, type: PlayType): void {
        if (this.previous) return this.previous.beforePlay(card, type);
        const s = this.b.encounter;
        if (s?.version === 2 && s.kind === 'e01' && s.cue && !s.cue.done)
            s.cue.before = this.b.block;
    }
    afterPlay(card: CombatCard, type: PlayType): void {
        if (this.previous) return this.previous.afterPlay(card, type);
        const s = this.b.encounter;
        if (s?.version === 2 && s.cue && !s.cue.done) {
            const w = s.cue;
            w.index++;
            if (s.kind === 'e01') w.saved = this.b.block > w.before;
            if (s.kind === 'e04') {
                w.saved = card.id !== w.edge;
                w.done = true;
            }
            if (s.kind === 'b12') {
                if (w.index === 1) w.firstAttack = type === 'attack';
                else w.saved = w.firstAttack !== (type === 'attack');
            }
            if (w.index === 2 || w.saved) w.done = true;
        }
        this.refresh();
    }
    onStaminaGained(amount: number): void {
        this.previous?.onStaminaGained(amount);
    }
    onEvent(event: CombatEvent): void {
        if (this.previous) return this.previous.onEvent(event);
        if (
            event.type === 'damage-enemy' ||
            event.type === 'enemy-defeated' ||
            event.type === 'counter-damage' ||
            event.type === 'enemy-recoil'
        )
            this.refresh();
    }

    /** Snapshot the plan before stripping old armor. Otherwise the gate and
     * chain would always count as broken at resolution. */
    act(slot: number): void {
        if (this.previous) return this.previous.act(slot);
        const enemy = battleEnemies(this.b)[slot],
            s = enemy?.encounter;
        if (s?.version !== 2 || s.acted || enemy.hp <= 0 || this.ports.stopped()) return;
        this.refresh();
        const view = monsterView(enemy, s);
        const cycle = attackCycle(s.kind, s.group, s.slot);
        const turn = projectMonsterTurn(view, cycle, MONSTER_BOOK);
        const weak = enemy.weak;
        for (const hit of turn.strikes) {
            const damage = weakenedDamage(hit.damage, weak);
            if (!damage) continue;
            this.ports.hit(slot, damage, hit.hits);
            if (this.ports.stopped() || enemy.hp <= 0) return;
        }
        enemy.armor = 0;
        if (enemy.weak) enemy.weak--;
        if (enemy.vulnerable) enemy.vulnerable--;
        if (turn.recoil) {
            const amount = Math.min(enemy.hp, turn.recoil);
            enemy.hp -= amount;
            this.ports.emit({
                type: 'enemy-recoil',
                enemySlot: slot,
                amount,
                remainingHp: enemy.hp,
            });
            if (enemy.hp === 0)
                this.ports.emit({ type: 'enemy-defeated', enemySlot: slot, enemy: enemy.enemy });
        }
        if (enemy.hp > 0) {
            if (turn.exposed) enemy.vulnerable = Math.max(1, enemy.vulnerable ?? 0);
            if (turn.nextArmor) {
                enemy.armor = turn.nextArmor;
                this.ports.emit({
                    type: 'enemy-prepare-action',
                    enemySlot: slot,
                    armorGained: turn.nextArmor,
                    attackGained: 0,
                });
            }
        }
        if (turn.nextPlan)
            s.plan = enemy.hp === turn.nextPlan.openingHp
                ? turn.nextPlan
                : advanceMonsterActionPlan(view, cycle, MONSTER_BOOK, turn, enemy.hp);
        if (turn.knockdown) s.spent++;
        delete s.cue;
        s.round++;
        s.acted = true;
        this.refresh();
    }
}
