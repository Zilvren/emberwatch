import { activeEffects } from '../state/SuitState';
import { SUIT_TRAITS as traits } from '../content/SuitEnemies';
import type { Battle, CombatCard } from '../RulesTypes';
import type { BattleEnemy } from '../state/EnemyState';
import type { CombatEvent } from '../state/CombatEvents';
import { createEncounterState } from '../state/EncounterState';
import { battleEnemies } from '../queries/BattleQueries';
import { suitIncomingDamage } from '../queries/SuitQueries';
import {
    actionIndex,
    encounterAttack,
    encounterStrikes,
    guardLoss,
    nextArmor,
    unsafeEnd,
    weakenedDamage,
} from '../queries/EncounterPlan';
import { finishEncounterAction, ringBell } from './EncounterActions';

type PlayType = 'attack' | 'skill' | 'power';
type CardInfo = { type: PlayType | 'joker'; name: string; cost: number; block?: number };
export interface EncounterPorts {
    hit(slot: number, amount: number, hits?: number): { blocked: number; hpLoss: number };
    stopped(): boolean;
    emit(event: CombatEvent): void;
    cardInfo?(kind: string): CardInfo | undefined;
}

/** All mutable counters live on individual enemies. Recreating the engine never changes a save. */
export class EncounterEngine {
    constructor(
        private readonly b: Battle,
        private readonly ports: EncounterPorts
    ) {}

    private get enemies(): BattleEnemy[] {
        return battleEnemies(this.b);
    }

    private name(kind: string): string {
        return (this.ports.cardInfo?.(kind)?.name ?? kind).replace(/\+$/, '');
    }

    private defense(kind: string, asSkill = false): boolean {
        const card = this.ports.cardInfo?.(kind);
        if (!card || !card.block) return false;
        return card.type === 'skill' || (asSkill && card.type === 'joker');
    }

    init(): void {
        for (const enemy of this.enemies) {
            enemy.encounter = createEncounterState(enemy.enemy);
            enemy.intent = 'attack';
            enemy.boosted = false;
            enemy.armor = 0;
        }
        this.refresh();
    }

    beginTurn(): void {
        for (const enemy of this.enemies) {
            if (enemy.encounter && enemy.hp > 0) enemy.encounter.acted = false;
        }
        this.refresh();
    }

    /** Capture physical cards once. Cards added later do not inherit vacated hand positions. */
    afterDraw(): void {
        const hand = this.b.hand;
        const id = (index: number) => hand[index]?.id ?? '';
        for (const enemy of this.enemies) {
            const s = enemy.encounter;
            if (!s || enemy.hp <= 0) continue;
            const step = actionIndex(s);
            switch (s.kind) {
                case 's03':
                    if (s.round === 1 && hand.length > 1) s.bitten = id(0);
                    break;
                case 's12':
                    if (step === 2) s.wrapped = id(hand.length - 1);
                    break;
                case 's15':
                    if (step === 2) {
                        const attack = hand.find(
                            (c) => this.ports.cardInfo?.(c.kind)?.type === 'attack'
                        );
                        const defense = hand.find((c) => this.defense(c.kind));
                        const ids = [attack?.id ?? '', defense?.id ?? '', ...hand.map((c) => c.id)];
                        s.shadow = Array.from(new Set(ids.filter(Boolean))).slice(
                            0,
                            traits.s15.marks
                        );
                    }
                    break;
                case 'e06':
                    s.left = hand.slice(0, Math.ceil(hand.length / 2)).map((c) => c.id);
                    break;
                case 'e08':
                    if (step === 2) {
                        let highest = -1;
                        for (const card of hand) {
                            const cost = this.ports.cardInfo?.(card.kind)?.cost ?? 0;
                            if (cost <= highest) continue;
                            highest = cost;
                            s.named = card.id;
                        }
                    }
                    break;
                case 'e11':
                    if (step === 1) {
                        s.leftSpike = id(traits.e11.leftSlot - 1);
                        s.rightSpike = id(traits.e11.rightSlot - 1);
                    } else if (step === 2) {
                        if (s.leftSpike) s.leftSpike = id(traits.e11.leftSlot - 2);
                        if (s.rightSpike) s.rightSpike = id(traits.e11.rightSlot);
                    }
                    break;
                case 'e14':
                    s.seals = hand
                        .filter((_, i) => i === 0 || i === hand.length - 1)
                        .map((c) => c.id);
                    break;
            }
        }
        this.refresh();
    }

    /** Account for earlier slots taking the shield before a rear enemy checks its condition. */
    refresh(): void {
        let block = this.b.block;
        for (const enemy of this.enemies) {
            const s = enemy.encounter;
            if (!s || enemy.hp <= 0) continue;
            if (s.kind === 's02') s.unguarded = block <= 0;
            if (s.kind === 'e15') s.defended = block >= traits.e15.blockGoal;
            const plan = encounterAttack(enemy);
            Object.assign(enemy, plan);
            if (!s.acted) {
                const damage=activeEffects(this.b)?suitIncomingDamage(activeEffects(this.b)!,enemy):plan.attack*plan.hits;
                block=Math.max(0,block-guardLoss(s)-damage);
            }
        }
    }

