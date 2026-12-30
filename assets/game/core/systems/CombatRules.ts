import { suitCard, usesNeutralScript, customSuitPrint } from '../content/SuitCards';
import { activeEffects, newSuitBattleState, type SuitPreview, type SuitEffect } from '../state/SuitState';
import { SuitBattleFlow } from './SuitBattleFlow';
import { expeditionStamina, SUIT_BALANCE } from '../content/SuitExpedition';
import { isSuitEnemy, pairBudget } from '../content/SuitEnemies';
import { PREVIOUS_ENEMIES } from '../content/PreviousEncounters';
import { EncounterEngine } from './EncounterEngine';
import { suitIncomingDamage, suitHitDamage, snapshot, copies } from '../queries/SuitQueries';
import { strikeModifiers, type CardDisposalDestination, type CombatEvent, type ReceivedHit } from '../state/CombatEvents';
import limits from '../../../config/gameplay/limits.json';
import { GameContent } from '../content/ContentRegistry';
import { playerMaxHealth } from '../content/GameScenario';
import { fistFinisherFor, fistTargetMatches } from '../content/FistCards';
import { battleEnemies, bloodErosionDamage, hasLivingEnemy, intentDamage, intentPerHitDamage } from '../queries/BattleQueries';
import type { BattleEnemy } from '../state/EnemyState';
import { resolveEnemySpec } from '../content/LabyrinthEnemies';
import { advanceEnemyIntent, spawnFormation } from './EnemyTurn';
import { Random } from '../Random';
import { ActionResult, CardKind, CombatCard, OwnedCard, MAX_SUPPLY_POINTS } from '../RulesTypes';
import { hasRelic, relicBonus } from '../content/ExpeditionRelics';
import {
    chargesRage,
    blockAmount,
    CardConditionState,
    CardDefinition,
    generatedCards,
    hasBlockEffect,
    hasCardCondition,
} from '../content/CardCatalog';
import type { Feedback, CombatState } from './RuleContext';
import { CAMP_SKILLS, OPENING_FREE_SKILL } from '../content/GateCamp';
import { WarriorCombat } from './WarriorCombat';
import { newWarriorBattle } from '../state/WarriorState';
import { warriorTarget, weakenedDamage, chargeDirection, safeToBuild, warriorBlock } from '../queries/WarriorQueries';
import { completeWarriorChoice, payWarriorTarget } from './WarriorChoices';
import { FistCombat } from './FistCombat';
import {
    advanceCalmRound, applyLabyrinthEffect, consumeCalibration, consumeDiscount,
    initialCalm, staminaCost,
} from './LabyrinthCombat';
import {
    CombatActionQueue,
    type CombatAction,
    type CombatQueueContext,
} from './CombatActionQueue';
import { calculateAttackDamage } from './DamagePipeline';
import { phrases } from '../content/GameText';
const say = phrases('CombatRules');

/** The combat feature can read its starting deck and report results. It cannot edit the bag or map. */
export interface CombatPorts {
    deck(): readonly Readonly<OwnedCard>[];
    usesSuits?(): boolean;
    nextId(prefix: string): string;
    lose(reason: string): void;
    win(supplies: number, choices: number, unlocked: readonly CardKind[]): void;
}

interface CardPlayOptions { targetId?: string; replaceWeapon?: string; enemy?: BattleEnemy }
interface QueueOutcome {
    message: string;
    counterDamage: number;
    finishedEarly: boolean;
}

export class CombatRules {
    private readonly fist: FistCombat;
    private readonly warrior: WarriorCombat;
    private lastEvents: readonly CombatEvent[] = [];

