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
    if (table === 'camp' && section === 'relics' && index === 'salvage_magnet')
        return line.replace(/(额外获得\s*)\d+(?=\s*点?物资点)/g, '$1{bonusSupplies}');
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

// Older full exports keep their authored prose. Migrate only the phrases that now
// receive positional values from the engine and fill the previously absent groups.
export function upgradeWording(input, current) {
    // Preserve all authored colors when opening an export made before these components had palettes.
    const layers = input.theme?.layers;
    if (layers && typeof layers === 'object') {
        for (const [key, defaults] of Object.entries(current.theme?.layers ?? {})) {
            if (!Object.hasOwn(layers, key)) layers[key] = structuredClone(defaults);
            else if (layers[key] && typeof layers[key] === 'object')
                layers[key] = { ...defaults, ...layers[key] };
        }
    }
    const g = input.texts?.groups;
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
    replace('PopupPresenter', 'choice', /\d+(?=\s*次选牌)/, '{0}');
    replace('RouteMap', 'descend', /地下迷宫/, '{undergroundTitle}');
    if (g.GameRenderer && !Object.hasOwn(g.GameRenderer, 'staminaHint'))
        g.GameRenderer.staminaHint = current.texts.groups.GameRenderer.staminaHint;
    for (const key of ['CardText', 'WorldText'])
        if (!Object.hasOwn(g, key)) g[key] = structuredClone(current.texts.groups[key]);
}
