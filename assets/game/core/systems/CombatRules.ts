import { CardSet } from '../content/ContentRegistry';
import { GameScenario, playerMaxHealth } from '../content/GameScenario';
import { fistFinisherFor, fistTargetMatches } from '../content/FistCards';
import { LABYRINTH_GROUP_HEALTH, battleEnemies, defaultEnemyPlan, hasLivingEnemy, intentDamage, isLabyrinthEnemy, nextEnemyAction, nextEnemyStep, type BattleEnemy } from '../content/LabyrinthEnemies';
import { Random } from '../Random';
import { ActionResult, CardKind, CombatCard, OwnedCard } from '../RulesTypes';
import {
    blockAmount,
    CardConditionState,
    CardDefinition,
    generatedCards,
    hasBlockEffect,
    hasCardCondition,
} from '../content/CardCatalog';
import { InventoryRules } from './InventoryRules';
import { RuleFeedback, CombatState } from './RuleContext';
import { entryTier } from '../content/EntryTiers';
import { CAMP_SKILLS, ownsRelic } from '../content/GateCamp';
import { FistCombat } from './FistCombat';
import {
    advanceCalmRound, applyLabyrinthEffect, bloodErosionDamage, consumeCalibration, consumeDiscount,
    initialCalm, labyrinthDamage, staminaCost,
} from './LabyrinthCombat';
export class CombatRules {
    private readonly fist: FistCombat;

