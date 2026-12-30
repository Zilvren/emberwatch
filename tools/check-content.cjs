// Read-only verification of authored data and the references between independently owned tables.
const fs = require('node:fs');
const path = require('node:path');
const { createLoader } = require('./load-ts.cjs');
const { workshopAssets } = require('./card-editor/assets.cjs');
const root = path.resolve(__dirname, '..');
const { validateAuthored, parameters } = require('./card-editor/authoring.cjs');
const { files, tableNames } = require('./config-paths.cjs');
const { readTable, appearanceFiles } = require('./card-editor/appearance.cjs');
function readTables() {
    return Object.fromEntries(
        Object.entries(files).map(([name, file]) => [
            name,
            readTable(name, fs.readFileSync(file, 'utf8'),
                appearanceFiles[name] && fs.readFileSync(appearanceFiles[name], 'utf8')),
        ])
    );
}

// The workshop can import exported projects. A typo in a row must never silently become
// an ignored setting, especially in the tables imported by the native TypeScript modules.
function checkFields(tables, check) {
    const { camp, chapter, extraction, encounters, rewards, limits, cards } = tables;
    function fields(row, label, allowed) {
        if (!row || typeof row !== 'object' || Array.isArray(row)) {
            check(false, label + ' · 应为配置对象');
            return;
        }
        const known = allowed.split(' ');
        for (const key of Object.keys(row))
            check(known.includes(key), label + '.' + key + ' · 未识别字段');
    }
    function rows(list, label, allowed) {
        if (!list || typeof list !== 'object') return;
        for (const [key, row] of Object.entries(list)) fields(row, label + '.' + key, allowed);
    }
    fields(camp, 'camp', 'version departure skills relics tasks dialogue shelfSize');
    fields(camp?.departure, 'camp.departure', 'stamina secondSlotCost thirdSlotCost');
    rows(camp?.skills, 'camp.skills', 'id name cost requires effect openingBlock openingDraw');
    rows(camp?.tasks, 'camp.tasks', 'title instruction rewardSupplies');
    for (const [key, row] of Object.entries(camp?.relics ?? {}))
        fields(
            row,
            'camp.relics.' + key,
            'name price effect' +
                ({
                    salvage_magnet: ' bonusSupplies',
                    keeper_watch: ' freeSkill',
                    survey_map: ' revealSupplies',
                }[key] ?? '')
        );
    fields(
        chapter,
        'chapter',
        'id version title undergroundTitle initialDay initialSupplies initialHealth maxHealth fixedNodeId nodes routes routeDescriptions surfaceTitles'
    );
    for (const [key, row] of Object.entries(chapter?.nodes ?? {})) {
        const details =
            row?.type === 'battle'
                ? 'enemyId companions'
                : row?.type === 'rest'
                  ? 'restoreHealth'
                  : 'cost supplies cardReward discover supplyCard';
        fields(row, 'chapter.nodes.' + key, 'type title icon ' + details);
    }
    fields(
        encounters,
        'encounters',
        'version enemies earlyThreshold early late elite boss weights initialSteps'
    );
    rows(encounters?.enemies, 'encounters.enemies', 'title actorId rewardSupplies rewardChoices');
    fields(extraction, 'extraction', 'version config battleRooms rooms relicChest placement legacy');
    fields(
        extraction?.config,
        'extraction.config',
        'totalNodes bossDegreeMin bossDegreeMax extraRiftCount campfireBudget chestPercent relicChestPercent'
    );
    fields(extraction?.rooms, 'extraction.rooms', 'boss elite campfire chest unknown start rift');
    fields(
        rewards,
        'rewards',
        'version synthesisBoost fieldChoices fieldBattlePercent spareParts depth grades fieldSupplies supplyChoices stockFallback guaranteeFinisher battleMinimum'
    );
    fields(rewards?.fieldChoices, 'rewards.fieldChoices', 'chest unknown discovery');
    fields(rewards?.fieldSupplies, 'rewards.fieldSupplies', 'chest unknown');
    fields(rewards?.depth, 'rewards.depth', 'low high core');
    fields(rewards?.grades, 'rewards.grades', 'battle supply');
    fields(rewards?.grades?.battle, 'rewards.grades.battle', 'common rare scarce');
    fields(rewards?.grades?.supply, 'rewards.grades.supply', 'common rare scarce red');
    for (const grade of ['common', 'rare', 'scarce', 'red'])
        fields(rewards?.grades?.supply?.[grade], 'rewards.grades.supply.' + grade, 'low high core foil');
    fields(limits, 'limits', 'version combat inventory warnings returnSeconds finishers fist');
    fields(
        limits?.combat,
        'limits.combat',
        'weaponCapacity handLimit drawPerTurn calmLimit calmPerTurn maxCalmLimit drawOnDeferLimit rageLimit ragePerAttack coverBlock comboChoices maxStamina fistRecovery temporaryFistRecovery bloodErosionPercent bloodErosionCap edgeGain blockPerRage'
    );
    fields(limits?.inventory, 'limits.inventory', 'supplies bagCapacity safeBoxCapacity');
    fields(cards, 'cards', 'version fixedReward cards recipes labyrinth');
    fields(cards?.labyrinth, 'cards.labyrinth', 'starter warriorExtras warriorSharedStarter discoveryPool');
    if (Array.isArray(cards?.cards))
        for (const c of cards.cards)
            if (c?.effect?.rage)
                fields(
                    c.effect.rage,
                    'cards.' + c.id + '.effect.rage',
                    'threshold damage damagePercentMaxHp copyDefenseTimes'
                );
}
function checkParsedFields(input, parsed, where, check) {
    if (!input || typeof input !== 'object') return;
    for (const [key, v] of Object.entries(input)) {
        const label = where + '.' + key;
        if (!Object.hasOwn(parsed, key)) {
            if ((key === 'summary' && !v?.trim()) || (key === 'canSynthesize' && v === false))
                continue;
            check(false, label + ' · 此字段不在当前卡牌定义内，无法保存');
        } else checkParsedFields(v, parsed[key], label, check);
    }
}

