// Upgrade recognizable old descriptions on import or text entry. Once bound, a value
// comes from its key alone. Never match a number solely because its current value agrees.
function globalLinks(text) {
    return text
        .replace(/(手牌上限(?:为|是)?\s*)\d+(?=\s*(?:张|[。，]|$))/g, '$1{handLimit}')
        .replace(/(最多持有\s*)\d+(?=\s*张手牌)/g, '$1{handLimit}')
        .replace(/(每回合(?:开始时)?抽取?\s*)\d+(?=\s*张)/g, '$1{drawPerTurn}')
        .replace(/(受击前生命值\s*)\d+(?:\.\d+)?(?=\s*%)/g, '$1{bloodErosionPercent}')
        .replace(/(蓄势上限\s*)\d+/g, '$1{rageLimit}')
        .replace(/(镇静基础上限\s*)\d+/g, '$1{calmLimit}');
}
function cardLinks(text, card) {
    const e = card.effect ?? {},
        f = card.fist;
    if (e.type === 'equip') {
        text = text
            .replace(/((?:占用|武器\s*·)\s*)\d+(?=\s*(?:个武器槽|槽|格))/g, '$1{weaponSlots}')
            .replace(/((?:装备时|装备后)(?:获得|提供)\s*)\d+(?=\s*(?:点)?力量)/g, '$1{strength}')
            .replace(/(?:下回合起|每隔\s*\d+\s*回合)生效/g, '{firstGeneration}')
            .replace(
                /(?:下回合起每回合|每隔\s*\d+\s*回合)生成[^。]+。/g,
                '{generation}生成{generatedNames}。'
            );
    }
    if (e.bonusWhen === 'behind-cover')
        text = text.replace(/((?:已有至少|格挡达到)\s*)\d+/g, '$1{coverBlock}');
    if (e.bonusWhen)
        text = text.replace(
            /((?:多造成|额外造成|本牌\s*\+)\s*)\d+(?=\s*(?:点)?伤害)/g,
            '$1{bonus}'
        );
    if (e.rage) {
        text = text
            .replace(/满蓄势时|蓄势达到\s*\d+\s*层时/g, '{rageWhen}')
            .replace(/(\{rageWhen\}[，,]?\s*造成\s*)\d+/g, '$1{rageDamage}')
            .replace(/(最大生命值\s*)\d+(?:\.\d+)?(?=\s*%)/g, '$1{ragePercent}')
            .replace(/(复制[^。]*?效果\s*)\d+(?=\s*次)/g, '$1{copyTimes}');
    }
    if (e.type === 'damage') {
        text = text.replace(/(^|[。，！\n])(\s*造成\s*)\d+(?=\s*点伤害)/g, '$1$2{amount}');
        if (e.hits) text = text.replace(/(点伤害\s*[×x]?\s*)\d+(?=\s*次)/g, '$1{hits}');
        if (e.extraDraw) text = text.replace(/(抽\s*)\d+(?=\s*张)/g, '$1{extraDraw}');
    }
    if ((e.type === 'damage' && e.block) || e.type === 'block')
        text = text.replace(/(^|[。，！\n])(\s*获得\s*)\d+(?=\s*点格挡)/g, '$1$2{block}');
    if (e.type === 'draw')
        text = text.replace(/(^|[。，！\n])(\s*抽\s*)\d+(?=\s*张)/g, '$1$2{amount}');
    if (e.type === 'heal') text = text.replace(/(恢复\s*)\d+(?=\s*点(?:生命|血量))/g, '$1{amount}');
    if (e.type === 'strength') text = text.replace(/(获得\s*)\d+(?=\s*点力量)/g, '$1{amount}');
    if (e.labyrinth) {
        if (e.labyrinth.threshold !== undefined)
            text = text.replace(/(镇静达到\s*)\d+(?=\s*层)/g, '$1{labThreshold}');
        if (['blood-erosion', 'calm', 'temporary-calm'].includes(e.labyrinth.rule))
            text = text.replace(
                /((?:施加|获得)\s*)\d+(?=\s*(?:层)?(?:临时)?(?:镇静|蚀血))/g,
                '$1{labAmount}'
            );
        if (e.labyrinth.rule === 'gain-stamina')
            text = text.replace(/(获得\s*)\d+(?=\s*体力)/g, '$1{labAmount}');
    }
    if (f?.type === 'finisher') {
        text = text
            .replace(/[二三四]连收招/g, '{comboSize}连收招')
            .replace(/(每段伤害\s*\+)\d+/g, '$1{damagePerHit}')
            .replace(/(多获得\s*)\d+(?=\s*点格挡)/g, '$1{blockPerCard}');
        if (f.counter)
            text = text
                .replace(/(否则反击\s*)\d+(?=\s*点)/g, '$1{partial}')
                .replace(/随后再反击\s*\d+\s*点。/g, '{counterExtra}')
                .replace(
                    /(\{partial\}\s*点。)(?!\{counterExtra\}|随后再反击)/g,
                    '$1{counterExtra}'
                );
    }
    if (f?.action === 'recover-stamina')
        text = text
            .replace(/(本回合回\s*)\d+/g, '$1{fistRecovery}')
            .replace(/(临时招式回\s*)\d+/g, '$1{temporaryFistRecovery}')
            .replace(/(移出手中\s*)\d+(?=\s*张基础招式)/g, '$1{pickCount}');
    if (f?.action === 'fetch-hook')
        text = text
            .replace(/(随机拿入\s*)\d+(?=\s*张)/g, '$1{pickCount}')
            .replace('手中没有的勾拳', '手中没有的{fetchMoves}');
    if (f?.action === 'switch-stance') text = text.replace('直拳或招架', '{stanceMoves}');
    if (card.role === 'supply') text = supplyLinks(text);
    return text;
}
const supplyLinks = (text) =>
    text
        .replace(/((?:可兑换|价值|兑换为)\s*)\d+(?=\s*点?物资)/g, '$1{supplyValue}')
        .replace(/(负重\s*)\d+(?=\s*(?:格|点|$))/g, '$1{weight}');

