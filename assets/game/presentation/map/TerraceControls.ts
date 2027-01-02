import { Button, Color, Graphics, Label, Node, Sprite } from 'cc';
import type { ParchmentMapViewModel as Model } from './ExtractionMapViewModel';
import { hex, makeLabel, makeNode, makeSprite } from './MapGraphics';
import { compactTerrace, placeGlyph, terraceFrame } from './TerraceArt';
import { terraceLegendLayout } from './TerraceLayout';
import theme from '../../../config/presentation/terrace.json';
import { RELIC_CHEST } from '../../core/content/ExpeditionRelics';
import { phrases } from '../InterfaceText';

const say = phrases('TerraceControls');
const mapLabel = phrases('ParchmentOnionMap');

const ink = '#f5e8d0';

// Rasterize text at three times its displayed size even when the camera is zoomed out.
function caption(
    parent: Node,
    name: string,
    text: string,
    font: number,
    color: string,
    w: number,
    left = false
) {
    const l = makeLabel(
        parent,
        name,
        text,
        font * 3,
        color,
        w * 3,
        Math.max(126, font * 4.2),
        left ? Label.HorizontalAlign.LEFT : Label.HorizontalAlign.CENTER,
        left ? {} : { outlineWidth: 3.1, outlineColor: '#0c101b' }
    );
    l.lineHeight = Math.ceil(font * 3.6);
    l.node.setScale(1 / 3, 1 / 3, 1);
    return l;
}

