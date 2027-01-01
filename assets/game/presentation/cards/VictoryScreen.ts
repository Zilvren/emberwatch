import { Color, EventKeyboard, EventTouch, Graphics, Input, input, KeyCode, Node, UITransform } from 'cc';
import motion from '../../../config/presentation/motion.json';
import type { GameReadModel } from '../../core/GameReadModel';
import { inkColor, pigment } from '../Palette';
import { phrases } from '../InterfaceText';
import { part, alpha, opacity, heading } from './RewardElements';
import {
    advanceHighlight,
    cardPose,
    easeOut,
    fade,
    lootPose,
    victoryLayout,
} from '../effects/VictoryMotion';
import { RewardFocus } from '../effects/RewardFocus';
import { dispatchAction } from '../ui/UIEvents';
import type { UiState } from '../ui/UiState';
import { RewardSelection } from './RewardSelection';
import { SelectableCard } from './SelectableCard';
import { VictoryControls } from './VictoryControls';
import { ScavengeScene } from './ScavengeScene';
import { RewardSheets } from './RewardSprites';
import { RewardLight } from './RewardLight';

const s = motion.victory,
    colors = pigment.Victory,
    say = phrases('Victory');
/** Render-only state. Rewards, inventory writes and eligibility stay in the existing game session. */
export class VictoryScreen {
    readonly controls: VictoryControls;
    private readonly focus: RewardFocus;
    private readonly dim: Node;
    private readonly title: Node;
    private readonly meadow?: ScavengeScene;
    private readonly sheets = new RewardSheets();
    private readonly selection: RewardSelection;
    private readonly slots;
    private readonly hidden;
    private layout = victoryLayout(1408, 880, 3, s);
    private age = 0;
    private pageAge = 0;
    private selecting = false;
    private firstPick = true;
    private seenPick = false;
    private open = false;
    private lightAge = 0;
    private veilKey = '';
    private press?: { x: number; y: number; at: number; picker: boolean };
    constructor(
        private readonly screen: Node,
        backdrop: Node | null,
        private readonly game: GameReadModel,
        private readonly ui: UiState
    ) {
        this.selection = screen.getComponent(RewardSelection)!;
        this.hidden = [
            'RewardScrim', 'RewardHeading', 'RewardCapacity', 'RewardSelectionHint', 'reward-confirm',
            ...(!backdrop ? ['SceneEdgeShade'] : []),
        ].map((key) => screen.getChildByName(key)!);
        for (const node of this.hidden) node.active = false;
        if (!backdrop) this.meadow = new ScavengeScene(screen, this.sheets, !!game.rewards?.packOpened);
        for (const id of [...game.rewards!.cards, ...(game.rewards!.nextCards ?? [])]) {
            const grade = game.content.cards[id].rarity;
            if (grade && grade !== 'common') this.sheets.request(grade);
        }
        this.dim = part(screen, 'VictoryVeil', 1, 1);
        this.dim.addComponent(Graphics);
        this.dim.setSiblingIndex(this.hidden[0].getSiblingIndex());
        this.focus = new RewardFocus(screen, backdrop ?? this.meadow!.world);
        this.title = heading(screen, say('title'), s.titleSize);
        this.slots = this.selection.cardHolders.map((node, index) => {
            const view = node.getComponentInChildren(SelectableCard)!;
            const light = new RewardLight(screen, view.card!.visualRoot!, index, this.sheets);
            return { node, view, light, opacity: opacity(node), hover: 0, dim: 0 };
        });
        this.controls = new VictoryControls(screen, !!this.meadow);
        screen.on(Node.EventType.TOUCH_START, this.touch, this, true);
        if (typeof window !== 'undefined') window.addEventListener('keydown', this.key, true);
        else input.on(Input.EventType.KEY_DOWN, this.nativeKey, this);
    }

    // Protect the newly exposed centre card (or row) from the second half of a double tap.
    private touch(e: EventTouch) {
        const { x, y } = e.getUILocation(), at = Date.now();
        const p = this.press;
        if (p && p.picker !== this.selecting && at - p.at < 270 && Math.hypot(x - p.x, y - p.y) < 32) {
            e.propagationStopped = e.propagationImmediateStopped = true;
            return;
        }
        this.press = { x, y, at, picker: this.selecting };
    }

    private back() {
        if (!this.screen.activeInHierarchy || this.ui.overlay || this.ui.busy) return;
        const id = this.ui.rewardCollapsed
            ? 'victory-resume'
            : this.ui.rewardPicker
              ? 'victory-back'
              : 'victory-hide';
        dispatchAction(this.screen, { id, payload: '' });
    }
    private key = (e: KeyboardEvent) => {
        if (e.key !== 'Escape' || e.repeat || this.ui.overlay || !this.screen.activeInHierarchy)
            return;
        e.preventDefault();
        e.stopImmediatePropagation();
        this.back();
    };
    private nativeKey(event: EventKeyboard) {
        if (event.keyCode === KeyCode.ESCAPE) this.back();
    }

