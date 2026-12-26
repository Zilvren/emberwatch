const { Graph, read, ref, vec, color, asset, uuid, identifier, cleanComponent, graphicTemplate, spriteTemplate, ensureMeta, script } = require('./native-assets.cjs');
const { button, move } = require('./ui-authoring.cjs');

const popupFile = 'assets/prefabs/ui/RecipePopup.prefab';
const hudFile = 'assets/prefabs/ui/HUD.prefab';
const restFile = 'assets/prefabs/screens/RestScreen.prefab';
const actionType = script('ButtonAction');

function component(graph, node, type) {
    return graph.graph[node]._components.map((item) => item.__id__)
        .find((index) => graph.graph[index].__type__ === type);
}

function control(graph, id, caption, x, y, width, height, variant, payload = '') {
    const node = button(graph, id, caption, x, y, width, height, variant);
    const action = component(graph, node, actionType);
    graph.graph[action].payload = payload;
    return { node, action };
}

function prefabWithName(file, name) {
    const graph = new Graph(file, name);
    graph.graph = read(file);
    graph.root = graph.graph[0].data.__id__;
    return graph;
}

// The map keeps its chapter-specific recipe book when the battle bar is hidden.
const map = prefabWithName('assets/prefabs/screens/MapScreen.prefab', 'MapScreen');
if (!process.argv.includes('--popup-only') && !map.graph.some(item => item.actionId === 'recipe-open')) {
    const book = control(map, 'recipe-open', '配方表', 618, -346, 80, 54, 'secondary');
    map.graph[book.node]._active = false;
    map.save();
}
if (process.argv.includes('--map-entry-only')) return;

ensureMeta(popupFile, 'prefab');
const graph = new Graph(popupFile, 'RecipePopup');
graph.root = graph.node('RecipePopup', null);
const art = 'assets/ashen-labyrinth/interface/';
const framed = (file) => asset(uuid(art + file + '.plist'), 'cc.SpriteAtlas');
const symbolFrames = Object.values(read(art + 'control-icons.plist.meta').subMetas);
const theme = asset(uuid('assets/config/presentation/theme.json'), 'cc.JsonAsset');
const backdrop = graph.shape('RecipeBackdrop', 0, 0, 1440, 900, '251c24');
graph.component(backdrop, 'cc.BlockInputEvents');

function sprite(parent, name, frame, x, y, w, h, tint = 'ffffff') {
    const node = graph.node(name, parent, x, y, w, h);
    const id = graph.component(node, 'cc.Sprite', { ...cleanComponent(spriteTemplate),
        _spriteFrame: frame, _sizeMode: 0, _type: 0, _trim: false,
        _customMaterial: null, _color: color(tint) });
    return { node, id };
}
function illustration(parent, name, file, x, y, w, h, tint) {
    const image = Object.values(read(art + file + '.meta').subMetas).find(m => m.importer === 'sprite-frame');
    return sprite(parent, name, asset(image.uuid, 'cc.SpriteFrame'), x, y, w, h, tint);
}
function icon(parent, name, symbol, x, y, size, tint) {
    const frame = symbolFrames.find(f => f.name === 'ic-' + symbol);
    return sprite(parent, name, asset(frame.uuid, 'cc.SpriteFrame'), x, y, size, size, tint);
}
function plate(parent, name, x, y, w, h, fill, alpha, edge, line, corner) {
    const node = graph.node(name, parent, x, y, w, h);
    graph.component(node, 'cc.Graphics', cleanComponent(graphicTemplate));
    graph.component(node, script('PaperPanel'), { fill: color(fill, alpha), line: color(edge),
        innerLine: color(edge, line > 0 ? 75 : 0), lineWidth: line, corner, metalTrim: line > 0 });
    return node;
}
function line(parent, name, x, y, w, h, hex, alpha = 255) {
    const node = graph.shape(name, x, y, w, h, hex, alpha);
    move(graph, node, parent);
    return node;
}
function tool(parent, id, caption, w, h, symbol, size, tint = 'ead4b2', payload = '') {
    const result = control(graph, id, caption, 0, 0, w, h, 'quiet', payload);
    move(graph, result.node, parent);
    const style = graph.graph[component(graph, result.node, script('ButtonPresentation'))];
    Object.assign(style, { theme, darkSurface: true, transparentSurface: true });
    // Retain the accessible name and the action's focus target, while drawing only the pictogram.
    graph.graph[graph.graph[style.caption.__id__].node.__id__]._active = false;
    result.surface = style.surface.__id__;
    if (symbol) style.paintedIcon = ref(icon(result.surface, 'Glyph', symbol, 0, 0, size, tint).id);
    return result;
}
function scroll(parent, name) {
    const view = graph.node(name, parent, 0, 0, 640, 200);
    graph.component(view, 'cc.Mask', { _type: 0, _inverted: false, _segments: 4 });
    const cards = graph.node(name + 'Cards', view, 0, 100, 640, 200);
    graph.graph[component(graph, cards, 'cc.UITransform')]._anchorPoint = { __type__: 'cc.Vec2', x: .5, y: 1 };
    return graph.component(view, 'cc.ScrollView', { _content: ref(cards), horizontal: false,
        vertical: true, elastic: false, inertia: true, brake: .7, bounceDuration: 0,
        cancelInnerEvents: true, scrollEvents: [], _horizontalScrollBar: null, _verticalScrollBar: null });
}
function flow(parent, name) {
    const node = graph.node(name, parent, 0, 0, 110, 29);
    line(node, name + 'Left', -39, 0, 36, 1, 'd2b88e', 110);
    line(node, name + 'Right', 39, 0, 36, 1, 'd2b88e', 110);
    const arrow = icon(node, 'Descent', 'next', 0, 0, 28, 'dec19a');
    graph.graph[arrow.node]._lrot = { __type__: 'cc.Quat', x: 0, y: 0, z: -Math.SQRT1_2, w: Math.SQRT1_2 };
    graph.graph[arrow.node]._euler = vec(0, 0, -90);
    return node;
}

