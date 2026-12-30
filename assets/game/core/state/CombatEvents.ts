import type { CardKind, CardSuit, Suit } from '../content/CardTypes';

/** Only the modifiers used at this contact. The live status row can change before the hit is shown. */
export type StrikeModifier = 'strength' | 'weak' | 'vulnerable' | 'reduction';
export function strikeModifiers(applied: Partial<Record<StrikeModifier, number | undefined>>) {
    const modifiers = (Object.keys(applied) as StrikeModifier[]).filter(k => (applied[k] ?? 0) > 0);
    return modifiers.length ? { modifiers } : {};
}

/** One actual enemy strike after block, prevention and the zero-HP floor. Never persisted. */
export interface ReceivedHit {
    readonly prevented?: true;
    readonly health: number;
    readonly block: number;
    readonly loss: number;
    readonly absorbed: number;
}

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
          readonly modifiers?: readonly StrikeModifier[];
          readonly enemySlot: number;
          readonly remainingArmor?: number;
          readonly amount: number;
          readonly armorBlocked?: number;
          readonly remainingHp: number;
          readonly sourceCardKind: CardKind;
          readonly copied?: boolean;
          readonly passive?: boolean;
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
          /** Scheduled hand and opening compass only. Delayed draws and full-wheel draws are extra. */
          readonly normal?: true;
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
    | { readonly type:'enemy-recoil'; readonly enemySlot:number; readonly amount:number; readonly remainingHp:number }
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
          readonly modifiers?: readonly StrikeModifier[];
          readonly enemySlot: number;
          readonly strikes: readonly ReceivedHit[];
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
          readonly type: 'counter-damage';
          readonly enemySlot: number;
          readonly remainingArmor?: number;
          readonly amount: number;
          readonly armorBlocked?: number;
          readonly remainingHp: number;
          readonly fromFist: boolean;
      }
    | { readonly type: 'turn-started'; readonly turn: number; readonly stamina: number }
    | { readonly type: 'suit-rolled'; readonly face: Suit; readonly source: 'natural' | 'extra' | 'rescue' }
    | { readonly type: 'card-dyed'; readonly cardId: string; readonly previous: CardSuit; readonly suit: Suit }
    | { readonly type: 'card-choice-opened'; readonly mode: string };
