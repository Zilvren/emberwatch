const { randomUUID } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { ts } = require('../load-ts.cjs');
const { tableNames } = require('../check-content.cjs');
const { problem } = require('./catalog-store.cjs');
const { physicalTables } = require('./project-validation.cjs');
const { createLoader } = require('../load-ts.cjs');
const { gameplay } = require('../config-paths.cjs');

function suitPrints(snapshot) {
    const load = createLoader(
        new Map([
            [path.join(gameplay, 'four-suit-cards.json'), snapshot['four-suit-cards'].catalog],
        ])
    );
    const { SUIT_CARDS } = load(
        path.resolve(__dirname, '../../assets/game/core/content/SuitCards.ts')
    );
    return new Set(SUIT_CARDS.map((card) => card.id));
}

function studioBundle(source, snapshot) {
    const values = physicalTables(
        Object.fromEntries(Object.entries(snapshot).map(([key, row]) => [key, row.catalog]))
    );
    // GameContentLoader requests these two dynamic catalogs from the pinned session over HTTP.
    delete values.cards;
    delete values.enemies;
    const modules = Object.fromEntries(
        Object.entries(values).map(([key, catalog]) => [key, { catalog }])
    );
    return previewBundle(source, modules, Object.keys(modules));
}

// Pink 4 exports the static JSON imports as named SystemJS modules. Replace those
// registrations in the response for this playtest only. Never modify the built game.
function previewBundle(source, snapshot, keys = tableNames) {
    const script = ts.createSourceFile(
        'bundle.js',
        source,
        ts.ScriptTarget.Latest,
        true,
        ts.ScriptKind.JS
    );
    const names = new Map(keys.map((name) => ['chunks:///_virtual/' + name + '.json.js', name]));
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
        throw problem(503, '运行构建与工坊不兼容，未能定位全部内置表。请重新构建。');
    for (const change of changes.reverse())
        source = source.slice(0, change.start) + change.body + source.slice(change.end);
    return source;
}

function createPreviews(build) {
    const sessions = new Map();
    const bundle = path.join(build, 'src/chunks/bundle.js');
    const ready = () => fs.existsSync(bundle) && fs.existsSync(path.join(build, 'application.js'));
    function startSuits(snapshot, seed, enemy, card, partner, mode = 'encounter') {
        if (!ready()) throw problem(503, '先用 Pink 构建一次 Web Desktop。');
        if (!Number.isSafeInteger(seed) || seed < 1 || seed > 0xffffffff)
            throw problem(400, '请输入正整数种子。');
        if (!['journey', 'map', 'encounter'].includes(mode)) throw problem(422, '未知的运行模式。');
        const roster = snapshot['suit-enemies'].catalog;
        if (
            mode === 'encounter' &&
            (typeof enemy !== 'string' || !Object.hasOwn(roster.enemies, enemy))
        )
            throw problem(422, '请选择四面骰怪物。');
        if (mode !== 'encounter' && (card || partner || enemy))
            throw problem(422, '战斗选项只适用于试打。');
        if (
            partner &&
            (roster.enemies[enemy]?.soloOnly || roster.enemies[partner]?.soloOnly ||
                !roster.pairs.some(([first, second]) => first === enemy && second === partner))
        )
            throw problem(422, '请选择已配置的双怪组合。');
        const id = randomUUID();
        const query = new URLSearchParams({ save: 'off', seed, workshop: id });
        query.set('cards', 'studio');
        if (mode !== 'journey') query.set('preview', mode);
        if (enemy) query.set('enemy', enemy);
        if (partner) query.set('partner', partner);
        if (card) {
            if (typeof card !== 'string' || !suitPrints(snapshot).has(card))
                throw problem(422, '请选择已登记的卡牌。');
            query.append('trialCard', card);
        }
        const original = fs.readFileSync(bundle, 'utf8');
        const source = studioBundle(original, snapshot);
        if (sessions.size >= 12) sessions.delete(sessions.keys().next().value);
        sessions.set(id, { snapshot, source });
        return { url: '/play/session/' + id + '/?' + query };
    }
    function get(id) {
        if (!sessions.has(id)) throw problem(410, '这次运行已过期，请在工坊重新开始。');
        return sessions.get(id);
    }
    return { startSuits, get, ready };
}
module.exports = { createPreviews, previewBundle, studioBundle };