export function autoLink(path, text, data) {
    if (typeof text !== 'string' || !text) return text;
    if (path.startsWith('extraction.relicChest.items.') && path.endsWith('.effect'))
        return text.replace(/((?:获得|回复|多抽)\s*)\d+(?=\s*(?:点|张))/g, '$1{amount}');
    const [table, section, index] = path.split('.');
    const line = globalLinks(text);
    if (table === 'cards' && section === 'cards' && data.cards?.cards?.[index])
        return cardLinks(line, data.cards.cards[index]);
    if (table === 'camp' && section === 'relics' && index === 'keeper_watch')
        return line.replace(/第一张技能牌消耗\s*0\s*体力/, '第一张技能牌免费');
    if (table === 'camp' && section === 'skills') {
        const skill = data.camp.skills[index];
        const parent = data.camp.skills.find((s) => s.id === skill?.requires);
        return (parent ? line.replace('，与「' + parent.name + '」叠加', '{prerequisite}') : line)
            .replace(/(获得\s*)\d+(?=\s*点格挡)/g, '$1{openingBlock}')
            .replace(/(多抽\s*)\d+(?=\s*张)/g, '$1{openingDraw}');
    }
    if (table === 'camp' && section === 'tasks')
        return line.replace(/((?:奖励|获得)\s*)\d+(?=\s*物资点)/g, '$1{rewardSupplies}');
    if (table === 'rewards' && section === 'spareParts') return supplyLinks(line);
    if (table === 'chapter' && section === 'routeDescriptions')
        return line.replace('多两场战斗，可多发现两次', '{battles} 场战斗，{scavenges} 处搜刮');
    return line;
}

export function upgradeCopy(data) {
    const field = (obj, prefix, key) => {
        if (typeof obj?.[key] === 'string') obj[key] = autoLink(prefix + '.' + key, obj[key], data);
    };
    if (Array.isArray(data.cards?.cards))
        data.cards.cards.forEach((c, i) => {
            for (const k of ['text', 'summary', 'tag']) field(c, 'cards.cards.' + i, k);
        });
    if (Array.isArray(data.camp?.skills))
        data.camp.skills.forEach((s, i) => field(s, 'camp.skills.' + i, 'effect'));
    for (const [id, r] of Object.entries(data.camp?.relics ?? {}))
        field(r, 'camp.relics.' + id, 'effect');
    for (const [id, r] of Object.entries(data.camp?.tasks ?? {}))
        field(r, 'camp.tasks.' + id, 'instruction');
    if (Array.isArray(data.camp?.dialogue))
        data.camp.dialogue.forEach((r, i) => {
            for (const k of ['line', 'next']) field(r, 'camp.dialogue.' + i, k);
        });
    for (const id of Object.keys(data.chapter?.routeDescriptions ?? {}))
        field(data.chapter.routeDescriptions, 'chapter.routeDescriptions', id);
    for (const k of ['tag', 'text']) field(data.rewards?.spareParts, 'rewards.spareParts', k);
    for (const tab of ['groups', 'labels'])
        for (const [group, rows] of Object.entries(data.texts?.[tab] ?? {})) {
            if (rows && typeof rows === 'object')
                for (const id of Object.keys(rows)) field(rows, 'texts.' + tab + '.' + group, id);
        }
    return data;
}

const formerMonsterRules = {
    s03: "第三招绷断丝线，主击后追加 {snap} 点伤害。",
    s04: "第一招之后获得 {cover} 点临时护甲。双怪战中改为同伴存活时获得 {pairCover} 点，失去同伴后不再补甲。",
    s05: "第二招引爆砂眼，主击后再打 {sand} 点。",
    s06: "第二招后补咬 {tusk} 点，下一轮易伤。双怪战中改为同伴存活时补咬 {pairTusk} 点，失去同伴后不再补咬。",
    s07: "第一招之后获得 {cover} 点临时护甲。第二招跃起扑击。",
    s08: "第一招之后获得 {cover} 点临时护甲。第二招之后脱甲，下一轮易伤。",
    s09: "第二招追加一声回音，第三招追加两声。每声打 {echo} 点。",
    s10: "入场带 {shell} 点砂甲。每次出手后可补的砂甲减少 {leak} 点，漏光后不再补充。",
    s13: "第二招之后用自己的砂堆起 {cover} 点临时护甲。",
    s14: "第三招冲撞后，自己损失 {recoil} 点生命。",
    s15: "第一招点灯后自己损失 {burn} 点生命，第三招主击后追加 {ember} 点余焰。",
    e02: "前两招各刻一印。第三招后两印各打 {rune} 点，自己损失 {backlash} 点生命。",
    e03: "第一招后获得 {shell} 点锁甲。若在第二招前击穿，挥链后它会损失 {backlash} 点生命。剩甲自然脱落。",
    e06: "第一招后获得 {cover} 点临时护甲，第二招后撤盾，第三招后获得一半护甲，向上取整。",
    e07: "每组三轮先得 {cover} 甲，第三招泄火时自损 {backlash} 血。每过一组，甲薄 {melt} 点，火重 {heat} 点，最多升温 {heatCap} 次。",
    e08: "第二招追加一次吟声，第三招追加 {voices} 次。每声打 {chant} 点，第四招失声。",
    e11: "每第三招齐射剩余骨刺，每根打 {boneDamage} 点。初始有 {bones} 根，每掉一段等分生命便脱落一根。",
    e14: "盾签、平签、烈签每组三轮各出一次，六种顺序轮换。盾签后获得 {cover} 点临时护甲，烈签后下一轮易伤。",
    e15: "首招投出双钺，下一轮空手并易伤，随后收回双钺。",
    b05: "首招后获得 {plate1}／{plate2}／{plate3} 甲，下一招后减半向下取整。第三招加 {weight1}／{weight2}／{weight3} 伤，随后自损 {backlash} 血。",
    b07: "每组第三招依阶段响一至三口钟，每口打 {bell} 点。随后一轮易伤。",
    b01: '升闸后获得 {gate1}／{gate2}／{gate3} 甲。落闸时余甲会带出 {rock} 点碎石伤害，随后门甲脱落，下一轮易伤。',
};

