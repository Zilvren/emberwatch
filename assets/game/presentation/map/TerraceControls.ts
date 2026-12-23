import { Button, Graphics, Label, Node } from 'cc';
import type { ParchmentMapViewModel as Model } from './ExtractionMapViewModel';
import { hex, makeLabel, makeNode } from './MapGraphics';
import { placeGlyph, type Glyph } from './TerraceArt';
import theme from '../../core/content/terrace.json';

const ink = '#f5e8d0',
    gold = '#e5bf85';

function panel(parent: Node, w: number, h: number) {
    const g = parent.addComponent(Graphics);
    g.fillColor = hex('#0e131f', 237);
    g.roundRect(-w / 2, -h / 2, w, h, 6);
    g.fill();
    g.strokeColor = hex('#ac9063', 188);
    g.lineWidth = 1.3;
    g.roundRect(-w / 2, -h / 2, w, h, 6);
    g.stroke();
    return g;
}

function button(
    parent: Node,
    key: string,
    text: 'overview' | 'locate' | 'legend' | '−' | '+' | '×',
    x: number,
    width: number,
    run: () => void
) {
    const n = makeNode(parent, key, width, 60);
    n.setPosition(x, 0);
    n.addComponent(Button).transition = Button.Transition.NONE;
    if (text === '−' || text === '+' || text === '×')
        makeLabel(n, 'Text', text, 29, ink, width - 6, 40);
    else placeGlyph(n, text, 0, 0, 29, 'Icon');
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
    root.setPosition(0, -model.designHeight / 2 + 45);
    const left = makeNode(root, 'Camera', 314, 48);
    left.setPosition(-model.designWidth / 2 + 180, 0);
    const g = panel(left, 314, 48);
    g.fillColor = hex('#907956', 165);
    for (const x of [-103, -33, 19, 88]) {
        g.rect(x, -11, 1.3, 22);
        g.fill();
    }
    button(left, 'ZoomOutBtn', '−', -130, 53, () => actions.step(-1));
    const value = makeLabel(left, 'ZoomReadout', Math.round(zoom * 100) + '%', 19, ink, 66, 40);
    value.node.setPosition(-68, 0);
    button(left, 'ZoomInBtn', '+', -7, 50, () => actions.step(1));
    button(left, 'ZoomOverviewBtn', 'overview', 53, 66, actions.overview);
    button(left, 'ZoomLocateBtn', 'locate', 122, 68, actions.locate);
    const right = makeNode(root, 'LegendToggle', 60, 48);
    right.setPosition(model.designWidth / 2 - 53, 0);
    panel(right, 60, 48);
    button(right, 'ZoomLegendBtn', open ? '×' : 'legend', 0, 60, actions.legend);
    return value;
}

export function terraceLegend(root: Node, model: Model, close: () => void) {
    const w = 536,
        h = 464;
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
    panelRoot.setPosition((model.designWidth - w) / 2 - 24, (h - model.designHeight) / 2 + 92);
    const g = panel(panelRoot, w, h);
    makeLabel(panelRoot, 'Title', theme.title + ' · 图例', 25, gold, 300, 46).node.setPosition(
        0,
        193
    );
    const glyphs: [Glyph | 'reachable', string][] = [
        ['hero', '当前位置'],
        ['reachable', '可前往'],
        ['monster', '普通战斗'],
        ['elite', '精英战斗'],
        ['boss', '中心首领'],
        ['chest', '古石匣'],
        ['campfire', '营火'],
        ['unknown', '未知事件'],
        ['rift', '折光裂隙'],
        ['gate', '区域石门'],
        ['hidden', '未揭示节点'],
        ['start', '出发点'],
    ];
    glyphs.forEach(([icon, text], i) => {
        const x = i % 2 ? 43 : -213,
            y = 138 - Math.floor(i / 2) * 49;
        if (icon === 'reachable') {
            g.lineWidth = 2.6;
            g.strokeColor = hex(gold);
            g.circle(x, y, 16);
            g.stroke();
            g.fillColor = hex(gold);
            g.moveTo(x - 5, y + 22);
            g.lineTo(x + 5, y + 22);
            g.lineTo(x, y + 16);
            g.close();
            g.fill();
        } else placeGlyph(panelRoot, icon, x, y, icon === 'hidden' ? 58 : 39, 'Key-' + icon);
        makeLabel(
            panelRoot,
            'Name-' + icon,
            text,
            21,
            ink,
            180,
            36,
            Label.HorizontalAlign.LEFT
        ).node.setPosition(x + 125, y);
    });
    for (const high of [true, false]) {
        const x = high ? -213 : 43;
        const cloud = makeNode(panelRoot, high ? 'RoseMist' : 'BlueMist', 42, 32);
        cloud.setPosition(x, -156);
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
        makeLabel(
            panelRoot,
            'Fog',
            high ? theme.highValue : '普通区域',
            21,
            ink,
            180,
            36,
            Label.HorizontalAlign.LEFT
        ).node.setPosition(x + 125, -156);
    }
    makeLabel(
        panelRoot,
        'Hint',
        '淡红雾表示高价值区，开门后揭示节点。',
        18,
        '#d4caba',
        490,
        38
    ).node.setPosition(0, -201);
}
