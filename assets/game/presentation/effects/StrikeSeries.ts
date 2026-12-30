import type { CardDefinition } from '../../core/content/CardTypes';
import type { CutPath, CutSettings } from './StrikeMotion';
import {
    bladeProfile,
    doublePath,
    type DoubleCut,
    type DoubleSettings,
} from './BreakthroughMotion';

/** Printed attacks emit one event per blow. Physical cards can settle all hits in one event. */
export function strikesPerEvent(
    printedType: string | undefined,
    effect: CardDefinition['effect'] | undefined
): number {
    if (printedType) return printedType === 'attack' || printedType === 'joker' ? 1 : 0;
    return effect?.type === 'damage' ? (effect.hits ?? 1) : 0;
}

export interface StrikeSeries {
    index: number;
    count: number;
    gap: number;
    grouped: boolean;
}

/** Keep the last pair at the selected emphasis. Early cuts shorten as the cadence increases. */
export function seriesPart(index: number, count: number): DoubleCut | undefined {
    if (count <= 1) return;
    if (index === count - 1) return 'heavy';
    if (index === count - 2) return 'opening';
    return 'light';
}

export function seriesPath(p: CutPath, part: DoubleCut, series?: StrikeSeries) {
    // Keep the full range of bearings until the two crossing strokes.
    return part === 'light' && series ? p : doublePath(p, part);
}

export function seriesBlade(
    base: CutSettings,
    combo: DoubleSettings,
    part?: DoubleCut,
    series?: StrikeSeries
) {
    const blade = bladeProfile(base, combo, part);
    if (!series || series.count < 3) return blade;
    // Equal travel and release times across the series. Weight comes from the finishing width and core.
    const speed = Math.min(combo.seriesTime, (series.gap * 1.35) / base.life);
    blade.rapid = true;
    blade.gap = series.gap;
    blade.cut.reach = base.reach * speed;
    blade.cut.tailStart = base.tailStart * speed;
    blade.cut.glint = base.glint * speed;
    blade.cut.life = base.life * speed;
    return blade;
}

export function seriesSpacing(
    count: number,
    settings: { gap: number; seriesGap?: number },
    budget: number
) {
    const gap = count >= 3 ? (settings.seriesGap ?? settings.gap) : settings.gap;
    return Math.min(gap, budget / Math.max(count - 1, 1));
}
