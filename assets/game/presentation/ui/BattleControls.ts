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
import { UIProgress } from './UIProgress';
import { applyBattleFrame, battleLayer } from './BattleHudArt';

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
    label.outlineColor = inkColor(pigment.BattleControls.numberStroke);
    label.color = inkColor(color);
    const value = node.getComponent(UIValue);
    if (value) {
        value.normalColor = inkColor(color);
        value.alertColor = inkColor(pigment.BattleControls.numberAlert);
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
    battleLayer(shield, 'guard', 0);
    meterText(shield.getChildByName('battle-text4')!, 25, '#f9edd9');
}

/** Clip the blood horizontally, preserving both the bevel and the HP values. */
export function finishBattleMeter(group: Node, side: 'health' | 'enemy'): void {
    if (finishedMeters.has(group)) return;
    finishedMeters.add(group);
    for (const part of ['Bezel', 'Recess', 'Track', 'Fill']) {
        const node = group.getChildByName(side + part)!;
        node.getComponent(ShapeGraphic)!.enabled = false;
        node.getComponent(Graphics)!.enabled = false;
    }
    battleLayer(group, 'meter', 0);
    const fill = battleLayer(group, 'blood', 1);
    const marker = detail(group, 'HealthEdge', 2);
    marker.fillColor = inkColor(pigment.BattleControls.markerFill);
    marker.rect(-.8, -9, 1.6, 18);
    marker.fill();
    group.getComponentInChildren(UIProgress)!.usePaintedFill(fill, marker.node);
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
    @property(SpriteAtlas) relicAtlas: SpriteAtlas | null = null;
    @property(Sprite) flame: Sprite = null!;
    @property(Label) stamina: Label = null!;
    @property(Label) maximum: Label = null!;
    @property(ButtonPresentation) endTurn: ButtonPresentation = null!;
    @property([DeckStackGraphic]) piles: DeckStackGraphic[] = [];
    private trim?: Sprite;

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
        if (!this.trim) {
            const size = turn.surface!.getComponent(UITransform)!;
            finish(turn, inset(plaque.node, rim, size.width - 6, size.height - 6, 3),
                turnDetails(turn.surface!));
        } else applyBattleFrame(plaque, 'turn');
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

    useFineLineHud(): void {
        if (this.trim) return;
        this.trim = battleLayer(this.flame.node.parent!, 'energy', 3);
        const turn = this.endTurn;
        const plaque = turn.paintedSurface!;
        const rim = plaque.node.getChildByName('CopperInlay');
        if (rim) rim.active = false;
        for (const key of ['TurnShadow', 'TurnInlay']) {
            const layer = turn.surface!.getChildByName(key);
            if (layer) layer.active = false;
        }
        plaque.type = Sprite.Type.SIMPLE;
        applyBattleFrame(plaque, 'turn');
        turn.paintDetail = state => {
            const lit = state === 'hover' || state === 'focus';
            const disabled = state === 'disabled';
            turn.caption!.color = inkColor(disabled ? turn.theme!.json!.button.darkDisabledText :
                lit ? metal.capacity : pigment.CardPresentation.title);
            if (!lit && !disabled && state !== 'pressed') plaque.color = Color.WHITE;
        };
        turn.refreshInteractable();
    }

    setStamina(remaining: number, maximum: number): void {
        const sprites = getAtlasSprites(this.cardAtlas)!;
        this.flame.spriteFrame = remaining > 0 ? sprites.flameActive : sprites.flameBlocked;
        if (this.trim) this.trim.color = remaining > 0 ? Color.WHITE : inkColor(metal.emptyPile);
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
