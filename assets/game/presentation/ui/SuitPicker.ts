import {
    Button,
    Graphics,
    instantiate,
    Label,
    Node,
    Sprite,
    tween,
    Tween,
    UIOpacity,
    UITransform,
    Vec3,
} from 'cc';
import hud from '../../../config/presentation/battle-hud.json';
import type { Suit } from '../../core/content/CardTypes';
import { phrases } from '../InterfaceText';
import { inkColor, pigment } from '../Palette';
import { CardPresentation } from '../cards/CardPresentation';
import type { HandPresentation } from '../cards/HandPresentation';
import type { HandSlotPose } from '../cards/CardMotionCurves';
import { exchangeDuration, handExchange, arrivingPose } from '../cards/HandExchange';
import { applyPickerFrame, applyWagerBadge, suitChoicePainting } from './MagicianArt';
import { tiles } from './MagicianReadoutModel';
import type { SuitPickerModel } from './SuitPickerModel';
import { element, label, button, cancelButton, placeCancel } from './ChoiceControls';

const spec = hud.magician;
const chip = tiles.badges + spec.badges.indexOf('chips');
const say = phrases('SuitCombat');
const colors = pigment.SuitPicker;

interface Face {
    suit: Suit;
    hit: Button;
    lift: Node;
    card: CardPresentation;
    badge: Node;
    opacity: UIOpacity;
    slot: HandSlotPose;
    focused: boolean;
}

type Quote = ReturnType<SuitPickerModel['quotes']>[number];
type Field = { text?: string; ink?: string; size?: number; gap?: number; token?: boolean };

/** One row per distinct quote. Swapping suits does not allocate new labels or sprites. */
function quoteRow(root: Node, quotes: Quote[], selected: boolean) {
    const row = element(root, 'Quote', 0, 0);
    const fields: Field[] = [
        { token: true },
        { text: String(quotes[0].principal), ink: colors.brass },
    ];
    quotes.forEach((q, i) => {
        fields.push(
            { gap: i ? 18 : 26 },
            { text: say(q.count === 2 ? 'dualWager' : 'singleWager') }
        );
        fields.push({ text: '×' + q.odds, ink: colors.brass });
    });
    if (selected)
        fields.push(
            { gap: 26 },
            { text: say('winningReturn'), ink: colors.hint },
            { text: String(quotes[0].returned), ink: colors.brass }
        );
    let cursor = 0;
    fields.forEach((field, i) => {
        const size = field.size ?? 21;
        const text = field.text ?? '';
        const units = Array.from(text).reduce((n, ch) => n + (/[0-9]/.test(ch) ? 0.63 : 1.04), 0);
        const w = field.gap ?? (field.token ? 39 : Math.round(units * size + 6));
        const x = cursor + w / 2;
        if (field.token) applyWagerBadge(element(row, 'Chip', x, 0).addComponent(Sprite), chip, 53);
        else if (field.gap) {
            const g = element(row, 'Divider', x, 0).addComponent(Graphics);
            g.fillColor = inkColor(colors.divider);
            g.rect(-0.5, -9, 1, 18);
            g.fill();
        } else label(row, 'Value-' + i, text, x, 0, w, size, field.ink);
        cursor += w + 8;
    });
    const k = Math.min(1, 341 / (cursor - 8));
    row.setScale(k, k, 1);
    row.setPosition((-(cursor - 8) * k) / 2, 0);
    return row;
}

/** Shared by forward choices and stake selection. The parent owns modal input and disposal. */
export class SuitPicker {
    private readonly root: Node;
    private readonly shade: UITransform;
    private readonly cards: Face[] = [];
    private readonly quotes = new Map<number, Node>();
    private submit?: {
        button: Button;
        metal: Sprite;
        text: Label;
        opacity: UIOpacity;
        hot: boolean;
    };
    private cursor = -1;
    private disposed = false;

