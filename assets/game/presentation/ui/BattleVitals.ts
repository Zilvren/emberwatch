import { Button, Graphics, Label, Node, Sprite, UITransform, Vec2 } from 'cc';
import hud from '../../../config/presentation/battle-hud.json';
import { applySerifFont } from '../cards/CardFaceAssets';
import { ShapeGraphic } from '../primitives/ShapeGraphic';
import { inkColor, pigment } from '../Palette';
import { applyBattleFrame, battleLayer } from './BattleHudArt';
import { applyWagerBadge } from './MagicianArt';
import {
    vitalExplanation,
    vitalSlots,
    statusPositions,
    earnedChips,
    lostWagerTile,
    type BattleVitalsView,
    type VitalEffect,
    type VitalIcon,
} from './BattleVitalModel';
import { UIProgress } from './UIProgress';
import { VitalImpact } from '../effects/VitalImpact';
import { GuardAssembly } from '../effects/GuardAssembly';
import { HealingFeedback } from '../effects/HealingFeedback';
import { StatusStrip, type StatusSlot } from '../effects/StatusStrip';
import type { VitalHit } from '../effects/VitalTimeline';
import { UIValue } from './UIValue';
import { ButtonAction } from './ButtonAction';

const style = pigment.BattleControls;
const layout = hud.vitals;
const numberFace = 'Cambria, Georgia, "Noto Serif SC", "Source Han Serif SC", "SimSun", serif';
const textFace = 'Georgia, "Noto Serif SC", "Source Han Serif SC", "SimSun", serif';

/** Reuse children when the engine has instantiated a second target from a previously dressed one. */
function part(parent: Node, name: string, width: number, height: number): Node {
    let node = parent.getChildByName(name);
    if (!node) {
        node = new Node(name);
        node.layer = parent.layer;
        parent.addChild(node);
        node.addComponent(UITransform);
    }
    node.getComponent(UITransform)!.setContentSize(width, height);
    return node;
}

function text(node: Node, size: number, tint: string, outline: number, face = numberFace) {
    const label = node.getComponent(Label) ?? node.addComponent(Label);
    applySerifFont(label, face);
    label.horizontalAlign = Label.HorizontalAlign.CENTER;
    label.verticalAlign = Label.VerticalAlign.CENTER;
    label.fontSize = size;
    label.lineHeight = size + 4;
    label.color = inkColor(tint);
    label.isBold = true;
    label.enableOutline = true;
    label.outlineColor = inkColor(style.vitalStroke);
    label.outlineWidth = outline;
    label.enableShadow = true;
    label.shadowOffset = new Vec2(0, -1.1);
    label.shadowColor = inkColor(style.vitalShadow);
    label.shadowBlur = 2;
    label.enableWrapText = false;
    label.overflow = Label.Overflow.SHRINK;
    return label;
}

/** One non-interactive hint for the battlefield. Keep it clear of the nearest health bar. */
export class BattleStatusHint {
    private readonly panel: Node;
    private readonly plate: Graphics;
    private readonly title: Label;
    private readonly body: Label;
    private owner?: Node;
    private enabled = false;

    constructor(private readonly screen: Node) {
        this.panel = part(screen, 'BattleStatusHint', 314, 90);
        this.panel.active = false;
        this.plate = this.panel.addComponent(Graphics);
        this.title = text(
            part(this.panel, 'StatusTitle', 276, 30),
            21,
            style.vitalName,
            0.4,
            textFace
        );
        this.body = text(
            part(this.panel, 'Explanation', 276, 51),
            18,
            pigment.EnemyIntent.detail,
            0.25,
            textFace
        );
        this.title.horizontalAlign = this.body.horizontalAlign = Label.HorizontalAlign.LEFT;
        this.body.isBold = false;
        this.body.enableWrapText = true;
        this.body.node.setPosition(0, -15);
    }

    refresh(enabled: boolean): void {
        this.enabled = enabled;
        this.owner = undefined;
        this.panel.active = false;
    }

    get interactive(): boolean { return this.enabled; }

