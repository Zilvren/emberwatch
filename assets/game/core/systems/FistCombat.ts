import { fistFinisherTier } from '../content/FistCards';
import { FIST_TARGET_COUNT } from '../content/CardTypes';
import { availableTo } from '../content/Professions';
import { fetchNames, moveNames } from '../content/CardText';
import { FIST_RECOVERY, TEMPORARY_FIST_RECOVERY, type CardDefinition } from '../content/CardCatalog';
import limits from '../../../config/gameplay/limits.json';
import { bloodErosionDamage, hasLivingEnemy } from '../queries/BattleQueries';
import type { BattleEnemy } from '../state/EnemyState';
import type { CardSet } from '../content/ContentRegistry';
import {
    FIST_HOOKS, FIST_MOVES, fistFinisherFor, fistMove, fistSupport, fistTargetMatches,
    fistTemporaryKind, type FistMove, type FistTargetAction,
} from '../content/FistCards';
import type { Random } from '../Random';
import type { Battle, CombatCard, CombatCardChoice, FistBattle } from '../RulesTypes';
import { MAX_BONUS_STAMINA } from './LabyrinthCombat';
import type { CombatState } from './RuleContext';
import { phrases } from '../content/GameText';
const say = phrases('FistCombat');

export class FistCombat {
    constructor(
        private readonly state: Pick<CombatState, 'fistUnlocks' | 'profession'>,
        private readonly content: Pick<CardSet, 'cards' | 'fist'>,
        private readonly random: Random,
        private readonly newId: (prefix: string) => string
    ) {}

    private progress(battle: Battle): FistBattle {
        return battle.fist ??= {
            moves: [], unlockedHere: [], damageBonus: 0, blockBonus: 0, counters: [], recoveredStamina: false,
        };
    }

    resetTurn(battle: Battle): void {
        const progress = battle.fist;
        if (!progress) return;
        progress.moves = [];
        delete progress.finisherId;
        delete progress.lastPlayed;
        progress.counters = [];
        progress.recoveredStamina = false;
    }

    private missingHooks(battle: Battle): CombatCard[] {
        const inHand = new Set(battle.hand.map((card) => fistMove(this.content.cards[card.kind])));
        const available = new Map<FistMove, CombatCard>();
        for (const card of battle.draw) {
            const move = fistMove(this.content.cards[card.kind]);
            if (move && FIST_HOOKS.indexOf(move) >= 0 && !inHand.has(move) && !available.has(move))
                available.set(move, card);
        }
        return [...available.values()];
    }

    private targets(battle: Battle, action: FistTargetAction): string[] {
        return battle.hand.filter((card) => fistTargetMatches(action, this.content.cards[card.kind]))
            .map((card) => card.id);
    }

    blocked(battle: Battle, card: CardDefinition): string {
        switch (fistSupport(card)) {
            case 'fetch-hook':
                return this.missingHooks(battle).length ? '' : say('missingHook',fetchNames(this.content.cards,limits.fist.fetch));
            case 'switch-stance':
                return this.targets(battle, 'switch-stance').length ? '' : say('needPair', moveNames(this.content.cards,limits.fist.stance));
            case 'recover-stamina':
                if (battle.fist?.recoveredStamina) return say('usedBreath');
                return this.targets(battle, 'recover-stamina').length ? '' : say('needMove');
            case 'after-finisher': {
                const last = battle.fist?.lastPlayed;
                return last?.temporary && this.content.cards[last.kind].fist?.type === 'finisher'
                    ? '' : say('needFinish');
            }
            default:
                return '';
        }
    }

    targetChoice(battle: Battle, card: CombatCard): CombatCardChoice | undefined {
        const mode = fistSupport(this.content.cards[card.kind]);
        if (mode === 'switch-stance' || mode === 'recover-stamina')
            return { mode, sourceId: card.id, ids: this.targets(battle, mode) };
        return undefined;
    }