    private readonly endTurn: UIOpacity;
    private readonly endAlpha: number;
    private readonly shadeFade: UIOpacity;
    private readonly tools: Node;
    private readonly toolFade: UIOpacity;
    private readonly readout: Node;
    private cancel?: Button;
    private elapsed = 0;
    private closing?: () => void;
    private openingPose?: ReturnType<typeof handExchange>;
    private deckX = 0;
    private deckScale = 0;
    private readonly width: number;
    private readonly height: number;

    constructor(
        modal: Node,
        private readonly hand: HandPresentation,
        private readonly model: SuitPickerModel,
        private readonly answer: (id: string) => void,
        private readonly invalidate: () => void,
        private readonly reduced: () => boolean,
        undoPlay?: () => void
    ) {
        const shade = element(modal, 'InkShade', 0, 0);
        applyPickerFrame(shade.addComponent(Sprite), 'shade');
        this.shade = shade.getComponent(UITransform)!;
        this.shadeFade = shade.addComponent(UIOpacity);
        const end = modal.parent!.getChildByName('end-turn')!;
        this.endTurn = end.getComponent(UIOpacity) ?? end.addComponent(UIOpacity);
        this.endAlpha = this.endTurn.opacity;
        this.root = element(modal, 'SuitPicker', 0, 0);
        this.tools = element(this.root, 'SelectionControls', 0, 0);
        this.toolFade = this.tools.addComponent(UIOpacity);
        this.readout = element(this.tools, 'Readout', 0, 0);
        const size = hand.cardTemplate!.data.getComponent(UITransform)!;
        this.width = size.width;
        this.height = size.height;
        model.suits.forEach((suit, i) => this.addFace(suit, i));
        if (model.mode === 'wager') this.addWagerControls();
        else {
            label(this.readout, 'Heading', model.name, 0, -4, 525, 27);
            if (undoPlay) {
                this.cancel = cancelButton(this.tools, say('cancelCardPlay'), undoPlay);
            } else if (model.cancel) {
                const skip = element(this.tools, 'SkipBack', 0, 0, 162, 68);
                const metal = element(skip, 'Metal', 0, 0).addComponent(Sprite);
                applyPickerFrame(metal, 'ready');
                label(skip, 'Action', say('skipBack'), 0, 1, 131, 22);
                this.cancel = button(
                    skip,
                    () => this.answer(model.cancel!.id),
                    (hot) => applyPickerFrame(metal, hot ? 'hot' : 'ready')
                );
            }
        }
        this.paint(true);
    }
    get moving() {
        return !!this.closing || this.elapsed < exchangeDuration(this.cards.length, false);
    }
    get leaving() {
        return !!this.closing;
    }
    /** Visual stacking must not change left-to-right pad traversal. */
    buttons(): Button[] {
        const buttons = this.cards.map((card) => card.hit);
        if (this.cancel) buttons.push(this.cancel);
        if (this.submit) buttons.push(this.submit.button);
        return buttons;
    }
    fit(w: number, h: number) {
        const host = this.root.parent!;
        const handScale = this.hand.node.worldScale.x / host.worldScale.x;
        const at = host
            .getComponent(UITransform)!
            .convertToNodeSpaceAR(this.hand.node.worldPosition);
        this.root.setPosition(at.x, at.y);
        this.root.setScale(handScale, handScale, 1);
        this.shade.setContentSize(w + 4, h + 4);
        const slots = this.hand.handSlots(this.cards.length, this.cards[0].card);
        const top = Math.max(...slots.map((s) => s.y + (this.height / 2) * (s.scale ?? 1)));
        const room = Math.max(1, w / (2 * handScale) - 150);
        this.deckX = -Math.min(464, room);
        this.deckScale = spec.pickerStackScale * Math.min(1, Math.max(0.75, room / 440));
        for (const [i, c] of this.cards.entries()) c.slot = slots[i];
        this.readout.setPosition(0, top + spec.pickerLift + 28);
        const point = this.root
            .getComponent(UITransform)!
            .convertToNodeSpaceAR(this.endTurn.node.worldPosition);
        this.submit?.button.node.setPosition(point.x, point.y);
        if (this.cancel) {
            if (this.model.mode === 'back') this.cancel.node.setPosition(point.x, point.y);
            else placeCancel(this.cancel, this.endTurn.node);
        }
        this.sample();
    }

