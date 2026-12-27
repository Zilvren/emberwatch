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
    UITransform,
    Vec2,
} from 'cc';
import { inkColor, pigment } from '../Palette';
import {
    applySerifFont,
    CARD_NUMERAL_FONT,
    sliceAtlasFrame,
} from '../cards/CardFaceAssets';
import { DeckStackGraphic } from '../primitives/DeckStackGraphic';
import { ButtonPresentation } from './ButtonPresentation';
import { UIValue } from './UIValue';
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

function finishPile(button: ButtonPresentation, rim: Sprite): void {
    button.paintDetail = (state) => {
        const active = state === 'hover' || state === 'focus';
        const disabled = state === 'disabled';
        const style = button.theme!.json!.button;
        rim.color = active ? Color.WHITE : inkColor(disabled ? style.darkDisabledLine : metal.trim);
    };
    button.refreshInteractable();
}

/** Keep the focus indicator under the native focus node, outside the oval face. */
function turnFocus(button: ButtonPresentation): void {
    const ring = button.focusRing!.node;
    ring.getComponent(Graphics)!.enabled = false;
    const outline = detail(ring, 'TurnFocus', 0);
    const { width, height } = ring.getComponent(UITransform)!;
    const w = width - 2, h = height - 6;
    const stroke = (value: string, weight: number) => {
        outline.strokeColor = inkColor(value);
        outline.lineWidth = weight;
        outline.roundRect(-w / 2, -h / 2, w, h, h / 2 - 3);
        outline.stroke();
    };
    stroke(pigment.EndTurn.turnFocusOutline, 3.4);
    stroke(pigment.EndTurn.turnFocus, 1.6);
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

function styleStamina(label: Label, size: number): void {
    applySerifFont(label, 'Georgia, "Noto Serif SC", "Source Han Serif SC", "SimSun", serif');
    label.fontSize = size;
    label.lineHeight = size + 4;
    label.enableOutline = true;
    label.outlineColor = inkColor(metal.numberStroke);
    label.outlineWidth = 2;
    label.color = inkColor('#fff2d8');
    const value = label.getComponent(UIValue);
    if (value) {
        value.normalColor = label.color;
        value.alertColor = inkColor(metal.numberAlert);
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

/** The battle HUD shares the hand's stamina seal, cut corners and reading surface.
 * Native pile and button nodes still own their counters, focus, gestures and flight anchors. */
@ccclass('BattleControls')
export class BattleControls extends Component {
    @property(SpriteAtlas) cardAtlas: SpriteAtlas = null!;
    @property(SpriteAtlas) relicAtlas: SpriteAtlas | null = null;
    @property(SpriteFrame) pilePaper: SpriteFrame = null!;
    @property(Sprite) staminaFill: Sprite = null!;
    @property(Label) stamina: Label = null!;
    @property(ButtonPresentation) endTurn: ButtonPresentation = null!;
    @property([DeckStackGraphic]) piles: DeckStackGraphic[] = [];
    @property(Sprite) endTurnGleam: Sprite = null!;
    private endTurnReady = false;

    onLoad(): void {
        const base = this.cardAtlas.getSpriteFrame('common')!;
        const rim = sliceAtlasFrame(base, 28, 84, 456, 688);
        rim.insetTop = rim.insetBottom = rim.insetLeft = rim.insetRight = 52;
        const rule = sliceAtlasFrame(base, 1280, 1319, 256, 32);
        lettering(this.stamina, true);
        lettering(this.endTurn.caption!);
        for (const stack of this.piles) {
            const cover = stack.painted!;
            const pile = stack.node.parent!;
            const { width, height } = cover.node.getComponent(UITransform)!;
            // Keep the counter clear and fit each square illustration without stretching it.
            const icon = cover.spriteFrame!;
            const countHeight = 30;
            const side = Math.min(width - 2, height - countHeight - 1);
            cover.spriteFrame = this.pilePaper;
            stack.illustration = layer(cover.node, 'PileIcon', icon, side, side, countHeight / 2);
            layer(cover.node, 'CountRule', rule, width, 10, countHeight - height / 2);
            const button = pile.getComponentInChildren(ButtonPresentation)!;
            finishPile(button, inset(cover.node, rim, width + 3, height + 3, 5));
            lettering(pile.getChildByName(pile.name + '-text0')!.getComponent(Label)!, true);
            lettering(pile.getChildByName(pile.name + '-text1')!.getComponent(Label)!);
        }
    }

    /** Called after the shared HUD atlas is ready. Input and press travel remain native. */
    prepareEndTurn(): void {
        if (this.endTurnReady) return;
        const button = this.endTurn;
        const plaque = button.paintedSurface!;
        const gleam = this.endTurnGleam;
        const shade = battleLayer(button.surface!, 'turn', 0);
        applyBattleFrame(plaque, 'turn');
        applyBattleFrame(gleam, 'turn');
        turnFocus(button);
        const palette = pigment.EndTurn;
        gleam.color = inkColor(palette.turnGleam);
        const normal = [palette.turnFace, palette.turnInk, palette.turnShadow, 2.5] as const;
        const lit = [palette.turnLitFace, palette.turnLitInk, palette.turnLitShadow, 3.6] as const;
        const tones = {
            normal,
            hover: lit,
            focus: lit,
            pressed: [palette.turnPressedFace, palette.turnPressedInk, palette.turnPressedShadow, 1],
            disabled: [palette.turnDisabledFace, palette.turnDisabledInk, palette.turnShadow, 2.5],
        } as const;
        button.paintDetail = (state) => {
            const [surface, text, shadow, drop] = tones[state];
            plaque.color = inkColor(surface);
            button.caption!.color = inkColor(text);
            shade.color = inkColor(shadow);
            shade.node.setPosition(0, -drop);
            gleam.node.active = state === 'hover' || state === 'focus';
        };
        button.refreshInteractable();
        this.endTurnReady = true;
    }

    setStamina(remaining: number, maximum: number): void {
        // Bonus stamina may exceed the turn allowance. Only the water level is capped.
        this.staminaFill.fillRange = Math.max(0, Math.min(1, remaining / Math.max(1, maximum)));
        styleStamina(this.stamina, remaining > 9 ? 42 : 53);
    }
}
