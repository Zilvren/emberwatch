import type { Suit } from '../../core/content/CardTypes';
import type { CombatEvent } from '../../core/state/CombatEvents';
import type motion from '../../../config/presentation/motion.json';
import type theme from '../../../config/presentation/theme.json';

export type DyeEvent = Extract<CombatEvent, {type: 'card-dyed'}>;
type Timing = typeof motion.dye;
type Inks = typeof theme.layers.CardDye;
const inks = { '♠': 'spade', '♦': 'diamond', '♣': 'club', '♥': 'heart' } as const;
const shades = ['Shadow', 'Deep', 'Ink', 'Wash', 'Edge', 'Glint'] as const;

export function dyePalette(colors: Inks, suit: Suit): string[] {
    return shades.map(shade => colors[`${inks[suit]}${shade}`]);
}

/** One visible change per instance, even when a copied effect resolves in the same command. */
export function dyeChanges(events: readonly CombatEvent[]) {
    const changes = new Map<string, DyeEvent>();
    for (const event of events) {
        if (event.type !== 'card-dyed') continue;
        const first = changes.get(event.cardId);
        const previous = first ? first.previous : event.previous;
        if (previous === event.suit) changes.delete(event.cardId);
        else changes.set(event.cardId, first ? { ...event, previous } : event);
    }
    return changes;
}

const clamp = (v: number) => Math.max(0, Math.min(1, v));
function phase(t: number, start: number, end: number) {
    const k = clamp((t - start) / (end - start));
    return k * k * (3 - 2 * k);
}

/** All times except duration are fractions of the same stroke. No rule or input waits on this clock. */
export function dyeFrame(t: number, cfg: Timing) {
    const { travel, pull, pulse } = cfg;
    const lead = phase(t, 0, travel);
    const returning = phase(t, pull, pulse + .075);
    const hit = phase(t, pulse - .072, pulse + .024) * (1 - phase(t, pulse + .024, 1));
    const compression = clamp(1 - Math.abs(t - pulse + .037) / .06);
    const size = 1 + hit * .39 + Math.sin(Math.PI * t) * .0675;
    return {
        t,
        reach: cfg.reach * lead * (1 - .94 * returning),
        wet: phase(t, .005, .1) * (1 - phase(t, pull, pulse + .10)),
        launch: phase(t, .015, travel + .05),
        vanish: phase(t, travel * .56, travel + .11),
        fall: phase(t, pull - .032, pulse),
        drop: phase(t, pull - .13, pull + .03) * (1 - phase(t, pulse - .008, pulse + .042)),
        burst: phase(t, pulse, pulse + .17),
        stamped: t >= pulse,
        scaleX: size + .055 * compression,
        scaleY: size - .18 * compression,
        // Grow from the lower edge of the stamp to keep the title readable.
        shiftY: 15 * (size - 1) - 2 * compression,
    };
}

type Frame = ReturnType<typeof dyeFrame>;
/** The workshop and native Graphics use the same paths, relative to the engraved die. */
export interface InkBrush {
    begin(shade: number, opacity: number): void;
    moveTo(x: number, y: number): void;
    lineTo(x: number, y: number): void;
    ellipse(x: number, y: number, rx: number, ry: number): void;
    fill(): void;
}

function ribbon(frame: Frame, pen: InkBrush) {
    const { launch, vanish } = frame;
    const alpha = (1 - vanish) * launch * .72;
    if (alpha <= .001) return;
    const xAt = (k: number) => -(36 + 6 * launch) *
        (.87 * Math.sin(k * 5.83 - .04) - .32 * Math.sin(k * 9.4 + .1)) * Math.pow(k, .48);
    const points: {x: number; y: number; nx: number; ny: number}[] = [];
    for (let i = 0; i <= 38; ++i) {
        const p = i / 38;
        const k = .8 * vanish * (1 - p) + .91 * launch * p;
        const before = clamp(k - .006), after = clamp(k + .006);
        const dx = xAt(after) - xAt(before), dy = 123 * (after - before);
        const width = 4.1 * Math.sin(Math.PI * p) ** .74 * (.86 + .14 * Math.cos(k * 22));
        const scale = width / Math.hypot(dx, dy);
        points.push({x: xAt(k), y: 123 * k, nx: -dy * scale, ny: dx * scale});
    }
    function band(a: number, b: number, shade: number, opacity: number, first: number, last: number) {
        pen.begin(shade, opacity * alpha);
        for (let i = first; i <= last; ++i) {
            const {x, y, nx, ny} = points[i];
            if (i === first) pen.moveTo(x + nx * a, y + ny * a);
            else pen.lineTo(x + nx * a, y + ny * a);
        }
        for (let i = last; i >= first; --i) {
            const {x, y, nx, ny} = points[i];
            pen.lineTo(x + nx * b, y + ny * b);
        }
        pen.fill();
    }
    band(-1, 1, 1, .91, 0, 38);
    band(-.96, .56, 2, .95, 2, 37);
    band(-.94, -.30, 3, 1, 3, 36);
    band(-.91, -.70, 4, .88, 7, 21);
    band(-.88, -.81, 5, 1, 10, 18);
}

function drop(pen: InkBrush, x: number, y: number, r: number, alpha: number, stretch: number) {
    const spot = (shade: number, opacity: number, dx: number, dy: number, w: number, h: number) => {
        pen.begin(shade, alpha * opacity);
        pen.ellipse(x + dx * r, y + dy * r, w * r, h * r * stretch);
        pen.fill();
    };
    spot(0, 1, 0, 0, 1, 1);
    spot(2, 1, -.05, .13, .91, .93);
    spot(3, .81, -.2, .34, .69, .50);
    spot(5, .95, -.37, .49, .19, .16);
}

export function drawDye(f: Frame, cfg: Timing, pen: InkBrush, front: InkBrush) {
    ribbon(f, pen);
    for (let j = 0; j < cfg.drops; j++) {
        const p = phase(f.t, .045 + j * .018, cfg.pulse - .05 + j * .006);
        const a = Math.sin(p * Math.PI);
        if (a <= .01) continue;
        const x = (j % 2 ? 1 : -1) * (19 + 5 * j);
        const y = 14 + (38 + j * 71 / cfg.drops) * a;
        drop(pen, x * a, y, (1.45 + ((j * 7) % 5) * .55) * a, Math.min(1, a * 1.5), 1 + .15 * (j % 3));
    }
    if (f.drop > .008) {
        const arc = Math.sin(f.fall * Math.PI);
        drop(front, 4 * arc, 37 * (1 - f.fall), 4 * Math.sqrt(f.drop), f.drop, 1.25 + .56 * arc);
    }
    if (f.burst <= 0 || f.burst >= 1) return;
    for (const sign of [-1, 1]) {
        const w = 7 * (1 - f.burst), x = sign * (9 + 25 * f.burst), y = 3 + 11 * Math.sin(f.burst * 2.75);
        pen.begin(4, .75 * (1 - f.burst));
        pen.moveTo(x - sign * w, y);
        pen.lineTo(x, y + 1.4);
        pen.lineTo(x + sign * w * .85, y + 3);
        pen.fill();
    }
}