    adjustCost(amount: number, card: CombatCard): number {
        for (const enemy of this.enemies) {
            const s = enemy.encounter;
            if (!s || enemy.hp <= 0) continue;
            if (s.kind === 'e02' && s.stamp && s.stamp === this.name(card.kind))
                amount += traits.e02.fee;
            if (s.kind === 'e14' && s.surcharge && s.seals.indexOf(card.id) >= 0)
                amount += traits.e14.fee;
        }
        return amount;
    }

    adjustDamage(base: number, kind: string, target: BattleEnemy): number {
        const s = target.encounter;
        if (!s || target.hp <= 0) return base;
        if (s.kind === 's01' && s.shell) return Math.max(0, base - traits.s01.reduction);
        if (s.kind === 's07' && !s.reduced && s.previousAttack === this.name(kind))
            return Math.max(0, base - traits.s07.reduction);
        if (s.kind === 'e03' && s.locks && !s.broken)
            return Math.max(0, base - traits.e03.reduction);
        return base;
    }

    adjustBlock(base: number, kind: string, card?: Readonly<CombatCard>): number {
        for (const enemy of this.enemies) {
            const s = enemy.encounter;
            if (
                s?.kind === 's12' &&
                enemy.hp > 0 &&
                s.wrapped &&
                s.wrapped !== card?.id &&
                s.weakened < traits.s12.limit &&
                this.defense(kind, true)
            )
                return Math.max(0, base - traits.s12.penalty);
        }
        return base;
    }

    beforePlay(card: CombatCard, type: PlayType): void {
        const index = this.b.hand.findIndex((c) => c.id === card.id);
        this.enemies.forEach((enemy, slot) => {
            const s = enemy.encounter;
            if (!s || enemy.hp <= 0) return;
            s.activeAttack = type === 'attack' ? card.kind : '';
            switch (s.kind) {
                case 's03':
                    if (!s.played && s.bitten === card.id) s.stumbled = true;
                    s.bitten = '';
                    break;
                case 's12':
                    if (card.id === s.wrapped) s.wrapped = '';
                    break;
                case 's15':
                    if (s.shadow.indexOf(card.id) >= 0) s.shadow = [];
                    break;
                case 'e06': {
                    const side = s.left.indexOf(card.id) >= 0 ? 'L' : 'R';
                    if (!s.crossed && s.side && s.side !== side) {
                        this.addArmor(enemy, slot, traits.e06.armor);
                        s.crossed = true;
                    }
                    s.side = side;
                    break;
                }
                case 'e08':
                    if (card.id === s.named) s.named = '';
                    else if (s.named)
                        s.noise = Math.min(traits.e08.bonusCap, s.noise + traits.e08.bonus);
                    break;
                case 'b01':
                    // Keep this card's single/multi-hit condition identical to its pre-play preview.
                    s.pendingBar = unsafeEnd(s, index, this.b.hand.length);
                    break;
            }
        });
    }

    afterPlay(card: CombatCard, type: PlayType): void {
        const attack = type === 'attack';
        const defense = type === 'skill' && this.defense(card.kind, true);
        const name = this.name(card.kind);
        this.enemies.forEach((enemy, slot) => {
            const s = enemy.encounter;
            if (!s || enemy.hp <= 0 || this.ports.stopped()) return;
            s.played++;
            s.activeAttack = '';
            switch (s.kind) {
                case 's04':
                    if (s.round === 2 && attack)
                        s.ash = Math.min(traits.s04.armorCap, s.ash + traits.s04.armor);
                    break;
                case 's05':
                    if (s.round === 1 && defense) s.sand = false;
                    break;
                case 's07':
                    s.previousAttack = attack ? name : '';
                    break;
                case 's10':
                    if (attack) s.gaps = Math.max(0, s.gaps - 1);
                    break;
                case 's12':
                    if (s.wrapped && defense)
                        s.weakened = Math.min(traits.s12.limit, s.weakened + 1);
                    break;
                case 'e01':
                    if (s.played === 1) {
                        s.interrupted = true;
                        this.ports.hit(slot, weakenedDamage(traits.e01.earlyHit, enemy.weak));
                    }
                    break;
                case 'e02':
                    if (s.stamp === name) s.stamp = '';
                    if (s.played === traits.e02.slot) s.nextStamp = name;
                    break;
                case 'e03':
                    s.broken = false;
                    break;
                case 'e04':
                    if (s.pair.length < traits.e04.length) s.pair += type[0];
                    break;
                case 'e11':
                    if (card.id === s.leftSpike || card.id === s.rightSpike) {
                        if (card.id === s.leftSpike) s.leftSpike = '';
                        else s.rightSpike = '';
                        this.ports.hit(slot, weakenedDamage(traits.e11.spike, enemy.weak));
                    }
                    break;
                case 'e14':
                    if (s.seals.indexOf(card.id) >= 0) {
                        s.seals = s.seals.filter((id) => id !== card.id);
                        s.surcharge = true;
                    }
                    break;
                case 'b01':
                    if (s.pendingBar) s.bars = Math.min(traits.b01.barCap, s.bars + 1);
                    s.pendingBar = false;
                    break;
                case 'b07':
                    s.strike = 0;
                    break;
                case 'b12':
                    s.position = Math.max(
                        1,
                        Math.min(traits.b12.size, s.position + (attack ? -1 : 1))
                    );
                    break;
            }
        });
        this.refresh();
    }