    constructor(
        private readonly state: CombatState,
        private readonly feedback: Feedback,
        private readonly content: Pick<GameContent, 'cards' | 'enemies' | 'fist'>,
        private readonly random: Random,
        private readonly ports: CombatPorts
    ) {
        this.warrior = new WarriorCombat(state, content, random, prefix => ports.nextId(prefix),
            (amount,kind,target) => this.queueEnemies()?.adjustDamage(amount,kind,target) ?? amount);
        this.fist = new FistCombat(state, content, random, prefix => ports.nextId(prefix));
    }
    get lastCombatEvents(): readonly CombatEvent[] {
        return this.lastEvents;
    }
    clearCombatEvents(): void {
        this.lastEvents = [];
    }
    private get fistEnabled(): boolean {
        return !!this.content.fist;
    }
    private readonly handLimit = limits.combat.handLimit;
    private readonly turnDraw = limits.combat.drawPerTurn;
    private weapons(b: NonNullable<CombatState['battle']>): CombatCard[] {
        return b.weapons ?? (b.weapon ? [b.weapon] : []);
    }
    private weaponSlots(kind: CardKind): number {
        return this.content.cards[kind].weaponSlots ?? 1;
    }
    private usedWeaponSlots(b: NonNullable<CombatState['battle']>): number {
        return this.weapons(b).reduce((total, card) => total + this.weaponSlots(card.kind), 0);
    }
    private rageWeaponEquipped(b: NonNullable<CombatState['battle']>): boolean {
        return this.weapons(b).some((card) => chargesRage(this.content.cards[card.kind]));
    }
    get strength(): number {
        const battle = this.state.battle;
        if (!battle) return 0;
        const equipped = this.weapons(battle).reduce(
            (highest, weapon) => Math.max(highest, this.content.cards[weapon.kind].effect.equippedStrength ?? 0),
            0
        );
        return equipped + (battle.gainedStrength ?? 0) + this.warrior.strength(battle);
    }
    private chargedEffect(effect: CardDefinition['effect']) {
        const battle = this.state.battle, rage = effect.rage;
        return battle && rage && this.rageWeaponEquipped(battle) &&
            (battle.rage ?? 0) >= rage.threshold ? rage : undefined;
    }
    private addRage(b: NonNullable<CombatState['battle']>, amount = limits.combat.ragePerAttack): void {
        if (b.warrior || !this.rageWeaponEquipped(b) || !amount) return;
        b.rage = Math.min(limits.combat.rageLimit, (b.rage ?? 0) + amount);
    }
    private consumeRage(b: NonNullable<CombatState['battle']>): void {
        b.rage = 0;
    }
    private discardReplacedWeapon(b: NonNullable<CombatState['battle']>, card: CombatCard): void {
        delete b.weaponTurns?.[card.id];
        b.discard.push(card);
    }
    private equipCard(
        b: NonNullable<CombatState['battle']>,
        card: CombatCard,
        replaceId?: string
    ): void {
        const slots = this.weaponSlots(card.kind);
        const current = this.weapons(b);
        const turns = b.weaponTurns ?? (b.weaponTurns = {});
        for (const equipped of current) turns[equipped.id] ??= b.equippedTurn;
        if (slots === limits.combat.weaponCapacity) {
            for (const previous of current) this.discardReplacedWeapon(b, previous);
            current.splice(0, current.length);
            b.rage = 0;
        } else {
            while (current.length && this.usedWeaponSlots(b) + slots > limits.combat.weaponCapacity) {
                const replaceIndex = replaceId ? current.findIndex((weapon) => weapon.id === replaceId) : 0;
                const replaced = current.splice(replaceIndex >= 0 ? replaceIndex : 0, 1)[0];
                if (!b.warrior && chargesRage(this.content.cards[replaced.kind])) b.rage = 0;
                this.discardReplacedWeapon(b, replaced);
                replaceId = undefined;
            }
            if (current.some((weapon) => weapon.id === card.id)) return;
        }
        current.push(card);
        b.weapons = current;
        b.weapon = card;
        b.equippedTurn = b.turn;
        turns[card.id] = b.turn;
        if (b.warrior) this.warrior.equipped(b, this.content.cards[card.kind]);
    }
    private generatedCard(b: NonNullable<CombatState['battle']>, kind: CardKind): void {
        const generated: CombatCard = {
            id: this.ports.nextId('slash'),
            kind,
            temporary: true,
        };
        if (b.hand.length < this.handLimit) b.hand.push(generated);
    }
    private applyDamage(
        amount: number,
        b: NonNullable<CombatState['battle']>,
        target: BattleEnemy,
        consumeDamageBuff = true, trueDamage = 0, passive = false
    ): { hpLoss: number; armorBlocked: number } {
        const armor = target.armor ?? 0;
        const armorBlocked = Math.min(armor, amount);
        if (armorBlocked > 0) target.armor = armor - armorBlocked;
        const hpDamage = Math.max(0, amount - armorBlocked);
        const before = target.hp;
        target.hp = Math.max(0, target.hp - hpDamage - trueDamage);
        this.addRage(b);
        if (consumeDamageBuff) consumeCalibration(b);
        if (!passive) b.attackedThisTurn = true;
        return { hpLoss: before - target.hp, armorBlocked };
    }
    private applyBlock(amount: number, b: NonNullable<CombatState['battle']>): void {
        b.block += amount;
    }
    get incomingDamage(): number {
        const b = this.state.battle;
        if (!b) return 0;
        const effects = activeEffects(b);
        return battleEnemies(b).slice(b.pendingEnemy ?? 0).reduce((sum, member) => {
            const hits = Math.max(1, member.hits ?? 1);
            const amount = effects ? suitIncomingDamage(effects,member) : intentDamage(member);
            return sum + weakenedDamage(b.warrior, member, amount / hits) * hits;
        }, 0);
    }
    combatCard(card: Readonly<OwnedCard>): CombatCard {
        return { id: card.id, kind: card.kind, origin: card.id, temporary: false, ...(card.boundMove ? {boundMove:card.boundMove} : {}) };
    }
    private cardInfo(kind: string) {
        const card = this.content.cards[kind];
        const print = customSuitPrint(card);
        return card && {
            ...print, type: this.playType(kind), name: card.name, text: card.text,
            cost: print ? staminaCost(card,this.state.battle?.calm) : card.cost, block: blockAmount(card.effect)
        };
    }
    private suitFlow(emit?: (event: CombatEvent) => void, options: CardPlayOptions = {}): SuitBattleFlow {
        return new SuitBattleFlow(this.state, this.state.battle!, this.random, this.ports.nextId, {
            cardInfo: kind=>this.cardInfo(kind), strength:this.strength, emit,
            customEffect: (task,card,send) => this.resolveCustomEffect(task,card,send,options),
            canAutoPlay: card => {
                const b = this.state.battle!, d = this.content.cards[card.kind];
                if (d.effect.type==='equip') return this.usedWeaponSlots(b)+this.weaponSlots(card.kind)<=limits.combat.weaponCapacity;
                return !d.fist || !this.fist.targetChoice(b,card);
            },
        });
    }
    private usesPrint(kind: string): boolean {
        const b=this.state.battle;
        return !!(b?.suit ? suitCard(kind) : b?.cardEffects && usesNeutralScript(kind));
    }
    private playType(kind: string) {
        const type = this.content.cards[kind].effect.type;
        return type === 'damage' ? 'attack' as const :
            type === 'power' || type === 'equip' ? 'power' as const : 'skill' as const;
    }
    /** Generic card effects and printed effects share the current encounter. */
    private queueEnemies(emit?: (event: CombatEvent) => void, ctx?: CombatQueueContext, outcome?: QueueOutcome) {
        const b = this.state.battle;
        if (!b || !isSuitEnemy(b.enemy)) return undefined;
        return new EncounterEngine(b, {
            cardInfo: kind => suitCard(kind) ?? this.cardInfo(kind),
            stopped: () => !this.state.health || !hasLivingEnemy(b),
            emit: event => emit?.(event),
            hit: (slot, amount, hits = 1) => {
                if (!ctx || !outcome) throw new Error('怪物伤害必须在战斗结算中处理。');
                return this.receiveStrike(b, slot, amount, hits, ctx, outcome);
            },
        });
    }
    private actionQueue(): CombatActionQueue {
        const enemies = this.queueEnemies();
        return new CombatActionQueue(undefined, enemies ? event => enemies.onEvent(event) : undefined);
    }
    suitPreview(card: Readonly<CombatCard>, target?: number | null): SuitPreview | undefined {
        if (this.usesPrint(card.kind)) return this.suitFlow().cards.preview(card, target);
        const b=this.state.battle, d=this.content.cards[card.kind];
        if (!b?.suit || !customSuitPrint(d)) return undefined;
        const shot=snapshot(b,card,this.playType(card.kind),false,{cardInfo:kind=>this.cardInfo(kind)});
        const enemies=battleEnemies(b);
        const enemy = target === null ? null : target === undefined ? enemies.find(e => e.hp > 0)
            : enemies[target]?.hp ? enemies[target] : null;
        const totalDamage=shot.type==='attack'?this.attackDamage(card.kind,true,enemy):0;
        const hits=d.effect.hits??1, damage=totalDamage/hits;
        const block=blockAmount(d.effect);
        return {
            original:d.suit??null, suit:shot.suit, onSuit:shot.onSuit,
            cost:this.cardCost(card.kind,card.id), copies:copies(b.suit,shot),
            damage,nextDamage:damage,totalDamage,hits,
            block:block ? this.queueEnemies()?.adjustBlock(block,card.kind,card) ?? block : 0,
            draw:d.effect.type==='draw'?d.effect.amount:d.effect.extraDraw??0,
            target:shot.type==='attack',all:false,nextBlock:0,text:d.text,
        };
    }
    private completeSuit(flow: SuitBattleFlow, result: ActionResult): ActionResult {
        if (!result.ok) return result;
        const b = this.state.battle!;
        let message = result.message;
        if (this.state.health === 0) {
            const reason = say('dead');
            flow.events.push({ type: 'battle-lost', reason });
            this.ports.lose(reason);
            message = say('retreat');
        } else if (!hasLivingEnemy(b)) {
            const def = this.state.scenario.enemies[b.enemy];
            const rewardSupplies = this.winBattle();
            flow.events.push({ type: 'battle-won', enemy: b.enemy, rewardSupplies });
            message = say('win', def.title);
        }
        this.lastEvents = flow.events;
        return this.feedback.result(true, message);
    }
    startBattle(enemy: string, companions?: readonly string[]): void {
        const formation = spawnFormation(this.state.scenario, this.content.enemies, enemy, companions, this.state.extractionMap?.stage ?? 1);
        const suits = !!this.ports.usesSuits?.();
        const suit = suits ? newSuitBattleState(this.random) : undefined;
        const shuffler = suit ? new Random(suit.rng.cards) : this.random;
        const deck = this.ports.deck();
        const generic = !suit || deck.some(c => !suitCard(c.kind));
        const extraScripts = !suit && isSuitEnemy(enemy) && deck.some(c => usesNeutralScript(c.kind));
        const draw = shuffler.shuffle(deck.map((c) => this.combatCard(c)));
        if (suit) suit.rng.cards = shuffler.state;
        this.state.phase = 'battle';
        this.state.battle = {
            ...formation,
            stamina: 0,
            maxStamina: expeditionStamina(this.state.entryTier, suits || isSuitEnemy(enemy)),
            turn: 1,
            block: 0,
            draw,
            hand: [],
            discard: [],
            weapons: [],
            weaponTurns: {},
            rage: 0,
            weapon: null,
            equippedTurn: 0,
            ...(suit ? {suit} : {}),
            ...(this.state.profession === 'warrior' && !suits ? {warrior:newWarriorBattle()} : {}),
            ...(generic ? {calm:initialCalm()} : {}),
            ...(extraScripts ? {cardEffects:newSuitBattleState(this.random)} : {}),
        };
        if (suits || extraScripts) {
            const flow = this.suitFlow();
            flow.start();
            this.lastEvents = flow.events;
            return;
        }
        this.queueEnemies()?.init(this.random.state);
        const queue = this.actionQueue();
        queue.addToBottom({ type: 'begin-player-turn', draw: true });
        queue.addToBottom({ type: 'apply-opening-bonuses' });
        this.runQueue(queue, { message: '', counterDamage: 0, finishedEarly: false });
    }
    warriorPreview(card: Readonly<CombatCard>, slot?: number) {
        const b = this.state.battle;
        if (!b?.warrior) return;
        const d = this.content.cards[card.kind];
        if (d.effect.type === 'block') {
            const amount = warriorBlock(b, d) * (chargeDirection(b, d, 0) === 'block' ? 2 : 1);
            return { block: this.queueEnemies()?.adjustBlock(amount, d.id, card) ?? amount };
        }
        if (d.effect.type !== 'damage') return;
        const target = slot === undefined ? null : battleEnemies(b)[slot];
        const finale = b.stamina > 0 && this.cardCost(d.id, card.id) === b.stamina;
        const plan = this.warrior.attack(b, d, card, target, this.strength, finale);
        return {
            damage: plan.total,
            bloodErosionDamage: plan.strikes.reduce((sum, strike) => sum + strike.erosion, 0),
        };
    }
    attackDamage(kind: string, playedCard = true, target?: BattleEnemy | null, id?: string): number {
        const card = this.content.cards[kind];
        const b = this.state.battle;
        if (b && this.usesPrint(kind)) {
            const card = b.hand.find(c => c.kind === kind);
            if (card) {
                const p = this.suitPreview(card, target ? battleEnemies(b).indexOf(target) : target)!;
                return p.totalDamage;
            }
        }
        const rage = playedCard ? this.chargedEffect(card.effect) : undefined;
        const enemy = target === undefined && b ? battleEnemies(b).find((member) => member.hp > 0) ?? b : target;
        if (b?.warrior && playedCard && card.effect.type === 'damage') {
            const instance = b.hand.find(c => c.kind === kind && (!id || id === c.id));
            const finale = b.stamina > 0 && this.cardCost(kind,instance?.id) === b.stamina;
            return this.warrior.attack(b,card,instance,enemy ?? null,this.strength,finale).total;
        }
        const amount = calculateAttackDamage({
            card,
            battle: b,
            strength: this.strength,
            playedCard,
            target: enemy,
            rage,
        }).total;
        return enemy ? this.queueEnemies()?.adjustDamage(amount, kind, enemy) ?? amount : amount;
    }
    cardCost(kind: string, id?: string): number {
        const b = this.state.battle;
        if (b && (this.usesPrint(kind) || (b.suit && customSuitPrint(this.content.cards[kind])))) {
            const card = b.hand.find(c => c.kind === kind && (!id || id === c.id));
            if (card) return this.suitFlow().cards.cost(card);
        }
        const effects=activeEffects(b);
        if (effects?.turn.freeSkill && this.playType(kind)==='skill') return 0;
        const base = Math.max(0,staminaCost(this.content.cards[kind], b?.calm)
            - (id ? effects?.turn.discounts[id] ?? 0 : 0));
        const card = b?.hand.find(c=>c.kind === kind && (!id || c.id === id));
        if (b?.warrior) {
            const effect = this.content.cards[kind].effect;
            if (card && (card.free || (b.warrior.freeCards?.indexOf(card.id) ?? -1) >= 0)) return 0;
            if (effect.type === 'equip' && b.warrior.freeWeapons) return 0;
            if (effect.warrior?.rule === 'generatedFree' && b.warrior.generated >= effect.warrior.value!) return 0;
        }
        return card ? this.queueEnemies()?.adjustCost(base,card) ?? base : base;
    }
    wager(): ActionResult {
        const { phase, battle } = this.state;
        if (phase !== 'battle' || !battle?.suit) return this.feedback.result(false, say('notInBattle'));
        const flow = this.suitFlow();
        return this.completeSuit(flow, flow.cards.wager());
    }
    resolveChoice(id: string | null): ActionResult {
        const battle = this.state.battle, choice = battle?.cardChoice;
        if (battle && activeEffects(battle)?.choice) {
            if (!id || battle.pendingEnemy !== undefined)
                return this.feedback.result(false, say('selectionExpired'));
            const flow = this.suitFlow();
            return this.completeSuit(flow, flow.answer(id));
        }
        if (!battle || !choice || (id !== null && choice.ids.indexOf(id) < 0))
            return this.feedback.result(false, say('selectionExpired'));
        const generated = battle.warrior?.generated ?? 0;
        if (choice.mode === 'warrior') {
            if (!battle.warrior) return this.feedback.result(false,say('selectionExpired'));
            if (id !== null && choice.sourceId) {
                const source = battle.hand.find(c => c.id === choice.sourceId);
                if (!source || (warriorTarget(battle,source,this.content.cards)?.ids.indexOf(id) ?? -1) < 0)
                    return this.feedback.result(false,say('moved'));
                const cost = this.cardCost(source.kind,source.id);
                if (battle.stamina < cost) return this.feedback.result(false,say('exhausted'));
                delete battle.cardChoice;
                return this.commitPlay(battle,source,cost,{targetId:id});
            }
            if (id !== null) completeWarriorChoice(battle,choice,id,prefix=>this.ports.nextId(prefix));
            delete battle.cardChoice;
            this.resolveGeneration(battle,generated);
            return this.feedback.result(true,id !== null ? say('selected') : choice.sourceId ? say('cancelPlay') : say('skipped'));
        }
        if (choice.mode === 'replace-weapon') {
            const pending = battle.pendingEquip && battle.hand.find((card) => card.id === battle.pendingEquip);
            const replacement = id && this.weapons(battle).find((card) => card.id === id);
            if (id === null) {
                delete battle.pendingEquip;
                delete battle.cardChoice;
                return this.feedback.result(true, say('cancelReplace'));
            }
            if (!pending || !replacement)
                return this.feedback.result(false, say('chooseWeapon'));
            const cost = this.cardCost(pending.kind,pending.id);
            if (this.state.battle!.stamina < cost)
                return this.feedback.result(false, say('needStamina'));
            delete battle.pendingEquip;
            delete battle.cardChoice;
            return this.commitPlay(battle, pending, cost, { replaceWeapon: replacement.id });
        }
        if (choice.mode === 'deck-discovery' || choice.mode === 'fist-discovery') {
            const message = id === null ? say('skipCombo')
                : this.fist.resolveDiscovery(battle, choice.mode, id, this.handLimit);
            if (!message) return this.feedback.result(false, say('moved'));
            delete battle.cardChoice;
            this.resolveGeneration(battle,generated);
            return this.feedback.result(true, message);
        }
        if (choice.mode === 'switch-stance' || choice.mode === 'recover-stamina') {
            if (id === null) {
                delete battle.cardChoice;
                return this.feedback.result(true, say('cancelPlay'));
            }
            const pending = battle.hand.find((card) => card.id === choice.sourceId);
            const target = battle.hand.find((card) => card.id === id);
            if (!pending || !target || !fistTargetMatches(choice.mode, this.content.cards[target.kind]))
                return this.feedback.result(false, say('moveInvalid'));
            const cost = this.cardCost(pending.kind,pending.id);
            if (battle.stamina < cost)
                return this.feedback.result(false, say('exhausted'));
            delete battle.cardChoice;
            return this.commitPlay(battle, pending, cost, { targetId: target.id });
        }
        if (id !== null) {
            const source = choice.mode === 'discard-to-top' ? battle.discard : battle.hand;
            const index = source.findIndex((card) => card.id === id);
            if (index < 0) return this.feedback.result(false, say('moved'));
            if (choice.mode === 'discard-to-top') battle.draw.unshift(source.splice(index, 1)[0]);
            else battle.calm!.retained = id;
        }
        delete battle.cardChoice;
        return this.feedback.result(true, id === null ? say('skipped')
            : choice.mode === 'discard-to-top' ? say('toTop') : say('kept'));
    }
    private resolveGeneration(b: NonNullable<CombatState['battle']>, before: number): void {
        if (!b.warrior || before === b.warrior.generated) return;
        const queue = this.actionQueue();
        this.warrior.generationTriggers(b.warrior,before,queue);
        queue.addToBottom({type:'check-battle-resolution',primaryEnemySlot:0});
        this.runQueue(queue,{message:'',counterDamage:0,finishedEarly:false});
    }

