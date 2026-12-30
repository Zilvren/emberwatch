import { activeEffects } from '../state/SuitState';
import type { SuitPorts } from './suits/SuitRuntime';
import type { Battle, ActionResult } from '../RulesTypes';
import { Random } from '../Random';
import { battleEnemies, hasLivingEnemy } from '../queries/BattleQueries';
import { CAMP_SKILLS, OPENING_FREE_SKILL } from '../content/GateCamp';
import { hasRelic, relicBonus } from '../content/ExpeditionRelics';
import { SUIT_BALANCE } from '../content/SuitExpedition';
import { suitCard } from '../content/SuitCards';
import { strikeModifiers, type CombatEvent, type ReceivedHit } from '../state/CombatEvents';
import type { CombatState } from './RuleContext';
import { SuitCombat } from './SuitCombat';
import { EncounterEngine } from './EncounterEngine';
import { suitHitDamage } from '../queries/SuitQueries';

/** One command boundary. All resumable data belongs to Battle, never to this adapter. */
export class SuitBattleFlow {
    readonly cards: SuitCombat;
    readonly events: CombatEvent[] = [];
    private readonly enemies: EncounterEngine;

    constructor(
        private readonly state: CombatState,
        private readonly battle: Battle,
        private readonly random: Random,
        nextId: (prefix: string) => string,
        modifiers: Pick<SuitPorts, 'cardInfo' | 'customEffect' | 'canAutoPlay'> & {
            strength?: number;
            emit?: (event: CombatEvent) => void;
        } = {}
    ) {
        this.enemies = new EncounterEngine(battle, {
            hit: (slot, amount, count) => this.receive(slot, amount, count),
            emit: (event) => this.events.push(event),
            stopped: () => this.over,
            cardInfo: (kind) => suitCard(kind) ?? modifiers.cardInfo?.(kind),
        });
        this.cards = new SuitCombat(battle, random, {
            strength: modifiers.strength,
            cardInfo: modifiers.cardInfo,
            customEffect: modifiers.customEffect,
            canAutoPlay: modifiers.canAutoPlay,
            nextId: () => nextId('slash'),
            emit: (event) => {
                if (modifiers.emit) return modifiers.emit(event);
                this.events.push(event);
                this.enemies.onEvent(event);
            },
            stopped: () => this.over,
            adjustCost: (n, card) => this.enemies.adjustCost(n, card),
            adjustBlock: (n, kind, card) => this.enemies.adjustBlock(n, kind, card),
            adjustDamage: (n, kind, target) =>
                this.enemies.adjustDamage(n + (modifiers.strength ?? 0), kind, target),
            beforePlay: (card, type) => this.enemies.beforePlay(card, type),
            afterPlay: (card, type) => this.enemies.afterPlay(card, type),
            onStaminaGained: (amount) => this.enemies.onStaminaGained(amount),
            afterDraw: () => this.enemies.afterDraw(),
        });
    }

    get over(): boolean {
        return this.state.health === 0 || !hasLivingEnemy(this.battle);
    }

    start(): void {
        this.enemies.init(this.random.state);
        this.beginTurn();
    }