function button(
    parent: Node,
    key: string,
    glyph: 'overview' | 'locate' | 'legend' | 'minus' | 'plus' | '×',
    x: number,
    width: number,
    side: number,
    run: () => void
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
    const scale = model.portrait ? 1.1 : compactTerrace() ? 1.36 : 0.94;
    const half = model.designWidth / (2 * scale);
    root.setScale(scale, scale, 1);
    root.setPosition(0, -model.designHeight / 2 + 39 * scale);
    const left = makeNode(root, 'Camera', 280, 58);
    left.setPosition(-half + 153, 0);
    makeSprite(left, 'CameraPlate', terraceFrame('cameraPlate'), 284, 59);
    const g = makeNode(left, 'Divider').addComponent(Graphics);
    g.fillColor = hex('#cab99a', 115);
    g.rect(25, -10, 1, 20);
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
    const { w, h, scale, x, y, columns, side, row, font } = terraceLegendLayout(
        model.designWidth,
        model.designHeight,
        compactTerrace()
    );
    const dismiss = makeNode(root, 'LegendDismiss', model.designWidth, model.designHeight);
    dismiss.addComponent(Button).transition = Button.Transition.NONE;
    dismiss.on(Button.EventType.CLICK, close);
    const shade = dismiss.addComponent(Graphics);
    shade.fillColor = hex('#040815', 110);
    shade.rect(
        -model.designWidth / 2,
        -model.designHeight / 2,
        model.designWidth,
        model.designHeight
    );
    shade.fill();
    const panel = makeNode(root, 'Key', w, h);
    panel.setScale(scale, scale, 1);
    panel.setPosition(x, y);
    const wide = columns === 3;
    // Fixed corners protect the leather tab, ink sketch and folded corner.
    // Only the blank middle expands on a landscape phone.
    const frame = terraceFrame('legendSheet');
    frame.insetLeft = 117;
    frame.insetRight = 329;
    frame.insetTop = 135;
    frame.insetBottom = 86;
    const factor = wide ? 0.89 : 0.88;
    const gray = Math.round((255 * theme.interface.paperBrightness) / 100);
    const sheet = makeSprite(
        panel,
        'LegendSheet',
        frame,
        w / factor,
        h / factor,
        new Color(gray, gray, gray, 255)
    );
    sheet.type = Sprite.Type.SLICED;
    sheet.node.setScale(factor, factor, 1);
    const lines = makeNode(panel, 'LegendIndicator').addComponent(Graphics);
    lines.lineCap = Graphics.LineCap.BUTT;

    const print = (
        key: string,
        value: string,
        left: number,
        top: number,
        size: number,
        tint: string,
        width: number
    ) => {
        caption(panel, key, value, size, tint, width, true).node.setPosition(
            left + width / 2 - w / 2,
            h / 2 - top
        );
    };
    const russet = '#803a24';
    print('Title', theme.title, 119, wide ? 74 : 61, wide ? 36 : 25, '#103636', wide ? 174 : 130);
    print(
        'Index',
        mapLabel('legend'),
        wide ? 293 : 121,
        wide ? 74 : 89,
        wide ? 27 : 15,
        russet,
        96
    );
    const labels = {
        hero: mapLabel('position'),
        reachable: mapLabel('reachable'),
        deck: say('pending'),
        monster: say('monster'),
        elite: say('elite'),
        boss: mapLabel('boss'),
        chest: mapLabel('chest'),
        relicChest: RELIC_CHEST.title,
        campfire: mapLabel('campfire'),
        unknown: say('unknown'),
        rift: mapLabel('rift'),
        start: say('start'),
        gate: say('locked'),
        gateHigh: say('danger'),
        hidden: say('hidden'),
        low: say('ordinary'),
        high: theme.highValue,
        visited: say('visited'),
    };
    type Section = [title: string, items: (keyof typeof labels)[]];
    const sections: Section[][] = wide
        ? [
              [[say('travel'), ['hero', 'reachable', 'visited', 'hidden', 'start', 'rift']]],
              [[say('field'), ['monster', 'elite', 'boss', 'unknown', 'campfire', 'chest']]],
              [[say('treasure'), ['relicChest', 'deck', 'gate', 'gateHigh', 'low', 'high']]],
          ]
        : [
              [
                  [say('routes'), ['hero', 'reachable', 'visited', 'hidden', 'deck']],
                  [say('zones'), ['gate', 'gateHigh', 'low', 'high']],
              ],
              [
                  [say('landmarks'), ['start', 'campfire', 'chest', 'relicChest', 'rift']],
                  [say('encounters'), ['monster', 'elite', 'boss', 'unknown']],
              ],
          ];
    for (const [col, groups] of sections.entries()) {
        const left = wide ? 114 + 343 * col : 65 + 200 * col;
        for (const [part, [heading, keys]] of groups.entries()) {
            const top = wide ? 161 : part === 0 ? 136 : 381;
            print('Section', heading, left, top, wide ? 25 : 16, russet, wide ? 160 : 76);
            lines.lineWidth = 1.1;
            lines.strokeColor = hex('#96764c');
            lines.moveTo(left + (wide ? 166 : 46) - w / 2, h / 2 - top);
            lines.lineTo(left + (wide ? 287 : 159) - w / 2, h / 2 - top);
            lines.stroke();
            for (const [i, key] of keys.entries()) {
                const cy = top + (wide ? 54 : 39) + i * row;
                const px = left + side / 2 - w / 2,
                    py = h / 2 - cy;
                print(
                    'Name-' + key,
                    labels[key],
                    left + side + (wide ? 20 : 13),
                    cy,
                    font,
                    '#2d241b',
                    wide ? 235 : 146
                );
                if (key === 'reachable' || key === 'visited') {
                    const style = theme.routes[key === 'reachable' ? 'next' : 'explored'];
                    for (const [tint, weight] of [
                        ['#49331f', 0.16],
                        [style.tint, 0.09],
                    ] as const) {
                        lines.strokeColor = hex(tint);
                        lines.lineWidth = side * weight;
                        for (const d of [-0.38, 0, 0.38]) {
                            lines.moveTo(px + side * (d - 0.125), py + 0.46 * side * (d - 0.125));
                            lines.lineTo(px + side * (d + 0.125), py + 0.46 * side * (d + 0.125));
                        }
                        lines.stroke();
                    }
                } else if (key === 'high' || key === 'low') {
                    const fog = makeSprite(
                        panel,
                        'Mist-' + key,
                        terraceFrame('mist'),
                        side * 1.44,
                        side * 1.1,
                        hex(key === 'high' ? '#a73540' : '#375c71')
                    );
                    fog.node.setPosition(px, py);
                } else
                    placeGlyph(
                        panel,
                        key,
                        px,
                        py,
                        key === 'hidden' ? side * 0.46 : side,
                        'Key-' + key
                    );
            }
        }
    }
}
