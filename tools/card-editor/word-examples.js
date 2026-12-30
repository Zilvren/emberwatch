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
    const roster = t['suit-enemies'].enemies;
    const monster = roster[ui.suitMonster];
    const rosterTraits=t['suit-traits'].traits;
    const currentTrait=rosterTraits[ui.suitMonster];
    const basicAttack = monster?.cycle.find((a) => typeof a === 'number');
    const repeatedAttack = monster?.cycle.find(Array.isArray);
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
            erosionTip: [combat.bloodErosionPercent, combat.bloodErosionCap],
            fetchHook: [fetchNames(byId, fist.fetch)],
            switchStance: [moveNames(byId, fist.stance, '和')],
            threshold: [rage?.threshold],
            period: [interval],
            cycle: [interval],
            retaliate: [find((c) => c.fist?.counter?.extra)?.fist.counter.extra],
        }[key];
    }
    const defs = {
        SurvivalGame: { taskDone: [task.title, task.rewardSupplies], upgraded: [t['four-suit-cards'][0].name] },
        FistCombat: {
            needPair: [moveNames(byId, fist.stance)],
            missingHook: [fetchNames(byId, fist.fetch)],
            recover: [combat.fistRecovery],
        },
        Victory: { choose: [Math.min(3, cards.length)] },
        Defeat: { count: [cards.filter((card)=>card.role==='supply').length] },
        RewardSelection: {
            recoverHint: [combat.fistRecovery, combat.temporaryFistRecovery],
            hover: [time],
        },
        CardBrowserPage: { count: [total] },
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
        RelicChestPanel: {
            take: [relic.name],
            counted: [Object.values(t.extraction.relicChest.items)[0].name, 2],
            stack: [1, 2],
        },
        ExplorationRules: {
            pickedRelic: [relic.name],
            fee: [room('scavenge')?.cost, initialSupplies],
            enter: [selectedRoom?.title],
            healed: [recovery],
        },
        CampfireMenu: {
            choice: [initialDay],
            upgradeOnly: [initialDay],
            healOnly: [initialDay],
            restOnly: [initialDay],
            healed: [initialDay],
            upgraded: [initialDay],
            rested: [initialDay],
            healTitle: [recovery],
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
            namedAttack: [monster?.title],
            cueNext: [currentTrait?.ability],
            cueGuard: [rosterTraits.e01.relief],
            cueEdge: [rosterTraits.e04.relief],
            cueWhite: [rosterTraits.b12.relief],
            cueAttack: [rosterTraits.b12.relief],
            cueOther: [rosterTraits.b12.relief],
            cueSaved: [currentTrait?.relief],
            chargeArmor: [currentTrait?.cover??currentTrait?.shell],
            selfWound: [currentTrait?.backlash??currentTrait?.recoil??currentTrait?.burn],
            nextMove: [monster?.moves?.[1]],
            actionOrder: [monster?.moves?.join(' → ')],
            followingOrder: [monster?.moves?.join(' → ')],
            catchAxes: [roster.e15.moves[1], roster.e15.moves[3]],
            crackedThread: [roster.s03.moves[1]],
            biteChoice: [roster.s06.moves[2]],
            biteDelayed: [roster.s06.moves[2]],
            shearChoice: [roster.s08.moves[2], roster.s08.moves[1]],
            shearDelayed: [roster.s08.moves[1]],
            echoOrder: [1, 2],
            sandShellChoice: [roster.s10.moves[2]],
            sandPotChoice: [roster.s13.moves[1], roster.s13.moves[0]],
            emberOrder: [roster.s15.moves[2]],
            chainChoice: [roster.e03.moves[2]],
            guardChoice: [roster.e06.moves[2], roster.e06.moves[1]],
            chantOrder: [1, rosterTraits.e08.voices],
            boneChoice: [roster.e11.moves[1], roster.e11.moves[2]],
            gateChoice: [roster.b01.moves[0], roster.b01.moves[1]],
            bellOrder: [roster.b07.moves[0], 1, roster.b07.moves[2], 2],
            pawnOrder: [roster.b12.moves.join(' → ')],
            strikeDetails: [basicAttack === undefined ? undefined
                : basicAttack + ' ＋ ' + rosterTraits.s03.snap],
            bossMove: [undefined,monster?.moves?.[0]],
            chainReady: [rosterTraits.e03.shell],
            gateLeft: [rosterTraits.b01.gate1 + '/' + rosterTraits.b01.gate1],
            gateRock: [rosterTraits.b01.rock],
            heatLevel: [rosterTraits.e07.heatCap],
            boneLeft: [rosterTraits.e11.bones],
            pawnCharge: [rosterTraits.b12.step],
            single: [basicAttack],
            repeat: [repeatedAttack?.[1], repeatedAttack?.[0]],
            charged: [
                monster
                    ? Math.max(...monster.cycle.map((v) => (Array.isArray(v) ? v[0] * v[1] : v)))
                    : undefined,
            ],
        },
        SuitCombat: {
            openingCompass: [t['four-suit-cards'].find(card => card.code === 'B4')?.name],
        },
        BattleVitals: {
            vulnerableTip: [t['suit-expedition'].vulnerablePercent - 100],
        },
        ShelterRules: {
            learned: [skill.name],
            sold: [supply.name, supply.supplyValue],
            redeemed: [stock.name, stock.supplyValue],
        },
        PopupPresenter: { restartTitle: [initialDay] },
        WorldText: { requires: [skill.name] },
        ShelterSummaryModel: { supplies: [initialSupplies] },
    };
    return defs[group]?.[key];
}
export const example = (index) => exampleValues()?.[index] ?? '〈运行时〉';