    applySupport(battle: Battle, definition: CardDefinition, handLimit: number, targetId?: string): string {
        const action = fistSupport(definition);
        if (action === 'fetch-hook') {
            const hooks = this.missingHooks(battle);
            const card = hooks[this.random.int(0, hooks.length - 1)];
            battle.draw.splice(battle.draw.indexOf(card), FIST_TARGET_COUNT);
            battle.hand.push(card);
            return say('stance', this.content.cards[card.kind].name);
        }
        if (action === 'continue-combo') {
            const ids = FIST_MOVES.map(move => this.content.fist!.moves[move])
                .filter(id => availableTo(this.content.cards[id], this.state.profession ?? 'warrior'))
                .map(fistTemporaryKind);
            if (ids.length) battle.cardChoice = { mode:'warrior',action,ids };
            return '';
        }
        if (action !== 'switch-stance' && action !== 'recover-stamina') return '';
        const [target] = battle.hand.splice(battle.hand.findIndex((card) => card.id === targetId), FIST_TARGET_COUNT);
        if (battle.warrior?.freeCards) battle.warrior.freeCards = battle.warrior.freeCards.filter(id=>id!==target.id);
        if (battle.calm?.retained === target.id) battle.calm.retained = null;
        if (action === 'switch-stance') {
            battle.discard.push(target);
            const [a, b] = limits.fist.stance as FistMove[];
            const current = fistMove(this.content.cards[target.kind]);
            if (battle.warrior && current !== a && current !== b) {
                const ids = [a,b].map(m=>this.content.fist!.moves[m])
                    .filter(id=>availableTo(this.content.cards[id],'warrior')).map(fistTemporaryKind);
                if (ids.length) battle.cardChoice = {mode:'warrior',action:'switch-result',ids};
                return '';
            }
            const move = current === a ? b : a;
            const variant = this.generate(battle, this.content.fist!.moves[move], handLimit);
            return say('switchMove', this.content.cards[variant.kind].name);
        }
        const previous = battle.stamina;
        battle.stamina = Math.min(MAX_BONUS_STAMINA, previous + (target.temporary ? TEMPORARY_FIST_RECOVERY : FIST_RECOVERY));
        this.progress(battle).recoveredStamina = true;
        return say('recover', battle.stamina - previous);
    }

    applyFinisher(battle: Battle, definition: CardDefinition, copied = false): void {
        const finisher = definition.fist;
        if (finisher?.type !== 'finisher') return;
        const progress = this.progress(battle);
        if (finisher.counter) progress.counters.push(copied && battle.calm ? { copied: definition.id } : definition.id);
        progress.damageBonus += finisher.damagePerHit ?? 0;
        progress.blockBonus += finisher.blockPerCard ?? 0;
    }

    counterDamage(battle: Battle, incoming: number, fullyBlocked: boolean, attacker: BattleEnemy = battle): number {
        const counters = battle.fist?.counters ?? [];
        if (battle.warrior && battle.fist) battle.fist.counters=[];
        return counters.reduce((total, source) => {
            const kind = typeof source === 'string' ? source : source.copied;
            const finisher = this.content.cards[kind].fist;
            const counter = finisher?.type === 'finisher' ? finisher.counter : undefined;
            if (!counter) return total;
            const damage = (fullyBlocked ? incoming : counter.partial) + counter.extra;
            const erosion = !battle.warrior && damage > 0 && typeof source === 'string' ? bloodErosionDamage(attacker, attacker.hp - total) : 0;
            return total + damage + erosion;
        }, 0);
    }

    afterPlay(battle: Battle, card: CombatCard, handLimit: number): string {
        const progress = this.progress(battle), definition = this.content.cards[card.kind];
        if (definition.fist) battle.block += progress.blockBonus;
        this.applyFinisher(battle, definition);
        const move = fistMove(definition);
        const w = battle.warrior;
        const combo = fistSupport(definition) === 'continue-combo' ? '' : this.advanceCombo(battle, move, handLimit);
        if (w && fistFinisherTier(definition) === 2 && !w.playedPair) {
            w.playedPair = true;
            const ids = battle.discard.filter(c=>!!fistMove(this.content.cards[c.kind])).map(c=>c.id);
            if (w.powers.retrieve && ids.length) battle.cardChoice = {mode:'warrior',action:'retrieve',ids};
        }
        const opening = !!(move && w?.powers.opening && !w.playedMove);
        if (w && move) w.playedMove = true;
        if (move && (opening || ((!card.temporary || card.comboEligible) && progress.lastPlayed)) && hasLivingEnemy(battle)) {
            if (opening || (progress.lastPlayed && this.content.cards[progress.lastPlayed.kind].fist)) {
                const choices = (limits.fist.discovery as FistMove[]).filter(move =>
                    !battle.encounter || !this.state.profession ||
                    availableTo(this.content.cards[this.content.fist!.moves[move]], this.state.profession));
                const options = this.random.shuffle(choices).slice(0, limits.combat.comboChoices)
                    .map((item) => fistTemporaryKind(this.content.fist!.moves[item]));
                if (options.length) battle.cardChoice = { mode: 'fist-discovery', ids: options };
            } else {
                const options = this.ownedChoices(battle);
                if (options.length) battle.cardChoice = { mode: 'deck-discovery', ids: options };
            }
        }
        progress.lastPlayed = { kind: card.kind, temporary: card.temporary };
        return combo;
    }

