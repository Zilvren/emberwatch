import type { GameReadModel } from '../core/GameReadModel';
import type { SupplySort } from '../core/queries/SupplySlots';
import { ActionResult, type OwnedCard, SurvivalGame } from '../core/SurvivalGame';
import {
    Route,
    GameScenario,
    FOUR_SUIT_SCENARIO,
    scenarioSnapshot,
} from '../core/content/GameScenario';
import { EntryTierId } from '../core/content/EntryTiers';
import type { Profession } from '../core/content/Professions';
import type { PlayableEnemyId } from '../core/content/LabyrinthEnemies';
import type { CampRelicId } from '../core/content/GateCamp';
import type { RunPersistence } from './RunPersistence';
import type { GameContent } from '../core/content/ContentRegistry';
import { phrases } from '../core/content/GameText';
const say = phrases('GameSession');
export type GameCommand =
    | { type: 'end-turn' }
    | { type: 'wager' }
    | { type: 'finish-rewards' }
    | { type: 'open-scavenge-pack' }
    | { type: 'switch-room-reward' }
    | { type: 'finish-rest' }
    | { type: 'rest' }
    | { type: 'campfire'; action: 'upgrade'; id: string }
    | { type: 'retry' }
    | { type: 'challenge-boss' }
    | { type: 'redeem-supplies' }
    | { type: 'open-recipes' }
    | { type: 'close-recipes' }
    | { type: 'undo-synthesis' }
    | { type: 'new-game' }
    | { type: 'start'; tier?: EntryTierId; relic?: CampRelicId; relics?: readonly CampRelicId[]; profession?: Profession }
    | { type: 'lock-relic-shop'; locked: boolean }
    | { type: 'unlock-relic-slot'; slot: number }
    | { type: 'preview-enemy'; enemy: PlayableEnemyId; partner?: string }
    | { type: 'enter-node'; id?: string }
    | { type: 'breach-gate'; edgeId: string }
    | { type: 'choose-relic'; id: string }
    | { type: 'choose-route'; route: Route }
    | { type: 'choose-map-exit'; destination: 'continue' | 'camp' }
    | { type: 'play-card'; id: string; target?: number }
    | { type: 'cancel-suit-play' }
    | { type: 'enemy-action'; slot: number; turn: number }
    | { type: 'discard-card'; id: string }
    | { type: 'move-supply'; id: string; to: OwnedCard['zone'] }
    | { type: 'place-supply'; id: string; to: OwnedCard['zone']; slot: number }
    | { type: 'sort-supplies'; order: SupplySort }
    | { type: 'redeem-supply'; kind: string; foil?: boolean }
    | { type: 'buy-camp-relic'; id: string }
    | { type: 'learn-camp-skill'; id: string }
    | { type: 'discover'; kind: string | null; position?: number }
    | { type: 'resolve-combat-choice'; id: string | null }
    | { type: 'synthesize'; recipeId: string };

