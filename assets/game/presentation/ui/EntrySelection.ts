import { _decorator, Component, Label, Node, UITransform } from 'cc';
import {
    atGateCamp,
    RELIC_SLOT_COUNT,
    campRelic,
    stockedCampRelics,
    type CampRelicId,
} from '../../core/content/GateCamp';
import type { GameReadModel } from '../../core/GameReadModel';
import {
    type EntryTier,
    ENTRY_TIER_IDS,
    ENTRY_TIERS,
    EntryTierId,
} from '../../core/content/EntryTiers';
import { isSuitScenario, expeditionStamina, SUIT_BALANCE } from '../../core/content/SuitExpedition';
import { place } from './CampRoomLayout';
import { ButtonPresentation } from './ButtonPresentation';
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
    private width = 1440;
    private height = 900;
    private suits = false;

    fitWindow(width: number, height: number): void {
        this.width = width;
        this.height = height;
        if (this.suits) this.arrange();
    }
    private arrange(): void {
        const { width, height } = this;
        const compact = width / height < 1.12;
        const scale = compact
            ? Math.min(width / 614, height / 1100)
            : Math.min(width / 1140, height / 846);
        this.node.setScale(scale, scale, 1);
        const item = (name: string) => this.node.getChildByName(name)!;
        item('EntryBackdrop')
            .getComponent(UITransform)!
            .setContentSize(width / scale, height / scale);
        const title = item('EntryTitle');
        const titleText = title.getComponent(Label)!;
        titleText.fontFamily = '"Noto Serif SC", "STSong", "SimSun", serif';
        titleText.string = '四面骰 · 进入迷宫';
        titleText.fontSize = compact ? 36 : 33;
        place(title, 0, compact ? 453 : 305, compact ? 520 : 1050, 56);
        place(this.summary!.node, 0, compact ? 399 : 259, compact ? 571 : 1100, 44);
        this.summary!.fontSize = compact ? 23 : 20;
        place(this.detail!.node, 0, compact ? -6 : 35, compact ? 547 : 1100, compact ? 84 : 74);
        this.detail!.enableWrapText = true;
        this.detail!.fontSize = compact ? 23 : 20;
        this.detail!.lineHeight = compact ? 31 : 26;
        const move = (b: ButtonAction, x: number, y: number, w: number, h: number) => {
            b.node.setPosition(x, y);
            b.getComponent(ButtonPresentation)?.resize(w, h);
        };
        this.choices.forEach((b, i) => {
            const x = compact ? ((i % 2) - 0.5) * 286 : (i - 1.5) * 260;
            const y = compact ? 280 - 156 * Math.floor(i / 2) : 149;
            move(b, x, y, compact ? 266 : 230, compact ? 140 : 130);
            if (b.caption) {
                b.caption.fontSize = compact ? 23 : 21;
                b.caption.node.getComponent(UITransform)!.setContentSize(compact ? 243 : 211, 119);
            }
        });
        const count = this.relicChoices.filter((b) => b.node.active).length;
        const divider = this.relicLoadout!.getChildByName('RelicDivider')!;
        place(divider, 0, compact ? -71 : -20, compact ? 555 : 1010, 1);
        place(this.relicSlot!.node, 0, compact ? -111 : -49, 540, 38);
        if (compact) {
            this.relicChoices.forEach((b, i) => {
                if (!b.node.active) return;
                const row = Math.floor(i / 2),
                    columns = Math.min(count - row * 2, 2);
                move(b, ((i % 2) - (columns - 1) / 2) * 285, -176 - row * 69, 265, 60);
            });
            place(this.relicEffect!.node, 0, count > 2 ? -308 : count ? -259 : -175, 546, 77);
            this.relicEffect!.enableWrapText = true;
            this.relicEffect!.lineHeight = 27;
            place(this.relicLoadout!.getChildByName('RelicCost')!, 0, -356, 550, 35);
            move(this.confirm!, 0, -432, 446, 72);
            move(this.close!, 0, -512, 106, 60);
        } else {
            this.relicChoices.forEach((b, i) =>
                move(b, (i - (count - 1) / 2) * 260, -110, 230, 54)
            );
            place(this.relicEffect!.node, 0, count ? -164 : -114, 1000, 40);
            place(this.relicLoadout!.getChildByName('RelicCost')!, 0, -203, 1000, 32);
            move(this.confirm!, 0, count ? -274 : -216, 420, 58);
            move(this.close!, 0, count ? -345 : -301, 86, 44);
        }
    }
    private budget(tier: EntryTier): string {
        const stamina = expeditionStamina(tier.id, true);
        if (tier.id !== 'low') return say('budget', stamina);
        const { lowEntryBonus, lowBonusInterval } = SUIT_BALANCE;
        if (lowBonusInterval === 1) return say('budget', stamina + lowEntryBonus);
        if (lowBonusInterval === 2) return say('alternating', stamina + lowEntryBonus, stamina);
        return say('cycleBudget', stamina, lowBonusInterval, lowEntryBonus);
    }

    refresh(game: GameReadModel, selection: EntryTierId, selectedRelic?: CampRelicId): void {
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
                const label = button.caption;
                label.fontFamily = '"Noto Serif SC", "STSong", "SimSun", serif';
                label.fontSize = tier.id === 'low' ? 18 : 21;
                label.lineHeight = 33;
                label.enableWrapText = false;
                label.node.getComponent(UITransform)!.setContentSize(212, 112);
            } else button.setText(say('tier', tier.name, price, tier.stamina));
            button.setEnabled(game.supplies >= tier.cost);
            button.setVariant(tier.id === selection ? 'primary' : 'secondary');
        });
        const tier = ENTRY_TIERS[selection];
        if (this.summary) this.summary.string = say('supplies', game.supplies);
        if (this.detail) {
            const left = Math.max(0, game.supplies - tier.cost);
            this.detail.string = suits
                ? left === 0 && game.supplies < tier.cost
                    ? say('missing', tier.cost - game.supplies)
                    : say('suitPrice', tier.cost, left, this.budget(tier))
                : say('summary', tier.name, tier.cost, left, tier.stamina);
        }
        this.confirm?.setText(tier.cost ? say('start', tier.cost) : say('suitFree'), tier.cost);
        this.confirm?.setEnabled(game.supplies >= tier.cost);
        this.refreshRelics(game, selectedRelic);
        this.suits = suits;
        if (suits) this.arrange();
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
        const empty = isSuitScenario(game.scenario) && stocked.length === 0;
        const note = this.relicLoadout.getChildByName('RelicCost');
        if (note) note.active = !empty;
        this.relicEffect?.node.setPosition(0, empty ? -106 : -164);
        this.relicEffect!.string = relic?.effect ?? (stocked.length ? '' : say('noRelics'));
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
}
