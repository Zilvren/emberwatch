// Explicit authoring of the gate camp, its full-screen rooms, and the keeper dialogue.
const fs = require('node:fs');
const path = require('node:path');
const N = require('./native-assets.cjs');
const U = require('./ui-authoring.cjs');

const screenFile = 'assets/prefabs/screens/GateCampScreen.prefab';
const campPages = {
    'camp-skills': 'CampSkillsScreen', 'camp-warehouse': 'CampWarehouseScreen', 'camp-journal': 'CampTaskJournalScreen',
    'camp-keeper': 'CampRelicShopScreen', 'camp-class': 'CampClassScreen',
};
const pageFile = name => 'assets/prefabs/screens/' + name + '.prefab';
const popupFile = 'assets/prefabs/ui/CampStationPopup.prefab';
const sceneFile = 'assets/TheEnd.scene';
const theme = N.asset(N.uuid('assets/config/presentation/theme.json'), 'cc.JsonAsset');
const layout = N.read('assets/config/presentation/camp-presentation.json');
const imageMeta = N.read('assets/ashen-labyrinth/interface/camp-arches-day.png.meta');
const frame = Object.values(imageMeta.subMetas).find(item => item.importer === 'sprite-frame');
if (!frame) throw new Error('Import camp-arches-day.png as a native SpriteFrame before authoring.');
function prefab(file, name, key) {
    const g = new N.Graph(file, name);
    g.root = g.node(name, null);
    g.component(g.root, N.script('GameView'), { key });
    return g;
}
function saveCampPrefab(g) {
    function fileIds(graph) {
        const ids = new Map();
        function visit(index, parent) {
            const node = graph[index], key = parent + '/' + node._name;
            ids.set(key, graph[node._prefab.__id__]);
            for (const ref of node._components) {
                const item = graph[ref.__id__];
                ids.set(key + '/@' + item.__type__, graph[item.__prefab.__id__]);
            }
            for (const child of node._children) visit(child.__id__, key);
        }
        visit(graph[0].data.__id__, '');
        return ids;
    }
    const previous = fs.existsSync(g.file) ? fileIds(N.read(g.file)) : new Map();
    const taken = new Set();
    for (const [key, info] of fileIds(g.graph)) {
        const formerSignPath = key.replace(/\/CampPainting\/Inscriptions\/(camp-[a-z]+)-sign/, '/CampControls/$1/$1-sign');
        const formerBookButton = key.replace(/\/BookSpread\/Writing\/(camp-audio|camp-back)(?=\/|$)/, '/$1');
        const old = previous.get(key) ?? previous.get(formerSignPath) ?? previous.get(formerBookButton) ??
            previous.get(key.replace('/camp-skills', '/camp-bench'));
        info.fileId = old && !taken.has(old.fileId) ? old.fileId : N.identifier(g.file + ':' + key);
        taken.add(info.fileId);
    }
    g.save();
}
function component(g, node, type) {
    return g.graph[node]._components.map(r => g.graph[r.__id__]).find(item => item.__type__ === type);
}
function position(g, node, parent, x, y) {
    U.move(g, node, parent);
    g.graph[node]._lpos = N.vec(x, y);
}
function label(g, parent, name, value, x, y, width, height, font, hex, options = {}) {
    const result = g.label(name, value, 0, 0, width, height, font, hex);
    position(g, result.node, parent, x, y);
    Object.assign(g.graph[result.label], {
        _font: null, _isSystemFontUsed: true, _fontFamily: 'Microsoft YaHei',
        _isBold: !!options.bold, _horizontalAlign: options.align ?? 0,
        _verticalAlign: 1, _overflow: 2, _enableWrapText: !!options.wrap,
        _enableOutline: !!options.outline, _outlineWidth: 1.3, _outlineColor: N.color('2a202f', 205),
        _lineHeight: options.lineHeight ?? font + 6,
    });
    if (options.key) g.component(result.node, N.script('UIValue'), { key: options.key, format: '{value}' });
    return result;
}
function shape(g, parent, name, x, y, w, h, hex, opacity = 255) {
    const node = g.shape(name, 0, 0, w, h, hex, opacity);
    position(g, node, parent, x, y);
    return node;
}
function button(g, parent, id, caption, x, y, w, h, variant) {
    const node = U.button(g, id, caption, 0, 0, w, h, variant);
    position(g, node, parent, x, y);
    const presentation = component(g, node, N.script('ButtonPresentation'));
    Object.assign(presentation, { theme, darkSurface: true });
    return { node, presentation, action: g.graph[node]._components.find(r =>
        g.graph[r.__id__].__type__ === N.script('ButtonAction')) };
}