    constructor(
        private readonly state: CombatState,
        private readonly feedback: RuleFeedback,
        private readonly content: CardSet,
        private readonly inventory: InventoryRules,
        private readonly random: Random,
        private readonly newId: (prefix: string) => string,
        private readonly fail: (reason: string) => void,
        private readonly scenario: GameScenario,
        private readonly currentNode: () => string,
        private readonly completeBattle: (source: string, amount: number, choices: number, unlocked: readonly CardKind[]) => void
    ) {
        this.fist = new FistCombat(state, content, random, newId);
    }
    private get fistEnabled(): boolean {
        return !!this.content.fist;
    }
    private readonly handLimit = 10;
    private readonly turnDraw = 4;
    private weapons(b: NonNullable<CombatState['battle']>): CombatCard[] {
        return b.weapons ?? (b.weapon ? [b.weapon] : []);
    }
    private weaponSlots(kind: CardKind): number {
        return this.content.cards[kind].weaponSlots ?? 1;
    }
    private usedWeaponSlots(b: NonNullable<CombatState['battle']>): number {
        return this.weapons(b).reduce((total, card) => total + this.weaponSlots(card.kind), 0);
    }
    private shieldSpearEquipped(b: NonNullable<CombatState['battle']>): boolean {
        return this.weapons(b).some((card) => this.weaponSlots(card.kind) === 2);
    }
    get strength(): number {
        const battle = this.state.battle;
        if (!battle) return 0;
        const equipped = this.weapons(battle).reduce(
            (highest, weapon) => Math.max(highest, this.content.cards[weapon.kind].effect.equippedStrength ?? 0),
            0
        );
        return equipped + (battle.gainedStrength ?? 0);
    }
    private chargedEffect(effect: CardDefinition['effect']) {
        const battle = this.state.battle, rage = effect.rage;
        return battle && rage && this.shieldSpearEquipped(battle) &&
            (battle.rage ?? 0) >= rage.threshold ? rage : undefined;
    }
    private addRage(b: NonNullable<CombatState['battle']>, amount = 1): void {
        if (!this.shieldSpearEquipped(b) || !amount) return;
        b.rage = Math.min(5, (b.rage ?? 0) + amount);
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
        if (slots === 2) {
            for (const previous of current) this.discardReplacedWeapon(b, previous);
            current.splice(0, current.length);
            b.rage = 0;
        } else {
            while (current.length && this.usedWeaponSlots(b) + slots > 2) {
                const replaceIndex = replaceId ? current.findIndex((weapon) => weapon.id === replaceId) : 0;
                const replaced = current.splice(replaceIndex >= 0 ? replaceIndex : 0, 1)[0];
                if (this.weaponSlots(replaced.kind) === 2) b.rage = 0;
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
    }
    private generatedCard(b: NonNullable<CombatState['battle']>, kind: CardKind): void {
        const generated: CombatCard = {
            id: this.newId('slash'),
            kind,
            temporary: true,
        };
        if (b.hand.length < this.handLimit) b.hand.push(generated);
    }
    private applyDamage(
        amount: number,
        b: NonNullable<CombatState['battle']>,
        target: BattleEnemy,
        consumeDamageBuff = true
    ): void {
        target.hp = Math.max(0, target.hp - amount);
        this.addRage(b);
        if (consumeDamageBuff) consumeCalibration(b);
        b.attackedThisTurn = true;
    }
    private applyBlock(amount: number, b: NonNullable<CombatState['battle']>): void {
        b.block += amount;
    }
    private copyDefenseEffect(
        kind: CardKind,
        b: NonNullable<CombatState['battle']>,
        target: BattleEnemy,
        preserveDamageBuff = false
    ): void {
        const definition = this.content.cards[kind];
        const effect = definition.effect;
        const damage = effect.type === 'damage' ? this.attackDamage(kind, false, target) : 0;
        if (damage > 0) this.applyDamage(damage, b, target, !preserveDamageBuff);
        const block = blockAmount(effect);
        if (block > 0) this.applyBlock(block, b);
        if (effect.type === 'heal')
            this.state.health = Math.min(playerMaxHealth(this.scenario), this.state.health + effect.amount);
        if (hasLivingEnemy(b) && (effect.type === 'draw' || effect.extraDraw))
            this.drawCards(effect.type === 'draw' ? effect.amount : effect.extraDraw!);
        if (hasLivingEnemy(b)) applyLabyrinthEffect(b, definition, (count) => this.drawCards(count), target);
        if (this.fistEnabled) this.fist.applyFinisher(b, definition, true);
    }
    get incomingDamage(): number {
        const b = this.state.battle;
        return b ? battleEnemies(b).slice(b.pendingEnemy ?? 0).reduce((sum, member) => sum + intentDamage(member), 0) : 0;
    }
    combatCard(card: OwnedCard): CombatCard {
        return { id: card.id, kind: card.kind, origin: card.id, temporary: false };
    }
    private spawnEnemy(enemy: string, offset = 0, groupHealth?: number): BattleEnemy {
        const definition = this.scenario.enemies[enemy];
        if (!definition) throw new Error('缺少敌人定义：' + enemy);
        const plan = isLabyrinthEnemy(enemy)
            ? this.content.catalog.labyrinth?.enemyActions?.[enemy] ?? defaultEnemyPlan(enemy)
            : undefined;
        const index = plan ? offset % plan.actions.length : 0;
        const firstAction = plan?.actions[index] ?? 'attack';
        const hp = groupHealth ?? definition.hp;
        return {
            enemy, hp, maxHp: hp,
            attack: plan?.attack ?? definition.attack,
            strongAttack: plan?.strongAttack ?? definition.strongAttack,
            intent: firstAction === 'prepare' ? 'prepare' : 'attack', boosted: firstAction === 'heavy',
            ...(plan ? { enemySequence: { actions: plan.actions.slice(), index, loopStart: plan.loopStart } } : {}),
        };
    }
    startBattle(enemy: string, companions?: readonly string[]): void {
        const groupHealth = companions?.length
            ? LABYRINTH_GROUP_HEALTH[[enemy, ...companions].join('+')] : undefined;
        this.state.phase = 'battle';
        this.state.battle = {
            ...this.spawnEnemy(enemy, 0, groupHealth?.[0]),
            ...(companions?.length ? { companions: companions.map((id, i) => this.spawnEnemy(id, i + 1, groupHealth?.[i + 1])) } : {}),
            stamina: 0,
            maxStamina: entryTier(this.state.entryTier)?.stamina ?? 1,
            turn: 1,
            block: 0,
            draw: this.random.shuffle(this.inventory.usableCards.map((c) => this.combatCard(c))),
            hand: [],
            discard: [],
            weapons: [],
            weaponTurns: {},
            rage: 0,
            weapon: null,
            equippedTurn: 0,
            calm: initialCalm(),
        };
        this.beginPlayerTurn();
        if (this.state.battle.calm && ownsRelic(this.state, 'keeper_watch'))
            this.state.battle.calm.freeSkill = true;
        if (this.state.campSkills?.length) {
            for (const skill of CAMP_SKILLS) {
                if (this.state.campSkills.indexOf(skill.id) < 0) continue;
                this.state.battle.block += skill.openingBlock ?? 0;
                if (skill.openingDraw) this.drawCards(skill.openingDraw);
            }
        }
    }
    attackDamage(kind: string, playedCard = true, target?: BattleEnemy): number {
        const card = this.content.cards[kind], effect = card.effect,
            b = this.state.battle;
        if (effect.type !== 'damage') return 0;
        const triggered =
            effect.bonusWhen === 'after-attack'
                ? b?.attackedThisTurn
                : effect.bonusWhen === 'behind-cover' && (b?.block ?? 0) >= 4;
        const rage = playedCard ? this.chargedEffect(effect) : undefined;
        const base = rage?.damage ?? (effect.amount + (triggered ? (effect.bonus ?? 0) : 0));
        const factionBonus = card.fist ? (b?.fist?.damageBonus ?? 0) : 0;
        const damage = (base + this.strength + factionBonus) * (effect.hits ?? 1);
        if (!b) return damage;
        const enemy = target ?? battleEnemies(b).find(member => member.hp > 0) ?? b;
        const extra = rage?.damagePercentMaxHp ? Math.ceil(enemy.maxHp * rage.damagePercentMaxHp) : 0;
        return labyrinthDamage(b, card, damage) + extra + (playedCard ? bloodErosionDamage(enemy) : 0);
    }
    cardCost(kind: string): number {
        return staminaCost(this.content.cards[kind], this.state.battle?.calm);
    }
    resolveChoice(id: string | null): ActionResult {
        const battle = this.state.battle, choice = battle?.cardChoice;
        if (!battle || !choice || (id !== null && choice.ids.indexOf(id) < 0))
            return this.feedback.result(false, '这次选牌已结束或卡牌不可选。');
        if (choice.mode === 'replace-weapon') {
            const pending = battle.pendingEquip && battle.hand.find((card) => card.id === battle.pendingEquip);
            const replacement = id && this.weapons(battle).find((card) => card.id === id);
            if (id === null) {
                delete battle.pendingEquip;
                delete battle.cardChoice;
                return this.feedback.result(true, '已取消替换。');
            }
            if (!pending || !replacement)
                return this.feedback.result(false, '请选择要替换的武器。');
            const cost = this.cardCost(pending.kind);
            if (this.state.battle!.stamina < cost)
                return this.feedback.result(false, '体力不足，无法替换武器。');
            delete battle.pendingEquip;
            delete battle.cardChoice;
            return this.commitPlay(battle, pending, cost, { replaceWeapon: replacement.id });
        }
        if (choice.mode === 'deck-discovery' || choice.mode === 'fist-discovery') {
            const message = id === null ? '已略过连击发现。'
                : this.fist.resolveDiscovery(battle, choice.mode, id, this.handLimit);
            if (!message) return this.feedback.result(false, '这张牌已移动。');
            delete battle.cardChoice;
            return this.feedback.result(true, message);
        }
        if (choice.mode === 'switch-stance' || choice.mode === 'recover-stamina') {
            if (id === null) {
                delete battle.cardChoice;
                return this.feedback.result(true, '已取消出牌。');
            }
            const pending = battle.hand.find((card) => card.id === choice.sourceId);
            const target = battle.hand.find((card) => card.id === id);
            if (!pending || !target || !fistTargetMatches(choice.mode, this.content.cards[target.kind]))
                return this.feedback.result(false, '这张基础招式已不可选。');
            const cost = this.cardCost(pending.kind);
            if (battle.stamina < cost)
                return this.feedback.result(false, '体力不足。');
            delete battle.cardChoice;
            return this.commitPlay(battle, pending, cost, { targetId: target.id });
        }
        if (id !== null) {
            const source = choice.mode === 'discard-to-top' ? battle.discard : battle.hand;
            const index = source.findIndex((card) => card.id === id);
            if (index < 0) return this.feedback.result(false, '这张牌已移动。');
            if (choice.mode === 'discard-to-top') battle.draw.unshift(source.splice(index, 1)[0]);
            else battle.calm!.retained = id;
        }
        delete battle.cardChoice;
        return this.feedback.result(true, id === null ? '已略过。'
            : choice.mode === 'discard-to-top' ? '已放到抽牌堆顶。' : '这张牌会留到下一回合。');
    }
    drawCards(count: number): void {
        const b = this.state.battle!;
        for (let i = 0; i < count && b.hand.length < this.handLimit; i++) {
            if (!b.draw.length) {
                b.draw = this.random.shuffle(b.discard);
                b.discard = [];
            }
            const card = b.draw.shift();
            if (!card) break;
            b.hand.push(card);
        }
    }
    beginPlayerTurn(draw = true): void {
        const b = this.state.battle!;
        b.stamina = b.maxStamina;
        this.fist.resetTurn(b);
        delete b.lastDefenseCardKind;
        b.attackedThisTurn = false;
        const weapons = this.weapons(b);
        for (const weapon of weapons) {
            const readyTurn = b.weaponTurns?.[weapon.id] ?? b.equippedTurn;
            if (b.turn <= readyTurn) continue;
            for (const kind of generatedCards(this.content.cards[weapon.kind].effect))
                this.generatedCard(b, kind);
        }
        if (draw) this.drawCards(this.turnDraw);
    }
    cardBlocked(card: CombatCard): string {
        const battle = this.state.battle;
        if (battle?.pendingEnemy !== undefined) return '敌人正在行动';
        if (battle?.cardChoice) return '先完成选牌';
        const definition = this.content.cards[card.kind], effect = definition.effect;
        if ((battle?.stamina ?? 0) < this.cardCost(card.kind)) return '体力不足';
        if (effect.type === 'none') return '遗物不能在战斗中使用';
        if (effect.type === 'equip') {
            const slots = this.weaponSlots(card.kind), used = this.usedWeaponSlots(battle!);
            if (slots === 2 && used === 2 && card.kind === battle?.weapon?.kind)
                return '这件武器已经装备。';
            if (slots > 2 || (slots === 2 && used > 2)) return '武器槽不足';
        }
        if (effect.type === 'heal' && this.state.health >= playerMaxHealth(this.scenario)) return '血量已满';
        if (definition.fist) {
            if (!this.fistEnabled || !battle) return '当前章节没有拳流派规则';
            return this.fist.blocked(battle, definition);
        }
        return '';
    }
    cardConditionState(card: CombatCard): CardConditionState {
        const definition = this.content.cards[card.kind];
        if (!definition || !hasCardCondition(definition)) return 'none';
        const b = this.state.battle;
        if (!b) return 'unmet';
        const effect = definition.effect;
        let met = false;
        if (effect.bonusWhen === 'after-attack') met = !!b.attackedThisTurn;
        else if (effect.bonusWhen === 'behind-cover') met = b.block >= 4;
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
            return this.feedback.result(false, '当前不在战斗中。');
        const b = this.state.battle;
        const index = b.hand.findIndex((c) => c.id === id);
        if (index < 0) return this.feedback.result(false, '卡牌已不在手中。');
        const card = b.hand[index];
        const definition = this.content.cards[card.kind], effect = definition.effect, cost = this.cardCost(card.kind);
        const reason = this.cardBlocked(card);
        if (reason) return this.feedback.result(false, reason);
        const members = battleEnemies(b);
        const target = targetSlot === undefined ? members.find(member => member.hp > 0) : members[targetSlot];
        if (!target || target.hp <= 0 || (targetSlot !== undefined && !Number.isInteger(targetSlot)))
            return this.feedback.result(false, '该敌人已不可选。');
        if (
            effect.type === 'equip' &&
            this.weaponSlots(card.kind) === 1 &&
            this.usedWeaponSlots(b) === 2
        ) {
            b.pendingEquip = card.id;
            b.cardChoice = { mode: 'replace-weapon', ids: this.weapons(b).map((weapon) => weapon.id) };
            return this.feedback.result(true, '请选择要替换的武器。');
        }
        if (definition.fist) {
            const choice = this.fist.targetChoice(b, card);
            if (choice) {
                b.cardChoice = choice;
                return this.feedback.result(true, '请选择要使用的基础招式。');
            }
        }
        return this.commitPlay(b, card, cost, { enemy: target });
    }

    private commitPlay(
        b: NonNullable<CombatState['battle']>,
        card: CombatCard,
        cost: number,
        options: { targetId?: string; replaceWeapon?: string; enemy?: BattleEnemy } = {}
    ): ActionResult {
        const definition = this.content.cards[card.kind], effect = definition.effect;
        const enemy = options.enemy ?? battleEnemies(b).find(member => member.hp > 0)!;
        const index = b.hand.indexOf(card);
        b.hand.splice(index, 1);
        if (b.calm?.retained === card.id) b.calm.retained = null;
        b.stamina -= cost;
        consumeDiscount(definition, b.calm);
        let message = `${definition.name}已生效。`;
        if (effect.type === 'equip') {
            this.equipCard(b, card, options.replaceWeapon);
            if (options.replaceWeapon) message = `${definition.name}已装备。`;
        } else {
            if (effect.type === 'damage') {
                const rage = this.chargedEffect(effect);
                const damage = this.attackDamage(card.kind, true, enemy);
                if (rage) this.consumeRage(b);
                const preserveDamageBuff = !!rage?.copyDefenseTimes && !!b.calm?.calibrated;
                this.applyDamage(damage, b, enemy, !preserveDamageBuff);
                if (effect.block) this.applyBlock(effect.block, b);
                if (rage?.copyDefenseTimes) {
                    const target = b.lastDefenseCardKind;
                    if (target) {
                        for (let copy = 0; copy < rage.copyDefenseTimes; copy++)
                            this.copyDefenseEffect(target, b, enemy, preserveDamageBuff);
                    }
                    if (preserveDamageBuff) consumeCalibration(b);
                }
            } else if (effect.type === 'block') this.applyBlock(effect.amount, b);
            if (effect.type === 'heal')
                this.state.health = Math.min(playerMaxHealth(this.scenario), this.state.health + effect.amount);
            if (effect.type === 'strength')
                b.gainedStrength = (b.gainedStrength ?? 0) + effect.amount;
            if (hasLivingEnemy(b) && (effect.type === 'draw' || effect.extraDraw))
                this.drawCards(effect.type === 'draw' ? effect.amount : effect.extraDraw!);
            if (hasLivingEnemy(b)) applyLabyrinthEffect(b, definition, (count) => this.drawCards(count), enemy);
            if (hasBlockEffect(effect)) b.lastDefenseCardKind = card.kind;
            if (definition.fist?.type === 'support')
                message = this.fist.applySupport(b, definition, this.handLimit, options.targetId) || message;
        }
        if (this.fistEnabled) {
            const combo = this.fist.afterPlay(b, card, this.handLimit);
            if (combo) message = `${definition.name} · ${combo}。`;
        }
        if (effect.type !== 'equip' && !definition.oncePerBattle &&
            !card.temporary &&
            effect.type !== 'power' && effect.labyrinth?.rule !== 'gain-stamina')
            b.discard.push(card);
        if (!hasLivingEnemy(b)) {
            const enemy = this.scenario.enemies[b.enemy];
            this.winBattle();
            return this.feedback.result(
                true,
                `击败${enemy.title} · 物资 +${enemy.rewardSupplies}`
            );
        } else if (enemy.hp === 0) {
            return this.feedback.result(true, `击败${this.scenario.enemies[enemy.enemy].title}。`);
        }
        return this.feedback.result(true, message);
    }
    endTurn(slot?: number, turn?: number): ActionResult {
        if (this.state.phase !== 'battle' || !this.state.battle)
            return this.feedback.result(false, '当前不在战斗中。');
        const b = this.state.battle;
        if (b.cardChoice) return this.feedback.result(false, '先完成选择。');
        const members = battleEnemies(b);
        const next = b.pendingEnemy ?? members.findIndex(member => member.hp > 0);
        if (slot !== undefined && (slot !== next || turn !== b.turn)) return this.feedback.result(false, '该敌人当前不能行动。');
        if (b.pendingEnemy === undefined) {
            b.stamina = 0;
            const retained = b.calm?.retained;
            b.discard.push(...b.hand.filter((card) => card.id !== retained &&
                (!card.temporary || !!this.content.cards[card.kind].fist)));
            b.hand = b.hand.filter((card) => card.id === retained);
        }
        if (b.calm?.deferred === 'scheduled') {
            this.nextTurn(b);
            return this.feedback.result(true, '敌人原定动作暂缓，进入额外回合。');
        }
        let counterDamage = 0;
        for (let index = next; index < members.length; index++) {
            const member = members[index];
            if (!member.hp) continue;
            if (slot !== undefined && index !== slot) {
                b.pendingEnemy = index;
                return this.feedback.result(true, `${this.scenario.enemies[member.enemy].title}即将行动。`);
            }
            if (member.intent === 'attack') {
                const incoming = intentDamage(member), damage = Math.max(0, incoming - b.block);
                b.block = Math.max(0, b.block - incoming);
                this.state.health = Math.max(0, this.state.health - damage);
                if (this.state.health === 0) {
                    this.fail('血量耗尽，本次探索失败。');
                    return this.feedback.result(true, '探索失败，已撤回营地。');
                }
                const fistCounter = this.fist.counterDamage(b, incoming, damage === 0, member);
                const calmCounter = damage === 0 && b.calm?.deferred === 'extra-turn' ? b.calm.counter : 0;
                const counter = fistCounter + calmCounter +
                    (calmCounter ? bloodErosionDamage(member, member.hp - fistCounter) : 0);
                counterDamage += counter;
                if (counter) {
                    member.hp = Math.max(0, member.hp - counter);
                    if (!hasLivingEnemy(b)) {
                        this.winBattle();
                        return this.feedback.result(true, fistCounter ? `反击 ${counterDamage} 点，击败敌人。` : '回流盾反击击败敌人。');
                    }
                }
            }
            const nextAction = nextEnemyAction(member);
            if (member.enemySequence) member.enemySequence.index = nextEnemyStep(member.enemySequence);
            member.intent = nextAction === 'prepare' ? 'prepare' : 'attack';
            member.boosted = nextAction === 'heavy';
        }
        delete b.pendingEnemy;
        this.nextTurn(b);
        return this.feedback.result(true, `${counterDamage ? `反击 ${counterDamage} 点 · ` : ''}第 ${b.turn} 回合，你先行动。`);
    }
    private nextTurn(battle: NonNullable<CombatState['battle']>): void {
        for (const enemy of battleEnemies(battle)) if (enemy.bloodErosionTurns) enemy.bloodErosionTurns--;
        if (battle.calm) advanceCalmRound(battle.calm);
        battle.block = 0;
        battle.turn++;
        this.beginPlayerTurn();
    }
    winBattle(): void {
        const battle = this.state.battle!, definition = this.scenario.enemies[battle.enemy];
        this.state.battle = null;
        this.completeBattle(this.currentNode(), definition.rewardSupplies, definition.rewardChoices,
            battle.fist?.unlockedHere ?? []);
    }
}
