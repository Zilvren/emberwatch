// Read-only audit for Pink/Cocos serialized assets, script identities and dynamic SpriteFrame paths.
const fs = require('node:fs');
const path = require('node:path');
const { createLoader } = require('./load-ts.cjs');

function validateGraph(file, graph, assets, scripts, fail) {
    if (!Array.isArray(graph) || !graph.length) return fail(file + ': empty serialized graph');
    function visit(value, at) {
        if (!value || typeof value !== 'object') return;
        if ('__id__' in value && (!Number.isInteger(value.__id__) || !graph[value.__id__]))
            fail(at + ': missing local object ' + value.__id__);
        if ('__uuid__' in value && !assets.has(value.__uuid__))
            fail(at + ': unresolved asset or subasset ' + value.__uuid__);
        const type = value.__type__;
        if (
            type &&
            !/^(cc|sp)\./.test(type) &&
            type !== 'CCPropertyOverrideInfo' &&
            !scripts.has(type)
        )
            fail(at + ': unbound component ' + type);
        for (const [key, child] of Object.entries(value)) visit(child, at + '.' + key);
    }
    graph.forEach((value, index) => visit(value, file + '[' + index + ']'));
}

function inspect(root = path.resolve(__dirname, '..')) {
    const absolute = (file) => path.join(root, file);
    const read = (file) =>
        JSON.parse(fs.readFileSync(absolute(file), 'utf8').replace(/^\uFEFF/, ''));
    const sdk = read('.pink/settings.json')['cocos.engine.version'];
    const { compressUUID } = require(
        path.join(
            process.env.APPDATA,
            'cocos-default',
            'cocos-' + sdk,
            'dist/core/base/utils/uuid.js'
        )
    );
    const assets = new Map(),
        scripts = new Map(),
        failures = [],
        graphs = new Map();
    const fail = (message) => failures.push(message);
    const files = fs
        .readdirSync(absolute('assets'), { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
        .map((entry) =>
            path.relative(root, path.join(entry.parentPath, entry.name)).replaceAll('\\', '/')
        )
        .sort();
    const indexed = new Set(files);
    let metadata = 0;
    function register(meta, file) {
        if (!meta.uuid) return fail(file + ': missing UUID');
        const owner = assets.get(meta.uuid);
        if (owner) fail(file + ': duplicate UUID ' + meta.uuid + ' also in ' + owner);
        assets.set(meta.uuid, file);
        for (const sub of Object.values(meta.subMetas ?? {})) register(sub, file);
    }
    for (const file of files) {
        if (!file.endsWith('.meta')) {
            if (!indexed.has(file + '.meta')) fail(file + ': missing .meta');
            continue;
        }
        metadata++;
        const owner = file.slice(0, -5);
        if (!fs.existsSync(absolute(owner))) fail(file + ': missing source file');
        const meta = read(file);
        register(meta, owner);
        if (owner.endsWith('.ts') && meta.uuid) scripts.set(compressUUID(meta.uuid, false), owner);
    }
    for (const file of files.filter((name) => /\.(scene|prefab|anim)$/.test(name))) {
        const graph = read(file);
        graphs.set(file, graph);
        validateGraph(file, graph, assets, scripts, fail);
    }

    const load = createLoader();
    const { MAP_ART, roomArtPaths } = load(
        absolute('assets/game/presentation/IllustrationCatalog.ts')
    );
    const startingRelicArt = read('assets/game/core/content/starting-relic-art.json');
    const terrace = read('assets/game/core/content/terrace.json');
    const dynamic = [
        ...MAP_ART.map(([, name]) => name + '.png'),
        terrace.background + '.jpg',
        terrace.fallbackBackground + '.jpg',
        terrace.atlas + '.png',
        ...roomArtPaths().map((name) => name + '.jpg'),
        ...Object.values(startingRelicArt).map((item) => item.resource + '.png'),
    ];
    for (const name of dynamic) {
        const file = 'assets/resources/' + name;
        if (!indexed.has(file) || !indexed.has(file + '.meta'))
            fail(file + ': missing dynamic illustration');
        else if (
            !Object.values(read(file + '.meta').subMetas ?? {}).some(
                (s) => s.importer === 'sprite-frame'
            )
        )
            fail(file + ': missing SpriteFrame import');
    }
    const build = read('build-config.json');
    if (
        assets.get(build.startScene) !== 'assets/TheEnd.scene' ||
        !build.scenes.some(
            (entry) => entry.uuid === build.startScene && entry.url === 'db://assets/TheEnd.scene'
        )
    )
        fail('build-config.json: start scene and UUID must reference TheEnd.scene');

    // Follow actual linked prefabs. A matching filename alone does not make an enemy reachable by bindScene.
    const scene = graphs.get('assets/TheEnd.scene');
    const scriptId = (file) =>
        compressUUID(read('assets/game/presentation/' + file + '.ts.meta').uuid, false);
    const directorId = scriptId('GameDirector'),
        actorId = scriptId('actors/ActorPresentation');
    const directors = scene.filter((item) => item.__type__ === directorId);
    if (directors.length !== 1) fail('TheEnd.scene: expected exactly one GameDirector');
    const { SCREEN_KEYS, POPUP_KEYS, namedBindings } = load(
        absolute('assets/game/presentation/ui/ViewBindings.ts')
    );
    const viewId = scriptId('ui/GameView');
    function visitNode(graph, id, components, seen = new Set()) {
        const node = graph[id];
        if (!node || seen.has(node)) return;
        seen.add(node);
        for (const ref of node._components ?? []) {
            const component = graph[ref.__id__];
            if (component) components.push(component);
        }
        const prefab = graph[node._prefab?.__id__];
        const linked = graphs.get(assets.get(prefab?.asset?.__uuid__));
        if (linked) visitNode(linked, linked[0].data.__id__, components, seen);
        for (const child of node._children ?? []) visitNode(graph, child.__id__, components, seen);
        seen.delete(node);
    }
    function bindings(roots, required, kind) {
        const entries = (roots ?? []).map((ref) => {
            const value = [];
            visitNode(scene, ref.__id__, value);
            const keys = value.filter((item) => item.__type__ === viewId);
            if (keys.length !== 1) fail(kind + ' root ' + ref.__id__ + ': expected one GameView');
            return { key: keys[0]?.key, value };
        });
        try {
            return namedBindings(required, entries, kind);
        } catch (error) {
            fail(error.message);
            return {};
        }
    }
    const screens = bindings(directors[0]?.screenRoots, SCREEN_KEYS, 'screen');
    bindings(directors[0]?.popupRoots, POPUP_KEYS, 'popup');
    const actors = new Set();
    for (const component of screens.battle ?? []) {
        if (component.__type__ !== actorId) continue;
        if (!component.actorId || actors.has(component.actorId))
            fail('Duplicate/empty actor ' + component.actorId);
        actors.add(component.actorId);
    }
    const { LABYRINTH_ENEMIES } = load(absolute('assets/game/core/content/LabyrinthEnemies.ts'));
    for (const id of new Set([
        'player',
        ...Object.values(LABYRINTH_ENEMIES).map((row) => row.actorId),
    ]))
        if (!actors.has(id)) fail('TheEnd.scene: missing actor binding ' + id);
    return {
        metadata,
        uuids: assets.size,
        graphs: graphs.size,
        dynamicArt: dynamic.length,
        actors: actors.size,
        failures,
    };
}

if (require.main === module) {
    const report = inspect();
    console.log(JSON.stringify(report, null, 2));
    if (report.failures.length) process.exitCode = 1;
}
module.exports = { inspect, validateGraph };
