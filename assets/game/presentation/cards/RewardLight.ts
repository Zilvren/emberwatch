import { Camera, Color, Node, Rect, Sprite, UITransform } from 'cc';
import type { CardRarity } from '../../core/content/CardCatalog';
import { rewardClips } from '../effects/RewardArt';
import { part } from './RewardElements';
import type { RewardSheets } from './RewardSprites';

/** Isolate the visual, never the input host. Each foil has a local vanishing point. */
class FoilView {
    private readonly camera: Camera;
    private readonly viewport = new Rect();
    private readonly layers = new Map<Node, number>();

    constructor(private readonly screen: Node, private readonly pivot: Node, slot: number, main: Camera) {
        const node = new Node('FoilCamera' + slot);
        node.parent = main.node.parent;
        const camera = this.camera = node.addComponent(Camera);
        camera.enabled = false;
        camera.projection = Camera.ProjectionType.PERSPECTIVE;
        camera.visibility = 1 << (18 + slot);
        camera.clearFlags = Camera.ClearFlag.DONT_CLEAR;
        camera.priority = main.priority + 1 + slot;
        camera.near = 1;
        camera.far = 10000;
    }
    private isolate(node: Node) {
        if (!this.layers.has(node)) this.layers.set(node, node.layer);
        node.layer = this.camera.visibility;
        for (const child of node.children) this.isolate(child);
    }
    show() {
        this.isolate(this.pivot);
        this.camera.enabled = true;
    }
    fit(scale: number) {
        const { x, y, z } = this.pivot.worldPosition;
        const origin = this.screen.worldPosition, box = this.screen.getComponent(UITransform)!;
        const width = box.width * this.screen.worldScale.x, height = box.height * this.screen.worldScale.y;
        const dx = x - origin.x, dy = y - origin.y;
        const w = width / 2 - Math.abs(dx), h = height / 2 - Math.abs(dy);
        if (w <= 0 || h <= 0) return;
        const depth = 760 * scale * this.pivot.worldScale.x;
        this.camera.node.setWorldPosition(x, y, z + depth);
        this.camera.fov = 360 / Math.PI * Math.atan(h / depth);
        this.viewport.set(.5 + (dx - w) / width, .5 + (dy - h) / height, 2 * w / width, 2 * h / height);
        this.camera.rect = this.viewport;
    }
    hide() {
        this.camera.enabled = false;
        for (const [node, layer] of this.layers) if (node.isValid) node.layer = layer;
        this.layers.clear();
    }
    dispose() {
        this.hide();
        this.camera.node.destroy();
    }
}

export class RewardLight {
    private readonly pivot: Node;
    private readonly layers: Node;
    private readonly light: Sprite;
    private readonly detail: Sprite;
    private readonly reflection: Sprite;
    private readonly tint = new Color();
    private lens?: FoilView;
    private foil = false;
    private scale = 1;
    private grade: CardRarity = 'common';

    constructor(
        private readonly screen: Node, private readonly visual: Node,
        private readonly slot: number, private readonly sheets: RewardSheets
    ) {
        this.pivot = visual.parent!;
        this.layers = part(this.pivot, 'QualityLayers', 1, 1);
        const layer = (name: string) => {
            const sprite = part(this.layers, name, 1, 1).addComponent(Sprite);
            sprite.sizeMode = Sprite.SizeMode.CUSTOM;
            return sprite;
        };
        this.light = layer('QualityLight');
        this.detail = layer('QualityDetail');
        this.reflection = layer('DescendingReflection');
        this.reflection.node.setScale(-1, -1, 1);
        this.layers.active = false;
    }
    bind(grade: CardRarity, foil: boolean) {
        this.reset();
        this.grade = grade;
        this.scale = this.visual.getComponent(UITransform)!.height / 340;
        if (grade !== 'common') {
            const { width, height, detailHeight } = rewardClips[grade];
            this.sheets.request(grade);
            this.light.node.getComponent(UITransform)!.setContentSize(width * this.scale, height * this.scale);
            for (const view of [this.detail, this.reflection])
                view.node.getComponent(UITransform)!.setContentSize(width * this.scale, detailHeight * this.scale);
            this.layers.setSiblingIndex(grade === 'rare' ? this.pivot.children.length - 1 : 0);
            this.layers.active = true;
        }
        this.foil = foil;
        if (!foil) return;
        const main = this.screen.scene?.getComponentsInChildren(Camera).find(c =>
            c.enabledInHierarchy && !c.targetTexture && (c.visibility & this.screen.layer) !== 0);
        if (!this.lens && main && !(main.visibility & (1 << (18 + this.slot))))
            this.lens = new FoilView(this.screen, this.pivot, this.slot, main);
        this.lens?.show();
    }
    tick(t: number) {
        if (this.grade !== 'common') {
            const detail = this.sheets.glow(this.grade, t);
            if (detail) {
                if (this.detail.spriteFrame !== detail.frame) {
                    const { haloWidth, height } = rewardClips[this.grade];
                    this.light.node.getComponent(UITransform)!.setContentSize(haloWidth * this.scale, height * this.scale);
                    this.light.spriteFrame = this.sheets.halo(this.grade);
                    this.detail.spriteFrame = detail.frame;
                    if (this.grade === 'rare') this.reflection.spriteFrame = detail.frame;
                }
                if (this.light.color.a !== detail.motion.alpha)
                    this.light.color = this.tint.set(255, 255, 255, detail.motion.alpha);
            } else {
                if (this.detail.spriteFrame) {
                    this.clearDetail();
                    const { width, height } = rewardClips[this.grade];
                    this.light.node.getComponent(UITransform)!.setContentSize(width * this.scale, height * this.scale);
                }
                const frame = this.sheets.frame(this.grade, t);
                if (frame !== this.light.spriteFrame) this.light.spriteFrame = frame;
            }
        }
        if (!this.foil) return;
        const phase = t * Math.PI / 4;
        const x = .82 * Math.sin(phase);
        const y = .46 * Math.sin(2 * phase - .82) + .15 * Math.sin(phase + .7);
        const deg = 180 / Math.PI;
        this.pivot.setRotationFromEuler(.14 * y * deg, .199 * x * deg, -.012 * x * y * deg);
        this.lens?.fit(this.scale);
    }
    private clearDetail() {
        this.detail.spriteFrame = null;
        this.reflection.spriteFrame = null;
        this.light.color = Color.WHITE;
    }
    reset() {
        this.layers.active = false;
        this.clearDetail();
        this.light.spriteFrame = null;
        this.grade = 'common';
        if (this.foil) {
            this.lens?.hide();
            this.pivot.setRotationFromEuler(0, 0, 0);
            this.foil = false;
        }
    }
    dispose() {
        this.reset();
        this.lens?.dispose();
        this.layers.destroy();
    }
}
