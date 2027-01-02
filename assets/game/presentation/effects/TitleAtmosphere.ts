import {
    Color,
    EffectAsset,
    EventMouse,
    game,
    Material,
    Node,
    resources,
    screen,
    Sprite,
    SpriteFrame,
    sys,
    Texture2D,
    UITransform,
    Vec4,
} from 'cc';
import motion from '../../../config/presentation/motion.json';
import { createRadialLight } from './RadialLight';
import { DESK_HEIGHT, DESK_WIDTH, TitleMotion, dustOrigins, dustSize } from './TitleMotion';
import { titleDustAtlas, dustSide } from './TitleDust';
import { sliceAtlasFrame } from '../cards/CardFaceAssets';

/** Desk-local lights and dust move with their source. The menu is a stationary sibling. */
export class TitleAtmosphere {
    private readonly scene = new TitleMotion(motion.title);
    private readonly soft = createRadialLight();
    private readonly layer = new Node('DeskLight');
    private readonly sprites: Sprite[] = [];
    private readonly atlas = new Texture2D();
    private readonly tiles: SpriteFrame[] = [];
    private readonly motes: Sprite[] = [];
    private readonly tint = new Color();
    private cover = 1;
    private readonly painting: Sprite;
    private readonly sky = new Vec4();
    private skyMaterial?: Material;
    private disposed = false;

    constructor(
        private readonly desk: Node,
        private readonly reduced: () => boolean
    ) {
        this.painting = desk.getComponent(Sprite)!;
        resources.load('art/title-window', EffectAsset, (error, effect) => {
            if (this.disposed || !this.painting.isValid) return;
            if (!effect || error) {
                console.warn('[title] Window effect unavailable', error);
                return;
            }
            this.skyMaterial = new Material();
            this.skyMaterial.initialize({ effectAsset: effect });
        });
        this.layer.layer = desk.layer;
        this.layer.addComponent(UITransform).setContentSize(DESK_WIDTH, DESK_HEIGHT);
        desk.addChild(this.layer);
        for (const light of this.scene.lights) {
            const node = new Node(light === this.scene.crystal ? 'Crystal' : 'Moon');
            node.layer = desk.layer;
            this.layer.addChild(node);
            node.addComponent(UITransform).setContentSize(light.radius * 2, light.radius * 2);
            const sprite = node.addComponent(Sprite);
            sprite.sizeMode = Sprite.SizeMode.CUSTOM;
            sprite.spriteFrame = this.soft.frame;
            this.sprites.push(sprite);
        }
        this.bindDust();
        if (sys.isBrowser) {
            game.canvas?.addEventListener('pointermove', this.pointer);
            game.canvas?.addEventListener('pointerleave', this.returnToCenter);
            window.addEventListener('blur', this.returnToCenter);
        } else {
            desk.parent!.on(Node.EventType.MOUSE_MOVE, this.mouse, this, true);
            desk.parent!.on(Node.EventType.MOUSE_LEAVE, this.returnToCenter, this);
        }
    }

    private bindDust() {
        const { width, height, frames, data } = titleDustAtlas();
        this.atlas.reset({ width, height, format: Texture2D.PixelFormat.RGBA8888 });
        this.atlas.uploadData(data);
        const sheet = new SpriteFrame();
        sheet.texture = this.atlas;
        sheet.packable = false;
        this.tiles.push(sheet);
        // All surfaces render before any moving highlight so adjacent motes never
        // clip one another. Both parts use the same texture and registration.
        for (const moving of [false, true]) {
            frames.forEach(({ x, y, movingY }, i) => {
                const node = new Node(moving ? 'Dust' : 'Surface');
                node.layer = this.layer.layer;
                this.layer.addChild(node);
                node.addComponent(UITransform).setContentSize(dustSize, dustSize);
                const sprite = node.addComponent(Sprite);
                sprite.sizeMode = Sprite.SizeMode.CUSTOM;
                const frame = sliceAtlasFrame(sheet, x, moving ? movingY : y, dustSide, dustSide);
                this.tiles.push(frame);
                sprite.spriteFrame = frame;
                const at = dustOrigins[i];
                node.setPosition(at.x - DESK_WIDTH / 2, DESK_HEIGHT / 2 - at.y);
                if (moving) this.motes.push(sprite);
            });
        }
    }

    private pointer = (event: PointerEvent) => {
        const rect = game.canvas?.getBoundingClientRect();
        if (!rect?.width || !rect.height || event.pointerType === 'touch') return;
        this.scene.point(
            (event.clientX - rect.left) / rect.width,
            (event.clientY - rect.top) / rect.height
        );
    };
    private mouse(event: EventMouse) {
        const { width, height } = screen.windowSize;
        if (width && height)
            this.scene.point(event.getLocationX() / width, 1 - event.getLocationY() / height);
    }
    private returnToCenter = () => this.scene.point();

    fit(width: number, height: number) {
        this.cover = Math.max(width / DESK_WIDTH, height / DESK_HEIGHT);
        this.applyScale(!this.reduced());
        this.update(0);
    }
    private applyScale(active: boolean) {
        this.layer.active = active;
        const scale = this.cover * (active ? this.scene.overscan : 1);
        this.desk.setScale(scale, scale, 1);
        if (!active) {
            if (this.painting.customMaterial === this.skyMaterial)
                this.painting.customMaterial = null;
            this.scene.center();
            this.desk.setPosition(0, 0);
        }
    }
    update(dt: number) {
        const active = !this.reduced();
        if (active !== this.layer.active) this.applyScale(active);
        if (!active) return;
        this.scene.advance(dt);
        if (this.skyMaterial) {
            const night = this.scene.night;
            this.skyMaterial.setProperty(
                'night',
                this.sky.set(night[0], night[1], night[2], night[3])
            );
            if (this.painting.customMaterial !== this.skyMaterial)
                this.painting.customMaterial = this.skyMaterial;
        }
        this.desk.setPosition(this.cover * this.scene.x, -this.cover * this.scene.y);
        for (let i = 0; i < this.sprites.length; i++) {
            const { x, y, r, g, b, alpha } = this.scene.lights[i];
            const s = this.sprites[i];
            s.node.setPosition(x - DESK_WIDTH / 2, DESK_HEIGHT / 2 - y);
            s.color = this.tint.set(r, g, b, Math.round(alpha * 255));
        }
        for (let i = 0; i < this.motes.length; i++) {
            const { x, y, alpha } = this.scene.dust[i];
            const sprite = this.motes[i];
            sprite.node.setPosition(x - DESK_WIDTH / 2, DESK_HEIGHT / 2 - y);
            sprite.color = this.tint.set(255, 255, 255, Math.round(alpha * 255));
        }
    }
    dispose() {
        this.disposed = true;
        if (this.painting.isValid && this.painting.customMaterial === this.skyMaterial)
            this.painting.customMaterial = null;
        this.skyMaterial?.destroy();
        if (sys.isBrowser) {
            game.canvas?.removeEventListener('pointermove', this.pointer);
            game.canvas?.removeEventListener('pointerleave', this.returnToCenter);
            window.removeEventListener('blur', this.returnToCenter);
        } else {
            this.desk.parent?.off(Node.EventType.MOUSE_MOVE, this.mouse, this, true);
            this.desk.parent?.off(Node.EventType.MOUSE_LEAVE, this.returnToCenter, this);
        }
        this.soft.frame.destroy();
        this.soft.texture.destroy();
        for (const frame of this.tiles) frame.destroy();
        this.atlas.destroy();
    }
}
