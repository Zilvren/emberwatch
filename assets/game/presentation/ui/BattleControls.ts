import {
    _decorator,
    Color,
    Component,
    Graphics,
    Label,
    Node,
    Sprite,
    SpriteAtlas,
    SpriteFrame,
    UIOpacity,
    UITransform,
    Vec2,
} from 'cc';
import { inkColor, pigment } from '../Palette';
import {
    applySerifFont,
    CARD_NUMERAL_FONT,
    getAtlasSprites,
    sliceAtlasFrame,
} from '../cards/CardFaceAssets';
import { DeckStackGraphic } from '../primitives/DeckStackGraphic';
import { ShapeGraphic } from '../primitives/ShapeGraphic';
import { ButtonPresentation } from './ButtonPresentation';
import { UIValue } from './UIValue';

const { ccclass, property } = _decorator;
const metal = pigment.BattleControls;

function layer(
    parent: Node,
    name: string,
    frame: SpriteFrame,
    width: number,
    height: number,
    y = 0
): Sprite {
    const node = new Node(name);
    node.layer = parent.layer;
    parent.addChild(node);
    node.setPosition(0, y);
    const transform = node.addComponent(UITransform);
    const sprite = node.addComponent(Sprite);
    sprite.sizeMode = Sprite.SizeMode.CUSTOM;
    sprite.spriteFrame = frame;
    transform.setContentSize(width, height);
    return sprite;
}

function inset(
    parent: Node,
    frame: SpriteFrame,
    width: number,
    height: number,
    density: number
): Sprite {
    const trim = layer(parent, 'CopperInlay', frame, width * density, height * density);
    trim.type = Sprite.Type.SLICED;
    trim.node.setScale(1 / density, 1 / density, 1);
    return trim;
}

function turnDetails(surface: Node): UIOpacity {
    const { width, height } = surface.getComponent(UITransform)!;
    const add = (name: string) => {
        const node = new Node(name);
        node.layer = surface.layer;
        surface.addChild(node);
        return node.addComponent(Graphics);
    };
    const shade = add('TurnShadow');
    shade.node.setSiblingIndex(0);
    const w = width - 12,
        h = height - 9;
    for (let i = 6; i >= 1; i--) {
        const color = inkColor(metal.shadow);
        color.a = i === 1 ? 174 : 28;
        shade.fillColor = color;
        shade.roundRect(-w / 2 - i, -h / 2 - 2.5 - i, w + 2 * i, h + 2 * i, 5 + i);
        shade.fill();
    }
    const detail = add('TurnInlay');
    detail.lineWidth = 1;
    detail.strokeColor = inkColor(metal.inlay);
    for (const side of [-1, 1]) {
        const x = side * (width / 2 - 22);
        for (const sign of [-1, 1]) {
            detail.moveTo(x, sign * 20);
            detail.lineTo(x, sign * 10);
            detail.lineTo(x - side * 4, sign * 6);
            detail.stroke();
            // Inward-facing facets, kept outside even the longer extra-turn caption.
            detail.fillColor = inkColor(sign > 0 ? metal.edgeLight : metal.edgeShade);
            detail.moveTo(x - side * 5, 0);
            detail.lineTo(x + side, sign * 6);
            detail.lineTo(x + side * 4, sign * 6);
            detail.lineTo(x - side * 2, 0);
            detail.close();
            detail.fill();
        }
    }
    return detail.node.addComponent(UIOpacity);
}

function finish(button: ButtonPresentation, rim: Sprite, inlay?: UIOpacity): void {
    button.paintDetail = (state) => {
        const active = state === 'hover' || state === 'focus';
        const disabled = state === 'disabled';
        const style = button.theme!.json!.button;
        rim.color = active ? Color.WHITE : inkColor(disabled ? style.darkDisabledLine : metal.trim);
        if (inlay) {
            inlay.opacity = active ? 255 : disabled ? 64 : 180;
            button.caption!.color = inkColor(
                disabled
                    ? style.darkDisabledText
                    : active
                      ? metal.capacity
                      : pigment.CardPresentation.title
            );
        }
    };
    button.refreshInteractable();
}

