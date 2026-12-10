import type { CardDefinition, CardKind } from '../content/CardCatalog';
import type { CombatCard } from '../RulesTypes';

export type CardDisposalDestination = 'discard' | 'equipped' | 'exhausted';

/** Atomic combat actions resolved sequentially through the Slay-the-Spire style Action Queue. */
export type CombatAction =
    | { readonly type: 'equip-weapon'; readonly card: CombatCard; readonly replaceWeapon?: string }
    | { readonly type: 'consume-rage' }
    | {
          readonly type: 'damage-enemy';
          readonly enemySlot: number;
          readonly amount: number;
          readonly consumeCalibration: boolean;
          readonly sourceCardKind: CardKind;
          readonly copied?: boolean;
      }
    | { readonly type: 'gain-block'; readonly amount: number; readonly source: string }
    | { readonly type: 'heal-player'; readonly amount: number }
    | { readonly type: 'gain-strength'; readonly amount: number }
    | { readonly type: 'draw-cards'; readonly count: number; readonly requireLivingEnemy?: boolean }
    | {
          readonly type: 'apply-labyrinth';
          readonly definition: CardDefinition;
          readonly enemySlot: number;
          readonly requireLivingEnemy?: boolean;
      }
    | {
          readonly type: 'copy-last-defense';
          readonly enemySlot: number;
          readonly times: number;
          readonly preserveDamageBuff: boolean;
      }
    | {
          readonly type: 'resolve-copied-defense';
          readonly kind: CardKind;
          readonly enemySlot: number;
          readonly preserveDamageBuff: boolean;
      }
    | { readonly type: 'consume-calibration' }
    | { readonly type: 'record-defense-card'; readonly kind: CardKind }
    | { readonly type: 'fist-support'; readonly definition: CardDefinition; readonly targetId?: string }
    | { readonly type: 'fist-finisher'; readonly definition: CardDefinition; readonly copied?: boolean }
    | { readonly type: 'fist-after-play'; readonly card: CombatCard }
    | { readonly type: 'dispose-played-card'; readonly card: CombatCard; readonly definition: CardDefinition }
    | { readonly type: 'check-battle-resolution'; readonly primaryEnemySlot: number }
    | { readonly type: 'end-turn-discard' }
    | { readonly type: 'enemy-attack'; readonly enemySlot: number }
    | {
          readonly type: 'counter-damage';
          readonly enemySlot: number;
          readonly amount: number;
          readonly fromFist: boolean;
      }
    | { readonly type: 'advance-enemy-intent'; readonly enemySlot: number }
    | { readonly type: 'pause-enemy-phase'; readonly nextEnemySlot: number }
    | { readonly type: 'advance-turn' }
    | { readonly type: 'begin-player-turn'; readonly draw?: boolean }
    | { readonly type: 'apply-opening-bonuses' };

/** Structured, JSON-serializable trace emitted by every executed combat queue step. */
export type CombatEvent =
    | { readonly type: 'card-play-start'; readonly cardId: string; readonly kind: CardKind; readonly cost: number }
    | { readonly type: 'equip-weapon'; readonly cardId: string; readonly kind: CardKind; readonly replacedId?: string }
    | { readonly type: 'consume-rage' }
    | {
          readonly type: 'damage-enemy';
          readonly enemySlot: number;
          readonly amount: number;
          readonly remainingHp: number;
          readonly sourceCardKind: CardKind;
          readonly copied?: boolean;
      }
    | { readonly type: 'gain-block'; readonly amount: number; readonly totalBlock: number; readonly source: string }
    | { readonly type: 'heal-player'; readonly amount: number; readonly health: number }
    | { readonly type: 'gain-strength'; readonly amount: number; readonly totalStrength: number }
    | { readonly type: 'draw-cards'; readonly requested: number; readonly drawn: number; readonly reshuffled: boolean }
    | { readonly type: 'apply-labyrinth'; readonly rule: string; readonly enemySlot: number }
    | { readonly type: 'fist-support'; readonly kind: CardKind; readonly message: string }
    | { readonly type: 'fist-combo'; readonly kind: CardKind; readonly message: string }
    | { readonly type: 'card-disposed'; readonly cardId: string; readonly kind: CardKind; readonly destination: CardDisposalDestination }
    | { readonly type: 'enemy-defeated'; readonly enemySlot: number; readonly enemy: string }
    | { readonly type: 'battle-won'; readonly enemy: string; readonly rewardSupplies: number }
    | { readonly type: 'battle-lost'; readonly reason: string }
    | { readonly type: 'end-turn-discard'; readonly discarded: number; readonly vanished: number; readonly retainedId: string | null }
    | { readonly type: 'enemy-attack'; readonly enemySlot: number; readonly incoming: number; readonly blocked: number; readonly hpLoss: number }
    | { readonly type: 'counter-damage'; readonly enemySlot: number; readonly amount: number; readonly remainingHp: number; readonly fromFist: boolean }
    | { readonly type: 'turn-started'; readonly turn: number; readonly stamina: number }
    | { readonly type: 'card-choice-opened'; readonly mode: string };

