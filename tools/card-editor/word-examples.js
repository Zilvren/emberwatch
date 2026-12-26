import { deckCount } from './card-ownership.js';
import { work, ui } from './workshop.js';
import { generatedCards, moveNames, fetchNames } from '/shared/card-text.js';
import { renderText, gameValues } from '/shared/rule-text.js';

// A preview may use a real example card. Never invent a number for a battle or inventory that is not running.
function exampleValues() {
    const t = work.data,
        group = ui.textGroup,
        key = ui.textKey;
    const cards = t.cards.cards,
        { combat, fist } = t.limits;
    const byId = Object.fromEntries(cards.map((c) => [c.id, c]));
    const chosen = cards[ui.card];
    const find = (condition) => (chosen && condition(chosen) ? chosen : cards.find(condition));
    const effect = (type) => find((c) => c.effect.type === type)?.effect;
    const supply = find((c) => c.role === 'supply') ?? t.rewards.spareParts;
    const skill = t.camp.skills[0],
        relic = Object.values(t.camp.relics)[0],
        task = t.camp.tasks['enter-labyrinth'];
    const tier = t.camp.entryTiers.standard;
    const { initialDay } = t.chapter;
    const {
        startingHealth: initialHealth,
        startingHealth: maxHealth,
        initialSupplies,
        recovery,
    } = t['suit-expedition'];
    const monster = t['suit-enemies'].enemies[ui.suitMonster];
    const total = deckCount();
    const selectedRoom = t.chapter.nodes[ui.room];
    const room = (type) =>
        selectedRoom?.type === type
            ? selectedRoom
            : Object.values(t.chapter.nodes).find((c) => c.type === type);
    const stock = t.rewards.spareParts;
    const time = t.motion.cards.tooltipDelay;
    if (group === 'CardCatalog' || group === 'CardViewModel' || group === 'CardText') {
        const rule = {
            erosion: 'blood-erosion',
            calm: 'calm',
            temporaryCalm: 'temporary-calm',
            stamina: 'gain-stamina',
            calmBlock: 'calm-block',
            drawOnDefer: 'draw-on-defer',
            convertBlock: 'temporary-to-block',
            raiseCalm: 'raise-calm-limit',
            blockSpent: 'block-per-spent-calm',
            deferAttack: 'deferred-damage',
            deferDraw: 'deferred-draw',
            counter: 'deferred-counter',
        }[key];
        if (rule) {
            const lab = find((c) => c.effect.labyrinth?.rule === rule)?.effect.labyrinth;
            return rule === 'calm-block' ? [lab?.threshold, lab?.amount] : [lab?.amount];
        }
        const w = find(
            (c) =>
                c.effect.type === 'equip' &&
                (key === 'eachMany'
                    ? generatedCards(c.effect).length > 1
                    : key === 'eachOne'
                      ? generatedCards(c.effect).length === 1
                      : true)
        );
        const generated = w ? generatedCards(w.effect).map((id) => byId[id]?.name ?? id) : [];
        const gear = find((c) => c.effect.equippedStrength)?.effect.equippedStrength;
        const strength = w?.effect.equippedStrength
            ? renderText(t.texts.groups.CardCatalog.armedStrength, gameValues, [
                  w.effect.equippedStrength,
              ])
            : '';
        const multi = find((c) => c.effect.hits)?.effect;
        const base = effect('damage')?.amount;
        const block = find((c) => c.effect.block)?.effect.block;
        const interval = find(
            (c) => c.effect.type === 'equip' && c.generateEvery > 1
        )?.generateEvery;
        const rage = find((c) => c.effect.rage)?.effect.rage;
        return {
            hit: [base],
            damage: [base],
            multiHit: [multi?.amount, multi?.hits],
            multiDamage: [multi?.amount, multi?.hits],
            totalDamage: [multi ? multi.amount * multi.hits : undefined, multi?.hits],
            gainBlock: [block],
            getBlock: [block],
            extraDraw: [find((c) => c.effect.extraDraw)?.effect.extraDraw],
            drawAmount: [effect('draw')?.amount],
            blockAmount: [effect('block')?.amount],
            gainStrength: [effect('strength')?.amount],
            healAmount: [effect('heal')?.amount],
            armedStrength: [gear],
            equippedStrength: [gear],
            intervalProducts: [strength, interval, generated.join('」「')],
            products: [strength, generated.join('」「')],
            interval: [interval],
            generated: [generated.join('」「')],
            eachOne: [generated.length],
            eachMany: [generated.length],
            derivative: [generated[0]],
            supplyValue: [supply.supplyValue],
            redeem: [supply.supplyValue],
            weight: [supply.weight, supply.tag],
            erosionTip: [combat.bloodErosionPercent],
            fetchHook: [fetchNames(byId, fist.fetch)],
            switchStance: [moveNames(byId, fist.stance, '和')],
            threshold: [rage?.threshold],
            period: [interval],
            cycle: [interval],
            retaliate: [find((c) => c.fist?.counter?.extra)?.fist.counter.extra],
        }[key];
    }
    const defs = {
        SurvivalGame: { taskDone: [task.title, task.rewardSupplies] },
        FistCombat: {
            needPair: [moveNames(byId, fist.stance)],
            missingHook: [fetchNames(byId, fist.fetch)],
            recover: [combat.fistRecovery],
        },
        RewardSelection: {
            recoverHint: [combat.fistRecovery, combat.temporaryFistRecovery],
            hover: [time],
        },
        BattlePilePanel: { orderDraw: [time], orderDiscard: [time] },
        StatusBarModel: { day: [initialDay], deck: [total] },
        EntrySelection: {
            available: [initialSupplies],
            remaining: [Math.max(0, initialSupplies - tier.cost)],
            budget: [tier.stamina],
            alternating: [
                t.camp.entryTiers.low.stamina,
                t.camp.entryTiers.low.stamina + t['suit-expedition'].lowEntryBonus,
            ],
            cycleBudget: [
                t.camp.entryTiers.low.stamina,
                t['suit-expedition'].lowBonusInterval,
                t['suit-expedition'].lowEntryBonus,
            ],
            suitTier: [tier.name, tier.cost, tier.stamina],
            tier: [tier.name, '入场 ' + tier.cost + ' 物资', tier.stamina],
            summary: [tier.name, tier.cost, Math.max(0, initialSupplies - tier.cost), tier.stamina],
            start: [tier.cost],
            price: [tier.cost],
            supplies: [initialSupplies],
            missing: [Math.max(0, tier.cost - initialSupplies)],
        },
        CampSkillTree: { cost: [skill.cost, initialSupplies] },
        CampViewModel: {
            day: [initialDay],
            reward: [task.rewardSupplies],
            paid: [task.rewardSupplies],
        },
        GateCamp: {
            needs: [skill.name],
            missing: [Math.max(0, skill.cost - initialSupplies)],
            insufficient: [Math.max(0, relic.price - initialSupplies)],
        },
        CampWarehouse: { price: [supply.supplyValue] },
        CampRelicShop: {
            buy: [relic.price],
            price: [relic.price, '×' + relic.initialStock],
            supplies: [initialSupplies],
        },
        ExplorationRules: {
            fee: [room('scavenge')?.cost, initialSupplies],
            enter: [selectedRoom?.title],
            healed: [recovery],
        },
        GameRenderer: {
            staminaHint: [tier.stamina],
            health: [initialHealth, maxHealth],
            restDay: [initialDay],
            restore: [recovery],
            fee: [room('scavenge')?.cost],
            rageCount: [undefined, combat.rageLimit],
        },
        CombatRules: {
            win: [monster?.title],
            winBonus: [monster?.title, monster?.supplies],
            enemyTurn: [monster?.title],
        },
        EnemyIntent: {
            charged: [
                monster
                    ? Math.max(...monster.cycle.map((v) => (Array.isArray(v) ? v[0] * v[1] : v)))
                    : undefined,
            ],
        },
        ShelterRules: {
            learned: [skill.name],
            sold: [supply.name, supply.supplyValue],
            redeemed: [stock.name, stock.supplyValue],
        },
        PopupPresenter: { restartTitle: [initialDay], deck: [total] },
        WorldText: { requires: [skill.name] },
        ShelterSummaryModel: { supplies: [initialSupplies] },
    };
    return defs[group]?.[key];
}
export const example = (index) => exampleValues()?.[index] ?? '〈运行时〉';