// Match only the former defaults. Names, rules and upgrade overrides are edited independently.
const previousBeat = "打出当令牌时，若它和本回合\n上一张当令牌花色不同，\n生命最低的敌人受到{damage}点伤害。\n满轮时所有敌人受到{boost}点伤害。";
const formerSuitCopy = [
    ["13", null, previousBeat],
    ["50", null, "每主动打出1张当令牌，\n生命最低的敌人受到{damage}点伤害。\n若打出的是技能牌，抽{draw}张牌。"],
    ["B3", null, "造成{damage}点伤害。\n当令时，改为造成{boost}点伤害。"],
    ["03", null, "造成{damage}点伤害。\n可兑现全部筹码。\n每兑现1枚，伤害增加{boost}点。"],
    ["03", null, "造成{damage}点伤害。\n兑现全部筹码。\n每兑现1枚，伤害增加{boost}点。"],
    ["11", null, "造成{damage}点伤害。\n本回合每输1枚筹码，\n伤害增加1点。"],
    ["11", null, "造成{damage}点伤害。\n每输1枚筹码，伤害增加1点。\n同名牌共享，跨回合保留。\n主动打出后清零。"],
    ["11", null, "造成{damage}点伤害。\n每输1枚筹码，伤害增加1点。\n打出后重置。"],
    ["11", null, "造成{damage}点伤害。\n每输{lostChipsPerDamage}枚筹码，伤害增加1点。\n打出后重置。"],
    ["20", null, "获得{block}点格挡。\n若本回合受到攻击且未因此\n失去生命，敌人行动结束时\n获得{chips}枚筹码。"],
    ["27", null, "开奖时每输1枚筹码，\n获得{block}点格挡。"],
    ["27", null, "每累计消耗{lossStep}枚亏损筹码，\n获得{block}点格挡。"],
    ["21", null, "获得{block}点格挡。\n当令时，额外获得{boost}点格挡。"],
    ["23", null, "获得{block}点格挡。\n可兑现全部筹码。\n每兑现1枚，额外获得{boost}点格挡。"],
    ["23", null, "获得{block}点格挡。\n兑现全部筹码。\n每兑现1枚，额外获得{boost}点格挡。"],
    ["53", null, "下次开奖若押中，\n净赚多少枚筹码，\n每个敌人就受到多少点伤害。\n消耗"],
    ["28", null, "获得{block}点格挡。\n当令时，额外获得{boost}点格挡。\n可以将骰子回拨一次。"],
    ["37", null, "造成{damage}点伤害。\n当令时，改为造成{boost}点伤害。\n自选花色，骰子前进一步。"],
    ["38", null, "抽{draw}张牌。\n骰子随机前进一步。\n当令时，额外抽{boost}张牌。"],
    ["38", null, "抽{draw}张牌，骰子随机前进一步。\n当令时，改为先抽{bonus}张牌，\n再自选花色前进一步。"],
    ["42", null, "造成{damage}点伤害。\n当令时，骰子随机前进一步。"],
    ["42", null, "造成{damage}点伤害。\n当令时，自选花色，\n骰子前进一步。"],
    ["43", null, "骰子随机前进2次。\n如果打出这张牌时当令，\n前进后抽{draw}张牌。"],
    ["56", null, "给予{weak}层虚弱。\n选择{dye}张手牌染成骰面花色。\n当令时，改为染全部手牌。"],
    ["57", null, "造成{damage}点伤害。\n骰子随机前进一步。\n若打出这张牌时当令，\n给予所有敌人{weak}层虚弱。"],
    ["58", null, "选择1种花色，\n将{dye}张手牌染成该花色。\n当令时，抽{draw}张牌。\n消耗"],
    ["58", null, "选择1种花色，\n将{dye}张手牌都染成该花色。\n当令时，抽{draw}张牌。\n消耗"],
    ["58", null, "选择1种花色，\n将{dye}张手牌染成该花色。\n当令：抽{draw}张牌。\n消耗"],
    ["58", null, "选择1种花色，\n将{dye}张手牌都染成该花色。\n当令：抽{draw}张牌。\n消耗"],
    ["66", null, "每回合发完牌后，随机将\n{dye}张与骰面花色不同的手牌\n染成骰面花色。无花色的牌\n也能被选中。"],
    ["64", null, "抽{draw}张牌。\n本回合你主动打出的下一张\n当令攻击牌额外生效1次。\n当令时，额外回复{energy}点体力。"],
    ["04", "同频刺击", "造成{damage}点伤害。\n其余手牌中，每有1张牌\n与骰面同花色，伤害增加{boost}点。"],
    ["12", "纯色齐射", "对所有敌人造成{damage}点伤害。\n本回合每主动打出过1张\n已染色的当令牌，\n伤害增加{boost}点。"],
    ["16", "同花绝杀", "造成{damage}点伤害{hits}次。\n本场战斗中，你每主动打出过\n1张已染色的当令牌，\n就额外攻击1次。"],
    ["26", "纯色壁垒", "获得{block}点格挡。\n剩余手牌中每有1张与骰面\n同花色的牌，下回合开始时\n获得{next}点格挡。"],
    ["31", "同色固守", "每当你主动打出1张\n已染色的当令牌，\n获得{block}点格挡。"],
    ["45", "顺水推舟", "抽{draw}张牌。\n若抽牌后至少有3张手牌\n和骰面同花色，回复{energy}点体力。"],
    ["45", null, "抽{draw}张牌。\n抽完后，若至少有3张手牌\n与骰面同色，回复{energy}点体力。"],
    ["50", "顺风惯性", "每当你主动打出1张\n已染色的当令牌时，对生命值\n最低的敌人造成{damage}点伤害。\n若打出的是技能牌，抽{draw}张牌。"],
    ["54", null, "本回合，每打出1张当令牌，\n骰子随机前进1次。\n消耗"],
    ["12", "染色齐射", "对所有敌人造成{damage}点伤害。\n本回合你主动打出的牌中，\n每有1张已染色且当令，\n伤害增加{boost}点。"],
    ["16", "染色绝杀", "造成{damage}点伤害{hits}次。\n本场战斗你主动打出的牌中，\n每有1张已染色且当令，\n额外攻击1次。"],
    ["16", null, "造成{damage}点伤害{hits}次。\n本场战斗已主动打出的\n每张当令牌让你额外攻击1次。"],
    ["21", null, "获得{block}点格挡。\n若这张牌已染色，\n额外获得{boost}点格挡。"],
    ["31", "染色固守", "每主动打出1张\n已染色且当令的牌，\n获得{block}点格挡。"],
    ["50", "染色追击", "每主动打出1张\n已染色且当令的牌，\n生命最低的敌人受到{damage}点伤害。\n若打出的是技能牌，抽{draw}张牌。"],
];

