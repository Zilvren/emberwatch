import type motion from '../../../config/presentation/motion.json';
import type { CombatEvent, StrikeModifier } from '../../core/state/CombatEvents';
import type { CardDefinition, CardKind } from '../../core/content/CardTypes';
import { suitCard } from '../../core/content/SuitCards';
import type { DoubleCut } from './BreakthroughMotion';
import { seriesSpacing, strikesPerEvent, type StrikeSeries } from './StrikeSeries';

export type VitalTiming = typeof motion.vitals;
export const HERO = -1;

export type StatusUse = { slot: number; icon: StrikeModifier | 'counter' | 'prevent' };

export interface VitalHit {
    slot: number;
    hp: number;
    guard: number;
    loss: number;
    absorbed: number;
    counter: boolean;
    index: number;
    count: number;
    at: number;
    uses?: StatusUse[];
    sourceCardKind?: CardKind;
    doubleCut?: DoubleCut;
    series?: StrikeSeries;
}

interface StrikeTiming {
    matches: (kind: CardKind) => boolean;
    gap: number;
    seriesGap?: number;
    strokes?: (kind: CardKind) => number;
}

// Build a visual series from contiguous contacts of the same attack on this target only.
// A warrior attack with a single aggregate event keeps one number and one meter transition.
function planSeries(group: VitalHit[], timing: VitalTiming, style: StrikeTiming): void {
    if (!style.strokes) return;
    for (let i = 0; i < group.length;) {
        const first = group[i], kind = first.sourceCardKind;
        const strokes = kind && !first.doubleCut ? style.strokes(kind) : 0;
        if (!strokes) {
            i++;
            continue;
        }
        const grouped = strokes > 1;
        let end = i + 1;
        if (!grouped) {
            while (end < group.length && group[end].sourceCardKind === kind) end++;
        }
        const count = grouped ? strokes : end - i;
        const gap = seriesSpacing(count, style, timing.comboLimit);
        // Avoid overtaking a different queued action resolved by the same play.
        const step = group.length === count ? gap : Math.min(gap, hitSpacing(group.length, timing));
        for (let j = i; j < end; j++) {
            const hit = group[j];
            hit.at = first.at + (j - i) * step;
            if (hit.loss > 0)
                hit.series = { index: j - i, count, gap: grouped ? gap : step, grouped };
        }
        i = end;
    }
}

/** Active attack cards (both professions) trigger the strike flash on enemy HP loss. */
export function isActiveAttackStrike(
    hit: Pick<VitalHit, 'slot' | 'loss' | 'counter' | 'sourceCardKind'>,
    cards: Readonly<Record<string, Pick<CardDefinition, 'effect'>>>
): boolean {
    if (hit.slot === HERO || hit.counter || hit.loss <= 0 || !hit.sourceCardKind) return false;
    return strikesPerEvent(suitCard(hit.sourceCardKind)?.type, cards[hit.sourceCardKind]?.effect) > 0;
}

/** Keep hit histories separate by recipient. Area attacks play in parallel. */
export function planVitalHits(
    events: readonly CombatEvent[],
    timing: VitalTiming,
    pair?: StrikeTiming
): VitalHit[] {
    const groups = new Map<number, VitalHit[]>();
    function add(
        slot: number,
        hp: number,
        guard: number,
        loss: number,
        absorbed: number,
        counter = false,
        uses?: StatusUse[],
        sourceCardKind?: CardKind
    ) {
        const group = groups.get(slot) ?? [];
        group.push({
            slot,
            hp,
            guard,
            loss,
            absorbed,
            counter,
            index: group.length,
            count: 0,
            at: 0,
            ...(uses?.length ? { uses } : {}),
            ...(sourceCardKind ? { sourceCardKind } : {}),
        });
        groups.set(slot, group);
    }
    const applied = (keys: readonly StrikeModifier[] | undefined, source: number, target: number) =>
        (keys ?? []).map((icon): StatusUse => ({
            icon, slot: icon === 'strength' || icon === 'weak' ? source : target,
        }));
    for (const e of events) {
        if (e.type === 'enemy-recoil') {
            add(e.enemySlot, e.remainingHp, 0, e.amount, 0, true);
        } else if (e.type === 'damage-enemy' || e.type === 'counter-damage') {
            const absorbed = e.armorBlocked ?? 0;
            const counter = e.type === 'counter-damage';
            add(
                e.enemySlot,
                e.remainingHp,
                e.remainingArmor ?? 0,
                counter ? Math.max(0, e.amount - absorbed) : e.amount,
                absorbed,
                counter,
                counter ? (e.fromFist ? [{slot:HERO, icon:'counter'}] : undefined)
                        : applied(e.modifiers, HERO, e.enemySlot),
                counter || e.passive ? undefined : e.sourceCardKind
            );
        } else if (e.type === 'enemy-attack') {
            for (const h of e.strikes) {
                const uses=applied(e.modifiers, e.enemySlot, HERO);
                if (h.prevented) uses.push({slot:HERO,icon:'prevent'});
                add(HERO, h.health, h.block, h.loss, h.absorbed, false, uses);
            }
        }
    }
    const hits: VitalHit[] = [];
    for (const group of groups.values()) {
        const gap = hitSpacing(group.length, timing);
        for (const hit of group) {
            hit.count = group.length;
            hit.at = gap * hit.index;
            if (hit.sourceCardKind && pair?.matches(hit.sourceCardKind)) {
                const prior = group[hit.index - 1];
                // Pair consecutive real contacts per target. A lethal opener has no invented follow-up.
                if (prior?.doubleCut === 'light' && prior.sourceCardKind === hit.sourceCardKind) {
                    if (prior.loss > 0 && hit.loss > 0) prior.doubleCut = 'opening';
                    hit.doubleCut = 'heavy';
                    hit.at = prior.at + Math.min(pair.gap, group.length > 2 ? gap : timing.comboLimit);
                } else hit.doubleCut = 'light';
            }
            hits.push(hit);
        }
        if (pair) planSeries(group, timing, pair);
    }
    return hits.sort((a, b) => a.at - b.at);
}