    bind(node: Node, player: boolean, read: () => VitalEffect | undefined): void {
        const hide = () => {
            if (this.owner === node) this.refresh(this.enabled);
        };
        const show = () => {
            const effect = read();
            if ((!effect?.amount && !effect?.wagerHint) || !this.enabled || !node.activeInHierarchy) return;
            this.owner = node;
            this.show(node, player, effect);
        };
        node.on(Node.EventType.MOUSE_ENTER, show);
        node.on(Node.EventType.MOUSE_LEAVE, hide);
        node.on(Node.EventType.TOUCH_START, show);
        node.on(Node.EventType.TOUCH_END, hide);
        node.on(Node.EventType.TOUCH_CANCEL, hide);
        node.on('control-key-focus', (focused: boolean) => (focused ? show() : hide()));
    }

    private show(anchor: Node, player: boolean, effect: VitalEffect): void {
        const details = vitalExplanation(effect, player);
        if (!details) return;
        const { title, body } = details;
        this.title.string = title;
        this.body.string = body;
        const extra = Math.max(0, body.split('\n').length - 2) * this.body.lineHeight;
        this.body.node.getComponent(UITransform)!.height = 51 + extra;
        const half = (body.length > 15 ? 53 : 41) + extra / 2;
        const transform = this.screen.getComponent(UITransform)!;
        const at = transform.convertToNodeSpaceAR(anchor.worldPosition);
        const zoom = this.screen.getChildByName('EnemyVitals')!.scale.x;
        const limit = transform.width / 2 - 157 * zoom - 10;
        const x = player
            ? -transform.width / 2 + 428 * zoom
            : this.screen.getChildByName('EnemyVitals')!.position.x - 309 * zoom;
        const y = Math.max(
            -transform.height / 2 + 288 + half * zoom,
            Math.min(transform.height / 2 - 86 - half * zoom, at.y + 58 * zoom)
        );
        this.panel.setPosition(Math.max(-limit, Math.min(limit, x)), y);
        this.panel.setScale(zoom, zoom, 1);
        this.panel.getComponent(UITransform)!.setContentSize(314, half * 2);
        this.title.node.setPosition(0, half - 24);
        const g = this.plate;
        g.clear();
        g.fillColor = inkColor(pigment.EnemyIntent.hintFill);
        g.strokeColor = inkColor(pigment.EnemyIntent.hintLine);
        g.lineWidth = 1.2;
        g.moveTo(-150, half);
        g.lineTo(150, half);
        g.lineTo(157, half - 7);
        g.lineTo(157, 7 - half);
        g.lineTo(150, -half);
        g.lineTo(-150, -half);
        g.lineTo(-157, 7 - half);
        g.lineTo(-157, half - 7);
        g.close();
        g.fill();
        g.stroke();
        this.panel.active = true;
    }
}

/** C2 uses the actor's original anchor, progress component, name and live number bindings. */
export class BattleVitals {
    private readonly progress: UIProgress;
    private readonly name?: Label;
    private readonly current: Label;
    private readonly maximum: Label;
    private readonly defense: StatusSlot;
    private readonly warning?: Label;
    private readonly badges: StatusSlot[] = [];
    private wagerHit?: Node;
    private state?: BattleVitalsView;
    private deferred?: BattleVitalsView;
    private readonly motion: VitalImpact;
    private readonly guard?: GuardAssembly;
    private readonly healing?: HealingFeedback;
    private readonly statuses: StatusStrip;