const painting = illustration(graph.root, 'Workbench', 'skill-workbench.jpg', 0, 0, 1440, 900);
const content = graph.node('WorkbenchContents', graph.root);
const rack = graph.node('RecipeRack', content, -420, 0, 438, 540);
plate(rack, 'Tray', 0, 0, 438, 540, '29222c', 188, '92755f', 1.7, 13);
illustration(rack, 'Book', 'nav-recipes.png', -164, 217, 65, 56);
line(rack, 'Rule', 0, 178, 388, 1, 'b99b78', 140);
const filters = [['all', '全部配方', 'book'], ['ready', '材料齐全', 'check'], ['partial', '部分材料', 'warning']]
    .map(([payload, label, symbol]) => tool(rack, 'recipe-filter', label, 46, 44, symbol, 24, 'd6c4ae', payload));
const category = tool(rack, 'recipe-category', '所有分类', 46, 44, 'filter', 22);
const sort = tool(rack, 'recipe-sort', '按名称排列', 46, 44, 'sort', 23);
for (const button of [...filters, category, sort]) {
    const mark = line(button.node, 'Selected', 0, -17, 23, 2, 'e1ad68');
    graph.graph[mark]._active = false;
}
const prev = tool(rack, 'recipe-prev', '上一页', 58, 44, 'prev', 28);
const next = tool(rack, 'recipe-next', '下一页', 58, 44, 'next', 28);
const empty = icon(rack, 'Empty', 'inventory', 0, -8, 67, '8c796e');
graph.graph[empty.node]._active = false;

const desk = graph.node('WorkingArea', content);
const upper = scroll(desk, 'Ingredients');
flow(desk, 'Flow');
const focus = graph.node('ExaminedCard', desk, 0, 0, 128, 184);
graph.graph[focus]._active = false;
flow(desk, 'LowerFlow');
const lower = scroll(desk, 'Products');
const craft = tool(desk, 'recipe-craft', '合成', 136, 112);
plate(craft.surface, 'AnvilSocket', 0, -2, 133, 101, '352a2a', 211, '88705e', 1.6, 13);
const hammer = illustration(craft.surface, 'HammerAndAnvil', 'craft-anvil.png', 0, 3, 97, 97);
graph.graph[component(graph, craft.node, script('ButtonPresentation'))].paintedIcon = ref(hammer.id);
const ready = plate(craft.node, 'Ready', 0, -2, 138, 107, 'ffffff', 0, 'edb975', 2.5, 14);
graph.graph[ready]._active = false;
const lock = icon(craft.node, 'Locked', 'lock', 45, -37, 28, 'e3c293');
graph.graph[lock.node]._active = false;
const undo = tool(desk, 'recipe-undo', '撤销合成', 68, 66, 'undo', 34);
const back = tool(desk, 'recipe-detail', '返回配方', 82, 70, 'back', 40);
const close = tool(content, 'modal-close', '合上工作台', 60, 60, 'close', 38);