export function hitSpacing(count: number, t: VitalTiming): number {
    return Math.min(t.hitGap, t.comboLimit / Math.max(1, count - 1));
}

const unit = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => {
    const x = unit(v);
    return x * x * (3 - 2 * x);
};

/** Shared by the game and content workshop. The real red line never interpolates. */
export function vitalFrame(from: number, to: number, age: number, last: boolean, t: VitalTiming) {
    const flash = 1 - smooth(age / t.flashTime);
    const progress = smooth((age - t.trailHold) / t.trailTime);
    const u = unit(age / t.recoilTime);
    const push = last ? t.lastRecoil : t.recoil;
    return {
        edge: from + (to - from) * progress,
        flash,
        recoil: push * Math.sin(u * Math.PI * 2.1) * (1 - u) ** 1.65,
        complete: progress >= 1 && u >= 1,
    };
}

/** One queue per battle. New inputs settle unfinished feedback without delaying the next command. */
export class VitalTimeline {
    private pending: readonly VitalHit[] = [];
    private elapsed = 0;
    private cursor = 0;
    private show?: (hit: VitalHit) => void;
    private done?: () => void;

    start(
        hits: readonly VitalHit[],
        show: (hit: VitalHit) => void,
        done?: () => void,
        reduced = false
    ): void {
        this.finish();
        this.pending = hits;
        this.elapsed = 0;
        this.cursor = 0;
        this.show = show;
        this.done = done;
        this.advance(reduced ? Infinity : 0);
    }
    advance(dt: number): void {
        if (!this.show) return;
        this.elapsed += dt;
        while (
            this.cursor < this.pending.length &&
            this.pending[this.cursor].at <= this.elapsed + 1e-6
        )
            this.show(this.pending[this.cursor++]);
        if (this.cursor === this.pending.length) {
            const done = this.done;
            this.clear();
            done?.();
        }
    }
    finish(): void {
        this.advance(Infinity);
    }
    clear(): void {
        this.pending = [];
        this.show = undefined;
        this.done = undefined;
        this.cursor = 0;
    }
}

// Fracture seams share the outer vertices of the C2 guard and armor artwork.
const pieces = [
    {
        poly: [
            [-14.6, -11],
            [-8.8, -15],
            [0, -11.8],
            [-3, -2],
            [-13, 5],
        ],
        velocity: [-58, 44],
        spin: -2.8,
        tint: '#92aec2',
    },
    {
        poly: [
            [0, -11.8],
            [8.8, -15],
            [14.6, -11],
            [13.7, -2],
            [3, 2],
            [-3, -2],
        ],
        velocity: [41, 88],
        spin: 3.4,
        tint: '#adc5d6',
    },
    {
        poly: [
            [-3, -2],
            [3, 2],
            [1, 8],
            [-6, 12],
            [-13, 5],
        ],
        velocity: [-20, -6],
        spin: 4.5,
        tint: '#698aa7',
    },
    {
        poly: [
            [3, 2],
            [13.7, -2],
            [13, 5],
            [6, 12],
            [1, 8],
        ],
        velocity: [71, 12],
        spin: -3.7,
        tint: '#6685a2',
    },
    {
        poly: [
            [-6, 12],
            [1, 8],
            [6, 12],
            [0, 15],
        ],
        velocity: [15, -38],
        spin: 5.7,
        tint: '#82a8c0',
    },
].map((piece) => ({
    ...piece,
    cx: piece.poly.reduce((sum, p) => sum + p[0], 0) / piece.poly.length,
    cy: -piece.poly.reduce((sum, p) => sum + p[1], 0) / piece.poly.length,
}));

/** Simulated in local C2 coordinates. The workshop scales these same positions. */
export function shieldShards(age: number, timing: VitalTiming) {
    if (age < 0 || age >= timing.shatterTime) return [];
    const t = age / timing.shatterTime;
    const size = 1 - t * t * 0.44;
    const alpha = Math.round(245 * (1 - smooth((t - 0.28) / 0.72)));
    return pieces.map((part) => {
        const angle = age * part.spin;
        const s = Math.sin(angle),
            c = Math.cos(angle);
        const dx = part.cx + age * part.velocity[0] * timing.shatterSpread;
        const dy = part.cy + age * part.velocity[1] * timing.shatterSpread - 360 * age * age;
        const points = part.poly.map(([x, y]) => {
            const u = (x - part.cx) * size,
                v = (-y - part.cy) * size;
            return [dx + c * u - s * v, dy + s * u + c * v];
        });
        return { points, alpha, tint: part.tint };
    });
}