    private sample() {
        const progress = handExchange(this.elapsed, this.cards.length, !!this.closing, !!this.openingPose);
        const controls = progress.controls * (this.openingPose?.controls ?? 1);
        this.hand.gatherHand(progress.stacked * (this.openingPose?.stacked ?? 1), this.deckX, this.deckScale);
        this.shadeFade.opacity = Math.round(99 * controls);
        this.toolFade.opacity = Math.round(255 * controls);
        this.endTurn.opacity = Math.round((1 - controls) * this.endAlpha);
        this.cards.forEach((c, i) => {
            const pose = arrivingPose(c.slot, i, this.cards.length, progress.card(i) * (this.openingPose?.card(i) ?? 1));
            const n = c.hit.node;
            n.setPosition(pose.x, pose.y);
            n.angle = pose.angle;
            n.setScale(pose.scale, pose.scale, 1);
            c.opacity.opacity = pose.alpha;
        });
    }
    tick(dt: number) {
        if (this.disposed || !this.moving) return;
        const duration = exchangeDuration(this.cards.length, !!this.closing);
        this.elapsed = this.reduced()
            ? duration
            : Math.min(duration, this.elapsed + Math.max(0, dt));
        this.sample();
        if (this.elapsed >= duration) this.closing?.();
    }
    finish(done: () => void, undo = false) {
        if (this.closing || this.disposed) return;
        if (this.reduced() || (this.moving && !undo)) {
            done();
            return;
        }
        if (undo) this.openingPose = handExchange(this.elapsed, this.cards.length, false);
        this.elapsed = 0;
        this.closing = done;
    }
    dispose() {
        this.disposed = true;
        for (const c of this.cards) Tween.stopAllByTarget(c.lift);
        if (this.endTurn.isValid) this.endTurn.opacity = this.endAlpha;
        if (this.hand.isValid) this.hand.gatherHand(0, 0, 1);
    }

    key(key: string) {
        if (this.moving) return;
        if (/^[1-4]$/.test(key)) this.pick(Number(key) - 1);
        else if (key === 'Enter') this.place();
        else if (key === ' ') this.pick(this.cursor);
        else if (key === 'ArrowRight' || key === 'ArrowLeft') {
            const dir = key === 'ArrowRight' ? 1 : -1;
            const count = this.cards.length;
            for (let i = 0; i < count; i++) {
                this.cursor =
                    this.cursor < 0
                        ? dir === 1
                            ? 0
                            : count - 1
                        : (this.cursor + count + dir) % count;
                if (this.cards[this.cursor].hit.interactable) break;
            }
            this.cards.forEach((c, i) => this.focus(c, i === this.cursor));
        }
    }

    private pick(index: number) {
        const c = this.cards[index];
        if (!c?.hit.interactable || this.disposed || this.moving) return;
        const id = this.model.pick(c.suit);
        if (id) this.answer(id);
        else this.paint(false);
    }
    private place() {
        const id = this.model.submit();
        if (!this.disposed && !this.moving && id) this.answer(id);
    }

