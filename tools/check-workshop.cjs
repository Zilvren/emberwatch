'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { registry, root, relative } = require('./card-editor/registry.cjs');
const { readTables } = require('./check-content.cjs');
const { compileProject, physicalTables } = require('./card-editor/project-validation.cjs');
const { workshopAssets } = require('./card-editor/assets.cjs');
const { createLoader } = require('./load-ts.cjs');

function inspect() {
    const info = registry();
    const failures = [...info.issues];
    const registered = new Set(Object.values(info.metadata).flatMap((row) => row.sources));
    const game = path.join(root, 'assets/game');
    const imports = new Set();
    for (const name of fs.readdirSync(game, { recursive: true })) {
        if (!name.endsWith('.ts')) continue;
        const file = path.join(game, name);
        for (const [, src] of fs
            .readFileSync(file, 'utf8')
            .matchAll(/(?:from\s*|import\s*\(?\s*|require\(\s*)['"](\.[^'"]+\.json)['"]/g)) {
            const id = relative(path.resolve(path.dirname(file), src));
            imports.add(id);
            if (!registered.has(id)) failures.push('原生配置未纳入工坊 ' + id);
        }
    }
    for (const source of registered) {
        if (source.startsWith('assets/config/') && !imports.has(source))
            failures.push('找不到原生引用 ' + source);
    }
    const source = Object.fromEntries(
        Object.entries(info.paths).map(([k, file]) => [k, fs.readFileSync(file, 'utf8')])
    );
    const data = {
        ...Object.fromEntries(Object.entries(source).map(([k, s]) => [k, JSON.parse(s)])),
        ...readTables(),
    };
    let fields = 0;
    function walk(row, prefix) {
        if (row === null || typeof row !== 'object') {
            fields++;
            return;
        }
        for (const [key, value] of Object.entries(row)) {
            if (
                !key ||
                key.includes('.') ||
                ['constructor', '__proto__', 'prototype'].includes(key)
            )
                failures.push('字段路径不能绑定 ' + prefix + '.' + key);
            walk(value, prefix + '.' + key);
        }
    }
    walk(data, '');
    try {
        const all = compileProject(data, source, [], info, workshopAssets());
        for (const key of Object.keys(physicalTables(all)))
            if (
                !registered.has(
                    relative(
                        info.paths[key] ??
                            path.join(root, 'assets/config/presentation', key + '.json')
                    )
                )
            )
                failures.push('试玩未登记 ' + key);
        const load = createLoader();
        const native = load(path.join(game, 'core/content/SuitCards.ts'));
        const profiles = load(path.join(game, 'core/content/Professions.ts'));
        const content = load(path.join(game, 'core/content/ContentRegistry.ts'));
        content.installGameContent(all.cards, all.enemies);
        const base = content.createGameContent();
        const authored = [...data.cards.cards, ...data['four-suit-cards']];
        for (const row of authored) {
            const ids = row.code
                ? [false, true].map((plus) => native.printSuitCard(row, plus).id)
                : [row.id];
            if (
                !profiles.isCardOwner(row.profession) ||
                ids.some((id) => base.cards[id]?.profession !== row.profession)
            )
                failures.push('所属职业未同步 ' + (row.code ?? row.id));
            if (
                profiles.canChooseCardSuit(row) &&
                native.customSuitPrint(base.cards[row.id])?.suit !== (row.suit ?? null)
            )
                failures.push('魔术师卡牌花色未同步 ' + row.id);
        }
        for (const [profession, spec] of Object.entries(profiles.PROFESSIONS)) {
            const selected = content.professionContent(base, () => profession);
            if (
                !all['camp-presentation'][profession]?.name ||
                !all.theme[profiles.templateLayout(spec.template)]
            )
                failures.push('缺少选角数据或模板 ' + profession);
            for (const kind of selected.initialDeck.concat(selected.rewardPool)) {
                const card = selected.cards[kind];
                if (
                    !card ||
                    !profiles.availableTo(card, profession) ||
                    profiles.cardTemplate(card, profession) !== spec.template
                )
                    failures.push('职业投放与卡面不匹配 ' + profession + ' / ' + kind);
            }
            for (const card of [...base.catalog.cards, ...native.SUIT_CARDS]) {
                const id = card.id,
                    eligible = profiles.availableTo(card, profession);
                const starter = base.catalog.labyrinth;
                const skipShared = profession === 'warrior' && starter.warriorSharedStarter === false &&
                    profiles.isSharedCard(card) && native.SUIT_STARTER[id] !== undefined;
                const override = profession === 'warrior' && profiles.isSharedCard(card) ? starter.starter[id] : undefined;
                const count = skipShared ? 0 : override ?? native.SUIT_STARTER[id] ?? starter.warriorExtras?.[id] ?? 0;
                const reward =
                    native.SUIT_POOL.includes(id) ||
                    base.catalog.labyrinth.discoveryPool.includes(id);
                const supply = card.role === 'supply' && card.reward;
                if (
                    selected.catalog.cards.includes(card) !== eligible ||
                    selected.cards[id] !== base.cards[id] ||
                    selected.initialDeck.filter((k) => k === id).length !==
                        (eligible ? count : 0) ||
                    selected.rewardPool.includes(id) !== (eligible && reward) ||
                    selected.supplyPool.includes(id) !== (eligible && supply)
                )
                    failures.push('卡牌归属、引用或投放不同步 ' + profession + ' / ' + id);
            }
        }
        for (const row of all['four-suit-cards'])
            for (const plus of [false, true]) {
                const print = native.printSuitCard(row, plus);
                if (native.suitCard(print.id)?.name !== print.name)
                    failures.push('试牌编号无效 ' + print.id);
            }
    } catch (e) {
        failures.push(...(e.issues || [e.message]));
    }
    return { files: registered.size, tables: Object.keys(info.metadata).length, fields, failures };
}
module.exports = { inspect };
if (require.main === module) {
    const result = inspect();
    console.log(JSON.stringify(result, null, 2));
    if (result.failures.length) process.exitCode = 1;
}
