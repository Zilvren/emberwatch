import {
    Camera,
    Color,
    Node,
    RenderTexture,
    Sprite,
    SpriteFrame,
    UIOpacity,
    UITransform,
} from 'cc';
import motion from '../../../config/presentation/motion.json';
import { fade } from './VictoryMotion';

// Only the animated landscape is filtered. Cards, captions and input retain their original layer.
const layers = [1 << 15, 1 << 16, 1 << 17];
type Pass = { camera: Camera; texture: RenderTexture; frame?: SpriteFrame; outputs: Sprite[] };
export class RewardFocus {
    private readonly masks = new Map<Node, number>();
    private readonly passes: Pass[] = [];
    private root?: Node;
    private sharp?: UIOpacity;
    private width = 0;
    private height = 0;
    private failed = false;
    private main?: Camera;
    constructor(
        private readonly screen: Node,
        private readonly stage: Node,
        private readonly settings: Pick<
            typeof motion.victory,
            'blur' | 'focusTime'
        > = motion.victory
    ) {}

    private attach(node: Node): void {
        if (!this.masks.has(node))
            this.masks.set(node, node.layer === layers[0] ? this.screen.layer : node.layer);
        node.layer = layers[0];
        for (const sub of node.children) this.attach(sub);
    }
    private surface(name: string, layer: number, opacity: number): Sprite {
        const node = new Node(name);
        node.layer = layer;
        node.parent = this.root!;
        node.addComponent(UITransform);
        const sprite = node.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        sprite.color = new Color(255, 255, 255, opacity);
        return sprite;
    }
    private setup(): void {
        const main = this.screen.scene
            ?.getComponentsInChildren(Camera)
            .find(
                (c) =>
                    !c.targetTexture &&
                    c.enabledInHierarchy &&
                    (c.visibility & this.screen.layer) !== 0
            );
        if (!main || layers.some((layer) => layer & main.visibility))
            throw Error('No isolated camera layers');
        this.main = main;
        const root = (this.root = new Node('RewardFocus'));
        root.layer = this.screen.layer;
        root.parent = this.screen;
        root.setSiblingIndex(this.stage.getSiblingIndex() + 1);
        for (const [index, layer] of layers.entries()) {
            const node = new Node('RewardFocusPass' + index);
            node.parent = main.node.parent;
            const camera = node.addComponent(Camera);
            camera.enabled = false;
            camera.projection = main.projection;
            camera.near = main.near;
            camera.far = main.far;
            camera.priority = main.priority - layers.length + index;
            camera.clearFlags = main.clearFlags;
            camera.clearColor = new Color(7, 13, 26, 255);
            camera.visibility = layer;
            this.passes.push({ camera, texture: new RenderTexture(), outputs: [] });
        }
        // Separable Gaussian taps. Normalize progressively for the UI renderer's source-over blend.
        for (const axis of [0, 1]) {
            let total = 0;
            for (const i of [0, -1, 1, -2, 2, -3, 3]) {
                const u = 0.76 * i,
                    weight = Math.exp(-0.5 * u * u);
                total += weight;
                const sprite = this.surface(
                    'Tap' + axis + '-' + i,
                    layers[axis + 1],
                    Math.round((255 * weight) / total)
                );
                const distance = u * this.settings.blur;
                sprite.node.setPosition(axis ? 0 : distance, axis ? distance : 0);
                this.passes[axis].outputs.push(sprite);
            }
        }
        this.passes[2].outputs.push(this.surface('Soft', this.screen.layer, 255));
        const original = this.surface('Sharp', this.screen.layer, 255);
        this.passes[0].outputs.push(original);
        this.sharp = original.node.addComponent(UIOpacity);
    }
    private resize(width: number, height: number): void {
        this.width = width;
        this.height = height;
        const main = this.main!;
        for (const [index, pass] of this.passes.entries()) {
            const { camera, texture } = pass;
            const ratio =
                index === 0
                    ? Math.max(1, this.settings.blur * 0.37)
                    : Math.max(1.4, this.settings.blur * 0.63);
            const w = Math.max(1, Math.round(width / ratio));
            const h = Math.max(1, Math.round(height / ratio));
            camera.targetTexture = null;
            // Reset destroys the live render window. Keep it bound across orientation changes.
            if (pass.frame) texture.resize(w, h);
            else texture.reset({ width: w, height: h });
            camera.node.setWorldPosition(main.node.worldPosition);
            camera.orthoHeight = main.orthoHeight;
            camera.targetTexture = texture;
            const frame = new SpriteFrame();
            frame.texture = texture;
            for (const sprite of pass.outputs) {
                sprite.spriteFrame = frame;
                sprite.node.getComponent(UITransform)!.setContentSize(width, height);
            }
            pass.frame?.destroy();
            pass.frame = frame;
        }
    }
    tick(age: number, hidden: boolean): void {
        if (!this.settings.blur || this.failed) return;
        if (hidden) {
            if (this.root?.active) this.disable();
            return;
        }
        try {
            if (!this.root) this.setup();
            const { width, height } = this.screen.getComponent(UITransform)!;
            if (width !== this.width || height !== this.height) this.resize(width, height);
            // A restored landscape loads under the stage in battle, under the meadow in a search.
            if (!this.masks.has(this.stage) || this.stage.children.some((n) =>
                !this.masks.has(n) || n.children.some((child) => !this.masks.has(child))))
                this.attach(this.stage);
            if (!this.root!.active) this.root!.active = true;
            for (const p of this.passes) if (!p.camera.enabled) p.camera.enabled = true;
            const sharp = this.sharp!;
            sharp.node.active = age < this.settings.focusTime;
            if (sharp.node.active)
                sharp.opacity = Math.round(255 * (1 - fade(age / this.settings.focusTime)));
        } catch (error) {
            this.failed = true;
            this.dispose();
            console.warn('Reward background kept sharp', error);
        }
    }
    private disable(): void {
        for (const [node, mask] of this.masks) if (node.isValid) node.layer = mask;
        this.masks.clear();
        if (this.root?.isValid) this.root.active = false;
        for (const p of this.passes) if (p.camera.isValid) p.camera.enabled = false;
    }
    dispose(): void {
        this.disable();
        for (const { camera, texture, frame, outputs } of this.passes) {
            for (const sprite of outputs) if (sprite.isValid) sprite.spriteFrame = null;
            if (camera.isValid) {
                camera.targetTexture = null;
                camera.node.destroy();
            }
            frame?.destroy();
            texture.destroy();
        }
        this.passes.length = 0;
        this.root?.destroy();
        this.root = undefined;
    }
}