    private addFace(suit: Suit, index: number) {
        const node = element(
            this.root,
            'Suit-' + suit,
            0,
            0,
            this.width - 2,
            this.height + spec.pickerLift
        );
        // Expand just the input rect above the resting position. Its centre cannot shift the card.
        node.getComponent(UITransform)!.setAnchorPoint(
            0.5,
            this.height / (2 * (this.height + spec.pickerLift))
        );
        const lift = element(node, 'Face', 0, 0);
        const face = instantiate(this.hand.cardTemplate!);
        face.name = 'SelectionCard';
        lift.addChild(face);
        face.active = true;
        face.setPosition(0, 0);
        face.setScale(1, 1, 1);
        face.angle = 0;
        const card = face.getComponent(CardPresentation)!;
        card.resetMotion();
        card.configureSuitChoice(suit, suitChoicePainting(suit));
        const badge = element(lift, 'Stake', 0, -this.height * 0.34);
        applyWagerBadge(badge.addComponent(Sprite), chip, 59);
        const hit = button(
            node,
            () => this.pick(index),
            (on) => this.focus(this.cards[index], on)
        );
        this.cards.push({
            suit,
            hit,
            lift,
            card,
            badge,
            opacity: node.addComponent(UIOpacity),
            slot: { x: 0, y: 0, angle: 0 },
            focused: false,
        });
    }
    private focus(c: Face, on: boolean) {
        if (!this.disposed && !this.closing && c.focused !== on) {
            c.focused = on;
            this.paintFace(c, false);
        }
    }
    private paintFace(c: Face, initial: boolean) {
        const marked = this.model.marked(c.suit),
            enabled = this.model.enabled(c.suit);
        if (!enabled) c.focused = false;
        c.hit.interactable = enabled;
        c.badge.active = marked;
        c.card.setSuitChoiceState(marked, c.focused, enabled);
        const dy = marked ? spec.pickerLift : c.focused ? spec.pickerHover : 0;
        const angle = -c.slot.angle * (marked ? 0.52 : c.focused ? 0.36 : 0);
        const scale = marked ? 1.035 : c.focused ? 1.048 : 1;
        Tween.stopAllByTarget(c.lift);
        if (initial || this.reduced() || spec.pickerSeconds === 0) {
            c.lift.setPosition(0, dy);
            c.lift.angle = angle;
            c.lift.setScale(scale, scale, 1);
        } else
            tween(c.lift)
                .to(
                    spec.pickerSeconds,
                    { position: new Vec3(0, dy, 0), angle, scale: new Vec3(scale, scale, 1) },
                    { easing: 'quadOut' }
                )
                .start();
    }
    private addWagerControls() {
        const { cancel } = this.model;
        if (cancel) this.cancel = cancelButton(this.tools, cancel.label, () => this.answer(cancel.id));
        const n = element(this.tools, 'PlaceWager', 0, 0, 162, 68);
        const metal = element(n, 'Metal', 0, 0).addComponent(Sprite);
        const text = label(n, 'Action', say('placeWager'), 0, 1, 131, 22);
        const hit = button(
            n,
            () => this.place(),
            (on) => {
                if (this.submit && !this.disposed) {
                    this.submit.hot = on;
                    this.paintButton();
                }
            }
        );
        this.submit = { button: hit, metal, text, opacity: n.addComponent(UIOpacity), hot: false };
    }
    private paintButton() {
        const submit = this.submit!;
        const ready = !!this.model.submit();
        if (!ready) submit.hot = false;
        submit.button.interactable = ready;
        applyPickerFrame(submit.metal, !ready ? 'muted' : submit.hot ? 'hot' : 'ready');
        submit.text.color = inkColor(ready ? colors.ivory : colors.muted);
        submit.opacity.opacity = ready ? 255 : 195;
    }
    private paint(initial: boolean) {
        for (const card of this.cards) this.paintFace(card, initial);
        // Raise the complete card, including trim, chip and hit target. Never reorder the slots.
        this.model.drawOrder().forEach((suit, index) => {
            this.cards.find((c) => c.suit === suit)!.hit.node.setSiblingIndex(index);
        });
        if (this.submit) {
            this.paintButton();
            const preview = this.model.quotes();
            const key = this.model.submit() ? preview[0].count : 0;
            if (!this.quotes.has(key))
                this.quotes.set(key, quoteRow(this.readout, preview, key !== 0));
            for (const [id, row] of this.quotes) row.active = id === key;
        }
        this.invalidate();
    }
}
