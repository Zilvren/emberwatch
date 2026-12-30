import { Button, Node, ScrollView, Vec2 } from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import type { HandPresentation } from '../cards/HandPresentation';
import { InventoryGrid } from '../cards/InventoryGrid';
import { RewardSelection } from '../cards/RewardSelection';
import { SelectableCard } from '../cards/SelectableCard';
import { SupplyBagPanel } from '../cards/SupplyBagPanel';
import { ParchmentOnionMap } from '../map/ParchmentOnionMap';
import { GamepadInput } from '../platform/GamepadInput';
import { spatialIndex, type PadAction } from '../platform/PadActions';
import { ButtonAction } from './ButtonAction';
import { ButtonFocusGroup } from './ButtonFocusGroup';
import { ButtonPresentation } from './ButtonPresentation';
import type { CampfireMenu } from './CampfireMenu';
import { EnemyIntent } from './EnemyIntent';
import { EntrySelection } from './EntrySelection';
import { GamepadFocus, focusPoint, type FocusTarget } from './GamepadFocus';
import type { SceneBindings } from './GameView';
import type { SuitConsole } from './SuitConsole';
import { dispatchAction } from './UIEvents';
import type { UiState } from './UiState';
import { popupKey } from './ViewBindings';

const keyOf = (t: FocusTarget) => t.id + '/' + (t.payload ?? '');
const isRoute = (t: FocusTarget) => t.id.startsWith('enter-') || t.id.startsWith('gate-preview-');
const isEnemy = (t: FocusTarget) => t.id === 'enemy-target' || t.id === 'enemy-target-1';

interface NavigationHost {
    root: Node;
    scene: SceneBindings;
    game: GameReadModel;
    ui: UiState;
    screen(): Node | null;
    hand: HandPresentation | null;
    compass: SuitConsole;
    campfire: CampfireMenu;
    aim(slot: number | undefined): void;
}

/** Only the topmost interactive surface can supply a target. Keep focus outside saved game state. */
export class GamepadNavigation {
    private readonly input: GamepadInput;
    private readonly view: GamepadFocus;
    private targets: FocusTarget[] = [];
    private focus?: FocusTarget;
    private scope = '';
    private readonly history = new Map<string, string>();
    private active = false;
    private dirty = true;
    private moving = '';
    private map?: ParchmentOnionMap | null;
    private scroll?: ScrollView;
    private handIndex = 0;
    private hiddenHints: Node[] = [];

    constructor(private readonly host: NavigationHost) {
        this.view = new GamepadFocus(host.root);
        this.input = new GamepadInput(
            (key) => this.handle(key),
            (x, y, dt) => this.pan(x, y, dt),
            () => this.release()
        );
    }

    dispose(): void {
        this.input.dispose();
    }
    invalidate(): void {
        this.dirty = true;
    }
    inspect() {
        return this.active
            ? {
                  scope: this.scope,
                  id: this.focus?.id,
                  payload: this.focus?.payload,
                  order: this.targets.map(keyOf),
              }
            : null;
    }

    update(dt: number, dragging: boolean): void {
        const h = this.host;
        const battle = h.screen() === h.scene.screens.battle && !h.ui.overlay && !h.compass.blocked;
        const ready = !dragging && !h.ui.busy && (!battle || !!h.hand?.acceptingFocus);
        if (!ready && this.active && this.focus) this.clearFocus();
        this.input.update(dt, ready);
        if (!ready || !this.active) return;
        if (
            this.dirty ||
            (this.focus && (!this.focus.node.isValid || !this.focus.node.activeInHierarchy))
        )
            this.refresh();
        else if (this.focus) this.view.track(this.focus);
    }

    private release(): void {
        this.active = false;
        this.moving = '';
        this.restoreHints();
        this.clearFocus();
    }
    private restoreHints(): void {
        for (const node of this.hiddenHints) if (node.isValid) node.active = true;
        this.hiddenHints = [];
    }
    private hideHint(node?: Node | null): void {
        if (!node?.active) return;
        this.hiddenHints.push(node);
        node.active = false;
    }
    private clearFocus(): void {
        this.setFocus(undefined);
        this.view.hide();
        this.invalidate();
    }

