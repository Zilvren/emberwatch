const fs = require('node:fs');
const path = require('node:path');
const { ts } = require('./load-ts.cjs');
const root = path.resolve(__dirname, '..');
const normalized = (file) => file.replaceAll('\\', '/');
const layer = (file) => normalized(file).split('/assets/game/')[1]?.split('/')[0];
const ruleModule = (file) => /\/core\/systems\/(?:.*\/)?[^/]+Rules\.ts$/.test(normalized(file));
const known = new Set(['core', 'application', 'presentation', 'infrastructure']);

function walk(dir) {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const file = path.join(dir, entry.name);
        return entry.isDirectory() ? walk(file) : entry.name.endsWith('.ts') ? [file] : [];
    });
}

function dependencyViolation(from, to) {
    const a = layer(from),
        b = layer(to);
    if (!known.has(a) || !known.has(b)) return 'unclassified module or module outside assets/game';
    if (ruleModule(to) && !normalized(from).endsWith('/core/SurvivalGame.ts'))
        return 'rule modules communicate via ports bound by SurvivalGame';
    const queries = normalized(from).includes('/core/queries/');
    if ((queries || a !== 'core') && normalized(to).includes('/core/systems/'))
        return 'rule implementation is private to core; use a read query or a game command';
    if (normalized(from).includes('/core/state/') && normalized(to).includes('/core/systems/'))
        return 'save data and validation cannot depend on rule execution';
    if (normalized(from).includes('/core/content/') && normalized(to).includes('/core/systems/'))
        return 'data definitions cannot depend on rule execution';
    if (a === 'core' && b !== 'core') return 'core only depends on core';
    if (a === 'application' && !['application', 'core'].includes(b))
        return 'application depends on ports and core, not concrete adapters';
    if (a === 'infrastructure' && b === 'presentation')
        return 'storage and loading cannot depend on the UI';
    if (a === 'presentation' && normalized(to).endsWith('/core/SurvivalGame.ts'))
        return 'presentation reads GameReadModel and sends commands';
    if (
        a === 'presentation' &&
        b === 'infrastructure' &&
        !normalized(from).endsWith('/presentation/GameDirector.ts')
    )
        return 'only the composition root constructs infrastructure';
    return '';
}

// Check the source graph too: type-only cycles couple independently owned contracts.
function imports(file, text, javascript = false, fail = () => {}) {
    const source = ts.createSourceFile(
        file,
        text,
        ts.ScriptTarget.ES2020,
        true,
        javascript ? ts.ScriptKind.JS : ts.ScriptKind.TS
    );
    const requests = new Set();
    const visit = (node) => {
        if (
            !javascript &&
            layer(file) === 'core' &&
            ts.isCallExpression(node) &&
            ['Math.random', 'Date.now'].includes(node.expression.getText(source))
        )
            fail('non-deterministic core operation ' + node.expression.getText(source));
        let specifier;
        if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node))
            specifier = node.moduleSpecifier;
        else if (ts.isExternalModuleReference(node)) specifier = node.expression;
        else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument))
            specifier = node.argument.literal;
        else if (
            ts.isCallExpression(node) &&
            (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
                (ts.isIdentifier(node.expression) && node.expression.text === 'require'))
        )
            specifier = node.arguments[0];
        if (specifier && ts.isStringLiteralLike(specifier)) requests.add(specifier.text);
        else if (specifier && !javascript)
            fail('computed module request is not statically verifiable');
        ts.forEachChild(node, visit);
    };
    visit(source);
    return requests;
}

function configGroup(project, data) {
    return normalized(path.relative(path.resolve(project, 'assets/config'), data)).split('/')[0];
}
function canReadTable(owner, group) {
    if (group === 'gameplay' || group === 'text') return known.has(owner);
    if (group === 'compatibility' || group === 'loading') return owner === 'infrastructure';
    return owner === 'presentation' && (group === 'presentation' || group === 'catalogs');
}

function inspect(project = root) {
    const files = new Set(walk(path.resolve(project, 'assets/game')));
    const edges = new Map(),
        failures = [],
        tablePaths = new Set();
    const code = path.resolve(project, 'assets/game');
    for (const name of fs.readdirSync(code, { recursive: true }))
        if (name.endsWith('.json')) failures.push('Configuration in code directory: ' + name);
    const label = (file) => normalized(path.relative(project, file));
    let sourceEdges = 0,
        runtimeEdges = 0;
    for (const file of files) {
        const source = fs.readFileSync(file, 'utf8');
        const javascript = ts.transpileModule(source, {
            fileName: file,
            compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS },
        }).outputText;
        const runtime = imports(file + '.js', javascript, true);
        const targets = new Set();
        if (!known.has(layer(file))) failures.push(label(file) + ': unclassified game module');
        const declared = imports(file, source, false, (msg) =>
            failures.push(label(file) + ': ' + msg)
        );
        for (const request of new Set([...declared, ...runtime])) {
            if (!request.startsWith('.')) {
                if (['core', 'application'].includes(layer(file)))
                    failures.push(label(file) + ': engine/external import ' + request);
                continue;
            }
            if (request.endsWith('.json')) {
                const data = path.resolve(path.dirname(file), request);
                tablePaths.add(data);
                const group = configGroup(project, data);
                if (!canReadTable(layer(file), group) || !fs.existsSync(data))
                    failures.push(label(file) + ': unresolved or forbidden table ' + request);
                continue;
            }
            const base = path.resolve(path.dirname(file), request.replace(/\.(?:js|ts)$/, ''));
            const target = [base + '.ts', path.join(base, 'index.ts')].find((value) =>
                files.has(value)
            );
            if (!target) {
                failures.push(label(file) + ': unresolved or out-of-tree import ' + request);
                continue;
            }
            sourceEdges++;
            const violation = dependencyViolation(file, target);
            if (violation) failures.push(label(file) + ': ' + violation + ' (' + request + ')');
            targets.add(target);
            if (runtime.has(request)) runtimeEdges++;
        }
        edges.set(file, targets);
    }
    const visited = new Set(),
        stack = [];
    function visit(file) {
        if (stack.includes(file)) {
            failures.push(
                'source cycle: ' +
                    [...stack.slice(stack.indexOf(file)), file].map(label).join(' → ')
            );
            return;
        }
        if (visited.has(file)) return;
        stack.push(file);
        for (const next of edges.get(file)) visit(next);
        stack.pop();
        visited.add(file);
    }
    files.forEach(visit);
    const ruleModules = [...files].filter(ruleModule);
    const crossRuleImports = ruleModules.reduce(
        (sum, file) => sum + [...edges.get(file)].filter(ruleModule).length,
        0
    );
    return {
        files: files.size,
        sourceEdges,
        runtimeEdges,
        tables: tablePaths.size,
        ruleModules: ruleModules.length,
        crossRuleImports,
        failures,
    };
}

if (require.main === module) {
    const report = inspect();
    console.log(JSON.stringify(report, null, 2));
    if (report.failures.length) process.exitCode = 1;
}
module.exports = { inspect, dependencyViolation, canReadTable };