function paintedProp(g, parent, name, image, x, y, w, h, tint) {
    const file = path.extname(image) ? image : image + '.png';
    const propFrame = Object.values(N.read('assets/ashen-labyrinth/interface/' + file + '.meta').subMetas)
        .find(item => item.importer === 'sprite-frame');
    const node = g.node(name, parent, x - 720, 450 - y, w, h);
    g.component(node, 'cc.Sprite', { ...N.cleanComponent(N.spriteTemplate), _customMaterial: null,
        _spriteFrame: N.asset(propFrame.uuid, 'cc.SpriteFrame'), _sizeMode: 0, _type: 0, _trim: false, _color: N.color(tint) });
    return node;
}

function nativeCampButton(g, node, id) {
    const actionType = N.script('ButtonAction');
    const handler = g.add({ __type__: 'cc.ClickEvent', target: N.ref(node), component: 'ButtonAction',
        _componentId: actionType, handler: 'activate', customEventData: '' });
    g.component(node, 'cc.Button', { ...N.cleanComponent(N.buttonTemplate),
        _interactable: true, _transition: 0, _target: N.ref(node), clickEvents: [N.ref(handler)] });
    const action = g.component(node, actionType, { actionId: id });
    const presentation = g.component(node, N.script('ButtonPresentation'));
    return {action, presentation};
}

// Project native artwork coordinates onto the 1440 x 810 editor canvas.
function station(g, controls, markings, id, caption) {
    const [pw, ph] = layout.plate.size;
    const [x, y, w, h, sx, sy] = layout.plate.marks[id].map((n,i)=>n*(i%2 ? 810/ph : 1440/pw));
    const [font,sw] = layout.instruments.labels[id];
    const node = g.node(id, controls, x - 720, 405 - y, w, h);
    const {action, presentation} = nativeCampButton(g, node, id);
    const sign = g.node(id + '-sign', markings, sx - 720, 405 - sy, sw, id === 'camp-gate' ? 46 : 38);
    g.component(sign, 'cc.Graphics', N.cleanComponent(N.graphicTemplate));
    const text = label(g, sign, id + '-caption', caption, 0, 1, sw - 12, font + 11,
        font, 'f5e5c5', {align: 1});
    g.graph[text.label]._fontFamily = '"Noto Serif SC", "STSong", "SimSun", serif';
    g.graph[action].caption = N.ref(text.label);
    return N.ref(presentation);
}

function campScreen() {
    const g = prefab(screenFile, 'GateCampScreen', 'camp');
    const plate = (name, width, height, color) => {
        const node = g.node(name,g.root,0,0,width,height);
        g.component(node, 'cc.Sprite', { ...N.cleanComponent(N.spriteTemplate),
            _spriteFrame:N.asset(frame.uuid,'cc.SpriteFrame'),_sizeMode:0,_type:0,
            _color:N.color(color),_customMaterial:null });
        return node;
    };
    const view = name => N.asset(N.uuid('assets/ashen-labyrinth/interface/'+name+'.png')+'@f9941', 'cc.SpriteFrame');
    const art = plate('CampPainting',1440,810,'ffffff');
    const markings = g.node('Inscriptions',art,0,0,1440,810);
    const journal = g.node('OpenJournal', markings, -405, -174, 112, 38);
    const stars = g.node('Starlight',g.root,0,0,1440,810);
    g.component(stars,'cc.Graphics',N.cleanComponent(N.graphicTemplate));
    const header = g.node('CampHeader',g.root,0,380,1440,50);
    for (const [id, title] of [['audio','音效'],['settings','设置']]) {
        const node = g.node(id,header,0,0,46,46);
        const action = nativeCampButton(g,node,id).action;
        g.graph[action].caption = N.ref(label(g,node,id + 'Caption',title,0,0,42,36,18,'f2eadb',{align:1}).label);
    }
    const controls = g.node('CampControls',g.root,0,0,1440,810);
    g.component(stars, N.script('CampAtmosphere'), {journalAnchor:N.ref(journal),
        day:view('camp-arches-day'), night:view('camp-arches-night'),
        gear:view('camp-travel-gear'), balance:view('camp-relic-balance'),
        square:view('starlit-square'), tall:view('starlit-tall'),
        gate:station(g,controls,markings,'camp-gate','进入迷宫'),
        bench:station(g,controls,markings,'camp-skills','技能树'),
        keeper:station(g,controls,markings,'camp-keeper','遗物商店'),
        warehouse:station(g,controls,markings,'camp-warehouse','仓库'),
        journal:station(g,controls,markings,'camp-journal','日志'),
    });
    saveCampPrefab(g);
}

