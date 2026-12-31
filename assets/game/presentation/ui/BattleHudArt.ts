import { Color, Node, Sprite, SpriteFrame, UITransform, resources } from 'cc';
import layout from '../../../config/presentation/battle-hud.json';
import { sliceAtlasFrame } from '../cards/CardFaceAssets';

type HudPart = keyof typeof layout.frames;
const frames = new Map<HudPart, SpriteFrame>();
let loading: Promise<void> | undefined;
let stone: SpriteFrame | null = null;

/** The 04A sheet contains only decoration. Labels and input stay on the prefab. */
export function prepareBattleHud(): Promise<void> {
    if (loading) return loading;
    const atlas = new Promise<void>((resolve, reject) => {
        resources.load(layout.resource + '/spriteFrame', SpriteFrame, (error, sheet) => {
            if (error || !sheet) {
                reject(error ?? new Error('缺少战斗界面图集 ' + layout.resource));
                return;
            }
            sheet.addRef();
            for (const key of Object.keys(layout.frames) as HudPart[]) {
                const [x, y, w, h] = layout.frames[key].map(n => n * layout.density);
                const frame = sliceAtlasFrame(sheet, x, y, w, h);
                frame.name = 'battle-' + key;
                frames.set(key, frame);
            }
            resolve();
        });
    });
    const background = new Promise<void>(resolve => {
        resources.load(layout.navigation.stoneRail + '/spriteFrame', SpriteFrame, (error, frame) => {
            // The existing gradient remains usable if this optional painting is unavailable.
            if (!error && frame) {
                frame.addRef();
                stone = frame;
            }
            resolve();
        });
    });
    loading = Promise.all([atlas, background]).then(() => undefined);
    return loading;
}

/** Put the plate on the battle screen behind both relics and vitals. Only this
 * sprite is translucent; neither the HUD nor its hit areas inherits its tint. */
export function createStoneRail(screen: Node): Node | null {
    if (!stone) return null;
    const node = new Node('BattleStoneRail');
    node.active = false;
    node.parent = screen;
    node.layer = screen.layer;
    node.setSiblingIndex(screen.getChildByName('PlayerVitals')!.getSiblingIndex());
    node.addComponent(UITransform);
    const sprite = node.addComponent(Sprite);
    sprite.sizeMode = Sprite.SizeMode.CUSTOM;
    sprite.spriteFrame = stone;
    sprite.color = new Color(255, 255, 255, Math.round(255 * (1 - layout.navigation.transparency / 100)));
    return node;
}

export function battleFrame(key: HudPart): SpriteFrame {
    return frames.get(key)!;
}

export function applyBattleFrame(sprite: Sprite, key: HudPart): void {
    const [, , width, height] = layout.frames[key];
    sprite.sizeMode = Sprite.SizeMode.CUSTOM;
    sprite.spriteFrame = battleFrame(key);
    sprite.node.getComponent(UITransform)!.setContentSize(width, height);
}

/** A partner cloned from an already rendered enemy inherits the decoration. */
export function battleLayer(parent: Node, key: HudPart, index: number): Sprite {
    const name = 'BattleArt-' + key;
    let child = parent.getChildByName(name);
    if (!child) {
        child = new Node(name);
        child.layer = parent.layer;
        parent.addChild(child);
        child.addComponent(UITransform);
        child.addComponent(Sprite);
    }
    child.setSiblingIndex(index);
    const sprite = child.getComponent(Sprite)!;
    applyBattleFrame(sprite, key);
    return sprite;
}
