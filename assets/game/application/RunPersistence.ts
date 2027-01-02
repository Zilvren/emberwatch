import type { GameContent } from '../core/content/ContentRegistry';
import type { GameState } from '../core/state/GameState';
export type SaveIndicator = 'normal' | 'warning' | 'danger' | 'unsaved';
export interface SaveLoad {
    state: GameState | null;
    recovered: boolean;
    warning: string;
}
/** The title gets a summary, never the mutable state or a storage key. */
export const SLOT_IDS = [1, 2, 3] as const;
export type SlotId = (typeof SLOT_IDS)[number];
export interface JourneySlot {
    id: SlotId;
    warning: string;
    progress: (Pick<GameState, 'day' | 'phase' | 'profession'> & {
        savedAt: number;
        recovered: boolean;
    }) | null;
}
export type JourneyAction = 'continue' | 'create' | 'replace';
/** Application port; storage and engine adapters are composed outside the session. */
export interface RunPersistence {
    readonly content: GameContent;
    readonly status: string;
    readonly indicator?: SaveIndicator;
    readonly warning: string;
    load(): SaveLoad;
    save(state: GameState, checkpoint?: boolean): void;
    allowNewGame(): void;
}