function upgradeSuitCopy(prints, current) {
    for (const [code, name, text] of formerSuitCopy) {
        const row = prints.find(card => card?.code === code);
        const active = current?.find(card => card.code === code);
        if (!row || !active) continue;
        if (name && row.name === name) row.name = active.name;
        if (row.text === text) row.text = active.text;
        if (row.upText === text) row.upText = active.upText ?? active.text;
    }
}

// Old exports predate the block on 40/46. Do not
// treat an edited cost on a current print as evidence of an old draft.
function upgradeBuildCards(prints, current) {
    let previousBuild = false;
    for (const [code, added, removed] of [
        ['40', 'block', ['dye']],
        ['46', 'block', ['draw', 'boost']],
    ]) {
        const row = prints.find(c => c?.code === code);
        const active = current?.find(c => c?.code === code);
        if (!row || !active || !Object.hasOwn(active, added) || Object.hasOwn(row, added)) continue;
        previousBuild = true;
        row[added] = structuredClone(active[added]);
        for (const key of removed) delete row[key];
        if (code === '40' && row.draw === 2) row.draw = structuredClone(active.draw);
        for (const key of ['text', 'upText']) {
            if (key === 'upText' && !row[key]) continue;
            if (row[key]?.includes('{' + added + '}') && !removed.some(k => row[key].includes('{' + k + '}'))) continue;
            if (active[key]) row[key] = active[key];
            else delete row[key];
        }
    }
    if (!previousBuild) return;
    const beat = prints.find(c => c?.code === '49');
    const active = current?.find(c => c?.code === '49');
    if (active && Array.isArray(beat?.cost) && beat.cost.length === 2 && beat.cost[0] === 2 && beat.cost[1] === 1)
        beat.cost = structuredClone(active.cost);
}

// Older exports and unsaved tabs may lack the caps, 53's initial chips or extra atlas slots.
// Only extend the known old layout. Leave other incomplete drafts to validation.
export function upgradeChipCards(input, current) {
    const tips = input?.texts?.groups?.SuitCombat;
    if (tips?.cash === '一次花掉所有可用筹码，换取牌上写的效果。下注不算兑现。' && current.texts?.groups?.SuitCombat?.cash)
        tips.cash = current.texts.groups.SuitCombat.cash;
    const cards = input?.['four-suit-cards'];
    const active = current['four-suit-cards'];
    if (Array.isArray(cards) && Array.isArray(active)) {
        for (const code of ['20', '27']) {
            const row = cards.find(c => c?.code === code);
            const source = active.find(c => c.code === code);
            if (!row || source?.lossStep === undefined) continue;
            if (!Object.hasOwn(row, 'lossStep')) row.lossStep = structuredClone(source.lossStep);
            if (code === '20') {
                if (!Object.hasOwn(row, 'lossLimit')) row.lossLimit = structuredClone(source.lossLimit);
                delete row.chips;
                for (const key of ['text', 'upText']) {
                    if (row[key]?.includes('{chips}')) row[key] = source[key] ?? source.text;
                }
            }
            upgradeSuitCopy([row], active);
        }
        const reprisal = cards.find(c => c?.code === '11');
        if (reprisal) {
            const source = active.find(c => c.code === '11');
            if (!Object.hasOwn(reprisal, 'lostChipsPerDamage') && source?.lostChipsPerDamage !== undefined)
                reprisal.lostChipsPerDamage = structuredClone(source.lostChipsPerDamage);
            upgradeSuitCopy([reprisal], active);
        }
        for (const code of ['03', '23']) {
            const card = cards.find(c => c?.code === code);
            const printed = active.find(c => c.code === code);
            if (card && !Object.hasOwn(card, 'cashLimit') && printed?.cashLimit !== undefined) {
                card.cashLimit = structuredClone(printed.cashLimit);
                upgradeSuitCopy([card], active);
            }
        }
        const profit = cards.find(c => c?.code === '53');
        const printedProfit = active.find(c => c.code === '53');
        if (profit && !Object.hasOwn(profit, 'chips') && printedProfit?.chips !== undefined) {
            profit.chips = structuredClone(printedProfit.chips);
            if (Array.isArray(profit.cost) && profit.cost.length === 2 && profit.cost[0] === 3 && profit.cost[1] === 2)
                profit.cost = structuredClone(printedProfit.cost);
            upgradeSuitCopy([profit], active);
        }
        const added = active.slice(cards.length);
        if (added.length && added.every(c => ['73','74'].includes(c.code)) &&
            cards.every((c, i) => c?.code === active[i].code))
            cards.push(...structuredClone(added));
    }
    const sheets = input?.['card-atlases']?.paintings?.sheets;
    const installed = current['card-atlases']?.paintings?.sheets;
    if (Array.isArray(sheets) && Array.isArray(installed)) {
        const added = installed.slice(sheets.length);
        if (added.length && added.every(s => s.codes.length === 1 && ['73','74'].includes(s.codes[0])) &&
            sheets.every((s, i) => s?.name === installed[i].name))
            sheets.push(...structuredClone(added));
    }
}

