// Node-only microbenchmarks. Compare equal work while retaining the new sessions in a bounded ring.
const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs');
const { createLoader } = require('./load-ts.cjs');

function open(root) {
    const load = createLoader();
    const from = (name) => load(path.join(root, 'assets/game', name + '.ts'));
    const read = (file) => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
    const registry = from('core/content/ContentRegistry');
    const cards = read('assets/resources/data/cards.json');
    if (registry.installGameContent)
        registry.installGameContent(cards, read('assets/resources/data/enemies.json'));
    else from('core/content/CardCatalog').installCatalog(cards);
    const { GameSession } = from('application/GameSession');
    const { SaveRepository } = from('infrastructure/SaveRepository');
    const memory = new Map();
    const store = new SaveRepository({
        getItem: (key) => memory.get(key) ?? null,
        setItem: (key, value) => memory.set(key, value),
    });
    const game = new GameSession(17, store);
    const start = game.execute({ type: 'start', tier: 'standard' });
    if (!start.ok || store.warning) throw new Error(start.message + store.warning);
    const ring = new Array(32);
    return {
        newSession(i) {
            const session = new GameSession(i + 1);
            ring[i % ring.length] = session;
            return session.view.supplies + session.view.health;
        },
        writeCheckpoint() {
            store.save(game.game.exportState());
            if (store.warning) throw new Error(store.warning);
            return memory.get(store.key).length;
        },
    };
}

function sample(fn, iterations) {
    let check = 0;
    const start = process.hrtime.bigint();
    for (let i = 0; i < iterations; i++) check += fn(i);
    const elapsed = Number(process.hrtime.bigint() - start) / 1e6;
    if (!check) throw new Error('Benchmark performed no work');
    return elapsed / iterations;
}

const current = open(path.resolve(__dirname, '..'));
const previous = process.argv[2] ? open(path.resolve(process.argv[2])) : null;
const rounds = 9;
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const tests = [];
for (const [name, iterations] of [
    ['newSession', 1200],
    ['writeCheckpoint', 180],
]) {
    const now = [],
        old = [];
    // Unmeasured warm-up, then alternate order. Every checkpoint uses the same seed-17 map.
    sample(current[name], iterations);
    if (previous) sample(previous[name], iterations);
    for (let i = 0; i < rounds; i++) {
        if (i % 2 && previous) old.push(sample(previous[name], iterations));
        now.push(sample(current[name], iterations));
        if (!(i % 2) && previous) old.push(sample(previous[name], iterations));
    }
    tests.push({
        name,
        iterations,
        medianMs: median(now),
        samplesMs: now,
        ...(previous
            ? { baselineMs: median(old), baselineSamplesMs: old, ratio: median(old) / median(now) }
            : {}),
    });
}
console.log(
    JSON.stringify(
        {
            date: new Date().toISOString(),
            node: process.version,
            cpu: os.cpus()[0].model,
            rounds,
            scope: 'Loaded data. New camp session without save. Export, validate and write v6 with backup to memory. No rendering or disk I/O.',
            tests,
        },
        null,
        2
    )
);
