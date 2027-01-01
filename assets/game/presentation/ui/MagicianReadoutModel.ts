import { SUITS } from '../../core/content/CardTypes';
import type { GameReadModel } from '../../core/GameReadModel';
import hud from '../../../config/presentation/battle-hud.json';
import type { battleWindowLayout } from './BattleWindowLayout';

// The existing badge and ticket indices stay fixed. Each open-light level
// adds only the twelve flat frames (outline, solid and warm engraving).
const current = 24 + hud.magician.badges.length * 3 - 2;
const expanded = current + 2 * SUITS.length;
const flatCount = 3 * SUITS.length;
const singleChip = expanded + 2 * flatCount;
export const tiles = {
    off: 0,
    lit: 4,
    glow: 8,
    closed: 12,
    both: 16,
    full: 20,
    badges: 24,
    current,
    expanded,
    singleChip,
    loss: singleChip + 1,
    total: singleChip + 2,
} as const;

/** The closed die and its launch share the energy axis. Only opening the strip
 * may move its centre, by just enough to clear the left screen edge. */
export function dieDock(
    frame: ReturnType<typeof battleWindowLayout>,
    energyHeight: number,
    spec = hud.magician
) {
    const scale = 1 + 0.15 * frame.portrait;
    const closedSide = spec.dieSize * 0.9;
    const openWidth = spec.openSize * 2.42;
    const safeY = (energyHeight * frame.energyScale + Math.max(closedSide, spec.openSize) * scale) / 2 + 8;
    const shift = Math.max(0, 12 + openWidth * scale / 2 - (frame.energyX + frame.width / 2));
    return {
        x: frame.energyX,
        y: frame.actionY + Math.max(spec.buttonOffset * scale, safeY),
        scale, shift, closedSide, openWidth,
    };
}

/** Resolve the final face during the last rebound. The stationary hold must
 * contain no further changes to the shell, lighting or side engraving. */
export const rollSettleAt = 0.70;
export const rollStillAt = 0.84;
export function landingOpacity(fraction: number) {
    const u = Math.min(1, Math.max(0, (fraction - rollSettleAt) / (rollStillAt - rollSettleAt)));
    return Math.round(255 * u * u * (3 - 2 * u));
}

function openLevel(progress: number, level: number): number {
    const t = Math.max(0, Math.min(1, (progress - 0.16) / 0.72));
    return Math.round(level * t * t * (3 - 2 * t));
}

export function openFaceOffset(progress: number, level = hud.magician.openLight): number {
    const step = openLevel(progress, level);
    return step ? expanded + (step - 1) * flatCount : 0;
}

/** The first row lights the folded die. The other rows follow the base exposure. */
export function fullGlowIndex(
    index: number,
    closed: boolean,
    progress: number,
    level = hud.magician.openLight
) {
    return (closed ? 0 : 1 + openLevel(progress, level)) * SUITS.length + index;
}
type ReadoutGame = Pick<GameReadModel, 'battle' | 'profession'>;
export interface WagerBadge {
    icon: 'chips' | 'stake';
    amount: number;
    tile: number;
}

export function wagerBadges(game: ReadoutGame): WagerBadge[] {
    const s = game.battle?.suit;
    if (game.profession !== 'magician' || !s || (!s.ticket && !s.pot && !s.gamble && !s.preparedWager)) return [];
    const badges = hud.magician.badges;
    const result: WagerBadge[] = [
        { icon: 'chips', amount: s.pot, tile: tiles.badges + badges.indexOf('chips') },
    ];
    const ticket = s.ticket;
    if (ticket) {
        const suits = SUITS.filter((suit) => ticket.colors.indexOf(suit) >= 0).join('');
        const amount = ticket.entries.reduce((sum, entry) => sum + entry.amount, 0);
        result.push({ icon: 'stake', amount, tile: tiles.badges + badges.indexOf(suits) });
    }
    return result;
}

export function magicianReadout(game: ReadoutGame) {
    const s = game.battle?.suit;
    if (game.profession !== 'magician' || !s) return null;
    const lights = SUITS.map((suit, index) => {
        const on = s.lit.indexOf(suit) >= 0;
        const active = s.face === suit || s.turn.extra.indexOf(suit) >= 0;
        return { on, active, tile: (on ? tiles.lit : tiles.off) + index, peak: tiles.glow + index };
    });
    return {
        face: SUITS.indexOf(s.face),
        lights,
        full: lights.every((light) => light.on),
    };
}

export function lampOpacity(elapsed: number) {
    const { breathSeconds, risePercent, glowOpacity } = hud.magician;
    const phase = (elapsed % breathSeconds) / breathSeconds;
    const peak = risePercent / 100;
    const t = phase < peak ? phase / peak : (1 - phase) / (1 - peak);
    return Math.round((glowOpacity * (1 - Math.cos(Math.PI * t))) / 2);
}

// The first half-cosine meets the repeating pulse at its crest with zero slope.
export function fullSetOpacity(age: number) {
    const { glowRiseSeconds, glowOpacity, breathSeconds, risePercent } = hud.magician;
    if (age < glowRiseSeconds) {
        const t = Math.max(0, age) / glowRiseSeconds;
        return Math.round((glowOpacity * (1 - Math.cos(Math.PI * t))) / 2);
    }
    const phase = age - glowRiseSeconds + (breathSeconds * risePercent) / 100;
    return Math.round(0.76 * glowOpacity + 0.24 * lampOpacity(phase));
}