    private collect(): void {
        const h = this.host,
            ui = h.ui;
        const overlay = popupKey(ui.overlay);
        let root =
            h.compass.dialog ??
            h.campfire.dialog ??
            (overlay ? h.scene.popups[overlay] : h.screen());
        this.targets = [];
        this.restoreHints();
        this.map = null;
        this.scroll = undefined;
        if (!root?.activeInHierarchy) return;
        this.scope = h.compass.dialog
            ? 'suit'
            : h.campfire.dialog
              ? 'campfire'
              : (ui.overlay ?? ui.campPage ?? h.game.phase);
        if (ui.overlay === 'bag' && ui.bagReader) {
            root = root.getComponent(InventoryGrid)?.reader ?? root;
            this.scope = 'reader';
        }
        if (this.scope === 'map' && h.game.extractionMap?.relicOffer) {
            this.scope = 'relic-chest';
            root = root.getChildByName('RelicChestPanel')!;
        }
        if (this.scope === 'map') this.map = root.getComponentInChildren(ParchmentOnionMap);
        if (this.map?.showingLegend) this.scope = 'legend';
        else if (this.map && ui.selectedGateEdgeId) this.scope = 'gate';
        else if (root === h.scene.screens.camp) this.scope = 'camp';
        else if (root === h.scene.screens.rewards) this.scope = 'rewards';
        else if (root === h.scene.screens.battle && ui.selectedCard) this.scope = 'target';
        else if (this.scope === 'camp-class' && ui.classRelicOpen) this.scope = 'relic';
        if (this.scope === 'rewards' && ui.rewardSelection < 0 && !h.game.battle?.cardChoice) {
            const reward = root.getComponentInChildren(RewardSelection);
            if (reward?.showingPointerHint) this.hideHint(reward.hint?.node);
        }
        if (this.scope === 'suit') {
            for (const option of root.getChildByName('Dialog')?.children ?? [])
                this.hideHint(option.getChildByName('Key'));
        }
        if (this.moving && ui.overlay === 'supply-bag') {
            const panel = root.getComponentInChildren(SupplyBagPanel)!;
            this.scope = 'drop';
            this.targets = panel.dropCells.map((cell) => ({
                node: panel.node,
                id: 'supply-drop',
                payload: cell.zone + '/' + cell.slot,
                cell,
            }));
            return;
        }
        this.moving = '';
        if (this.scope === 'supply-bag')
            this.hideHint(root.getComponentInChildren(SupplyBagPanel)?.hint.node);
        this.scroll = root
            .getComponentsInChildren(ScrollView)
            .find((s) => s.enabledInHierarchy && s.vertical && s.content);
        const buttons = h.compass.pickerButtons() ?? root.getComponentsInChildren(Button);
        if (this.scope === 'battle') {
            for (const card of h.game.battle?.hand ?? []) {
                const node = h.hand?.getCard(card.id)?.node;
                if (node?.activeInHierarchy)
                    this.targets.push({ node, id: 'card-select', payload: card.id });
            }
            buttons.push(...h.scene.hud.getComponentsInChildren(Button));
        }
        for (const button of buttons) {
            if (!button.enabledInHierarchy || !button.interactable) continue;
            const node = button.node,
                action = node.getComponent(ButtonAction);
            const display = node.getComponent(ButtonPresentation);
            if (display && !display.canActivate()) continue;
            const t = { node, id: action?.actionId ?? node.name, payload: action?.payload };
            if (!t.id || isEnemy(t) !== (this.scope === 'target')) continue;
            if (this.scope === 'relic' && t.id !== 'camp-class-dismiss') continue;
            if (this.scope === 'legend' && t.id !== 'ZoomLegendBtn') continue;
            if (this.scope === 'gate' && !t.id.startsWith('gate-breach-') && t.id !== 'gate-cancel')
                continue;
            this.targets.push(t);
        }
        const info = (node?: Node, id = node?.name) => {
            if (id && node?.activeInHierarchy) this.targets.push({ node, id, readOnly: true });
        };
        if (this.scope === 'battle') {
            for (const intent of root.getComponentsInChildren(EnemyIntent))
                if (intent.enabledInHierarchy) info(intent.node);
            for (const slot of root.getChildByName('BattleRelicBar')?.children ?? []) info(slot);
            for (const meter of ['PlayerVitals', 'EnemyVitals', 'EnemyVitals-1']) {
                for (const item of root.getChildByName(meter)?.children ?? []) {
                    if (item.getChildByName('ChipBalance')?.activeInHierarchy) continue;
                    if (item.name === 'ArmorShield' || item.name.startsWith('EffectSlot'))
                        info(item, meter + '/' + item.name);
                }
            }
        }
        if (this.scope === 'entry') info(root.getComponentInChildren(EntrySelection)?.relicIcon);
    }