/** Application flow: commands -> pure rules -> persistence. No engine or UI dependencies. */
export class GameSession {
    private readonly game: SurvivalGame;
    readonly restored: boolean;
    readonly startupMessage: string;
    private recipesOpen = false;
    get view(): GameReadModel {
        return this.game;
    }
    constructor(
        seed?: number,
        private readonly saves?: RunPersistence,
        private readonly defaultScenario: GameScenario = FOUR_SUIT_SCENARIO,
        private readonly mapSynthesisUnlocked = false,
        unsavedContent?: GameContent,
        initial: 'restore' | 'new' = 'restore'
    ) {
        this.defaultScenario = scenarioSnapshot(defaultScenario);
        const loaded = initial === 'restore' ? saves?.load() : undefined;
        this.game = loaded?.state
            ? SurvivalGame.fromState(loaded.state, saves?.content)
            : new SurvivalGame(
                  seed ?? Math.floor(Math.random() * 0xffffffff),
                  this.defaultScenario,
                  saves ? saves.content : unsavedContent
              );
        this.restored = !!loaded?.state;
        if (loaded?.state && this.game.revision !== loaded.state.revision)
            saves?.save(this.game.exportState());
        this.startupMessage = loaded?.warning || (this.restored ? say('continued') : '');
    }
    get saveStatus(): string {
        return this.saves?.status ?? say('debug');
    }
    get saveIndicator() {
        return this.saves ? this.saves.indicator : 'unsaved' as const;
    }
    get saveWarning(): string {
        return this.saves?.warning ?? '';
    }
    /** Commit the starting camp or retry a failed autosave before leaving play. */
    checkpoint(): boolean {
        if (!this.saves) return false;
        this.saves.save(this.game.exportState(), true);
        return this.saves.indicator === 'normal';
    }
    get synthesisBlocked(): string {
        return this.game.synthesis.blocked(this.mapSynthesisUnlocked);
    }
    get canUndoSynthesis(): boolean {
        return this.recipesOpen && !this.synthesisBlocked && this.game.synthesis.canUndo;
    }
    execute(command: GameCommand): ActionResult {
        const g = this.game,
            revision = g.revision;
        if (g.extractionMap?.relicOffer && command.type !== 'choose-relic')
            return {ok:false, message:say('chooseRelic')};
        if (command.type === 'open-recipes') {
            if (!g.content.catalog.recipes.length) return { ok: false, message: say('blockedRecipes') };
            if (['rest', 'map', 'battle', 'rewards'].indexOf(g.phase) < 0)
                return { ok: false, message: say('blockedRecipes') };
            this.recipesOpen = true;
            return { ok: true, message: '' };
        }
        if (command.type === 'close-recipes') {
            this.recipesOpen = false;
            g.synthesis.close();
            return { ok: true, message: '' };
        }
        const synthesis = command.type === 'synthesize' || command.type === 'undo-synthesis';
        if (synthesis !== this.recipesOpen)
            return { ok: false, message: synthesis ? say('needRecipes') : say('closeRecipes') };
        let result: ActionResult;
        switch (command.type) {
            case 'synthesize':
                result = g.synthesis.craft(command.recipeId, this.mapSynthesisUnlocked);
                break;
            case 'undo-synthesis':
                result = g.synthesis.undo(this.mapSynthesisUnlocked);
                break;
            case 'start':
                result = g.start(command.tier, command.relics ?? command.relic, command.profession);
                break;
            case 'lock-relic-shop':
                result = g.setShopLock(command.locked);
                break;
            case 'unlock-relic-slot':
                result = g.unlockRelicSlot(command.slot);
                break;
            case 'preview-enemy':
                if (this.saves) return { ok: false, message: '遭遇预览不能写入正式存档。' };
                result = g.startPreviewEncounter(command.enemy, command.partner);
                break;
            case 'choose-route':
                result = g.chooseRoute(command.route);
                break;
            case 'choose-map-exit':
                result = g.chooseMapExit(command.destination);
                break;
            case 'enter-node':
                result = g.enterNode(command.id);
                break;
            case 'breach-gate':
                result = g.breachGate(command.edgeId);
                break;
            case 'choose-relic':
                result = g.chooseRelic(command.id);
                break;
            case 'challenge-boss':
                result = g.challengeBoss();
                break;
            case 'play-card':
                result = g.play(command.id, command.target);
                break;
            case 'cancel-suit-play':
                result = g.cancelSuitPlay();
                break;
            case 'enemy-action':
                result = g.endTurn(command.slot, command.turn);
                break;
            case 'end-turn':
                result = g.endTurn();
                break;
            case 'wager':
                result = g.wager();
                break;
            case 'open-scavenge-pack':
                result = g.openScavengePack();
                break;
            case 'discover':
                result = g.discover(command.kind, command.position);
                break;
            case 'switch-room-reward':
                result = g.switchRoomReward();
                break;
            case 'resolve-combat-choice':
                result = g.resolveCombatChoice(command.id);
                break;
            case 'finish-rewards':
                result = g.finishRewards();
                break;
            case 'discard-card':
                result = g.discardCard(command.id);
                break;
            case 'move-supply':
                result = g.moveSupply(command.id, command.to);
                break;
            case 'place-supply':
                result = g.placeSupply(command.id, command.to, command.slot);
                break;
            case 'sort-supplies':
                result = g.sortSupplies(command.order);
                break;
            case 'campfire':
                result = g.useCampfire(command.action, command.id);
                break;
            case 'finish-rest':
                result = g.finishRest();
                break;
            case 'rest':
                result = g.rest();
                break;
            case 'retry':
                result = g.retry();
                break;
            case 'redeem-supplies':
                result = g.redeemAllSupplies();
                break;
            case 'redeem-supply':
                result = g.redeemSupply(command.kind, command.foil);
                break;
            case 'buy-camp-relic':
                result = g.buyCampRelic(command.id);
                break;
            case 'learn-camp-skill':
                result = g.learnCampSkill(command.id);
                break;
            case 'new-game':
                g.reset(this.defaultScenario);
                this.saves?.allowNewGame();
                result = { ok: true, message: say('newRun') };
                break;
            default:
                return unknownCommand(command);
        }
        if (g.revision !== revision) this.saves?.save(g.exportState());
        return result;
    }
    advanceTime(seconds: number): void {
        if (this.recipesOpen) return;
        const revision = this.game.revision;
        this.game.advanceTime(seconds);
        if (revision !== this.game.revision) this.saves?.save(this.game.exportState());
    }
}

/** A newly declared command must have a handler even if no current UI can send it. */
function unknownCommand(_command: never): ActionResult {
    return { ok: false, message: say('unknown') };
}
