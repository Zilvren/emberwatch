import theme from '../../../config/presentation/theme.json';
export interface StatusSlot { x: number; y: number; width: number; height: number }
export function statusBarLayout(width: number, presentation: 'strip' | 'floating' = 'strip', recipesVisible = false, healthVisible = true, style = theme.hud) {
    const narrow = width < style.compactMin;
    const padding = narrow ? 12 : Math.min(66, Math.round(width * .047));
    const height = narrow ? Math.max(style.narrowHeight, 56 + Math.max(style.buttonHeight, style.floatingButtonHeight)) : style.height;
    const mode = narrow ? 'narrow' : width < style.wideMin ? 'compact' : 'wide';
    const count = recipesVisible ? 4 : 3;
    const gap = narrow ? 6 : mode === 'compact' ? 10 : 18;
    const button = narrow ? 44 : mode === 'compact' ? 48 : 58;
    const buttonHeight = presentation === 'floating' ? style.floatingButtonHeight : style.buttonHeight;
    const bagWidth = narrow ? 62 : mode === 'compact' ? 72 : 84;
    const menu = bagWidth + count * (button + gap);
    const roundWidth = healthVisible ? 0 : narrow ? 90 : mode === 'compact' ? 126 : 180;
    const available = width - padding * 2 - (narrow ? 0 : menu + gap) - (roundWidth ? roundWidth + gap : 0);
    const widths = [64, 100, 100, healthVisible ? 138 : 0];
    const scale = Math.min(1, (available - gap * (healthVisible ? 3 : 2)) / widths.reduce((a, b) => a + b, 0));
    let x = -width / 2 + padding;
    const sections: StatusSlot[] = widths.map(base => {
        const w = base * scale;
        const slot = { x: x + w / 2, y: narrow ? 26 : 0, width: w, height: 44 };
        if (w) x += w + gap;
        return slot;
    });
    const y = narrow ? -28 : 0;
    let left = narrow ? -menu / 2 : width / 2 - padding - menu;
    const roundRight = narrow ? width / 2 - padding : left - gap;
    const roundX = Math.min(roundRight - roundWidth / 2, Math.max(narrow ? roundRight : 0, x + roundWidth / 2));
    const round = { x: roundX, y: narrow ? 26 : 0, width: roundWidth, height: 40 };
    sections.push({ x: left + bagWidth / 2, y, width: bagWidth, height: buttonHeight });
    left += bagWidth + gap;
    const utilities: StatusSlot[] = [];
    for (let i = 0; i < count; i++) {
        utilities.push({ x: left + button / 2, y, width: button, height: buttonHeight });
        left += button + gap;
    }
    return {width, height, padding, mode, sections, utilities, round};
}

/** Keep the same alignment box as the other screens so entering a fight
 * cannot move the top edge between the first layout and the resize event. */
export function battleStatusLayout(width: number, style = theme.hud, recipesVisible = false, stoneRail = false) {
    const base = statusBarLayout(width, 'strip', recipesVisible, false, style);
    if (base.mode === 'narrow') return base;
    const compact = base.mode === 'compact';
    const touch = width >= 940 && width < 1160;
    const padding = touch ? 16 : compact ? 22 : 36;
    const gap = compact ? 8 : 14;
    const y = base.height / 2 - (stoneRail || touch ? stoneRowCenter : 31);
    const edge = width / 2 - padding;
    // The tall illustrated navigation needs a 60-unit hit height on desktop.
    const slot = (x: number, width: number) => ({ x, y, width, height: touch ? 74 : 60 });
    const hidden = slot(0, 0);
    const button = touch ? 78 : compact ? 48 : 54;
    const step = button + gap;
    const utilities = (recipesVisible ? [3, 2, 1, 0] : [2, 1, 0]).map(i => slot(edge - button / 2 - i * step, button));
    const deckWidth = 94;
    const deck = slot(edge - utilities.length * step - deckWidth / 2, deckWidth);
    const sections = [hidden, hidden, hidden, hidden, deck];
    return { ...base, padding, sections, utilities, round: hidden };
}

// The painted edge falls below the control row. The last 28 units include
// irregular stone chips and their transparent shadow, not an input surface.
export const stoneRowCenter = 39;
export const stoneRailHeight = 106;

export function stoneRelicLayout(width: number, height: number, count: number) {
    // Reserve the recipe button even when hidden so relics stay put during a choice.
    const grid = battleStatusLayout(width, undefined, true, true);
    const deck = grid.sections[4];
    const inset = 26;
    const room = width / 2 + deck.x - deck.width / 2 - inset - 16;
    const scale = Math.min(1, room / (55 * Math.max(1, count)));
    return {
        left: -width / 2 + inset,
        y: height / 2 - stoneRowCenter,
        slotSize: 44 * scale,
        gap: 11 * scale,
        scale,
    };
}

/** Reserve a real gap after the displayed deck, including its scale and stroke. */
export function battleDeckReadout(width: number, iconSide: number) {
    const icon = Math.min(iconSide, width - 26);
    const countWidth = width - icon - 2;
    return { icon, iconX: (icon - width) / 2, countWidth, countX: (width - countWidth) / 2 };
}
