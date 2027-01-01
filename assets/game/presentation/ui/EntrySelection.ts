import { _decorator, Component, instantiate, Label, Node, Sprite, UITransform } from 'cc';
import {
    RELIC_SLOT_COSTS,
    RELIC_SLOT_COUNT,
    campRelic,
    stockedCampRelics,
    type CampRelicId,
} from '../../core/content/GateCamp';
import type { GameReadModel } from '../../core/GameReadModel';
import { startingRelicsForScenario, type StartingRelic } from '../../core/content/StartingRelics';
import { DEFAULT_PROFESSION, type Profession } from '../../core/content/Professions';
import { ButtonAction } from './ButtonAction';
import { ButtonFocusGroup } from './ButtonFocusGroup';
import { showStartingRelic } from './StartingRelicArt';
import { DepartureFolio } from './DepartureFolio';
import { dispatchCardTooltip } from './UIEvents';
import { phrases } from '../InterfaceText';
const say = phrases('EntrySelection');
const { ccclass, property } = _decorator;

@ccclass('EntrySelection')
export class EntrySelection extends Component {
    @property({ type: [ButtonAction] }) choices: ButtonAction[] = [];
    @property(ButtonAction) confirm: ButtonAction | null = null;
    @property(ButtonAction) close: ButtonAction | null = null;
    @property(Label) summary: Label | null = null;
    @property(Label) detail: Label | null = null;
    @property(Node) relicLoadout: Node | null = null;
    @property({ type: [ButtonAction] }) relicChoices: ButtonAction[] = [];
    @property(Label) relicSlot: Label | null = null;
    @property(Label) relicEffect: Label | null = null;
    private readonly folio = new DepartureFolio(this);
    private startingRelicIcon: Sprite | null = null;
    private startingRelic?: StartingRelic;
    private startingTooltipOpen = false;
    get relicIcon(): Node | undefined { return this.startingRelicIcon?.node; }

    fitWindow(width: number, height: number): void {
        this.folio.fit(width, height);
    }

    update(): void {
        this.folio.update();
    }

    refresh(game: GameReadModel, selected: readonly CampRelicId[],
            profession: Profession = game.profession ?? DEFAULT_PROFESSION, confirmSlot?: number): void {
        const starting = startingRelicsForScenario(game.scenario, profession)[0];
        this.refreshStartingRelic(starting);
        this.confirm?.setText(say('start'));
        this.confirm?.setEnabled(true);
        this.choices.forEach((button, index) => {
            button.node.active = index < RELIC_SLOT_COUNT;
            if (!button.node.active) return;
            const item = campRelic(selected[index]);
            const open = index < game.relicSlots;
            const price = RELIC_SLOT_COSTS[index];
            const pending = index + 1 === confirmSlot;
            button.actionId = open ? 'entry-relic' : 'entry-unlock';
            button.payload = open ? item?.id ?? '' : String(index + 1);
            button.setText(open ? item?.name ?? say('emptySlot') :
                pending ? say('unlockConfirm', price) : index === game.relicSlots ? say('unlock', price) : say('locked', price));
            button.setEnabled(open ? !!item : index === game.relicSlots && game.supplies >= price);
            button.setVariant(pending || item ? 'primary' : 'secondary');
        });
        const stocked = stockedCampRelics(game.storedRelics).filter(relic => relic.active);
        this.relicLoadout!.active = true;
        while (this.relicChoices.length < stocked.length) {
            const node = instantiate(this.relicChoices[0].node);
            node.name = 'entry-stock-' + this.relicChoices.length;
            this.relicLoadout!.addChild(node);
            this.relicChoices.push(node.getComponent(ButtonAction)!);
            const focus = this.getComponent(ButtonFocusGroup);
            if (focus?.buttons.length) focus.buttons.splice(focus.buttons.indexOf(this.confirm!.node), 0, node);
        }
        this.relicChoices.forEach((button, index) => {
            const item = stocked[index];
            button.node.active = !!item;
            if (!item) return;
            button.payload = item.id;
            button.setText(`${item.name}  ×${game.storedRelics?.[item.id]}`);
            button.setVariant(selected.indexOf(item.id) >= 0 ? 'primary' : 'secondary');
        });
        this.relicEffect!.string = campRelic(selected[selected.length - 1])?.effect ??
            (stocked.length ? '' : say('noCarriedRelics'));
        this.folio.refresh({game, profession, selected, icon: this.startingRelicIcon, startingName: starting?.name});
    }

    private refreshStartingRelic(relic?: StartingRelic): void {
        if (!relic || !this.relicLoadout) {
            if (this.startingTooltipOpen) this.showStartingTooltip(false);
            this.startingRelic = undefined;
            if (this.startingRelicIcon) this.startingRelicIcon.node.active = false;
            return;
        }
        this.startingRelic = relic;
        if (!this.startingRelicIcon) {
            const node = new Node('StartingRelicIcon');
            node.layer = this.relicLoadout.layer;
            this.relicLoadout.addChild(node);
            node.addComponent(UITransform).setContentSize(36, 36);
            this.startingRelicIcon = node.addComponent(Sprite);
            this.startingRelicIcon.sizeMode = Sprite.SizeMode.CUSTOM;
            this.startingRelicIcon.trim = false;
            node.on(Node.EventType.MOUSE_ENTER, () => this.showStartingTooltip(true));
            node.on(Node.EventType.MOUSE_LEAVE, () => this.showStartingTooltip(false));
            node.on(Node.EventType.TOUCH_START, () => this.showStartingTooltip(!this.startingTooltipOpen));
            node.on('control-key-focus', (focused: boolean) => this.showStartingTooltip(focused));
        }
        showStartingRelic(this.startingRelicIcon, relic.id);
        this.startingRelicIcon.node.active = true;
    }

    private showStartingTooltip(active: boolean): void {
        if (!this.startingRelicIcon || !this.startingRelic) return;
        this.startingTooltipOpen = active;
        dispatchCardTooltip(this.startingRelicIcon.node, {
            anchor: this.startingRelicIcon.node,
            entries: active ? [{ kind: 'detail', title: this.startingRelic.name, meta: '职业遗物', body: this.startingRelic.effect }] : [],
            immediate: true,
            active,
        });
    }

    onDisable(): void {
        if (this.startingTooltipOpen) this.showStartingTooltip(false);
    }
}
