import { pageSizes } from './PageSettings';
import chapter from '../../../config/gameplay/chapter.json';
import { ButtonAction } from './ButtonAction';
import type { Node } from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import type { UiState } from './UiState';
import type { PopupKey } from './ViewBindings';
import { popupKey, POPUP_KEYS } from './ViewBindings';
import type { NativeViewWriter } from './NativeViewWriter';
import type { ButtonVariant } from './ButtonStyle';
import { InventoryGrid } from '../cards/InventoryGrid';
import { InventoryRowPresentation } from '../cards/InventoryRowPresentation';
import { RouteMap } from '../map/RouteMap';
import { EntrySelection } from './EntrySelection';
import { RecipePanel } from './RecipePanel';
import { CampStationPanel } from './CampStationPanel';
import { BattlePilePanel } from '../cards/BattlePilePanel';
import { SupplyBagPanel } from '../cards/SupplyBagPanel';
import { isCardPile } from '../cards/BattlePileModel';
import { isSuitScenario } from '../../core/content/SuitExpedition';
import { phrases } from '../InterfaceText';
const say = phrases('PopupPresenter');
/** Overlay projection only; input decisions are owned by UiActionRouter. */
export class PopupPresenter {
    constructor(
        private readonly game: GameReadModel,
        private readonly ui: UiState,
        private readonly popups: Record<PopupKey, Node>,
        private readonly view: NativeViewWriter,
        private readonly synthesisView: () => { blocked: string; canUndo: boolean },
        private readonly isMuted: () => boolean = () => false
    ) {}
    render(): void {
        const g = this.game;
        const key = popupKey(this.ui.overlay);
        for (const id of POPUP_KEYS) this.popups[id].active = id === key;
        if (key === 'settings') this.view.button(this.popups.settings, 'audio', this.isMuted() ? say('muted') : say('sound'));
        if (key === 'battle-pile' && isCardPile(this.ui.overlay))
            this.popups[key].getComponentInChildren(BattlePilePanel)?.render(g, this.ui.overlay, this.ui.pilePage, this.ui.pileSelection);
        if (key === 'supply-bag') this.popups[key].getComponentInChildren(SupplyBagPanel)!.render(g, this.ui);
        if (key === 'camp-station' && this.ui.overlay === 'camp-talk') {
            const sheet = this.popups[key].getComponentInChildren(CampStationPanel)!;
            sheet.render(this.ui.campTopic);
        }
        if (key === 'inventory') {
            const popup = this.popups.inventory,
                max = Math.max(0, Math.ceil(g.cards.length / pageSizes.inventory) - 1);
            this.ui.page = Math.max(0, Math.min(this.ui.page, max));
            this.view.text(popup, {
                'bag/text1': say('deck', g.usableCards.length),
                'bag/text20': `${this.ui.page + 1} / ${max + 1}`,
                'bag/text21': say('help'),
            });
            const grid = popup.getComponent(InventoryGrid);
            if (grid) grid.refresh(g, this.ui);
            else
                popup
                    .getComponentsInChildren(InventoryRowPresentation)
                    .forEach((row, i) => row.refresh(i < pageSizes.inventory ? g.cards[this.ui.page * pageSizes.inventory + i] : undefined, g));
            this.view.button(popup, 'bag-prev', undefined, this.ui.page > 0);
            this.view.button(popup, 'bag-next', undefined, this.ui.page < max);
            for (const action of popup.getComponentsInChildren(ButtonAction))
                if (action.actionId === 'discard-supply')
                    action.node.active = false;
        }
        if (key === 'map') this.popups.map?.getComponentInChildren(RouteMap)?.refresh(g, true);
        if (key === 'recipes') {
            const { blocked, canUndo } = this.synthesisView();
            this.popups.recipes.getComponentInChildren(RecipePanel)?.refresh(g, this.ui.recipes, blocked, canUndo);
        }
        if (key === 'entry')
            this.popups.entry
                ?.getComponentInChildren(EntrySelection)
                ?.refresh(g, this.ui.entryRelics, this.ui.selectedProfession, this.ui.confirmSlot);
        if (key === 'help')
            this.view.text(this.popups.help, {
                'modal/text1':
                    isSuitScenario(g.scenario) && g.profession!=='warrior' ? say('fourSuitHelp') : say('inventoryHint'),
            });
        if (key === 'confirmation') {
            const c = g.cards.find((c) => c.id === this.ui.discardId);
            let title = '',
                body = '',
                confirm = say('confirm'),
                cancel = say('cancel'),
                variant: ButtonVariant = 'primary';
            if (this.ui.overlay === 'restart') {
                title = say('restartTitle', chapter.initialDay);
                body =
                    say('restartBody') +
                    (g.campSkills?.length ? say('clearSkills') : '');
                confirm = say('restart');
                variant = 'danger';
            } else if (this.ui.overlay === 'discard') {
                title = say('discardTitle', c ? this.game.content.cards[c.kind].name : say('card'));
                body = say('discardBody');
                confirm = say('discard');
                variant = 'danger';
            } else if (this.ui.overlay === 'reward-leave') {
                const r = g.rewards!,
                    pending = [
                        !r.supplyTaken && r.supplies > 0 ? say('supplies', r.supplies) : '',
                        !r.cardTaken && r.cards.length ? say('choice', [r.cards, r.nextCards].filter(offer=>offer?.length).length) : '',
                    ].filter(Boolean);
                title = say('forfeitTitle');
                body = say('forfeitBody', pending.join('、'));
                confirm = say('forfeit');
                cancel = say('returnClaim');
                variant = 'danger';
            }
            this.view.text(this.popups.confirmation, { 'modal/text0': title, 'modal/text1': body });
            this.view.button(
                this.popups.confirmation,
                'modal-confirm',
                confirm,
                undefined,
                variant
            );
            this.view.button(this.popups.confirmation, 'modal-cancel', cancel);
        }
    }
}
