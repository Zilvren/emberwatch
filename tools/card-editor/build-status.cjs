'use strict';
// The build manifest stays outside the shipped game. Never infer parity from a successful save.
const path = require('node:path');
const fs = require('node:fs');
const { createHash } = require('node:crypto');
const { root, registry, relative } = require('./registry.cjs');
const directory = path.join(root, 'temp/workshop-build');
const defaultBuild = path.join(root, 'build/web-desktop');
const hash = (file) => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const manifest = path.join(directory, 'web.json');
const pending = path.join(directory, 'pending.json');
const bundle = (build) => path.join(build, 'src/chunks/bundle.js');
function sources(info) {
    const values = {};
    for (const { sources } of Object.values(info.metadata)) {
        for (const source of sources) values[source] = hash(path.join(root, source));
    }
    return values;
}
function engineFiles() {
    const list = {};
    function visit(folder) {
        for (const e of fs.readdirSync(folder, { withFileTypes: true })) {
            const file = path.join(folder, e.name);
            if (e.isDirectory()) visit(file);
            else if (
                e.isFile() &&
                /\.(ts|prefab|scene|effect|anim|mtl|png|jpg|ogg|wav|ttf)$/.test(e.name)
            ) {
                const stat = fs.statSync(file);
                list[relative(file)] = stat.size + '-' + stat.mtimeMs;
            }
        }
    }
    visit(path.join(root, 'assets'));
    return list;
}
function changes(before, after) {
    return [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(
        (k) => before[k] !== after[k]
    );
}
function record(phase) {
    const info = registry();
    const data = { config: sources(info), engine: engineFiles() };
    fs.mkdirSync(directory, { recursive: true });
    if (phase === 'begin') return fs.writeFileSync(pending, JSON.stringify(data));
    const old = JSON.parse(fs.readFileSync(pending, 'utf8'));
    const modified = [...changes(old.config, data.config), ...changes(old.engine, data.engine)];
    if (modified.length)
        throw new Error('构建期间项目发生更改，请核对后重新导出 ' + modified.join('、'));
    data.bundle = hash(bundle(defaultBuild));
    data.time = new Date().toISOString();
    fs.writeFileSync(manifest, JSON.stringify(data));
    fs.unlinkSync(pending);
}
function buildStatus(build, info) {
    if (!fs.existsSync(bundle(build)) || !fs.existsSync(path.join(build, 'application.js')))
        return { state: 'missing' };
    if (build !== defaultBuild || !fs.existsSync(manifest)) return { state: 'unknown' };
    try {
        const data = JSON.parse(fs.readFileSync(manifest, 'utf8'));
        if (data.bundle !== hash(bundle(build))) return { state: 'unknown' };
        const config = changes(data.config, sources(info)),
            engine = changes(data.engine, engineFiles());
        return {
            state: config.length || engine.length ? 'outdated' : 'current',
            time: data.time,
            config,
            engine,
        };
    } catch {
        return { state: 'unknown' };
    }
}
module.exports = { buildStatus };
if (require.main === module) record(process.argv[2]);
