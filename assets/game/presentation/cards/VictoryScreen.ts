import { Color, EventKeyboard, Graphics, Input, input, KeyCode, Node, UITransform } from 'cc';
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

const s = motion.victory,
    colors = pigment.Victory,
    say = phrases('Victory');
/** Render-only state. Rewards, inventory writes and eligibility stay in the existing game session. */
export class VictoryScreen {
    readonly controls: VictoryControls;
    private readonly focus: RewardFocus;
    private readonly dim: Node;
    private readonly title: Node;
    private readonly listTitle: Node;
    private readonly marker: Node;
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
    constructor(
        private readonly screen: Node,
        backdrop: Node,
        private readonly game: GameReadModel,
        private readonly ui: UiState
    ) {
        this.selection = screen.getComponent(RewardSelection)!;
        this.hidden = ['RewardScrim', 'RewardHeading', 'RewardCapacity', 'RewardSelectionHint'].map(
            (key) => screen.getChildByName(key)!
        );
        for (const node of this.hidden) node.active = false;
        this.dim = part(screen, 'VictoryVeil', 1, 1);
        this.dim.addComponent(Graphics);
        this.dim.setSiblingIndex(this.hidden[0].getSiblingIndex());
        this.focus = new RewardFocus(screen, backdrop);
        this.title = heading(screen, say('title'), s.titleSize);
        this.listTitle = heading(screen, say('loot'), s.titleSize * 0.84);
        this.marker = part(screen, 'SelectionLine', 170, 6);
        const line = this.marker.addComponent(Graphics);
        line.fillColor = inkColor(colors.line);
        line.moveTo(-84, 0);
        line.lineTo(0, -1.2);
        line.lineTo(84, 0);
        line.lineTo(0, 1.2);
        line.close();
        line.fill();
        this.slots = this.selection.cardHolders.map((node) => ({
            node,
            view: node.getComponentInChildren(SelectableCard)!,
            opacity: opacity(node),
            selected: 0,
            hover: 0,
            dim: 0,
        }));
        this.controls = new VictoryControls(screen);
        if (typeof window !== 'undefined') window.addEventListener('keydown', this.key, true);
        else input.on(Input.EventType.KEY_DOWN, this.nativeKey, this);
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
        const box = this.dim.getComponent(UITransform)!;
        if (box.width === width && box.height === height) return;
        box.setContentSize(width, height);
        const g = this.dim.getComponent(Graphics)!;
        g.clear();
        const c = inkColor(colors.veil);
        c.a = Math.round(255 * s.veil);
        g.fillColor = c;
        g.rect(-width / 2, -height / 2, width, height);
        g.fill();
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
    render(instant: boolean) {
        const {
            rewardPicker: picker,
            rewardCollapsed: closed,
            rewardSelection: selected,
        } = this.ui;
        if (instant || this.ui.reduced) this.age = 10;
        if (this.selecting !== picker) {
            this.selecting = picker;
            this.pageAge = 0;
            if (picker) {
                this.firstPick = !this.seenPick;
                this.seenPick = true;
            }
            for (const slot of this.slots) {
                slot.selected = slot.hover = slot.dim = 0;
                slot.view.setFocused(false);
            }
        }
        const display = picker && !closed;
        if (this.open && !display) for (const slot of this.slots) slot.view.setFocused(false);
        if (display) {
            this.selection.refresh(this.game, selected, !this.ui.overlay, this.ui.reduced);
            this.selection.showingPointerHint = false;
        } else for (const slot of this.slots) slot.node.active = false;
        if (instant || this.ui.reduced || closed) this.pageAge = 10;
        this.open = display;
        this.title.active = display;
        this.listTitle.active = !closed && !picker;
        this.dim.active = !closed;
        this.controls.render(this.game, this.ui);
        this.fit();
        this.tick(0);
    }
    tick(dt: number) {
        const reduced = this.ui.reduced;
        this.age = reduced ? 10 : this.age + dt;
        this.pageAge = reduced ? 10 : this.pageAge + dt;
        this.focus.tick(this.age, this.ui.rewardCollapsed || this.ui.overlay === 'bag');
        if (this.ui.rewardCollapsed) return;
        const t = this.pageAge;
        alpha(this.dim, 0.25 + 0.75 * easeOut(this.age / 0.5));
        const u = easeOut(t / s.titleTime);
        const header = this.selecting ? this.title : this.listTitle;
        header.setScale(0.88 + 0.12 * u, 0.95 + 0.05 * u, 1);
        alpha(header, fade(t / 0.25));
        this.marker.active = false;
        if (!this.selecting) {
            const pose = lootPose(t, s);
            header.setPosition(0, pose.titleY);
            this.controls.list.setPosition(0, pose.listY);
            alpha(this.controls.list, pose.opacity);
            this.controls.tickList(reduced ? Infinity : dt);
            return;
        }
        header.setPosition(0, this.layout.top - 70 * (1 - u));
        this.controls.tick();
        const count = this.game.rewards!.cards.length;
        const focus = this.ui.overlay
            ? null
            : this.slots.find((r) => r.node.active && r.view.highlighted);
        const chosen = this.ui.rewardSelection;
        for (const [index, r] of this.slots.entries()) {
            if (!r.node.active) continue;
            const i = count === 1 ? 0 : index,
                selected = i === chosen,
                hover = focus === r;
            const dim =
                focus && !hover
                    ? 1 - s.others
                    : chosen >= 0 && !selected && !hover
                      ? 1 - s.unselected
                      : 0;
            const delta = reduced ? Infinity : dt;
            r.selected = advanceHighlight(r.selected, Number(selected), delta, s);
            r.hover = advanceHighlight(r.hover, Number(hover), delta, s);
            r.dim = advanceHighlight(r.dim, dim, delta, s);
            const p = cardPose(
                i,
                count,
                this.layout,
                t,
                this.firstPick,
                r.selected,
                r.hover,
                r.dim,
                s
            );
            r.node.setPosition(p.x, p.y);
            r.node.setScale(p.scale, p.scale, 1);
            r.opacity.opacity = Math.round(255 * p.opacity);
            if (selected) {
                this.marker.active = true;
                this.marker.setPosition(p.x, p.y - 206 * p.scale - 19);
                alpha(this.marker, r.selected * p.opacity);
            }
        }
    }
    dispose() {
        if (typeof window !== 'undefined') window.removeEventListener('keydown', this.key, true);
        else input.off(Input.EventType.KEY_DOWN, this.nativeKey, this);
        this.focus.dispose();
        if (!this.screen.isValid) return;
        for (const slot of this.slots) slot.opacity.opacity = 255;
        for (const node of this.hidden) node.active = true;
        this.controls.dispose();
        for (const n of [this.dim, this.title, this.listTitle, this.marker]) {
            n.active = false;
            n.destroy();
        }
    }
}
