import { phrases } from '../core/content/GameText';
import { createGameContent } from '../core/content/ContentRegistry';
import type { GameState } from '../core/state/GameState';
import { IncompatibleSave, RunSaveCodec } from './RunSaveCodec';
import type { RunPersistence, SaveIndicator, SaveLoad } from '../application/RunPersistence';
const say = phrases('SaveRepository');
export type { SaveLoad } from '../application/RunPersistence';
export interface SaveStorage {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
    removeItem?(key: string): void;
}

/** Platform adapter. Storage writes are atomic per key; the previous valid save is retained. */
export class SaveRepository implements RunPersistence {
    readonly content = createGameContent();
    private readonly codec = new RunSaveCodec(this.content);
    // Back up the previous bytes only if validated. Avoid re-parsing the last successful write.
    private verifiedPrimary: string | null = null;
    private blocked = false;
    status = say('auto');
    indicator: SaveIndicator = 'normal';
    warning = '';
    constructor(
        private readonly storage: SaveStorage,
        readonly key = 'the-end.run.v1'
    ) {}
    load(): SaveLoad {
        const result: SaveLoad = { state: null, recovered: false, warning: '' };
        try {
            const primary = this.storage.getItem(this.key);
            if (primary !== null) {
                try {
                    result.state = this.codec.decode(primary);
                    this.verifiedPrimary = primary;
                    this.status = say('loaded');
                    this.indicator = 'normal';
                    return result;
                } catch (error) {
                    if (error instanceof IncompatibleSave) throw error;
                }
            }
            const backup = this.storage.getItem(this.key + '.backup');
            if (backup !== null) {
                result.state = this.codec.decode(backup);
                result.recovered = true;
                this.status = say('restored');
                this.indicator = 'warning';
                result.warning = say('recovered');
                this.warning = result.warning;
                return result;
            }
            if (primary !== null)
                throw new Error(say('corrupt'));
        } catch (error) {
            this.blocked = true;
            this.status = say('preserved');
            this.indicator = 'danger';
            result.warning = String(error instanceof Error ? error.message : error);
            this.warning = result.warning;
        }
        return result;
    }
    allowNewGame(): void {
        this.blocked = false;
        this.warning = '';
    }
    save(state: GameState): void {
        if (this.blocked) return;
        try {
            const encoded = this.codec.encode(state, new Date().toISOString());
            const previous = this.storage.getItem(this.key);
            if (previous !== null) {
                let valid = false;
                try {
                    if (previous !== this.verifiedPrimary) this.codec.decode(previous);
                    valid = true;
                } catch {
                    /* Never replace a valid backup with corrupt data. */
                }
                if (valid) this.storage.setItem(this.key + '.backup', previous);
            }
            this.storage.setItem(this.key, encoded);
            this.verifiedPrimary = encoded;
            this.status = say('saved');
            this.indicator = 'normal';
            this.warning = '';
        } catch (error) {
            this.status = say('failed');
            this.indicator = 'danger';
            this.warning = say('reason', error instanceof Error ? error.message : String(error));
        }
    }
}