    fit() {
        const { width, height } = this.screen.getComponent(UITransform)!;
        this.layout = victoryLayout(width, height, this.game.rewards?.cards.length ?? 0, s);
        this.controls.fit(width / 2, this.layout.navY, this.layout.foot);
        this.dim.getComponent(UITransform)!.setContentSize(width, height);
        this.veilKey = '';
    }
    // Graphics bakes its own vertex alpha. Opacity on the host alone leaves the
    // list as dark as the picker, so repaint only when the quantized shade changes.
    private veil(amount: number) {
        const a = Math.round(255 * amount);
        const key = (this.selecting ? 'picker' : 'list') + a;
        if (key === this.veilKey) return;
        this.veilKey = key;
        const { width, height } = this.dim.getComponent(UITransform)!;
        const g = this.dim.getComponent(Graphics)!;
        g.clear();
        const c = this.selecting ? inkColor(colors.veil) : new Color(6, 27, 49);
        c.a = a;
        g.fillColor = c;
        g.rect(-width / 2, -height / 2, width, height);
        g.fill();
        if (!this.selecting) return;
        // A broad continuous edge shade, never a local glow behind the type.
        const depth = height * 0.34;
        for (const dir of [-1, 1])
            for (let i = 0; i < 48; i++) {
                g.fillColor = new Color(
                    5,
                    12,
                    23,
                    Math.round((dir < 0 ? 125 : 84) * (1 - i / 48) ** 2)
                );
                g.rect(
                    -width / 2,
                    dir * (height / 2 - (depth * (i + 0.5)) / 48) - depth / 96,
                    width,
                    depth / 48 + 0.1
                );
                g.fill();
            }
    }
    render(instant: boolean, hasList: boolean) {
        const picker = !hasList || this.ui.rewardPicker;
        const closed = this.ui.rewardCollapsed;
        if (instant || this.ui.reduced) this.age = 10;
        if (this.selecting !== picker) {
            this.selecting = picker;
            this.pageAge = picker ? 0 : 10;
            this.lightAge = 0;
            if (this.press) this.press.at = Date.now();
            if (picker) {
                this.firstPick = !this.seenPick;
                this.seenPick = true;
            }
            for (const slot of this.slots) {
                slot.hover = slot.dim = 0;
                slot.view.setFocused(false);
            }
        }
        const display = picker && !closed;
        if (this.open && !display) for (const slot of this.slots) slot.view.setFocused(false);
        if (display) {
            this.selection.refresh(this.game, -1, !this.ui.overlay, this.ui.reduced);
            this.selection.showingPointerHint = false;
        } else for (const slot of this.slots) slot.node.active = false;
        const reward = this.game.rewards!;
        this.slots.forEach((slot, i) => {
            if (!display || !slot.node.active) return slot.light.reset();
            const index = reward.cards.length === 1 ? 0 : i;
            const definition = this.game.content.cards[reward.cards[index]];
            const foil = definition.role === 'supply' && !!reward.supplyFoils?.[index];
            slot.light.bind(definition.rarity ?? 'common', foil && !this.ui.reduced && !this.ui.overlay);
        });
        if (instant || this.ui.reduced || closed) this.pageAge = 10;
        this.open = display;
        this.title.active = display;
        this.dim.active = !closed;
        this.controls.render(this.game, this.ui, picker);
        this.fit();
        this.tick(0);
    }
    tick(dt: number) {
        const reduced = this.ui.reduced;
        this.age = reduced ? 10 : this.age + dt;
        this.pageAge = reduced ? 10 : this.pageAge + dt;
        const elapsed = this.meadow?.tick(dt, !!this.game.rewards?.packOpened, reduced, !!this.ui.overlay) ?? this.age;
        this.ui.rewardOpening = !!this.meadow && !!this.game.rewards?.packOpened && elapsed < .035 + s.listIntro;
        if (this.meadow) {
            this.controls.root.active = elapsed >= 0 && !this.ui.overlay;
            this.dim.active = elapsed >= 0 && !this.ui.rewardCollapsed;
            if (elapsed < 0) return;
        }
        this.focus.tick(elapsed, this.ui.rewardCollapsed || this.ui.overlay === 'bag');
        if (this.ui.rewardCollapsed) return;
        const t = this.pageAge;
        if (!this.selecting) {
            const pose = lootPose(reduced ? 10 : elapsed, s);
            this.veil(pose.shade);
            alpha(this.controls.list, pose.opacity);
            this.controls.tickList(reduced ? Infinity : dt);
            return;
        }
        this.lightAge = reduced ? 0 : this.lightAge + dt;
        this.veil(s.veil * (0.25 + 0.75 * easeOut(this.age / 0.5)));
        const u = easeOut(t / s.titleTime);
        this.title.setScale(0.88 + 0.12 * u, 0.95 + 0.05 * u, 1);
        alpha(this.title, fade(t / 0.25));
        this.title.setPosition(0, this.layout.top - 70 * (1 - u));
        const count = this.game.rewards!.cards.length;
        const focus = this.ui.overlay
            ? null
            : this.slots.find((r) => r.node.active && r.view.highlighted);
        for (const [index, r] of this.slots.entries()) {
            if (!r.node.active) continue;
            const i = count === 1 ? 0 : index,
                hover = focus === r;
            const dim = focus && !hover ? 1 - s.others : 0;
            const delta = reduced ? Infinity : dt;
            r.hover = advanceHighlight(r.hover, Number(hover), delta, s);
            r.dim = advanceHighlight(r.dim, dim, delta, s);
            const p = cardPose(i, count, this.layout, t, this.firstPick, r.hover, r.dim, s);
            r.node.setPosition(p.x, p.y);
            r.node.setScale(p.scale, p.scale, 1);
            r.opacity.opacity = Math.round(255 * p.opacity);
            r.light.tick(this.lightAge);
        }
    }
    dispose() {
        if (typeof window !== 'undefined') window.removeEventListener('keydown', this.key, true);
        else input.off(Input.EventType.KEY_DOWN, this.nativeKey, this);
        this.focus.dispose();
        for (const slot of this.slots) {
            slot.light.dispose();
            slot.opacity.opacity = 255;
        }
        this.meadow?.dispose();
        this.sheets.dispose();
        if (!this.screen.isValid) return;
        this.screen.off(Node.EventType.TOUCH_START, this.touch, this, true);
        for (const node of this.hidden) node.active = true;
        this.controls.dispose();
        for (const n of [this.dim, this.title]) {
            n.active = false;
            n.destroy();
        }
    }
}