    drawCards(count: number): { drawn: number; reshuffled: boolean } {
        const b = this.state.battle!;
        let drawn = 0;
        let reshuffled = false;
        for (let i = 0; i < count && b.hand.length < this.handLimit; i++) {
            if (!b.draw.length) {
                if (b.discard.length) reshuffled = true;
                b.draw = this.random.shuffle(b.discard);
                b.discard = [];
            }
            const card = b.draw.shift();
            if (!card) break;
            b.hand.push(card);
            drawn += 1;
        }
        return { drawn, reshuffled };
    }
    beginPlayerTurn(draw = true): void {
        const queue = this.actionQueue();
        queue.addToBottom({ type: 'begin-player-turn', draw });
        this.runQueue(queue, { message: '', counterDamage: 0, finishedEarly: false });
    }
    cardBlocked(card: CombatCard): string {
        const battle = this.state.battle;
        if (battle?.pendingEnemy !== undefined) return say('acting');
        if (battle?.cardChoice || activeEffects(battle)?.choice) return say('pendingChoice');
        if (this.usesPrint(card.kind)) return this.suitFlow().cards.blocked(card);
        const definition = this.content.cards[card.kind], effect = definition.effect;
        if ((battle?.stamina ?? 0) < this.cardCost(card.kind,card.id)) return say('noStamina');
        if (effect.type === 'none') return say('notPlayable');
        if (battle?.warrior) {
            if (effect.warrior?.rule === 'payBlock' && battle.block < effect.warrior.value!) return say('needBlock');
            if (warriorTarget(battle,card,this.content.cards)?.ids.length === 0) return say('noTargets');
        }
        if (effect.type === 'equip') {
            const slots = this.weaponSlots(card.kind), used = this.usedWeaponSlots(battle!);
            if (slots === limits.combat.weaponCapacity && used === slots && card.kind === battle?.weapon?.kind)
                return say('equipped');
            if (slots > limits.combat.weaponCapacity || used > limits.combat.weaponCapacity) return say('noSlots');
        }
        if (effect.type === 'heal' && this.state.health >= playerMaxHealth(this.state.scenario)) return say('fullHealth');
        if (definition.fist) {
            if (!this.fistEnabled || !battle) return say('fistMissing');
            return this.fist.blocked(battle, definition);
        }
        return '';
    }
    cardConditionState(card: CombatCard): CardConditionState {
        if (this.usesPrint(card.kind)) {
            const active = this.state.battle?.suit ? this.suitPreview(card)?.onSuitEffect : undefined;
            return active === undefined ? 'none' : active ? 'ready' : 'unmet';
        }
        const definition = this.content.cards[card.kind];
        if (!definition || !hasCardCondition(definition)) return 'none';
        const b = this.state.battle;
        if (!b) return 'unmet';
        const effect = definition.effect;
        let met = false;
        if (b.warrior && effect.warrior) {
            const skill = effect.warrior;
            switch (skill.rule) {
                case 'safeBlock': met = safeToBuild(b); break;
                case 'payBlock': met = b.block >= skill.value!; break;
                case 'generatedFree': met = b.warrior.generated >= skill.value!; break;
                case 'armed': met = this.weapons(b).length > 0; break;
                case 'veteran': met = b.warrior.temporaryPlays > 0; break;
                case 'bloodDraw': met = battleEnemies(b).some(e => e.hp && e.bloodErosionTurns); break;
                default: met = b.stamina > 0 && this.cardCost(card.kind,card.id) === b.stamina;
            }
        } else if (effect.bonusWhen === 'after-attack') met = !!b.attackedThisTurn;
        else if (effect.bonusWhen === 'behind-cover') met = b.block >= limits.combat.coverBlock;
        else if (effect.rage) {
            const rage = this.chargedEffect(effect);
            met = !!rage && (!rage.copyDefenseTimes || !!b.lastDefenseCardKind);
        } else if (effect.labyrinth) {
            const calm = b.calm;
            const rule = effect.labyrinth.rule;
            if (rule === 'calm-block')
                met = !!calm && calm.persistent + calm.temporary >= (effect.labyrinth.threshold ?? 1);
            else if (rule === 'temporary-to-block')
                met = !!calm && !calm.deferred && calm.temporary > 0;
            else if (rule === 'deferred-damage' || rule === 'deferred-draw' || rule === 'deferred-counter')
                met = !!calm?.deferred;
            else if (rule === 'discard-to-top')
                met = b.discard.length > 0;
            else if (rule === 'retain-hand')
                met = b.hand.length > 1;
        } else if (definition.fist?.type === 'move') {
            const moves = b.fist?.moves ?? [];
            const move = definition.fist.move;
            const validStep = moves.indexOf(move) < 0 &&
                !(move === 'straight' && moves.indexOf('parry') >= 0) &&
                !(move === 'parry' && moves.indexOf('straight') >= 0);
            const completesFinisher = validStep && !!fistFinisherFor([...moves, move]);
            const last = b.fist?.lastPlayed;
            const triggersDiscovery = !card.temporary && !!last && (
                !!this.content.cards[last.kind]?.fist ||
                [...b.draw, ...b.discard].some((entry) => !entry.temporary && !!entry.origin)
            );
            met = triggersDiscovery || completesFinisher;
        } else if (definition.fist?.type === 'support') {
            met = this.fistEnabled && !this.fist.blocked(b, definition);
        }
        return met ? 'ready' : 'unmet';
    }
    play(id: string, targetSlot?: number): ActionResult {
        if (this.state.phase !== 'battle' || !this.state.battle)
            return this.feedback.result(false, say('notInBattle'));
        const b = this.state.battle;
        const card = b.hand.find(c=>c.id===id);
        if (!card) return this.feedback.result(false, say('notInHand'));
        if (this.usesPrint(card.kind)) {
            if (b.pendingEnemy !== undefined) return this.feedback.result(false, say('acting'));
            if (b.cardChoice) return this.feedback.result(false, say('pendingChoice'));
            const flow=this.suitFlow();
            return this.completeSuit(flow, flow.play(id,targetSlot));
        }
        const definition = this.content.cards[card.kind], effect = definition.effect, cost = this.cardCost(card.kind,card.id);
        const reason = this.cardBlocked(card);
        if (reason) return this.feedback.result(false, reason);
        const members = battleEnemies(b);
        const target = targetSlot === undefined ? members.find(member => member.hp > 0) : members[targetSlot];
        if (!target || target.hp <= 0 || (targetSlot !== undefined && !Number.isInteger(targetSlot)))
            return this.feedback.result(false, say('badTarget'));
        if (
            effect.type === 'equip' &&
            this.weaponSlots(card.kind) < limits.combat.weaponCapacity &&
            this.usedWeaponSlots(b) + this.weaponSlots(card.kind) > limits.combat.weaponCapacity
        ) {
            b.pendingEquip = card.id;
            b.cardChoice = { mode: 'replace-weapon', ids: this.weapons(b).map((weapon) => weapon.id) };
            return this.feedback.result(true, say('chooseWeapon'));
        }
        const selection = b.warrior && warriorTarget(b,card,this.content.cards);
        if (selection) {
            b.cardChoice = selection;
            return this.feedback.result(true,say('chooseCard'));
        }
        if (definition.fist) {
            const choice = this.fist.targetChoice(b, card);
            if (choice) {
                b.cardChoice = choice;
                return this.feedback.result(true, say('chooseMove'));
            }
        }
        return this.commitPlay(b, card, cost, { enemy: target });
    }

