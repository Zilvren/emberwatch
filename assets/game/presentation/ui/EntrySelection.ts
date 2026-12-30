import { _decorator, Component, Label, Node, Sprite, UITransform } from 'cc';
import {
    atGateCamp,
    RELIC_SLOT_COUNT,
    campRelic,
    stockedCampRelics,
    type CampRelicId,
} from '../../core/content/GateCamp';
import type { GameReadModel } from '../../core/GameReadModel';
import { startingRelicsForScenario, type StartingRelic } from '../../core/content/StartingRelics';
import { DEFAULT_PROFESSION, type Profession } from '../../core/content/Professions';
import {
    type EntryTier,
    ENTRY_TIER_IDS,
    ENTRY_TIERS,
    EntryTierId,
} from '../../core/content/EntryTiers';
import { isSuitScenario, expeditionStamina, SUIT_BALANCE } from '../../core/content/SuitExpedition';
import { ButtonAction } from './ButtonAction';
import { startingRelicFrame } from './StartingRelicArt';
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

    private budget(tier: EntryTier, compact = false): string {
        const stamina = expeditionStamina(tier.id, true);
        if (tier.id !== 'low') return compact ? String(stamina) : say('budget', stamina);
        const { lowEntryBonus, lowBonusInterval } = SUIT_BALANCE;
        if (lowBonusInterval === 1) return say('budget', stamina + lowEntryBonus);
        if (lowBonusInterval === 2) return say('alternating', stamina + lowEntryBonus, stamina);
        return say('cycleBudget', stamina, lowBonusInterval, lowEntryBonus);
    }

    refresh(game: GameReadModel, selection: EntryTierId, selectedRelic?: CampRelicId,
            profession: Profession = game.profession ?? DEFAULT_PROFESSION): void {
        const suits = isSuitScenario(game.scenario);
        this.choices.forEach((button, index) => {
            const tier = ENTRY_TIERS[ENTRY_TIER_IDS[index]];
            button.actionId = 'entry-tier-' + tier.id;
            const price =
                game.supplies < tier.cost
                    ? say('missing', tier.cost - game.supplies)
                    : say('price', tier.cost);
            if (suits && button.caption) {
                const fee = tier.cost ? price : say('suitFree');
                button.setText(say('suitTier', tier.name, fee, this.budget(tier)));
            } else button.setText(say('tier', tier.name, price, tier.stamina));
            button.setEnabled(game.supplies >= tier.cost);
            button.setVariant(tier.id === selection ? 'primary' : 'secondary');
        });
        const tier = ENTRY_TIERS[selection];
        if (!suits) {
            if (this.summary) this.summary.string = say('supplies', game.supplies);
            if (this.detail) this.detail.string = say('summary', tier.name, tier.cost,
                Math.max(0, game.supplies - tier.cost), tier.stamina);
        }
        this.confirm?.setText(tier.cost ? say('start', tier.cost) : say('suitFree'), tier.cost);
        this.confirm?.setEnabled(game.supplies >= tier.cost);
        const starting = startingRelicsForScenario(game.scenario, profession);
        this.refreshRelics(game, starting, selectedRelic);
        if (suits) {
            this.folio.refresh({
                game, profession, selection, relic: selectedRelic, icon: this.startingRelicIcon,
                startingName: starting[0]?.name,
                budgets: ENTRY_TIER_IDS.map(id => this.budget(ENTRY_TIERS[id], true)),
            });
        }
    }

    private refreshRelics(game: GameReadModel, starting: readonly StartingRelic[], selectedRelic?: CampRelicId): void {
        if (!this.relicLoadout) return;
        const show = atGateCamp(game);
        this.relicLoadout.active = show;
        this.confirm?.node.setPosition(0, show ? -274 : -140);
        this.close?.node.setPosition(0, show ? -345 : -216);
        if (!show) return;
        const stocked = stockedCampRelics(game.storedRelics);
        const relic = campRelic(selectedRelic);
        this.refreshStartingRelic(starting[0]);
        this.relicSlot!.string = starting.length
            ? say('startingRelicSlot', starting.map(item => item.name).join('、'), relic ? 1 : 0, RELIC_SLOT_COUNT)
            : say('relicSlot', relic ? 1 : 0, RELIC_SLOT_COUNT);
        const empty = isSuitScenario(game.scenario) && stocked.length === 0;
        const note = this.relicLoadout.getChildByName('RelicCost');
        if (note) note.active = !empty;
        this.relicEffect?.node.setPosition(0, empty ? -106 : -164);
        const emptyMessage = starting.length ? say('noCarriedRelics') : say('noRelics');
        this.relicEffect!.string = relic?.effect ?? (stocked.length ? '' : emptyMessage);
        this.relicChoices.forEach((button, index) => {
            const item = stocked[index - 1];
            button.node.active = !empty && (index === 0 || !!item);
            if (!button.node.active) return;
            button.node.setPosition((index - stocked.length / 2) * 260, -110);
            button.payload = item?.id ?? '';
            button.setText(item ? `${item.name}  ×${game.storedRelics?.[item.id]}` : say('none'));
            button.setVariant(item?.id === selectedRelic ? 'primary' : 'secondary');
        });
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
        this.startingRelicIcon.spriteFrame = startingRelicFrame(relic.id);
        this.startingRelicIcon.node.active = !!this.startingRelicIcon.spriteFrame;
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
