import { Button, Graphics, Label, Node } from 'cc';
import type { ParchmentMapViewModel as Model } from './ExtractionMapViewModel';
import { hex, makeLabel, makeNode, makeSprite } from './MapGraphics';
import { compactTerrace, drawReachable, placeGlyph, terraceFrame, type Landmark } from './TerraceArt';
import theme from '../../../config/presentation/terrace.json';
import { RELIC_CHEST } from '../../core/content/ExpeditionRelics';
import { phrases } from '../InterfaceText';

const say = phrases('TerraceControls');
const mapLabel = phrases('ParchmentOnionMap');

const ink = '#f5e8d0',
    gold = '#e5bf85';

// Rasterize text at three times its displayed size even when the camera is zoomed out.
function caption(parent: Node, name: string, text: string, font: number, color: string, w: number,
    left = false) {
    const l = makeLabel(parent, name, text, font * 3, color, w * 3, 126,
        left ? Label.HorizontalAlign.LEFT : Label.HorizontalAlign.CENTER,
        {outlineWidth:3.1, outlineColor:'#0c101b'});
    l.lineHeight = Math.ceil(font * 3.6);
    l.node.setScale(1/3,1/3,1);
    return l;
}

function button(
    parent: Node, key: string,
    glyph: 'overview' | 'locate' | 'legend' | 'minus' | 'plus' | '×',
    x: number, width: number, side: number, run: () => void
) {
    const n = makeNode(parent, key, width, 56);
    n.setPosition(x, 0);
    n.addComponent(Button).transition = Button.Transition.NONE;
    if (glyph === '×') caption(n, 'Text', glyph, 29, ink, width - 6);
    else makeSprite(n, 'Icon', terraceFrame(glyph), side, side);
    n.on(Node.EventType.MOUSE_ENTER, () => n.setScale(1.1, 1.1, 1));
    n.on(Node.EventType.MOUSE_LEAVE, () => n.setScale(1, 1, 1));
    n.on(Button.EventType.CLICK, run);
}

export function terraceControls(
    root: Node,
    model: Model,
    open: boolean,
    zoom: number,
    actions: {
        step: (n: number) => void;
        overview: () => void;
        locate: () => void;
        legend: () => void;
    }
) {
    const scale = model.portrait ? 1.1 : compactTerrace() ? 1.36 : .94;
    const half = model.designWidth / (2 * scale);
    root.setScale(scale, scale, 1);
    root.setPosition(0, -model.designHeight / 2 + 39 * scale);
    const left = makeNode(root, 'Camera', 280, 58);
    left.setPosition(-half + 153, 0);
    makeSprite(left, 'CameraPlate', terraceFrame('cameraPlate'), 284, 59);
    const g = makeNode(left,'Divider').addComponent(Graphics);
    g.fillColor = hex('#cab99a',115);
    g.rect(25,-10,1,20);
    g.fill();
    button(left, 'ZoomOutBtn', 'minus', -115, 48, 26, () => actions.step(-1));
    const value = caption(left, 'ZoomReadout', Math.round(zoom * 100) + '%', 19, ink, 65);
    value.node.setPosition(-59, 0);
    button(left, 'ZoomInBtn', 'plus', -4, 48, 26, () => actions.step(1));
    button(left, 'ZoomOverviewBtn', 'overview', 55, 51, 44, actions.overview);
    button(left, 'ZoomLocateBtn', 'locate', 111, 53, 48, actions.locate);
    const right = makeNode(root, 'LegendToggle', 58, 58);
    right.setPosition(half - 46, 0);
    makeSprite(right, 'LegendPlate', terraceFrame('legendPlate'), 64, 59);
    button(right, 'ZoomLegendBtn', open ? '×' : 'legend', 0, 58, 43, actions.legend);
    return value;
}

export function terraceLegend(root: Node, model: Model, close: () => void) {
    const w = 536,
        h = 506;
    const dismiss = makeNode(root, 'LegendDismiss', model.designWidth, model.designHeight);
    dismiss.addComponent(Button).transition = Button.Transition.NONE;
    dismiss.on(Button.EventType.CLICK, close);
    const shade = dismiss.addComponent(Graphics);
    shade.fillColor = hex('#040815', 100);
    shade.rect(
        -model.designWidth / 2,
        -model.designHeight / 2,
        model.designWidth,
        model.designHeight
    );
    shade.fill();
    const panelRoot = makeNode(root, 'Key', w, h);
    const scale = Math.min(1, (model.designWidth - 24) / 544, (model.designHeight - 176) / 514);
    panelRoot.setScale(scale, scale, 1);
    panelRoot.setPosition(model.portrait ? 0 : (model.designWidth - w) / 2 - 24,
        model.portrait ? 0 : (h - model.designHeight) / 2 + 92);
    makeSprite(panelRoot, 'LegendSheet', terraceFrame('legendSheet'), 544, 514);
    const g = makeNode(panelRoot, 'LegendIndicator').addComponent(Graphics);
    caption(panelRoot, 'Title', theme.title + ' · 图例', 24, gold, 397).node.setPosition(0,215);
    const glyphs: [Landmark | 'reachable', string][] = [
        ['hero', '当前位置'],
        ['reachable', '可前往'],
        ['monster', '普通战斗'],
        ['elite', '精英战斗'],
        ['boss', '中心首领'],
        ['chest', mapLabel('chest')],
        ['relicChest', RELIC_CHEST.title],
        ['campfire', '营火'],
        ['unknown', '未知事件'],
        ['rift', '折光裂隙'],
        ['gate', mapLabel('gate')],
        ['hidden', '未揭示节点'],
        ['start', '出发点'],
    ];
    glyphs.forEach(([icon, text], i) => {
        const x = i % 2 ? 43 : -213,
            y = 161 - Math.floor(i / 2) * 47;
        if (icon === 'reachable') {
            drawReachable(g, x, y, 15);
        } else placeGlyph(panelRoot, icon, x, y, icon === 'hidden' ? 19 : 39, 'Key-' + icon);
        caption(panelRoot, 'Name-' + icon, text, 19, ink, 182, true).node.setPosition(x + 125, y);
    });
    for (const high of [true, false]) {
        const x = high ? -213 : 43;
        const cloud = makeNode(panelRoot, high ? 'RoseMist' : 'BlueMist', 42, 32);
        cloud.setPosition(x, -171);
        const mist = cloud.addComponent(Graphics);
        for (const [x, y, r] of [
            [-11, -1, 8],
            [0, 4, 11],
            [11, -1, 9],
            [0, -3, 10],
        ]) {
            mist.fillColor = hex(high ? '#df999f' : '#8da8c6', 165);
            mist.circle(x, y, r);
            mist.fill();
        }
        caption(panelRoot, 'Fog', high ? theme.highValue : '普通区域', 19, ink, 182, true)
            .node.setPosition(x + 125, -171);
    }
    caption(panelRoot, 'Hint', say('hint'), 16, '#d4caba', 498).node.setPosition(0,-218);
}