    private beginTurn(): void {
        const b = this.battle;
        const opening = b.turn === 1;
        const bonus =
            this.state.entryTier === 'low' && (b.turn - 1) % SUIT_BALANCE.lowBonusInterval === 0
                ? SUIT_BALANCE.lowEntryBonus
                : 0;
        b.block = 0;
        b.stamina = b.maxStamina + bonus + (opening ? relicBonus(this.state, 'wind_wheel') : 0);
        b.attackedThisTurn = false;
        const repayment = Math.min(activeEffects(b)!.debt, b.maxStamina, b.stamina);
        this.events.push({ type: 'turn-started', turn: b.turn, stamina: b.stamina - repayment });
        this.enemies.beginTurn();
        let extra = 0;
        if (opening) {
            extra += relicBonus(this.state,'quill_book');
            const armor = relicBonus(this.state,'scale_shield');
            if (armor) {
                b.block += armor;
                this.events.push({type:'gain-block',amount:armor,totalBlock:b.block,source:'relic:scale_shield'});
            }
            for (const skill of CAMP_SKILLS) {
                if (!this.state.campSkills?.some((id) => id === skill.id)) continue;
                extra += skill.openingDraw ?? 0;
                if (skill.openingBlock) {
                    b.block += skill.openingBlock;
                    this.events.push({
                        type: 'gain-block',
                        amount: skill.openingBlock,
                        totalBlock: b.block,
                        source: 'camp-skill:' + skill.id,
                    });
                }
            }
        }
        this.cards.startTurn(
            extra,
            opening && !!OPENING_FREE_SKILL && hasRelic(this.state, 'keeper_watch')
        );
    }

    play(id: string, target?: number): ActionResult {
        const result = this.cards.play(id, target);
        if (result.ok && !this.over) this.enemies.refresh();
        return result;
    }

    answer(id: string): ActionResult {
        const result = this.cards.choose(id);
        if (result.ok && !this.over) this.enemies.refresh();
        return result;
    }

    /** Cocos asks for one slot at a time. Simulations may issue a single whole-turn command. */
    end(slot?: number): ActionResult {
        const b = this.battle;
        if (activeEffects(b)!.choice) return { ok: false, message: '先完成当前选择。' };
        const members = battleEnemies(b);
        const first = b.pendingEnemy ?? members.findIndex((enemy) => enemy.hp > 0);
        if (b.pendingEnemy === undefined) {
            this.cards.endTurn();
            b.stamina = 0;
            if (activeEffects(b)!.playerWeak > 0) activeEffects(b)!.playerWeak--;
        }
        for (let i = first; i < members.length && !this.over; i++) {
            if (members[i].hp <= 0) continue;
            if (slot !== undefined && slot !== i) {
                b.pendingEnemy = i;
                return { ok: true, message: '' };
            }
            this.enemies.act(i);
        }
        if (!this.over) {
            delete b.pendingEnemy;
            this.cards.finishEnemyTurn();
            if (activeEffects(b)!.playerVulnerable > 0) activeEffects(b)!.playerVulnerable--;
            b.turn++;
            this.beginTurn();
        }
        return { ok: true, message: '' };
    }

    /** Armor, prevention and overkill are applied to each hit independently. */
    private receive(slot: number, amount: number, hits = 1): { blocked: number; hpLoss: number } {
        const b = this.battle,
            suit = activeEffects(b)!;
        const scaled = suitHitDamage(suit, amount);
        const strikes: ReceivedHit[] = [];
        let blocked = 0,
            hpLoss = 0,
            landed = 0;
        for (; landed < hits && this.state.health > 0; landed++) {
            const before = this.state.health;
            const covered = Math.min(b.block, scaled);
            b.block -= covered;
            blocked += covered;
            const loss = Math.min(this.state.health, scaled - covered);
            const prevented = loss > 0 && suit.preventHits > 0;
            if (prevented) {
                suit.preventHits--;
                blocked += scaled - covered;
            } else {
                this.state.health -= loss;
                hpLoss += loss;
            }
            strikes.push({ health: this.state.health, block: b.block, loss: before - this.state.health,
                absorbed: covered, ...(prevented ? { prevented: true as const } : {}) });
        }
        if (landed) suit.turn.enemyAttacked = true;
        suit.turn.enemyLoss += hpLoss;
        this.events.push({
            type: 'enemy-attack',
            ...strikeModifiers({
                weak: battleEnemies(b)[slot]?.weak,
                vulnerable: suit.playerVulnerable,
                reduction: suit.turn.reduction,
            }),
            enemySlot: slot,
            strikes,
            incoming: scaled * landed,
            blocked,
            hpLoss,
            hits: landed,
        });
        return { blocked, hpLoss };
    }
}