// C3-01. Two playable professions. The warrior frame is bound from the native sculpt atlas at runtime.
function classScreen() {
    const key='camp-class', name=campPages[key], role=layout.magician;
    const g=prefab(pageFile(name), name, key);
    const ink=node=>g.component(node,'cc.Graphics',N.cleanComponent(N.graphicTemplate));
    const text=(parent,id,value,x,y,w,size,align=0,hex='f4ebd9',height=size*1.6)=>{
        const item=label(g,parent,id,value,x,y,w,height,size,hex,{align,lineHeight:Math.round(size*1.5)});
        g.graph[item.label]._fontFamily='"Noto Serif SC", "STSong", "SimSun", serif';
        return N.ref(item.label);
    };
    const click=(parent,id,x,y,w,h)=>{
        const n=g.node(id,parent,x,y,w,h);
        nativeCampButton(g,n,id);
        return n;
    };
    const caption=(node,labelRef)=>component(g,node,N.script('ButtonAction')).caption=labelRef;
    const room=g.node('Room',g.root);
    ink(room);
    if (role.background) {
        paintedProp(g,room,'Backdrop',role.background,720,450,1440,900,'ffffff');
        ink(g.node('GroundShadow', room, 0, 0, 1440, 900));
    }
    paintedProp(g,room,'Figure',role.figure,720,446,516,774,'ffffff');
    const page=g.node('PageContent',g.root);
    const back=click(page,'camp-back',-584,400,165,62);
    ink(back);
    caption(back,text(back,'Caption','返回营地',0,0,136,21,1));
    const info=g.node('Profile',page,-474,40,400,410);
    ink(info);
    const brand=text(info,'Subtitle',role.subtitle.split('').join(' '),-46,175,340,17,1,'e6c18c');
    g.graph[brand.__id__]._fontFamily='Georgia, serif';
    text(info,'Name',role.name.split('').join(' '),-46,100,340,80,1,'fff2d6');
    text(info,'Intro',role.intro,0,-52,398,23,0,'f3ead8',94);
    text(info,'Stats','',0,-153,398,23,0,'f4ddb4');
    const relic=click(page,'camp-class-relic',465,28,360,220);
    const die=g.node('Die',relic,-76,48,80,80);
    g.component(die,'cc.Sprite',{...N.cleanComponent(N.spriteTemplate),_spriteFrame:null,
        _sizeMode:0,_type:0,_customMaterial:null,_color:N.color('ffffff')});
    text(relic,'RelicTitle','固 有 遗 物',72,76,185,18,1,'e6c18c');
    caption(relic,text(relic,'RelicName','',72,35,185,34,1));
    text(relic,'Rule',role.relicSummary,0,-54,360,20,1,'e9e3d9',84);
    const roster=g.node('Roster',page,-460,-365,406,102);
    ink(roster);
    const selected=click(roster,'camp-class-magician',-151,0,90,90);
    paintedProp(g,selected,'Portrait',role.figure,720,450,86,86,'ffffff');
    const warrior=click(roster,'camp-class-warrior',-50,0,90,90);
    const portrait=g.node('Portrait',warrior,0,0,86,86);
    g.component(portrait,'cc.Sprite',{...N.cleanComponent(N.spriteTemplate),_spriteFrame:null,
        _sizeMode:0,_type:0,_customMaterial:null,_color:N.color('ffffff')});
    const confirm=click(page,'camp-class-confirm',546,-365,248,76);
    ink(confirm);
    caption(confirm,text(confirm,'Caption','确 认 职 业',-36,0,168,30,1,'fff0ce'));
    g.component(page,N.script('ButtonFocusGroup'),{backAction:'camp-back',initialButton:N.ref(confirm),
        buttons:[back,relic,selected,warrior,confirm].map(N.ref)});
    const close=click(g.root,'camp-class-dismiss',0,0,1440,900);
    ink(close);
    text(close,'Title','',0,80,530,29,1,'edd19a');
    text(close,'Body','',0,-12,510,21,0,'f4ebd9',136);
    text(close,'Hint','点击关闭',0,-100,220,17,1,'d8bc92');
    g.component(close,N.script('ButtonFocusGroup'),{modal:true,backAction:'camp-class-dismiss',
        buttons:[N.ref(close)],initialButton:N.ref(close)});
    g.graph[close]._active=false;
    g.component(g.root,N.script('CampClassSelection'));
    saveCampPrefab(g);
}