// The former 45 refunded energy. Its retired field identifies a pre-discount table.
function upgradeMatchingHand(cards, active) {
    const draw = cards.find(c => c?.code === '45');
    const source = active.find(c => c.code === '45');
    if (!draw || source?.matchThreshold === undefined) return;
    if (Object.hasOwn(draw, 'energy') && !Object.hasOwn(draw, 'matchThreshold')) {
        draw.matchThreshold = structuredClone(source.matchThreshold);
        draw.matchDiscount ??= structuredClone(draw.energy === 1 ? source.matchDiscount : draw.energy);
        delete draw.energy;
        const guard = cards.find(c => c?.code === '26');
        const printed = active.find(c => c.code === '26');
        if (guard && printed) {
            if (guard.cost === 2) guard.cost = structuredClone(printed.cost);
            if (Array.isArray(guard.block) && guard.block.length === 2 && guard.block[0] === 10 && guard.block[1] === 14)
                guard.block = structuredClone(printed.block);
        }
    }
    upgradeSuitCopy(cards.filter(c => c?.code === '26' || c?.code === '45'), active);
}

// Recover pre-change exports without overwriting custom draw counts or unrelated text.
function upgradeFlywheel(cards, active) {
    const row = cards.find(c => c?.code === '48');
    const current = active.find(c => c.code === '48');
    if (!row || !current || Object.hasOwn(current, 'chips')) return;
    if (Object.hasOwn(row, 'chips')) {
        delete row.chips;
        if (row.cost === 1) row.cost = structuredClone(current.cost);
        if (Array.isArray(row.draw) && row.draw.length === 2 && row.draw[0] === 1 && row.draw[1] === 2)
            row.draw = structuredClone(current.draw);
    }
    for (const key of ['text', 'upText']) {
        if (row[key]?.includes('{chips}') || row[key] === '满轮时抽{draw}张牌。')
            row[key] = current[key] ?? current.text;
    }
}

// Shared by local draft recovery and imports. Only the old layout identifies stock stats.
export function upgradeSuitDraft(input, current) {
    upgradeChipCards(input, current);
    const cards = input?.['four-suit-cards'], active = current['four-suit-cards'];
    if (!Array.isArray(cards) || !Array.isArray(active)) return;
    upgradeMatchingHand(cards, active);
    upgradeFlywheel(cards, active);
    const beat = cards.find(c => c?.code === '13');
    const currentBeat = active.find(c => c.code === '13');
    if (beat?.text === previousBeat && currentBeat) {
        if (beat.cost === 2) beat.cost = structuredClone(currentBeat.cost);
        for (const [key, base, plus] of [['damage', 3, 5], ['boost', 5, 8]]) {
            const pair = beat[key];
            if (Array.isArray(pair) && pair.length === 2 && pair[0] === base && pair[1] === plus)
                beat[key] = structuredClone(currentBeat[key]);
        }
    }
    upgradeSuitCopy(cards.filter(c => ['13', '50', '58', '66'].includes(c?.code)), active);
    const finisher = cards.find(c => c?.code === '16');
    const source = active.find(c => c.code === '16');
    if (!finisher || source?.onSuitPlaysPerHit === undefined) return;
    if (!Object.hasOwn(finisher, 'onSuitPlaysPerHit')) {
        finisher.onSuitPlaysPerHit = structuredClone(source.onSuitPlaysPerHit);
        if (finisher.hits === 2) finisher.hits = structuredClone(source.hits);
        const wheel = cards.find(c => c?.code === '17');
        const printed = active.find(c => c.code === '17');
        if (printed && Array.isArray(wheel?.damage) && wheel.damage.length === 2 &&
            wheel.damage[0] === 6 && wheel.damage[1] === 8)
            wheel.damage = structuredClone(printed.damage);
    }
    upgradeSuitCopy([finisher], active);
}