    private commitPlay(
        b: NonNullable<CombatState['battle']>,
        card: CombatCard,
        cost: number,
        options: CardPlayOptions = {}
    ): ActionResult {
        const definition = this.content.cards[card.kind];
        if (b.suit && customSuitPrint(definition)) {
            const flow=this.suitFlow(undefined,options);
            return this.completeSuit(flow,flow.play(card.id, options.enemy ? battleEnemies(b).indexOf(options.enemy) : undefined));
        }
        const members = battleEnemies(b);
        const enemy = options.enemy ?? members.find((member) => member.hp > 0)!;
        const enemySlot = Math.max(0, members.indexOf(enemy));
        const queue = this.actionQueue();
        const opponents = this.queueEnemies(event => queue.emit(event));
        opponents?.beforePlay(card,this.playType(card.kind));
        const index = b.hand.indexOf(card);
        b.hand.splice(index, 1);
        if (b.calm?.retained === card.id) b.calm.retained = null;
        b.stamina -= cost;
        const effects=activeEffects(b);
        if (effects) {
            effects.turn.played++;
            effects.turn.paid+=cost;
            effects.turn.retained=effects.turn.retained.filter(id=>id!==card.id);
            if(this.playType(card.kind)==='skill') effects.turn.freeSkill=false;
            delete effects.turn.discounts[card.id];
        }
        consumeDiscount(definition, b.calm);

        const outcome: QueueOutcome = {
            message: say('resolved', definition.name),
            counterDamage: 0,
            finishedEarly: false,
        };
        queue.emit({ type: 'card-play-start', cardId: card.id, kind: card.kind, cost });

        this.queueCardEffect(queue,b,definition,enemySlot,card,options,cost > 0 && b.stamina === 0);
        queue.addToBottom({ type: 'dispose-played-card', card, definition });
        queue.addToBottom({ type: 'check-battle-resolution', primaryEnemySlot: enemySlot });

        this.runQueue(queue, outcome);
        return this.feedback.result(true, outcome.message);
    }

