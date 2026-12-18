const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const project = path.resolve(__dirname, '..');
const ts = require('typescript');

// Reuse transpiled source only. Each validation gets its own module graph and table values.
const compiledSources = new Map();
function createLoader(jsonFiles = new Map()) {
    const cache = new Map();
    function load(filename) {
        filename = path.resolve(filename);
        if (cache.has(filename)) return cache.get(filename).exports;
        const loaded = new Module(filename, module);
        cache.set(filename, loaded);
        loaded.filename = filename;
        const nativeRequire = Module.createRequire(filename);
        loaded.require = (request) => {
            if (request.startsWith('.') && request.endsWith('.json')) {
                const file = path.resolve(path.dirname(filename), request);
                if (jsonFiles.has(file)) return jsonFiles.get(file);
            }
            const target = request.startsWith('.')
                ? path.resolve(path.dirname(filename), request + '.ts')
                : '';
            return target && fs.existsSync(target) ? load(target) : nativeRequire(request);
        };
        const source = fs.readFileSync(filename, 'utf8');
        const previous = compiledSources.get(filename);
        const code =
            previous?.source === source
                ? previous.code
                : ts.transpileModule(source, {
                      compilerOptions: {
                          target: ts.ScriptTarget.ES2022,
                          useDefineForClassFields: true,
                          module: ts.ModuleKind.CommonJS,
                          esModuleInterop: true,
                      },
                  }).outputText;
        compiledSources.set(filename, { source, code });
        loaded._compile(code, filename);
        return loaded.exports;
    }
    return load;
}
// Mirror the native content boundary for isolated Node rules tests and design tools.
function createGameLoader({
    cards = require('../assets/resources/data/cards.json'),
    enemies = require('../assets/resources/data/enemies.json'),
} = {}) {
    const load = createLoader();
    load(path.join(project, 'assets/game/core/content/ContentRegistry.ts')).installGameContent(
        cards,
        enemies
    );
    return load;
}
module.exports = { createLoader, createGameLoader, ts };