    private refresh(prefer?: string): void {
        const previous = this.focus,
            oldScope = this.scope;
        this.collect();
        this.dirty = false;
        const list = this.targets;
        const remembered = this.history.get(this.scope);
        let next = prefer ? list.find((t) => t.id === prefer) : undefined;
        if (!next && oldScope === this.scope && previous)
            next = list.find((t) => t.node === previous.node && keyOf(t) === keyOf(previous));
        if (
            !next &&
            [
                'restart',
                'discard',
                'suit',
                'gate',
                'rewards',
                'target',
                'campfire',
                'relic-chest',
                'drop',
            ].indexOf(this.scope) < 0
        )
            next = list.find((t) => keyOf(t) === remembered);
        if (!next) next = this.initial();
        this.setFocus(next ?? list[0]);
    }

    private initial(): FocusTarget | undefined {
        const list = this.targets,
            h = this.host;
        const byId = (id: string) => list.find((t) => t.id === id);
        switch (this.scope) {
            case 'camp':
                return byId('camp-gate');
            case 'camp-class':
                return byId('camp-class-' + h.ui.selectedProfession);
            case 'entry':
                return byId('entry-tier-' + h.ui.entryTier);
            case 'settings':
                return byId('audio');
            case 'campfire':
                return byId('campfire-card') ?? byId('campfire-back') ?? byId('campfire-cancel');
            case 'map':
                return list.find(isRoute) ?? byId('map-extract-camp');
            case 'gate':
                return list.find((t) => t.id.startsWith('gate-breach-'));
            case 'relic-chest':
                return byId('relic-select');
            case 'rewards':
                return byId('victory-resume') ?? byId('victory-battle') ?? byId('victory-supply')
                    ?? list.find((t) => t.id.startsWith('reward-select-'));
            case 'failure':
                return byId('defeat-kept') ?? byId('defeat-lost') ?? byId('defeat-inspect-0') ?? byId('defeat-back') ?? byId('defeat-camp');
            case 'battle': {
                const hand = list.filter((t) => t.id === 'card-select');
                return hand[Math.min(this.handIndex, hand.length - 1)] ?? byId('end-turn');
            }
            case 'bag':
                return list.find((t) => t.id.startsWith('inspect-'));
            case 'draw-pile':
            case 'discard-pile':
                return list.find((t) => t.id.startsWith('pile-inspect-'));
            case 'supply-bag':
                return byId('supply-inspect');
            case 'drop':
                return list.find(
                    (t) =>
                        t.cell && h.game.supplySlots[t.cell.zone][t.cell.slot]?.id === this.moving
                );
            case 'restart':
            case 'discard':
                return byId('modal-cancel') ?? byId('modal-close');
            default:
                return undefined;
        }
    }

    private highlight(t: FocusTarget, on: boolean): void {
        if (t.id === 'card-select') this.host.hand?.focusCard(on ? t.payload! : '');
        else if (isEnemy(t)) this.host.aim(on ? (t.id === 'enemy-target' ? 0 : 1) : undefined);
        else if (t.cell && t.node.isValid)
            t.node.getComponent(SupplyBagPanel)?.previewDrop(this.moving, on ? t.cell : undefined);
        else if (t.node.isValid) {
            t.node.emit('control-key-focus', on);
            t.node.getComponent(SelectableCard)?.setFocused(on);
        }
    }

    private setFocus(next?: FocusTarget): void {
        const old = this.focus;
        const changed = !old || !next || old.node !== next.node || keyOf(old) !== keyOf(next);
        if (changed && old) this.highlight(old, false);
        this.focus = next;
        if (!next) {
            this.view.hide();
            return;
        }
        this.history.set(this.scope, keyOf(next));
        if (next.id === 'card-select') this.handIndex = this.targets.indexOf(next);
        if (changed) {
            ButtonFocusGroup.releaseKeyboard(this.host.root.scene);
            ButtonFocusGroup.reveal(next.node);
            if (isRoute(next)) this.map?.revealDestination(next.node);
            this.highlight(next, true);
        }
        this.view.show(next);
    }

