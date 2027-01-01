import {Color, Node, resources, Sprite, SpriteFrame, UITransform} from 'cc';
import config from '../../../config/presentation/battle-hud.json';

// Both views borrow this one optional painting. The controls remain opaque siblings.
let stone: SpriteFrame | null = null;
let loading: Promise<void> | undefined;
export function prepareStoneRail(): Promise<void> {
    return loading ??= new Promise<void>(resolve => {
        resources.load(config.navigation.stoneRail + '/spriteFrame', SpriteFrame, (err, frame) => {
            if (!err && frame) {
                frame.addRef();
                stone = frame;
            }
            resolve();
        });
    });
}

export function createStoneRail(parent: Node, name: string, transparency: number): Node | null {
    if (!stone) return null;
    const node = new Node(name);
    node.parent = parent;
    node.layer = parent.layer;
    node.setSiblingIndex(0);
    node.addComponent(UITransform);
    const sprite = node.addComponent(Sprite);
    sprite.sizeMode = Sprite.SizeMode.CUSTOM;
    sprite.spriteFrame = stone;
    sprite.color = new Color(255,255,255,Math.round(255 * (1 - transparency / 100)));
    return node;
}
