'use strict';
// Pink replaces the export in place. A long native browser run must never mix two exports.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
function snapshotWeb(build) {
    const pinned = process.env.THE_END_QA_WEB_DIR;
    if (pinned) return { directory: path.resolve(pinned), dispose() {} };
    const source = path.resolve(build);
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'the-end-web-regression-'));
    const dispose = () => {
        if (
            path.dirname(directory) === path.resolve(os.tmpdir()) &&
            path.basename(directory).startsWith('the-end-web-regression-')
        ) {
            fs.rmSync(directory, { recursive: true, force: true, maxRetries: 3 });
        }
    };
    try {
        const identify = () =>
            ['index.html', 'application.js', 'src/chunks/bundle.js', 'assets/main/index.js']
                .map((name) => fs.statSync(path.join(source, name)).mtimeMs)
                .join('/');
        const before = identify();
        fs.cpSync(source, directory, { recursive: true, filter: (file) => !file.endsWith('.map') });
        if (before !== identify())
            throw new Error('导出在复制时发生变化，请在构建完成后运行检查。');
        return { directory, dispose };
    } catch (error) {
        dispose();
        throw error;
    }
}
module.exports = { snapshotWeb };

// Keep the same export through real-game reloads, workshop draft injection and both
// profession paths. The parent alone owns the temporary directory and removes it on exit.
if (require.main === module) {
    const { spawnSync } = require('node:child_process');
    const root = path.resolve(__dirname, '../..');
    const snapshot = snapshotWeb(path.join(root, 'build/web-desktop'));
    try {
        const env = { ...process.env, THE_END_QA_WEB_DIR: snapshot.directory };
        const steps = [
            ['tools/test-production-web.cjs'],
            [process.env.npm_execpath, 'run', 'test:workshop'],
            [process.env.npm_execpath, 'run', 'test:suits:web'],
        ];
        for (const args of steps) {
            const result = spawnSync(process.execPath, args, { cwd: root, env, stdio: 'inherit' });
            if (result.error) throw result.error;
            if (result.status !== 0) {
                process.exitCode = result.status ?? 1;
                break;
            }
        }
    } finally {
        snapshot.dispose();
    }
}