function pageInk(g, parent, name, text, x, y, w, h, font, hex, options = {}) {
    const result = label(g, parent, name, text, x, y, w, h, font, hex, options);
    g.graph[result.label]._fontFamily = 'KaiTi, "Kaiti SC", STKaiti, "Noto Serif CJK SC", serif';
    return result.label;
}

function campPage(key, roomImage) {
    const name = campPages[key];
    const g = prefab(pageFile(name), name, key);
    const room = g.node('Room', g.root);
    paintedProp(g, room, 'Setting', roomImage, 720, 450, 1440, 900, 'ffffff');
    const content = g.node('PageContent', g.root);
    return { g, room, content };
}

function roomButton(g, parent, id, caption, w, h, variant = 'quiet') {
    const item = button(g, parent, id, caption, 0, 0, w, h, variant);
    const ink = g.graph[item.presentation.caption.__id__];
    Object.assign(ink, {_fontFamily:'KaiTi, "Kaiti SC", STKaiti, serif', _fontSize:23, _lineHeight:29});
    return item;
}

function roomChrome(g, content, title, withFooter = true) {
    const light = g.node('RimLight', content);
    g.component(light, 'cc.Graphics', N.cleanComponent(N.graphicTemplate));
    g.component(light, N.script('SceneShade'), {top:219, topDepth:335, bottom:205, right:0, tint:N.color('21191d')});
    const header = g.node('Header', content, 0, 414, 1300, 58);
    pageInk(g, header, 'Title', title, -330, -25, 640, 56, 44, 'ffe5b8', {outline:true});
    const back = roomButton(g, header, 'camp-back', '‹  返回营地', 144, 60);
    const footer = withFooter ? g.node('Footer', content, 0, -390, 1300, 54) : null;
    return {footer, back};
}

function roomDetail(g, content, icon, action) {
    const desk = g.node('Detail', content, 435, -20, 390, 472);
    g.component(desk, 'cc.Graphics', N.cleanComponent(N.graphicTemplate));
    g.component(desk, N.script('PaperPanel'), {fill:N.color('302326', 236), line:N.color('ab8858', 195),
        innerLine:N.color('d8ae75', 120), lineWidth:1.5, corner:10});
    paintedProp(g, desk, 'Emblem', icon, 720, 290, 96, 96, 'fff5dc');
    const meta = pageInk(g, desk, 'DetailMeta', '', 0, 65, 340, 34, 22, 'e2bd83');
    const name = pageInk(g, desk, 'DetailName', '', 0, 18, 340, 61, 43, 'ffe5b9');
    shape(g, desk, 'Rule', 0, -24, 334, 1, 'ae8a5b', 180);
    const effect = label(g, desk, 'DetailEffect', '', 0, -70, 340, 80, 24, 'f1e1c8', {wrap:true, lineHeight:34});
    g.graph[effect.label]._verticalAlign = 0;
    const primary = action ? roomButton(g, desk, action, '', 224, 54, 'primary') : null;
    return {meta:N.ref(meta), name:N.ref(name), effect:N.ref(effect.label), primary:primary?.action};
}

