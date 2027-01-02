const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { appearanceFiles, suitNames } = require('./config-paths.cjs');
const { createCatalogStore, problem } = require('./card-editor/catalog-store.cjs');
const { files, tableNames, parameters } = require('./check-content.cjs');
const { workshopAssets } = require('./card-editor/assets.cjs');
const { createPreviews } = require('./card-editor/preview.cjs');
const { sharedSource } = require('./card-editor/shared.cjs');
const { registry, projectResources } = require('./card-editor/registry.cjs');
const {
    compileProject,
    resourceFile,
    interfaceImage,
} = require('./card-editor/project-validation.cjs');
const { buildStatus } = require('./card-editor/build-status.cjs');

const project = path.resolve(__dirname, '..');
const editor = path.join(__dirname, 'card-editor');
const directories = require('../assets/config/catalogs/media-directories.json');
const art = path.join(project, 'assets/ashen-labyrinth/interface');
const itemArt = path.join(project, 'assets/resources/ui/cards');
const mime = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.effect': 'text/plain; charset=utf-8',
    '.jpg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.wasm': 'application/wasm',
    '.ttf': 'font/ttf',
    '.ico': 'image/x-icon',
    '.webp': 'image/webp',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.ogg': 'audio/ogg',
};
const routes = new Set([
    '/',
    '/four-suit',
    '/profession',
    '/journey',
    '/bestiary',
    '/lineups',
    '/config',
    '/archive',
    '/cards',
    '/supplies',
    '/templates',
    '/rewards',
    '/enemies',
    '/encounters',
    '/camp',
    '/chapter',
    '/extraction',
    '/limits',
    '/texts',
    '/motion',
    '/sound',
    '/artwork',
    '/theme',
]);
const staticFiles = new Map([
    ['/four-suit.js', path.join(editor, 'four-suit.js')],
    ['/four-suit.css', path.join(editor, 'four-suit.css')],
    ['/shared/ui-theme.json', files.theme],
    ['/shared/ui-art.json', path.join(art, 'illustrations.json')],
    ['/shared/item-art.json', path.join(itemArt, 'items-manifest.json')],
    ['/art/test.png', path.join(itemArt, 'test.png')],
    ['/art/supply-foil.effect', path.join(art, 'supply-foil.effect')],
    ['/art/materials.png', path.join(itemArt, 'materials.png')],
    ['/art/labyrinth-cards.png', path.join(art, 'illustrations.png')],
    ['/art/labyrinth-shelter.jpg', path.join(art, 'shelter.jpg')],
]);
const cardAtlases = path.join(project, 'assets/config/catalogs/card-atlases.json');
const { paintings } = JSON.parse(fs.readFileSync(cardAtlases, 'utf8'));
staticFiles.set('/shared/card-atlases.json', cardAtlases);
for (const { name } of paintings.sheets) {
    staticFiles.set(
        '/art/four-suit/' + name + '.png',
        path.join(project, 'assets/resources', paintings.directory, name + '.png')
    );
}
staticFiles.set('/art/four-suit/camp.png', path.join(art, 'starlit-camp.png'));
for (const file of [
    'craft-items',
    'card-back',
    'pile-bluestone',
    'draw-sword',
    'discard-broken-sword',
    'weight-mark',
    'card-rarity',
    'card-curtains',
    'card-stock',
    'card-press',
    'card-vellum',
    'stamina-seal',
    'skill-objects',
    'relic-objects',
    'control-icons',
])
    staticFiles.set('/art/' + file + '.png', path.join(art, file + '.png'));
const { mapIcons } = require(files.artwork);
for (const role of [
    'monster',
    'boss',
    'elite',
    'chest',
    'campfire',
    'unknown',
    'start',
    'hero',
    'gate',
    'rift',
]) {
    const icon = mapIcons[role === 'rift' ? 'riftCrystal' : role];
    staticFiles.set(
        '/art/map-' + role + '.png',
        path.join(project, 'assets/resources', directories.icons, icon + '.png')
    );
}
for (const file of ['hand-curtain-options', 'curtain-reduction'])
    staticFiles.set('/art/' + file + '.png', path.join(project, 'docs/designs/ui', file + '.png'));