export interface CombatQueueContext {
    /** Appends an action to the end of the queue (normal FIFO card effect order). */
    addToBottom(action: CombatAction): void;
    /** Inserts an immediate reactive trigger at the very front of the queue. */
    addToTop(action: CombatAction): void;
    /** Inserts an ordered batch of follow-up actions at the front, preserving their relative order. */
    addAllToTop(actions: readonly CombatAction[]): void;
    /** Records an immutable resolution event for UI feedback, logging, and tests. */
    emit(event: CombatEvent): void;
    /** Halts remaining queued actions (e.g., battle ended or multi-enemy checkpoint reached). */
    stop(): void;
    readonly stopped: boolean;
}

export interface CombatDrainSummary {
    readonly stepsExecuted: number;
    readonly stopped: boolean;
    readonly events: readonly CombatEvent[];
}

export type CombatActionExecutor = (action: CombatAction, ctx: CombatQueueContext) => void;

export const MAX_COMBAT_QUEUE_STEPS = 256;

/**
 * Deterministic Slay-the-Spire style FIFO + addToTop action queue for combat effect resolution.
 * Completely engine-free so client preview, headless tests, and future server/replay share one queue.
 */
export class CombatActionQueue {
    private readonly queue: CombatAction[] = [];
    private readonly log: CombatEvent[] = [];
    private halted = false;

    constructor(private readonly maxSteps = MAX_COMBAT_QUEUE_STEPS) {}

    get length(): number {
        return this.queue.length;
    }

    get events(): readonly CombatEvent[] {
        return this.log;
    }

    addToBottom(action: CombatAction): void {
        this.queue.push(action);
    }

    addAllToBottom(actions: readonly CombatAction[]): void {
        for (const action of actions) this.queue.push(action);
    }

    addToTop(action: CombatAction): void {
        this.queue.unshift(action);
    }

    addAllToTop(actions: readonly CombatAction[]): void {
        for (let i = actions.length - 1; i >= 0; i--) {
            this.queue.unshift(actions[i]);
        }
    }

    emit(event: CombatEvent): void {
        this.log.push(event);
    }

    clear(): void {
        this.queue.length = 0;
        this.log.length = 0;
        this.halted = false;
    }

    drain(executor: CombatActionExecutor): CombatDrainSummary {
        let stepsExecuted = 0;
        const ctx: CombatQueueContext = {
            addToBottom: (action) => this.addToBottom(action),
            addToTop: (action) => this.addToTop(action),
            addAllToTop: (actions) => this.addAllToTop(actions),
            emit: (event) => this.emit(event),
            stop: () => {
                this.halted = true;
            },
            get stopped(): boolean {
                return false;
            },
        };
        Object.defineProperty(ctx, 'stopped', {
            get: () => this.halted,
            enumerable: true,
        });

        while (this.queue.length > 0 && !this.halted) {
            if (stepsExecuted >= this.maxSteps) {
                throw new Error(`CombatActionQueue exceeded max step guard (${this.maxSteps}).`);
            }
            const next = this.queue.shift()!;
            stepsExecuted += 1;
            executor(next, ctx);
        }

        const stopped = this.halted;
        this.queue.length = 0;
        this.halted = false;
        return {
            stepsExecuted,
            stopped,
            events: this.log.slice(),
        };
    }
}
