const { readTable, splitAppearance } = require('./appearance.cjs');
const { isDeepStrictEqual } = require('node:util');
const fs = require('node:fs');
const path = require('node:path');
const { createHash, randomUUID } = require('node:crypto');

const revision = (text) => createHash('sha256').update(text).digest('hex');
const tableRevision = (text, appearance) => revision(appearance === undefined ? text : JSON.stringify([text, appearance]));
const problem = (status, message, issues) => Object.assign(new Error(message), { status, issues });
const conflict = (name) => problem(409, name + ' 已被其他页面修改。草稿仍在，请核对差异后合并。');

/** Compile a complete, coherent candidate before creating any backup or working file. */
function createCatalogStore(resources, backupDirectory, io = fs, compile) {
    const keys = Object.keys(resources);
    function prepare(changes = {}, writing = false) {
        const names = Object.keys(changes ?? {});
        if (
            !changes ||
            Array.isArray(changes) ||
            typeof changes !== 'object' ||
            (writing && !names.length) ||
            names.some((name) => !Object.hasOwn(resources, name))
        )
            throw problem(400, '配置名称无效。');
        const appearances = {};
        const originals = {},
            tables = {},
            revisions = {};
        for (const name of keys) {
            const { file, readOnly, appearance, embedded } = resources[name];
            if (writing && names.includes(name) && readOnly)
                throw problem(403, '临时工坊缺少独立数据文件。');
            const text = io.readFileSync(file, 'utf8');
            originals[name] = text;
            if (appearance) appearances[name] = io.readFileSync(appearance, 'utf8');
            revisions[name] = tableRevision(text, embedded ? undefined : appearances[name]);
            if (names.includes(name)) {
                if (changes[name]?.revision !== revisions[name]) throw conflict(name);
                tables[name] = changes[name].catalog;
            } else {
                try {
                    tables[name] = readTable(name, text, appearances[name], !embedded);
                } catch {
                    throw problem(422, name + '.json 无法解析，请核对项目文件或备份。');
                }
            }
        }
        const catalogs = compile
            ? compile(tables, originals, names)
            : Object.fromEntries(
                  keys.map((name) => [name, resources[name].validate(tables[name])])
              );
        const result = Object.fromEntries(
            keys.map((name) => [
                name,
                {
                    catalog: catalogs[name],
                    revision: revisions[name],
                    ...(resources[name].readOnly ? { readOnly: true } : {}),
                },
            ])
        );
        return { result, originals, appearances, names };
    }
    function write(changes) {
        const { names, result: prepared, originals, appearances } = prepare(changes, true);
        const stamp = new Date().toISOString();
        const result = { savedAt: stamp };
        const batch = [];
        const backups = [];
        function stage(name, file, previous, next, backup) {
            if (previous === next) return;
            const temp = path.join(path.dirname(file), '.' + name + '-' + randomUUID() + '.tmp');
            batch.push({ name, file, previous, next, backup, temp });
        }
        for (const name of names) {
            const { file, indent = 2, appearance, embedded } = resources[name];
            const catalog = prepared[name].catalog;
            const backup = name + '-' + stamp.replace(/[:.]/g, '-') + '-' + randomUUID() + '.json';
            let previous = originals[name];
            let next = JSON.stringify(catalog, null, indent) + '\n';
            let nextArt;
            if (appearance && !embedded) {
                const art = appearances[name];
                // A backup stays a single importable workshop document. Both physical
                // files participate in the same revision, conflict checks and rollback.
                previous = JSON.stringify(readTable(name, originals[name], art), null, indent) + '\n';
                const { rules, styles } = splitAppearance(name, catalog);
                nextArt = isDeepStrictEqual(JSON.parse(art), { ...styles }) ? art : JSON.stringify(styles, null, 4) + '\n';
                next = isDeepStrictEqual(JSON.parse(originals[name]), rules) ? originals[name] : JSON.stringify(rules, null, indent) + '\n';
                stage(name, appearance, art, nextArt, backup);
            }
            stage(name, file, originals[name], next, backup);
            backups.push({ backup, previous });
            result[name] = { catalog, revision: tableRevision(next, nextArt), savedAt: stamp, backup };
        }
        io.mkdirSync(backupDirectory, { recursive: true });
        const written = [];
        try {
            for (const entry of backups) {
                io.writeFileSync(path.join(backupDirectory, entry.backup), entry.previous, {
                    flag: 'wx',
                });
            }
            for (const entry of batch) io.writeFileSync(entry.temp, entry.next, { flag: 'wx' });
            // External editors do not use our lock. Check dependencies as well as changed rows.
            for (const name of keys) {
                const { file, appearance } = resources[name];
                if (io.readFileSync(file, 'utf8') !== originals[name] ||
                    (appearance && io.readFileSync(appearance, 'utf8') !== appearances[name]))
                    throw conflict(name);
            }
            for (const entry of batch) {
                if (io.readFileSync(entry.file, 'utf8') !== entry.previous)
                    throw conflict(entry.name);
                io.renameSync(entry.temp, entry.file);
                written.push(entry);
            }
        } catch (error) {
            // Keep restoring other files if one was modified externally or is locked.
            const manual = [];
            for (const entry of written.reverse()) {
                try {
                    if (io.readFileSync(entry.file, 'utf8') !== entry.next)
                        throw conflict(entry.name);
                    io.writeFileSync(entry.temp, entry.previous, { flag: 'wx' });
                    io.renameSync(entry.temp, entry.file);
                } catch {
                    manual.push(entry.backup);
                }
            }
            if (manual.length)
                throw problem(500, '部分文件未能恢复，请核对备份 ' + manual.join('、'));
            throw error;
        } finally {
            for (const entry of batch) if (io.existsSync(entry.temp)) io.unlinkSync(entry.temp);
        }
        return result;
    }
    const snapshot = (changes) => prepare(changes).result;
    // A browser selects a known batch, never an arbitrary file path. Reading cannot restore to disk.
    function batches() {
        const found = new Map();
        if (!io.existsSync(backupDirectory)) return found;
        for (const entry of io.readdirSync(backupDirectory, { withFileTypes: true })) {
            if (!entry.isFile()) continue;
            const match =
                /^([a-z][a-z0-9-]*)-(\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d-\d{3}Z)-[\da-f-]{36}\.json$/.exec(
                    entry.name
                );
            if (!match || !Object.hasOwn(resources, match[1]) || resources[match[1]].readOnly)
                continue;
            const [, name, id] = match;
            if (!found.has(id)) found.set(id, {});
            found.get(id)[name] = entry.name;
        }
        return found;
    }
    function history() {
        return [...batches()]
            .sort(([a], [b]) => b.localeCompare(a))
            .map(([id, group]) => ({
                id,
                names: Object.keys(group),
                time: id.replace(/T(\d\d)-(\d\d)-(\d\d)-(\d{3})Z$/, 'T$1:$2:$3.$4Z'),
            }));
    }
    function backup(id) {
        const group = batches().get(id);
        if (!group) throw problem(404, '没有找到这次备份。');
        return Object.fromEntries(
            Object.entries(group).map(([name, file]) => [
                name,
                JSON.parse(io.readFileSync(path.join(backupDirectory, file), 'utf8')),
            ])
        );
    }
    function revisions() {
        return Object.fromEntries(keys.map(name => {
            const { file, appearance, embedded } = resources[name];
            return [name, tableRevision(io.readFileSync(file, 'utf8'),
                appearance && !embedded ? io.readFileSync(appearance, 'utf8') : undefined)];
        }));
    }
    return { read: (name) => snapshot()[name], snapshot, write, history, backup, revisions };
}

module.exports = { createCatalogStore, problem };
