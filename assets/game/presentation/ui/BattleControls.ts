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
import { ButtonPresentation } from './ButtonPresentation';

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
        this.stamina.node.setPosition(maximum >= 10 ? -15 : -10, -7);
        this.maximum.node.setPosition(remaining >= 10 ? 17 : 13, -13);
    }
}
