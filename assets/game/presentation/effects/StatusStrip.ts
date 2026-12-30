import { Label, Node, Sprite, UIOpacity, UITransform } from 'cc';
import motion from '../../../config/presentation/motion.json';
import type { VitalEffect, VitalIcon } from '../ui/BattleVitalModel';
import { applyWagerBadge } from '../ui/MagicianArt';
import { tiles } from '../ui/MagicianReadoutModel';
import { WagerTear } from './WagerTear';
import {
    arrangeStatuses,
    chipGainPose,
    chipReadout,
    queueChips,
    statusExit,
    statusPose,
    statusShift,
    type StatusTrack,
} from './StatusMotion';

const timing = motion.status;
export interface StatusSlot {
    root: Node;
    sprite: Sprite;
    amount: Label;
}
type Ink = { node: Node; alpha: UIOpacity };
type Exit = Ink & { icon: VitalIcon; at: number; x: number; y: number; scale: number };

// Temporary art shares the existing C2 frame. It owns no input listeners or count label.
function copyIcon(parent: Node, source: Sprite, side?: -1 | 1): Ink {
    const node = new Node('StatusTrace');
    node.layer = parent.layer;
    const box = node.addComponent(UITransform);
    const sprite = node.addComponent(Sprite);
    sprite.sizeMode = Sprite.SizeMode.CUSTOM;
    sprite.spriteFrame = source.spriteFrame;
    const bounds = source.node.getComponent(UITransform)!;
    box.setContentSize(bounds.width, bounds.height);
    if (side) {
        sprite.type = Sprite.Type.FILLED;
        sprite.fillType = Sprite.FillType.HORIZONTAL;
        sprite.fillStart = side < 0 ? 0 : 0.5;
        sprite.fillRange = 0.5;
    }
    const alpha = node.addComponent(UIOpacity);
    parent.addChild(node);
    return { node, alpha };
}

function discard(ink: Ink) {
    ink.node.active = false;
    ink.node.destroy();
}

function bind(slot: StatusSlot) {
    const icon = slot.sprite.node,
        number = slot.amount.node;
    return {
        ...slot,
        alpha: slot.root.getComponent(UIOpacity) ?? slot.root.addComponent(UIOpacity),
        art: icon.position.clone(),
        digit: number.position.clone(),
        digitScale: number.scale.x,
    };
}
type Cell = ReturnType<typeof bind>;

/** Logical ownership follows the icon. Layout and tooltip targets remain the meter's responsibility. */
export class StatusStrip {
    private now = 0;
    private running = false;
    private initialized = false;
    private tracks: StatusTrack[] = [];
    private cells: Cell[] = [];
    private exits: Exit[] = [];
    private tear?: { art: WagerTear; at: number };
    private halves?: [Ink, Ink];
    private readonly arrivals: Ink[] = [];

    constructor(private readonly root: Node) {
        // A second opponent can be cloned from an already active meter.
        for (const n of root.children)
            if (n.name === 'StatusTrace' || n.name === 'ChipArrival') {
                n.active = false;
                n.destroy();
            }
    }
    add(slot: StatusSlot) {
        this.cells.push(bind(slot));
    }

    /** Called before native cell reuse, while an outgoing icon still owns its sprite frame. */
    arrange(effects: readonly VitalEffect[], first: number, step: number, instant: boolean,
        positions?: readonly {x:number; y:number; digitX:number}[],
        {lostTile, income = 0}: {lostTile?: number; income?: number} = {}) {
        const snap = instant || !this.initialized;
        const next = arrangeStatuses(this.tracks, effects, first, step, this.now, timing, snap, positions);
        if (!snap && income > 0) {
            const stack = next.find(row => row.icon === 'chips');
            const previous = this.tracks.find(row => row.icon === 'chips');
            if (stack) stack.income = queueChips(previous?.income, stack.at, income, stack.amount,
                stack.change === 'gain', timing);
        }
        if (this.tear && next.some(row => row.icon === 'stake')) this.clearTear();
        for (const old of this.tracks) {
            const cell = this.cells[old.index];
            if (!snap && !next.some((n) => n.icon === old.icon) && cell.alpha.opacity > 0) {
                if (old.icon === 'stake' && lostTile !== undefined) {
                    this.restore(cell);
                    this.clearTear();
                    this.tear = { art: new WagerTear(this.root, cell.sprite.node, cell.amount.node, lostTile), at: this.now };
                    continue;
                }
                const art = cell.sprite.node,
                    scale = cell.root.scale.x;
                this.exits.push({
                    ...copyIcon(this.root, cell.sprite),
                    icon: old.icon,
                    at: this.now,
                    x: cell.root.position.x + art.position.x * scale,
                    y: cell.root.position.y + art.position.y * scale,
                    scale: art.scale.x * scale,
                });
            }
            this.restore(cell);
        }
        positions?.forEach((position, i) => { this.cells[i].digit.x = position.digitX; });
        this.tracks = next;
        this.initialized = true;
        if (snap) this.clearExtras();
    }

    trigger(icon: VitalIcon) {
        const row = this.tracks.find((t) => t.icon === icon);
        if (!row) return;
        row.usedAt = this.now;
        this.running = true;
    }

    tick(dt: number) {
        if (!this.running) return;
        if (!this.root.activeInHierarchy) {
            this.clear();
            return;
        }
        if (!Number.isFinite(dt)) {
            this.settle();
            return;
        }
        this.now += dt;
        this.draw();
    }

