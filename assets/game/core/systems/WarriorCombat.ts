import limits from '../../../config/gameplay/limits.json';
import { chargeDirection } from '../queries/WarriorQueries';
import { generatedCards } from '../content/CardCatalog';
import type { CardDefinition, WarriorEffect } from '../content/CardTypes';
import type { CardSet } from '../content/ContentRegistry';
import { fistTemporaryKind, FIST_MOVES } from '../content/FistCards';
import { availableTo } from '../content/Professions';
import { battleEnemies, bloodErosionDamage } from '../queries/BattleQueries';
import type { BattleEnemy } from '../state/EnemyState';
import type { Battle, CombatCard, WarriorBattle } from '../RulesTypes';
import type { Random } from '../Random';
import type { CombatState } from './RuleContext';
import type { CombatActionQueue, CombatQueueContext } from './CombatActionQueue';
import { calculateAttackDamage } from './DamagePipeline';

export function addStamina(b: Battle, amount: number): void {
    b.stamina = Math.min(limits.combat.maxStamina, b.stamina + amount);
}

export function grantTemporary(b: Battle, card: CombatCard): void {
    if (b.hand.length < limits.combat.handLimit) b.hand.push(card);
    else b.draw.unshift(card);
    if (b.warrior) b.warrior.generated++;
}

export function isSlash(skill?: WarriorEffect): boolean {
    return skill?.rule === 'plainSlash' || skill?.rule === 'slash' || skill?.rule === 'dragonSlash';
}

export class WarriorCombat {
    constructor(
        private readonly state: CombatState,
        private readonly content: Pick<CardSet, 'cards' | 'fist'>,
        private readonly random: Random,
        private readonly nextId: (prefix: string) => string,
        private readonly adjustDamage: (amount: number, kind: string, target: BattleEnemy) => number
    ) {}

    private weapons(b: Battle, rule: WarriorEffect['rule']) {
        return (b.weapons ?? []).filter(
            (c) => this.content.cards[c.kind].effect.warrior?.rule === rule
        );
    }

    strength(b: Battle): number {
        const gloves = this.weapons(b, 'bound-fist');
        if (!gloves.length) return b.warrior?.turnStrength ?? 0;
        const bonus = this.content.cards[gloves[0].kind].effect.warrior!;
        return (b.warrior?.turnStrength ?? 0) + (gloves.length === 1 ? bonus.value! : bonus.extra!);
    }

    private bladeBlood(b: Battle): number {
        return this.weapons(b, 'bloodBlade').reduce(
            (total, c) => total + this.content.cards[c.kind].effect.warrior!.value!,
            0
        );
    }

    shieldUses(b: Battle): number {
        return this.weapons(b, 'shield').reduce(
            (uses, c) => Math.max(uses, this.content.cards[c.kind].effect.warrior!.extra!),
            0
        );
    }

    equipped(b: Battle, d: CardDefinition): void {
        const w = b.warrior!;
        const skill = d.effect.warrior;
        if (skill?.rule === 'shield') w.pendingArmor += skill.value!;
        const uses = this.shieldUses(b);
        if (uses) w.charges = Math.min(w.charges, uses);
        else {
            w.charges = w.chargeProgress = 0;
            b.rage = 0;
        }
    }

    blockGained(b: Battle, amount: number, boosted: boolean, ctx: CombatQueueContext): void {
        const w = b.warrior!;
        const uses = this.shieldUses(b);
        if (uses && !boosted && !w.charges) {
            w.chargeProgress += amount;
            const { blockPerRage, rageLimit } = limits.combat;
            b.rage = Math.min(
                rageLimit,
                (b.rage ?? 0) + Math.floor(w.chargeProgress / blockPerRage)
            );
            w.chargeProgress %= blockPerRage;
            if (b.rage === rageLimit) {
                w.charges = uses;
                w.chargeProgress = 0;
            }
        }
        for (const amount of w.shocks ?? []) ctx.addToTop({ type: 'warrior-shock', amount });
    }

    private generate(b: Battle, kind: string, free: boolean, combo = false): void {
        const d = this.content.cards[kind];
        if (!d || !availableTo(d, 'warrior')) return;
        const skill = d.effect.warrior;
        const bonus = isSlash(skill)
            ? this.state.edgeBonus
            : skill?.rule === 'wrath'
              ? b.warrior!.wrathBonus
              : 0;
        grantTemporary(b, {
            id: this.nextId('slash'),
            kind,
            temporary: true,
            ...(free ? { free: true } : {}),
            ...(combo ? { comboEligible: true } : {}),
            ...(bonus ? { damageBonus: bonus } : {}),
        });
    }

    private products(card: CombatCard): string[] {
        const effect = this.content.cards[card.kind].effect;
        if (effect.warrior?.rule === 'bound-fist')
            return card.boundMove ? [fistTemporaryKind(card.boundMove)] : [];
        if (effect.warrior?.rule !== 'random-fist') return generatedCards(effect);
        if (!this.content.fist) return [];
        const moves = FIST_MOVES.map((m) => this.content.fist!.moves[m]).filter((kind) =>
            availableTo(this.content.cards[kind], 'warrior')
        );
        if (!moves.length) return [];
        return [fistTemporaryKind(moves[this.random.int(0, moves.length - 1)])];
    }

