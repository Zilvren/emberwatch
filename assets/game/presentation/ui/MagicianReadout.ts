import {
    Color,
    EventTouch,
    Graphics,
    Node,
    Quat,
    Sprite,
    UIOpacity,
    UITransform,
    Vec2,
} from 'cc';
import hud from '../../../config/presentation/battle-hud.json';
import { SUITS } from '../../core/content/SuitCards';
import type { GameReadModel } from '../../core/GameReadModel';
import { dieFrame } from './MagicianArt';
import { dragPose, facePose, facing, outline, panelPose, rollingPose } from './BattleDiePose';
import {
    fullGlowIndex,
    fullSetOpacity,
    lampOpacity,
    magicianReadout,
    openFaceOffset,
    tiles,
} from './MagicianReadoutModel';

const spec = hud.magician;

function part(parent: Node, name: string, x: number, y: number, width: number, height: number) {
    const node = new Node(name);
    node.layer = parent.layer;
    node.parent = parent;
    node.setPosition(x, y);
    node.addComponent(UITransform).setContentSize(width, height);
    return node;
}

function icon(parent: Node, name: string, x = 0, y = 0) {
    const sprite = part(parent, name, x, y, spec.cellSize, spec.cellSize).addComponent(Sprite);
    sprite.sizeMode = Sprite.SizeMode.CUSTOM;
    sprite.trim = false;
    return sprite;
}


type Reading = NonNullable<ReturnType<typeof magicianReadout>>;
interface Gesture {
    start: Vec2;
    rotation: Quat;
    id: number | null;
    moved: boolean;
}
interface Motion {
    start: Quat;
    from: number;
    elapsed: number;
    duration: number;
}
function smooth(x: number) {
    const t = Math.min(1, Math.max(0, x));
    return t * t * (3 - 2 * t);
}

export class MagicianReadout {
    private readonly root: Node;
    private readonly hit: UITransform;
    private readonly model: Node;
    private eventBatch?: GameReadModel['lastCombatEvents'];
    private readonly pending: number[] = [];
    private roll?: { start: Quat; face: number; age: number };
    private nextView?: Reading;
    private direction = 1;
    private readonly shell: Graphics;
    private readonly faces: {
        base: Sprite;
        light: Sprite;
        alpha: UIOpacity;
        current: Sprite;
        breath: UIOpacity;
    }[];
    private read?: Reading;
    private beforeFull?: Reading['lights'];
    private currentAge = 0;
    private previousLight?: { face: number; level: number };
    private elapsed = 0;
    private reduced = false;
    private spin = facePose(0);
    private open = false;
    private progress = 0;
    private inspect = 0;
    private returnIn = 0;
    private motion?: Motion;
    private gesture?: Gesture;

    constructor(screen: Node) {
        this.root = part(screen, 'MagicianReadout', 0, 0, 0, 0);
        this.root.active = false;
        this.hit = this.root.getComponent(UITransform)!;
        this.model = part(this.root, 'Die', 0, 0, 0, 0);
        this.shell = part(this.model, 'GoldBody', 0, 0, 0, 0).addComponent(Graphics);
        this.shell.fillColor = new Color(178, 138, 83);
        this.faces = SUITS.map((suit) => {
            const base = icon(this.model, 'Suit' + suit);
            const current = icon(base.node, 'Current');
            const breath = current.node.addComponent(UIOpacity);
            breath.opacity = 0;
            const light = icon(base.node, 'Light');
            const alpha = light.node.addComponent(UIOpacity);
            alpha.opacity = 0;
            return { base, light, alpha, current, breath };
        });
        this.root.on(Node.EventType.TOUCH_START, this.start, this);
        this.root.on(Node.EventType.TOUCH_MOVE, this.drag, this);
        this.root.on(Node.EventType.TOUCH_END, this.release, this);
        this.root.on(Node.EventType.TOUCH_CANCEL, this.cancel, this);
        this.bounds();
    }

    fit(x: number, y: number, turnScale: number, portrait: number) {
        const scale = 1 + 0.15 * portrait;
        const radius = Math.max(spec.dieSize * 0.45, spec.openSize * 0.51);
        const offset = Math.max(
            spec.buttonOffset * scale,
            radius * scale + turnScale * (32 + 10 * portrait) + 3
        );
        this.root.setPosition(x, y + offset);
        this.root.setScale(scale, scale, 1);
    }

    private bounds() {
        // Keep the bottom of the interactive region clear of the end-turn hit box.
        if (this.open) {
            this.hit.setContentSize(spec.openSize * 2.42, spec.openSize);
            this.hit.setAnchorPoint(0.5, 0.5);
        } else {
            const size = spec.dieSize * 0.9;
            this.hit.setContentSize(size, size);
            this.hit.setAnchorPoint(0.5, 0.5);
        }
    }