function lettering(label: Label, number = false): void {
    applySerifFont(label, number ? CARD_NUMERAL_FONT : undefined);
    label.color = inkColor(pigment.CardPresentation.title);
    label.outlineColor = inkColor(pigment.CardPresentation.layoutCostSealCostLabelOutlineColor);
    label.shadowColor = inkColor(pigment.CardPresentation.layoutPaintedFaceTitleLabelShadowColor);
    label.shadowOffset = new Vec2(0, -1.5);
    label.shadowBlur = 3;
    label.enableShadow = true;
}

const meterFont = 'Georgia, "Noto Serif SC", "Source Han Serif SC", "SimSun", serif';
const finishedMeters = new WeakSet<Node>();

function meterText(node: Node, size: number, color: string): void {
    const label = node.getComponent(Label)!;
    applySerifFont(label, meterFont);
    label.fontSize = size;
    label.lineHeight = size + 4;
    label.enableOutline = true;
    label.outlineWidth = 1.15;
    label.outlineColor = new Color(26, 17, 15, 234);
    label.color = inkColor(color);
    const value = node.getComponent(UIValue);
    if (value) {
        value.normalColor = inkColor(color);
        value.alertColor = new Color(255, 211, 173);
    }
}

function detail(parent: Node, name: string, index: number): Graphics {
    const node = parent.getChildByName(name) ?? new Node(name);
    node.layer = parent.layer;
    node.parent = parent;
    node.setSiblingIndex(index);
    const g = node.getComponent(Graphics) ?? node.addComponent(Graphics);
    g.clear();
    return g;
}

function armor(shield: Node): void {
    shield.getChildByName('PaintedShield')!.active = false;
    const g = detail(shield, 'GuardMetal', 0);
    const face = (s: number, color: string) => {
        g.fillColor = inkColor(color);
        g.moveTo(0, 30 * s);
        g.lineTo(23 * s, 19 * s);
        g.lineTo(21 * s, -2 * s);
        g.bezierCurveTo(20 * s, -12 * s, 10 * s, -24 * s, 0, -30 * s);
        g.bezierCurveTo(-10 * s, -24 * s, -20 * s, -12 * s, -21 * s, -2 * s);
        g.lineTo(-23 * s, 19 * s);
        g.close();
        g.fill();
    };
    face(1, '#241e1c');
    face(.94, '#a67f51');
    face(.86, '#232325');
    face(.78, '#464548');
    g.fillColor = new Color(255, 244, 216, 19);
    g.moveTo(0, 23);
    g.lineTo(-17, 14);
    g.lineTo(-16, -2);
    g.lineTo(0, -22);
    g.close();
    g.fill();
    g.lineWidth = 1.4;
    g.strokeColor = new Color(225, 195, 144);
    g.moveTo(-20, 14);
    g.lineTo(-20, 17);
    g.lineTo(0, 27);
    g.lineTo(20, 17);
    g.stroke();
    meterText(shield.getChildByName('battle-text4')!, 25, '#f9edd9');
}

/** The prefab's progress track still owns the exact HP fraction. A fixed
 * bronze bezel and two small reflected edges remain in place as the fill moves. */
export function finishBattleMeter(group: Node, side: 'health' | 'enemy'): void {
    if (finishedMeters.has(group)) return;
    finishedMeters.add(group);
    const paint = (part: string, color: string) => {
        const shape = group.getChildByName(side + part)!.getComponent(ShapeGraphic)!;
        shape.fill = inkColor(color);
        shape.redraw();
    };
    paint('Bezel', '#94734e');
    paint('Recess', '#211b1b');
    paint('Track', '#301d20');
    paint('Fill', '#882e33');
    const fill = group.getChildByName(side + 'Fill')!;
    const g = detail(group, 'GaugeLight', fill.getSiblingIndex() + 1);
    g.fillColor = new Color(245, 172, 132, 47);
    g.rect(-78, 7, 156, 2);
    g.fill();
    g.fillColor = new Color(33, 10, 15, 72);
    g.rect(-78, -10, 156, 4);
    g.fill();
    g.strokeColor = new Color(223, 187, 134, 185);
    g.lineWidth = 1;
    g.moveTo(-80, 10);
    g.lineTo(-76, 13.5);
    g.lineTo(76, 13.5);
    g.lineTo(80, 10);
    g.stroke();
    meterText(group.getChildByName(side === 'health' ? 'battle-text3' : 'battle-text5')!, 19, '#fff1de');
    if (side === 'enemy') {
        meterText(group.getChildByName('banner-text1')!, 21, '#f4ebd9');
    } else {
        armor(group.getChildByName('ArmorShield')!);
        const warning = group.getChildByName('CriticalWarning')!;
        warning.getChildByName('StatIcon')!.active = false;
        warning.getComponent(Label)!.enabled = true;
        meterText(warning, 17, '#ffd9b5');
    }
}