    constructor(
        private readonly root: Node,
        private readonly player: boolean,
        private readonly hint: BattleStatusHint
    ) {
        const side = player ? 'health' : 'enemy';
        for (const part of ['Bezel', 'Recess', 'Track', 'Fill']) {
            const node = root.getChildByName(side + part)!;
            node.getComponent(ShapeGraphic)!.enabled = false;
            node.getComponent(Graphics)!.enabled = false;
        }
        battleLayer(root, 'vitalShade', 0).node.setPosition(0, 17);
        const track = battleLayer(root, 'meter', 1);
        const fill = battleLayer(root, 'blood', 2);
        for (const layer of [track, fill]) layer.node.setPosition(0, -1);
        track.node.getComponent(UITransform)!.width =
            (layout.barWidth * hud.frames.meter[2]) / hud.frames.blood[2];
        fill.node.getComponent(UITransform)!.width = layout.barWidth;
        this.progress = root.getComponentInChildren(UIProgress)!;
        this.progress.usePaintedFill(fill);
        const id = player ? 'battle-text3' : 'battle-text5';
        this.current = text(part(root, id, 72, 34), 21, style.vitalNumber, 0.97);
        this.current.horizontalAlign = Label.HorizontalAlign.RIGHT;
        this.maximum = text(part(root, 'MaximumHP', 66, 32), 17, style.vitalMax, 0.95);
        this.maximum.horizontalAlign = Label.HorizontalAlign.LEFT;
        if (player) {
            const binding = this.current.getComponent(UIValue)!;
            binding.normalColor = inkColor(style.vitalNumber);
            binding.alertColor = inkColor(style.vitalAlert);
            const warning = part(root, 'CriticalWarning', 139, 28);
            warning.getChildByName('StatIcon')!.active = false;
            this.warning = text(warning, 17, style.vitalLow, 1.55, textFace);
            this.warning.enabled = true;
        } else {
            this.name = text(
                part(root, 'banner-text1', 98, 31),
                19,
                style.vitalName,
                1.06,
                textFace
            );
            this.name.horizontalAlign = Label.HorizontalAlign.LEFT;
        }
        const shield = part(root, 'ArmorShield', 43, 50);
        if (player) shield.getChildByName('PaintedShield')!.active = false;
        const crest = battleLayer(shield, player ? 'guard' : 'armor', 0);
        shield.setPosition(-layout.defenseOffset, 8);
        const amount = text(
            part(shield, player ? 'battle-text4' : 'ArmorValue', 36, 31),
            19,
            style.vitalGuard,
            1.02
        );
        amount.node.setPosition(0, player ? -0.5 : -1);
        this.defense = { root: shield, sprite: crest, amount };
        if (player) {
            this.guard = new GuardAssembly(crest, amount);
            this.healing = new HealingFeedback(fill, this.current);
        }
        this.motion = new VitalImpact(root);
        this.statuses = new StatusStrip(root);
        hint.bind(shield, player, () => this.state?.defense);
        // A cloned opponent may already have badges. Rebind input instead of duplicating them.
        for (let i = 0; root.getChildByName('EffectSlot' + i); i++) this.createSlot(i);
    }

    private createSlot(index: number): StatusSlot {
        const base = part(this.root, 'EffectSlot' + index, 44, 36);
        const art = part(base, 'Insignia', 44, 44);
        const sprite = art.getComponent(Sprite) ?? art.addComponent(Sprite);
        art.setPosition(-7, 0);
        const amount = text(part(base, 'Stacks', 28, 26), 18, style.vitalStack, 1.16);
        amount.node.setPosition(11, 0.3);
        this.hint.bind(base, this.player, () => this.state?.effects[index]);
        const slot = { root: base, sprite, amount };
        this.badges.push(slot);
        this.statuses.add(slot);
        return slot;
    }

    /** Status slots are reused. Move a single invisible hit area with the chip icon
     * and its digits, never with the adjacent ticket or another buff. */
    private bindWager(slot: StatusSlot, cells: number): void {
        if (!this.wagerHit) {
            const hit = this.wagerHit = part(slot.root, 'ChipBalance', 48, 36);
            hit.addComponent(Button).transition = Button.Transition.NONE;
            const action = hit.addComponent(ButtonAction);
            action.actionId = 'wager';
            hit.on(Button.EventType.CLICK, () => {
                if (this.hint.interactive && hit.activeInHierarchy) action.activate();
            });
            this.hint.bind(hit, true, () => this.state?.effects.find(e => e.icon === 'chips'));
        }
        const hit = this.wagerHit;
        if (hit.parent !== slot.root) hit.parent = slot.root;
        const gap = layout.statusGap;
        hit.getComponent(UITransform)!.setContentSize(gap * cells, layout.statusRowGap);
        hit.setPosition((cells - 1) * gap / 2, 0);
        hit.active = true;
    }

    overChipBalance(point: Vec2): boolean {
        return !!this.wagerHit?.activeInHierarchy &&
            this.wagerHit.getComponent(UITransform)!.getBoundingBoxToWorld().contains(point);
    }