    render(game: GameReadModel, reduced: boolean, restoring = false) {
        const view = magicianReadout(game);
        if (!view || view.face < 0) return this.reset();
        if (restoring) this.reset();
        this.root.active = true;
        this.reduced = reduced;
        const events = game.lastCombatEvents;
        if (events !== this.eventBatch) {
            this.eventBatch = events;
            if (!restoring && !reduced) {
                for (const event of events)
                    if (event.type === 'suit-rolled') this.pending.push(SUITS.indexOf(event.face));
            }
        }
        if (reduced && (this.roll || this.pending.length)) {
            this.stopRoll();
            this.open = false;
            this.bounds();
            this.settle(view.face, true);
        }
        if (this.roll || this.pending.length) {
            const alreadyClosing = !!this.nextView;
            this.nextView = view;
            if (alreadyClosing) return;
            if (!this.read) this.present(view);
            this.gesture = undefined;
            this.returnIn = 0;
            if (this.open || this.progress > 0) {
                this.open = false;
                this.bounds();
                this.settle(this.read!.face);
            } else this.beginRoll();
            return;
        }
        this.present(view);
    }

    private present(view: Reading) {
        const reduced = this.reduced;
        const changed = this.read?.face !== view.face;
        if (changed) this.currentAge = 0;
        // Only a transition within the battle starts a fade. Restoring a full set
        // and re-rendering the same turn must not replay it.
        if (!view.full || !this.read || reduced || !spec.glowOpacity) {
            this.beforeFull = undefined;
            this.elapsed = spec.glowRiseSeconds;
        } else if (!this.read.full) {
            this.beforeFull = this.read.lights;
            this.previousLight = {
                face: this.read.face,
                level: this.faces[this.read.face].breath.opacity,
            };
            this.elapsed = 0;
        }
        this.read = view;
        if (changed || (reduced && this.motion)) {
            this.gesture = undefined;
            this.settle(view.face, true);
        } else this.draw();
    }

    private start(e: EventTouch) {
        if (!this.read || this.gesture || this.nextView) return;
        this.gesture = {
            start: e.getUILocation(),
            rotation: this.spin,
            id: e.getID(),
            moved: false,
        };
        this.returnIn = 0;
    }

    private drag(e: EventTouch) {
        const g = this.gesture;
        if (!g || g.id !== e.getID()) return;
        const point = e.getUILocation();
        const dx = point.x - g.start.x,
            dy = point.y - g.start.y;
        if (!g.moved && Math.hypot(dx, dy) < spec.dragThreshold) return;
        g.moved = true;
        if (this.open || this.progress > 0) return;
        this.motion = undefined;
        this.spin = dragPose(g.rotation, dx / spec.dragRadius, dy / spec.dragRadius);
        this.draw();
    }

    private release(e: EventTouch) {
        const g = this.gesture;
        if (!this.read || !g || g.id !== e.getID()) return;
        this.drag(e);
        this.gesture = undefined;
        if (g.moved) {
            if (!this.open) this.settle(facing(this.spin));
            return;
        }
        this.open = !this.open;
        this.bounds();
        this.settle(this.read.face);
    }

    private cancel(e: EventTouch) {
        if (!this.read || this.gesture?.id !== e.getID()) return;
        const turned = this.gesture.moved;
        this.gesture = undefined;
        if (!this.open) this.settle(turned ? facing(this.spin) : this.read.face);
    }

    private settle(index: number, instant = false) {
        this.returnIn = 0;
        this.inspect = index;
        if (instant || this.reduced) {
            this.motion = undefined;
            this.spin = facePose(index, this.open);
            this.progress = this.open ? 1 : 0;
            if (index !== this.read?.face) this.returnIn = spec.returnDelay;
        } else {
            this.motion = {
                start: this.spin,
                from: this.progress,
                elapsed: 0,
                duration: this.open ? spec.foldSeconds : spec.settleSeconds,
            };
        }
        this.draw();
    }

    private beginRoll() {
        const face = this.pending.shift();
        if (face === undefined) return;
        this.motion = undefined;
        this.currentAge = 0;
        this.gesture = undefined;
        this.direction *= -1;
        this.roll = { face, age: 0, start: this.spin };
        this.model.setPosition(0, 0, 0);
        this.draw();
    }

    private stopRoll() {
        this.pending.length = 0;
        this.roll = undefined;
        this.nextView = undefined;
        this.model.setPosition(0, 0, 0);
    }

    private advanceRoll(dt: number) {
        const roll = this.roll!;
        roll.age += dt;
        const t = Math.min(1, roll.age / spec.rollSeconds);
        if (t >= 1) {
            this.spin = facePose(roll.face);
            if (this.pending.length) {
                this.beginRoll();
                return;
            }
            const next = this.nextView!;
            this.stopRoll();
            this.present(next);
            this.settle(next.face, true);
            return;
        }
        const pose = rollingPose(roll.start, roll.face, t, this.direction);
        this.spin = pose.rotation;
        this.model.setPosition(0, spec.rollHeight * pose.lift, 0);
        this.draw();
    }