    private ownedChoices(battle: Battle): string[] {
        const available = new Map<string, CombatCard>();
        for (const card of [...battle.draw, ...battle.discard])
            if (!card.temporary && card.origin && !available.has(card.kind)) available.set(card.kind, card);
        return this.random.shuffle([...available.values()]).slice(0, limits.combat.comboChoices).map((card) => card.id);
    }

    resolveDiscovery(battle: Battle, mode: 'fist-discovery' | 'deck-discovery', id: string, handLimit: number): string {
        const zone = mode === 'deck-discovery'
            ? battle.draw.some((card) => card.id === id) ? battle.draw : battle.discard
            : undefined;
        const index = zone?.findIndex((card) => card.id === id) ?? -1;
        if (zone && index < 0) return '';
        const card: CombatCard = zone ? zone.splice(index, 1)[0]
            : { id: this.newId('card'), kind: id, temporary: true };
        if (!zone && battle.warrior) battle.warrior.generated++;
        const inHand = this.addToHand(battle, card, handLimit);
        return `${this.content.cards[card.kind].name}${inHand ? say('toHand') : say('toTop')}。`;
    }

    private advanceCombo(battle: Battle, move: FistMove | undefined, handLimit: number): string {
        const progress = this.progress(battle);
        const previous = progress.moves;
        if (!move || previous.indexOf(move) >= 0 ||
            (move === 'straight' && previous.indexOf('parry') >= 0) ||
            (move === 'parry' && previous.indexOf('straight') >= 0)) {
            progress.moves = move ? [move] : [];
            delete progress.finisherId;
            return '';
        }
        previous.push(move);
        const combo = fistFinisherFor(previous);
        if (!combo) return '';
        const kind = this.content.fist!.finishers[combo];
        const existing = battle.hand.find((card) => card.id === progress.finisherId) ??
            battle.draw.find((card) => card.id === progress.finisherId);
        if (existing && previous.length === 3 && battle.warrior?.powers.chain) {
            const original = this.content.cards[existing.kind].fist;
            if (original?.type === 'finisher' && fistFinisherTier(this.content.cards[existing.kind]) === 2)
                this.generate(battle,this.content.fist!.finishers[original.combo],handLimit);
        }
        const finisher = existing ?? this.generate(battle, kind, handLimit);
        finisher.kind = fistTemporaryKind(kind);
        progress.finisherId = finisher.id;
        const unlocked = this.state.fistUnlocks ??= [];
        // A combo can generate its temporary move. Only an eligible permanent card enters rewards.
        if (unlocked.indexOf(kind) < 0 && (!battle.encounter || !this.state.profession ||
            availableTo(this.content.cards[kind], this.state.profession))) {
            unlocked.push(kind);
            progress.unlockedHere.push(kind);
        }
        if (previous.length === 4) {
            progress.moves = [];
            delete progress.finisherId;
        }
        const position = battle.hand.indexOf(finisher) >= 0 ? '' : say('topNote');
        return `${existing ? say('upgrade') : say('generate')}「${this.content.cards[kind].name}」${position}`;
    }

    private generate(battle: Battle, kind: string, handLimit: number): CombatCard {
        const card: CombatCard = { id: this.newId('card'), kind: fistTemporaryKind(kind), temporary: true };
        this.addToHand(battle, card, handLimit);
        if (battle.warrior) battle.warrior.generated++;
        return card;
    }

    private addToHand(battle: Battle, card: CombatCard, handLimit: number): boolean {
        if (battle.hand.length >= handLimit) {
            battle.draw.unshift(card);
            return false;
        }
        battle.hand.push(card);
        return true;
    }
}