    private handle(action: PadAction): void {
        const first = !this.active;
        this.active = true;
        if (first) this.host.hand?.focusCard('');
        this.refresh();
        const current = this.focus,
            list = this.targets;
        if (action === 'back') {
            this.back();
            this.invalidate();
            return;
        }
        // Acquire a visible focus before allowing an action after connection or mouse use.
        if (first && action === 'confirm') return;
        if (!current) return;
        if (action === 'previous' || action === 'next') {
            const index = list.indexOf(current) + (action === 'next' ? 1 : -1);
            this.setFocus(list[(index + list.length) % list.length]);
        } else if (action === 'confirm') this.confirm(current);
        else if (action === 'menu') {
            if (this.scope === 'settings') this.back();
            else this.activate('settings');
            this.invalidate();
        } else if (action === 'inspect') this.inspectAction(current);
        else if (action === 'turn') {
            if (this.scope === 'battle') this.refresh('end-turn');
        } else {
            if (current.id === 'card-select' && (action === 'left' || action === 'right')) {
                const hand = list.filter((t) => t.id === 'card-select');
                this.setFocus(
                    hand[
                        (hand.indexOf(current) + (action === 'right' ? 1 : -1) + hand.length) %
                            hand.length
                    ]
                );
                return;
            }
            const index = spatialIndex(list.map(focusPoint), list.indexOf(current), action);
            this.setFocus(list[index]);
        }
    }

    private inspectAction(t: FocusTarget): void {
        if (this.scope === 'battle') this.activate('draw-pile');
        else if (this.scope === 'map' && !this.host.ui.overlay) this.activate('supply-bag');
        else if (
            this.scope === 'supply-bag' &&
            this.host.game.phase === 'rest' &&
            t.id === 'supply-inspect'
        ) {
            this.moving = t.payload!;
            this.confirm(t);
        }
    }
    private activate(id: string): void {
        const t = this.targets.find((item) => item.id === id);
        if (t) this.confirm(t);
    }
    private confirm(t: FocusTarget): void {
        if (!t.node.activeInHierarchy || t.readOnly) return;
        if (t.cell) {
            const payload = this.moving;
            if (this.host.game.supplyDropBlocked(payload, t.cell.zone, t.cell.slot)) return;
            this.moving = '';
            dispatchAction(t.node, {
                id: 'supply-drop',
                payload,
                drop: { zone: t.cell.zone, slot: t.cell.slot },
            });
        } else if (t.id === 'card-select') {
            dispatchAction(t.node, { id: 'card-confirm', payload: t.payload! });
        } else {
            if (isRoute(t) && this.map?.revealDestination(t.node)) return;
            const button = t.node.getComponent(Button);
            if (!button?.enabledInHierarchy || !button.interactable) return;
            const command = t.node.getComponent(ButtonAction);
            if (command) command.activate();
            else t.node.emit(Button.EventType.CLICK, button);
            if (t.id === 'end-turn') {
                this.history.delete('battle');
                this.handIndex = 0;
                this.clearFocus();
            }
        }
        this.invalidate();
        if (t.id.startsWith('reward-select-'))
            this.refresh(
                this.host.game.battle?.cardChoice ? 'resolve-choice-confirm' : 'discover-confirm'
            );
        else if (t.id === 'camp-class-' + this.host.ui.selectedProfession)
            this.refresh('camp-class-confirm');
        else if (t.id.startsWith('entry-tier-')) this.refresh('entry-confirm');
        else if (t.id === 'relic-select') this.refresh('relic-claim');
    }

    private back(): void {
        const h = this.host;
        const send = (id: string) => dispatchAction(h.root, { id, payload: '' });
        if (this.moving) this.moving = '';
        else if (h.compass.blocked) h.compass.cancel();
        else if (h.campfire.blocked) h.campfire.cancel();
        else if (this.map?.showingLegend) this.map.toggleLegend();
        else if (h.ui.overlay) send('modal-close');
        else if (this.scope === 'failure') send('defeat-back');
        else if (h.ui.campPage) send('camp-back');
        else if (h.ui.selectedGateEdgeId) send('gate-cancel');
        else if (h.ui.selectedCard) send('card-cancel');
        else if (this.scope === 'rewards' && this.targets.some(t => t.id.startsWith('victory-')))
            send(h.ui.rewardCollapsed ? 'victory-resume' : h.ui.rewardPicker ? 'victory-back' : 'victory-hide');
        else if (this.scope === 'battle' || this.scope === 'map' || this.scope === 'rewards')
            this.setFocus(this.initial());
    }

    private pan(x: number, y: number, dt: number): void {
        if (this.map) this.map.panBy(x * dt * 860, y * dt * 860);
        else if (this.scroll?.enabledInHierarchy) {
            const scroll = this.scroll,
                offset = scroll.getScrollOffset();
            scroll.stopAutoScroll();
            scroll.scrollToOffset(
                new Vec2(
                    offset.x,
                    Math.max(0, Math.min(scroll.getMaxScrollOffset().y, offset.y - y * dt * 800))
                ),
                0
            );
        }
    }
}