    prepareGuard(): void { this.guard?.prepare(); }
    get awaitingContact(): boolean { return !!this.deferred; }
    hold(): void { this.deferred = this.state; }
    resetOffset(): void { this.motion.resetOffset(); }
    tick(dt: number): void {
        this.motion.update(dt);
        this.guard?.tick(dt);
        this.healing?.tick(dt);
        this.statuses.tick(dt);
    }
    triggerStatus(icon: VitalIcon): void { this.statuses.trigger(icon); }
    reset(): void {
        const final = this.deferred;
        this.deferred = undefined;
        this.motion.clear();
        this.guard?.clear();
        this.healing?.reset();
        if (final) this.paint(final, true);
        this.statuses.clear();
    }
    impact(hit: VitalHit, reduced: boolean): void {
        const before = this.state, after = this.deferred ?? before;
        if (!before || !after) return;
        if (hit.index === hit.count - 1) this.deferred = undefined;
        this.paint({ ...after, hp: hit.hp, defense: { ...after.defense, amount: hit.guard } }, reduced, hit.absorbed);
        if (!reduced) this.motion.hit(before.hp, before.max, hit);
    }
    dismissDefeated(): void {
        if (this.state?.hp === 0) {
            this.statuses.clear();
            this.root.active = false;
        }
    }
    render(state: BattleVitalsView, title?: string, instant = false): void {
        if (this.name) this.name.string = title ?? '';
        if (this.deferred) {
            this.deferred = state;
            return;
        }
        this.paint(state, instant);
    }
    private paint(state: BattleVitalsView, instant = false, absorbed = 0): void {
        const previousGuard = this.state?.defense.amount;
        const lostTile = lostWagerTile(this.state, state);
        const income = this.player ? earnedChips(this.state, state) : 0;
        this.state = state;
        const { hp, max, effects, defense } = state;
        this.progress.setRatio(hp / max);
        const maxWidth = String(max).length * 17 * 0.59 + 10;
        const start = this.player
            ? (String(hp).length * 21 * 0.59 - maxWidth) / 2
            : layout.barWidth / 2 - 2 - maxWidth;
        this.current.node.setPosition(start - 36, 16);
        this.current.string = String(hp);
        this.healing?.render(hp, max, instant);
        this.maximum.node.setPosition(start + 32.8, 15.1);
        this.maximum.string = '/\u2009' + max;
        if (this.name) {
            this.name.node.setPosition(52 - layout.barWidth / 2, 16);
        }
        this.defense.root.active = defense.amount > 0;
        this.defense.amount.string = String(defense.amount);
        this.guard?.change(previousGuard, defense.amount, absorbed, instant || hp === 0);
        const positions = this.player ? statusPositions(effects) : undefined;
        const { first, step, scale } = vitalSlots(positions ? 1 : effects.length);
        while (this.badges.length < effects.length) this.createSlot(this.badges.length);
        this.statuses.arrange(effects, first, step, instant || hp === 0, positions, { lostTile, income });
        if (this.wagerHit && !effects.some(effect => effect.icon === 'chips' && effect.amount > 0))
            this.wagerHit.active = false;
        effects.forEach((effect, index) => {
            const slot = this.badges[index];
            const pos = positions?.[index];
            slot.root.active = true;
            slot.root.setScale(scale, scale, 1);
            slot.root
                .getComponent(UITransform)!
                .setContentSize(Math.min(44, step) / scale, 36 / scale);
            slot.root.setPosition(pos?.x ?? first + index * step, pos?.y ?? -layout.statusOffset);
            if (effect.icon === 'chips' || effect.icon === 'stake' || effect.icon === 'loss')
                applyWagerBadge(slot.sprite, effect.tile!);
            else applyBattleFrame(slot.sprite, effect.icon);
            slot.sprite.node.setScale(1.01, 1.01, 1);
            slot.amount.node.getComponent(UITransform)!.width = pos?.width === 2 ? 56 : 28;
            slot.amount.fontSize = effect.amount > 9 ? 16 : 18;
            slot.amount.string = String(effect.amount);
            if (this.player && effect.icon === 'chips' && effect.amount > 0)
                this.bindWager(slot, pos?.width ?? 1);
        });
        for (let i = effects.length; i < this.badges.length; i++)
            this.badges[i].root.active = false;
        this.statuses.draw();
        const bottom = positions?.[effects.length - 1]?.y ?? -layout.statusOffset;
        this.warning?.node.setPosition(0, bottom - (effects.length ? 33 : 0));
    }
}
