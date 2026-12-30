import { pigment, inkColor, cardLayout as layout, cardStyle } from '../Palette';
import { _decorator, Color, Component, EffectAsset, Graphics, instantiate, Label, Material, Node, Sprite, SpriteFrame, UITransform, Vec2, Vec4 } from 'cc';
import { type CardDisplayModel } from './CardViewModel';
import { ShapeGraphic } from '../primitives/ShapeGraphic';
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
    @property(EffectAsset) foilEffect: EffectAsset | null = null;
    private film?: Sprite;
    private finish?: Material;
    private titleRules?: Graphics;
    category: Label | null = null;
    unit: Label | null = null;

    private showFilm(foil: boolean, frame: SpriteFrame | null): void {
        if (this.film) this.film.node.active = foil;
        if (!foil || this.film || !this.foilEffect || !frame) return;
        // The badge host is above the lettering, curtain and rim. Reuse the non-packed
        // badge quad for UVs only; the shader needs no additional texture or camera.
        const node = new Node('SupplyFoil');
        node.layer = this.node.layer;
        const host = this.weightMark.parent === this.picture.node ? this.node : this.weightMark.parent!;
        host.addChild(node);
        const bounds = node.addComponent(UITransform);
        this.film = node.addComponent(Sprite);
        this.film.sizeMode = Sprite.SizeMode.CUSTOM;
        this.film.spriteFrame = frame;
        bounds.setContentSize(224, 340);
        const [u, bottom, right, , , top] = frame.uv;
        this.finish = new Material();
        this.finish.initialize({ effectAsset: this.foilEffect });
        this.finish.setProperty('foilRect', new Vec4(u, top, 1 / (right - u), 1 / (bottom - top)));
        this.film.customMaterial = this.finish;
    }
    reflect(reduced: boolean, focused: boolean): void {
        if (this.film?.node.active)
            this.finish?.setProperty('foilMotion', new Vec4(reduced ? 0 : 1, focused ? .36 : 0, 0, 0));
    }
    onDestroy(): void {
        this.finish?.destroy();
    }
    private showTitleRules(fullBleed: boolean, title: string, y: number): void {
        if (this.titleRules) this.titleRules.node.active = fullBleed;
        if (!fullBleed) return;
        if (!this.titleRules) {
            const node = new Node('TitleInlay');
            node.layer = this.node.layer;
            this.heading.addChild(node);
            this.titleRules = node.addComponent(Graphics);
        }
        const g = this.titleRules;
        g.clear();
        const inner = 12 + title.length * cardStyle.titleSize / 2;
        if (inner > 75) return;
        g.strokeColor = inkColor(pigment.SupplyCardFace.diamondColor);
        g.lineWidth = 0.72;
        for (const sign of [-1, 1]) {
            g.circle(sign * inner, y, 1.45);
            for (const offset of [-1, 1]) {
                g.moveTo(sign * (inner + 1.5), y + offset);
                g.lineTo(sign * 85, y + offset);
            }
        }
        g.stroke();
    }

    private factLabel(name: string): Label {
        const node = instantiate(this.valueLabel.node);
        node.name = name;
        this.heading.addChild(node);
        return node.getComponent(Label)!;
    }

    private showFacts(model: CardDisplayModel, y: number): void {
        const category = this.category ??= this.factLabel('Category');
        const unit = this.unit ??= this.factLabel('Unit');
        const price = this.valueLabel;
        const colors = pigment.SupplyCardFace;
        const labels = [category, price, unit];
        const values = [model.plaqueLabel, model.supplyPrice ?? '', model.supplyUnit];
        const inks = [pigment.CardPresentation[model.rarity ?? 'common'], colors.showValueLabelColor, colors.unitColor];

        // Measure the three runs separately so the whole A1 line stays centered as the price changes.
        const widths = labels.map((label, i) => {
            applySerifFont(label);
            label.enableWrapText = false;
            label.overflow = Label.Overflow.NONE;
            label.isBold = label !== unit;
            label.color = inkColor(inks[i]);
            setCardTextFont(label, label === price ? 16 : 12.5, 20);
            label.string = values[i];
            label.updateRenderData(true);
            return label.getComponent(UITransform)!.width / CARD_FACE_TEXT_DENSITY;
        });
        const gap = 8, side = 3.2, space = 3;
        const width = widths[0] + gap * 2 + side + widths[1] + space + widths[2];
        const scale = Math.min(1, 197 / width);
        const dotX = widths[0] + gap + side / 2 - width / 2;
        const centers = [(widths[0] - width) / 2, dotX + side / 2 + gap + widths[1] / 2, (width - widths[2]) / 2];
        labels.forEach((label, i) => {
            label.node.setScale(scale / CARD_FACE_TEXT_DENSITY, scale / CARD_FACE_TEXT_DENSITY, 1);
            label.node.setPosition(centers[i] * scale, y + (label === price ? 1 : -0.5));
        });
        const diamond = this.heading.getChildByName('LeftValueRule')!;
        diamond.getComponent(ShapeGraphic)!.fill = inkColor(colors.diamondColor);
        diamond.getComponent(UITransform)!.setContentSize(side * scale, side * scale);
        diamond.angle = 45;
        diamond.setPosition(dotX * scale, y + 1.5);
        this.heading.getChildByName('RightValueRule')!.active = false;
    }

    show(
        model: CardDisplayModel,
        frame: SpriteFrame | null,
        blocked: string,
        weightBadgeFrame: SpriteFrame | null = null,
        isPainting = false,
        fullBleed = false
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
        this.nameLabel.outlineWidth = 0.15 * CARD_FACE_TEXT_DENSITY;
        this.nameLabel.enableOutline = true;
        const titleY = fullBleed ? (blocked ? -93 : -105) : 170 - layout.titleY - (blocked ? 0 : 3);
        placeCardText(this.nameLabel, 0, titleY, 197, 30);
        this.showTitleRules(fullBleed, model.title, titleY);
        this.showFilm(!!model.foil, weightBadgeFrame);

        this.heading.setPosition(0, 0);
        this.showFacts(model, fullBleed ? titleY - 27 : (blocked ? -93 : -99) - layout.effectOffset);

        // Full-bleed upper painting or clean rightward-framed transparent supply cutout clearing the left curtain.
        const pictureHeight = fullBleed ? 334 : SUPPLY_ART_HEIGHT;
        this.picture.setContentSize(SUPPLY_ART_WIDTH, pictureHeight);
        this.picture.node.setPosition(0, fullBleed ? 0 : SUPPLY_ART_Y);
        this.illustration.sizeMode = Sprite.SizeMode.CUSTOM;
        this.illustration.spriteFrame = frame;
        this.illustration.color = blocked ? inkColor(pigment.SupplyCardFace.showIllustrationColor) : Color.WHITE;
        if (frame) {
            if (isPainting || fullBleed) {
                this.illustration.node.getComponent(UITransform)!.setContentSize(SUPPLY_ART_WIDTH, pictureHeight);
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
        this.description.node.active = !fullBleed && !!model.description;
        if (this.description.node.active) {
            placeCardText(this.description, 0, (blocked ? -124 : -133) - layout.detailOffset, 197, blocked ? 34 : 42);
            setCardTextFont(this.description, model.ruleFontSize ?? (longCopy ? 10.5 : 11.5),
                model.ruleFontSize !== undefined ? model.ruleFontSize + 3 : longCopy ? 14 : 16.5);
            this.description.color = new Color().fromHEX(pigment.SupplyCardFace.showDescriptionColor);
            this.description.string = model.description;
        }

        applySerifFont(this.status);
        this.status.string = blocked;
        this.status.node.active = !!blocked;
        placeCardText(this.status, 0, -155, 201, 20);
        setCardTextFont(this.status, cardStyle.statusSize, 13.5);
        this.status.color = new Color().fromHEX(pigment.SupplyCardFace.showStatusColor);

        return fullBleed ? 1 : 0.71;
    }
}
