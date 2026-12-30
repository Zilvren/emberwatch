import limits from '../../../config/gameplay/limits.json';
import type { CardOwner } from './Professions';
/** Data contracts shared by the card, recipe and fist validators. No registry or rule execution. */
export type CardKind = string;
export const SUITS = Object.freeze(['♠', '♦', '♣', '♥'] as const);
export type Suit = (typeof SUITS)[number];
export type CardSuit = Suit | null;
export type EffectType =
    'damage' | 'block' | 'heal' | 'equip' | 'draw' | 'strength' | 'skill' | 'power' | 'none';
export type CardRole = 'basic' | 'normal' | 'temporary' | 'cash' | 'supply';
export const CARD_RARITIES = ['common', 'rare', 'scarce'] as const;
export type CardRarity = (typeof CARD_RARITIES)[number];
export const LABYRINTH_RULES = {
    'blood-erosion': ['damage'],
    calm: ['damage', 'block', 'skill'],
    'temporary-calm': ['block', 'skill'],
    'gain-stamina': ['skill'],
    'next-skill-free': ['skill'],
    'calm-block': ['block'],
    'discard-to-top': ['block'],
    'draw-on-defer': ['power'],
    'temporary-to-block': ['skill'],
    'raise-calm-limit': ['power'],
    'calibrate-attack': ['skill'],
    'block-per-spent-calm': ['skill'],
    'deferred-damage': ['damage'],
    'deferred-draw': ['block'],
    'retain-hand': ['skill'],
    'deferred-counter': ['block'],
} as const;
export type LabyrinthRule = keyof typeof LABYRINTH_RULES;
export interface LabyrinthEffect {
    rule: LabyrinthRule;
    amount: number;
    threshold?: number;
}
export interface LabyrinthCatalog {
    starter: Readonly<Record<string, number>>;
    /** Historic wire key for extra starts. Ownership determines which decks receive each card. */
    warriorExtras?: Readonly<Record<string, number>>;
    discoveryPool: readonly string[];
}
export interface RageEffect {
    threshold: number;
    damage?: number;
    damagePercentMaxHp?: number;
    copyDefenseTimes?: number;
}
/** A print may request a size in half-point steps, matching the 2x text texture. */
export const CARD_RULE_SIZES = Object.freeze(Array.from({ length: 16 }, (_, i) => 8 + i / 2));

export interface CardDefinition {
    id: string;
    profession?: CardOwner;
    /** Native suit on an authored magician card. Null is an intentional unmarked print. */
    suit?: CardSuit;
    name: string;
    tag: string;
    cost: number;
    weight: number;
    text: string;
    summary?: string;
    ruleFontSize?: number;
    /** Optional fields in the classic workshop wire format. Four-suit cards omit these. */
    color?: string;
    art?: string;
    /** Explicit atlas frame, or use the card's automatic binding and fallback art. */
    artKey?: string;
    role: CardRole;
    initialCount: number;
    reward: boolean;
    rewardWeight?: number;
    rarity?: CardRarity;
    weaponSlots?: number;
    rageWeapon?: boolean;
    generateEvery?: number;
    supplyValue?: number;
    canSynthesize?: boolean;
    synthesisOnly?: true;
    oncePerBattle?: true;
    chapter?: 'ashen-labyrinth';
    fist?: FistCard;
    effect: {
        type: EffectType;
        amount: number;
        hits?: number;
        equippedStrength?: number;
        generatedCard?: string;
        generatedCards?: readonly string[];
        block?: number;
        bonusWhen?: 'after-attack' | 'behind-cover';
        bonus?: number;
        extraDraw?: number;
        rage?: RageEffect;
        labyrinth?: LabyrinthEffect;
    };
}

export const FIST_MOVES = ['left-hook', 'right-hook', 'uppercut', 'straight', 'parry'] as const;
export type FistMove = (typeof FIST_MOVES)[number];
export const FIST_HOOKS = limits.fist.fetch as readonly FistMove[];
export const FINISHER_TIERS = limits.finishers;
export type FistFinisher = keyof typeof FINISHER_TIERS;
export const SUPPORT_ACTIONS = [
    'fetch-hook',
    'switch-stance',
    'after-finisher',
    'recover-stamina',
] as const;
export type FistSupport = (typeof SUPPORT_ACTIONS)[number];
// Support actions act on one instance, independently of the number of choices shown.
export const FIST_TARGET_COUNT=1;
export type FistTargetAction = 'switch-stance' | 'recover-stamina';

export type FistCard =
    | { type: 'move'; move: FistMove }
    | {
          type: 'finisher';
          combo: FistFinisher;
          temporaryCost: number;
          counter?: { partial: number; extra: number };
          damagePerHit?: number;
          blockPerCard?: number;
      }
    | { type: 'support'; action: FistSupport };
