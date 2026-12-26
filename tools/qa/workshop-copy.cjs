'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { once } = require('node:events');
const { registry } = require('../card-editor/registry.cjs');
const { appearanceFiles } = require('../config-paths.cjs');
const { createEditorServer } = require('../card-editor-server.cjs');

async function temporaryStudio() {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'the-end-current-workshop-'));
    const snapshot = registry();
    const copy = (paths) =>
        Object.fromEntries(
            Object.entries(paths).map(([key, file]) => {
                const out = path.join(directory, path.basename(file));
                fs.copyFileSync(file, out);
                return [key, out];
            })
        );
    const files = copy(snapshot.paths);
    const styles = copy(appearanceFiles);
    const backupDirectory = path.join(directory, 'backups');
    const server = createEditorServer({
        buildDirectory: process.env.THE_END_QA_WEB_DIR,
        files,
        appearanceFiles: styles,
        suitDirectory: directory,
        backupDirectory,
    });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const origin = 'http://127.0.0.1:' + server.address().port;
    function api(route, method = 'GET', value) {
        return fetch(origin + '/api/' + route, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(value),
        });
    }
    async function close() {
        server.closeAllConnections();
        await new Promise((resolve) => server.close(resolve));
        if (
            path.dirname(directory) === path.resolve(os.tmpdir()) &&
            path.basename(directory).startsWith('the-end-current-workshop-')
        )
            fs.rmSync(directory, { recursive: true, force: true });
    }
    const read = (key) => JSON.parse(fs.readFileSync(files[key], 'utf8'));
    const disk = () =>
        Object.fromEntries(
            Object.values({
                ...files,
                ...Object.fromEntries(Object.entries(styles).map(([k, v]) => [k + '-art', v])),
            }).map((file) => [path.basename(file), fs.readFileSync(file, 'utf8')])
        );
    return { origin, api, files, styles, backupDirectory, close, read, disk };
}
module.exports = { temporaryStudio };
