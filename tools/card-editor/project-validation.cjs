'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { isDeepStrictEqual: equal } = require('node:util');
const { compileTables } = require('../check-content.cjs');
const { validateSuitData } = require('../check-suit-content.cjs');
const { files, appearanceFiles } = require('../config-paths.cjs');
const { splitAppearance } = require('./appearance.cjs');
// The development server replaces this validator on a source change. Node's ESM
// cache outlives require.cache, so load the shared browser rules in this generation too.
const loadShared = require('../load-ts.cjs').createLoader();
const { upgradeCopy } = loadShared(path.join(__dirname, 'auto-links.mjs'));
const { portraitFields } = loadShared(path.join(__dirname, 'portrait-light-fields.mjs'));
const { terrainMotion, terraceInterface } = loadShared(path.join(__dirname, 'terrain-motion.mjs'));
const { terraceControlCuts } = loadShared(path.join(__dirname,'../../assets/game/presentation/map/TerraceLayout.ts'));
const { vitalFields, magicianFields, pickerFields, navigationFields } = loadShared(path.join(__dirname, 'vitals-fields.mjs'));
const { problem } = require('./catalog-store.cjs');
const { root } = require('./registry.cjs');
const { tiles: dieTiles } = loadShared(
    path.join(root, 'assets/game/presentation/ui/MagicianReadoutModel.ts')
);

function physicalTables(tables) {
    const out = { ...tables };
    for (const [key, file] of Object.entries(appearanceFiles)) {
        const { rules, styles } = splitAppearance(key, tables[key]);
        out[key] = rules;
        out[path.basename(file, '.json')] = { ...styles };
    }
    return out;
}