/** The battle HUD shares the hand's iron flame, cut corners and reading surface.
 * Native pile and button nodes still own their counters, focus, gestures and flight anchors. */
@ccclass('BattleControls')
export class BattleControls extends Component {
    @property(SpriteAtlas) cardAtlas: SpriteAtlas = null!;
    @property(Sprite) flame: Sprite = null!;
    @property(Label) stamina: Label = null!;
    @property(Label) maximum: Label = null!;
    @property(ButtonPresentation) endTurn: ButtonPresentation = null!;
    @property([DeckStackGraphic]) piles: DeckStackGraphic[] = [];

    onLoad(): void {
        const base = this.cardAtlas.getSpriteFrame('common')!;
        const stone = sliceAtlasFrame(base, 40, 1316, 432, 238);
        const rim = sliceAtlasFrame(base, 28, 84, 456, 688);
        rim.insetTop = rim.insetBottom = rim.insetLeft = rim.insetRight = 52;
        const rule = sliceAtlasFrame(base, 1280, 1319, 256, 32);
        lettering(this.stamina, true);
        lettering(this.maximum, true);
        this.maximum.color = inkColor(metal.capacity);
        const turn = this.endTurn;
        const plaque = turn.paintedSurface!;
        plaque.spriteFrame = stone;
        lettering(turn.caption!);
        const size = turn.surface!.getComponent(UITransform)!;
        finish(
            turn,
            inset(plaque.node, rim, size.width - 6, size.height - 6, 3),
            turnDetails(turn.surface!)
        );
        for (const stack of this.piles) {
            const cover = stack.painted!;
            const pile = stack.node.parent!;
            const { width, height } = cover.node.getComponent(UITransform)!;
            // Keep the two authored stairways. Only the original illustration sits
            // above the stone count slot, inside the same bronze edge as the hand.
            const stairs = sliceAtlasFrame(cover.spriteFrame!, 18, 36, 204, 220);
            cover.spriteFrame = stone;
            stack.illustration = layer(
                cover.node,
                'Stairway',
                stairs,
                width - 6,
                height - 33,
                13.5
            );
            layer(cover.node, 'CountRule', rule, width, 10, 30 - height / 2);
            const button = pile.getComponentInChildren(ButtonPresentation)!;
            finish(button, inset(cover.node, rim, width + 3, height + 3, 5));
            lettering(pile.getChildByName(pile.name + '-text0')!.getComponent(Label)!, true);
            lettering(pile.getChildByName(pile.name + '-text1')!.getComponent(Label)!);
        }
    }

    setStamina(remaining: number, maximum: number): void {
        const sprites = getAtlasSprites(this.cardAtlas)!;
        this.flame.spriteFrame = remaining > 0 ? sprites.flameActive : sprites.flameBlocked;
        const digits = String(remaining).length;
        const wideLimit = maximum >= 10;
        const amount = digits > 1 ? 39 : 26, limit = wideLimit ? 34 : 25;
        meterText(this.stamina.node, digits > 1 ? 30 : 36, '#fff2d8');
        meterText(this.maximum.node, wideLimit ? 18 : 21, '#efdab8');
        this.stamina.getComponent(UITransform)!.setContentSize(amount, 48);
        this.maximum.getComponent(UITransform)!.setContentSize(limit, 31);
        this.stamina.node.setPosition(-limit / 2, -6);
        this.maximum.node.setPosition(amount / 2, -11);
    }
}