    /** SuitCombat owns payment, disposal and suit triggers. Share the effect queue with
     * ordinary plays so a copy or replay cannot spend or discard a card twice. */
    private resolveCustomEffect(task: SuitEffect, entity: CombatCard | undefined, emit:(event: CombatEvent)=>void, options:CardPlayOptions):void {
        const b=this.state.battle!, definition=this.content.cards[task.shot.kind];
        const active = task.mode==='active';
        const card = active || task.mode==='auto' ? entity : undefined;
        if (active) {
            if(b.calm && b.calm.retained===card?.id) b.calm.retained=null;
            consumeDiscount(definition,b.calm);
        }
        const enemies=battleEnemies(b);
        const slot=enemies[task.target]?.hp ? task.target : enemies.findIndex(e=>e.hp>0);
        if(slot<0) return;
        const queue = new CombatActionQueue(undefined,emit);
        this.queueCardEffect(queue,b,definition,slot,card,active?options:{});
        const outcome: QueueOutcome = {message:'',counterDamage:0,finishedEarly:false};
        queue.drain((action,ctx)=>this.executeQueuedAction(action,ctx,outcome));
    }

    private queueCardEffect(queue:CombatActionQueue,b:NonNullable<CombatState['battle']>,
        definition:CardDefinition,enemySlot:number,card:CombatCard|undefined,options:CardPlayOptions,finale=false,replay=false):void {
        const effect=definition.effect,enemy=battleEnemies(b)[enemySlot];
        const adjustBlock = (n:number) => this.queueEnemies()?.adjustBlock(n,definition.id,card) ?? n;
        if (effect.type === 'equip') {
            if (card) queue.addToBottom({ type: 'equip-weapon', card, replaceWeapon: options.replaceWeapon });
        } else {
            if (b.warrior && card && (effect.type === 'damage' || effect.type === 'block')) {
                const skill = effect.warrior;
                const damage = effect.type === 'damage' ? this.warrior.queueAttack(queue,b,definition,card,
                    enemySlot,this.strength,finale,replay) : 0;
                const direction = chargeDirection(b,definition,damage);
                if (direction && --b.warrior.charges === 0) b.rage = 0;
                const block = warriorBlock(b, definition);
                if (block) {
                    const amount = adjustBlock(direction === 'block' ? block * 2 : block);
                    const count = skill?.rule === 'doubleBlock' ? 2 : 1;
                    for (let i = 0; i < count; i++)
                        queue.addToBottom({type:'gain-block',amount,source:definition.id,boosted:!!direction});
                }
            } else if (effect.type === 'damage') {
                const rage = this.chargedEffect(effect);
                const damage = this.attackDamage(definition.id, true, enemy);
                const preserveDamageBuff = !!rage?.copyDefenseTimes && !!b.calm?.calibrated;
                if (rage) queue.addToBottom({ type: 'consume-rage' });
                queue.addToBottom({
                    type: 'damage-enemy',
                    strength: this.strength,
                    enemySlot,
                    amount: damage,
                    consumeCalibration: !preserveDamageBuff,
                    sourceCardKind: definition.id,
                    ...(!card ? {copied:true}:{}),
                });
                if (effect.block) {
                    queue.addToBottom({ type: 'gain-block', amount: adjustBlock(effect.block), source: definition.id });
                }
                if (rage?.copyDefenseTimes) {
                    queue.addToBottom({
                        type: 'copy-last-defense',
                        enemySlot,
                        times: rage.copyDefenseTimes,
                        preserveDamageBuff,
                    });
                }
            } else if (effect.type === 'block') {
                queue.addToBottom({ type: 'gain-block', amount: adjustBlock(effect.amount), source: definition.id });
            }
            if (effect.type === 'heal') {
                queue.addToBottom({ type: 'heal-player', amount: effect.amount });
            }
            if (effect.type === 'strength') {
                queue.addToBottom({ type: 'gain-strength', amount: effect.amount });
            }
            if (effect.type === 'draw' || effect.extraDraw) {
                queue.addToBottom({
                    type: 'draw-cards',
                    count: effect.type === 'draw' ? effect.amount : effect.extraDraw!,
                    surprise: effect.warrior?.rule === 'surprise',
                    requireLivingEnemy: true,
                });
            }
            if (effect.labyrinth) {
                queue.addToBottom({
                    type: 'apply-labyrinth',
                    definition,
                    enemySlot,
                    requireLivingEnemy: true,
                });
            }
            if (hasBlockEffect(effect)) {
                queue.addToBottom({ type: 'record-defense-card', kind: definition.id });
            }
            if (card && definition.fist?.type === 'support') {
                queue.addToBottom({ type: 'fist-support', definition, targetId: options.targetId });
            }
        }

        if (card && b.warrior) {
            queue.addToBottom({type:'warrior-after',card,finale,targetId:definition.fist ? undefined : options.targetId});
        }
        if (card && this.fistEnabled && !replay) {
            queue.addToBottom({ type: 'fist-after-play', card });
        } else if (replay && definition.fist) {
            queue.addToBottom({ type:'fist-finisher',definition,copied:true });
        }
    }

    endTurn(slot?: number, turn?: number): ActionResult {
        if (this.state.phase !== 'battle' || !this.state.battle)
            return this.feedback.result(false, say('notInBattle'));
        const b = this.state.battle;
        if (b.cardChoice || activeEffects(b)?.choice) return this.feedback.result(false, say('finishChoice'));
        const members = battleEnemies(b);
        const next = b.pendingEnemy ?? members.findIndex((member) => member.hp > 0);
        if (slot !== undefined && (slot !== next || turn !== b.turn))
            return this.feedback.result(false, say('cannotAct'));

        if (b.suit && !b.calm) {
            const flow = this.suitFlow();
            return this.completeSuit(flow, flow.end(slot));
        }
        const outcome: QueueOutcome = { message: '', counterDamage: 0, finishedEarly: false };
        const queue = this.actionQueue();
        if (b.pendingEnemy === undefined) {
            const replay = b.warrior?.firstAttack;
            if (replay && b.warrior?.powers.replay && b.warrior.attacks === 1) {
                const living = members.filter(e => e.hp > 0);
                const target = members.indexOf(living[this.random.int(0,living.length - 1)]);
                this.queueCardEffect(queue,b,this.content.cards[replay.kind],target,replay,{},false,true);
                queue.addToBottom({type:'check-battle-resolution',primaryEnemySlot:target});
            }
            queue.addToBottom({ type: 'end-turn-discard' });
        }
        if (b.calm?.deferred === 'scheduled') {
            if (b.encounter) b.calm.skippedEnemyTurns = (b.calm.skippedEnemyTurns ?? 0) + 1;
            queue.addToBottom({ type: 'advance-turn' });
            this.runQueue(queue, outcome);
            return this.feedback.result(true, say('defer'));
        }

        for (let index = next; index < members.length; index++) {
            const member = members[index];
            if (!member.hp) continue;
            if (slot !== undefined && index !== slot) {
                queue.addToBottom({ type: 'pause-enemy-phase', nextEnemySlot: index });
                break;
            }
            if (member.intent === 'attack') {
                queue.addToBottom({ type: 'enemy-attack', enemySlot: index });
            } else if (
                member.intent === 'prepare' &&
                ((member.intentArmor ?? 0) > 0 || (member.intentGrowth ?? 0) > 0)
            ) {
                queue.addToBottom({ type: 'enemy-prepare-action', enemySlot: index });
            }
            queue.addToBottom({ type: 'advance-enemy-intent', enemySlot: index });
        }
        queue.addToBottom({ type: 'advance-turn' });

        this.runQueue(queue, outcome);
        if (outcome.finishedEarly) {
            return this.feedback.result(true, outcome.message);
        }
        return this.feedback.result(
            true,
            say('turn', outcome.counterDamage ? say('counter', outcome.counterDamage) : '', b.turn)
        );
    }