// Each compile binds all JSON imports to the proposed batch. No stale require cache, even if
// an encounter group and its health, or a bag limit and a card weight, change together.
function compileTables(tables, assets = workshopAssets(), bindings = []) {
    const { camp, chapter, encounters, extraction, limits, rewards, cards, enemies } = tables;
    const failures = [];
    function check(ok, message) {
        if (!ok) failures.push(message);
    }
    const int = (n, min = 0) => Number.isSafeInteger(n) && n >= min;
    const title = (value) => typeof value === 'string' && value.trim() !== '';
    const known = (table, id) => Object.hasOwn(table, id);
    const attempt = (name, run) => {
        try {
            run();
        } catch (error) {
            const prefix =
                error.name === 'CatalogError'
                    ? 'cards'
                    : error.name === 'EnemyCatalogError'
                      ? 'enemies'
                      : name;
            for (const issue of error.issues ?? [error.message])
                failures.push(prefix + ' · ' + issue);
        }
    };
    attempt('配置字段', () => checkFields(tables, check));
    for (const [name, data] of Object.entries({
        camp,
        chapter,
        encounters,
        extraction,
        limits,
        rewards,
        cards,
        enemies,
    }))
        check(data?.version === (name === 'extraction' ? 4 : 1), name + '.version');
    attempt('工坊', () => validateAuthored(tables, assets, check));
    const proposed = tableNames.map((name) => [files[name], structuredClone(tables[name])]);
    const load = createLoader(new Map([...proposed, ...bindings]));
    const catalogs = { ...tables };
    const core = (name) => load(path.join(root, 'assets/game/core/content', name + '.ts'));
    attempt('文案引用', () => {
        const { gameValues, renderText, textIssues } = core('RuleText');
        const { interfaceValues } = load(path.join(root, 'assets/game/presentation/InterfaceText.ts'));
        const uiValues = interfaceValues();
        const { skillValues, relicValues, routeValues } = core('WorldText');
        const verify = (path, line, fields = gameValues, positional = false, max = Infinity) => {
            if (typeof line !== 'string') return;
            for (const issue of textIssues(line, fields, positional))
                check(false, path + ' · ' + issue);
            check(renderText(line, fields).length <= max, path + ' · 显示长度超过 ' + max + ' 字');
        };
        for (const section of ['groups', 'labels']) {
            for (const [group, lines] of Object.entries(tables.texts[section]))
                for (const [id, line] of Object.entries(lines))
                    verify(
                        'texts.' + section + '.' + group + '.' + id,
                        line,
                        uiValues,
                        section === 'groups'
                    );
        }
        camp.skills.forEach((skill, i) =>
            verify('camp.skills.' + i + '.effect', skill.effect, skillValues(skill, camp.skills))
        );
        for (const [id, item] of Object.entries(camp.relics))
            verify('camp.relics.' + id + '.effect', item.effect, relicValues(item));
        for (const [id, item] of Object.entries(extraction.relicChest.items))
            verify('extraction.relicChest.items.' + id + '.effect', item.effect, { amount: item.amount }, false, 36);
        for (const [id, row] of Object.entries(camp.tasks))
            verify('camp.tasks.' + id + '.instruction', row.instruction, {
                ...gameValues,
                rewardSupplies: row.rewardSupplies,
            });
        camp.dialogue.forEach((row, i) => {
            for (const key of ['line', 'next'])
                verify(
                    'camp.dialogue.' + i + '.' + key,
                    row[key],
                    gameValues,
                    false,
                    key === 'line' ? 300 : 36
                );
        });
        for (const [id, line] of Object.entries(chapter.routeDescriptions))
            verify(
                'chapter.routeDescriptions.' + id,
                line,
                routeValues(chapter.routes[id] ?? [], chapter.nodes)
            );
        const spare = rewards.spareParts;
        const values = { ...gameValues, supplyValue: spare.supplyValue, weight: spare.weight };
        verify('rewards.spareParts.text', spare.text, values, false, 80);
        verify('rewards.spareParts.tag', spare.tag, values, false, 32);
    });
    attempt('cards/enemies', () => {
        for (const row of cards.cards)
            check(row?.proposedId === undefined, 'cards · 请完成新卡编号');
        const registry = core('ContentRegistry');
        for (const card of cards.cards) {
            check(typeof card.color === 'string' && typeof card.art === 'string',
                'cards.' + card.id + ' · 缺少插画或标识色');
        }
        registry.installGameContent(cards, enemies);
        const compiled = registry.createGameContent();
        catalogs.cards = compiled.catalog;
        catalogs.enemies = compiled.enemies;
        checkParsedFields(cards, catalogs.cards, 'cards', check);
        for (const card of compiled.catalog.cards) {
            if (card.artKey)
                check(assets.frames.has(card.artKey), 'cards.' + card.id + '.artKey · 找不到插画');
            if (card.effect.rage)
                check(
                    card.effect.rage.threshold <= limits.combat.rageLimit,
                    'cards.' + card.id + ' · ' + card.name + '的触发层数超过蓄势上限'
                );
        }
        check(!!compiled.catalog.labyrinth, 'cards.labyrinth');
        check(
            Object.isFrozen(compiled.cards) && Object.isFrozen(compiled.enemies.plans),
            'content snapshot'
        );
    });
    attempt('chapter', () => {
        check(
            int(chapter.initialDay, 1) && chapter.initialDay <= 100000,
            'chapter.initialDay · 初始天数应在 1～100000 之间'
        );
        check(
            int(chapter.initialHealth, 1) && chapter.initialHealth <= chapter.maxHealth,
            'chapter.initialHealth · 初始生命应在 1 和生命上限之间'
        );
        for (const [id, room] of Object.entries(chapter.nodes)) {
            check(title(room.title), 'chapter.nodes.' + id + '.title · 房间名称不能为空');
            if (room.type === 'rest')
                check(
                    int(room.restoreHealth) && room.restoreHealth <= chapter.maxHealth,
                    'chapter.nodes.' + id + '.restoreHealth · 休息回复量不得超过生命上限'
                );
            if (room.type === 'scavenge')
                check(
                    int(room.supplies?.[0]) && int(room.supplies?.[1], room.supplies[0]),
                    'chapter.nodes.' + id + '.supplies · 搜刮下限不能高于上限'
                );
        }
        core('GameScenario').validateScenario({ ...chapter, enemies: encounters.enemies });
        check(chapter.id === 'ashen-labyrinth', 'chapter.id · 章节编号用于识别存档');
        check(int(chapter.maxHealth, 1), 'chapter.maxHealth');
        for (const [id, room] of Object.entries(chapter.nodes)) {
            if (room.type === 'scavenge') {
                check(
                    room.discover === undefined || typeof room.discover === 'boolean',
                    'chapter.nodes.' + id + '.discover'
                );
                check(
                    room.supplyCard === undefined || room.supplyCard === true,
                    'chapter.nodes.' + id + '.supplyCard'
                );
            }
        }
        for (const [id, type] of Object.entries({
            threshold: 'scavenge',
            lampPassage: 'battle',
            lampCourt: 'battle',
            warmAlcove: 'rest',
            leeAlcove: 'rest',
            innerAlcove: 'rest',
            sealedGuard: 'battle',
            labyrinthSalvage: 'scavenge',
        }))
            check(chapter.nodes[id]?.type === type, 'chapter.nodes.' + id + ' · 兼容地图引用');
        for (const id of Object.keys(chapter.surfaceTitles))
            check(
                known(chapter.nodes, id) && title(chapter.surfaceTitles[id]),
                'chapter.surfaceTitles.' + id
            );
        for (const id of Object.keys(chapter.routeDescriptions))
            check(
                known(chapter.routes, id) && typeof chapter.routeDescriptions[id] === 'string',
                'chapter.routeDescriptions.' + id
            );
    });
    attempt('encounters', () => {
        const poolIds = new Set();
        check(
            int(encounters.earlyThreshold),
            'encounters.earlyThreshold · 前期战斗场数应为非负整数'
        );
        for (const key of ['early', 'late', 'elite', 'boss']) {
            const rows = encounters[key];
            check(Array.isArray(rows) && rows.length > 0, 'encounters.' + key);
            for (const [index, row] of rows.entries()) {
                const label = 'encounters.' + key + '[' + index + ']';
                check(
                    Array.isArray(row) &&
                        (row.length === 1 || (key === 'late' && row.length === 2)),
                    label + '.size'
                );
                for (const id of row) {
                    check(
                        known(encounters.enemies, id) && known(enemies.plans, id),
                        label + ' → ' + id
                    );
                    poolIds.add(id);
                }
                if (row.length > 1)
                    check(
                        known(enemies.formationHealth, row.join('+')),
                        label + '.formationHealth'
                    );
            }
        }
        for (const id of Object.keys(encounters.enemies)) {
            check(
                poolIds.has(id),
                'encounters.unreachable.' +
                    id +
                    ' · ' +
                    encounters.enemies[id].title +
                    ' 尚未加入遭遇'
            );
            check(
                assets.actorIds.includes(encounters.enemies[id].actorId),
                'encounters.enemies.' + id + '.actorId · 未绑定战斗角色'
            );
        }
        for (const id of Object.keys(enemies.plans))
            check(known(encounters.enemies, id), 'enemies.plans.' + id);
    });
    attempt('camp', () => {
        const ids = new Set();
        check(Array.isArray(camp.skills), 'camp.skills · 需要技能列表');
        for (const skill of camp.skills) {
            check(
                title(skill.id) && title(skill.name) && title(skill.effect) && !ids.has(skill.id),
                'camp.skills.' + skill.id
            );
            check(
                !skill.requires || ids.has(skill.requires),
                'camp.skills.' + skill.id + '.requires'
            );
            check(
                int(skill.cost) && int(skill.openingBlock ?? 0) && int(skill.openingDraw ?? 0),
                'camp.skills.' + skill.id + '.cost/effect'
            );
            ids.add(skill.id);
        }
        check(
            ['footing', 'guard', 'initiative'].every((id) => ids.has(id)) && ids.size === 3,
            'camp.skills · 技能需与营地按钮对应'
        );
        for (const id of ['survey_map', 'salvage_magnet', 'keeper_watch'])
            check(known(camp.relics, id), 'camp.relics.' + id);
        for (const [id, row] of Object.entries(camp.relics))
            check(
                title(row.name) && title(row.effect) && int(row.price, 1) && row.price <= limits.inventory.supplies,
                'camp.relics.' + id
            );
        check(known(camp.tasks, 'enter-labyrinth'), 'camp.tasks.enter-labyrinth');
        check(
            Object.keys(camp.relics).length === 3 && Object.keys(camp.tasks).length === 1,
            'camp · 遗物、任务必须有对应行为'
        );
        check(
            int(camp.relics.salvage_magnet.bonusSupplies),
            'camp.relics.salvage_magnet.bonusSupplies'
        );
        for (const [id, row] of Object.entries(camp.tasks))
            check(
                title(row.title) && title(row.instruction) && int(row.rewardSupplies),
                'camp.tasks.' + id
            );
        check(
            int(camp.departure.stamina, 1) && camp.departure.stamina <= limits.combat.maxStamina,
            'camp.departure.stamina · 请检查出发体力上限'
        );
        for (const key of ['secondSlotCost', 'thirdSlotCost'])
            check(
                int(camp.departure[key], 1) && camp.departure[key] <= limits.inventory.supplies,
                'camp.departure.' + key + ' · 请检查栏位解锁费用'
            );
        for (const [id, row] of Object.entries(extraction.relicChest.items))
            check(int(row.price, 1) && row.price <= limits.inventory.supplies, 'extraction.relicChest.items.' + id + '.price');
    });
    attempt('extraction', () => {
        check(
            Array.isArray(extraction.battleRooms) && extraction.battleRooms.length > 0,
            'extraction.battleRooms'
        );
        for (const key of extraction.battleRooms)
            check(
                chapter.nodes[key]?.type === 'battle' && chapter.nodes[key].icon === 'battle',
                'extraction.battleRooms.' + key + ' · 房间池只允许普通战斗房间'
            );
        for (const [role, type] of Object.entries({
            start: 'scavenge',
            boss: 'battle',
            elite: 'battle',
            rift: 'scavenge',
            chest: 'scavenge',
            unknown: 'scavenge',
            campfire: 'rest',
        }))
            check(
                chapter.nodes[extraction.rooms[role]]?.type === type,
                'extraction.rooms.' + role + ' · 特殊节点房间类型不匹配'
            );
        check(chapter.nodes[extraction.rooms.elite]?.icon === 'elite', 'extraction.rooms.elite');
        for (const name of [
            'totalNodes',
            'bossDegreeMin',
            'bossDegreeMax',
            'extraRiftCount',
            'campfireBudget',
        ])
            check(int(extraction.config[name], 1), 'extraction.config.' + name);
        if (!int(extraction.config.totalNodes, 48) || extraction.config.totalNodes > 72)
            return check(false, 'extraction.config.totalNodes · 节点数应为 48～72');
        if (extraction.config.bossDegreeMin > extraction.config.bossDegreeMax)
            return check(false, 'extraction.config.bossDegreeMin · 首领最少分支不能超过最多分支');
        const { generateExtractionMap, chestCounts } = core('ExtractionMap');
        const expected = chestCounts(extraction.config);
        for (const degree of [3, 4]) {
            if (degree < extraction.config.bossDegreeMin || degree > extraction.config.bossDegreeMax) continue;
            const config = { ...extraction.config, bossDegreeMin: degree, bossDegreeMax: degree };
            const map = generateExtractionMap(17, config, extraction.placement);
            check(
                map.nodes.length === config.totalNodes &&
                    map.edges.length === map.nodes.length - 1 + degree &&
                    map.edges.filter(edge => edge.innerLink).length === degree &&
                    map.nodes.filter(node => node.role === 'chest').length === expected.chest &&
                    map.nodes.filter(node => node.role === 'relicChest').length === expected.relicChest,
                'extraction · 内圈通路或宝箱数量错误'
            );
        }
        const { offerRelics, RELIC_CHEST_CHOICES } = core('ExpeditionRelics');
        const held = Object.fromEntries(extraction.relicChest.pool.map(id => [id, 1]));
        check(offerRelics(17, undefined, held, 'b0-n1').length === RELIC_CHEST_CHOICES,
            'extraction.relicChest.pool · 遗物池无法完成三选一');
    });
    attempt('limits', () => {
        const { combat, inventory } = limits;
        for (const key of [
            'drawPerTurn',
            'handLimit',
            'maxStamina',
            'maxCalmLimit',
            'calmLimit',
            'calmPerTurn',
            'bloodErosionCap',
            'edgeGain',
            'blockPerRage',
            'fistRecovery',
            'temporaryFistRecovery',
            'coverBlock',
            'ragePerAttack',
            'rageLimit',
            'drawOnDeferLimit',
            'comboChoices',
        ])
            check(int(combat[key], 1), 'limits.combat.' + key + ' · 需要正整数');
        check(
            combat.rageLimit <= 20 && combat.ragePerAttack <= combat.rageLimit,
            'limits.combat.rageLimit · 每次蓄势不得超过上限，上限最多 20'
        );
        check(combat.comboChoices <= 3, 'limits.combat.comboChoices · 连击最多显示三张候选卡');
        check(
            combat.handLimit <= 10000 && combat.drawOnDeferLimit <= 10000,
            'limits.combat · 手牌与额外抽牌超过存档容量'
        );
        for (const key of ['supplies', 'bagCapacity', 'safeBoxCapacity'])
            check(int(inventory[key], 1), 'limits.inventory.' + key + ' · 需要正整数');
        // Each unit of capacity allocates one inventory slot, including in save validation.
        for (const key of ['bagCapacity', 'safeBoxCapacity'])
            check(inventory[key] <= 10000, 'limits.inventory.' + key + ' · 超过存档物品数量上限');
        check(
            combat.calmLimit <= combat.maxCalmLimit,
            'limits.combat.calmLimit · 基础镇静上限不能超过可提升上限'
        );
        check(
            combat.drawPerTurn <= combat.handLimit,
            'limits.combat.drawPerTurn · 每回合抽牌不能超过手牌上限'
        );
        check(
            int(combat.bloodErosionPercent) && combat.bloodErosionPercent <= 100,
            'limits.combat.bloodErosionPercent'
        );
        check(
            chapter.initialSupplies <= inventory.supplies,
            'chapter.initialSupplies · 初始物资不能超过库存上限'
        );
    });
    attempt('rewards', () => {
        check(
            int(rewards.synthesisBoost, 1) && rewards.synthesisBoost <= 100,
            'rewards.synthesisBoost · 合成材料倍率应为 1 到 100 的整数'
        );
        check(int(rewards.fieldBattlePercent) && rewards.fieldBattlePercent <= 100, 'rewards.fieldBattlePercent');
        for (const key of ['unknown', 'chest', 'discovery'])
            check(
                int(rewards.fieldChoices[key]) && rewards.fieldChoices[key] <= 3,
                'rewards.fieldChoices.' + key
            );
        const item = rewards.spareParts;
        check(
            title(item.name) &&
                item.name.length <= 18 &&
                typeof item.tag === 'string' &&
                item.tag.length <= 1024 &&
                typeof item.text === 'string' &&
                item.text.length <= 2048 &&
                int(item.weight, 1) &&
                item.weight <= limits.inventory.bagCapacity &&
                int(item.supplyValue, 1) &&
                item.supplyValue <= 999 &&
                core('CardCatalog').ART_IDS.includes(item.art) &&
                /^#[0-9a-f]{6}$/i.test(item.color) &&
                Object.keys(item).length === 7,
            'rewards.spareParts · 检查备用物资的名称、重量、价值与插画'
        );
        const fraction = (n) => Number.isFinite(n) && n >= 0 && n <= 1;
        for (const level of ['low', 'high', 'core'])
            check(
                fraction(rewards.depth[level]),
                'rewards.depth.' + level + ' · 深度应在 0～1 之间'
            );
        const { CARD_RARITIES, SUPPLY_RARITIES } = core('CardCatalog');
        for (const rarity of CARD_RARITIES) {
            const pair = rewards.grades.battle[rarity];
            const probability = rarity === 'scarce';
            check(
                Array.isArray(pair) && pair.length === 2 &&
                    pair.every((v) => probability ? fraction(v) : Number.isFinite(v) && v >= 0),
                'rewards.grades.battle.' + rarity +
                    (probability ? ' · 概率应在 0～1 之间' : ' · 权重必须为非负数')
            );
        }
        for (const [key, label] of Object.entries({ low: '低危区', high: '高危区', core: '首领奖励' })) {
            const total = SUPPLY_RARITIES.reduce((sum, grade) => sum + rewards.grades.supply[grade]?.[key], 0);
            check(Math.abs(total - 100) < 1e-8,
                `rewards.grades.supply.common.${key} · ${label}的四档物资概率之和必须为 100%`);
        }
        for (const room of ['chest', 'unknown']) {
            const [min, max] = rewards.fieldSupplies[room];
            check(
                Array.isArray(rewards.fieldSupplies[room]) &&
                    rewards.fieldSupplies[room].length === 2 &&
                    int(min) &&
                    int(max, min),
                'rewards.fieldSupplies.' + room
            );
        }
    });
    return { failures, catalogs };
}

function validateTables(tables) {
    return compileTables(tables).failures;
}

function inspect() {
    const data = readTables();
    return {
        tables: Object.keys(data).length,
        cards: data.cards.cards.length,
        recipes: data.cards.recipes.length,
        enemies: Object.keys(data.enemies.plans).length,
        rooms: Object.keys(data.chapter.nodes).length,
        failures: validateTables(data),
    };
}

if (require.main === module) {
    const report = inspect();
    console.log(JSON.stringify(report, null, 2));
    if (report.failures.length) process.exitCode = 1;
}
module.exports = {
    inspect,
    readTables,
    validateTables,
    compileTables,
    files,
    tableNames,
    parameters,
};
