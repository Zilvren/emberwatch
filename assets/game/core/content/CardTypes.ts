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
export const SUPPLY_RARITIES = [...CARD_RARITIES, 'red'] as const;
export type BattleCardRarity = (typeof CARD_RARITIES)[number];
export type CardRarity = (typeof SUPPLY_RARITIES)[number];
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
/** Mechanic name, primary effect, and the number of configurable parameters. */
export const WARRIOR_RULES = {
    'blade': ['equip', 0],
    'plainSlash': ['damage', 1],
    'slash': ['damage', 2],
    'dragonSlash': ['damage', 1],
    'random-fist': ['equip', 0],
    'opening': ['power', 0],
    'retrieve': ['power', 0],
    'chain': ['power', 0],
    'bladeStrength': ['power', 1],
    'replay': ['power', 0],
    'armor': ['block|skill', 1],
    'keepBlock': ['power', 0],
    'shock': ['power', 1],
    'lastDraw': ['block', 1],
    'safeBlock': ['block', 1],
    'doubleBlock': ['block', 0],
    'payBlock': ['damage', 1],
    'erosion': ['damage', 1],
    'heroBlood': ['power', 1],
    'sweep': ['damage', 1],
    'bloodDraw': ['damage', 1],
    'bloodDamage': ['power', 1],
    'lastBlood': ['damage', 1],
    'bloodWeak': ['power', 1],
    'freeWeapon': ['damage', 0],
    'generateBlock': ['power', 1],
    'generatedFree': ['damage', 1],
    'weaponEcho': ['power', 0],
    'armed': ['damage', 1],
    'veteran': ['damage', 1],
    'fetchWeapon': ['skill', 0],
    'fieldCover': ['block', 0],
    'copyAttack': ['skill', 0],
    'trade': ['skill', 1],
    'adapt': ['skill', 1],
    'surprise': ['draw', 0],
    'lastSweep': ['damage', 1],
    'lastRetrieve': ['damage', 0],
    'prepare': ['skill', 2],
    'refund': ['power', 1],
    'strength': ['damage', 1],
    'turnStrength': ['skill', 1],
    'shield': ['equip', 2],
    'bloodBlade': ['equip', 1],
    'wrath': ['damage', 1],
    'bound-fist': ['equip', 2],
} as const;
export type WarriorRule = keyof typeof WARRIOR_RULES;
export interface WarriorEffect {
    rule: WarriorRule;
    value?: number;
    extra?: number;
}
export interface LabyrinthCatalog {
    warriorSharedStarter?: boolean;
    /** Warrior quantities for shared prints. Archived chapters stored their local starter IDs here. */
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
        warrior?: WarriorEffect;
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
    'continue-combo',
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
          temporaryAmount?: number;
          counter?: { partial: number; extra: number };
          damagePerHit?: number;
          blockPerCard?: number;
      }
    | { type: 'support'; action: FistSupport };
