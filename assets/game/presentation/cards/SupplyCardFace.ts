import { pigment, inkColor, cardLayout as layout, cardStyle } from '../Palette';
import { _decorator, Color, Component, Label, Node, Sprite, SpriteFrame, UITransform, Vec2 } from 'cc';
import { type CardDisplayModel } from './CardViewModel';
import {
    applySerifFont,
    CARD_FACE_TEXT_DENSITY,
    CARD_NUMERAL_FONT,
    placeCardText,
    setCardTextFont,
} from './CardFaceAssets';
const { ccclass, property } = _decorator;

const SUPPLY_ART_WIDTH = 220;
const SUPPLY_ART_HEIGHT = layout.artHeight;
const SUPPLY_ART_Y = 53 - layout.artOffset;
@ccclass('SupplyCardFace')
export class SupplyCardFace extends Component {
    @property(Node) heading: Node = null!;
    @property(Label) nameLabel: Label = null!;
    @property(Label) valueLabel: Label = null!;
    @property(Label) description: Label = null!;
    @property(Label) weight: Label = null!;
    @property(Label) status: Label = null!;
    @property(UITransform) picture: UITransform = null!;
    @property(Sprite) illustration: Sprite = null!;
    @property(Node) weightMark: Node = null!;

    show(
        model: CardDisplayModel,
        frame: SpriteFrame | null,
        blocked: string,
        weightBadgeFrame: SpriteFrame | null = null,
        isPainting = false
    ): number {
        const longName = model.title.length > 8;
        applySerifFont(this.nameLabel);
        this.nameLabel.string = model.title;
        setCardTextFont(this.nameLabel, longName ? Math.max(9, cardStyle.titleSize - 4) : cardStyle.titleSize, longName ? 20 : 24);
        this.nameLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
        this.nameLabel.verticalAlign = Label.VerticalAlign.CENTER;
        this.nameLabel.isBold = true;
        this.nameLabel.color = new Color().fromHEX(pigment.SupplyCardFace.showNameLabelColor);
        this.nameLabel.outlineColor = inkColor(pigment.SupplyCardFace.showNameLabelOutlineColor);
        this.nameLabel.outlineWidth = 0.6 * CARD_FACE_TEXT_DENSITY;
        this.nameLabel.enableOutline = true;
        placeCardText(this.nameLabel, 0, 170 - layout.titleY, 188, 30);

        this.heading.setPosition(0, 0);
        applySerifFont(this.valueLabel);
        this.valueLabel.string = model.effect;
        setCardTextFont(this.valueLabel, model.ruleFontSize ?? cardStyle.bodySize, 19);
        this.valueLabel.isBold = false;
        this.valueLabel.color = new Color().fromHEX(pigment.SupplyCardFace.showValueLabelColor);
        placeCardText(this.valueLabel, 0, (model.description ? -109 : -120) - layout.effectOffset, 188, 24);

        // Unified CardTitleDivider + TypeLabel handles the centered "—— ○ 物资 ○ ——" band at y = -68.
        const leftRule = this.heading.getChildByName('LeftValueRule');
        const rightRule = this.heading.getChildByName('RightValueRule');
        if (leftRule) leftRule.active = false;
        if (rightRule) rightRule.active = false;

        // Full-bleed upper painting or clean rightward-framed transparent supply cutout clearing the left curtain.
        this.picture.setContentSize(SUPPLY_ART_WIDTH, SUPPLY_ART_HEIGHT);
        this.picture.node.setPosition(0, SUPPLY_ART_Y);
        this.illustration.sizeMode = Sprite.SizeMode.CUSTOM;
        this.illustration.spriteFrame = frame;
        this.illustration.color = blocked ? inkColor(pigment.SupplyCardFace.showIllustrationColor) : Color.WHITE;
        if (frame) {
            if (isPainting) {
                this.illustration.node.getComponent(UITransform)!.setContentSize(SUPPLY_ART_WIDTH, SUPPLY_ART_HEIGHT);
                this.illustration.node.setPosition(0, 0);
            } else {
                const { width, height: artHeight } = frame.rect;
                const scale = Math.min(156 / Math.max(1, width), 150 / Math.max(1, artHeight));
                this.illustration.node.getComponent(UITransform)!.setContentSize(width * scale, artHeight * scale);
                this.illustration.node.setPosition(16, 12);
            }
        }

        // Top-left circular antique-bronze weight medallion sitting directly ON the top of the Supply cinched cloth curtain (zero gap!).
        const hostedAtRoot = this.weightMark.parent !== this.picture.node;
        const badgeX = layout.badgeX - 112;
        const badgeY = (hostedAtRoot ? 170 : 124 + layout.artOffset) - layout.badgeY;
        this.weightMark.setPosition(badgeX, badgeY);
        this.weightMark.getComponent(UITransform)?.setContentSize(layout.weightWidth, layout.weightWidth);
        const markSprite = this.weightMark.getComponent(Sprite);
        if (markSprite) {
            if (weightBadgeFrame) markSprite.spriteFrame = weightBadgeFrame;
            markSprite.color = blocked ? inkColor(pigment.SupplyCardFace.showMarkSpriteColor) : Color.WHITE;
        }
        applySerifFont(this.weight, CARD_NUMERAL_FONT);
        this.weight.string = String(model.supplyWeight);
        setCardTextFont(this.weight, Math.round(27 * layout.weightWidth / 66), 31);
        this.weight.isBold = true;
        this.weight.color = new Color().fromHEX(blocked ? pigment.SupplyCardFace.showWeightColor : pigment.SupplyCardFace.showWeightColor2);
        this.weight.outlineColor = inkColor(pigment.SupplyCardFace.showWeightOutlineColor);
        this.weight.outlineWidth = 2.0 * CARD_FACE_TEXT_DENSITY;
        this.weight.enableOutline = true;
        this.weight.shadowColor = inkColor(pigment.SupplyCardFace.showWeightShadowColor);
        this.weight.shadowOffset = new Vec2(0, -1.2 * CARD_FACE_TEXT_DENSITY);
        this.weight.shadowBlur = 2 * CARD_FACE_TEXT_DENSITY;
        this.weight.enableShadow = true;
        placeCardText(this.weight, 0, 0, 42, 34);

        const longCopy = model.description.length > 34;
        applySerifFont(this.description);
        this.description.node.active = !!model.description;
        if (model.description) {
            placeCardText(this.description, 0, (blocked ? -133 : -136) - layout.detailOffset, 192, blocked ? 34 : 42);
            setCardTextFont(this.description, model.ruleFontSize ?? (longCopy ? 10.5 : 11.5),
                model.ruleFontSize !== undefined ? model.ruleFontSize + 3 : longCopy ? 14 : 15);
            this.description.color = new Color().fromHEX(pigment.SupplyCardFace.showDescriptionColor);
            this.description.string = model.description;
        }

        applySerifFont(this.status);
        this.status.string = blocked;
        this.status.node.active = !!blocked;
        placeCardText(this.status, 0, -155, 201, 20);
        setCardTextFont(this.status, cardStyle.statusSize, 13.5);
        this.status.color = new Color().fromHEX(pigment.SupplyCardFace.showStatusColor);

        return 0.71;
    }
}
