// Retired bindings are retained for saved content and regression samples, never offered
// as if they controlled the current campaign. Existing cards remain independently editable.
export function currentPath(path) {
    return ![
        /^(enemies|encounters|classic-v1|previous-encounters|previous-warrior-cards)(\.|$)/,
        /^artwork\.(rooms|defaultRoom|firstLayer|inventoryOrder)(\.|$)/,
        /^artwork\.controls\.(rules-help|painted-close)/,
        /^chapter\.(initialHealth|maxHealth|initialSupplies|fixedNodeId|routes|routeDescriptions)(\.|$)/,
        /^chapter\.nodes\.[^.]+\.(enemyId|companions|restoreHealth)(\.|$)/,
        /^extraction\.legacy(\.|$)/,
        /^suit-expedition\.(emergencyStamina|lowEntryBonus|lowBonusInterval)$/,
        /^artwork\.controls\.tier-(cost|energy)/,
        /^cards\.fixedReward(\.|$)/,
        /^cards\.labyrinth\.starter\.lab_/,
        /^limits\.returnSeconds(\.|$)/,
        /^theme\.(pages\.inventory|card\.(hoverScale|hoverLift))(\.|$)/,
        /^texts\.(groups\.(LabyrinthEnemies|MapPointPresentation))(\.|$)/,
    ].some((re) => re.test(path));
}
// A project is edited as one draft. Never send an unchanged table in a save.
export const tables = {
    cards: '自定义卡牌与物资',
    enemies: '怪物数值',
    encounters: '遭遇编组',
    camp: '营地',
    chapter: '章节与房间',
    extraction: '地图生成',
    rewards: '奖励规则',
    limits: '数值上限',
    sound: '声音',
    texts: '文案库',
    motion: '动效与交互',
    artwork: '美术资源',
    theme: '界面主题',
};
export const ui = {
    page: 'profession',
    suitCode: 'B1',
    suitQuery: '',
    suitFilter: '',
    suitType: '',
    suitGrade: '',
    suitTab: 'numbers',
    suitPrint: 'base',
    suitScope: 'all',
    suitGroup: 'all',
    profession: 'magician',
    suitMonster: 's01',
    monsterQuery: '',
    monsterTier: '',
    lineup: 'first',
    configTable: 'camp-presentation',
    configPart: '',
    configQuery: '',
    card: 0,
    supply: 0,
    tab: 'basic',
    filter: '',
    type: '',
    scope: 'all',
    pool: 'battle',
    rewardFilter: 'all',
    rewardSearch: '',
    enemy: '',
    enemyTab: 'active',
    poolGroup: 'early',
    recipe: 0,
    focusCard: '',
    room: '',
    roomFilter: '',
    roomType: '',
    chapterTab: 'rooms',
    campTab: 'departure',
    mapTab: 'config',
    limitsTab: 'basic',
    placementTab: 'density',
    soundTab: 'mix',
    motionTab: 'cards',
    wordingTab: 'groups',
    textGroup: 'CardViewModel',
    textKey: 'erosionTip',
    textFilter: '',
    toneCard: 'B3',
    themeTab: 'card',
    tintGroup: 'CardPresentation',
    artworkTab: 'rooms',
    controlKey: 'entry-confirm',
    artRoom: 'hornCourt',
    seed: 17,
    mapSeed: 17,
    mapStage: 1,
    mapMode: 'opening',
    fieldArt: '',
    assetSearch: '',
    assetCard: 'B1',
    assetEnemy: 's01',
    assetPair: '',
    assetSlot: 'hero',
    campAsset: 'camp-gate',
    preview: {},
    art: {},
    actorIds: [],
    ready: false,
    saving: false,
    issues: [],
};
export const work = {
    data: {},
    base: {},
    revisions: {},
    locked: [],
    dirty: [],
    undo: [],
    redo: [],
};
export const copy = (value) => structuredClone(value);
const cacheKey = 'the-end:workshop:draft-v2';
const entries = (object, transform) =>
    Object.fromEntries(Object.entries(object).map(([key, row]) => [key, transform(row)]));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export const published = (snapshot) => entries(snapshot, (row) => row.catalog);