function roomPager(g, footer, prefix) {
    const prev = roomButton(g, footer, prefix + '-prev', '‹', 64, 54);
    const next = roomButton(g, footer, prefix + '-next', '›', 64, 54);
    g.graph[prev.node]._name = 'Previous';
    g.graph[next.node]._name = 'Next';
    const folio = pageInk(g, footer, 'PageNumber', '', 0, 0, 102, 45, 24, 'f3dab2', {align:1,outline:true});
    return { previous:prev.action, next:next.action, folio:N.ref(folio) };
}

function focusRoom(g, initial) {
    g.component(g.root, N.script('ButtonFocusGroup'), {backAction:'camp-back', initialButton:N.ref(initial)});
}

function displayLedges(g, content) {
    const ledges = g.node('Ledges', content, 0, 0, 1, 1);
    for (let row = 0; row < 3; row++)
        paintedProp(g, ledges, 'Shelf' + row, 'camp-shelf-lip', 720, 450, 700, 15, 'ddbc9a');
}

function engraving(g, parent, name, points, fill, stroke, width, closed = false) {
    const node = g.node(name, parent, 0, 0, 2, 2);
    g.component(node, 'cc.Graphics', N.cleanComponent(N.graphicTemplate));
    return g.component(node, N.script('ShapeGraphic'), {shape:closed ? 2 : 3,
        points:points.map(([x,y]) => ({__type__:'cc.Vec2', x, y})),
        fill:N.color(fill), outline:N.color(stroke), outlineWidth:width});
}

// The skill tree has independently authored rigging, so refreshing the art must preserve its real bindings.
function skillTree() {
    const file = pageFile(campPages['camp-skills']);
    const graph = N.read(file);
    const tree = graph.find(row => row.__type__ === N.script('CampSkillTree'));
    if (!tree?.painting || !tree?.chalk) throw new Error('The native skill tree prefab is required.');
    for (const format of ['landscape','portrait','panorama']) {
        const suffix = format === 'landscape' ? '' : '-' + format;
        const id = N.uuid('assets/ashen-labyrinth/interface/skill-slate' + suffix + '.png');
        tree[format] = N.asset(id + '@f9941','cc.SpriteFrame');
    }
    const sprite = graph[tree.painting.__id__]._components.map(ref => graph[ref.__id__])
        .find(component => component.__type__ === 'cc.Sprite');
    sprite._spriteFrame = tree.landscape;
    fs.writeFileSync(path.join(N.root, file),JSON.stringify(graph,null,2)+'\n');
}

function warehouse() {
    const {g, content} = campPage('camp-warehouse', 'camp-storehouse.jpg');
    const {footer, back} = roomChrome(g, content, '物资仓库');
    const tabs = g.node('StockTabs', content, 0, 0, 302, 42);
    const suppliesTab = button(g, tabs, 'camp-stock-supplies', '物资卡', -77, 0, 148, 42, 'primary');
    const relicsTab = button(g, tabs, 'camp-stock-relics', '遗物', 77, 0, 148, 42, 'secondary');
    displayLedges(g, content);
    const shelf = g.node('SupplyCards', content, 0, 0, 1, 1);
    const relics = g.node('RelicShelf', content, 0, 0, 1, 1);
    const exhibit = relicExhibit(g, relics, 'camp-stock-inspect');
    const ticket = g.node('ShelfTag', content, 0, 0, 180, 31);
    g.component(ticket, 'cc.Graphics', N.cleanComponent(N.graphicTemplate));
    g.component(ticket, N.script('PaperPanel'), {fill:N.color('35262a',238), line:N.color('a17a50',160),
        innerLine:N.color('dbb88a',55), lineWidth:1, corner:4});
    g.graph[ticket]._active = false;
    const empty = g.node('EmptyShelf', content, 0, -20, 550, 260);
    paintedProp(g, empty, 'Satchel', 'supply-satchel', 720, 395, 142, 122, 'ebd1ad');
    shape(g, empty, 'InventoryTag', 0, -40, 300, 54, '2b2126', 210);
    pageInk(g, empty, 'EmptyTitle', '尚未存入物资卡', 0, -40, 285, 48, 30, 'f6dfb5', {align:1});
    const detail = roomDetail(g, content, 'supply-satchel', 'camp-stock-sell');
    const pager = roomPager(g, footer, 'camp-stock');
    g.component(content, N.script('CampWarehouse'), {
        cardPrefab:N.asset(N.uuid('assets/prefabs/cards/SelectableCard.prefab'),'cc.Prefab'),
        suppliesTab:suppliesTab.action, relicsTab:relicsTab.action, relicExhibit:exhibit.action,
        relicArtwork:relicAtlas(), supplyArtwork:satchelFrame(),
        shelf:N.ref(shelf), ticketTemplate:N.ref(ticket), empty:N.ref(empty), sell:detail.primary, nameLabel:detail.name,
        description:detail.effect, value:detail.meta, ...pager});
    focusRoom(g, back.node);
    saveCampPrefab(g);
}