    onStaminaGained(amount: number): void {
        if (amount <= 0) return;
        for (const enemy of this.enemies) {
            const s = enemy.encounter;
            if (s?.kind === 'b07' && enemy.hp > 0) ringBell(s, 'E');
        }
        this.refresh();
    }

    onEvent(event: CombatEvent): void {
        this.enemies.forEach((enemy, slot) => {
            const s = enemy.encounter;
            if (!s || enemy.hp <= 0) return;
            if (event.type === 'gain-block' && event.amount > 0 && s.kind === 's08')
                s.guards = Math.min(traits.s08.guards, s.guards + 1);
            if (event.type === 'card-play-start' && event.cost > 0) {
                if (s.kind === 's11' && !s.collected && this.b.stamina === 0) {
                    s.collected = true;
                    s.nails = Math.min(traits.s11.nails, s.nails + 1);
                }
                if (s.kind === 'b05' && actionIndex(s) !== 0)
                    s.spent = Math.min(
                        traits.b05.weightCap * traits.b05.cost,
                        s.spent + event.cost
                    );
            }
            if (event.type === 'draw-cards') {
                if (s.kind === 's09' && event.reshuffled) s.heard = true;
                if (s.kind === 'b07' && event.drawn > 0 && !event.normal) ringBell(s, 'D');
            }
            if (event.type !== 'damage-enemy' || event.enemySlot !== slot) return;
            if (s.kind === 'e07' && actionIndex(s) === 0 && !s.forged)
                s.forged = Math.min(
                    traits.e07.armorCap,
                    Math.ceil((event.amount * traits.e07.armorPercent) / 100)
                );
            if (event.copied || !s.activeAttack || s.activeAttack !== event.sourceCardKind) return;
            switch (s.kind) {
                case 's01':
                    s.shell = false;
                    break;
                case 's07':
                    if (s.previousAttack === this.name(s.activeAttack)) s.reduced = true;
                    break;
                case 's14':
                    if (event.amount > 0) s.struck = true;
                    break;
                case 'e03':
                    if (s.locks && !s.broken) {
                        s.locks--;
                        s.broken = true;
                    }
                    break;
                case 'e15':
                    s.dealt = Math.min(traits.e15.damageGoal, s.dealt + event.amount);
                    break;
                case 'b07':
                    s.strike = Math.min(traits.b07.threshold, s.strike + event.amount);
                    if (s.strike === traits.b07.threshold) ringBell(s, 'H');
                    break;
            }
        });
        this.refresh();
    }

    /** One slot per call, so a battle can be saved between two enemies' actions. */
    act(slot: number): void {
        const enemy = this.enemies[slot];
        const s = enemy?.encounter;
        if (!s || s.acted || enemy.hp <= 0 || this.ports.stopped()) return;
        this.refresh();
        enemy.armor = 0;
        this.b.block = Math.max(0, this.b.block - guardLoss(s));
        const initialBlock = this.b.block;
        let incoming = 0;
        for (const hit of encounterStrikes(enemy)) {
            const result = this.ports.hit(slot, hit.damage, hit.hits);
            incoming += result.blocked + result.hpLoss;
            if (this.ports.stopped() || enemy.hp <= 0) return;
        }
        // A prevented hit does not spend guard or feed the two shield-sensitive monsters.
        const blocked = initialBlock - this.b.block;
        const armor = s.kind === 's13' ? Math.min(traits.s13.armorCap, this.b.block) : nextArmor(s);
        if (armor) this.addArmor(enemy, slot, armor);
        finishEncounterAction(s, blocked, this.b.block, incoming);
        if (enemy.weak) enemy.weak--;
        if (enemy.vulnerable) enemy.vulnerable--;
        this.refresh();
    }

    private addArmor(enemy: BattleEnemy, slot: number, amount: number): void {
        enemy.armor = (enemy.armor ?? 0) + amount;
        this.ports.emit({
            type: 'enemy-prepare-action',
            enemySlot: slot,
            armorGained: amount,
            attackGained: 0,
        });
    }
}
