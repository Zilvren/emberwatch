import { _decorator, Color, Component, Label, Node, Sprite, SpriteFrame, UITransform, Vec2 } from 'cc';
import { type CardDisplayModel } from './CardViewModel';
const { ccclass, property } = _decorator;

const SUPPLY_ART_WIDTH = 220;
const SUPPLY_ART_HEIGHT = 230;
const SUPPLY_ART_Y = 53;
const CARD_SERIF_FONT = '"Noto Serif SC", "Source Han Serif SC", "STSong", "SimSun", serif';
const CARD_NUMERAL_FONT = '"Arial Rounded MT", "Arial Rounded MT Bold", "Comic Sans MS", sans-serif';

function applySerifFont(label: Label, fontFamily = CARD_SERIF_FONT): void {
    label.useSystemFont = true;
    label.fontFamily = fontFamily;
}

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
        this.nameLabel.fontSize = longName ? 16.5 : 20.5;
        this.nameLabel.lineHeight = longName ? 20 : 24;
        this.nameLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
        this.nameLabel.verticalAlign = Label.VerticalAlign.CENTER;
        this.nameLabel.isBold = true;
        this.nameLabel.color = new Color().fromHEX('#f4ebd9');
        this.nameLabel.outlineColor = new Color(8, 6, 12, 130);
        this.nameLabel.outlineWidth = 0.6;
        this.nameLabel.enableOutline = true;
        this.nameLabel.node.setPosition(0, -66);
        this.nameLabel.node.getComponent(UITransform)?.setContentSize(188, 30);

        this.heading.setPosition(0, 0);
        applySerifFont(this.valueLabel);
        this.valueLabel.string = model.effect;
        this.valueLabel.fontSize = 14.5;
        this.valueLabel.lineHeight = 19;
        this.valueLabel.isBold = false;
        this.valueLabel.color = new Color().fromHEX('#e2dad0');
        this.valueLabel.node.setPosition(0, model.description ? -109 : -120);
        this.valueLabel.node.getComponent(UITransform)?.setContentSize(188, 24);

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
        this.illustration.color = blocked ? new Color(156, 145, 157) : Color.WHITE;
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
        const badgeX = -79;
        const badgeY = hostedAtRoot ? 136 : 90;
        this.weightMark.setPosition(badgeX, badgeY);
        this.weightMark.getComponent(UITransform)?.setContentSize(66, 66);
        const markSprite = this.weightMark.getComponent(Sprite);
        if (markSprite) {
            if (weightBadgeFrame) markSprite.spriteFrame = weightBadgeFrame;
            markSprite.color = blocked ? new Color(168, 162, 170) : Color.WHITE;
        }
        applySerifFont(this.weight, CARD_NUMERAL_FONT);
        this.weight.string = String(model.supplyWeight);
        this.weight.fontSize = 27;
        this.weight.lineHeight = 31;
        this.weight.isBold = true;
        this.weight.color = new Color().fromHEX(blocked ? '#9b95a0' : '#f8eed9');
        this.weight.outlineColor = new Color(24, 16, 12, 220);
        this.weight.outlineWidth = 2.0;
        this.weight.enableOutline = true;
        this.weight.shadowColor = new Color(10, 7, 14, 220);
        this.weight.shadowOffset = new Vec2(0, -1.2);
        this.weight.shadowBlur = 2;
        this.weight.enableShadow = true;
        this.weight.node.setPosition(0, 0);
        this.weight.node.getComponent(UITransform)?.setContentSize(42, 34);

        const longCopy = model.description.length > 34;
        applySerifFont(this.description);
        this.description.node.active = !!model.description;
        if (model.description) {
            this.description.node.setPosition(0, blocked ? -133 : -136);
            this.description.node.getComponent(UITransform)!.setContentSize(192, blocked ? 34 : 42);
            this.description.fontSize = longCopy ? 10.5 : 11.5;
            this.description.lineHeight = longCopy ? 14 : 15;
            this.description.color = new Color().fromHEX('#aea69e');
            this.description.string = model.description;
        }

        applySerifFont(this.status);
        this.status.string = blocked;
        this.status.node.active = !!blocked;
        this.status.node.setPosition(0, -155);
        this.status.fontSize = 11;
        this.status.lineHeight = 13.5;
        this.status.color = new Color().fromHEX('#d88a7c');

        return 0.71;
    }
}
