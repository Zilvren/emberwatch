const { randomUUID } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { ts } = require('../load-ts.cjs');
const { names: suitTables } = require('../check-suit-content.cjs');
const { tableNames } = require('../check-content.cjs');
const { problem } = require('./catalog-store.cjs');

// Pink 4 exports the static JSON imports as named SystemJS modules. Replace those
// registrations in the response for this playtest only. Never modify the built game.
function previewBundle(source, snapshot, keys=tableNames) {
    const script = ts.createSourceFile(
        'bundle.js',
        source,
        ts.ScriptTarget.Latest,
        true,
        ts.ScriptKind.JS
    );
    const names = new Map(
        keys.map((name) => ['chunks:///_virtual/' + name + '.json.js', name])
    );
    const changes = [];
    function visit(node) {
        if (
            ts.isCallExpression(node) &&
            node.expression.getText(script) === 'System.register' &&
            node.arguments.length === 3 &&
            ts.isStringLiteral(node.arguments[0])
        ) {
            const id = node.arguments[0].text;
            const name = names.get(id);
            if (name) {
                const json = JSON.stringify(JSON.stringify(snapshot[name].catalog));
                changes.push({
                    start: node.getStart(script),
                    end: node.getEnd(),
                    name,
                    body:
                        'System.register(' +
                        JSON.stringify(id) +
                        ',[],function(publish){return {execute:function(){publish("default",JSON.parse(' +
                        json +
                        '))}}})',
                });
            }
        }
        ts.forEachChild(node, visit);
    }
    visit(script);
    if (
        script.parseDiagnostics.length ||
        changes.length !== names.size ||
        new Set(changes.map((change) => change.name)).size !== names.size
    )
        throw problem(503, '试玩构建与工坊不兼容，未能定位全部内置表。请重新构建。');
    for (const change of changes.reverse())
        source = source.slice(0, change.start) + change.body + source.slice(change.end);
    return source;
}

function createPreviews(build) {
    const sessions = new Map();
    const bundle = path.join(build, 'src/chunks/bundle.js');
    const ready = () => fs.existsSync(bundle) && fs.existsSync(path.join(build, 'application.js'));
    function start(snapshot, seed, enemy, hand) {
        if (!ready()) throw problem(503, '首次试玩请先在项目目录运行 npm run build:web。');
        if (!Number.isSafeInteger(seed) || seed < 1 || seed > 0xffffffff)
            throw problem(400, '试玩种子应为 1～4294967295 的整数。');
        if (enemy !== undefined) {
            if (typeof enemy !== 'string' || !Object.hasOwn(snapshot.enemies.catalog.plans, enemy))
                throw problem(422, '未知的试玩怪物。');
            // Isolate the first battle using the game's normal temporary encounter route.
            const table = snapshot.encounters.catalog;
            snapshot.encounters.catalog = { ...table, earlyThreshold: 1, early: [[enemy]] };
        }
        const id = randomUUID();
        const query = new URLSearchParams({ cards: 'live', save: 'off', seed, workshop: id });
        if (enemy) query.set('preview', 'encounter');
        if (hand !== undefined) {
            const { drawPerTurn, handLimit } = snapshot.limits.catalog.combat;
            const capacity = Math.min(drawPerTurn, handLimit, 5);
            const playable = snapshot.cards.catalog.cards.filter(
                (c) => c.role === 'basic' || c.role === 'normal'
            );
            if (
                !enemy ||
                !Array.isArray(hand) ||
                !hand.length ||
                hand.length > capacity ||
                !hand.every((key) => playable.some((card) => card.id === key))
            )
                throw problem(422, '请为首战选择 1～' + capacity + ' 张战斗卡。');
            for (const key of hand) query.append('trialCard', key);
        }
        const source = previewBundle(fs.readFileSync(bundle, 'utf8'), snapshot);
        if (sessions.size >= 12) sessions.delete(sessions.keys().next().value);
        sessions.set(id, { snapshot, source });
        return { url: '/play/session/' + id + '/?' + query };
    }
    function startSuits(snapshot, seed, enemy, card) {
        if (!ready()) throw problem(503, '先用 Pink 构建一次 Web Desktop。');
        if (!Number.isSafeInteger(seed) || seed < 1 || seed > 0xffffffff)
            throw problem(400, '请输入正整数种子。');
        if (typeof enemy !== 'string' || !Object.hasOwn(snapshot['suit-enemies'].catalog.enemies, enemy))
            throw problem(422, '请选择四面骰怪物。');
        const id = randomUUID();
        const query = new URLSearchParams({save:'off',seed,workshop:id,preview:'encounter',enemy});
        if (card) {
            if (typeof card !== 'string' || !/^suit_(?:b[12]_[sdch]|b[34]|0[1-9]|[1-6][0-9]|7[0-2])(?:_plus)?$/.test(card))
                throw problem(422,'请选择已登记的卡牌。');
            query.append('trialCard',card);
        }
        const source=previewBundle(fs.readFileSync(bundle,'utf8'),snapshot,suitTables);
        if (sessions.size >= 12) sessions.delete(sessions.keys().next().value);
        sessions.set(id,{snapshot,source});
        return {url:'/play/session/'+id+'/?'+query};
    }
    function get(id) {
        if (!sessions.has(id)) throw problem(410, '这次试玩已过期，请在工坊重新开始。');
        return sessions.get(id);
    }
    return { start, startSuits, get, ready };
}
module.exports = { createPreviews, previewBundle };