function taskJournal() {
    const {g, room, content} = campPage('camp-journal', 'skill-workbench.jpg');
    shape(g, room, 'LowLamplight', 0, 0, 1440, 900, '251c23', 107);
    const spread = g.node('BookSpread', content, 0, -8, 1120, 654);
    paintedProp(g, spread, 'BoundLeft', 'journal-left', 440, 450, 560, 654, 'ffffff');
    paintedProp(g, spread, 'BoundRight', 'journal-right', 1000, 450, 560, 654, 'ffffff');
    const hinge = g.node('PageTurn', spread, 0, 0);
    const leaf = paintedProp(g, hinge, 'Leaf', 'journal-leaf', 1000, 450, 560, 654, 'ffffff');
    const leafSprite = g.graph[leaf]._components.find(r => g.graph[r.__id__].__type__ === 'cc.Sprite');
    const text = g.node('Writing', spread);
    const opacity = g.component(text, 'cc.UIOpacity', {_opacity:255});
    pageInk(g, text, 'Day', '', -285, 178, 345, 50, 26, '775541', {align:1, key:'camp-journal/day'});
    pageInk(g, text, 'BookTitle', '任务日志', -280, 86, 425, 96, 68, '50382d', {align:1});
    shape(g, text, 'TitleRule', -283, 13, 170, 2, 'aa8254', 180);
    pageInk(g, text, 'Heading', '', 281, 164, 350, 76, 43, '50382d', {key:'camp-journal/heading'});
    shape(g, text, 'WritingRule', 285, 112, 354, 2, '94744e', 180);
    pageInk(g, text, 'TaskTitle', '', 281, 60, 350, 58, 36, '50382d', {key:'camp-journal/title'});
    pageInk(g, text, 'Instruction', '', 281, -19, 350, 86, 25, '69503d', {key:'camp-journal/instruction', wrap:true, lineHeight:36});
    pageInk(g, text, 'Reward', '', 281, -128, 350, 54, 28, '684629', {key:'camp-journal/reward'});
    const sound = g.node('camp-audio', text, -101, -221, 112, 64);
    const soundButton = nativeCampButton(g, sound, 'camp-audio');
    const seal = g.node('BellSeal', sound, -26, 0, 44, 44);
    const ink = g.component(seal, 'cc.Graphics', N.cleanComponent(N.graphicTemplate));
    const soundCaption = pageInk(g, sound, 'SoundCaption', '有声', 20, 0, 55, 40, 23, '80503a', {align:1});
    g.graph[soundButton.action].caption = g.graph[soundButton.presentation].caption = N.ref(soundCaption);

    const close = g.node('camp-back', text, 509, -221, 145, 64);
    const closeButton = nativeCampButton(g, close, 'camp-back');
    const tab = g.node('ClothBookmark', close, 0, 0, 134, 47);
    const fabric = paintedProp(g, tab, 'Fabric', 'camp-countercloth', 720, 450, 134, 47, 'ffffff');
    const ribbon = g.graph[fabric]._components.find(r => g.graph[r.__id__].__type__ === 'cc.Sprite');
    const closeCaption = pageInk(g, tab, 'CloseCaption', '合上', 0, 1, 104, 40, 25, 'f5d7a4', {align:1});
    g.graph[closeButton.action].caption = g.graph[closeButton.presentation].caption = N.ref(closeCaption);
    g.graph[closeButton.presentation].surface = N.ref(tab);
    g.component(content, N.script('CampTaskJournal'), {
        spread:N.ref(spread), hinge:N.ref(hinge), turningLeaf:leafSprite, writing:N.ref(opacity),
        sound:N.ref(soundButton.presentation), seal:N.ref(ink), closeTab:N.ref(closeButton.presentation), ribbon,
    });
    focusRoom(g, close);
    saveCampPrefab(g);
}