    beginTurn(b: Battle, ctx: CombatQueueContext, draw: boolean, scripted: boolean): void {
        const w = b.warrior!;
        w.generated = w.attacks = w.turnStrength = 0;
        delete w.firstAttack;
        delete w.playedMove;
        delete w.playedPair;
        delete w.freeCards;
        w.armor += w.pendingArmor;
        w.pendingArmor = 0;
        addStamina(b, w.nextStamina);
        w.nextStamina = 0;
        if (w.powers.bladeStrength && this.weapons(b, 'blade').length)
            b.gainedStrength = (b.gainedStrength ?? 0) + w.powers.bladeStrength;
        const weapons = b.weapons ?? [];
        for (const card of weapons) {
            const equipped = b.weaponTurns?.[card.id] ?? b.equippedTurn;
            const interval = this.content.cards[card.kind].generateEvery ?? 1;
            if (b.turn <= equipped || (b.turn - equipped) % interval) continue;
            for (const kind of this.products(card))
                this.generate(b, kind, false, !!this.content.cards[kind]?.fist);
        }
        for (let i = 0; weapons.length && i < (w.powers.weaponEcho ?? 0); i++) {
            const candidates = this.products(weapons[this.random.int(0, weapons.length - 1)]);
            if (candidates.length) {
                const kind = candidates[this.random.int(0, candidates.length - 1)];
                this.generate(b, kind, true, !!this.content.cards[kind]?.fist);
            }
        }
        ctx.emit({ type: 'turn-started', turn: b.turn, stamina: b.stamina });
        const count = (scripted ? 0 : limits.combat.drawPerTurn) + w.nextDraw;
        if (draw && count) ctx.addToTop({ type: 'draw-cards', count, normal: true });
        w.nextDraw = 0;
        this.generationTriggers(w, 0, ctx);
        if (w.armor) ctx.addToTop({ type: 'gain-block', amount: w.armor, source: 'armor' });
    }

    generationTriggers(
        w: WarriorBattle,
        before: number,
        ctx: Pick<CombatQueueContext, 'addToTop'>
    ): void {
        if (!w.powers.generateBlock) return;
        for (let i = before; i < w.generated; i++)
            ctx.addToTop({
                type: 'gain-block',
                amount: w.powers.generateBlock,
                source: 'generation',
            });
    }

    /** Shared by hand previews and the queue. Erosion bypasses armor and uses pre-hit HP.
     * Only royal wrath samples HP again before each successive strike. */
    attack(
        b: Battle,
        d: CardDefinition,
        card: CombatCard | undefined,
        enemy: BattleEnemy | null,
        strength: number,
        finale: boolean,
        secondary = false,
        replay = false
    ) {
        const w = b.warrior!,
            skill = d.effect.warrior,
            rule = skill?.rule;
        const value = skill?.value ?? 0;
        const bonus =
            (card?.damageBonus ?? 0) +
            (rule === 'armed' ? value * (b.weapons?.length ?? 0) : 0) +
            (rule === 'veteran' ? value * w.temporaryPlays : 0) +
            (rule === 'slash' && finale ? skill!.extra! : 0);
        const power = rule === 'dragonSlash' && finale ? strength * 2 : strength;
        const direct = calculateAttackDamage({
            card: d,
            battle: b,
            playedCard: false,
            target: enemy,
            strength: power + bonus,
        }).total;
        const wrath = rule === 'wrath';
        const before = wrath ? this.bladeBlood(b) : 0;
        const bleeding = !!(enemy?.bloodErosionTurns || before);
        const scale = (amount: number) =>
            bleeding ? Math.floor((amount * (100 + (w.powers.bloodDamage ?? 0))) / 100) : amount;
        const sweep = rule === 'lastSweep' && finale;
        const main = secondary && sweep ? scale(value + strength) : scale(direct);
        const splash = sweep && !secondary ? scale(value + strength) : 0;
        const charge =
            !secondary && chargeDirection(b, d, main + splash) === 'attack'
                ? Math.max(0, b.block - (rule === 'payBlock' && !replay ? value : 0))
                : 0;
        const steps = wrath ? (d.effect.hits ?? 1) : 1;
        let hp = enemy?.hp ?? 0,
            armor = enemy?.armor ?? 0;
        const strikes: { direct: number; erosion: number }[] = [];
        for (let i = 0; i < steps; i++) {
            const raw = (wrath ? scale(direct / steps) : main) + (i === 0 ? charge : 0);
            const hit = enemy ? this.adjustDamage(raw, d.id, enemy) : raw;
            const erosion =
                bleeding && enemy ? bloodErosionDamage({ hp, bloodErosionTurns: 1 }) : 0;
            strikes.push({ direct: hit, erosion });
            hp = Math.max(0, hp - Math.max(0, hit - armor) - erosion);
            armor = Math.max(0, armor - hit);
            if (enemy && hp === 0) break;
        }
        if (splash && (!enemy || hp > 0))
            strikes.push({
                direct: enemy ? this.adjustDamage(splash, d.id, enemy) : splash,
                erosion: 0,
            });
        return {
            strikes,
            before,
            base: main + splash,
            total: strikes.reduce((sum, hit) => sum + hit.direct + hit.erosion, 0),
        };
    }

