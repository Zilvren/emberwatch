// Explicit Pink prefab authoring. The game build reads the saved prefab directly.
const N = require('./native-assets.cjs');
const U = require('./ui-authoring.cjs');

const file = 'assets/prefabs/screens/RestScreen.prefab';
const art = 'assets/ashen-labyrinth/interface/';
const previous = N.read(file);
const labels = N.read('assets/config/text/texts.json').labels.rest;
const g = new N.Graph(file, 'RestScreen');
g.root = g.node('RestScreen', null);
g.component(g.root, N.script('GameView'), { key: 'rest' });
const theme = N.asset(N.uuid('assets/config/presentation/theme.json'), 'cc.JsonAsset');
const serif = 'KaiTi, "Kaiti SC", STKaiti, "Noto Serif CJK SC", serif';

function prop(parent, name, image, x, y, width, height) {
    const frame = Object.values(N.read(art + image + '.meta').subMetas).find(meta => meta.importer === 'sprite-frame');
    if (!frame) throw new Error('Import the Pink SpriteFrame for ' + image);
    const node = g.node(name, parent, x, y, width, height);
    return g.component(node, 'cc.Sprite', { ...N.cleanComponent(N.spriteTemplate),
        _spriteFrame: N.asset(frame.uuid, 'cc.SpriteFrame'), _color: N.color('ffffff'),
        _customMaterial: null, _sizeMode: 0, _type: 0, _trim: false });
}

function ink(parent, name, value, key, x, y, width, height, size, color, align = 1) {
    const { node, label } = g.label(name, value, 0, 0, width, height, size, color);
    U.move(g, node, parent);
    g.graph[node]._lpos = N.vec(x, y);
    Object.assign(g.graph[label], { _font: null, _isSystemFontUsed: true, _fontFamily: serif,
        _horizontalAlign: align, _verticalAlign: 1, _isBold: false, _enableWrapText: false,
        _enableOutline: true, _outlineColor: N.color('29202b', 200), _outlineWidth: 1,
        _lineHeight: size + 4 });
    if (key) g.component(node, N.script('UIValue'), { key, format: '{value}' });
    return label;
}

function button(parent, id, caption, x, y, width, height) {
    const node = U.button(g, id, caption, x, y, width, height, 'quiet');
    U.move(g, node, parent);
    const style = g.graph[node]._components.map(ref => g.graph[ref.__id__])
        .find(comp => comp.__type__ === N.script('ButtonPresentation'));
    Object.assign(style, { theme, darkSurface: true, transparentSurface: true });
    const label = g.graph[style.caption.__id__];
    Object.assign(label, { _fontFamily: serif, _fontSize: 26, _lineHeight: 32, _isBold: true });
    return { node, surface: style.surface.__id__, style, captionNode: label.node.__id__ };
}

prop(g.root, 'Painting', 'rest-alcove.jpg', 0, 0, 1440, 900);
const shade = g.node('EdgeShade', g.root);
g.component(shade, 'cc.Graphics', N.cleanComponent(N.graphicTemplate));
g.component(shade, N.script('SceneShade'), { top: 115, topDepth: 200, bottom: 200,
    right: 0, tint: N.color('241b27') });
const controls = g.node('RestControls', g.root);
const header = g.node('Heading', controls, -650, 340, 380, 100);
ink(header, 'Day', '第 — 天 · 休息点', 'rest/day', 152, 37, 304, 28, 19, 'e3c69c', 0);
ink(header, 'Location', '余温壁炉', 'rest/title', 208, -9, 416, 72, 54, 'ffebcb', 0);
ink(controls, 'Health', '血量  — / —', 'rest/health', 566, 370, 190, 40, 25, 'f5dfc3', 2);

const choices = g.node('Choices', controls, 0, -276, 880, 196);
const options = [
    ['rest-heal', 'rest-bedroll.png', 130, 83, '恢复 — 点血量', 'rest/recovery'],
    ['rest-synthesis', 'nav-recipes.png', 115, 97, '', ''],
    ['rest-bag', 'nav-satchel.png', 100, 101, '背包 — 张 · 安全箱 — 张', 'rest/pack'],
];
for (const [index, [id, image, w, h, hint, key]] of options.entries()) {
    const path = 'RestControls/Choices/' + id + '/ButtonSurface/';
    const caption = labels[path + id + 'Caption'];
    const item = button(choices, id, caption, (index - (options.length - 1) / 2) * 310, 0, 246, 196);
    prop(item.surface, 'Object', image, 0, 44, w, h);
    item.style.paintedSurface = N.ref(prop(item.surface, 'Nameplate', 'turn-plaque.png', 0, -28, 158, 44));
    // Ink is on top of the painted plate. The whole illustration remains the hit area.
    U.move(g, item.captionNode, item.surface);
    g.graph[item.captionNode]._lpos = N.vec(0, -28);
    const transform = g.graph[item.captionNode]._components.map(r => g.graph[r.__id__]).find(c => c.__type__ === 'cc.UITransform');
    transform._contentSize.width = 151;
    transform._contentSize.height = 40;
    ink(item.surface, 'Description', hint || labels[path + 'Description'], key, 0, -76, 242, 48, 18, 'f0dfcb');
}
const onward = button(controls, 'rest-done', labels['RestControls/rest-done/ButtonSurface/rest-doneCaption'], 569, -402, 178, 55);
Object.assign(onward.style, { transparentSurface: false });
g.graph[onward.style.caption.__id__]._fontSize = 22;

// Match by action even when a surviving control moved under the new choice row.
function prefabIds(graph) {
    const ids = new Map();
    function walk(index, path) {
        const node = graph[index];
        if (!node._components) return;
        const components = node._components.map(ref => graph[ref.__id__]);
        const action = components.find(c => c.__type__ === N.script('ButtonAction'));
        const key = action ? '/' + action.actionId : path + '/' + node._name;
        ids.set(key, graph[node._prefab.__id__]);
        for (const c of components) ids.set(key + '/@' + c.__type__, graph[c.__prefab.__id__]);
        for (const child of node._children) walk(child.__id__, key);
    }
    walk(graph[0].data.__id__, '');
    return ids;
}
const oldIds = prefabIds(previous);
for (const [key, info] of prefabIds(g.graph)) {
    const oldCaption = key.replace(/\/(rest-[\w-]+)Caption(?=\/|$)/, '/Caption');
    info.fileId = (oldIds.get(key) ?? oldIds.get(oldCaption))?.fileId ?? N.identifier(file + ':' + key);
}
g.save();