function relicAtlas() {
    return N.asset(N.uuid('assets/ashen-labyrinth/interface/relic-objects.plist'), 'cc.SpriteAtlas');
}

function satchelFrame() {
    const meta = N.read('assets/ashen-labyrinth/interface/supply-satchel.png.meta');
    const frame = Object.values(meta.subMetas).find(item => item.importer === 'sprite-frame');
    return N.asset(frame.uuid, 'cc.SpriteFrame');
}

function relicExhibit(g, shelf, id) {
    const lot = roomButton(g, shelf, id, '', 194, 184);
    lot.presentation.transparentSurface = true;
    const surface = lot.presentation.surface.__id__;
    const shadow = g.shape('ContactShadow', 0, 0, 108, 13, '1f171b', 104, true);
    position(g, shadow, surface, 0, -28);
    const object = paintedProp(g, surface, 'Object', 'supply-satchel', 720, 427, 117, 117, 'fff5df');
    lot.presentation.paintedIcon = g.graph[object]._components.find(r=>g.graph[r.__id__].__type__==='cc.Sprite');
    shape(g, surface, 'InventoryTag', 0, -59, 176, 62, '342429', 224);
    shape(g, surface, 'EtchedEdge', 0, -28, 169, 1, 'ba955f', 200);
    const ink = g.graph[lot.presentation.caption.__id__], heading = ink.node.__id__;
    position(g, heading, surface, 0, -45);
    component(g, heading, 'cc.UITransform')._contentSize = {__type__:'cc.Size', width:171, height:33};
    Object.assign(ink, {_fontSize:25, _lineHeight:30});
    pageInk(g, surface, 'Price', '', 0, -74, 166, 27, 19, 'f1cd94', {align:1});
    const mark = g.node('SelectionMark', surface, 0, -86, 120, 9);
    shape(g, mark, 'Rule', 0, 0, 100, 2, 'f4c478');
    engraving(g, mark, 'Diamond', [[-5,0],[0,4],[5,0],[0,-4]], 'ffe3a3', 'ffe3a3', 0, true);
    return lot;
}

function relicShop() {
    const {g, content} = campPage('camp-keeper', 'keeper-stars.png');
    const {footer} = roomChrome(g, content, '守门人商店');
    const trays = g.node('DisplayTrays', content, 0, 0, 1, 1);
    for (let row = 0; row < 3; row++) {
        const tray = g.node('VelvetTray' + row, trays, 0, 0, 700, 180);
        g.component(tray, 'cc.Graphics', N.cleanComponent(N.graphicTemplate));
        g.component(tray, N.script('PaperPanel'), {fill:N.color('422c29'), line:N.color('b78c58',210),
            innerLine:N.color('d9ac74',125), lineWidth:1.5, corner:5});
        paintedProp(g, tray, 'Velvet', 'relic-display-velvet.jpg', 720, 450, 690, 168, 'c4a9a5');
    }
    displayLedges(g, content);
    const shelf = g.node('RelicDisplay', content, 0, 0, 1, 1);
    const lot = relicExhibit(g, shelf, 'Exhibit');
    const detail = roomDetail(g, content, 'supply-satchel', 'camp-buy-relic');
    roomButton(g, footer, 'camp-talk', '交谈', 138, 54);
    const pager = roomPager(g, footer, 'camp-relic');
    g.component(content, N.script('CampRelicShop'), {exhibit:lot.action,
        artwork:relicAtlas(), fallbackArt:satchelFrame(), nameLabel:detail.name, effect:detail.effect, exchange:detail.primary, ...pager});
    focusRoom(g, lot.node);
    saveCampPrefab(g);
}