// Reference geometry and resource contracts belong to the engine. Keep the same record shape,
// including vector lengths and value types, when editing their authored values.
function sameShape(value, ref, key, check) {
    if (key === 'camp-presentation.magician.background') {
        check(value === null || typeof value === 'string', key);
        return;
    }
    if (ref === null || typeof ref !== 'object') {
        const valid = ref === null ? value === null : typeof value === typeof ref;
        check(valid, key + ' · 字段类型不符');
        if (typeof ref === 'number')
            check(Number.isFinite(value) && Math.abs(value) <= 1e7, key + ' · 数值无效');
        if (typeof ref === 'string' && ref.trim()) {
            check(
                typeof value === 'string' && value.trim() && value.length < 4096,
                key + ' · 请填写有效文字'
            );
            if (/^#[\da-f]{6}$/i.test(ref))
                check(/^#[\da-f]{6}$/i.test(value), key + ' · 需要六位颜色');
        }
        return;
    }
    if (!value || typeof value !== 'object' || Array.isArray(ref) !== Array.isArray(value)) {
        check(false, key + ' · 结构不符');
        return;
    }
    check(Object.keys(ref).length === Object.keys(value).length, key + ' · 项数与原生定义不符');
    for (const k of Object.keys(ref)) {
        if (!Object.hasOwn(value, k)) check(false, key + '.' + k + ' · 缺少字段');
        else sameShape(value[k], ref[k], key + '.' + k, check);
    }
}

function validateCards(t, before, check) {
    const rows = t['four-suit-cards'];
    for (const c of t.cards.cards)
        check(
            !String(c.id).startsWith('suit_'),
            'cards.' + c.id + ' · 编号前缀 suit_ 由职业牌使用'
        );
    check(
        t['suit-expedition'].initialSupplies <= t.limits.inventory.supplies,
        'suit-expedition.initialSupplies · 初始物资不能超过库存上限'
    );
    for (const key of ['emergencyStamina', 'lowEntryBonus', 'lowBonusInterval'])
        check(t['suit-expedition'][key] === before['suit-expedition'][key], 'suit-expedition.' + key + ' · 旧存档兼容字段只读');
    const heart = t['starting-relics'].warrior.arsenal_heart;
    check(heart.name.length <= 9 && Number.isSafeInteger(heart.amount) && heart.amount > 0 && heart.amount <= 99,
        'starting-relics.warrior.arsenal_heart · 名称最多 9 字，生命增量为 1～99');
    check(heart.effect.includes('{amount}') && !/[{}]/.test(heart.effect.replaceAll('{amount}', '')),
        'starting-relics.warrior.arsenal_heart.effect · 效果说明需引用 {amount}');
    const old = before['four-suit-cards'];
    const mutable = new Set(['rank', 'all', 'exhaust', 'target', 'upText', 'suit', 'profession',
        'ruleFontSize', 'upRuleFontSize']);
    for (const [i, row] of rows.entries()) {
        const prev = old[i],
            label = 'four-suit-cards.' + row.code;
        check(row.code === prev?.code, label + ' · 编号和顺序由原生牌效与存档共用');
        if (!prev) continue;
        for (const field of new Set([...Object.keys(row), ...Object.keys(prev)])) {
            if (!mutable.has(field))
                check(
                    Object.hasOwn(row, field) === Object.hasOwn(prev, field),
                    label + '.' + field + ' · 不能增删牌效参数'
                );
        }
        check(!(row.all && row.target), label + ' · 全体与指定目标不能同时启用');
        check(
            (row.code === '35') === (row.type === 'joker'),
            label + ' · 双面选择仅适用于双面王牌'
        );
    }
    const enemies = t['suit-enemies'];
    const template = before['suit-enemies'];
    check(
        equal(Object.keys(enemies).sort(), Object.keys(template).sort()) &&
            enemies.version === template.version,
        'suit-enemies · 编组字段或版本不符'
    );
    check(
        equal(Object.keys(enemies.enemies).sort(), Object.keys(template.enemies).sort()),
        'suit-enemies · 怪物编号需与原生机制对应'
    );
    for (const [id, enemy] of Object.entries(enemies.enemies)) {
        check(
            equal(Object.keys(enemy).sort(), Object.keys(template.enemies[id] ?? {}).sort()) &&
                typeof enemy.title === 'string' &&
                enemy.title.trim() &&
                enemy.hp <= 100000 &&
                Array.isArray(enemy.moves)&&enemy.moves.length===template.enemies[id].moves.length&&
                enemy.moves.every(m=>typeof m==='string'&&m.trim()&&m.length<=24)&&
                enemy.supplies <= 10000 &&
                enemy.cycle.every((x) =>
                    Array.isArray(x) ? x.length === 2 && x[0] <= 10000 && x[1] <= 20 : x <= 10000
                ),
            'suit-enemies.enemies.' + id + ' · 名称、生命、奖励或行动无效'
        );
    }
    for(const [key,row] of Object.entries(enemies.formations)){
        check(equal(Object.keys(row).sort(),['cycle','hp','rewardChoices','supplies'])&&
            enemies.pairs.some(pair=>pair.join('+')===key),
            'suit-enemies.formations.'+key+' · 编组数值必须对应一组已配置的双怪');
    }
    check(
        t['suit-traits'].version===before['suit-traits'].version &&
        equal(Object.keys(t['suit-traits']).sort(), Object.keys(before['suit-traits']).sort()) &&
            equal(Object.keys(t['suit-traits'].traits).sort(), Object.keys(enemies.enemies).sort()),
        'suit-traits · 机制与怪物不匹配'
    );
    sameShape(t['suit-traits'],before['suit-traits'],'suit-traits',check);
    sameShape(t['suit-expedition'], before['suit-expedition'], 'suit-expedition', check);
    for (const [key, n] of Object.entries(t['suit-expedition']))
        if (typeof n === 'number') check(n <= 10000, 'suit-expedition.' + key + ' · 数值过大');
}

const safePath = (name) =>
    typeof name === 'string' && /^[\p{L}\p{N}_-]+(?:\/[\p{L}\p{N}_-]+)*$/u.test(name);
function resourceFile(name, extensions = ['png', 'jpg']) {
    if (!safePath(name)) return;
    for (const ext of extensions) {
        const file = path.join(root, 'assets/resources', name + '.' + ext);
        if (fs.statSync(file, { throwIfNoEntry: false })?.isFile() && fs.existsSync(file + '.meta'))
            return file;
    }
}
function interfaceImage(name) {
    return (
        typeof name === 'string' &&
        /^[\p{L}\p{N}_-]+\.(png|jpg)$/u.test(name) &&
        fs.existsSync(path.join(root, 'assets/ashen-labyrinth/interface', name + '.meta'))
    );
}
function validatePresentation(t, assets, check) {
    const dimensions = new Map();
    const png = (name) => {
        if (dimensions.has(name)) return dimensions.get(name);
        const file = resourceFile(name, ['png']);
        if (!file) {
            check(false, '缺少已导入的图片 ' + name);
            return [0, 0];
        }
        const fd = fs.openSync(file, 'r'),
            header = Buffer.alloc(24);
        try {
            fs.readSync(fd, header, 0, 24, 0);
        } finally {
            fs.closeSync(fd);
        }
        const size = [header.readUInt32BE(16), header.readUInt32BE(20)];
        dimensions.set(name, size);
        return size;
    };
    function rect(resource, [x, y, w, h], label) {
        const [W, H] = png(resource);
        check(
            [x, y, w, h].every(Number.isSafeInteger) &&
                x >= 0 &&
                y >= 0 &&
                w > 0 &&
                h > 0 &&
                x + w <= W &&
                y + h <= H,
            label + ' · 裁区超出 ' + resource
        );
    }
    const positive = (n) => Number.isSafeInteger(n) && n > 0;
    const permutation = (a, b) => equal([...a].sort(), [...b].sort());
    const cards = t['card-atlases'],
        spec = cards.paintings,
        div = cards.divider;
    check(
        permutation(
            spec.sheets.flatMap((s) => s.codes),
            t['four-suit-cards'].map((x) => x.code)
        ),
        'card-atlases · 每个职业卡号必须且只能对应一个格位'
    );
    check(
        new Set(spec.sheets.map((s) => s.name)).size === spec.sheets.length,
        'card-atlases · 图集名称重复'
    );
    for (const sheet of spec.sheets) {
        const [w, h] = png(spec.directory + '/' + sheet.name);
        check(
            w === h &&
                positive(sheet.grid) &&
                sheet.grid ** 2 === sheet.codes.length &&
                positive(sheet.targetSize) &&
                sheet.targetSize <= 16384 &&
                sheet.targetSize % sheet.grid === 0 &&
                Number.isSafeInteger(spec.gutter) &&
                spec.gutter >= 0 &&
                spec.gutter * 2 < w / sheet.grid,
            'card-atlases · 格位、分隔或尺寸无效 ' + sheet.name
        );
    }
    check(
        positive(div.columns) &&
            div.frames === 12 &&
            div.strideX >= div.width &&
            div.strideY >= div.height,
        'card-atlases.divider · 分隔纹行列不符'
    );
    for (let i = 0; i < 12; i++)
        rect(
            div.resource,
            [
                div.inset + (i % div.columns) * div.strideX,
                div.inset + Math.floor(i / div.columns) * div.strideY,
                div.width,
                div.height,
            ],
            'card-atlases.divider'
        );
    const actors = t['actor-atlases'];
    png(actors.directory + '/' + actors.player);
    for (const [id, [name, ...bounds]] of Object.entries(actors.tiles))
        rect(actors.directory + '/' + name, bounds, 'actor-atlases.tiles.' + id);
    check(
        permutation(Object.keys(actors.tiles), Object.keys(t['suit-enemies'].enemies)),
        'actor-atlases · 怪物图集缺失'
    );
    for (const [key, dir] of Object.entries(t['media-directories'])) {
        check(
            safePath(dir) &&
                assets.media[key]?.every((file) =>
                    fs.existsSync(path.join(root, 'assets/resources', dir, file + '.meta'))
                ),
            'media-directories.' + key + ' · 资源目录或引用不完整'
        );
    }
    const hud = t['battle-hud'];
    const marks = hud.magician;
    for (const [key,title,min,max,step] of [...magicianFields, ...pickerFields]) {
        const n = marks?.[key];
        check(Number.isFinite(n) && n >= min && n <= max && Math.abs(n/step - Math.round(n/step)) < 1e-6,
            'battle-hud.magician.'+key+' · '+title+' 超出范围或步长不符');
    }
    const native = require('../../assets/config/presentation/battle-hud.json').magician;
    check(equal(marks?.picker, native.picker), 'battle-hud.magician.picker · 花色选牌图集规格只读');
    for (const [key, box] of Object.entries(native.picker.frames))
        rect(native.picker.resource, box, 'battle-hud.magician.picker.frames.' + key);
    for (const key of ['resource','columns','cellSize','density','fullGlowResource','fullGlowCell'])
        check(marks?.[key] === native[key], 'battle-hud.magician.' + key + ' · 花色图集规格只读');
    const side = native.cellSize * native.density;
    check(equal(marks?.badges, native.badges), 'battle-hud.magician.badges · 状态图标顺序只读');
    rect(native.resource, [0, 0, native.columns * side, Math.ceil(dieTiles.total / native.columns) * side], 'battle-hud.magician');
    const glowSide = native.fullGlowCell * native.density;
    rect(native.fullGlowResource,[0,0,4*glowSide,4*glowSide],'battle-hud.magician.fullGlowResource');
    for (const [key, title, min, max, step] of vitalFields) {
        const value = hud.vitals?.[key];
        check(Number.isFinite(value) && value >= min && value <= max && (step || Number.isInteger(value)),
            'battle-hud.vitals.' + key + ' · ' + title + ' 超出范围');
    }
    const stoneRail = require('../../assets/config/presentation/battle-hud.json').navigation.stoneRail;
    check(hud.navigation?.stoneRail === stoneRail, 'battle-hud.navigation.stoneRail · 顶板资源标识只读');
    const [plateWidth, plateHeight] = png(stoneRail);
    check(plateWidth > plateHeight && plateHeight > 0, 'battle-hud.navigation.stoneRail · 顶板图尺寸无效');
    for (const [key, title, min, max] of navigationFields) {
        const value = hud.navigation?.[key];
        check(Number.isInteger(value) && value >= min && value <= max,
            'battle-hud.navigation.' + key + ' · ' + title + ' 超出范围');
    }
    const gap = hud.vitals?.defenseOffset - hud.vitals?.barWidth / 2;
    check(gap >= 16 && gap <= 32, 'battle-hud.vitals · 护盾偏移应比生命条半宽多 16 至 32 个单位');
    for (const [key, bounds] of Object.entries(hud.frames))
        rect(hud.resource, bounds.map(n => n * hud.density), 'battle-hud.frames.' + key);
    check(
        hud.density > 0 &&
            positive(hud.topFade.steps) &&
            hud.topFade.steps <= 1024 &&
            [...hud.topFade.rgb, hud.topFade.opacity].every(
                (n) => Number.isInteger(n) && n >= 0 && n <= 255
            ),
        'battle-hud · 密度、渐变或颜色无效'
    );
    const die = t['starting-relic-art'].four_suit_die;
    const [heartWidth, heartHeight] = png(t['starting-relic-art'].arsenal_heart.resource);
    check(heartWidth > 0 && heartWidth === heartHeight,
        'starting-relic-art.arsenal_heart.resource · 百兵之心需要正方形图标');
    check(permutation(die.faces, ['♠', '♦', '♣', '♥']), 'starting-relic-art · 四个花色必须齐全');
    const [sheetWidth, sheetHeight] = png(die.resource);
    check(
        positive(die.columns) &&
            positive(die.tileSize) &&
            die.inset >= 0 &&
            die.inset * 2 < die.tileSize &&
            die.columns * die.tileSize <= sheetWidth &&
            Math.ceil(die.faces.length / die.columns) * die.tileSize <= sheetHeight,
        'starting-relic-art · 骰面超出图集 ' + die.resource
    );
    const camp = t['camp-presentation'],
        role = camp.magician;
    check(
        Object.hasOwn(actors.tiles, camp.warrior.actorId),
        'camp-presentation.warrior.actorId · 未找到战士临时形象'
    );
    check(camp.warrior.name.trim() !== role.name.trim(), 'camp-presentation · 职业名称不能重复');
    check(
        ['day', 'night'].includes(camp.lighting),
        'camp-presentation.lighting · 请选择白天或夜晚'
    );
    check(
        interfaceImage(role.figure) &&
            (role.background === null || interfaceImage(role.background)),
        'camp-presentation.magician · 缺少选人原生图片'
    );
    check(
        camp.plate.size.every(positive) &&
            camp.plate.safe.every(positive) &&
            camp.breeze.flight.period > 0 &&
            camp.breeze.flight.duration > 0 &&
            camp.breeze.obelisk.cycle > 0,
        'camp-presentation · 营地尺寸或周期无效'
    );
    const map = t.terrace,
        breeze = t['battle-breeze'];
    for (const [key, { label, min, max, step }] of Object.entries({...terrainMotion,...terraceInterface})) {
        const [,group,field] = key.split('.');
        const value = map[group]?.[field];
        check(Number.isFinite(value) && value >= min && value <= max &&
            Math.abs(value / step - Math.round(value / step)) < 1e-6,
            key + ' · ' + label + ' 超出范围或步长不符');
    }
    const sheet = map.relicSheet;
    const [treeWidth, treeHeight] = png(map.forest.atlas);
    check(treeWidth === 1792 && treeHeight === 1920, 'terrace.forest.atlas · 树木图集尺寸应为 1792 × 1920');
    for (const band of ['far', 'middle', 'near'])
        check(typeof map.forest[band] === 'boolean', 'terrace.forest.' + band + ' · 图层开关须为布尔值');
    check(permutation(Object.keys(sheet.frames), ['relicChest', 'openedChest']),
        'terrace.relicSheet.frames · 宝箱图集缺少对应的裁区');
    for (const [key, bounds] of Object.entries(sheet.frames)) {
        rect(sheet.resource, bounds, 'terrace.relicSheet.frames.' + key);
        check(bounds[2] === bounds[3], 'terrace.relicSheet.frames.' + key + ' · 请使用正方形裁区');
    }
    // Landmark sizes are UI units, unlike the integer atlas coordinates above.
    check(Number.isFinite(map.landmarks.size.relicChest) && map.landmarks.size.relicChest > 0,
        'terrace.landmarks.size.relicChest · 地标尺寸必须大于零');
    check(
        map.fog.sampleStep >= 2 &&
            map.fog.blendRadius > 0 &&
            map.overview >= 0.25 &&
            map.overview <= 1 &&
            map.radii.every((v) => v > 0 && v <= 0.5) &&
            Object.values(map.routes)
                .filter((v) => typeof v === 'object')
                .every((v) => v.dash > 0 && v.gap >= 0),
        'terrace · 采样间距和路线步长必须大于零'
    );
    for (const name of [map.background, map.fallbackBackground])
        check(resourceFile(name), 'terrace · 找不到背景 ' + name);
    const [w, h] = png(map.atlas);
    for (const [key, bounds] of Object.entries(terraceControlCuts)) {
        rect(map.atlas,bounds,'terrace.atlas · '+key);
        check(bounds[1] >= Math.ceil(map.glyphs.length / map.columns) * map.tile,
              'terrace.atlas · 地标格位与地图操作栏重叠');
    }
    check(
        positive(map.columns) &&
            positive(map.tile) &&
            map.columns * map.tile <= w &&
            Math.ceil(map.glyphs.length / map.columns) * map.tile <= h,
        'terrace · 地标超出图集'
    );
    for (const name of [
        map.battlefields.default,
        ...map.battlefields.regions.map((r) => r.painting),
    ])
        check(Object.hasOwn(breeze.scenes, name), 'terrace · 未登记的战场 ' + name);
    check(
        permutation(
            [map.battlefields.default, ...map.battlefields.regions.map((r) => r.painting)],
            Object.keys(breeze.scenes)
        ),
        'terrace.battlefields · 每个地表战场必须有唯一分区'
    );
    for (const name of [...Object.keys(breeze.scenes), 'depths'])
        png(actors.directory + '/' + name);
    for (const region of map.battlefields.regions)
        for (const polygon of region.polygons) {
            check(
                polygon.length >= 3 &&
                    polygon.every(
                        (pair) => pair.length === 2 && pair.every((n) => n >= 0 && n <= 100)
                    ),
                'terrace.battlefields · 坐标使用从左上角起算的百分比'
            );
        }
    const { surface: light, magician } = t['shoulder-lighting'];
    check(permutation(Object.keys(magician.scenes), Object.keys(breeze.scenes)),
        'shoulder-lighting.magician.scenes · 魔术师受光须与地表战场一一对应');
    for (const [room, preset] of Object.entries(magician.scenes)) {
        for (const { name, index, min, max, label } of portraitFields) {
            const value = preset[name]?.[index];
            check(Number.isFinite(value) && value >= min && value <= max,
                'shoulder-lighting.magician.scenes.' + room + '.' + name + '.' + index +
                ' · ' + label + ' 须在 ' + min + ' 至 ' + max + ' 之间');
        }
    }
    const windScenes = { ...breeze.scenes, scavenge: breeze.scavenge };
    for (const name of [
        map.detailEffect,
        light.effect,
        magician.effect,
        camp.breeze.effect,
        'art/title-window',
        ...Object.values(windScenes).map((s) => s.effect),
    ])
        check(resourceFile(name, ['effect']), '未找到原生特效 ' + name);
    for (const [name, frames] of Object.entries(breeze.sheets))
        for (const frame of frames) rect(name, frame, 'battle-breeze.sheets');
    for (const [name, scene] of Object.entries(windScenes)) {
        for (const layer of [...scene.planes, ...scene.still, ...scene.foreground]) png(layer);
        const prefix = name === 'scavenge' ? 'battle-breeze.scavenge' : 'battle-breeze.scenes.' + name;
        if (name === 'scavenge') {
            const { width, height, top, clusters } = t['meadow-blooms'];
            check(!scene.branches.length && !scene.beds.length && !scene.grass && !scene.bladeOpacity &&
                !Object.hasOwn(breeze.sheets, scene.atlas) && clusters.length > 0,
                prefix + ' · 搜刮场景仅使用原画花簇');
            rect(scene.atlas, [0, 0, width, height - top], 'meadow-blooms');
            for (const [u, v, w, h, x, y] of clusters) {
                rect(scene.atlas, [u, v, w, h], 'meadow-blooms');
                rect(scene.planes[0], [x, y, w, h], 'meadow-blooms');
            }
        } else {
            check(Object.hasOwn(breeze.sheets, scene.atlas) &&
                scene.branches.every((b) => Number.isInteger(b.tile) && breeze.sheets[scene.atlas][b.tile]),
                prefix + ' · 枝叶图集不符');
        }
        check(
            scene.windSpeed >= 0 &&
                scene.sway >= 0 &&
                scene.gustTravel > 0 &&
                scene.gustPeriod > 0 &&
                scene.gustDuration > 0 &&
                Number.isInteger(scene.motes) &&
                scene.motes >= 0 &&
                scene.motes <= 1000,
            prefix + ' · 图集、风速、摆幅、周期或数量不符'
        );
    }
    const camera = t['shoulder-composition'];
    check(
        positive(light.shadow.layers) &&
            light.shadow.layers <= 128 &&
            camera.referenceWidth > 0 &&
            camera.referenceHeight > 0 &&
            camera.normalScale > 0 &&
            camera.portraitNormalScale > 0,
        '战斗构图与受光 · 比例或层数无效'
    );
}

function compileProject(tables, originals, changed, info, assets) {
    const failures = [];
    const check = (ok, msg) => {
        if (!ok) failures.push(msg);
    };
    const before = Object.fromEntries(
        Object.entries(originals).map(([k, v]) => [k, JSON.parse(v)])
    );
    try {
        for (const [key, meta] of Object.entries(info.metadata)) {
            if (meta.locked) check(equal(tables[key], before[key]), key + ' · 工程契约只读');
            else if (
                !files[key] &&
                !['four-suit-cards', 'suit-enemies', 'suit-traits', 'suit-expedition'].includes(key)
            )
                sameShape(tables[key], before[key], key, check);
        }
        if (!failures.length) {
            validateCards(tables, before, check);
            check(tables['shoulder-lighting'].magician.effect === before['shoulder-lighting'].magician.effect,
                'shoulder-lighting.magician.effect · 魔术师受光材质只读');
            validatePresentation(tables, assets, check);
            check(
                equal([...tables.terrace.glyphs].sort(), [...before.terrace.glyphs].sort()),
                'terrace.glyphs · 地标编号必须齐全'
            );
        }
        if (!failures.length) {
            const physical = physicalTables(tables);
            const bindings = Object.entries(physical).map(([key, value]) => [
                info.paths[key] ??
                    Object.values(appearanceFiles).find((f) => path.basename(f, '.json') === key),
                structuredClone(value),
            ]);
            const result = compileTables(upgradeCopy(tables), assets, bindings);
            failures.push(...result.failures, ...validateSuitData(tables, bindings));
            if (!failures.length) return result.catalogs;
        }
    } catch (error) {
        failures.push(error.message);
    }
    throw problem(422, failures.join('\n'), failures);
}
module.exports = { compileProject, physicalTables, resourceFile, interfaceImage };