for (const file of [
    'editor.js',
    'inspector.js',
    'studio-sync.js',
    'current-world.js',
    'encounter-data.mjs',
    'monster-patterns.js',
    'terrace.js',
    'terrain-motion.mjs',
    'resources.js',
    'resources.css',
    'editor.css',
    'card-component.css',
    'cards.js',
    'faces.js',
    'supply-foil.js',
    'card-ownership.js',
    'card-layout.js',
    'forms.js',
    'world.js',
    'rewards.js',
    'workshop.js',
    'icons.js',
    'pages.css',
    'studio.css',
    'proofread.js',
    'auto-links.mjs',
    'vitals-fields.mjs',
    'portrait-light-fields.mjs',
    'vital-preview.js',
    'number-preview.js',
    'status-preview.js',
    'strike-preview.js',
    'guard-preview.js',
    'intent-preview.js',
    'turn-banner-preview.js',
    'title-window-preview.js',
    'victory-preview.js',
    'defeat-preview.js',
    'healing-preview.js',
    'dye-preview.js',
    'value-fields.js',
    'word-examples.js',
    'bindings.css',
    'review.js',
    'author.js',
    'author.css',
    'sounds.js',
    'wording.js',
    'visuals.js',
    'distribution.js',
])
    staticFiles.set('/' + file, path.join(editor, file));

function send(response, status, type, data) {
    response.writeHead(status, {
        'Content-Type': mime[type] ?? 'application/octet-stream',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'SAMEORIGIN',
    });
    if (data !== undefined) response.end(data);
}
const json = (response, status, data) => send(response, status, '.json', JSON.stringify(data));
function sendFile(response, file) {
    if (!fs.statSync(file, { throwIfNoEntry: false })?.isFile()) throw problem(404, '文件不存在。');
    send(response, 200, path.extname(file));
    fs.createReadStream(file)
        .on('error', () => response.destroy())
        .pipe(response);
}
async function readInput(request) {
    if (!(request.headers['content-type'] ?? '').toLowerCase().startsWith('application/json'))
        throw problem(415, '请使用 JSON 保存。');
    let size = 0;
    const chunks = [];
    for await (const chunk of request) {
        size += chunk.length;
        if (size > 1024 * 1024) throw problem(413, '配置不能超过 1 MB。');
        chunks.push(chunk);
    }
    try {
        return JSON.parse(Buffer.concat(chunks).toString('utf8'), (key, value) => {
            if (['__proto__', 'constructor', 'prototype'].includes(key)) throw new Error('保留字');
            return value;
        });
    } catch {
        throw problem(400, '请求内容不是合法的配置 JSON。');
    }
}

