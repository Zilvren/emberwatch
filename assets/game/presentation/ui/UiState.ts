import { initialRecipeBrowse, RecipeBrowseState } from './RecipePanelModel';
import type { CampPage, WarehouseTab } from './CampViewModel';
import { CAMP_RELICS, type CampRelicId } from '../../core/content/GateCamp';
import { DEFAULT_PROFESSION, type Profession } from '../../core/content/Professions';
import type { BattlePile } from '../cards/BattlePileModel';
import type { BagFilter, BagSort } from '../cards/InventoryViewModel';

export type Overlay =
    | 'bag'
    | 'help'
    | 'restart'
    | 'discard'
    | 'map'
    | 'entry'
    | 'recipes'
    | 'settings'
    | 'supply-bag'
    | BattlePile
    | 'camp-talk'
    | null;
export interface UiState {
    overlay: Overlay;
    selectedCard: string;
    selectedGateEdgeId: string;
    selectedChestRelic: string;
    discardId: string;
    discardReturn: 'bag' | 'supply-bag' | null;
    page: number;
    bagFilter: BagFilter;
    bagSort: BagSort;
    deckEdit: boolean;
    inspectedCard: string;
    bagReader: boolean;
    bagDetails: boolean;
    cardReaderOpen: boolean;
    cardReaderDetails: boolean;
    rewardSelection: number;
    rewardCollapsed: boolean;
    rewardPicker: boolean;
    rewardContext: string;
    entryTier: 'emergency' | 'low' | 'standard' | 'high';
    entryRelic: CampRelicId | undefined;
    campPage: CampPage | null;
    classRelicOpen: boolean;
    selectedProfession: Profession;
    stockPage: number;
    warehouseTab: WarehouseTab;
    warehouseKind: string;
    campSkill: string | null;
    shopRelic: CampRelicId;
    campTopic: number;
    settingsReturn: boolean;
    pileSelection: number;
    recipes: RecipeBrowseState;
    busy: boolean;
    reduced: boolean;
}
export function initialUiState(): UiState {
    return {
        overlay: null,
        selectedCard: '',
        selectedGateEdgeId: '',
        selectedChestRelic: '',
        discardId: '',
        discardReturn: null,
        page: 0,
        bagFilter: 'all',
        bagSort: 'original',
        deckEdit: false,
        inspectedCard: '',
        bagReader: false,
        bagDetails: false,
        cardReaderOpen: false,
        cardReaderDetails: false,
        rewardSelection: -1,
        rewardCollapsed: false,
        rewardPicker: false,
        rewardContext: '',
        entryTier: 'standard',
        entryRelic: undefined,
        campPage: null,
        classRelicOpen: false,
        selectedProfession: DEFAULT_PROFESSION,
        stockPage: 0,
        warehouseTab: 'supplies',
        warehouseKind: '',
        campSkill: null,
        shopRelic: CAMP_RELICS[0].id,
        campTopic: 0,
        settingsReturn: false,
        pileSelection: -1,
        recipes: initialRecipeBrowse(),
        busy: false,
        reduced: false,
    };
}
