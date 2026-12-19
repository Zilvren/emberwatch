import { pigment, inkColor, cardLayout as layout, cardStyle, curtainStyle } from '../Palette';
import artworkData from '../../core/content/artwork.json';
import { applySerifFont, CARD_NUMERAL_FONT, getAtlasSprites, type CardAtlasSprites } from './CardFaceAssets';
import { curtainModel } from './CurtainModel';
import { curtainMaterial, curtainSprite } from './CurtainVisual';
import { suitIllustration } from './SuitArt';
import { suitMarkLayout, type SuitFaceContext, type SuitMark } from './SuitFace';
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
    Tween,
    tween,
    UIOpacity,
    UITransform,
    Vec2,
    Vec3,
    Vec4,
} from 'cc';
import { CARD, CardDefinition, CardKind, titleColor, type CardConditionState, type CardRarity } from '../../core/content/CardCatalog';
import { PaperPanel } from '../primitives/PaperPanel';
import { SupplyCardFace } from './SupplyCardFace';
import {
    CARD_ART_ALIASES,
    CARD_READING_START,
    CARD_RULES_START,
    cardReferenceViewModel,
    cardViewModel,
    type CardDisplayModel,
    type CardTooltipEntry,
    type CardViewOptions,
} from './CardViewModel';
import { dispatchCardTooltip } from '../ui/UIEvents';
import type { CardDesignReference } from './CardDesignReference';
import { phrases } from '../../core/content/GameText';
const say = phrases('CardPresentation');
const { ccclass, property } = _decorator;

const RARITY_LABEL_INK: Record<CardRarity, string> = {
    common: pigment.CardPresentation.common,
    rare: pigment.CardPresentation.rare,
    scarce: pigment.CardPresentation.scarce,
};

function atlasFrameNameForRarity(rarity?: CardRarity): string {
    if (rarity === 'scarce') return 'legendary';
    return rarity ?? 'common';
}

