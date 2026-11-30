import {
    _decorator,
    Animation,
    AnimationClip,
    Color,
    Component,
    EffectAsset,
    Graphics,
    instantiate,
    JsonAsset,
    Label,
    Mask,
    Material,
    Node,
    Prefab,
    ScrollView,
    Sprite,
    SpriteAtlas,
    SpriteFrame,
    Texture2D,
    UITransform,
    Vec2,
    Vec4,
} from 'cc';
import { CARD, CardDefinition, CardKind, titleColor, type CardRarity } from '../../core/content/CardCatalog';
import { PaperPanel } from '../primitives/PaperPanel';
import { ShapeGraphic } from '../primitives/ShapeGraphic';
import { SupplyCardFace } from './SupplyCardFace';
import {
    CARD_READING_START,
    CARD_RULES_START,
    cardReferenceViewModel,
    cardViewModel,
    type CardDisplayModel,
    type CardViewOptions,
} from './CardViewModel';
import type { CardDesignReference } from './CardDesignReference';
const { ccclass, property } = _decorator;
export function cardIllustration(atlas: SpriteAtlas | null, frames: readonly SpriteFrame[],
    kind: string, art: string, artIndex: number) {
    const painting = atlas?.getSpriteFrame(kind) ?? atlas?.getSpriteFrame(art) ?? null;
    return { painting, frame: painting ?? frames[artIndex] ?? frames[2] ?? null };
}
@ccclass('CardPresentation')
export class CardPresentation extends Component {
    @property(Label) costLabel: Label | null = null;
    @property(Label) costUnitLabel: Label | null = null;
    @property(Node) costBadge: Node | null = null;
    @property({ type: [Label] }) keywordLabels: Label[] = [];
    @property({ type: [Node] }) keywordPlates: Node[] = [];
    @property(Label) titleLabel: Label | null = null;
    @property(Label) descriptionLabel: Label | null = null;
    @property(Label) effectLabel: Label | null = null;
    @property(Label) typeLabel: Label | null = null;
    @property(Label) statusLabel: Label | null = null;
    @property(Label) weightLabel: Label | null = null;
    @property(Sprite) artwork: Sprite | null = null;
    @property(SpriteAtlas) labyrinthArt: SpriteAtlas | null = null;
    @property(SpriteAtlas) rarityAtlas: SpriteAtlas | null = null;
    @property(SpriteAtlas) cardStock: SpriteAtlas | null = null;
    @property(Texture2D) vellumMap: Texture2D | null = null;
    @property(EffectAsset) rulePaperEffect: EffectAsset | null = null;
    @property(EffectAsset) illustrationEffect: EffectAsset | null = null;
    @property(SpriteFrame) costSeal: SpriteFrame | null = null;
    @property(JsonAsset) labyrinthTheme: JsonAsset | null = null;
    private fieldFace = false;
    @property(Node) disabledOverlay: Node | null = null;
    @property(Node) visualRoot: Node | null = null;
    @property(Node) selectionOutline: Node | null = null;
    @property(PaperPanel) panel: PaperPanel | null = null;
    @property(JsonAsset) theme: JsonAsset | null = null;
    @property(Node) frontContent: Node | null = null;
    @property(Prefab) supplyFacePrefab: Prefab | null = null;
    private supplyFace: SupplyCardFace | null = null;
    private rarity?: CardRarity;
    private faceSurface?: { node: Node; paper: Sprite; trim: Sprite };
    private rulePaperMaterial: Material | null = null;
    private rulesStart = CARD_RULES_START;
    private illustrationMaterial: Material | null = null;
    private finishedArtFrame: SpriteFrame | null = null;
    @property(Node) detailsViewport: Node | null = null;
    @property(Label) detailsLabel: Label | null = null;
    @property({
        tooltip: 'Battle hand: emphasize cost, title and effect; full metadata stays in readers.',
    })
    compact = false;
    @property({
        type: [SpriteFrame],
        tooltip: '基础攻击、基础躲避、菜刀、强化躲避、修复、重击、挥砍、现金',
    })
    illustrations: SpriteFrame[] = [];
    @property(AnimationClip) drawClip: AnimationClip | null = null;
    @property(AnimationClip) playClip: AnimationClip | null = null;
    @property(Color) normalText = new Color(105, 83, 77, 255);
    @property(Color) blockedText = new Color(144, 73, 62, 255);
    cardId = '';
    kind: CardKind = 'attack';
    private impact: (() => void) | null = null;
    private complete: (() => void) | null = null;
    private blocked = '';
    private hovered = false;
    private selected = false;
    private rageReady = false;
    private caption = '';
    expanded = false;
    onLoad(): void {
        this.getComponent(Animation)?.on(Animation.EventType.FINISHED, this.finished, this);
        if (this.detailsViewport && this.detailsLabel) {
            this.detailsViewport.getComponent(Mask) ?? this.detailsViewport.addComponent(Mask);
            const scroll =
                this.detailsViewport.getComponent(ScrollView) ??
                this.detailsViewport.addComponent(ScrollView);
            scroll.content = this.detailsLabel.node;
            scroll.horizontal = false;
            scroll.vertical = true;
            scroll.elastic = false;
            this.detailsLabel.overflow = Label.Overflow.RESIZE_HEIGHT;
        }
        if (this.labyrinthArt && this.labyrinthTheme) this.layoutPaintedFace();
    }
    onDestroy(): void {
        this.getComponent(Animation)?.off(Animation.EventType.FINISHED, this.finished, this);
        this.finishedArtFrame?.off(SpriteFrame.EVENT_UV_UPDATED, this.updateIllustrationUV, this);
        this.illustrationMaterial?.destroy();
        this.rulePaperMaterial?.destroy();
    }
    configure(
        kind: CardKind,
        blocked = '',
        caption = '点击 / 拖动',
        id = '',
        definitions: Readonly<Record<string, CardDefinition>> = CARD,
        costUnit = '物资',
        options: CardViewOptions & { expandedHint?: string } = {}
    ): void {
        this.fieldFace = !!options.field;
        this.rageReady = !!options.rageReady;
        this.showModel(
            cardViewModel(definitions[kind], definitions, costUnit, options),
            blocked,
            caption,
            id,
            options.expandedHint
        );
    }
    configureReference(
        data: CardDesignReference,
        blocked = '',
        caption = '点击 / 拖动',
        id = ''
    ): void {
        this.fieldFace = false;
        this.rageReady = false;
        this.showModel(cardReferenceViewModel(data), blocked, caption, id);
    }
    private showModel(
        model: CardDisplayModel,
        blocked: string,
        caption: string,
        id: string,
        expandedHint?: string
    ): void {
        const material = this.labyrinthTheme?.json ?? this.theme?.json;
        this.showSurface(model.rarity);
        const supply = model.supplyWeight !== undefined;
        const expanded =
            expandedHint !== undefined && this.expanded && this.cardId === id && this.kind === model.id && !supply;
        if (supply && !this.supplyFace && this.supplyFacePrefab && this.visualRoot) {
            const node = instantiate(this.supplyFacePrefab);
            node.parent = this.visualRoot;
            const paper = this.panel!.getComponent(UITransform)!;
            const face = node.getComponent(UITransform)!;
            node.setScale(paper.width / face.width, paper.height / face.height, 1);
            this.supplyFace = node.getComponent(SupplyCardFace)!;
            if (this.illustrationEffect) {
                const picture = this.supplyFace.picture.node;
                const backing = picture.getComponent(PaperPanel);
                if (backing) backing.enabled = false;
                const graphic = picture.getComponent(Graphics);
                if (graphic) graphic.enabled = false;
                this.inkShadow(this.supplyFace.nameLabel, 128);
                this.inkShadow(this.supplyFace.valueLabel);
            }
        }
        if (this.supplyFace) this.supplyFace.node.active = supply;
        const separateFace = !!this.supplyFace?.node.active;
        const footer = this.visualRoot?.getChildByName('FooterRule');
        if (footer) footer.active = !separateFace;
        if (this.titleLabel) this.titleLabel.node.active = !separateFace;
        if (this.statusLabel) this.statusLabel.node.active = !separateFace;
        this.kind = model.id;
        this.cardId = id;
        this.blocked = blocked;
        this.caption =
            model.longDescription && caption === '点击 / 拖动' ? '长按查看说明' : caption;
        this.rulesStart = CARD_RULES_START;
        this.setExpanded(expanded, expandedHint);
        if (this.detailsLabel) this.detailsLabel.string = model.fullDescription;
        if (this.costLabel) this.costLabel.string = model.cost;
        if (this.costUnitLabel) this.costUnitLabel.string = model.costUnit;
        if (this.costBadge) this.costBadge.active = model.showCost;
        if (this.titleLabel) {
            this.titleLabel.string = model.displayTitle;
            this.titleLabel.color = new Color().fromHEX(material?.colors.ink ?? '#454238');
        }
        if (this.typeLabel) {
            this.typeLabel.string = model.tag;
            this.typeLabel.color = new Color().fromHEX(
                material?.card.typeText ?? titleColor(model.accent)
            );
        }
        if (this.effectLabel) {
            this.effectLabel.string = model.effect;
            const faceHeight = this.panel?.getComponent(UITransform)?.height;
            if (this.rulePaperMaterial && faceHeight)
                this.effectLabel.node.setPosition(0, -faceHeight * (model.description ? .183 : .242));
        }
        if (this.descriptionLabel) {
            this.descriptionLabel.string = this.effectLabel
                ? model.description
                : model.effect + (model.description ? '\n' + model.description : '');
            this.descriptionLabel.overflow = Label.Overflow.SHRINK;
        }
        if (this.statusLabel) this.statusLabel.color = blocked ? this.blockedText : this.normalText;
        if (this.weightLabel) this.weightLabel.string = model.weight;
        const { frame, painting } = cardIllustration(this.labyrinthArt, this.illustrations,
            model.artKey ?? model.id, model.art, model.artIndex);
        if (this.artwork) {
            this.artwork.spriteFrame = frame;
            if (this.illustrationEffect)
                this.artwork.color = blocked ? new Color(167, 154, 165) : Color.WHITE;
        }
        const keywords = model.keywords.filter((word) => {
            if (word === '本场临时') return this.compact;
            if (word === '拳流派' || word === '连击') return this.compact || model.tag.indexOf(word) < 0;
            return !this.compact && !this.labyrinthTheme ||
                word === '可作为合成材料' || word === '已有搭配 · 缺此材料';
        });
        this.showKeywords(keywords);
        if (separateFace) {
            const face = this.supplyFace!;
            this.rulesStart = face.show(model, this.artwork?.spriteFrame ?? null, blocked);
            if (this.labyrinthTheme) {
                face.description.color = this.normalText;
                face.valueLabel.color = new Color().fromHEX(material.card.typeText);
                if (this.rulePaperMaterial) face.status.color = this.blockedText;
            }
        }
        this.finishIllustration(separateFace ? this.supplyFace!.illustration : this.artwork, painting);
        if (this.typeLabel) this.typeLabel.node.active = !separateFace && !this.compact;
        if (this.weightLabel) this.weightLabel.node.active = !this.compact && !!model.weight;
        if (this.disabledOverlay) this.disabledOverlay.active = !!blocked && !this.illustrationEffect;
        this.updateRulePaper();
        this.applyAppearance();
    }
    private finishIllustration(sprite: Sprite | null, painting: SpriteFrame | null): void {
        if (!sprite || !this.illustrationEffect) return;
        // Paintings fill rectangular atlas tiles. The separate item sprites retain their own silhouette.
        if (painting && !this.illustrationMaterial) {
            this.illustrationMaterial = new Material();
            this.illustrationMaterial.initialize({ effectAsset: this.illustrationEffect });
        }
        const material = painting ? this.illustrationMaterial : null;
        if (sprite.customMaterial !== material) sprite.customMaterial = material;
        if (this.finishedArtFrame === painting) return;
        this.finishedArtFrame?.off(SpriteFrame.EVENT_UV_UPDATED, this.updateIllustrationUV, this);
        this.finishedArtFrame = painting;
        this.finishedArtFrame?.on(SpriteFrame.EVENT_UV_UPDATED, this.updateIllustrationUV, this);
        this.updateIllustrationUV();
    }
    private updateIllustrationUV(): void {
        const uv = this.finishedArtFrame?.uv;
        const material = this.illustrationMaterial;
        if (!material || !uv?.length) return;
        const [originU, originV, rightU, rightV, upU, upV] = uv;
        // Project onto the sprite quad's axes, including rotated or repacked atlas entries.
        const toLocal = (u: number, v: number) => {
            const x = u - originU, y = v - originV;
            const lengthSquared = x * x + y * y || 1;
            return new Vec4(
                x / lengthSquared,
                y / lengthSquared,
                -(originU * x + originV * y) / lengthSquared,
                0
            );
        };
        material.setProperty('atlasToX', toLocal(rightU, rightV));
        material.setProperty('atlasToY', toLocal(upU, upV));
    }
    private showSurface(rarity?: CardRarity): void {
        const panel = this.panel;
        if (!panel || (this.faceSurface?.node.active && this.rarity === rarity)) return;
        const trim = rarity ? this.rarityAtlas?.getSpriteFrame(rarity) : null;
        const stock = this.cardStock?.getSpriteFrame((trim && rarity) || 'neutral');
        const paper = stock ?? (trim ? this.rarityAtlas?.getSpriteFrame(`${rarity}-paper`) : null);
        this.rarity = trim && paper ? rarity : undefined;
        if (paper && !this.faceSurface) {
            const node = new Node('CardSurface');
            node.layer = panel.node.layer;
            panel.node.parent!.addChild(node);
            node.setSiblingIndex(panel.node.getSiblingIndex() + 1);
            const size = panel.getComponent(UITransform)!;
            const { x, y, z } = panel.node.position;
            node.setPosition(x, y + size.height * 14 / 340, z);
            // The frame is registered around a 224 × 340 face without resizing its content.
            const addLayer = (name: string) => {
                const layer = new Node(name);
                layer.layer = node.layer;
                node.addChild(layer);
                const bounds = layer.addComponent(UITransform);
                const sprite = layer.addComponent(Sprite);
                sprite.sizeMode = Sprite.SizeMode.CUSTOM;
                bounds.setContentSize(size.width * 256 / 224, size.height * 400 / 340);
                return sprite;
            };
            this.faceSurface = { node, paper: addLayer('Paper'), trim: addLayer('Trim') };
        }
        if (this.faceSurface) {
            this.faceSurface.paper.spriteFrame = paper ?? null;
            if (stock && this.rulePaperEffect && this.labyrinthTheme?.json.card.rules) {
                if (!this.rulePaperMaterial) {
                    this.rulePaperMaterial = new Material();
                    this.rulePaperMaterial.initialize({
                        effectAsset: this.rulePaperEffect,
                        defines: { USE_PAINTED_VELLUM: !!this.vellumMap },
                    });
                    if (this.vellumMap)
                        this.rulePaperMaterial.setProperty('vellumMap', this.vellumMap);
                }
                if (this.faceSurface.paper.customMaterial !== this.rulePaperMaterial)
                    this.faceSurface.paper.customMaterial = this.rulePaperMaterial;
            }
            this.faceSurface.trim.spriteFrame = this.rarity ? trim ?? null : null;
            this.faceSurface.trim.node.active = !!this.rarity;
            this.faceSurface.node.active = !!paper;
        }
        panel.node.active = !this.rarity;
    }
    private updateRulePaper(): void {
        if (!this.rulePaperMaterial) return;
        const tone = new Color().fromHEX(this.labyrinthTheme!.json.card.rules.paper);
        const start = this.expanded ? CARD_READING_START : this.rulesStart;
        // The face starts 11% down the atlas tile and spans 85% of its height.
        const join = start === 1 ? 1 : .11 + .85 * start;
        this.rulePaperMaterial.setProperty('rulePaper', new Vec4(tone.r / 255, tone.g / 255, tone.b / 255, join));
    }
    private layoutPaintedFace(): void {
        const panel = this.panel, size = panel?.getComponent(UITransform);
        const material = this.labyrinthTheme!.json;
        const palette = material.colors;
        if (!panel || !size) return;
        panel.metalTrim = true;
        panel.lineWidth = 1.2;
        panel.corner = 8;
        panel.innerLine = new Color().fromHEX('#62506a');
        const place = (node: Node | undefined, x: number, y: number, w: number, h: number) => {
            node?.setPosition(x, y, 0);
            node?.getComponent(UITransform)?.setContentSize(w, h);
        };
        const w = size.width, h = size.height;
        if (this.artwork) {
            this.artwork.sizeMode = Sprite.SizeMode.CUSTOM;
            place(this.artwork.node, 0, h * .107, w - 16, h * .414);
            place(this.disabledOverlay ?? undefined, 0, h * .107, w - 16, h * .414);
        }
        const titleRule = this.frontContent?.getChildByName('TitleRule') ?? undefined;
        if (titleRule) titleRule.active = this.compact;
        place(titleRule, -w * .345, h * .332, w * .12, .8);
        const footer = this.visualRoot?.getChildByName('FooterRule') ?? undefined;
        place(footer, 0, -h * .406, w - 22, 1);
        place(this.effectLabel?.node, 0, -h * .183, w - 23, h * .134);
        place(this.descriptionLabel?.node, 0, -h * .322, w - 24, h * .14);
        const rules = this.rulePaperEffect && this.cardStock ? material.card.rules : undefined;
        const lightText = material.card.stockText ?? palette.muted;
        this.normalText = new Color().fromHEX(rules?.muted ?? lightText);
        this.blockedText = new Color().fromHEX(rules?.danger ?? palette.danger);
        for (const label of [this.descriptionLabel, this.weightLabel])
            if (label) label.color = this.normalText;
        if (this.effectLabel) this.effectLabel.color = new Color().fromHEX(rules?.ink ?? '#ead3b5');
        if (this.detailsLabel) this.detailsLabel.color = new Color().fromHEX(rules?.ink ?? lightText);
        if (this.costUnitLabel) this.costUnitLabel.color = new Color().fromHEX(lightText);
        this.inkShadow(this.titleLabel, 128);
        if (rules) {
            const line = footer?.getComponent(ShapeGraphic);
            if (line) {
                line.fill = new Color(72, 51, 47, 83);
                line.redraw();
            }
        } else {
            this.inkShadow(this.effectLabel);
            this.inkShadow(this.descriptionLabel, 136);
        }
        this.layoutCostSeal(w);
    }
    private inkShadow(label: Label | null, opacity = 188): void {
        if (!label) return;
        label.shadowColor = new Color(28, 21, 27, opacity);
        label.shadowOffset = new Vec2(0, -1);
        label.shadowBlur = 1;
        label.enableShadow = true;
    }
    private layoutCostSeal(faceWidth: number): void {
        const badge = this.costBadge;
        const plate = badge?.getComponent(PaperPanel);
        const bounds = badge?.getComponent(UITransform);
        if (!badge || !plate || !bounds || !this.costSeal) return;
        const diameter = bounds.height;
        badge.setPosition(faceWidth / 2 - faceWidth * .041 - diameter / 2, badge.position.y);
        bounds.setContentSize(diameter, diameter);
        const seal = new Node('CostSeal');
        seal.layer = badge.layer;
        badge.addChild(seal);
        seal.setSiblingIndex(0);
        seal.addComponent(UITransform);
        const sprite = seal.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        sprite.spriteFrame = this.costSeal;
        sprite.color = new Color(255, 224, 181);
        plate.artwork = sprite;
        plate.redraw();

        const placeLabel = (label: Label | null, y: number, height: number, maxSize: number) => {
            if (!label) return;
            label.node.setPosition(0, y * diameter);
            label.node.getComponent(UITransform)!.setContentSize(.72 * diameter, height * diameter);
            label.fontSize = Math.min(label.fontSize, Math.round(maxSize * diameter));
            label.lineHeight = Math.min(label.lineHeight, Math.round(height * diameter));
            label.overflow = Label.Overflow.SHRINK;
            this.inkShadow(label);
        };
        placeLabel(this.costLabel, .114, .54, .52);
        placeLabel(this.costUnitLabel, -.203, .25, .24);
        if (this.costUnitLabel) this.costUnitLabel.color = new Color(250, 232, 210);
        const title = this.titleLabel?.node.getComponent(UITransform);
        if (title) {
            const left = title.node.position.x - title.width / 2;
            const safeWidth = badge.position.x - diameter / 2 - 4 - left;
            if (safeWidth > 0 && safeWidth < title.width) {
                title.width = safeWidth;
                title.node.setPosition(left + safeWidth / 2, title.node.position.y);
            }
        }
    }
    private showKeywords(keywords: string[]): void {
        const shown =
            keywords.length > 3 ? [keywords[0], keywords[1], `+${keywords.length - 2}`] : keywords;
        const size = this.visualRoot?.getComponent(UITransform)?.contentSize;
        const scale = size ? Math.min(size.width / 224, size.height / 340) : 1;
        const widths = shown.map((text) => Math.max(26, text.length * 11 + 12));
        const total =
            widths.reduce((sum, width) => sum + width, 0) + Math.max(0, widths.length - 1) * 6;
        let left = -total / 2;
        this.keywordLabels.forEach((label, index) => {
            const plate = this.keywordPlates[index];
            if (plate) plate.active = index < shown.length;
            if (index >= shown.length) return;
            label.string = shown[index];
            if (plate) {
                plate.getComponent(UITransform)!.width = widths[index] * scale;
                plate.setPosition((left + widths[index] / 2) * scale, -24 * scale);
                label.node.getComponent(UITransform)!.width = (widths[index] - 6) * scale;
            }
            left += widths[index] + 6;
        });
    }
    setHovered(value: boolean): void {
        if (this.hovered !== value) {
            this.hovered = value;
            this.applyAppearance();
        }
    }
    setSelected(value: boolean): void {
        if (this.selected !== value) {
            this.selected = value;
            this.applyAppearance();
        }
    }
    setExpanded(value: boolean, expandedHint = '点击收起说明'): void {
        const changed = this.expanded !== value;
        this.expanded = value;
        const supply = !!this.supplyFace?.node.active;
        if (this.frontContent) this.frontContent.active = !supply && !value;
        if (this.detailsViewport) this.detailsViewport.active = !supply && value;
        if (changed && value && !supply && this.detailsLabel && this.detailsViewport) {
            this.detailsViewport.getComponent(ScrollView)?.stopAutoScroll();
            this.detailsLabel.node.setPosition(
                0,
                this.detailsViewport.getComponent(UITransform)!.height / 2
            );
        }
        if (this.statusLabel)
            this.statusLabel.string = this.blocked || (value ? expandedHint : this.caption);
        if (changed) {
            this.updateRulePaper();
            this.node.emit('card-expanded', value);
        }
    }
    inspect(): object {
        return {
            kind: this.kind,
            rarity: this.rarity,
            rarityFrame: this.faceSurface?.trim.spriteFrame?.name,
            paper: this.faceSurface?.paper.spriteFrame?.name,
            paperTint: this.faceSurface?.paper.color.toHEX(),
            hovered: this.hovered,
            selected: this.selected,
            blocked: this.blocked,
            expanded: this.expanded,
            title: this.titleLabel?.string,
            cost: this.costLabel?.string,
            costUnit: this.costUnitLabel?.string,
            costVisible: this.costBadge?.active,
            keywords: this.keywordLabels
                .filter((label) => label.node.parent?.active)
                .map((label) => label.string),
            effect: this.effectLabel?.string,
            weight: this.supplyFace?.node.active ? this.supplyFace.weight.string : this.weightLabel?.string,
            illustration: this.artwork?.spriteFrame?.name,
            fullDescription: this.detailsLabel?.string,
            detailsHeight: this.detailsLabel?.node.getComponent(UITransform)?.height,
            detailY: this.detailsLabel?.node.position.y,
            visualY: this.visualRoot?.position.y,
            visualScale: this.visualRoot?.scale.x,
            readableFont: this.detailsLabel
                ? this.detailsLabel.actualFontSize * this.detailsLabel.node.worldScale.x
                : 0,
            titleFontSize: this.titleLabel?.actualFontSize,
            costFontSize: this.costLabel?.actualFontSize,
            effectFontSize: this.effectLabel?.actualFontSize,
            compact: this.compact,
        };
    }
    private applyAppearance(): void {
        const material = (this.labyrinthTheme ?? this.theme)?.json;
        const colors = material?.colors;
        const selected = this.selected && !this.blocked;
        let paperTint: Color | undefined;
        if (this.faceSurface?.node.active && colors) {
            const tone = material.card?.stock ?? colors.paper;
            const base = new Color().fromHEX(tone);
            const light = this.blocked ? 0 : selected ? 0.045 : this.hovered ? 0.023 : 0;
            paperTint = Color.lerp(new Color(), base, Color.WHITE, light);
            this.faceSurface.paper.color = paperTint;
            if (this.vellumMap) this.rulePaperMaterial?.setProperty('vellumLift', light);
            const picture = this.supplyFace?.node.active ? this.supplyFace.picture.getComponent(PaperPanel) : null;
            if (picture?.enabled) {
                picture.fill = Color.lerp(new Color(), base, Color.BLACK, 0.40);
                picture.line = Color.lerp(new Color(), base, Color.WHITE, 0.18);
                picture.redraw();
            }
        }
        if (this.panel?.node.active) {
            if (this.labyrinthTheme) {
                this.panel.fill = paperTint ?? new Color().fromHEX(selected ? colors.paperSelected : colors.paper);
                this.panel.line = new Color().fromHEX(this.rageReady ? '#b44f45' : this.selected || this.hovered ? colors.ochre : colors.line);
                this.panel.fieldStock = false;
                this.panel.redraw();
            } else {
            this.panel.fill = new Color().fromHEX(
                this.selected && !this.blocked
                    ? this.fieldFace
                        ? '#C9DECA'
                        : (colors?.paperSelected ?? '#ece0ca')
                    : this.fieldFace
                      ? '#D8D3C0'
                      : (colors?.paper ?? '#f2eadb')
            );
            this.panel.line = new Color().fromHEX(
                this.rageReady
                    ? '#b44f45'
                    : this.blocked
                      ? (colors?.lineSoft ?? '#b3a68e')
                      : this.hovered
                      ? (colors?.ochre ?? '#bb9b6d')
                      : this.fieldFace
                        ? '#333941'
                        : (colors?.line ?? '#6f6757')
            );
            this.panel.fieldStock = this.fieldFace;
            this.panel.redraw();
            }
        }
        if (this.costLabel)
            this.costLabel.color = new Color().fromHEX(
                this.blocked || this.rageReady ? (colors?.danger ?? '#9a6455') : (colors?.ink ?? '#454238')
            );
        if (this.selectionOutline) this.selectionOutline.active = !this.labyrinthTheme && this.selected && !this.blocked;
    }
    playDraw(reduced: boolean): void {
        if (!reduced && this.drawClip) this.play(this.drawClip);
    }
    playAction(impact: () => void, complete: () => void, reduced: boolean): void {
        if (reduced || !this.playClip) {
            impact();
            complete();
            return;
        }
        this.impact = impact;
        this.complete = complete;
        this.play(this.playClip);
    }
    private play(clip: AnimationClip): void {
        const a = this.getComponent(Animation) ?? this.addComponent(Animation);
        if (!a.getState(clip.name)) a.addClip(clip);
        a.play(clip.name);
    }
    notifyImpact(): void {
        const callback = this.impact;
        this.impact = null;
        callback?.();
    }
    private finished(): void {
        if (!this.complete) return;
        this.notifyImpact();
        const callback = this.complete;
        this.complete = null;
        callback();
    }
}
