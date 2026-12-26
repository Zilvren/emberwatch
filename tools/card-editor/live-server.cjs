// Only the developer CLI watches files. Isolated test servers keep their original module graph.
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { createHash } = require('node:crypto');
const { root, inventory } = require('./registry.cjs');
const entry = path.join(root, 'tools/card-editor-server.cjs');
const support = [
    'check-suit-content.cjs',
    'check-content.cjs',
    'config-paths.cjs',
    'load-ts.cjs',
].map((n) => path.join(root, 'tools', n));

function stamp() {
    const digest = createHash('sha256');
    const files = [
        entry,
        ...support,
        ...fs
            .readdirSync(__dirname)
            .filter((s) => /\.(?:c?js|mjs|css|html)$/.test(s))
            .map((s) => path.join(__dirname, s)),
    ];
    for (const file of files.sort()) {
        const stat = fs.statSync(file);
        digest.update(file + ':' + stat.size + ':' + stat.mtimeMs);
    }
    // Editing regular balance values must not interrupt sessions. Table membership and native
    // binding contracts, however, affect which files and controls may be served.
    for (const file of inventory().sort()) {
        digest.update(file);
        if (
            /(bundled-tables|media-directories|card-atlases|artwork|texts|theme)\.json$/.test(file)
        ) {
            const row = JSON.parse(fs.readFileSync(file, 'utf8'));
            if (/(texts|theme)\.json$/.test(file))
                digest.update(
                    JSON.stringify(row, (k, v) => (typeof v === 'object' ? v : typeof v))
                );
            else digest.update(JSON.stringify(row));
        }
    }
    return digest.digest('hex').slice(0, 16);
}
function createDevelopmentServer(factory, options = {}) {
    let generation = stamp();
    let handler = factory({ ...options, generation });
    function refresh() {
        const next = stamp();
        if (next === generation) return;
        for (const key of Object.keys(require.cache)) {
            if (
                key === entry ||
                support.includes(key) ||
                key.startsWith(__dirname + path.sep) ||
                key.startsWith(path.join(root, 'assets', 'config') + path.sep)
            )
                delete require.cache[key];
        }
        const server = require(entry).createEditorServer({ ...options, generation: next });
        handler = server;
        generation = next;
    }
    return http.createServer((req, res) => {
        if (req.url?.startsWith('/api/') || req.url === '/' || req.url === '/editor.js') {
            try {
                refresh();
            } catch (e) {
                // Fail closed on edits while a source file is mid-write. The next request retries.
                if (req.method !== 'GET') {
                    res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
                    res.end(
                        JSON.stringify({ error: '正在更新工坊配置，请稍后重试。' + e.message })
                    );
                    return;
                }
            }
        }
        handler.emit('request', req, res);
    });
}
module.exports = { createDevelopmentServer };
