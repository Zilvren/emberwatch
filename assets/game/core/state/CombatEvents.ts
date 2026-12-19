import type { CardKind } from '../content/CardTypes';

export type CardDisposalDestination = 'discard' | 'equipped' | 'exhausted';

/** Structured, JSON-serializable trace emitted by every executed combat queue step. */
export type CombatEvent =
    | {
          readonly type: 'card-play-start';
          readonly cardId: string;
          readonly kind: CardKind;
          readonly cost: number;
      }
    | {
          readonly type: 'equip-weapon';
          readonly cardId: string;
          readonly kind: CardKind;
          readonly replacedId?: string;
      }
    | { readonly type: 'consume-rage' }
    | {
          readonly type: 'damage-enemy';
          readonly enemySlot: number;
          readonly amount: number;
          readonly armorBlocked?: number;
          readonly remainingHp: number;
          readonly sourceCardKind: CardKind;
          readonly copied?: boolean;
      }
    | {
          readonly type: 'gain-block';
          readonly amount: number;
          readonly totalBlock: number;
          readonly source: string;
      }
    | { readonly type: 'heal-player'; readonly amount: number; readonly health: number }
    | { readonly type: 'gain-strength'; readonly amount: number; readonly totalStrength: number }
    | {
          readonly type: 'draw-cards';
          readonly requested: number;
          readonly drawn: number;
          readonly reshuffled: boolean;
      }
    | { readonly type: 'apply-labyrinth'; readonly rule: string; readonly enemySlot: number }
    | { readonly type: 'fist-support'; readonly kind: CardKind; readonly message: string }
    | { readonly type: 'fist-combo'; readonly kind: CardKind; readonly message: string }
    | {
          readonly type: 'card-disposed';
          readonly cardId: string;
          readonly kind: CardKind;
          readonly destination: CardDisposalDestination;
      }
    | { readonly type: 'enemy-defeated'; readonly enemySlot: number; readonly enemy: string }
    | { readonly type: 'battle-won'; readonly enemy: string; readonly rewardSupplies: number }
    | { readonly type: 'battle-lost'; readonly reason: string }
    | {
          readonly type: 'end-turn-discard';
          readonly discarded: number;
          readonly vanished: number;
          readonly retainedId: string | null;
      }
    | {
          readonly type: 'enemy-attack';
          readonly enemySlot: number;
          readonly incoming: number;
          readonly blocked: number;
          readonly hpLoss: number;
          readonly hits?: number;
      }
    | {
          readonly type: 'enemy-prepare-action';
          readonly enemySlot: number;
          readonly armorGained: number;
          readonly attackGained: number;
      }
    | {
          readonly type: 'enemy-echo-shift';
          readonly enemySlot: number;
          readonly intent: 'attack' | 'prepare';
          readonly hits: number;
          readonly intentArmor: number;
          readonly intentGrowth: number;
      }
    | {
          readonly type: 'counter-damage';
          readonly enemySlot: number;
          readonly amount: number;
          readonly armorBlocked?: number;
          readonly remainingHp: number;
          readonly fromFist: boolean;
      }
    | { readonly type: 'turn-started'; readonly turn: number; readonly stamina: number }
    | { readonly type: 'card-choice-opened'; readonly mode: string };
