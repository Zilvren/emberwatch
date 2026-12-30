import chapter from '../../../config/gameplay/chapter.json';
import type { Node } from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import type { SceneBindings } from './GameView';
import type { UiState } from './UiState';
import type { PopupKey } from './ViewBindings';
import { popupKey, POPUP_KEYS } from './ViewBindings';
import type { NativeViewWriter } from './NativeViewWriter';
import type { ButtonVariant } from './ButtonStyle';
import { InventoryGrid } from '../cards/InventoryGrid';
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
    render(scene:SceneBindings, room?:Node): void {
        const g = this.game;
        const key = popupKey(this.ui.overlay);
        for (const id of POPUP_KEYS) this.popups[id].active = id === key;
        if (key === 'settings') this.view.button(this.popups.settings, 'audio', this.isMuted() ? say('muted') : say('sound'));
        if (key === 'battle-pile' && isCardPile(this.ui.overlay))
            this.popups[key].getComponentInChildren(BattlePilePanel)?.render(g, this.ui.overlay, this.ui.pileSelection,scene,room);
        if (key === 'supply-bag') this.popups[key].getComponentInChildren(SupplyBagPanel)!.render(g, this.ui);
        if (key === 'camp-station' && this.ui.overlay === 'camp-talk') {
            const sheet = this.popups[key].getComponentInChildren(CampStationPanel)!;
            sheet.render(this.ui.campTopic);
        }
        if (key === 'inventory')
            this.popups.inventory.getComponent(InventoryGrid)!.refresh(g,this.ui,scene,room);
        if (key === 'map') this.popups.map?.getComponentInChildren(RouteMap)?.refresh(g, true);
        if (key === 'recipes') {
            const { blocked, canUndo } = this.synthesisView();
            this.popups.recipes.getComponent(RecipePanel)?.refresh(g, this.ui.recipes, blocked, canUndo);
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
            }
            this.view.text(this.popups.confirmation, { 'modal/text0': title, 'modal/text1': body });
            this.view.button(
                this.popups.confirmation,
                'modal-confirm',
                confirm,
                undefined,
                variant
            );
            this.view.button(this.popups.confirmation, 'modal-cancel', say('cancel'));
        }
    }
}