// Older full exports keep their authored prose. Migrate only the phrases that now
// receive positional values from the engine and fill the previously absent groups.
export function upgradeWording(input, current) {
    upgradeSuitDraft(input, current);
    const role = input['camp-presentation']?.magician;
    const die = input['starting-relics']?.fourSuit?.four_suit_die;
    if (role?.relicSummary === "每回合掷骰定花色。\n同花色的牌可触发当令效果。")
        role.relicSummary = current['camp-presentation']?.magician?.relicSummary ?? role.relicSummary;
    if (die?.effect === '每回合开始正式掷骰，决定当前骰面花色。与骰面同花色的牌可触发自身的当令效果。四灯齐亮后，再正式掷骰或向前结算满轮。')
        die.effect = current['starting-relics']?.fourSuit?.four_suit_die?.effect ?? die.effect;
    const marks = input['battle-hud']?.magician;
    const defaultsHud = current['battle-hud']?.magician;
    if (marks && defaultsHud?.picker) {
        if (marks.picker?.frames?.paper) marks.picker = structuredClone(defaultsHud.picker);
        for (const key of ['pickerSpacing','pickerRise','pickerTilt']) delete marks[key];
        for (const key of Object.keys(defaultsHud))
            if ((key.startsWith('picker') || key === 'choiceMuted' || key === 'choiceGap') && !Object.hasOwn(marks,key))
                marks[key] = structuredClone(defaultsHud[key]);
    }
    // The ordinary single and dual payouts now belong to the chip control.
    const balance = input['suit-expedition'], defaults = current['suit-expedition'];
    if (balance && defaults) {
        for (const key of ['wagerSingleOdds', 'wagerDualOdds']) balance[key] ??= defaults[key];
    }
    // Retire the old 11 cash-out and 54 draw, without changing edited costs, damage or names.
    const prints = input['four-suit-cards'];
    if (Array.isArray(prints)) {
        upgradeBuildCards(prints, current['four-suit-cards']);
        upgradeSuitCopy(prints, current['four-suit-cards']);
        // Keep edited amounts and upgrade pairs when opening old choice prompts.
        for (const row of prints) {
            if (!['01', '03', '10', '23', '39', '53', '59', '60', '67', '69'].includes(row?.code)) continue;
            const active = current['four-suit-cards']?.find(c => c.code === row.code);
            if (!active || Object.hasOwn(active, 'stake')) continue;
            const fixed = Object.hasOwn(row, 'stake');
            delete row.stake;
            const income = (row.code === '01' || row.code === '59') && !Object.hasOwn(active, 'odds');
            if (income) {
                delete row.odds;
                delete row.dualOdds;
                if (row.code === '01') delete row.draw;
            }
            // Only replace the retired wager fields. Costs, draw counts, names and sizes stay authored.
            const enhances = Object.hasOwn(active, 'returnBonusPercent');
            const profitHit = row.code === '53' && !enhances;
            const retiredBonus = profitHit && ['odds', 'dualOdds', 'returnBonusPercent'].some(k => Object.hasOwn(row, k));
            if (profitHit) {
                delete row.odds;
                delete row.dualOdds;
                delete row.returnBonusPercent;
            }
            if (enhances) {
                delete row.odds;
                row.returnBonusPercent ??= structuredClone(active.returnBonusPercent);
            }
            for (const key of ['text', 'upText']) {
                const oldPayout = (enhances || profitHit) && /\{odds\}|(?:^|[。\n])押注。?(?:\n|$)/.test(row[key] ?? '');
                const oldProfit = profitHit && /\{returnBonusPercent\}|返还(?:的筹码)?(?:增加|翻倍)/.test(row[key] ?? '');
                const requiredTicket = (row.code === '10' || row.code === '39') &&
                    /已押注|已下注|已有.{0,5}赌单|当前赌单|可(?:以)?补掷/.test(row[key] ?? '');
                const enter = (row.code === '67' || row.code === '69') && /进入赌局/.test(row[key] ?? '');
                const oldBet = income && /押注|押上|押中|下注|可将全部筹码|\{(?:odds|dualOdds|draw)\}/.test(row[key] ?? '');
                if (!row[key] || !(fixed || retiredBonus || oldProfit || oldPayout || oldBet || requiredTicket || enter ||
                    /任意数量|选择金额|任选数量|\{stake\}/.test(row[key]))) continue;
                if (active[key]) row[key] = active[key];
                else delete row[key];
            }
        }
        const mixed = prints.find(c => c?.code === '05');
        const activeMixed = current['four-suit-cards']?.find(c => c.code === '05');
        if (mixed && activeMixed) {
            for (const key of ['text', 'upText']) {
                if (!/【当令】|这张牌当令[，,]/.test(mixed[key] ?? '')) continue;
                mixed[key] = activeMixed[key] ?? activeMixed.text;
            }
        }
        for (const [code, field, outdated] of [
            ['11', 'boost', /\{boost\}|\{name\}|上次开奖|兑现|清池|本回合.*亏损/],
            ['54', 'draw', /\{draw\}|满轮|抽牌/],
        ]) {
            const row = prints.find(c => c?.code === code);
            const active = current['four-suit-cards']?.find(c => c.code === code);
            if (!row || !active || Object.hasOwn(active, field)) continue;
            const legacy = Object.hasOwn(row, field) || (code === '11' && /\{name\}|上次开奖/.test(row.text));
            if (!legacy) continue;
            delete row[field];
            for (const key of ['text', 'upText']) {
                if (!outdated.test(row[key] ?? '')) continue;
                if (active[key]) row[key] = active[key];
                else delete row[key];
            }
        }
    }
    // Only replace the former stock description. Keep custom wording and balance values.
    const traits = input['suit-traits']?.traits;
    for (const [id, rule] of Object.entries(formerMonsterRules)) {
        if (traits?.[id]?.rule === rule) traits[id].rule = current['suit-traits'].traits[id].rule;
    }
    if (input.motion && !Object.hasOwn(input.motion, 'dye') && current.motion?.dye)
        input.motion.dye = structuredClone(current.motion.dye);
    const status = input.motion?.status;
    if (status && typeof status === 'object') {
        for (const [key, value] of Object.entries(current.motion?.status ?? {}))
            if (key.startsWith('chip') && !Object.hasOwn(status, key)) status[key] = value;
    }
    // Preserve all authored colors when opening an export made before these components had palettes.
    if (input.theme?.card) {
        for (const key of ['suitHandSize', 'suitHandStep']) {
            if (current.theme?.card?.[key] !== undefined) input.theme.card[key] ??= current.theme.card[key];
        }
    }
    const reading = input.motion?.cards;
    if (reading && typeof reading === 'object') {
        if (!Object.hasOwn(reading, 'tooltipBodySize') && current.motion?.cards?.tooltipBodySize) {
            if (reading.tooltipWidth === 264) reading.tooltipWidth = current.motion.cards.tooltipWidth;
            if (reading.boxGap === 7) reading.boxGap = current.motion.cards.boxGap;
        }
        for (const [key, value] of Object.entries(current.motion?.cards ?? {}))
            if (key.startsWith('tooltip') && !Object.hasOwn(reading, key)) reading[key] = value;
    }
    const layers = input.theme?.layers;
    if (layers && typeof layers === 'object') {
        const tip = layers.CardHoverTooltip;
        if (tip && typeof tip === 'object' && current.theme?.layers?.CardHoverTooltip?.body) {
            // Use the new palette for untouched defaults and preserve authored overrides.
            for (const [old, key, previous] of [
                ['layoutBoxesTitleColor2', 'title', '#eadec8'],
                ['layoutBoxesTitleColor', 'title', '#f2eadc'],
                ['layoutBoxesBodyColor', 'body', '#d2ccc4'],
                ['layoutBoxesMetaColor', 'meta', '#a8a29c'],
                ['layoutBoxesStatusColor', 'status', '#e3c07c'],
                ['createBoxStatus', 'muted', '#a39e99'],
                ['drawQuietBoxGFillColor', 'shadow', '#00000094'],
                ['drawQuietBoxGFillColor2', 'paper', '#1c1b22f8'],
                ['drawQuietBoxGStrokeColor', 'edge', '#a898829e'],
                ['createBoxTitle', 'title', '#f1e9dc'],
                ['createBoxBody', 'body', '#e2dbd0'],
                ['createBoxMeta', 'meta', '#b5aea6'],
            ]) {
                const tint = tip[old];
                if (typeof tint === 'string' && tint.toLowerCase() !== previous && !Object.hasOwn(tip, key))
                    tip[key] = key === 'edge' || key === 'paper' ? tint.slice(0, 7) : tint;
                delete tip[old];
            }
            delete tip.createBoxLabelShadowColor;
        }
        for (const [key, defaults] of Object.entries(current.theme?.layers ?? {})) {
            if (!Object.hasOwn(layers, key)) layers[key] = structuredClone(defaults);
            else if (layers[key] && typeof layers[key] === 'object')
                layers[key] = { ...defaults, ...layers[key] };
        }
    }
    const g = input.texts?.groups;
    if (g?.SaveRepository && current.texts?.groups?.SaveRepository?.cleanup)
        g.SaveRepository.cleanup ??= current.texts.groups.SaveRepository.cleanup;
    if (g && current.texts?.groups?.SuitCombat) {
        g.SuitCombat = { ...current.texts.groups.SuitCombat, ...g.SuitCombat };
        if (g.SuitCombat.onSuit === '牌的花色和骰面相同，就算当令。有些牌也能让其他花色当令。')
            g.SuitCombat.onSuit = current.texts.groups.SuitCombat.onSuit;
        if (g.SuitCombat.dye === '染色会临时改变牌的花色。染回原来的花色，或本回合结束时，染色就消失。' ||
            g.SuitCombat.dye === '把牌染成与原来不同的花色，才算已染色。染回原色或回合结束时，染色消失。')
            g.SuitCombat.dye = current.texts.groups.SuitCombat.dye;
        for (const key of ['singleWager','dualWager']) {
            if (/^选[一两]种花色 · \{0\} 倍$/.test(g.SuitCombat[key]))
                g.SuitCombat[key] = current.texts.groups.SuitCombat[key];
        }
        for (const key of ['betAll', 'skipBet', 'betPrinted', 'betFromCard', 'betDual',
            'gamble', 'bet', 'betSingle', 'narrowWager', 'wholeTicket', 'betColor', 'betNarrow',
            'chipsAvailable', 'redeemAll', 'keepChips']) {
            if (!Object.hasOwn(current.texts.groups.SuitCombat, key)) delete g.SuitCombat[key];
        }
        if (g.SuitCombat.ticket?.startsWith('有未开奖的赌单就算已押注。'))
            g.SuitCombat.ticket = current.texts.groups.SuitCombat.ticket;
        if (g.SuitCombat.rescue?.startsWith('没押中时可以再掷'))
            g.SuitCombat.rescue = current.texts.groups.SuitCombat.rescue;
        if (/^筹码可以留到下回合。(?:已下注|已押注|兑现或下注)/.test(g.SuitCombat.chips))
            g.SuitCombat.chips = current.texts.groups.SuitCombat.chips;
    }
    if (g?.PopupPresenter?.fourSuitHelp && current.texts?.groups?.PopupPresenter?.fourSuitHelp) {
        const oldHelp = '点牌选敌或拖向目标。与骰面同花色即当令。四灯齐亮后再前进一次，回复 1 体力、抽 1 张。进入赌局后仍可当令、点灯、染色和转骰。染色只持续一回合，升级前后的同名牌能配对。';
        const previousHelp = '点牌选敌或拖向目标。与骰面同色的牌会当令。其他花色也能靠牌效当令。只有花色变了才算已染色，持续到回合结束。四灯齐亮后再掷骰或前进，回复 1 体力、抽 1 张。升级前后的同名牌能配对。';
        const replacement = current.texts.groups.PopupPresenter.fourSuitHelp.split('\n').find(line => line.startsWith('点牌选敌'));
        if (replacement) {
            for (const prior of [oldHelp, previousHelp])
                g.PopupPresenter.fourSuitHelp = g.PopupPresenter.fourSuitHelp.replace(prior, () => replacement);
        }
    }
    if (g && current.texts?.groups?.BattleVitals)
        g.BattleVitals = { ...current.texts.groups.BattleVitals, ...g.BattleVitals };
    if (g?.BattleVitals?.nextRescues?.startsWith('下次开奖可补掷') && current.texts?.groups?.BattleVitals?.nextRescues)
        g.BattleVitals.nextRescues = current.texts.groups.BattleVitals.nextRescues;
    if (g?.EntrySelection?.investment || g?.CampRelicShop?.soldOut || g?.ExplorationRules?.wrongTier) {
        const defaults = current.texts.groups;
        for (const group of ['EntrySelection', 'CampRelicShop', 'ExplorationRules', 'ShelterRules']) {
            if (!g[group]) continue;
            for (const id of Object.keys(g[group]))
                if (!Object.hasOwn(defaults[group], id)) delete g[group][id];
            g[group] = { ...defaults[group], ...g[group] };
        }
        if (g.EntrySelection) for (const id of ['start', 'short', 'budget'])
            g.EntrySelection[id] = defaults.EntrySelection[id];
        if (g.CampRelicShop) g.CampRelicShop.price = defaults.CampRelicShop.price;
        if (input.texts.labels?.entry?.EntryTitle === '选择进入档位')
            input.texts.labels.entry.EntryTitle = current.texts.labels.entry.EntryTitle;
    }
    if(g?.EnemyIntent&&current.texts?.groups?.EnemyIntent){
        for(const [k,v] of Object.entries(current.texts.groups.EnemyIntent))
            if(!Object.hasOwn(g.EnemyIntent,k))g.EnemyIntent[k]=v;
    }
    // Upgrading a draft cannot reintroduce the removed campfire exit.
    if (g?.ShelterRules) delete g.ShelterRules.restExit;
    if (g?.GameRenderer) delete g.GameRenderer.leave;
    const rest = input.texts?.labels?.rest;
    if (g && current.texts?.groups?.CampfireMenu) {
        const defaults = current.texts.groups;
        g.CampfireMenu ??= {};
        delete g.CampfireMenu.removed;
        if (g.CampfireMenu.choice === '第 {0} 天 · 恢复、升级、移除三选一')
            g.CampfireMenu.choice = defaults.CampfireMenu.choice;
        for (const group of ['CampfireMenu', 'SurvivalGame', 'InventoryRules', 'ExplorationRules']) {
            if (!g[group]) continue;
            for (const [key, line] of Object.entries(defaults[group] ?? {}))
                if (!Object.hasOwn(g[group], key)) g[group][key] = line;
        }
        if (g.ExplorationRules?.rest === '抵达营火休息点。')
            g.ExplorationRules.rest = defaults.ExplorationRules.rest;
    }
    if (rest) {
        delete rest['RestControls/Choices/rest-extract/ButtonSurface/rest-extractCaption'];
        for (const [path, old] of [
            ['rest-heal/ButtonSurface/rest-healCaption', '休息'],
            ['rest-synthesis/ButtonSurface/rest-synthesisCaption', '合成'],
            ['rest-synthesis/ButtonSurface/rest-synthesisCaption', '整理牌组'],
            ['rest-synthesis/ButtonSurface/Description', '按配方制作卡牌'],
            ['rest-synthesis/ButtonSurface/Description', '升级或移除一张牌'],
        ]) {
            const key = 'RestControls/Choices/' + path;
            if (rest[key] === old) rest[key] = current.texts.labels.rest[key];
        }
    }
    if (g?.GameRenderer?.lightedPath === '前往亮起的地点。休息点可以撤离返营。')
        g.GameRenderer.lightedPath = current.texts.groups.GameRenderer.lightedPath;
    if (typeof g?.PopupPresenter?.fourSuitHelp === 'string') {
        g.PopupPresenter.fourSuitHelp = g.PopupPresenter.fourSuitHelp.replace(
            '营火与裂隙也能撤离。', '从裂隙可以撤离。营火休整后继续探索。'
        ).replace(
            '每处营火可恢复、升级或移除一张牌，三选一。',
            '营火可先绕开。踏入后须恢复血量或升级一张牌，才能继续探索。'
        );
    }
    if (typeof g?.PopupPresenter?.inventoryHint === 'string')
        g.PopupPresenter.inventoryHint = g.PopupPresenter.inventoryHint.replace(
            '营火供休整，离开后继续探索。', '踏入营火后须恢复血量或升级一张牌。整理背包不消耗营火。'
        );
    if (
        !g ||
        Object.hasOwn(g, 'CardText') ||
        !g.CardViewModel ||
        !g.FistCombat ||
        !g.EntrySelection
    )
        return;
    function replace(group, id, pattern, replacement) {
        const value = g[group]?.[id];
        if (typeof value === 'string') g[group][id] = value.replace(pattern, replacement);
    }
    replace('FistCombat', 'missingHook', /勾拳/, '{0}');
    replace('FistCombat', 'needPair', /直拳或招架/, '{0}');
    replace('CardViewModel', 'fetchHook', /勾拳/, '{0}');
    replace('CardViewModel', 'switchStance', /直拳和招架/, '{0}');
    replace('CardViewModel', 'eachOne', /\d+(?=\s*张)/, '{0}');
    replace('CardViewModel', 'eachMany', /各?\s*\d+(?=\s*张)/, '共 {0}');
    if (g.EntrySelection.relicSlot) {
        g.EntrySelection.carry = g.EntrySelection.relicSlot;
        delete g.EntrySelection.relicSlot;
    }
    replace('EntrySelection', 'carry', /\/\s*\d+/, '/ {1}');
    if (current.texts.groups.PopupPresenter?.choice !== undefined)
        replace('PopupPresenter', 'choice', /\d+(?=\s*次选牌)/, '{0}');
    else if (g.PopupPresenter) delete g.PopupPresenter.choice;
    replace('RouteMap', 'descend', /地下迷宫/, '{undergroundTitle}');
    if (g.GameRenderer && !Object.hasOwn(g.GameRenderer, 'staminaHint'))
        g.GameRenderer.staminaHint = current.texts.groups.GameRenderer.staminaHint;
    for (const key of ['CardText', 'WorldText'])
        if (!Object.hasOwn(g, key)) g[key] = structuredClone(current.texts.groups[key]);
}