export function cardIllustration(
    atlas: SpriteAtlas | null,
    frames: readonly SpriteFrame[],
    kind: string,
    art: string,
    artIndex: number,
    craftAtlas: SpriteAtlas | null = null
) {
    const suitPainting = suitIllustration(kind);
    if (suitPainting) return { painting: suitPainting, cutout: null, frame: suitPainting };
    const resolvedKey = CARD_ART_ALIASES[kind] ?? kind;
    const exactPainting = atlas?.getSpriteFrame(resolvedKey) ?? null;
    if (exactPainting) return { painting: exactPainting, cutout: null, frame: exactPainting };
    const craftCutout = craftAtlas?.getSpriteFrame(resolvedKey) ?? null;
    if (craftCutout) return { painting: null, cutout: craftCutout, frame: craftCutout };
    const fallbackPainting = atlas?.getSpriteFrame(art) ?? null;
    return { painting: fallbackPainting, cutout: null, frame: fallbackPainting ?? frames[artIndex] ?? frames[2] ?? null };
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
    @property(SpriteAtlas) craftArt: SpriteAtlas | null = null;
    @property(SpriteAtlas) rarityAtlas: SpriteAtlas | null = null;
    @property(Texture2D) curtainTexture: Texture2D | null = null;
    @property(EffectAsset) curtainEffect: EffectAsset | null = null;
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
    private supplyBadgeHost: Node | null = null;
    private sideTabNode: Node | null = null;
    private sideTabSprite: Sprite | null = null;
    private sideTabShadow: Sprite | null = null;
    private sideTabLabel: Label | null = null;
    private titleDividerNode: Node | null = null;
    private titleDividerSprite: Sprite | null = null;
    private conditionGemNode: Node | null = null;
    private conditionGemSprite: Sprite | null = null;
    private conditionGemOpacity: UIOpacity | null = null;
    private readyGlowNode: Node | null = null;
    private readyGlowSprite: Sprite | null = null;
    private readyGlowOpacity: UIOpacity | null = null;
    private conditionState: CardConditionState = 'none';
    private conditionReduced = false;
    private conditionCardKey = '';
    private costSealSprite: Sprite | null = null;
    private rarity?: CardRarity;
    private faceSurface?: { node: Node; trimNode: Node; paper: Sprite; trim: Sprite };
    private rulePaperMaterial: Material | null = null;
    private rulesStart = CARD_RULES_START;
    private illustrationMaterial: Material | null = null;
    private finishedArtFrame: SpriteFrame | null = null;
    private finishedArtSprite: Sprite | null = null;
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
    @property(Color) normalText = inkColor(pigment.CardPresentation.normalText);
    @property(Color) blockedText = inkColor(pigment.CardPresentation.blockedText);
    cardId = '';
    kind: CardKind = 'attack';
    private impact: (() => void) | null = null;
    private complete: (() => void) | null = null;
    private blocked = '';
    private hovered = false;
    private selected = false;
    private rageReady = false;
    private caption = '';
    private tooltipEntries: readonly CardTooltipEntry[] = [];
    private tooltipShown = false;
    private suitMark?: SuitMark;
    private docked = false;
    private visibleStrip = 224;
    expanded = false;

    get tooltips(): readonly CardTooltipEntry[] {
        return this.tooltipEntries;
    }

    get tooltipAnchor(): Node {
        return this.visualRoot ?? this.node;
    }

    emitTooltip(active: boolean, reduced = this.conditionReduced): void {
        const show = active && !this.expanded && this.tooltipEntries.length > 0;
        if (!show && !this.tooltipShown) return;
        this.tooltipShown = show;
        dispatchCardTooltip(this.node, {
            anchor: this.tooltipAnchor,
            entries: show ? this.tooltipEntries : [],
            reduced,
            active: show,
        });
    }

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

    onDisable(): void {
        this.emitTooltip(false);
        this.stopConditionGemTweens();
    }

    onDestroy(): void {
        this.emitTooltip(false);
        this.stopConditionGemTweens();
        this.getComponent(Animation)?.off(Animation.EventType.FINISHED, this.finished, this);
        this.finishedArtFrame?.off(SpriteFrame.EVENT_UV_UPDATED, this.updateIllustrationUV, this);
        this.illustrationMaterial?.destroy();
        this.rulePaperMaterial?.destroy();
    }

    configure(
        kind: CardKind,
        blocked = '',
        caption = say('interact'),
        id = '',
        definitions: Readonly<Record<string, CardDefinition>> = CARD,
        costUnit = say('supply'),
        options: CardViewOptions & { expandedHint?: string; reduced?: boolean } = {}
    ): void {
        this.fieldFace = !!options.field;
        this.rageReady = !!options.rageReady;
        this.conditionReduced = !!options.reduced;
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
        caption = say('interact'),
        id = ''
    ): void {
        this.fieldFace = false;
        this.rageReady = false;
        this.conditionReduced = false;
        this.showModel(cardReferenceViewModel(data), blocked, caption, id);
    }

    /** Changing the aimed enemy must not restart hand motion or the ready-gem animation. */
    previewSuitTarget(definitions: Readonly<Record<string, CardDefinition>>, suit: SuitFaceContext): void {
        if (!this.suitMark) return;
        const model = cardViewModel(definitions[this.kind], definitions, '体力', { suit });
        if (this.effectLabel) this.effectLabel.string = model.effect;
        if (this.descriptionLabel) this.descriptionLabel.string = model.description;
        if (this.detailsLabel) this.detailsLabel.string = model.fullDescription;
        this.tooltipEntries = model.tooltips;
        if (this.tooltipShown) this.emitTooltip(true, this.conditionReduced);
    }

    private showModel(
        model: CardDisplayModel,
        blocked: string,
        caption: string,
        id: string,
        expandedHint?: string
    ): void {
        const material = this.labyrinthTheme?.json ?? this.theme?.json;
        const painted = !!(this.labyrinthArt && this.labyrinthTheme);
        this.showSurface(model.rarity);
        const supply = model.supplyWeight !== undefined;
        const expanded =
            expandedHint !== undefined && this.expanded && this.cardId === id && this.kind === model.id && !supply;

        if (supply && !this.supplyFace && this.supplyFacePrefab && this.visualRoot) {
            const node = instantiate(this.supplyFacePrefab);
            node.parent = this.visualRoot;
            const paper = this.panel!.getComponent(UITransform)!;
            const face = node.getComponent(UITransform)!;
            const sx = paper.width / face.width;
            const sy = paper.height / face.height;
            node.setScale(sx, sy, 1);
            this.supplyFace = node.getComponent(SupplyCardFace)!;
            if (this.illustrationEffect) {
                const picture = this.supplyFace.picture.node;
                const backing = picture.getComponent(PaperPanel);
                if (backing) backing.enabled = false;
                const graphic = picture.getComponent(Graphics);
                if (graphic) graphic.enabled = false;
                this.inkShadow(this.supplyFace.nameLabel, 220);
                this.inkShadow(this.supplyFace.valueLabel, 195);
            }
            if (painted && this.supplyFace.weightMark) {
                const host = new Node('SupplyBadgeHost');
                host.layer = this.visualRoot.layer;
                this.visualRoot.addChild(host);
                host.setScale(sx, sy, 1);
                this.supplyFace.weightMark.parent = host;
                this.supplyBadgeHost = host;
            }
            this.syncLayerOrder();
        }
        if (this.supplyFace) this.supplyFace.node.active = supply;
        if (this.supplyBadgeHost) this.supplyBadgeHost.active = supply;

        const separateFace = !!this.supplyFace?.node.active;
        const footer = this.visualRoot?.getChildByName('FooterRule');
        if (footer) footer.active = !separateFace && !painted;
        if (this.titleLabel) this.titleLabel.node.active = !separateFace;
        if (this.statusLabel) this.statusLabel.node.active = !separateFace;

        this.kind = model.id;
        this.cardId = id;
        this.blocked = blocked;
        this.tooltipEntries = model.tooltips;
        this.caption =
            painted && caption === say('interact')
                ? ''
                : caption;
        this.rulesStart = painted ? 0.71 : CARD_RULES_START;
        this.setExpanded(expanded, expandedHint);

        if (this.detailsLabel) this.detailsLabel.string = model.fullDescription;
        if (this.costLabel) this.costLabel.string = model.cost;
        if (this.costUnitLabel) this.costUnitLabel.string = model.costUnit;
        if (this.costBadge) this.costBadge.active = model.showCost;

        const effectiveRarity: CardRarity = model.rarity ?? 'common';
        if (this.titleLabel) {
            this.titleLabel.string = model.displayTitle;
            this.titleLabel.color = new Color().fromHEX(painted ? pigment.CardPresentation.title : (material?.colors.ink ?? '#454238'));
        }
        if (this.typeLabel) {
            this.typeLabel.string = painted ? model.plaqueLabel : model.tag;
            this.typeLabel.color = new Color().fromHEX(
                painted ? RARITY_LABEL_INK[effectiveRarity] : (material?.card.typeText ?? titleColor(model.accent))
            );
        }
        if (this.effectLabel) {
            this.effectLabel.string = model.effect;
            const faceSize = this.panel?.getComponent(UITransform);
            if (painted && faceSize) {
                if (model.suitMark || this.suitMark) {
                    this.effectLabel.enableWrapText = !model.suitMark;
                    this.effectLabel.fontSize = this.compact && !model.suitMark ? cardStyle.compactBody : cardStyle.bodySize;
                }
                const w = faceSize.width, h = faceSize.height;
                this.effectLabel.node.setPosition(0, -h * ((model.description ? 0.322 : 0.354) + layout.effectOffset / 340));
                this.effectLabel.node.getComponent(UITransform)?.setContentSize(
                    w - cardStyle.padding * 2,
                    h * (model.description ? 0.085 : 0.140)
                );
            } else if (this.rulePaperMaterial && faceSize) {
                this.effectLabel.node.setPosition(0, -faceSize.height * (model.description ? 0.183 : 0.242));
            }
        }
        if (this.descriptionLabel) {
            this.descriptionLabel.string = this.effectLabel
                ? model.description
                : model.effect + (model.description ? '\n' + model.description : '');
            this.descriptionLabel.overflow = Label.Overflow.SHRINK;
            if (painted) {
                if (model.suitMark || this.suitMark) {
                    this.descriptionLabel.enableWrapText = !model.suitMark;
                    this.descriptionLabel.fontSize = this.compact && !model.suitMark ? cardStyle.compactDescription : cardStyle.descriptionSize;
                }
                // Combat secondary rules lines ("施加 2 蚀血", "下回合少抽 1 张") share readable warm-ivory ink with primary effect!
                this.descriptionLabel.color = new Color().fromHEX(supply ? pigment.CardPresentation.supplyDescription : pigment.CardPresentation.description);
            }
        }
        if (this.statusLabel) this.statusLabel.color = blocked ? this.blockedText : this.normalText;
        if (this.weightLabel) this.weightLabel.string = model.weight;

        const { frame, painting, cutout } = cardIllustration(
            this.labyrinthArt,
            this.illustrations,
            model.artKey ?? model.id,
            model.art,
            model.artIndex,
            this.craftArt
        );
        if (this.artwork) {
            this.artwork.spriteFrame = frame;
            if (painted && this.panel) {
                const faceBounds = this.panel.getComponent(UITransform);
                if (faceBounds) {
                    const fw = faceBounds.width, fh = faceBounds.height;
                    if (cutout) {
                        const sz = Math.round(fw * 0.64);
                        this.artwork.node.setPosition(fw * (14 / 224), fh * ((46 - layout.artOffset) / 340), 0);
                        this.artwork.node.getComponent(UITransform)?.setContentSize(sz, sz);
                    } else {
                        this.artwork.node.setPosition(0, fh * ((53 - layout.artOffset) / 340), 0);
                        this.artwork.node.getComponent(UITransform)?.setContentSize(fw - 6, fh * (layout.artHeight / 340));
                    }
                }
            }
            if (this.illustrationEffect)
                this.artwork.color = blocked ? inkColor(pigment.CardPresentation.showModelArtworkColor) : Color.WHITE;
        }

        const keywords = model.keywords.filter((word, index) => {
            const id = model.keywordIds[index];
            if (id === 'temporary') return this.compact;
            if (id === 'fist' || id === 'combo') return this.compact || model.tag.indexOf(word) < 0;
            return !this.compact && !this.labyrinthTheme ||
                id === 'synthesis' || id === 'synthesis-needed';
        });
        if (this.suitMark && !model.suitMark) {
            for (const label of this.keywordLabels) {
                label.fontFamily = 'Microsoft YaHei';
                label.enableWrapText = true;
            }
        }
        this.suitMark = model.suitMark;
        if (this.suitMark) this.showSuitMarks(this.suitMark);
        else this.showKeywords(keywords);

        const sprites = painted ? getAtlasSprites(this.rarityAtlas) : null;
        const faceSize = this.panel?.getComponent(UITransform);
        if (this.sideTabNode && this.sideTabSprite && this.sideTabShadow) {
            const showTab = !!(painted && this.curtainTexture && this.curtainEffect && !this.expanded);
            this.sideTabNode.active = showTab;
            if (this.curtainTexture && this.curtainEffect && faceSize) {
                const w = faceSize.width, h = faceSize.height;
                const tabW = w * (layout.curtainWidth / 224);
                const tabH = h * (layout.curtainHeight / 340);
                const appearance = curtainModel(artworkData, curtainStyle, model.frameType, effectiveRarity);
                this.sideTabSprite.spriteFrame = curtainSprite(this.curtainTexture, appearance.fabric);
                const material = curtainMaterial(this.curtainEffect, appearance.brightness);
                if (this.sideTabSprite.customMaterial !== material) this.sideTabSprite.customMaterial = material;
                this.sideTabShadow.spriteFrame = curtainSprite(this.curtainTexture, appearance.shadow);
                this.sideTabShadow.color = new Color(255, 255, 255, Math.round(appearance.shadowOpacity * 255));
                this.sideTabShadow.node.active = appearance.shadowOpacity > 0;
                this.sideTabNode.setPosition(w * ((layout.badgeX - 112) / 224), h * ((170 - layout.badgeY - layout.curtainDrop) / 340), 0);
                this.sideTabNode.getComponent(UITransform)?.setContentSize(tabW, tabH);
                for (const sprite of [this.sideTabShadow, this.sideTabSprite]) {
                    sprite.node.getComponent(UITransform)!.setContentSize(tabW * appearance.widthScale, tabH * appearance.heightScale);
                }
                this.sideTabShadow.node.setPosition(appearance.shadowX * w / 224, -appearance.shadowY * h / 340);
                if (this.sideTabLabel) {
                    this.sideTabLabel.node.active = false;
                }
            }
        }
        if (this.titleDividerNode && this.titleDividerSprite) {
            const showDivider = !!(sprites && !this.expanded);
            this.titleDividerNode.active = showDivider;
            if (sprites) this.titleDividerSprite.spriteFrame = sprites.titleDivider;
        }
        const cardKey = id || model.id;
        const previousCondition = this.conditionCardKey === cardKey ? this.conditionState : 'none';
        this.conditionCardKey = cardKey;
        this.conditionState = separateFace ? 'none' : model.conditionState;
        this.updateConditionGem(sprites, previousCondition, !!blocked);
        if (separateFace) {
            const face = this.supplyFace!;
            this.rulesStart = face.show(
                model,
                this.artwork?.spriteFrame ?? null,
                blocked,
                sprites?.weightRing ?? null,
                !!painting
            );
            if (this.labyrinthTheme) {
                face.description.color = this.normalText;
                face.valueLabel.color = new Color().fromHEX(material?.card.rules?.ink ?? '#e2dad0');
                if (this.rulePaperMaterial) face.status.color = this.blockedText;
            }
        }
        this.finishIllustration(separateFace ? this.supplyFace!.illustration : this.artwork, painting);
        // Center type label renders cleanly between the hollow bronze rings on the divider band (—— ○ 类型 ○ ——).
        if (this.typeLabel) this.typeLabel.node.active = painted ? !this.expanded : (!separateFace && !this.compact);
        if (this.weightLabel) this.weightLabel.node.active = !separateFace && !this.compact && !!model.weight && !painted;
        if (this.disabledOverlay) this.disabledOverlay.active = !!blocked && !this.illustrationEffect;
        this.updateCostFlame(!!blocked, sprites);
        this.updateRulePaper();
        this.applyAppearance();
        if (this.tooltipShown) this.emitTooltip(true, this.conditionReduced);
    }

    private stopConditionGemTweens(): void {
        if (this.conditionGemNode) Tween.stopAllByTarget(this.conditionGemNode);
        if (this.conditionGemOpacity) Tween.stopAllByTarget(this.conditionGemOpacity);
        if (this.readyGlowNode) Tween.stopAllByTarget(this.readyGlowNode);
        if (this.readyGlowOpacity) Tween.stopAllByTarget(this.readyGlowOpacity);
    }

    /** M1 central diamond + outer border breathing glow when prerequisite is satisfied and playable. */
    private updateConditionGem(
        sprites: CardAtlasSprites | null,
        previousState: CardConditionState,
        blocked: boolean
    ): void {
        const node = this.conditionGemNode;
        const sprite = this.conditionGemSprite;
        const uiOpacity = this.conditionGemOpacity;
        const glowNode = this.readyGlowNode;
        const glowSprite = this.readyGlowSprite;
        const glowOpacity = this.readyGlowOpacity;
        this.stopConditionGemTweens();

        const hideGlow = () => {
            if (!glowNode) return;
            glowNode.active = false;
            glowNode.setScale(1, 1, 1);
            if (glowOpacity) glowOpacity.opacity = 0;
        };

        if (!node || !sprite) {
            hideGlow();
            return;
        }

        if (!sprites || this.expanded || this.conditionState === 'none') {
            node.active = false;
            node.setScale(1, 1, 1);
            if (uiOpacity) uiOpacity.opacity = 255;
            hideGlow();
            return;
        }

        node.active = true;
        if (this.conditionState === 'unmet') {
            sprite.spriteFrame = sprites.conditionUnmet;
            sprite.color = blocked ? inkColor(pigment.CardPresentation.updateConditionGemSpriteColor) : Color.WHITE;
            node.setScale(1, 1, 1);
            if (uiOpacity) uiOpacity.opacity = blocked ? 175 : 238;
            hideGlow();
            return;
        }

        sprite.spriteFrame = sprites.conditionReady;
        if (blocked) {
            sprite.color = inkColor(pigment.CardPresentation.updateConditionGemSpriteColor2);
            node.setScale(0.95, 0.95, 1);
            if (uiOpacity) uiOpacity.opacity = 152;
            hideGlow();
            return;
        }

        sprite.color = Color.WHITE;
        if (glowNode && glowSprite) {
            glowNode.active = true;
            glowSprite.spriteFrame = sprites.readyBorderGlow;
            glowSprite.color = Color.WHITE;
        }

        if (this.conditionReduced) {
            node.setScale(1.04, 1.04, 1);
            if (uiOpacity) uiOpacity.opacity = 255;
            if (glowNode) glowNode.setScale(1, 1, 1);
            if (glowOpacity) glowOpacity.opacity = 205;
            return;
        }

        const startBreathing = () => {
            tween(node)
                .to(0.85, { scale: new Vec3(1.09, 1.09, 1) }, { easing: 'sineInOut' })
                .to(0.85, { scale: new Vec3(0.96, 0.96, 1) }, { easing: 'sineInOut' })
                .union()
                .repeatForever()
                .start();
            if (uiOpacity) {
                uiOpacity.opacity = 228;
                tween(uiOpacity)
                    .to(0.85, { opacity: 255 }, { easing: 'sineInOut' })
                    .to(0.85, { opacity: 218 }, { easing: 'sineInOut' })
                    .union()
                    .repeatForever()
                    .start();
            }
            if (glowNode) {
                glowNode.setScale(0.996, 0.996, 1);
                tween(glowNode)
                    .to(0.85, { scale: new Vec3(1.010, 1.008, 1) }, { easing: 'sineInOut' })
                    .to(0.85, { scale: new Vec3(0.996, 0.996, 1) }, { easing: 'sineInOut' })
                    .union()
                    .repeatForever()
                    .start();
            }
            if (glowOpacity) {
                glowOpacity.opacity = 115;
                tween(glowOpacity)
                    .to(0.85, { opacity: 248 }, { easing: 'sineInOut' })
                    .to(0.85, { opacity: 110 }, { easing: 'sineInOut' })
                    .union()
                    .repeatForever()
                    .start();
            }
        };

        if (previousState === 'unmet') {
            node.setScale(0.55, 0.55, 1);
            if (uiOpacity) uiOpacity.opacity = 140;
            if (glowNode) glowNode.setScale(0.99, 0.99, 1);
            if (glowOpacity) glowOpacity.opacity = 40;
            tween(node)
                .to(0.14, { scale: new Vec3(1.28, 1.28, 1) }, { easing: 'backOut' })
                .to(0.14, { scale: new Vec3(1.0, 1.0, 1) }, { easing: 'sineOut' })
                .call(startBreathing)
                .start();
            if (uiOpacity) {
                tween(uiOpacity)
                    .to(0.14, { opacity: 255 }, { easing: 'quadOut' })
                    .start();
            }
            if (glowOpacity) {
                tween(glowOpacity)
                    .to(0.16, { opacity: 255 }, { easing: 'quadOut' })
                    .to(0.12, { opacity: 170 }, { easing: 'sineOut' })
                    .start();
            }
        } else {
            node.setScale(1.0, 1.0, 1);
            startBreathing();
        }
    }

    /** Unified sunken-lantern flame: single consistent warm ember color when playable, extinguished cinder ONLY when blocked. */
    private updateCostFlame(blocked: boolean, sprites: CardAtlasSprites | null): void {
        if (!this.costSealSprite) return;
        if (sprites) {
            this.costSealSprite.spriteFrame = blocked ? sprites.flameBlocked : sprites.flameActive;
            this.costSealSprite.color = Color.WHITE;
        } else {
            this.costSealSprite.color = blocked ? inkColor(pigment.CardPresentation.updateCostFlameCostSealSpriteColor) : inkColor(pigment.CardPresentation.updateCostFlameCostSealSpriteColor2);
        }
    }

    private finishIllustration(sprite: Sprite | null, painting: SpriteFrame | null): void {
        if (!sprite || !this.illustrationEffect) return;
        if (painting && !this.illustrationMaterial) {
            this.illustrationMaterial = new Material();
            this.illustrationMaterial.initialize({ effectAsset: this.illustrationEffect });
        }
        const material = painting ? this.illustrationMaterial : null;
        if (sprite.customMaterial !== material) sprite.customMaterial = material;
        const changedFrame = this.finishedArtFrame !== painting;
        const changedSprite = this.finishedArtSprite !== sprite;
        this.finishedArtSprite = sprite;
        if (changedFrame) {
            this.finishedArtFrame?.off(SpriteFrame.EVENT_UV_UPDATED, this.updateIllustrationUV, this);
            this.finishedArtFrame = painting;
            this.finishedArtFrame?.on(SpriteFrame.EVENT_UV_UPDATED, this.updateIllustrationUV, this);
        }
        if (changedFrame || changedSprite) this.updateIllustrationUV();
    }

    private updateIllustrationUV(): void {
        const frame = this.finishedArtFrame;
        const uv = frame?.uv;
        const material = this.illustrationMaterial;
        if (!material || !frame || !uv?.length) return;
        const [originU, originV, rightU, rightV, upU, upV] = uv;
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

        // Un-clipped framing (keepX ~ 0.77 + gentle rightward pan so focal art clears the left curtain without cropping dragon heads/handles!).
        const slotSize = this.finishedArtSprite?.node.getComponent(UITransform);
        const activeHeight = slotSize && slotSize.height > 0 ? slotSize.height * 0.90 : 207;
        const slotRatio = slotSize && activeHeight > 0 ? slotSize.width / activeHeight : 1.07;
        const artRatio = frame.rect.height > 0 ? frame.rect.width / frame.rect.height : slotRatio;
        const keepX = artRatio > slotRatio ? Math.max(0.77, slotRatio / artRatio) : 1.0;
        const panRight = artRatio > slotRatio ? Math.min(0.044, Math.max(0.032, (1.0 - keepX) * 0.17)) : 0.0;
        const dxU = rightU - originU, dxV = rightV - originV;
        const dyU = upU - originU, dyV = upV - originV;
        material.setProperty('atlasCropX', new Vec4(dxU, dxV, keepX, panRight));

        // Safe inner bounds & UV blur step strictly clamped inside this sprite frame (zero neighbor atlas bleed!).
        const uVals = [originU, rightU, upU, rightU + dyU];
        const vVals = [originV, rightV, upV, rightV + dyV];
        const minU = Math.min(...uVals), maxU = Math.max(...uVals);
        const minV = Math.min(...vVals), maxV = Math.max(...vVals);
        const padU = (maxU - minU) * 0.012;
        const padV = (maxV - minV) * 0.012;
        material.setProperty('atlasBounds', new Vec4(minU + padU, minV + padV, maxU - padU, maxV - padV));
        material.setProperty('atlasStep', new Vec4(dxU / 46, dxV / 46, dyU / 46, dyV / 46));
    }

    private showSurface(rarity?: CardRarity): void {
        const panel = this.panel;
        if (!panel || (this.faceSurface?.node.active && this.rarity === rarity)) return;
        const painted = !!(this.labyrinthArt && this.labyrinthTheme);
        const trimName = atlasFrameNameForRarity(rarity);
        const trim = (rarity || painted) ? this.rarityAtlas?.getSpriteFrame(trimName) : null;
        const stock = this.cardStock?.getSpriteFrame((rarity && atlasFrameNameForRarity(rarity)) || 'neutral');
        const paper = stock ?? (trim ? this.rarityAtlas?.getSpriteFrame(`${trimName}-paper`) : null);
        this.rarity = trim && paper && rarity ? rarity : undefined;

        if (paper && !this.faceSurface) {
            const parent = panel.node.parent!;
            const size = panel.getComponent(UITransform)!;
            const { x, y, z } = panel.node.position;
            const surfY = y + size.height * 14 / 340;
            const surfW = size.width * 256 / 224;
            const surfH = size.height * 400 / 340;

            const makeSurface = (name: string, spriteName: string) => {
                const container = new Node(name);
                container.layer = panel.node.layer;
                parent.addChild(container);
                container.setPosition(x, surfY, z);
                const layer = new Node(spriteName);
                layer.layer = container.layer;
                container.addChild(layer);
                const bounds = layer.addComponent(UITransform);
                const sprite = layer.addComponent(Sprite);
                sprite.sizeMode = Sprite.SizeMode.CUSTOM;
                bounds.setContentSize(surfW, surfH);
                return { container, sprite };
            };

            const paperLayer = makeSurface('CardSurface', 'Paper');
            const trimLayer = makeSurface('CardTrimSurface', 'Trim');
            this.faceSurface = {
                node: paperLayer.container,
                trimNode: trimLayer.container,
                paper: paperLayer.sprite,
                trim: trimLayer.sprite,
            };
            this.syncLayerOrder();
        }

        if (this.faceSurface) {
            this.faceSurface.paper.spriteFrame = paper ?? null;
            if (stock && this.rulePaperEffect && this.labyrinthTheme?.json?.card.rules) {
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
            const showTrim = !!(trim && (this.rarity || painted));
            this.faceSurface.trim.spriteFrame = showTrim ? trim ?? null : null;
            this.faceSurface.trim.node.active = showTrim;
            this.faceSurface.trimNode.active = showTrim;
            this.faceSurface.node.active = !!paper;
        }
        panel.node.active = !(paper && (this.rarity || painted));
    }

    /** Exact Z-order: CardPaper < Art/Content/Supply < Outer Bronze Rim < Title/Divider < Vertical Side Tab < Flame / Weight Ring. */
    private syncLayerOrder(): void {
        const root = this.visualRoot;
        if (!root) return;
        const ordered: (Node | null | undefined)[] = [
            this.panel?.node,
            this.faceSurface?.node,
            this.frontContent,
            this.supplyFace?.node,
            this.faceSurface?.trimNode,
            this.readyGlowNode,
            this.selectionOutline,
            root.getChildByName('FooterRule'),
            this.titleDividerNode,
            this.titleLabel?.node,
            this.typeLabel?.node,
            this.statusLabel?.node,
            this.weightLabel?.node,
            this.detailsViewport,
            this.sideTabNode,
            this.costBadge,
            this.supplyBadgeHost,
        ];
        let idx = 0;
        for (const node of ordered) {
            if (node && node.parent === root) {
                node.setSiblingIndex(idx++);
            }
        }
    }

    private updateRulePaper(): void {
        if (!this.rulePaperMaterial || !this.labyrinthTheme?.json) return;
        const tone = new Color().fromHEX(this.labyrinthTheme.json.card.rules.paper);
        const start = this.expanded ? CARD_READING_START : this.rulesStart;
        const join = start === 1 ? 1 : 0.11 + 0.85 * start;
        this.rulePaperMaterial.setProperty('rulePaper', new Vec4(tone.r / 255, tone.g / 255, tone.b / 255, join));
    }

    private layoutPaintedFace(): void {
        const panel = this.panel, size = panel?.getComponent(UITransform);
        const material = this.labyrinthTheme?.json;
        if (!panel || !size || !material) return;
        const palette = material.colors;

        panel.metalTrim = true;
        panel.lineWidth = cardStyle.lineWidth;
        panel.corner = cardStyle.radius;
        panel.innerLine = new Color().fromHEX(pigment.CardPresentation.layoutPaintedFacePanelInnerLine);

        const place = (node: Node | undefined, x: number, y: number, w: number, h: number) => {
            node?.setPosition(x, y, 0);
            node?.getComponent(UITransform)?.setContentSize(w, h);
        };
        const w = size.width, h = size.height;

        // The shared curtain artwork is padded for its cast shadow and anchored to the badge.
        if (!this.sideTabNode && this.visualRoot) {
            const tab = new Node('CardSideTab');
            tab.layer = this.visualRoot.layer;
            this.visualRoot.addChild(tab);
            tab.addComponent(UITransform);
            this.sideTabNode = tab;
            const layer = (name: string) => {
                const node = new Node(name);
                node.layer = tab.layer;
                tab.addChild(node);
                node.addComponent(UITransform);
                const sprite = node.addComponent(Sprite);
                sprite.sizeMode = Sprite.SizeMode.CUSTOM;
                sprite.trim = false;
                return sprite;
            };
            this.sideTabShadow = layer('CurtainShadow');
            this.sideTabSprite = layer('CurtainFabric');

            const lblNode = new Node('CardSideTabLabel');
            lblNode.layer = tab.layer;
            tab.addChild(lblNode);
            lblNode.addComponent(UITransform);
            const lbl = lblNode.addComponent(Label);
            applySerifFont(lbl);
            lbl.horizontalAlign = Label.HorizontalAlign.CENTER;
            lbl.verticalAlign = Label.VerticalAlign.CENTER;
            lbl.isBold = true;
            lbl.overflow = Label.Overflow.NONE;
            this.inkShadow(lbl, 225);
            this.sideTabLabel = lbl;
        }
        if (this.sideTabNode) {
            place(this.sideTabNode, w * ((layout.badgeX - 112) / 224), h * ((170 - layout.badgeY - layout.curtainDrop) / 340), w * (layout.curtainWidth / 224), h * (layout.curtainHeight / 340));
            if (this.sideTabLabel) this.sideTabLabel.node.active = false;
        }

        // 9-sliced sunken-lantern golden outer border breathing aura when prerequisite is ready & playable.
        if (!this.readyGlowNode && this.visualRoot) {
            const glow = new Node('CardReadyGlow');
            glow.layer = this.visualRoot.layer;
            this.visualRoot.addChild(glow);
            glow.addComponent(UITransform);
            const gsp = glow.addComponent(Sprite);
            gsp.type = Sprite.Type.SLICED;
            gsp.sizeMode = Sprite.SizeMode.CUSTOM;
            const gop = glow.addComponent(UIOpacity);
            gop.opacity = 0;
            glow.active = false;
            this.readyGlowNode = glow;
            this.readyGlowSprite = gsp;
            this.readyGlowOpacity = gop;
        }
        if (this.readyGlowNode) {
            const pad = w * (36 / 224);
            place(this.readyGlowNode, 0, 0, w + pad, h + pad);
        }

        // Concept III ring-flanked antique-bronze divider framing the center Type label (—— ○ 类型 ○ ——).
        if (!this.titleDividerNode && this.visualRoot) {
            const div = new Node('CardTitleDivider');
            div.layer = this.visualRoot.layer;
            this.visualRoot.addChild(div);
            div.addComponent(UITransform);
            const sp = div.addComponent(Sprite);
            sp.sizeMode = Sprite.SizeMode.CUSTOM;
            this.titleDividerNode = div;
            this.titleDividerSprite = sp;
        }
        if (this.titleDividerNode) {
            const divW = w * (layout.dividerWidth / 224), divH = h * (155 / 340);
            place(this.titleDividerNode, 0, h * ((170 - layout.dividerY) / 340), divW, divH);
            if (!this.conditionGemNode) {
                const gem = new Node('CardConditionGem');
                gem.layer = this.titleDividerNode.layer;
                this.titleDividerNode.addChild(gem);
                gem.addComponent(UITransform);
                const gsp = gem.addComponent(Sprite);
                gsp.sizeMode = Sprite.SizeMode.CUSTOM;
                const gop = gem.addComponent(UIOpacity);
                gem.active = false;
                this.conditionGemNode = gem;
                this.conditionGemSprite = gsp;
                this.conditionGemOpacity = gop;
            }
            const gemSize = w * (layout.gemSize / 224);
            place(this.conditionGemNode, 0, divH * (0.5 - 24.5 / 188), gemSize, gemSize);
        }

        // Full-bleed upper artwork ending cleanly behind M1 so the lower weathered slate-stone plate stays 100% crisp!
        if (this.artwork) {
            this.artwork.sizeMode = Sprite.SizeMode.CUSTOM;
            const artW = w - 6;
            const artH = h * (layout.artHeight / 340);
            const artY = h * ((53 - layout.artOffset) / 340);
            place(this.artwork.node, 0, artY, artW, artH);
            place(this.disabledOverlay ?? undefined, 0, artY, artW, artH);
        }

        // Classical serif title directly below the M1 bronze diamond arch.
        if (this.titleLabel) {
            applySerifFont(this.titleLabel);
            this.titleLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
            this.titleLabel.verticalAlign = Label.VerticalAlign.CENTER;
            this.titleLabel.isBold = true;
            this.titleLabel.fontSize = this.compact ? cardStyle.compactTitle : cardStyle.titleSize;
            this.titleLabel.lineHeight = this.compact ? 21 : 24;
            this.titleLabel.overflow = Label.Overflow.SHRINK;
            this.titleLabel.outlineColor = inkColor(pigment.CardPresentation.layoutPaintedFaceTitleLabelOutlineColor);
            this.titleLabel.outlineWidth = 0.6;
            this.titleLabel.enableOutline = true;
            place(this.titleLabel.node, 0, h * ((170 - layout.titleY) / 340), w * 0.84, h * 0.092);
            this.titleLabel.shadowColor = inkColor(pigment.CardPresentation.layoutPaintedFaceTitleLabelShadowColor);
            this.titleLabel.shadowOffset = new Vec2(0, -1.6);
            this.titleLabel.shadowBlur = 4;
            this.titleLabel.enableShadow = true;
        }

        // Clean centered Type subtitle directly below title (no redundant flanking lines).
        if (this.typeLabel) {
            applySerifFont(this.typeLabel);
            this.typeLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
            this.typeLabel.verticalAlign = Label.VerticalAlign.CENTER;
            this.typeLabel.isBold = false;
            this.typeLabel.fontSize = this.compact ? cardStyle.compactType : cardStyle.smallSize;
            this.typeLabel.lineHeight = this.compact ? 12 : 13.5;
            this.typeLabel.overflow = Label.Overflow.NONE;
            place(this.typeLabel.node, 0, h * ((170 - layout.typeY) / 340), w * 0.28, h * 0.048);
            this.inkShadow(this.typeLabel, 200);
            this.typeLabel.node.active = true;
        }

        const titleRule = this.frontContent?.getChildByName('TitleRule') ?? undefined;
        if (titleRule) titleRule.active = false;
        const footer = this.visualRoot?.getChildByName('FooterRule') ?? undefined;
        if (footer) footer.active = false;

        // Generous uncluttered dark obsidian reading zone below the title divider.
        const rules = this.rulePaperEffect && this.cardStock ? material.card.rules : undefined;
        const lightText = material.card.stockText ?? palette.muted;
        this.normalText = new Color().fromHEX(rules?.muted ?? lightText);
        this.blockedText = new Color().fromHEX(rules?.danger ?? palette.danger);

        if (this.effectLabel) {
            applySerifFont(this.effectLabel);
            this.effectLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
            this.effectLabel.verticalAlign = Label.VerticalAlign.CENTER;
            this.effectLabel.isBold = false;
            this.effectLabel.fontSize = this.compact ? cardStyle.compactBody : cardStyle.bodySize;
            this.effectLabel.lineHeight = this.compact ? 17 : 19;
            this.effectLabel.overflow = Label.Overflow.SHRINK;
            this.effectLabel.color = new Color().fromHEX(rules?.ink ?? '#e2dad0');
            place(this.effectLabel.node, 0, -h * (0.322 + layout.effectOffset / 340), w - cardStyle.padding * 2, h * 0.085);
            this.inkShadow(this.effectLabel, 195);
        }
        if (this.descriptionLabel) {
            applySerifFont(this.descriptionLabel);
            this.descriptionLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
            this.descriptionLabel.verticalAlign = Label.VerticalAlign.CENTER;
            this.descriptionLabel.fontSize = this.compact ? cardStyle.compactDescription : cardStyle.descriptionSize;
            this.descriptionLabel.lineHeight = this.compact ? 15.5 : 17;
            this.descriptionLabel.overflow = Label.Overflow.SHRINK;
            this.descriptionLabel.color = new Color().fromHEX(pigment.CardPresentation.description);
            place(this.descriptionLabel.node, 0, -h * (0.3955 + layout.detailOffset / 340), w - cardStyle.padding * 2, h * 0.095);
            this.inkShadow(this.descriptionLabel, 185);
        }
        if (this.statusLabel) {
            applySerifFont(this.statusLabel);
            this.statusLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
            this.statusLabel.verticalAlign = Label.VerticalAlign.CENTER;
            this.statusLabel.fontSize = this.compact ? cardStyle.compactStatus : cardStyle.statusSize;
            this.statusLabel.lineHeight = this.compact ? 12 : 14;
            this.statusLabel.overflow = Label.Overflow.SHRINK;
            place(this.statusLabel.node, 0, -h * 0.456, w - cardStyle.padding * 2, h * 0.050);
        }
        if (this.weightLabel) this.weightLabel.color = this.normalText;
        if (this.detailsViewport) {
            place(this.detailsViewport, 0, -h * 0.045, w - 26, h * 0.68);
        }
        if (this.detailsLabel) {
            applySerifFont(this.detailsLabel);
            this.detailsLabel.color = new Color().fromHEX(rules?.ink ?? lightText);
            this.detailsLabel.node.getComponent(UITransform)?.setContentSize(w - 26, h * 0.68);
        }
        if (this.costUnitLabel) this.costUnitLabel.color = new Color().fromHEX(lightText);

        this.layoutCostSeal(w, h);
        this.syncLayerOrder();
    }

    private inkShadow(label: Label | null, opacity = 196): void {
        if (!label) return;
        label.shadowColor = new Color(12, 8, 16, opacity);
        label.shadowOffset = new Vec2(0, -1.2);
        label.shadowBlur = 2;
        label.enableShadow = true;
    }

    private layoutCostSeal(faceWidth: number, faceHeight: number): void {
        const badge = this.costBadge;
        const plate = badge?.getComponent(PaperPanel);
        const bounds = badge?.getComponent(UITransform);
        if (!badge || !plate || !bounds) return;

        // Top-left protruding original oil-painted lantern flame with forged iron cradle (256x288) biting cleanly onto the curtain top!
        const badgeW = Math.round(faceWidth * (layout.flameWidth / 224));
        const badgeH = Math.round(badgeW * (288 / 256));
        badge.setPosition(faceWidth * ((layout.badgeX - 112) / 224), faceHeight * ((170 - layout.badgeY) / 340), 0);
        bounds.setContentSize(badgeW, badgeH);

        let seal = badge.getChildByName('CostSeal');
        if (!seal) {
            seal = new Node('CostSeal');
            seal.layer = badge.layer;
            badge.addChild(seal);
            seal.setSiblingIndex(0);
            seal.addComponent(UITransform);
        }
        seal.getComponent(UITransform)!.setContentSize(badgeW, badgeH);
        const sprite = seal.getComponent(Sprite) ?? seal.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        const sprites = getAtlasSprites(this.rarityAtlas);
        sprite.spriteFrame = sprites?.flameActive ?? this.costSeal;
        sprite.color = Color.WHITE;
        this.costSealSprite = sprite;
        plate.artwork = sprite;
        plate.redraw();

        if (this.costUnitLabel) this.costUnitLabel.node.active = false;
        if (this.costLabel) {
            applySerifFont(this.costLabel, CARD_NUMERAL_FONT);
            this.costLabel.node.setPosition(0, -badgeH * 0.068);
            this.costLabel.node.getComponent(UITransform)!.setContentSize(badgeW * 0.66, badgeH * 0.48);
            this.costLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
            this.costLabel.verticalAlign = Label.VerticalAlign.CENTER;
            this.costLabel.isBold = true;
            this.costLabel.fontSize = Math.round(badgeW * 0.34);
            this.costLabel.lineHeight = Math.round(badgeW * 0.40);
            this.costLabel.overflow = Label.Overflow.SHRINK;
            this.costLabel.outlineColor = inkColor(pigment.CardPresentation.layoutCostSealCostLabelOutlineColor);
            this.costLabel.outlineWidth = 2.0;
            this.costLabel.enableOutline = true;
            this.inkShadow(this.costLabel, 240);
        }
    }

    setVisibleStrip(width: number): void {
        if (width === this.visibleStrip) return;
        this.visibleStrip = width;
        if (this.docked && this.suitMark) this.showSuitMarks(this.suitMark);
    }

    private showSuitMarks(mark: SuitMark): void {
        const size = this.panel?.getComponent(UITransform);
        if (!size) return;
        const sx = size.width / 224, sy = size.height / 340;
        const layout = suitMarkLayout(mark, this.docked ? this.visibleStrip : 224);
        const ink = { '♠': '#D2E3FA', '♦': '#FFCC8A', '♣': '#B2E3C5', '♥': '#FFA6A1' };
        this.keywordLabels.forEach((label, i) => {
            const plate = this.keywordPlates[i], spec = layout[i];
            if (!plate) return;
            plate.active = !!spec?.text;
            if (!plate.active) return;
            const w = spec.width * sx, h = spec.height * sy;
            plate.setPosition((spec.left + spec.width / 2 - 112) * sx, (170 - spec.top - spec.height / 2) * sy);
            plate.getComponent(UITransform)!.setContentSize(w, h);
            const panel = plate.getComponent(PaperPanel);
            if (panel) {
                panel.fill = inkColor(i === 2 ? '#341E20F2' : i === 1 ? '#241A11ED' : pigment.CardPresentation.showKeywordsPpFill);
                panel.line = inkColor(i === 2 ? '#DD907E' : i === 1 ? '#B68C58' : pigment.CardPresentation.showKeywordsPpLine);
                panel.innerLine = inkColor(pigment.CardPresentation.showKeywordsPpInnerLine);
                panel.lineWidth = 1;
                panel.corner = 3;
                panel.redraw();
            }
            label.string = spec.text;
            if (i === 0) applySerifFont(label, '"Segoe UI Symbol", "Apple Symbols", "DejaVu Sans", "Noto Sans Symbols 2", sans-serif');
            else applySerifFont(label, '"Microsoft YaHei", "PingFang SC", sans-serif');
            label.color = inkColor(i === 0 ? ink[mark.current] : i === 1 ? '#FFE1A6' : '#FFD2BA');
            label.fontSize = Math.round(spec.font * Math.min(sx, sy));
            label.lineHeight = Math.round(h - 2);
            label.enableWrapText = false;
            label.overflow = Label.Overflow.SHRINK;
            label.node.getComponent(UITransform)!.setContentSize(w - 4, h);
        });
    }

    private showKeywords(keywords: string[]): void {
        const shown =
            keywords.length > 3 ? [keywords[0], keywords[1], `+${keywords.length - 2}`] : keywords;
        const painted = !!(this.labyrinthArt && this.labyrinthTheme);
        const size = (this.panel ?? this.visualRoot)?.getComponent(UITransform)?.contentSize;
        const w = size?.width ?? 224;
        const h = size?.height ?? 340;
        const scale = Math.min(w / 224, h / 340);

        if (painted) {
            let rightEdge = w / 2 - 14 * scale;
            const pillY = h / 2 - 22 * scale;
            this.keywordLabels.forEach((label, index) => {
                const plate = this.keywordPlates[index];
                if (plate) plate.active = index < shown.length;
                if (index >= shown.length) return;
                label.string = shown[index];
                label.fontSize = Math.max(9, Math.round(10 * scale));
                label.lineHeight = Math.max(11, Math.round(13 * scale));
                label.color = new Color().fromHEX(pigment.CardPresentation.keyword);
                const pillW = Math.max(30, shown[index].length * 10.5 + 12) * scale;
                const pillH = 17 * scale;
                if (plate) {
                    const ut = plate.getComponent(UITransform)!;
                    ut.setContentSize(pillW, pillH);
                    plate.setPosition(rightEdge - pillW / 2, pillY);
                    const pp = plate.getComponent(PaperPanel);
                    if (pp) {
                        pp.fill = inkColor(pigment.CardPresentation.showKeywordsPpFill);
                        pp.line = inkColor(pigment.CardPresentation.showKeywordsPpLine);
                        pp.innerLine = inkColor(pigment.CardPresentation.showKeywordsPpInnerLine);
                        pp.lineWidth = 1;
                        pp.corner = 3;
                        pp.redraw();
                    }
                    label.node.getComponent(UITransform)!.setContentSize(pillW - 6 * scale, pillH);
                }
                rightEdge -= pillW + 4 * scale;
            });
            return;
        }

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

    /** Leave the centered title and its template metrics untouched in both poses. */
    setDocked(docked: boolean): void {
        if (this.expanded) return;
        if (this.docked !== docked) {
            this.docked = docked;
            if (this.suitMark && this.visibleStrip < 224) this.showSuitMarks(this.suitMark);
        }
        if (this.typeLabel) this.typeLabel.node.active = !docked;
        if (this.effectLabel) this.effectLabel.node.active = !docked;
        if (this.descriptionLabel) this.descriptionLabel.node.active = !docked;
        if (this.statusLabel) this.statusLabel.node.active = !docked;
    }

    setExpanded(value: boolean, expandedHint = say('collapse')): void {
        const changed = this.expanded !== value;
        this.expanded = value;
        const supply = !!this.supplyFace?.node.active;
        const painted = !!(this.labyrinthArt && this.labyrinthTheme);
        if (this.frontContent) this.frontContent.active = !supply && !value;
        if (this.detailsViewport) this.detailsViewport.active = !supply && value;
        if (this.sideTabNode) this.sideTabNode.active = painted && !value;
        if (this.titleDividerNode) this.titleDividerNode.active = painted && !value;
        if (painted) this.updateConditionGem(getAtlasSprites(this.rarityAtlas), this.conditionState, !!this.blocked);
        if (painted && this.titleLabel && this.panel) {
            const { width: w, height: h } = this.panel.getComponent(UITransform)!;
            if (value && !supply) {
                this.titleLabel.node.setPosition(w * 0.08, h * 0.395, 0);
                this.titleLabel.node.getComponent(UITransform)?.setContentSize(w * 0.68, h * 0.105);
            } else {
                this.titleLabel.node.setPosition(0, h * ((170 - layout.titleY) / 340), 0);
                this.titleLabel.node.getComponent(UITransform)?.setContentSize(w * 0.84, h * 0.092);
            }
        }
        if (this.typeLabel) this.typeLabel.node.active = painted ? !value : (!supply && !this.compact);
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
            if (value) this.emitTooltip(false);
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
            conditionState: this.conditionState,
            conditionGemVisible: !!this.conditionGemNode?.activeInHierarchy,
            readyBorderGlowVisible: !!this.readyGlowNode?.activeInHierarchy,
            expanded: this.expanded,
            title: this.titleLabel?.string,
            suitMark: this.suitMark,
            description: this.descriptionLabel?.string,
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
        const painted = !!(this.labyrinthArt && this.labyrinthTheme);
        const selected = this.selected && !this.blocked;
        let paperTint: Color | undefined;
        if (this.faceSurface?.node.active && colors) {
            const tone = material.card?.stock ?? colors.paper;
            const base = new Color().fromHEX(tone);
            const light = this.blocked ? 0 : selected ? 0.045 : this.hovered ? 0.022 : 0;
            paperTint = Color.lerp(new Color(), base, Color.WHITE, light);
            this.faceSurface.paper.color = paperTint;
            if (this.vellumMap) this.rulePaperMaterial?.setProperty('vellumLift', light);

            const rimTint = this.blocked
                ? inkColor(pigment.CardPresentation.applyAppearanceRimTint)
                : this.rageReady
                  ? inkColor(pigment.CardPresentation.applyAppearanceRimTint2)
                  : this.conditionState === 'ready'
                    ? inkColor(pigment.CardPresentation.applyAppearanceRimTint3)
                    : selected
                      ? inkColor(pigment.CardPresentation.applyAppearanceRimTint4)
                      : this.hovered
                        ? inkColor(pigment.CardPresentation.applyAppearanceRimTint5)
                        : Color.WHITE;
            if (this.faceSurface.trim.node.active) this.faceSurface.trim.color = rimTint;
            if (this.sideTabSprite) {
                this.sideTabSprite.color = this.blocked ? inkColor(pigment.CardPresentation.applyAppearanceSideTabSpriteColor) : Color.WHITE;
            }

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
                this.panel.line = new Color().fromHEX(this.rageReady ? pigment.CardPresentation.rage : this.selected || this.hovered ? colors.ochre : colors.line);
                this.panel.fieldStock = false;
                this.panel.redraw();
            } else {
                this.panel.fill = new Color().fromHEX(
                    this.selected && !this.blocked
                        ? this.fieldFace
                            ? pigment.CardPresentation.applyAppearancePanelFill
                            : (colors?.paperSelected ?? '#ece0ca')
                        : this.fieldFace
                          ? pigment.CardPresentation.applyAppearancePanelFill2
                          : (colors?.paper ?? '#f2eadb')
                );
                this.panel.line = new Color().fromHEX(
                    this.rageReady
                        ? pigment.CardPresentation.rage
                        : this.blocked
                          ? (colors?.lineSoft ?? '#b3a68e')
                          : this.hovered
                            ? (colors?.ochre ?? '#bb9b6d')
                            : this.fieldFace
                              ? pigment.CardPresentation.applyAppearancePanelLine
                              : (colors?.line ?? '#6f6757')
                );
                this.panel.fieldStock = this.fieldFace;
                this.panel.redraw();
            }
        }
        if (this.costLabel) {
            this.costLabel.color = new Color().fromHEX(
                painted
                    ? this.blocked
                        ? pigment.CardPresentation.applyAppearanceCostLabelColor
                        : this.rageReady
                          ? pigment.CardPresentation.applyAppearanceCostLabelColor2
                          : pigment.CardPresentation.applyAppearanceCostLabelColor3
                    : this.blocked || this.rageReady
                      ? (colors?.danger ?? '#9a6455')
                      : (colors?.ink ?? '#454238')
            );
        }
        if (this.selectionOutline) this.selectionOutline.active = !this.labyrinthTheme && this.selected && !this.blocked;
    }

    playDraw(reduced: boolean): void {
        if (!reduced && this.drawClip) this.play(this.drawClip);
    }

    /** Stops any active Card_Play / Card_Enter clip and restores Motion/Visual opacity & transform for safe pool reuse. */
    resetMotion(): void {
        this.impact = null;
        this.complete = null;
        this.getComponent(Animation)?.stop();
        const motion = this.node.getChildByName('Motion');
        if (motion) {
            Tween.stopAllByTarget(motion);
            motion.setPosition(0, 0, 0);
            motion.setScale(1, 1, 1);
            motion.angle = 0;
            const mo = motion.getComponent(UIOpacity);
            if (mo) mo.opacity = 255;
        }
        if (this.visualRoot) {
            Tween.stopAllByTarget(this.visualRoot);
            const vo = this.visualRoot.getComponent(UIOpacity);
            if (vo) vo.opacity = 255;
        }
        const rootOpacity = this.node.getComponent(UIOpacity);
        if (rootOpacity) rootOpacity.opacity = 255;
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
        if (!a) return;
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
