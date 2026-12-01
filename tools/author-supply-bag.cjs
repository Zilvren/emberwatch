// Explicit Pink/Cocos authoring entry point for the expedition inventory.
const N = require('./native-assets.cjs');
const U = require('./ui-authoring.cjs');
const { modal, label, button, bind } = require('./author-player-controls.cjs');
const file = 'assets/prefabs/ui/SupplyBagPopup.prefab';
const art = 'assets/ashen-labyrinth/interface/';
const { g, panel } = modal(file, 'SupplyBagPopup', 'supply-bag', 1344, 788);
const type = name => N.script(name);
const component = (node, type) => g.graph[node]._components.map(r => r.__id__).find(i => g.graph[i].__type__ === type);
const native = (node, name) => N.ref(component(node, type(name)));
function frame(file, name) {
    const metas = Object.values(N.read(art + file + '.meta').subMetas);
    return N.asset(metas.find(m => name ? m.name === name : m.importer === 'sprite-frame').uuid, 'cc.SpriteFrame');
}
function sprite(parent, name, picture, w, h, tint = 'ffffff') {
    const node = g.node(name, parent, 0, 0, w, h);
    return g.component(node, 'cc.Sprite', { ...N.cleanComponent(N.spriteTemplate), _spriteFrame: picture,
        _type: 0, _sizeMode: 0, _trim: false, _customMaterial: null, _color: N.color(tint) });
}
function plate(parent, name, w, h, fill, edge, opacity = 255, weight = 1.5) {
    const node = g.node(name, parent, 0, 0, w, h);
    g.component(node, 'cc.Graphics', N.cleanComponent(N.graphicTemplate));
    g.component(node, type('PaperPanel'), { fill: N.color(fill, opacity), line: N.color(edge), innerLine: N.color(edge, 100),
        lineWidth: weight, corner: 6, metalTrim: true });
    return node;
}
function text(parent, name, copy, size, color, bold = false, align = 0) {
    const item = label(g, parent, name, copy, 0, 0, 320, 44, size, color, bold);
    Object.assign(g.graph[item.label], { _horizontalAlign: align, _lineHeight: size + 6 });
    return item.label;
}
function divider(parent, name, color) {
    const node = g.shape(name, 0, 0, 400, 2, color);
    U.move(g, node, parent);
}
const close = g.graph[panel]._children.find(r => g.graph[r.__id__]._name === 'modal-close').__id__;
const bg = g.graph[component(panel, type('PaperPanel'))];
Object.assign(bg, { fill: N.color('252328', 252), line: N.color('9e8870'), innerLine: N.color('756452'),
    lineWidth: 2, metalTrim: true, corner: 10 });
const title = text(panel, 'Title', '物资背包', 42, 'f4e5c9', true);
const hint = text(panel, 'Hint', '', 21, 'cbbfac');
divider(panel, 'HeaderRule', '716452');
function compartment(name, copy, policy, icon, fill, edge, tint) {
    const node = plate(panel, name, 600, 350, fill, edge);
    sprite(node, 'Emblem', frame('control-icons.plist', 'ic-' + icon), 42, 42, tint);
    text(node, 'Name', copy, 31, tint, true);
    text(node, 'Policy', policy, 19, 'd1c8b9');
    text(node, 'Load', '', 21, tint, true, 2);
    divider(node, 'Rule', edge);
    const cells = g.node('Cells', node);
    g.component(cells, 'cc.Graphics', N.cleanComponent(N.graphicTemplate));
    return node;
}
const bag = compartment('Backpack', '常规背包', '成功撤离或通关后带回', 'bag', '292f32', '657273', 'd5e2dc');
const box = compartment('SafeBox', '安全箱', '探索失败也能带回', 'lock', '373129', '90774f', 'f2d29a');
const glow = g.node('DropTarget', panel);
const highlight = g.component(glow, 'cc.Graphics', N.cleanComponent(N.graphicTemplate));
const items = g.node('Items', panel);
const tile = button(g, items, 'supply-inspect', '物资', 0, 0, 106, 92, 'secondary');
const face = g.graph[component(tile, type('ButtonPresentation'))].surface.__id__;
const caption = g.graph[component(tile, type('ButtonAction'))].caption.__id__;
Object.assign(g.graph[caption], { _fontSize: 18, _lineHeight: 22, _isBold: false });
g.component(tile, 'cc.UIOpacity', { _opacity: 255 });
sprite(face, 'Item', null, 70, 50);
plate(face, 'Selection', 106, 92, 'ffffff', 'f9d697', 0, 2.4);
g.graph[tile]._active = false;
// This continuous input surface keeps one pointer target between the two compartments.
const input = g.node('GridInput', panel, 0, 0, 1344, 788);
const detail = plate(panel, 'Details', 496, 288, '302b2e', '655950');
plate(detail, 'ArtBed', 120, 120, '26242a', '655950');
const satchel = frame('supply-satchel.png');
const illustration = sprite(detail, 'Illustration', satchel, 108, 104);
const itemName = text(detail, 'ItemName', '物资详情', 31, 'f4dfb8', true);
const itemStats = text(detail, 'ItemStats', '', 20, 'dbc9ad');
const itemText = text(detail, 'ItemText', '', 20, 'd0c9c4');
const transfer = button(g, detail, 'secure-supply', '放入安全箱', 0, 0, 214, 52, 'primary');
g.graph[transfer]._name = 'Transfer';
const discard = button(g, detail, 'supply-discard', '丢弃物资', 0, 0, 132, 52, 'quiet');
g.graph[discard]._name = 'Discard';
const sort = button(g, panel, 'bag-sort', '按名称整理', 0, 0, 192, 50, 'secondary');
U.move(g, close, panel);
const closeUI = g.graph[component(close, 'cc.UITransform')];
Object.assign(closeUI._contentSize, { width: 78, height: 60 });
g.component(panel, type('SupplyBagPanel'), { zones: [bag, box].map(N.ref), detail: N.ref(detail), tileTemplate: N.ref(tile),
    inputSurface: N.ref(input), highlight: N.ref(highlight), title: N.ref(title), hint: N.ref(hint),
    itemName: N.ref(itemName), itemStats: N.ref(itemStats), itemText: N.ref(itemText), illustration: N.ref(illustration),
    satchel, illustrations: N.asset(N.uuid(art + 'illustrations.plist'), 'cc.SpriteAtlas'),
    cardArt: N.read('assets/prefabs/cards/SelectableCard.prefab').find(o => o.__type__ === type('CardPresentation')).illustrations,
    sort: native(sort, 'ButtonAction'), transfer: native(transfer, 'ButtonAction'), discard: native(discard, 'ButtonAction') });
// Both compartments use identical child names. Bind prefab identities to the complete hierarchy.
function identify(node, name) {
    const item = g.graph[node];
    g.graph[item._prefab.__id__].fileId = N.identifier(file + ':' + name);
    for (const child of item._children) identify(child.__id__, name + '/' + g.graph[child.__id__]._name);
}
identify(g.root, 'SupplyBagPopup');
N.ensureMeta(file, 'prefab');
g.save();
bind();