    queueAttack(
        queue: CombatActionQueue,
        b: Battle,
        d: CardDefinition,
        card: CombatCard,
        slot: number,
        strength: number,
        finale: boolean,
        replay: boolean
    ): number {
        let damage = 0;
        const w = b.warrior!,
            skill = d.effect.warrior,
            rule = skill?.rule;
        const all = rule === 'sweep' || (rule === 'lastSweep' && finale);
        const enemies = battleEnemies(b);
        const primary = enemies[slot];
        const draw = rule === 'bloodDraw' && primary.bloodErosionTurns ? skill!.value : 0;
        const stacks =
            (w.powers.heroBlood ?? 0) +
            (rule === 'wrath' ? 0 : this.bladeBlood(b)) +
            (rule === 'erosion' || rule === 'sweep' || (rule === 'lastBlood' && finale)
                ? skill!.value!
                : 0);
        for (const [index, enemy] of enemies.entries()) {
            if (!enemy.hp || (index !== slot && !all)) continue;
            const plan = this.attack(b, d, card, enemy, strength, finale, index !== slot, replay);
            if (index === slot) damage = plan.base;
            if (plan.before) enemy.bloodErosionTurns = (enemy.bloodErosionTurns ?? 0) + plan.before;
            for (const [i, hit] of plan.strikes.entries()) {
                queue.addToBottom({
                    type: 'damage-enemy',
                    strength,
                    enemySlot: index,
                    amount: hit.direct,
                    trueDamage: hit.erosion,
                    consumeCalibration: index === slot && i === 0,
                    sourceCardKind: d.id,
                    copied: replay,
                    addBlood: i === plan.strikes.length - 1 ? stacks : 0,
                });
            }
        }
        if (draw) queue.addToBottom({ type: 'draw-cards', count: draw, requireLivingEnemy: true });
        if (!replay && rule === 'payBlock') b.block -= skill!.value!;
        if (rule === 'wrath') w.wrathBonus += skill!.value!;
        if (rule === 'strength')
            queue.addToBottom({ type: 'gain-strength', amount: skill!.value! });
        if (rule === 'freeWeapon') w.freeWeapons++;
        if (rule === 'lastRetrieve' && finale && b.discard.length)
            b.cardChoice = {
                mode: 'warrior',
                action: 'lastRetrieve',
                ids: b.discard.map((c) => c.id),
            };
        if (!replay) {
            w.attacks++;
            if (w.attacks === 1) w.firstAttack = { ...card };
            else delete w.firstAttack;
        }
        return damage;
    }

    onKill(kind: string): void {
        const skill = this.content.cards[kind]?.effect.warrior;
        if (!isSlash(skill)) return;
        const edge = this.state.edgeBonus ?? 0;
        if (edge < skill!.value!)
            this.state.edgeBonus = Math.min(skill!.value!, edge + limits.combat.edgeGain);
    }

    afterPlay(b: Battle, card: CombatCard, finale: boolean, ctx: CombatQueueContext): void {
        const w = b.warrior!,
            effect = this.content.cards[card.kind].effect,
            skill = effect.warrior;
        if (card.temporary) w.temporaryPlays++;
        if (w.freeCards) w.freeCards = w.freeCards.filter((id) => id !== card.id);
        if (effect.type === 'equip' && w.freeWeapons) w.freeWeapons--;
        if (effect.type === 'equip' || effect.type === 'power') addStamina(b, w.powers.refund ?? 0);
        if (!skill) return;
        const value = skill.value ?? 1;
        if (effect.type === 'power') {
            const active = w.powers[skill.rule] ?? 0;
            const capped = skill.rule === 'bloodWeak' || skill.rule === 'refund';
            w.powers[skill.rule] = capped ? Math.max(active, value) : active + value;
        }
        switch (skill.rule) {
            case 'shock':
                (w.shocks ??= []).push(value);
                break;
            case 'armor':
                w.pendingArmor += value;
                break;
            case 'turnStrength':
                w.turnStrength += value;
                break;
            case 'prepare':
                w.nextDraw += value;
                if (finale) w.nextStamina += skill.extra!;
                break;
            case 'lastDraw':
                if (finale) w.nextDraw += value;
                break;
            case 'fieldCover': {
                const old = w.generated;
                this.generate(b, 'cover', false);
                this.generationTriggers(w, old, ctx);
                break;
            }
        }
    }
}