    private runQueue(queue: CombatActionQueue, outcome: QueueOutcome): void {
        const summary = queue.drain((action, ctx) => this.executeQueuedAction(action, ctx, outcome));
        if (!activeEffects(this.state.battle) && summary.events.some(event=>event.type==='turn-started')) this.queueEnemies()?.afterDraw();
        this.lastEvents = summary.events;
    }

    private receiveStrike(
        b: NonNullable<CombatState['battle']>,
        slot: number, perHit: number, hits: number,
        ctx: CombatQueueContext, outcome: QueueOutcome
    ): {blocked:number;hpLoss:number} {
        const member = battleEnemies(b)[slot];
        const effects=activeEffects(b);
        if(effects) perHit=suitHitDamage(effects,perHit);
        perHit = weakenedDamage(b.warrior,member,perHit);
        const incoming = perHit * hits;
        const strikes: ReceivedHit[] = [];
        let blocked = 0;
        let damage = 0;
        for (let i = 0; i < hits; i++) {
            const before = this.state.health;
            const hitDamage = Math.max(0, perHit - b.block);
            blocked += perHit - hitDamage;
            b.block = Math.max(0, b.block - perHit);
            const prevented = hitDamage > 0 && !!effects && effects.preventHits > 0;
            if (prevented) {
                effects.preventHits--;
                blocked+=hitDamage;
            } else {
                this.state.health = Math.max(0, this.state.health - hitDamage);
                if (b.warrior?.armor && before > this.state.health) b.warrior.armor--;
                damage += hitDamage;
            }
            strikes.push({ health: this.state.health, block: b.block, loss: before - this.state.health,
                absorbed: perHit - hitDamage, ...(prevented ? { prevented: true as const } : {}) });
            if (this.state.health === 0) break;
        }
        if(effects){effects.turn.enemyAttacked=true;effects.turn.enemyLoss+=damage;}
        ctx.emit({
            type: 'enemy-attack',
            ...strikeModifiers({
                weak: member.encounter ? member.weak : undefined,
                vulnerable: effects?.playerVulnerable,
                reduction: effects?.turn.reduction,
            }),
            enemySlot: slot,
            strikes,
            incoming,
            blocked,
            hpLoss: damage,
            ...(hits > 1 ? { hits } : {}),
        });
        if (this.state.health === 0) {
            const reason = say('dead');
            this.ports.lose(reason);
            outcome.message = say('retreat');
            outcome.finishedEarly = true;
            ctx.emit({ type: 'battle-lost', reason });
            ctx.stop();
            return {blocked,hpLoss:damage};
        }
        const fistCounter = this.fist.counterDamage(b, incoming, damage === 0, member);
        const calmCounter = damage === 0 && b.calm?.deferred === 'extra-turn' ? b.calm.counter : 0;
        const counter =
            fistCounter +
            calmCounter +
            (calmCounter ? bloodErosionDamage(member, member.hp - fistCounter) : 0);
        if (counter > 0) {
            ctx.addToTop({
                type: 'counter-damage',
                enemySlot: slot,
                amount: counter,
                fromFist: fistCounter > 0,
            });
        }
        return { blocked, hpLoss: damage };
    }