export const revisions = (snapshot) => entries(snapshot, (row) => row.revision);
export function install(snapshot) {
    work.base = published(snapshot);
    work.data = copy(work.base);
    work.revisions = revisions(snapshot);
    work.locked = Object.keys(snapshot).filter((key) => snapshot[key].readOnly);
    work.undo = [];
    work.redo = [];
    work.dirty = [];
    ui.issues = [];
    ui.ready = true;
}
export async function request(url, method = 'GET', data) {
    const response = await fetch(url, {
        method,
        cache: 'no-store',
        ...(data === undefined
            ? {}
            : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }),
    });
    const result = await response.json();
    if (!response.ok)
        throw Object.assign(new Error(result.error), {
            status: response.status,
            issues: result.issues,
        });
    return result;
}
export function changes() {
    return Object.fromEntries(
        work.dirty.map((key) => [key, { catalog: work.data[key], revision: work.revisions[key] }])
    );
}
export async function saveChanges() {
    const keys = work.dirty;
    const payload = changes();
    const saved = await request('/api/studio', 'PUT', payload);
    for (const key of keys) {
        work.base[key] = saved[key].catalog;
        work.data[key] = copy(saved[key].catalog);
        work.revisions[key] = saved[key].revision;
    }
    endGroup();
    refreshDirty();
    return keys;
}
export const at = (path, source = work.data) =>
    path.split('.').reduce((row, key) => row?.[key], source);
export function put(path, value, source = work.data) {
    const pieces = path.split('.');
    const key = pieces.pop();
    const row = pieces.reduce((obj, key) => {
        if (!obj || !Object.hasOwn(obj, key)) throw new Error('找不到字段 ' + path);
        return obj[key];
    }, source);
    if (['__proto__', 'constructor', 'prototype'].includes(key))
        throw new Error('不可使用保留名称');
    if (value === undefined) delete row[key];
    else row[key] = value;
}
export function refreshDirty() {
    work.dirty = Object.keys(tables).filter((key) => !same(work.base[key], work.data[key]));
    try {
        if (work.dirty.length)
            sessionStorage.setItem(
                cacheKey,
                JSON.stringify({
                    base: Object.fromEntries(work.dirty.map((key) => [key, work.base[key]])),
                    changes: changes(),
                })
            );
        else sessionStorage.removeItem(cacheKey);
        ui.storageError = false;
    } catch {
        ui.storageError = true;
    }
}
export function cachedDraft() {
    try {
        return JSON.parse(sessionStorage.getItem(cacheKey));
    } catch {
        return null;
    }
}
export function upgradeSupplyRates(input) {
    // Whole-offer depth weights cannot be interpreted as percentages per slot.
    if (!Array.isArray(input.rewards?.grades?.supply?.common)) return false;
    input.rewards.grades.supply = copy(work.data.rewards.grades.supply);
    return true;
}
export function upgradeScavenging(input) {
    if (!input) return;
    for (const room of Object.values(input.chapter?.nodes ?? {})) {
        if (room?.type !== 'scavenge') continue;
        delete room.supplies;
        delete room.cardReward;
        delete room.discover;
        delete room.supplyCard;
    }
    if (input.rewards) {
        delete input.rewards.fieldSupplies;
        delete input.rewards.fieldChoices;
        delete input.rewards.fieldBattlePercent;
    }
    const chest = input.extraction?.relicChest;
    for (const [id, key] of [['survey_map', 'revealSupplies'], ['salvage_magnet', 'bonusSupplies']]) {
        const row = input.camp?.relics?.[id];
        if (row && Object.hasOwn(row, key)) {
            delete row[key];
            row.effect = work.data.camp.relics[id].effect;
        }
        if (Array.isArray(chest?.pool)) chest.pool = chest.pool.filter(item => item !== id);
    }
    const groups = input.texts?.groups;
    if (typeof groups?.ExplorationRules?.found === 'string' && groups.ExplorationRules.found.includes('{1}'))
        groups.ExplorationRules.found = work.data.texts.groups.ExplorationRules.found;
    if (typeof groups?.GameRenderer?.supplies === 'string' && groups.GameRenderer.supplies.includes('{0}'))
        groups.GameRenderer.supplies = work.data.texts.groups.GameRenderer.supplies;
    for (const key of ['supply', 'discovery', 'points']) delete groups?.RouteMapModel?.[key];
}
let group = null;
export function endGroup() {
    group = null;
}
function checkpoint(label) {
    const {
        page,
        card,
        supply,
        tab,
        pool,
        recipe,
        enemy,
        enemyTab,
        room,
        chapterTab,
        campTab,
        mapTab,
        poolGroup,
    } = ui;
    return {
        label,
        data: copy(work.data),
        view: {
            page,
            card,
            supply,
            tab,
            pool,
            recipe,
            enemy,
            enemyTab,
            room,
            chapterTab,
            campTab,
            mapTab,
            poolGroup,
            ...Object.fromEntries(
                [
                    'suitCode',
                    'suitGroup',
                    'profession',
                    'suitScope',
                    'suitTab',
                    'suitPrint',
                    'suitMonster',
                    'lineup',
                    'configTable',
                    'configPart',
                    'configQuery',
                    'placementTab',
                    'limitsTab',
                    'toneCard',
                    'soundTab',
                    'motionTab',
                    'wordingTab',
                    'textGroup',
                    'textKey',
                    'themeTab',
                    'tintGroup',
                    'artworkTab',
                    'controlKey',
                    'artRoom',
                ].map((k) => [k, ui[k]])
            ),
        },
    };
}
export function mutate(label, fn, mergeKey) {
    const before = checkpoint(label);
    try {
        fn(work.data);
    } catch (error) {
        work.data = before.data;
        throw error;
    }
    if (same(before.data, work.data)) return;
    if (!mergeKey || mergeKey !== group) {
        work.undo.push(before);
        if (work.undo.length > 60) work.undo.shift();
    }
    group = mergeKey;
    work.redo = [];
    refreshDirty();
}
export function travel(direction) {
    const target = work[direction].pop();
    if (!target) return;
    work[direction === 'undo' ? 'redo' : 'undo'].push(checkpoint(target.label));
    work.data = target.data;
    Object.assign(ui, target.view, { preview: {} });
    endGroup();
    refreshDirty();
    return target.label;
}