    tick(dt: number) {
        if (!this.read || !Number.isFinite(dt)) return;
        if (this.roll) {
            this.advanceRoll(dt);
            return;
        }
        if (!this.read.full && !this.reduced)
            this.currentAge = (this.currentAge + dt) % spec.breathSeconds;
        if (this.read.full && !this.reduced) {
            this.elapsed += Math.max(0, dt);
            if (this.beforeFull && this.elapsed >= spec.glowRiseSeconds) {
                this.beforeFull = undefined;
                this.draw();
            }
        }
        const motion = this.motion;
        if (motion) {
            motion.elapsed += dt;
            const t = Math.min(1, motion.elapsed / motion.duration);
            this.progress = motion.from + ((this.open ? 1 : 0) - motion.from) * t;
            const turn = this.open
                ? smooth(t / 0.38)
                : motion.from > 0
                  ? smooth((t - 0.64) / 0.36)
                  : smooth(t);
            this.spin = Quat.slerp(
                new Quat(),
                motion.start,
                facePose(this.inspect, this.open),
                turn
            );
            if (t === 1) {
                this.motion = undefined;
                if (this.pending.length) {
                    this.beginRoll();
                    return;
                }
                if (this.inspect !== this.read.face) this.returnIn = spec.returnDelay;
            }
            this.draw();
        } else {
            if (this.returnIn > 0 && !this.gesture && (this.returnIn -= dt) <= 0)
                this.settle(this.read.face);
            if (!this.reduced) this.light();
        }
    }

    private light() {
        const peak = spec.glowOpacity;
        const level =
            this.roll || !this.read?.full ? 0 : this.reduced ? peak : fullSetOpacity(this.elapsed);
        const current = this.beforeFull
            ? this.previousLight
            : !this.read?.full && this.read
              ? { face: this.read.face, level: this.reduced ? peak : lampOpacity(this.currentAge) }
              : undefined;
        this.faces.forEach((face, i) => {
            face.alpha.opacity = level;
            face.breath.opacity = !this.roll && current?.face === i ? current.level : 0;
        });
    }

    private draw() {
        const view = this.read;
        if (!view) return;
        // Keep the prior ink as the fade source, never the previous hinge axis.
        const ink = this.beforeFull ?? view.lights;
        const closed =
            !this.open &&
            !this.motion &&
            !this.roll &&
            !this.gesture?.moved &&
            this.inspect === view.face &&
            view.lights[this.inspect].on;
        const size = spec.dieSize + (spec.openSize - spec.dieSize) * smooth(this.progress / 0.62);
        const side = closed ? facing(this.spin, this.inspect) : -1;
        const offset = closed || this.roll ? 0 : openFaceOffset(this.progress);
        this.shell.node.active = !closed && this.progress === 0;
        if (this.shell.node.active) {
            const points = outline(this.spin);
            const scale = size * 0.497;
            this.shell.clear();
            this.shell.moveTo(points[0].x * scale, points[0].y * scale);
            for (const p of points.slice(1)) this.shell.lineTo(p.x * scale, p.y * scale);
            this.shell.close();
            this.shell.fill();
        }
        this.faces.forEach(({ base, light, current }, i) => {
            const node = base.node;
            const pose = closed ? undefined : panelPose(i, view.face, this.spin, this.progress);
            node.active = pose ? pose.normal.z > 0.0001 : i === this.inspect;
            if (!node.active) return;
            const lamp = ink[i];
            const frame = closed
                ? (ink[side].on ? tiles.both : tiles.closed) + i
                : this.roll
                  ? tiles.lit + i
                  : offset + lamp.tile;
            const peak = closed ? tiles.full + i : offset + lamp.peak;
            base.spriteFrame = dieFrame(frame);
            light.spriteFrame = view.full
                ? dieFrame(fullGlowIndex(i, closed, this.progress), true)
                : dieFrame(peak);
            current.spriteFrame =
                dieFrame(closed ? tiles.current + (ink[side].on ? SUITS.length : 0) + i : peak);
            for (const sprite of [base, current]) {
                sprite.node.getComponent(UITransform)!.setContentSize(size, size);
            }
            const glowSize = view.full ? (size * spec.fullGlowCell) / spec.cellSize : size;
            light.node.getComponent(UITransform)!.setContentSize(glowSize, glowSize);
            if (pose) {
                const k = size / 2;
                node.setPosition(pose.at.x * k, pose.at.y * k, 0);
                node.setRotation(pose.q);
                const shade = Math.min(
                    255,
                    Math.round(192 + 63 * pose.normal.z + 20 * pose.normal.y)
                );
                base.color = new Color(shade, shade, shade);
            } else {
                node.setPosition(0, 0, 0);
                node.setRotation(Quat.IDENTITY);
                base.color = Color.WHITE;
            }
        });
        this.light();
    }

    reset() {
        this.stopRoll();
        this.eventBatch = undefined;
        this.root.active = false;
        this.read = undefined;
        this.beforeFull = undefined;
        this.previousLight = undefined;
        this.currentAge = 0;
        this.motion = undefined;
        this.gesture = undefined;
        this.open = false;
        this.progress = this.returnIn = this.elapsed = 0;
        this.bounds();
    }
}