const tile = tool(graph.root, 'recipe-card', '', 128, 184);
graph.graph[tile.node]._name = 'RecipeCardTemplate';
graph.graph[tile.node]._active = false;
const selection = plate(tile.surface, 'Selection', 0, 0, 135, 189, 'ffffff', 0, 'ffd48f', 3, 8);
const stock = sprite(tile.surface, 'CardStock', null, 0, 0, 128, 184, '352d36');
const paper = illustration(tile.surface, 'CardPaper', 'journal-leaf.png', 0, 6, 111, 134, 'd3c9bd');
graph.graph[paper.id]._isTrimmedMode = true;
const border = sprite(tile.surface, 'RarityFrame', null, 0, 0, 128, 184);
const ranks = graph.node('RankMarks', tile.surface, 0, -71, 64, 9);
for (let i = 0; i < 4; i++) {
    const pip = line(ranks, 'Pip' + i, 0, 0, 5, 5, 'd3ba94');
    graph.graph[pip]._lrot = { __type__: 'cc.Quat', x: 0, y: 0, z: Math.sin(Math.PI / 8), w: Math.cos(Math.PI / 8) };
    graph.graph[pip]._euler = vec(0, 0, 45);
}
const artSprite = sprite(tile.surface, 'ItemPainting', null, 0, 7, 109, 113);
const markSeal = plate(tile.surface, 'Seal', 43, 64, 26, 26, '382f32', 248, 'a99378', 1.2, 8);
const mark = icon(markSeal, 'Stamp', 'check', 0, 0, 19, 'e6d7af');
const counter = plate(tile.surface, 'Counter', 0, -63, 79, 33, '382e32', 241, '9d8368', 1, 5);
const number = graph.label('Quantity', '', 0, 0, 76, 32, 24, 'fff0ce');
move(graph, number.node, counter);
Object.assign(graph.graph[number.label], { _fontFamily: 'Georgia, serif', _fontSize: 24, _lineHeight: 29,
    _enableWrapText: false, _isBold: true, _enableOutline: false });
graph.component(tile.node, script('RecipeCardView'), { items: framed('craft-items'), originalArt: framed('illustrations'),
    frames: framed('card-rarity'), symbols: framed('control-icons'), border: ref(border.id), paper: ref(paper.id),
    stock: ref(stock.id), ranks: ref(ranks),
    artwork: ref(artSprite.id), mark: ref(mark.id), markSeal: ref(markSeal), counter: ref(counter),
    selection: ref(selection), quantity: ref(number.label) });
const plus = icon(graph.root, 'IngredientPlus', 'add', 0, 0, 23, 'dec19a');
graph.graph[plus.node]._active = false;
graph.component(graph.root, script('RecipePanel'), { content: ref(content), painting: ref(painting.node),
    rack: ref(rack), desk: ref(desk), tileTemplate: ref(tile.node), plusTemplate: ref(plus.node),
    upper: ref(upper), lower: ref(lower), craft: ref(craft.action), undo: ref(undo.action),
    back: ref(back.action), prev: ref(prev.action), next: ref(next.action),
    category: ref(category.action), sort: ref(sort.action), filters: filters.map(f => ref(f.action)) });
graph.component(graph.root, script('ModalPanel'), {
    backdrop: ref(backdrop), closeAction: 'modal-close', closeOnBackdrop: false, closeOnEscape: true });
graph.component(graph.root, script('ButtonFocusGroup'), { buttons: [], modal: true, initialButton: ref(close.node) });
// A prefab can contain several copies of the same button surface. Only the root is referenced by the scene.
function identifyChildren(node, path) {
    for (const [index, child] of graph.graph[node]._children.entries()) {
        const childNode = graph.graph[child.__id__];
        const key = path + '/' + childNode._name + '[' + index + ']';
        graph.graph[childNode._prefab.__id__].fileId = identifier(popupFile + ':path:' + key);
        identifyChildren(child.__id__, key);
    }
}
identifyChildren(graph.root, 'RecipePopup');
graph.save();
if (process.argv.includes('--popup-only')) return;

const hud = prefabWithName(hudFile, 'HUD');
const statusBar = hud.graph.find((object) => object.__type__ === script('StatusBar'));
if (!statusBar.recipeButton) {
    const entry = control(hud, 'recipe-open', '配方表', 650, 0, 94, 40, 'secondary');
    hud.graph[entry.node]._active = false;
    statusBar.recipeButton = ref(entry.node);
    hud.save();
}

const rest = prefabWithName(restFile, 'RestScreen');
if (!rest.graph.some((object) => object.__type__ === actionType && object.actionId === 'rest-synthesis')) {
    const entry = control(rest, 'rest-synthesis', '打开合成', 100, 20, 330, 54, 'primary');
    rest.graph[entry.node]._active = false;
    rest.save();
}

const scene = new Graph('assets/TheEnd.scene', 'TheEnd');
const director = scene.graph.find((object) => object.__type__ === script('GameDirector'));
const gameViewType = script('GameView');
const hasRecipeView = director.popupRoots.some(({ __id__ }) =>
    scene.graph[__id__]._components?.some((reference) =>
        scene.graph[reference.__id__].__type__ === gameViewType &&
        scene.graph[reference.__id__].key === 'recipes'
    )
);
if (!hasRecipeView) {
    const host = scene.node('RecipePopupHost', director.popupRoot.__id__, 0, 0, 1440, 900);
    scene.graph[host]._active = false;
    scene.component(host, gameViewType, { key: 'recipes' });
    scene.root = host;
    const linked = scene.linked(popupFile, 'RecipePopup', 0, 0);
    const sceneRoot = scene.graph[scene.graph[0].scene.__id__];
    scene.graph[sceneRoot._prefab.__id__].nestedPrefabInstanceRoots.push(ref(linked));
    director.popupRoots.push(ref(host));
    scene.save();
}
