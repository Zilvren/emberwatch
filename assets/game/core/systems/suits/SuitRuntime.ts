import { SUITS, suitCard, type Suit, type SuitPlayType } from '../../content/SuitCards';
import limits from '../../content/limits.json';
import { battleEnemies, hasLivingEnemy } from '../../queries/BattleQueries';
import {
    attackValue,
    blockValue,
    effectiveSuit,
    type SuitModifiers,
} from '../../queries/SuitQueries';
import type { Battle, CombatCard } from '../../RulesTypes';
import type { CombatEvent } from '../../state/CombatEvents';
import {
    newSuitBattleState,
    type SuitBattleState,
    type SuitOption,
    type SuitTask,
} from '../../state/SuitState';
import type { Random } from '../../Random';

export interface SuitPorts extends SuitModifiers {
    nextId(prefix: string): string;
    emit(event: CombatEvent): void;
    beforePlay?(card: CombatCard, type: SuitPlayType): void;
    afterPlay?(card: CombatCard, type: SuitPlayType): void;
    stopped?(): boolean;
    onStaminaGained?(amount: number): void;
}

/** Atomic operations shared by card effects, turn starts and persistent powers. */
export class SuitRuntime {
    readonly s: SuitBattleState;

    constructor(
        readonly b: Battle,
        readonly random: Random,
        readonly ports: SuitPorts
    ) {
        this.s = b.suit ?? (b.suit = newSuitBattleState());
    }

    get active(): boolean {
        return hasLivingEnemy(this.b) && !this.ports.stopped?.();
    }

    get enemies() {
        return battleEnemies(this.b);
    }

    get living(): number[] {
        return this.enemies.map((e, i) => (e.hp > 0 ? i : -1)).filter((i) => i >= 0);
    }

    pick<T>(values: readonly T[]): T {
        return values.length === 1 ? values[0] : values[this.random.int(0, values.length - 1)];
    }

    ask(task: SuitTask, title: string, options: SuitOption[]): void {
        this.s.stack.push(task);
        this.s.choice = { title, options };
        this.ports.emit({ type: 'card-choice-opened', mode: 'suit-' + task.step });
    }

    draw(count: number, compass = false, normal = false): CombatCard[] {
        const b = this.b,
            cards: CombatCard[] = [];
        if (!count) return cards;
        let reshuffled = false;
        while (cards.length < count && b.hand.length < limits.combat.handLimit) {
            if (!b.draw.length) {
                if (!b.discard.length) break;
                b.draw = this.random.shuffle(b.discard);
                b.discard = [];
                reshuffled = true;
            }
            const matches = compass
                ? b.draw.filter((c) => effectiveSuit(this.s, c) === this.s.face)
                : [];
            const card = matches.length ? this.pick(matches) : b.draw[0];
            b.draw.splice(b.draw.indexOf(card), 1);
            b.hand.push(card);
            cards.push(card);
        }
        this.ports.emit({
            type: 'draw-cards',
            requested: count,
            drawn: cards.length,
            reshuffled,
            ...(normal ? { normal: true as const } : {}),
        });
        return cards;
    }

    temporary(kind: string): void {
        if (this.b.hand.length >= limits.combat.handLimit) return;
        this.b.hand.push({ id: this.ports.nextId('suit'), temporary: true, kind });
    }

    dye(card: CombatCard, suit: Suit): void {
        const colors = this.s.turn.dye;
        if (suit === suitCard(card.kind)!.suit) delete colors[card.id];
        else colors[card.id] = suit;
    }

    energy(amount: number, natural = false): void {
        if (!amount) return;
        this.b.stamina += amount;
        if (!natural) this.ports.onStaminaGained?.(amount);
    }

    block(base: number, source: string, activeCard?: CombatCard): void {
        const amount = blockValue(base, source, activeCard ? this.ports : undefined, activeCard);
        if (amount <= 0) return;
        this.b.block += amount;
        this.ports.emit({ type: 'gain-block', amount, totalBlock: this.b.block, source });
    }

    damage(
        slot: number,
        base: number,
        kind: string,
        mode: 'power' | 'active' | 'auto' | 'copy' | 'history'
    ): void {
        const enemy = this.enemies[slot];
        if (!enemy || enemy.hp <= 0 || !base) return;
        const raw =
            mode === 'power'
                ? base
                : attackValue(
                      this.b,
                      enemy,
                      kind,
                      base,
                      mode === 'active' ? this.ports : undefined
                  );
        const armorBlocked = Math.min(enemy.armor ?? 0, raw);
        if (armorBlocked) enemy.armor = (enemy.armor ?? 0) - armorBlocked;
        const amount = Math.min(enemy.hp, raw - armorBlocked);
        enemy.hp -= amount;
        if (mode !== 'power') this.b.attackedThisTurn = true;
        this.ports.emit({
            type: 'damage-enemy',
            enemySlot: slot,
            amount,
            remainingHp: enemy.hp,
            sourceCardKind: kind,
            ...(armorBlocked ? { armorBlocked } : {}),
            ...(mode === 'copy' || mode === 'history' ? { copied: true } : {}),
        });
        if (enemy.hp === 0)
            this.ports.emit({ type: 'enemy-defeated', enemySlot: slot, enemy: enemy.enemy });
    }

    chase(amount: number, source: string): void {
        const members = this.enemies;
        const slot = this.living.sort((a, b) => members[a].hp - members[b].hp)[0];
        if (slot !== undefined) this.damage(slot, amount, source, 'power');
    }

    status(slot: number, field: 'weak' | 'vulnerable', amount: number): void {
        const enemy = this.enemies[slot];
        if (enemy?.hp && amount) enemy[field] = (enemy[field] ?? 0) + amount;
    }

    forwardChoices(): Suit[] {
        return SUITS.filter(
            (color) => this.s.lit.length === SUITS.length || this.s.lit.indexOf(color) < 0
        );
    }

    /** Reaching the fourth light preserves it. Only the next forward action settles the round. */
    advance(color?: Suit, natural = false): boolean {
        const s = this.s,
            t = s.turn;
        if (!natural && t.locked) return false;
        const options = this.forwardChoices();
        if (color && options.indexOf(color) < 0) return false;
        const full = s.lit.length === SUITS.length;
        s.face = color ?? this.pick(options);
        if (full) s.lit = [];
        s.lit.push(s.face);
        if (!natural) {
            t.turned = true;
            for (const kind of s.powers) {
                const power = suitCard(kind)!;
                if (power.code === '30') this.block(power.block, kind);
                if (power.code === '49') t.credit += power.boost;
            }
        }
        if (full) {
            s.rounds++;
            t.rounds++;
            if (!natural) t.activeRound = true;
            this.energy(1, natural);
            this.draw(1);
            for (const kind of s.powers) {
                const power = suitCard(kind)!;
                if (power.code === '13')
                    for (const slot of this.living) this.damage(slot, power.boost, kind, 'power');
                if (power.code === '48') this.draw(power.draw);
                if (power.code === '52') this.energy(power.energy, natural);
            }
        }
        return true;
    }
}