    draw() {
        let splitting = false;
        let visibleDrops = 0;
        this.running = false;
        for (const row of this.tracks) {
            const cell = this.cells[row.index],
                sprite = cell.sprite;
            const age = this.now - row.at,
                used = this.now - row.usedAt;
            const pickup = row.income ? chipGainPose(this.now, row.income, timing) : undefined;
            if (row.income) {
                const shown = String(chipReadout(row.income, this.now, timing));
                if (cell.amount.string !== shown) cell.amount.string = shown;
                if (this.now >= row.income.lastLanding + timing.chipSettle) row.income = undefined;
            }
            const frame = pickup ?? statusPose(row.icon, row.change, age, used, timing);
            const ratio = cell.root.scale.x;
            const dx = statusShift(row, this.now, timing) / ratio;
            const iconScale = 1.01 * frame.scale;
            sprite.node.setPosition(cell.art.x + dx, cell.art.y + frame.lift);
            sprite.node.angle = frame.angle;
            sprite.node.setScale(iconScale, pickup ? 1.01 * pickup.scaleY : iconScale, 1);
            const size = cell.digitScale * frame.digit;
            cell.amount.node.setScale(size, size, 1);
            cell.amount.node.setPosition(
                cell.digit.x + dx + frame.nudge,
                cell.digit.y + frame.bump
            );
            cell.alpha.opacity = frame.opacity;
            if (pickup) {
                this.running = true;
                for (const drop of pickup.drops) {
                    const piece = this.arrivals[visibleDrops++] ?? this.createArrival();
                    piece.node.active = true;
                    piece.node.setPosition(
                        cell.root.position.x + (cell.art.x + dx + drop.x) * ratio,
                        cell.root.position.y + (cell.art.y + drop.y) * ratio
                    );
                    piece.node.angle = drop.angle;
                    piece.node.setScale(drop.scale * ratio, drop.scale * ratio, 1);
                    piece.alpha.opacity = drop.opacity;
                }
            }
            sprite.enabled = frame.split <= 0.02;
            if (!sprite.enabled) {
                splitting = true;
                this.halves ??= [copyIcon(this.root, sprite, -1), copyIcon(this.root, sprite, 1)];
                for (const [i, piece] of this.halves.entries()) {
                    const offset = i === 0 ? -frame.split : frame.split;
                    piece.node.setPosition(
                        cell.root.position.x + (sprite.node.position.x + offset) * ratio,
                        cell.root.position.y + sprite.node.position.y * ratio
                    );
                    piece.node.setScale(iconScale * ratio, iconScale * ratio, 1);
                    piece.alpha.opacity = frame.opacity;
                }
            }
            if (
                age < (row.change === 'gain' ? timing.gain : timing.stack) ||
                used < timing.trigger ||
                this.now - row.moveAt < timing.slide
            )
                this.running = true;
        }
        for (let i = visibleDrops; i < this.arrivals.length; i++) this.arrivals[i].node.active = false;
        if (!splitting) this.clearSplit();
        if (this.tear) {
            const age = this.now - this.tear.at;
            if (age >= timing.tearDuration) this.clearTear();
            else {
                this.tear.art.draw(age);
                this.running = true;
            }
        }
        for (let i = this.exits.length - 1; i >= 0; --i) {
            const item = this.exits[i],
                age = this.now - item.at;
            if (age >= timing.exit || this.tracks.some((t) => t.icon === item.icon)) {
                discard(item);
                this.exits.splice(i, 1);
                continue;
            }
            const pose = statusExit(age, timing);
            const size = item.scale * pose.scale;
            item.node.setScale(size, size, 1);
            item.node.setPosition(item.x, item.y + pose.y);
            item.alpha.opacity = pose.opacity;
            this.running = true;
        }
    }

    /** Stay above the blood and track for the entire descent. Never move the wager hit area. */
    private createArrival(): Ink {
        const node = new Node('ChipArrival');
        node.layer = this.root.layer;
        this.root.addChild(node);
        node.addComponent(UITransform);
        applyWagerBadge(node.addComponent(Sprite), tiles.singleChip);
        const piece = {node, alpha: node.addComponent(UIOpacity)};
        this.arrivals.push(piece);
        return piece;
    }

    private restore(cell: Cell) {
        const art = cell.sprite.node,
            amount = cell.amount.node;
        cell.sprite.enabled = true;
        cell.alpha.opacity = 255;
        art.setPosition(cell.art);
        art.setScale(1.01, 1.01, 1);
        art.angle = 0;
        amount.setPosition(cell.digit);
        amount.setScale(cell.digitScale, cell.digitScale, 1);
    }
    private clearSplit() {
        if (!this.halves) return;
        for (const p of this.halves) discard(p);
        this.halves = undefined;
    }
    private clearTear() {
        this.tear?.art.dispose();
        this.tear = undefined;
    }
    private clearExtras() {
        for (const piece of this.arrivals) piece.node.active = false;
        this.clearTear();
        this.clearSplit();
        for (const e of this.exits) discard(e);
        this.exits.length = 0;
    }
    private settle() {
        for (const row of this.tracks) {
            this.restore(this.cells[row.index]);
            if (row.income) {
                this.cells[row.index].amount.string = String(row.amount);
                row.income = undefined;
            }
            row.at = row.usedAt = row.moveAt = -Infinity;
            row.offset = 0;
        }
        this.clearExtras();
        this.running = false;
    }
    clear() {
        this.settle();
        for (const piece of this.arrivals) discard(piece);
        this.arrivals.length = 0;
        this.tracks = [];
        this.initialized = false;
        this.now = 0;
    }
}