function stationPopup() {
    const g = prefab(popupFile, 'CampStationPopup', 'camp-station');
    const backdrop = shape(g, g.root, 'DismissBackdrop', 0, 0, 1440, 900, '231c29', 88);
    g.component(backdrop, 'cc.BlockInputEvents');
    const panel = g.node('StationPanel', g.root, 0, -275, 1120, 245);
    g.component(panel, 'cc.Graphics', N.cleanComponent(N.graphicTemplate));
    g.component(panel, N.script('PaperPanel'), { fill: N.color('2c2533', 249),
        line: N.color('a38b7b'), innerLine: N.color('655664', 140), corner: 9, lineWidth: 1.2 });
    g.component(panel, 'cc.BlockInputEvents');
    label(g, panel, 'StationTitle', '守门人', -151, 56, 726, 55, 34, 'f3e6d5', {bold:true});
    const body = label(g, panel, 'StationBody', '', -151, -36, 726, 112, 21, 'dacbd5', {wrap:true, lineHeight:31});
    shape(g, panel, 'ActionDivider', 277, 0, 1, 153, '766271', 155);
    const primary = button(g, panel, 'camp-talk-next', '', 408, 33, 208, 47, 'primary');
    const close = button(g, panel, 'modal-close', '回到柜台', 408, -34, 208, 42, 'quiet');
    g.component(panel, N.script('CampStationPanel'), {body:N.ref(body.label), primary:primary.action});
    g.component(g.root, N.script('ModalPanel'), { backdrop: N.ref(backdrop), closeAction: 'modal-close', closeOnBackdrop: true, closeOnEscape: true });
    g.component(g.root, N.script('ButtonFocusGroup'), {modal:true, buttons:[primary.node, close.node].map(N.ref), initialButton:N.ref(close.node)});
    saveCampPrefab(g);
}

function bindMainScene() {
    const g = new N.Graph(sceneFile, 'TheEnd');
    const director = g.graph.find(o => o.__type__ === N.script('GameDirector'));
    const prefabInfo = g.graph.find(o => Array.isArray(o.nestedPrefabInstanceRoots));
    let added = false;
    for (const [file, name, parent, roots] of [
        [screenFile, 'GateCampScreen', director.screensRoot, director.screenRoots],
        ...Object.values(campPages).map(name => [pageFile(name), name, director.screensRoot, director.screenRoots]),
        [popupFile, 'CampStationPopup', director.popupRoot, director.popupRoots],
    ]) {
        const existing = roots.some(ref => g.graph[g.graph[ref.__id__]._prefab?.__id__]?.asset?.__uuid__ === N.uuid(file));
        if (existing) continue;
        g.root = parent.__id__;
        const node = g.linked(file, name, 0, 0);
        const info = g.graph[g.graph[node]._prefab.__id__];
        const props = g.graph[info.instance.__id__].propertyOverrides.map(ref => g.graph[ref.__id__]);
        props.find(p => p.propertyPath[0] === '_active').value = false;
        roots.push(N.ref(node));
        prefabInfo.nestedPrefabInstanceRoots.push(N.ref(node));
        added = true;
    }
    // Append new instances without changing existing scene object IDs.
    if (added) fs.writeFileSync(path.join(N.root, sceneFile), JSON.stringify(g.graph, null, 2) + '\n');
}

const authors = {camp:campScreen, 'camp-class':classScreen, 'camp-station':stationPopup, 'camp-skills':skillTree,
    'camp-warehouse':warehouse, 'camp-journal':taskJournal, 'camp-keeper':relicShop};
const requested = process.argv.slice(2);
for (const key of requested.length ? requested : Object.keys(authors)) {
    if (!authors[key]) throw Error('Unknown camp screen: ' + key);
    authors[key]();
}
for (const f of [screenFile, popupFile, ...Object.values(campPages).map(pageFile)]) N.ensureMeta(f, 'prefab');
bindMainScene();
