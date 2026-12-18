import { _decorator, Component, Label, Node } from 'cc';
import { atGateCamp, RELIC_SLOT_COUNT, campRelic, stockedCampRelics, type CampRelicId } from '../../core/content/GateCamp';
import type { GameReadModel } from '../../core/GameReadModel';
import { ENTRY_TIER_IDS, ENTRY_TIERS, EntryTierId } from '../../core/content/EntryTiers';
import { ButtonAction } from './ButtonAction';
import { phrases } from '../../core/content/GameText';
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
    refresh(game: GameReadModel, selection: EntryTierId, selectedRelic?: CampRelicId): void {
        this.choices.forEach((button, index) => {
            const tier = ENTRY_TIERS[ENTRY_TIER_IDS[index]];
            button.actionId = 'entry-tier-' + tier.id;
            const price =
                game.supplies < tier.cost
                    ? say('missing', tier.cost - game.supplies)
                    : say('price', tier.cost);
            button.setText(say('tier', tier.name, price, tier.stamina));
            button.setEnabled(game.supplies >= tier.cost);
            button.setVariant(tier.id === selection ? 'primary' : 'secondary');
        });
        const tier = ENTRY_TIERS[selection];
        if (this.summary) this.summary.string = say('supplies', game.supplies);
        if (this.detail)
            this.detail.string = say('summary', tier.name, tier.cost, Math.max(0, game.supplies - tier.cost), tier.stamina);
        this.confirm?.setText(say('start', tier.cost), tier.cost);
        this.confirm?.setEnabled(game.supplies >= tier.cost);
        this.refreshRelics(game, selectedRelic);
    }

    private refreshRelics(game: GameReadModel, selectedRelic?: CampRelicId): void {
        if (!this.relicLoadout) return;
        const show = atGateCamp(game);
        this.relicLoadout.active = show;
        this.confirm?.node.setPosition(0, show ? -274 : -140);
        this.close?.node.setPosition(0, show ? -345 : -216);
        if (!show) return;
        const stocked = stockedCampRelics(game.storedRelics);
        const relic = campRelic(selectedRelic);
        this.relicSlot!.string = say('relicSlot', relic ? 1 : 0, RELIC_SLOT_COUNT);
        this.relicEffect!.string = relic?.effect ?? (stocked.length ? '' : say('noRelics'));
        this.relicChoices.forEach((button, index) => {
            const item = stocked[index - 1];
            button.node.active = index === 0 || !!item;
            if (!button.node.active) return;
            button.node.setPosition((index - stocked.length / 2) * 260, -110);
            button.payload = item?.id ?? '';
            button.setText(item ? `${item.name}  ×${game.storedRelics?.[item.id]}` : say('none'));
            button.setVariant(item?.id === selectedRelic ? 'primary' : 'secondary');
        });
    }
}
