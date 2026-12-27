import { SUITS, suitCard, type Suit, type SuitPlayType } from '../../content/SuitCards';
import limits from '../../../../config/gameplay/limits.json';
import { battleEnemies, hasLivingEnemy } from '../../queries/BattleQueries';
import {
    attackValue,
    blockValue,
    effectiveSuit,
    type SuitModifiers,
} from '../../queries/SuitQueries';
import type { Battle, CombatCard } from '../../RulesTypes';
import { strikeModifiers, type CombatEvent } from '../../state/CombatEvents';
import {
    newSuitBattleState,
    type SuitAmountChoice,
    type SuitBattleState,
    type SuitFinish,
    type SuitOption,
    type SuitRandomState,
    type SuitSnapshot,
    type SuitTask,
    type SuitEffect,
} from '../../state/SuitState';
import { Random } from '../../Random';

export interface SuitPorts extends SuitModifiers {
    readonly strength?: number;
    customEffect?(task: SuitEffect, card: CombatCard | undefined, emit: (event: CombatEvent) => void): void;
    canAutoPlay?(card: CombatCard): boolean;
    nextId(prefix: string): string;
    emit(event: CombatEvent): void;
    beforePlay?(card: CombatCard, type: SuitPlayType): void;
    afterPlay?(card: CombatCard, type: SuitPlayType): void;
    stopped?(): boolean;
    onStaminaGained?(amount: number): void;
    afterDraw?(): void;
}

/** Atomic operations shared by card effects, turn starts and persistent powers. */
export class SuitRuntime {
    readonly s: SuitBattleState;