function createEditorServer(options = {}) {
    const build = path.resolve(options.buildDirectory ?? path.join(project, 'build/web-desktop'));
    const backups = options.backupDirectory ?? path.join(project, 'temp/card-editor-backups');
    const custom = { ...options.files };
    if (options.catalogFile) custom.cards = options.catalogFile;
    if (options.enemyFile) custom.enemies = options.enemyFile;
    if (options.contentDirectory)
        for (const name of tableNames)
            custom[name] = path.join(options.contentDirectory, name + '.json');
    const isolated = Object.keys(custom).length > 0 || !!options.suitDirectory;
    const resources = Object.fromEntries(
        Object.entries(files).map(([name, file]) => [
            name,
            {
                file: custom[name] ?? file,
                // Isolated copies may still be single-file exports. Never write to project styles from a sandbox.
                appearance: options.appearanceFiles?.[name] ?? appearanceFiles[name],
                embedded: !!custom[name] && !options.appearanceFiles?.[name],
                readOnly: isolated && !custom[name],
                indent: tableNames.includes(name) ? 4 : 2,
            },
        ])
    );
    const artAssets = workshopAssets();
    const media = new Map();
    for (const [key, files] of Object.entries(artAssets.media))
        for (const file of files)
            media.set(
                '/media/' + key + '/' + file,
                path.join(project, 'assets/resources', directories[key], file)
            );
    const portraits = new Map(
        artAssets.actorIds.map((id) => [
            '/portraits/' + id + '.png',
            path.join(project, 'art-source/ashen-labyrinth/battle-bestiary', id, 'setup.png'),
        ])
    );
    const info = registry();
    const projectTables = projectResources(resources, options, isolated, info);
    const store = createCatalogStore(projectTables, backups, fs, (tables, originals, changed) =>
        compileProject(tables, originals, changed, info, artAssets)
    );
    const health = () => {
        const current = registry();
        const issues = [...current.issues];
        if (JSON.stringify(current.paths) !== JSON.stringify(info.paths))
            issues.push('配置目录已变化，重新启动内容工坊后再编辑。');
        return {
            revisions: store.revisions(),
            build: buildStatus(build, info),
            issues,
            generation: options.generation,
        };
    };
    const previews = options.previews ?? createPreviews(build);
    const catalogs = new Map(Object.keys(projectTables).map((name) => ['/api/' + name, name]));
    return http.createServer(async (request, response) => {
        try {
            const host = request.headers.host ?? '';
            if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host))
                throw problem(403, '仅支持本机访问。');
            const origin = 'http://' + host;
            const address = new URL(request.url, origin);
            if (
                address.origin !== origin ||
                (request.headers.origin && request.headers.origin !== origin)
            )
                throw problem(403, '请从本地工坊页面保存。');
            const url = address.pathname;
            const method = request.method;
            const resource = catalogs.get(url);
            if (url === '/api/studio/status' && method === 'GET')
                return json(response, 200, health());
            if (url === '/api/studio/run' && method === 'POST') {
                const input = await readInput(request);
                const snapshot = store.snapshot(input?.changes ?? {});
                return json(
                    response,
                    200,
                    previews.startSuits(
                        snapshot,
                        input?.seed ?? 17,
                        input?.enemy,
                        input?.card,
                        input?.partner,
                        input?.mode ?? 'journey'
                    )
                );
            }
            if (url === '/api/four-suit') {
                // Older numeric clients see a projection of the same transaction and backup history.
                if (method === 'PUT') {
                    const input = await readInput(request);
                    if (Object.keys(input ?? {}).some((k) => !suitNames.includes(k)))
                        throw problem(400, '未知的职业配置。');
                    store.write(input);
                } else if (method !== 'GET') throw problem(405, '不支持此操作。');
                const snapshot = store.snapshot();
                return json(
                    response,
                    200,
                    Object.fromEntries(suitNames.map((k) => [k, snapshot[k]]))
                );
            }
            if (method === 'GET' && url === '/api/backups') {
                const id = address.searchParams.get('batch');
                return json(response, 200, id ? store.backup(id) : store.history());
            }
            if (method === 'POST' && url === '/api/inspect') {
                const staged = store.snapshot((await readInput(request))?.changes ?? {});
                return json(response, 200, staged);
            }
            if (resource || url === '/api/workshop' || url === '/api/studio') {
                if (method === 'GET') {
                    const run = address.searchParams.get('workshop');
                    const snapshot = run ? previews.get(run).snapshot : store.snapshot();
                    return json(response, 200, resource ? snapshot[resource] : snapshot);
                }
                if (method !== 'PUT') throw problem(405, '不支持此操作。');
                const input = await readInput(request);
                const result = store.write(resource ? { [resource]: input } : input);
                return json(response, 200, resource ? result[resource] : result);
            }
            if (method === 'POST' && url === '/api/validate') {
                const input = await readInput(request);
                store.snapshot(input?.changes ?? {});
                return json(response, 200, { valid: true });
            }
            if (method !== 'GET' && method !== 'HEAD') throw problem(405, '不支持此操作。');
            if (media.has(url)) return sendFile(response, media.get(url));
            if (url === '/api/authoring')
                return json(response, 200, {
                    parameters,
                    media: artAssets.media,
                    atlas: artAssets.atlas,
                    nativeIcons: artAssets.nativeIcons,
                });
            if (url === '/api/status')
                return json(response, 200, {
                    gameBuilt: previews.ready(),
                    generation: options.generation,
                    actorIds: artAssets.actorIds,
                    registry: info.metadata,
                    issues: info.issues,
                    build: buildStatus(build, info),
                    interfaceImages: fs.readdirSync(art).filter(interfaceImage),
                });
            if (url.startsWith('/studio-art/')) {
                const file = resourceFile(decodeURIComponent(url.slice('/studio-art/'.length)));
                if (!file) throw problem(404, '图片未导入。');
                return sendFile(response, file);
            }
            if (url.startsWith('/studio-interface/')) {
                const name = decodeURIComponent(url.slice('/studio-interface/'.length));
                if (!interfaceImage(name)) throw problem(404, '缺少界面图片。');
                return sendFile(response, path.join(art, name));
            }
            if (url === '/favicon.ico') return sendFile(response, path.join(build, 'favicon.ico'));
            if (url === '/shared/craft-art.json') return json(response, 200, artAssets.craft);
            if (staticFiles.has(url)) return sendFile(response, staticFiles.get(url));
            if (portraits.has(url)) return sendFile(response, portraits.get(url));
            if (url.startsWith('/shared/')) {
                const source = sharedSource(url, projectTables);
                if (source) return send(response, 200, '.js', source);
            }
            if (routes.has(url)) return sendFile(response, path.join(editor, 'index.html'));
            if (url === '/play') {
                response.writeHead(302, {
                    Location: previews.startSuits(
                        store.snapshot(),
                        17,
                        undefined,
                        undefined,
                        undefined,
                        'journey'
                    ).url,
                });
                return response.end();
            }
            if (url.startsWith('/play/')) {
                if (!previews.ready()) throw problem(503, '请先运行 npm run build:web。');
                const match = url.match(/^\/play\/session\/([a-f0-9-]+)\//);
                const preview = match && previews.get(match[1]);
                const relative =
                    decodeURIComponent(url.slice(match ? match[0].length : 6)) || 'index.html';
                if (preview && relative === 'src/chunks/bundle.js')
                    return send(response, 200, '.js', preview.source);
                const resolved = path.resolve(build, relative);
                if (!resolved.startsWith(build + path.sep)) throw problem(403, '无效路径。');
                return sendFile(response, resolved);
            }
            throw problem(404, '页面不存在。');
        } catch (error) {
            json(response, error.status ?? 500, { error: error.message, issues: error.issues });
        }
    });
}

if (require.main === module) {
    const port = Number(process.env.CARD_EDITOR_PORT ?? 7460);
    const buildDirectory = path.resolve(
        process.env.CARD_EDITOR_BUILD_DIR ?? path.join(project, 'build/web-desktop')
    );
    const server = require('./card-editor/live-server.cjs').createDevelopmentServer(
        createEditorServer,
        {
            buildDirectory,
            previews: createPreviews(buildDirectory),
        }
    );
    server.listen(port, '127.0.0.1', () =>
        console.log('The end · 内容工坊 http://127.0.0.1:' + port + '/')
    );
    server.on('error', (error) => {
        console.error(
            error.code === 'EADDRINUSE'
                ? '端口 ' + port + ' 已被占用。可设置 CARD_EDITOR_PORT。'
                : error.message
        );
        process.exitCode = 1;
    });
}
module.exports = { createEditorServer };
