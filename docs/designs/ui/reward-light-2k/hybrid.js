import { moonlight } from './source/blue-light.js';
import { goldTrails } from './source/gold-trails.js';
import * as gold from './source/gold-light.js';
import { scarlet } from './source/red-light.js';

// Adapt the original drawing layers to the real card pivot. Only the moving
// layer is uploaded each tick; the halo uses one texture and vertex opacity.
function mount(cc, slot, clip) {
    const { light, scale, grade, layers, detail, reflection } = slot.light;
    const group = new cc.Node('Hybrid-' + grade);
    group.layer = light.node.layer;
    group.parent = layers ?? light.node;
    group.addComponent(cc.UITransform);
    group.setScale(scale, scale, 1);
    const root = new cc.Node('LightLayers');
    root.layer = group.layer;
    root.parent = group;
    root.addComponent(cc.UITransform);
    const cache = new Map();
    function sprite(parent, name, image) {
        const node = new cc.Node(name);
        node.layer = group.layer;
        node.parent = parent;
        node.addComponent(cc.UITransform);
        const view = node.addComponent(cc.Sprite);
        if (!cache.has(image)) {
            const texture = new cc.Texture2D();
            texture.image = new cc.ImageAsset(image);
            const frame = new cc.SpriteFrame();
            frame.texture = texture;
            frame.packable = false;
            cache.set(image, frame.addRef());
        }
        view.spriteFrame = cache.get(image);
        const tint = new cc.Color();
        return {
            node, view,
            tint(r, g, b, a) {
                tint.set(r, g, b, Math.round(255 * a));
                view.color = tint;
            },
        };
    }
    const stage = { sprite };
    const draw = grade === 'rare' ? moonlight(stage, root, gold.lightMap)
        : grade === 'scarce' ? goldTrails(stage, root, gold)
        : scarlet(stage, root, gold.lightMap);
    const offset = clip.offset;
    let last = -1;
    return {
        grade,
        textures: [...cache.keys()].map(c => [c.width, c.height]),
        display(hybrid, t) {
            light.enabled = !hybrid;
            if (detail) detail.enabled = reflection.enabled = !hybrid;
            group.active = hybrid;
            if (!hybrid) return;
            // Sample precisely the source instant used to bake the old frame,
            // including the gold loop's distinct 25 Hz cadence.
            const index = Math.floor((t / clip.duration % 1) * clip.frames);
            if (index !== last) draw(clip.duration * index / clip.frames + offset);
            last = index;
        },
    };
}

export async function prepare(clips) {
    const cc = await System.import('cc');
    const d = cc.director.getScene().getComponentInChildren('GameDirector');
    const v = d.renderer.rewards.victory;
    const foil = v.slots[2].view.card;
    if (!foil.fullBleed || !foil.supplyFace.film.node.activeInHierarchy) throw Error('Expected F1 red foil');
    const img = new Image();
    img.src = '/review/gate.png';
    await img.decode();
    const texture = new cc.Texture2D();
    texture.setMipFilter(cc.Texture2D.Filter.LINEAR);
    texture.image = new cc.ImageAsset(img);
    const frame = new cc.SpriteFrame();
    frame.texture = texture;
    frame.packable = false;
    const sprite = foil.supplyFace.illustration;
    sprite.spriteFrame = frame;
    foil.finishIllustration(sprite, frame);

    const layers = v.slots.map(slot => mount(cc, slot, clips[slot.light.grade]));
    const canvas = cc.game.canvas;
    const motion = new cc.Vec4();
    const director = cc.director;
    // Control both samples with one clock in this disposable page. Keeping
    // the exact same playfield avoids comparing two different gusts of wind.
    cc.game.pause();
    d.renderer.tickRewards = () => {};
    v.meadow.age = 6;
    v.meadow.opening = 2;
    v.meadow.wind.current.scene.elapsed = 6;
    v.pageAge = v.age = 5;
    const stats = layers.map(({ grade, textures }) => ({ grade, textures }));
    function sample(hybrid, t, png) {
        v.lightAge = t;
        v.meadow.age = 6 + t;
        v.meadow.wind.current.scene.elapsed = 6 + t;
        v.tick(0);
        motion.set(1, t - director.root.cumulativeTime, 0, 0);
        foil.supplyFace.finish.setProperty('foilMotion', motion);
        for (const layer of layers) layer.display(hybrid, t);
        let shot;
        director.once(cc.Director.EVENT_AFTER_DRAW, () => {
            shot = canvas.toDataURL(png ? 'image/png' : 'image/jpeg', .99).split(',')[1];
        });
        director.tick(0);
        if (!shot) throw Error('Missing game frame');
        return shot;
    }
    window.reviewPair = (t, png) => [sample(false, t, png), sample(true, t, png)];
    window.reviewPair(.01, false);
    return { stats, size: [canvas.width, canvas.height], cards: __survivalGame.rewards.cards };
}