    constructor(
        readonly b: Battle,
        random: Random,
        readonly ports: SuitPorts
    ) {
        this.s = b.suit ?? b.cardEffects ?? (b.suit = newSuitBattleState(random));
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

    private random<T>(stream: keyof SuitRandomState, action: (random: Random) => T): T {
        const random = new Random(this.s.rng[stream]);
        const value = action(random);
        this.s.rng[stream] = random.state;
        return value;
    }
    pick<T>(values: readonly T[], stream: keyof SuitRandomState = 'cards'): T {
        return values.length === 1
            ? values[0]
            : this.random(stream, (r) => values[r.int(0, values.length - 1)]);
    }
    ask(task: SuitTask, title: string, options: SuitOption[], amount?: SuitAmountChoice): void {
        this.s.stack.push(task);
        this.s.choice = { title, options, ...(amount ? { amount } : {}) };
        this.ports.emit({ type: 'card-choice-opened', mode: 'suit-' + task.step });
    }
    finish(owner: string | undefined): SuitFinish | undefined {
        if (!owner) return undefined;
        for (let i = this.s.stack.length - 1; i >= 0; i--) {
            const task = this.s.stack[i];
            if (task.step === 'finish' && task.card.id === owner) return task;
        }
        return undefined;
    }
    record(owner: string | undefined, changes: Partial<SuitSnapshot>): void {
        const finish = this.finish(owner);
        if (finish) Object.assign(finish.shot, changes);
    }
    draw(count: number, compass = false, normal = false): CombatCard[] {
        const b = this.b,
            cards: CombatCard[] = [];
        if (!count) return cards;
        let reshuffled = false;
        while (cards.length < count && b.hand.length < limits.combat.handLimit) {
            if (!b.draw.length) {
                if (!b.discard.length) break;
                b.draw = this.random('cards', (r) => r.shuffle(b.discard));
                b.discard = [];
                reshuffled = true;
            }
            const matches = compass
                ? b.draw.filter((c) => effectiveSuit(this.s, c,this.ports) === this.s.face)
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
    dye(card: CombatCard, suit: Suit): void {
        if (this.s.gamble) return;
        const colors = this.s.turn.dye;
        const original = (suitCard(card.kind) ?? this.ports.cardInfo?.(card.kind))?.suit;
        if (original === undefined) return;
        if (suit === original) delete colors[card.id];
        else colors[card.id] = suit;
    }
    deposit(amount: number): void {
        this.s.pot += amount;
    }
    cash(requested: number): number {
        const amount = Math.min(requested, this.s.pot);
        if (!amount) return 0;
        this.s.pot -= amount;
        for (const kind of this.s.powers) {
            const d = suitCard(kind)!;
            if (d.code === '33') this.block(amount * d.block, kind);
        }
        return amount;
    }
    enterGamble(): void {
        const s = this.s,
            t = s.turn;
        if (s.gamble) return;
        s.gamble = true;
        s.lit = [];
        s.nextExtra = 0;
        t.extra = [];
        t.colors = [];
        delete t.lastColor;
        t.credit = 0;
        t.activeRound = false;
        t.wheels = [];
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
            ...(mode === 'power' ? {} : strikeModifiers({
                strength: mode === 'active' ? this.ports.strength : undefined,
                weak: this.s.playerWeak,
                vulnerable: enemy.vulnerable,
            })),
            enemySlot: slot,
            remainingArmor: enemy.armor ?? 0,
            amount,
            remainingHp: enemy.hp,
            sourceCardKind: kind,
            ...(armorBlocked ? { armorBlocked } : {}),
            ...(mode === 'copy' || mode === 'history' ? { copied: true } : {}),
            ...(mode === 'power' ? { passive: true } : {}),
        });
        if (enemy.hp === 0)
            this.ports.emit({ type: 'enemy-defeated', enemySlot: slot, enemy: enemy.enemy });
    }
    chase(amount: number, source: string): void {
        const members = this.enemies,
            slot = this.living.sort((a, b) => members[a].hp - members[b].hp)[0];
        if (slot !== undefined) this.damage(slot, amount, source, 'power');
    }
    status(slot: number, field: 'weak' | 'vulnerable', amount: number): void {
        const enemy = this.enemies[slot];
        if (enemy?.hp && amount) enemy[field] = (enemy[field] ?? 0) + amount;
    }
    forwardChoices(): Suit[] {
        const s = this.s;
        if (s.gamble || s.turn.locked) return [];
        return SUITS.filter((color) => s.lit.length === SUITS.length || s.lit.indexOf(color) < 0);
    }
    backChoices(): Suit[] {
        const s = this.s;
        return s.gamble || s.turn.locked ? [] : s.lit.filter((color) => color !== s.face);
    }
    back(color: Suit): void {
        if (this.backChoices().indexOf(color) >= 0) this.s.face = color;
    }

    /** A successful forward action and a full wheel are different events. */
    advance(color?: Suit): { moved: boolean; full: boolean } {
        const options = this.forwardChoices();
        if (!options.length || (color && options.indexOf(color) < 0))
            return { moved: false, full: false };
        return {
            moved: true,
            full: this.arrive(color ?? this.pick(options, 'forward'), 'forward'),
        };
    }
    formalRoll(natural: boolean): Suit | undefined {
        if (!natural && this.s.turn.locked) return undefined;
        const face = this.pick(SUITS, 'roll');
        this.arrive(face, natural ? 'natural' : 'extra');
        return face;
    }
    rescueRoll(): Suit {
        return this.pick(SUITS, 'rescue');
    }

    /** Only a true arrival after four lit suits starts a new wheel. */
    private arrive(face: Suit, kind: 'forward' | 'natural' | 'extra'): boolean {
        const s = this.s,
            t = s.turn;
        s.face = face;
        if (s.gamble) return false;
        const full = s.lit.length === SUITS.length;
        if (full) s.lit = [];
        if (s.lit.indexOf(face) < 0) s.lit.push(face);
        if (kind === 'forward') {
            for (const powerKind of s.powers) {
                const power = suitCard(powerKind)!;
                if (power.code === '30') this.block(power.block, powerKind);
                if (power.code === '49') t.credit += power.boost;
            }
        }
        if (full) {
            s.rounds++;
            t.rounds++;
            if (kind !== 'natural') t.activeRound = true;
            this.energy(1, kind === 'natural');
            this.draw(1);
            for (const powerKind of s.powers) {
                const power = suitCard(powerKind)!;
                if (power.code === '13')
                    for (const slot of this.living)
                        this.damage(slot, power.boost, powerKind, 'power');
                if (power.code === '48') this.draw(power.draw);
                if (power.code === '52') this.energy(power.energy, kind === 'natural');
            }
        }
        return full;
    }
}
