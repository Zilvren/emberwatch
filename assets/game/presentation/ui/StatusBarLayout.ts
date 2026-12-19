import theme from '../../../ashen-labyrinth/interface/theme.json';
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
export function battleStatusLayout(width: number, style = theme.hud) {
    const base = statusBarLayout(width, 'strip', false, false, style);
    if (base.mode === 'narrow') return base;
    const compact = base.mode === 'compact';
    const touch = width >= 940 && width < 1160;
    const padding = touch ? 16 : compact ? 22 : 36;
    const gap = compact ? 8 : 14;
    const y = (base.height - (touch ? 78 : 62)) / 2;
    const edge = width / 2 - padding;
    const slot = (x: number, width: number) => ({ x, y, width, height: touch ? 74 : 46 });
    const day = slot(-edge + 52, 104);
    const supplies = slot(-edge + 178, 119);
    const save = slot(-edge + 251, 26);
    const button = touch ? 78 : compact ? 48 : 54;
    const step = button + gap;
    const utilities = [2, 1, 0].map(i => slot(edge - button / 2 - i * step, button));
    const deck = slot(edge - 3 * step - 41, 82);
    const sections = [save, day, supplies, slot(0, 0), deck];
    return { ...base, padding, sections, utilities, round: slot(0, compact ? 156 : 188) };
}
