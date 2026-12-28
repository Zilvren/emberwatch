/** Stable profession keys belong to the current expedition, never to a second campaign. */
export const PROFESSIONS = Object.freeze({
    magician: Object.freeze({ template: 'die', relic: 'four_suit_die' }),
    warrior: Object.freeze({ template: 'standard', relic: 'arsenal_heart' }),
} as const);
export type Profession = keyof typeof PROFESSIONS;
export const DEFAULT_PROFESSION: Profession = 'magician';

export function isProfession(value: unknown): value is Profession {
    return typeof value === 'string' && Object.prototype.hasOwnProperty.call(PROFESSIONS, value);
}

export function usesDie(profession: Profession): boolean {
    return PROFESSIONS[profession].relic === 'four_suit_die';
}

export type CardOwner = Profession | 'shared';
export function isCardOwner(value: unknown): value is CardOwner {
    return value === 'shared' || isProfession(value);
}

type CardIdentity = {
    readonly id?: string;
    readonly code?: string;
    readonly role?: string;
    readonly profession?: CardOwner;
};

/** Defaults only for pre-ownership records, old editor backups and system-generated stock. */
export function originalOwner(card: CardIdentity): CardOwner {
    if (card.role === 'supply') return 'shared';
    const code = card.code ?? /^suit_([a-z0-9]+)(?:_plus)?$/.exec(card.id ?? '')?.[1].toUpperCase();
    if (!code) return 'warrior';
    return code === 'B1' || code === 'B2' ? 'shared' : 'magician';
}

export function cardProfession(card: CardIdentity): CardOwner {
    return card.profession ?? originalOwner(card);
}

export function isSharedCard(card: CardIdentity): boolean {
    return card.role !== 'supply' && cardProfession(card) === 'shared';
}

export function availableTo(card: CardIdentity, profession: Profession): boolean {
    const owner = cardProfession(card);
    return owner === 'shared' || owner === profession;
}

/** Numbered prints carry their own suit rules. Stock and other professions keep their templates. */
export function canChooseCardSuit(card: CardIdentity): boolean {
    return (
        !card.code &&
        cardProfession(card) === 'magician' &&
        card.role !== 'supply' &&
        card.role !== 'cash'
    );
}

export function cardTemplate(card: CardIdentity, viewing?: Profession) {
    if (card.role === 'supply') return 'supply' as const;
    const owner = cardProfession(card);
    // Tokens created by an explicit effect are shown in the recipient's hand.
    if (card.role === 'temporary' && viewing) return PROFESSIONS[viewing].template;
    return PROFESSIONS[owner === 'shared' ? (viewing ?? DEFAULT_PROFESSION) : owner].template;
}

export function templateLayout(template: ReturnType<typeof cardTemplate>) {
    return template === 'standard' ? 'warriorLayout' : 'layout';
}