// Arrays whose members have stable IDs can merge independent edits without relying on row positions.
// A concurrent reorder, removal, or primitive list change remains a single explicit decision.
const record = (v) => v && typeof v === 'object' && !Array.isArray(v);
function merge(base, mine, disk, path, conflicts) {
    if (same(mine, base)) return disk;
    if (same(disk, base) || same(disk, mine)) return mine;
    if ([base, mine, disk].every(record)) {
        const result = {};
        for (const key of new Set([
            ...Object.keys(disk),
            ...Object.keys(mine),
            ...Object.keys(base),
        ])) {
            const value = merge(base[key], mine[key], disk[key], path + '.' + key, conflicts);
            if (value !== undefined) result[key] = value;
        }
        return result;
    }
    if (
        [base, mine, disk].every(Array.isArray) &&
        base.every((v) => v?.id || v?.code) &&
        [mine, disk].every((list) =>
            same(
                list.map((v) => v?.id ?? v?.code),
                base.map((v) => v.id ?? v.code)
            )
        )
    ) {
        return base.map((v, i) => merge(v, mine[i], disk[i], path + '.' + i, conflicts));
    }
    conflicts.push({ path, mine, disk });
    return mine;
}
export function reconcile(snapshot, local = { base: work.base, changes: changes() }) {
    const disk = published(snapshot);
    const data = copy(disk);
    const conflicts = [];
    for (const [key, row] of Object.entries(local.changes)) {
        if (Object.hasOwn(tables, key))
            data[key] = merge(local.base[key], row.catalog, disk[key], key, conflicts);
    }
    return { data: copy(data), conflicts };
}
export function differences(a, b, path = '', rows = []) {
    if (same(a, b)) return rows;
    if (record(a) && record(b)) {
        for (const key of new Set([...Object.keys(a), ...Object.keys(b)]))
            differences(a[key], b[key], path ? path + '.' + key : key, rows);
    } else if (Array.isArray(a) && Array.isArray(b)) {
        if (
            [...a, ...b].every((row) => row?.id) &&
            new Set(b.map((row) => row.id)).size === b.length
        ) {
            const ids = (list) => Object.fromEntries(list.map((row) => [row.id, row]));
            differences(ids(a), ids(b), path, rows);
            if (
                same(a.map((v) => v.id).sort(), b.map((v) => v.id).sort()) &&
                !same(
                    a.map((v) => v.id),
                    b.map((v) => v.id)
                )
            )
                rows.push({ path, from: a.map((v) => v.id), to: b.map((v) => v.id) });
        } else if (a.length === b.length) {
            a.forEach((v, i) => differences(v, b[i], path + '.' + i, rows));
        } else rows.push({ path, from: a, to: b });
    } else rows.push({ path, from: a, to: b });
    return rows;
}
