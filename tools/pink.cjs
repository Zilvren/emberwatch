const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { spawnSync } = require('node:child_process');

const project = path.resolve(__dirname, '..');
const settings = JSON.parse(fs.readFileSync(path.join(project, '.pink/settings.json'), 'utf8'));
// Pink's native engine modules are built for its Electron runtime, not system Node.
const runtime = process.env.PINK_EXECUTABLE ?? 'C:/software/work/PinK/PinK.exe';
if (!fs.existsSync(runtime)) throw new Error('Set PINK_EXECUTABLE to the installed PinK.exe path.');

const runtimeDir = path.dirname(runtime);
const bundledCli = path.join(runtimeDir, 'resources/toolchain/cli/dist/cli.js');
const useBundledCli = fs.existsSync(bundledCli);

function readJsonIfExists(file) {
    if (!fs.existsSync(file)) return null;
    try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; }
}

let cli;
let enginePath = null;
let engineVersion = settings['cocos.engine.version'];
if (useBundledCli) {
    cli = bundledCli;
    const sdkState = readJsonIfExists(path.join(project, 'temp/engine-sdk.json'));
    const cliMeta = readJsonIfExists(path.join(runtimeDir, 'resources/toolchain/cli.json'));
    const candidates = [
        sdkState?.engine?.path ? { path: sdkState.engine.path, version: sdkState.engine.version } : null,
        cliMeta?.release?.recommended_engine_version
            ? {
                path: path.join(process.env.APPDATA, 'cocos-default/engines', cliMeta.release.recommended_engine_version),
                version: cliMeta.release.recommended_engine_version,
            }
            : null,
        {
            path: path.join(process.env.APPDATA, 'cocos-default/engines', settings['cocos.engine.version']),
            version: settings['cocos.engine.version'],
        },
    ].filter(Boolean);
    const resolved = candidates.find(item => item.path && fs.existsSync(item.path));
    if (resolved) {
        enginePath = resolved.path;
        if (resolved.version) engineVersion = resolved.version;
    }
} else {
    const engineRoot = path.join(process.env.APPDATA, 'cocos-default',
        `cocos-${settings['cocos.engine.version']}`);
    cli = path.join(engineRoot, 'dist/cli.js');
}
if (!fs.existsSync(cli)) throw new Error(`Pink COCOS CLI not found: ${cli}`);

const buildArgs = process.argv.slice(2);
const hasEnginePath = buildArgs.includes('--engine-path');
const cliArgs = useBundledCli && enginePath && !hasEnginePath
    ? ['--engine-path', enginePath, ...buildArgs]
    : buildArgs;
const platformIndex = buildArgs.indexOf('--platform');
const wechatCompat = engineVersion === '4.0.0-beta.1'
    && platformIndex >= 0 && buildArgs[platformIndex + 1] === 'wechatgame';
const childEnv = { ...process.env, ELECTRON_RUN_AS_NODE: '1', PINK_CLI_ENTRY: cli };
const appRoot = path.join(runtimeDir, 'resources/app');
const cocosBootstrap = path.join(appRoot, 'out/vs/platform/cocos/node/bootstrap-cocos.pink.js');
const nodeArgs = [];
if (useBundledCli && fs.existsSync(cocosBootstrap)) {
    // PinK's bundled CLI ships Node-ABI gl/sharp; PinK's bootstrap redirects them to its Electron-ABI host packages.
    childEnv.VSCODE_COCOS_PROCESS = 'true';
    childEnv.VSCODE_COCOS_APP_ROOT = appRoot;
    nodeArgs.push(`--import=${pathToFileURL(cocosBootstrap).href}`);
}
if (wechatCompat) {
    const preload = path.join(__dirname, 'spine/wechat-babel-compat.cjs').replaceAll('\\', '/');
    childEnv.NODE_OPTIONS = [childEnv.NODE_OPTIONS, '--require "' + preload + '"'].filter(Boolean).join(' ');
    childEnv.THE_END_WECHAT_WASM_COMPAT = '1';
}
const result = spawnSync(runtime, [...nodeArgs, path.join(__dirname, 'pink-runtime.cjs'), ...cliArgs], {
    cwd: project,
    env: childEnv,
    stdio: 'inherit',
});
if (result.error) throw result.error;
process.exit(result.status ?? 1);
