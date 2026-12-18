// Project verification. The browser uses disposable storage and never publishes a build.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync, execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const label = (file) => path.relative(root, file).replaceAll('\\', '/');
const web = process.argv.includes('--web');
const core = process.argv.includes('--core');
const pkg = require('../package.json');
const npm = process.env.npm_execpath;
if (!npm || !fs.existsSync(npm))
    throw new Error('Run through npm run verify or npm run verify:web.');
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const directory = path.join(root, 'output/verification', stamp);
const evidence = 'output/playwright/production-' + stamp;
fs.mkdirSync(directory, { recursive: true });
const git = (args) => {
    try {
        return execFileSync('git', args, {
            cwd: root,
            encoding: 'utf8',
            stdio: ['ignore', 'pipe', 'ignore'],
        }).trim();
    } catch {
        return null;
    }
};
const report = {
    project: 'The end',
    started: new Date().toISOString(),
    node: process.version,
    platform: process.platform,
    engine: require('../.pink/settings.json')['cocos.engine.version'],
    revision: git(['rev-parse', 'HEAD']),
    branch: git(['branch', '--show-current']),
    dirty: !!git(['status', '--porcelain']),
    core,
    web,
    passed: false,
    steps: [],
};
const write = () =>
    fs.writeFileSync(path.join(directory, 'report.json'), JSON.stringify(report, null, 2) + '\n');
function run(script) {
    const log = path.join(directory, script.replaceAll(':', '-') + '.log');
    const begin = Date.now();
    console.log('→ npm run ' + script);
    const handle = fs.openSync(log, 'w');
    let result;
    try {
        result = spawnSync(process.execPath, [npm, 'run', script], {
            cwd: root,
            stdio: ['ignore', handle, handle],
            windowsHide: true,
            env: { ...process.env, PLAYWRIGHT_EVIDENCE_DIR: evidence, NO_COLOR: '1' },
        });
    } finally {
        fs.closeSync(handle);
    }
    const step = {
        script,
        command: pkg.scripts[script],
        exit: result.status,
        durationMs: Date.now() - begin,
        log: label(log),
    };
    const output = fs.readFileSync(log, 'utf8');
    if (script === 'test' || script === 'test:core') {
        step.counts = Object.fromEntries(
            [...output.matchAll(/^# (tests|pass|fail|cancelled|skipped|todo) (\d+)/gm)].map(
                ([, name, n]) => [name, Number(n)]
            )
        );
    }
    if (script === 'build:web')
        step.warnings = output.split(/\r?\n/).filter((line) => /\bWARN\b/.test(line));
    if (script === 'test:web') step.browserReport = evidence + '/result.json';
    report.steps.push(step);
    write();
    if (result.error) throw result.error;
    if (result.status !== 0) {
        console.error(
            output
                .split(/\r?\n/)
                .filter((line) => /^(not ok|  error:)/.test(line))
                .slice(0, 12)
                .join('\n')
        );
        console.error(output.split(/\r?\n/).slice(-18).join('\n'));
        throw new Error(script + ' failed. See ' + label(log));
    }
    if (step.counts && (!step.counts.tests || step.counts.pass !== step.counts.tests))
        throw new Error('The verification run requires a complete TAP result. See ' + label(log));
    if (
        script === 'test:web' &&
        !JSON.parse(fs.readFileSync(path.join(root, step.browserReport), 'utf8')).passed
    )
        throw new Error('No successful browser report for this build');
    console.log(
        '  OK ' +
            (step.durationMs / 1000).toFixed(1) +
            's' +
            (step.counts ? ' · ' + step.counts.pass + '/' + step.counts.tests : '')
    );
}

try {
    const steps = core
        ? ['check:content', 'check:architecture', 'typecheck:core', 'test:core']
        : [
              'check:content',
              'check:assets',
              'check:architecture',
              'typecheck:core',
              'typecheck',
              'test',
          ];
    for (const step of steps) run(step);
    if (web) {
        run('build:web');
        run('test:web');
    }
    report.passed = true;
} catch (error) {
    report.error = error.message;
    process.exitCode = 1;
    console.error(error.message);
} finally {
    report.finished = new Date().toISOString();
    write();
    console.log('Report ' + label(path.join(directory, 'report.json')));
}