    private executeQueuedAction(
        action: CombatAction,
        ctx: CombatQueueContext,
        outcome: QueueOutcome
    ): void {
        const b = this.state.battle;
        if (!b) {
            ctx.stop();
            return;
        }
        const members = battleEnemies(b);
        const enemyAt = (slot: number) => members[slot] ?? members.find((m) => m.hp > 0) ?? b;

        switch (action.type) {
            case 'equip-weapon': {
                this.equipCard(b, action.card, action.replaceWeapon);
                if (action.replaceWeapon) {
                    outcome.message = say('equippedNow', this.content.cards[action.card.kind].name);
                }
                ctx.emit({
                    type: 'equip-weapon',
                    cardId: action.card.id,
                    kind: action.card.kind,
                    replacedId: action.replaceWeapon,
                });
                return;
            }
            case 'consume-rage': {
                this.consumeRage(b);
                ctx.emit({ type: 'consume-rage' });
                return;
            }
            case 'warrior-after': {
                const w = b.warrior!;
                if (action.targetId) {
                    const before = w.generated;
                    const draw = payWarriorTarget(b,this.content.cards[action.card.kind],action.targetId,prefix=>this.ports.nextId(prefix));
                    if (draw) ctx.addToTop({type:'draw-cards', count:draw});
                    this.warrior.generationTriggers(w,before,ctx);
                }
                this.warrior.afterPlay(b,action.card,action.finale,ctx);
                return;
            }
            case 'warrior-shock': {
                const living = members.filter(member => member.hp > 0);
                if (!living.length) return;
                const enemySlot = members.indexOf(living[this.random.int(0,living.length - 1)]);
                ctx.addToTop({type:'damage-enemy',amount:action.amount,enemySlot,passive:true,
                    sourceCardKind:'shock',consumeCalibration:false});
                return;
            }
            case 'damage-enemy': {
                const target = enemyAt(action.enemySlot);
                if (!target.hp) return;
                const { hpLoss, armorBlocked } = this.applyDamage(
                    action.amount,
                    b,
                    target,
                    action.consumeCalibration, action.trueDamage, action.passive
                );
                if (!target.hp && b.warrior) this.warrior.onKill(action.sourceCardKind);
                if (target.hp && action.addBlood) target.bloodErosionTurns = (target.bloodErosionTurns ?? 0) + action.addBlood;
                ctx.emit({
                    type: 'damage-enemy',
                    ...strikeModifiers({ strength: action.strength }),
                    enemySlot: action.enemySlot,
                    remainingArmor: target.armor ?? 0,
                    amount: hpLoss,
                    ...(armorBlocked > 0 ? { armorBlocked } : {}),
                    remainingHp: target.hp,
                    sourceCardKind: action.sourceCardKind,
                    copied: action.copied,
                });
                return;
            }
            case 'gain-block': {
                if (action.amount <= 0) return;
                this.applyBlock(action.amount, b);
                if (b.warrior) this.warrior.blockGained(b,action.amount,!!action.boosted,ctx);
                ctx.emit({
                    type: 'gain-block',
                    amount: action.amount,
                    totalBlock: b.block,
                    source: action.source,
                });
                return;
            }
            case 'heal-player': {
                const before = this.state.health;
                this.state.health = Math.min(playerMaxHealth(this.state.scenario), before + action.amount);
                ctx.emit({
                    type: 'heal-player',
                    amount: this.state.health - before,
                    health: this.state.health,
                });
                return;
            }
            case 'gain-strength': {
                b.gainedStrength = (b.gainedStrength ?? 0) + action.amount;
                ctx.emit({
                    type: 'gain-strength',
                    amount: action.amount,
                    totalStrength: this.strength,
                });
                return;
            }
            case 'draw-cards': {
                if (action.requireLivingEnemy && !hasLivingEnemy(b)) return;
                const { drawn, reshuffled } = this.drawCards(action.count);
                if (action.surprise && drawn && b.warrior)
                    b.cardChoice = {mode:'warrior',action:'surprise',ids:b.hand.slice(-drawn).map(c=>c.id)};
                ctx.emit({
                    type: 'draw-cards',
                    requested: action.count,
                    drawn,
                    reshuffled,
                    ...(action.normal && b.encounter ? {normal:true as const} : {}),
                });
                return;
            }
            case 'apply-labyrinth': {
                if (action.requireLivingEnemy && !hasLivingEnemy(b)) return;
                const target = enemyAt(action.enemySlot);
                const hadChoice = !!b.cardChoice;
                const queuedDraws: CombatAction[] = [];
                applyLabyrinthEffect(
                    b,
                    action.definition,
                    (count) => {
                        if (count > 0) queuedDraws.push({ type: 'draw-cards', count });
                    },
                    target
                );
                if (action.definition.effect.labyrinth) {
                    ctx.emit({
                        type: 'apply-labyrinth',
                        rule: action.definition.effect.labyrinth.rule,
                        enemySlot: action.enemySlot,
                    });
                }
                if (queuedDraws.length) {
                    ctx.addAllToTop(queuedDraws);
                }
                if (!hadChoice && b.cardChoice) {
                    ctx.emit({ type: 'card-choice-opened', mode: b.cardChoice.mode });
                }
                return;
            }
            case 'copy-last-defense': {
                const followUps: CombatAction[] = [];
                const targetKind = b.lastDefenseCardKind;
                if (targetKind) {
                    for (let copy = 0; copy < action.times; copy++) {
                        followUps.push({
                            type: 'resolve-copied-defense',
                            kind: targetKind,
                            enemySlot: action.enemySlot,
                            preserveDamageBuff: action.preserveDamageBuff,
                        });
                    }
                }
                if (action.preserveDamageBuff) {
                    followUps.push({ type: 'consume-calibration' });
                }
                if (followUps.length) ctx.addAllToTop(followUps);
                return;
            }
            case 'resolve-copied-defense': {
                const definition = this.content.cards[action.kind];
                const effect = definition.effect;
                const target = enemyAt(action.enemySlot);
                const subActions: CombatAction[] = [];
                if (effect.type === 'damage') {
                    const damage = this.attackDamage(action.kind, false, target);
                    if (damage > 0) {
                        subActions.push({
                            type: 'damage-enemy',
                            strength: this.strength,
                            enemySlot: action.enemySlot,
                            amount: damage,
                            consumeCalibration: !action.preserveDamageBuff,
                            sourceCardKind: action.kind,
                            copied: true,
                        });
                    }
                }
                const block = blockAmount(effect);
                if (block > 0) {
                    subActions.push({ type: 'gain-block', amount: block, source: action.kind });
                }
                if (effect.type === 'heal') {
                    subActions.push({ type: 'heal-player', amount: effect.amount });
                }
                if (effect.type === 'draw' || effect.extraDraw) {
                    subActions.push({
                        type: 'draw-cards',
                        count: effect.type === 'draw' ? effect.amount : effect.extraDraw!,
                        requireLivingEnemy: true,
                    });
                }
                if (effect.labyrinth) {
                    subActions.push({
                        type: 'apply-labyrinth',
                        definition,
                        enemySlot: action.enemySlot,
                        requireLivingEnemy: true,
                    });
                }
                if (this.fistEnabled) {
                    subActions.push({ type: 'fist-finisher', definition, copied: true });
                }
                if (subActions.length) ctx.addAllToTop(subActions);
                return;
            }
            case 'consume-calibration': {
                consumeCalibration(b);
                return;
            }
            case 'record-defense-card': {
                b.lastDefenseCardKind = action.kind;
                return;
            }
            case 'fist-support': {
                const before = b.warrior?.generated ?? 0;
                const msg = this.fist.applySupport(b, action.definition, this.handLimit, action.targetId);
                if (b.warrior) this.warrior.generationTriggers(b.warrior,before,ctx);
                if (msg) {
                    outcome.message = msg;
                    ctx.emit({ type: 'fist-support', kind: action.definition.id, message: msg });
                }
                return;
            }
            case 'fist-finisher': {
                this.fist.applyFinisher(b, action.definition, !!action.copied);
                return;
            }
            case 'fist-after-play': {
                const hadChoice = !!b.cardChoice;
                const beforeBlock = b.block;
                const before = b.warrior?.generated ?? 0;
                const combo = this.fist.afterPlay(b, action.card, this.handLimit);
                if (b.warrior) this.warrior.generationTriggers(b.warrior,before,ctx);
                if (b.block > beforeBlock) {
                    if (b.warrior) this.warrior.blockGained(b,b.block - beforeBlock,false,ctx);
                    ctx.emit({
                        type: 'gain-block',
                        amount: b.block - beforeBlock,
                        totalBlock: b.block,
                        source: 'fist-block-bonus',
                    });
                }
                if (combo) {
                    const definition = this.content.cards[action.card.kind];
                    outcome.message = `${definition.name} · ${combo}。`;
                    ctx.emit({ type: 'fist-combo', kind: action.card.kind, message: combo });
                }
                if (!hadChoice && b.cardChoice) {
                    ctx.emit({ type: 'card-choice-opened', mode: b.cardChoice.mode });
                }
                return;
            }
            case 'dispose-played-card': {
                this.queueEnemies(ctx.emit,ctx,outcome)?.afterPlay(action.card,this.playType(action.card.kind));
                if (!this.state.health) return;
                const effect = action.definition.effect;
                let destination: CardDisposalDestination = 'exhausted';
                if (effect.type === 'equip') {
                    destination = 'equipped';
                } else if (
                    !action.definition.oncePerBattle &&
                    !action.card.temporary &&
                    effect.type !== 'power' &&
                    effect.labyrinth?.rule !== 'gain-stamina'
                ) {
                    b.discard.push(action.card);
                    destination = 'discard';
                }
                ctx.emit({
                    type: 'card-disposed',
                    cardId: action.card.id,
                    kind: action.card.kind,
                    destination,
                });
                return;
            }
            case 'check-battle-resolution': {
                const primary = enemyAt(action.primaryEnemySlot);
                if (!hasLivingEnemy(b)) {
                    const enemyDef = resolveEnemySpec(this.state.scenario.enemies, b.enemy);
                    const rewardSupplies = this.winBattle();
                    outcome.message = say('winBonus', enemyDef.title, rewardSupplies);
                    outcome.finishedEarly = true;
                    ctx.emit({
                        type: 'battle-won',
                        enemy: b.enemy,
                        rewardSupplies,
                    });
                    ctx.stop();
                } else if (primary.hp === 0) {
                    outcome.message = say('win', resolveEnemySpec(this.state.scenario.enemies, primary.enemy).title);
                    ctx.emit({
                        type: 'enemy-defeated',
                        enemySlot: action.primaryEnemySlot,
                        enemy: primary.enemy,
                    });
                }
                return;
            }
            case 'end-turn-discard': {
                b.stamina = 0;
                if (b.warrior) {
                    b.warrior.turnStrength = 0;
                    delete b.warrior.freeCards;
                    delete b.warrior.firstAttack;
                    b.warrior.attacks = 0;
                }
                const retained = b.calm?.retained ?? null;
                const effects = activeEffects(b);
                const keep = (card:CombatCard)=>card.id===retained || !!effects?.turn.retained.some(id=>id===card.id);
                let discarded = 0;
                let vanished = 0;
                for (const card of b.hand) {
                    if (keep(card)) continue;
                    if (!card.temporary || !!this.content.cards[card.kind].fist) {
                        b.discard.push(card);
                        discarded += 1;
                    } else {
                        vanished += 1;
                    }
                }
                b.hand = b.hand.filter(keep);
                if (effects) {
                    effects.turn.retained=[];
                    effects.turn.dye={};
                    effects.turn.discounts={};
                    if (effects.playerWeak>0) effects.playerWeak--;
                }
                ctx.emit({ type: 'end-turn-discard', discarded, vanished, retainedId: retained });
                return;
            }
            case 'enemy-attack': {
                const member = members[action.enemySlot];
                if (!member || !member.hp) return;
                if (member.encounter) {
                    this.queueEnemies(ctx.emit,ctx,outcome)!.act(action.enemySlot);
                    // Recoil can defeat the final monster before the next player turn.
                    if (!outcome.finishedEarly && this.state.health > 0 && !hasLivingEnemy(b))
                        ctx.addToTop({type:'check-battle-resolution',primaryEnemySlot:action.enemySlot});
                } else {
                    if (member.armor) member.armor=0;
                    this.receiveStrike(b,action.enemySlot,intentPerHitDamage(member),Math.max(1,member.hits??1),ctx,outcome);
                }
                return;
            }
            case 'enemy-prepare-action': {
                const member = members[action.enemySlot];
                if (!member || !member.hp) return;
                const armorGained = member.intentArmor ?? 0;
                const attackGained = member.intentGrowth ?? 0;
                member.armor = armorGained;
                if (attackGained > 0) {
                    member.attack += attackGained;
                    member.strongAttack += attackGained;
                }
                ctx.emit({
                    type: 'enemy-prepare-action',
                    enemySlot: action.enemySlot,
                    armorGained,
                    attackGained,
                });
                return;
            }
            case 'counter-damage': {
                const member = members[action.enemySlot];
                if (!member || !member.hp) return;
                outcome.counterDamage += action.amount;
                const armor = member.armor ?? 0;
                const armorBlocked = Math.min(armor, action.amount);
                if (armorBlocked > 0) member.armor = armor - armorBlocked;
                const hpDamage = Math.max(0, action.amount - armorBlocked);
                member.hp = Math.max(0, member.hp - hpDamage);
                ctx.emit({
                    type: 'counter-damage',
                    enemySlot: action.enemySlot,
                    remainingArmor: member.armor ?? 0,
                    amount: action.amount,
                    ...(armorBlocked > 0 ? { armorBlocked } : {}),
                    remainingHp: member.hp,
                    fromFist: action.fromFist,
                });
                if (!hasLivingEnemy(b)) {
                    const rewardSupplies = this.winBattle();
                    outcome.message = action.fromFist
                        ? say('counterKill', outcome.counterDamage)
                        : say('shieldKill');
                    outcome.finishedEarly = true;
                    ctx.emit({
                        type: 'battle-won',
                        enemy: b.enemy,
                        rewardSupplies,
                    });
                    ctx.stop();
                }
                return;
            }
            case 'advance-enemy-intent': {
                const member = members[action.enemySlot];
                if (!member || member.encounter) return;
                advanceEnemyIntent(member);
                return;
            }
            case 'pause-enemy-phase': {
                const nextMember = members[action.nextEnemySlot];
                // A queued end-of-turn attack can defeat this enemy before its turn.
                if (!nextMember.hp) return;
                b.pendingEnemy = action.nextEnemySlot;
                outcome.message = say('enemyTurn', resolveEnemySpec(this.state.scenario.enemies, nextMember.enemy).title);
                outcome.finishedEarly = true;
                ctx.stop();
                return;
            }
            case 'advance-turn': {
                delete b.pendingEnemy;
                for (const enemy of battleEnemies(b)) {
                    if (enemy.bloodErosionTurns) enemy.bloodErosionTurns--;
                }
                const effects=activeEffects(b);
                if (effects) {
                    this.suitFlow(ctx.emit).cards.finishEnemyTurn();
                    if (effects.playerVulnerable>0) effects.playerVulnerable--;
                }
                if (b.calm) advanceCalmRound(b.calm);
                if (!b.warrior?.powers.keepBlock) b.block = 0;
                b.turn++;
                ctx.addToTop({ type: 'begin-player-turn', draw: true });
                return;
            }
            case 'begin-player-turn': {
                b.stamina = b.maxStamina + (b.turn === 1 ? relicBonus(this.state,'wind_wheel') : 0);
                if (b.encounter) {
                    if (this.state.entryTier === 'low' && (b.turn-1)%SUIT_BALANCE.lowBonusInterval===0)
                        b.stamina += SUIT_BALANCE.lowEntryBonus;
                    this.queueEnemies()?.beginTurn();
                }
                this.fist.resetTurn(b);
                delete b.lastDefenseCardKind;
                b.attackedThisTurn = false;
                if (b.warrior) {
                    if (b.warrior.powers.shock) ctx.addToTop({type:'check-battle-resolution',primaryEnemySlot:0});
                    const scripted = !!activeEffects(b);
                    this.warrior.beginTurn(b,ctx,action.draw !== false,scripted);
                    if (scripted && action.draw !== false) this.suitFlow(ctx.emit).cards.startTurn();
                    return;
                }
                const weapons = this.weapons(b);
                for (const weapon of weapons) {
                    const readyTurn = b.weaponTurns?.[weapon.id] ?? b.equippedTurn;
                    const interval = this.content.cards[weapon.kind].generateEvery ?? 1;
                    if (b.turn <= readyTurn || (b.turn - readyTurn) % interval !== 0) continue;
                    for (const kind of generatedCards(this.content.cards[weapon.kind].effect))
                        this.generatedCard(b, kind);
                }
                ctx.emit({ type: 'turn-started', turn: b.turn, stamina: b.stamina });
                if (action.draw !== false) {
                    if (activeEffects(b)) this.suitFlow(ctx.emit).cards.startTurn();
                    else ctx.addToTop({ type: 'draw-cards', count: this.turnDraw, normal:true });
                }
                return;
            }
            case 'apply-opening-bonuses': {
                if (b.calm && OPENING_FREE_SKILL && hasRelic(this.state, 'keeper_watch')) {
                    b.calm.freeSkill = true;
                }
                const bonuses: CombatAction[] = [];
                const armor = relicBonus(this.state,'scale_shield');
                const draw = relicBonus(this.state,'quill_book');
                if (armor) bonuses.push({type:'gain-block',amount:armor,source:'relic:scale_shield'});
                if (draw) bonuses.push({type:'draw-cards',count:draw});
                if (this.state.campSkills?.length) {
                    for (const skill of CAMP_SKILLS) {
                        if (this.state.campSkills.indexOf(skill.id) < 0) continue;
                        if (skill.openingBlock) {
                            bonuses.push({
                                type: 'gain-block',
                                amount: skill.openingBlock,
                                source: `camp-skill:${skill.id}`,
                            });
                        }
                        if (skill.openingDraw) {
                            bonuses.push({ type: 'draw-cards', count: skill.openingDraw });
                        }
                    }
                }
                if (bonuses.length) ctx.addAllToTop(bonuses);
                return;
            }
        }
    }
    winBattle(): number {
        const battle = this.state.battle!,
            encounter = battle.encounter,
            definition = encounter && encounter.version !== 2
                ? PREVIOUS_ENEMIES[battle.enemy]
                : resolveEnemySpec(this.state.scenario.enemies, battle.enemy);
        const group = encounter?.version === 2 ? pairBudget(encounter.group) : undefined;
        const map = this.state.extractionMap;
        const role = map?.map.nodes.find(n=>n.id===map.currentNodeId)?.role;
        const bounty = role==='elite' || role==='boss' ? relicBonus(this.state,'hunter_badge') : 0;
        const reward = Math.min(MAX_SUPPLY_POINTS - this.state.supplies, (group?.supplies ?? definition.rewardSupplies) + bounty);
        const heal = relicBonus(this.state,'victory_bell');
        if (heal) this.state.health = Math.min(playerMaxHealth(this.state.scenario),this.state.health+heal);
        this.state.battle = null;
        this.ports.win(reward, group?.rewardChoices ?? definition.rewardChoices,
            battle.fist?.unlockedHere ?? []);
        return reward;
    }
}
