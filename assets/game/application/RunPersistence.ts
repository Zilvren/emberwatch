import type { GameContent } from '../core/content/ContentRegistry';
import type { GameState } from '../core/state/GameState';
export type SaveIndicator = 'normal' | 'warning' | 'danger' | 'unsaved';
export interface SaveLoad {
    state: GameState | null;
    recovered: boolean;
    warning: string;
}
/** Application port; storage and engine adapters are composed outside the session. */
export interface RunPersistence {
    readonly content: GameContent;
    readonly status: string;
    readonly indicator?: SaveIndicator;
    readonly warning: string;
    load(): SaveLoad;
    save(state: GameState): void;
    allowNewGame(): void;
}
