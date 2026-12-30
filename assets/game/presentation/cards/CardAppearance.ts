import styles from '../../../config/presentation/classic-card-art.json';
import spare from '../../../config/presentation/spare-parts-art.json';
import theme from '../../../config/presentation/theme.json';
import type { CardDefinition } from '../../core/content/CardTypes';
import { suitCard } from '../../core/content/SuitCards';

type Appearance = { art: string; color: string; artKey?: string; ruleFontSize?: number };
const classic: Readonly<Record<string, Appearance>> = { ...styles, ...spare };

// Classic editor snapshots carry explicit draft fields. Production cards use the ID registry.
function appearance(card: CardDefinition) {
    const id = card.fist && card.role === 'temporary' ? card.id.replace(/_temp$/, '') : card.id;
    return card.art !== undefined ? card : classic[id];
}

export function illustrationKey(card: CardDefinition) {
    return card.artKey ?? appearance(card)?.artKey;
}

export function cardRuleFontSize(card: CardDefinition): number | undefined {
    return card.ruleFontSize ?? appearance(card)?.ruleFontSize;
}

const tints = theme.layers.SuitCards;
const accents = { '♠': tints.spades, '♦': tints.diamonds, '♣': tints.clubs, '♥': tints.hearts };

export function cardAccent(card: CardDefinition): string {
    const printed = suitCard(card.id);
    const suit = printed ? printed.suit : card.suit;
    return suit === undefined ? (appearance(card)?.color ?? tints.neutral) : suit === null ? tints.neutral : accents[suit];
}

export function fallbackArt(card: CardDefinition): string {
    const printed = suitCard(card.id);
    if (!printed) return appearance(card)?.art ?? 'knife';
    return printed.type === 'attack' ? 'attack' : printed.block ? 'dodge' : 'battery';
}

/** Dark ink derived from the chosen accent keeps names legible on the paper card. */
export function titleColor(accent: string): string {
    return (
        '#' +
        [1, 3, 5]
            .map((offset) =>
                (
                    '0' +
                    Math.round(parseInt(accent.slice(offset, offset + 2), 16) * 0.45).toString(16)
                ).slice(-2)
            )
            .join('')
    );
}
