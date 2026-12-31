// Cocos-only review. The native button travels with its picture and still receives all events.
function material(width, height, split, plate, texture) {
    const px = 3;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * px);
    canvas.height = Math.round(height * px);
    const g = canvas.getContext('2d');
    g.scale(px, px);
    const fade = (x, y, x1, y1, inks) => {
        const f = g.createLinearGradient(x, y, x1, y1);
        inks.forEach(([stop, color]) => f.addColorStop(stop, color));
        return f;
    };
    const y = height - 8.5;
    if (plate) {
        // A shallow shelf cut into the sky. It bleeds past the right and upper edges.
        const slab = new Path2D();
        slab.moveTo(3, -6);
        slab.lineTo(16, y - 18);
        slab.quadraticCurveTo(18, y - 8, 31, y - 6);
        slab.lineTo(58, y);
        slab.lineTo(width + 5, y);
        slab.lineTo(width + 5, -6);
        const light = fade(7, y, width, y, [
            [0, '#82664d'],
            [0.08, '#d4b689'],
            [0.21, '#a78965'],
            [0.58, '#584d43'],
            [0.88, '#a08c70'],
            [1, '#816849'],
        ]);
        g.save();
        g.shadowColor = '#040914c9';
        g.shadowBlur = px * 4;
        g.shadowOffsetY = px * 3;
        g.fillStyle = '#121928';
        g.fill(slab);
        g.restore();
        g.save();
        g.clip(slab);
        g.drawImage(texture, 0, 0, width, height * 3.4);
        g.fillStyle = fade(0, 0, 0, height, [
            [0, '#080e1de8'],
            [0.5, '#0c1822bb'],
            [0.94, '#101827dd'],
            [1, '#1e2232cf'],
        ]);
        g.fillRect(0, 0, width, height);
        g.restore();
        g.strokeStyle = '#060b15';
        g.lineWidth = 3.65;
        g.stroke(slab);
        g.strokeStyle = light;
        g.lineWidth = 1.16;
        g.stroke(slab);
        g.beginPath();
        g.moveTo(10, 3);
        g.lineTo(21, y - 18);
        g.quadraticCurveTo(22, y - 11, 32, y - 10);
        g.lineTo(59, y - 4.1);
        g.lineTo(width, y - 4.1);
        g.strokeStyle = fade(0, 0, width, 0, [
            [0, '#9e877744'],
            [0.22, '#91807166'],
            [0.6, '#af926b15'],
            [1, '#9e84605c'],
        ]);
        g.lineWidth = 0.9;
        g.stroke();
    } else {
        const zone = fade(0, 0, width, 0, [
            [0, '#05101f00'],
            [0.22, '#070f1d4d'],
            [1, '#03091769'],
        ]);
        g.fillStyle = zone;
        g.fillRect(0, 0, width, height);
        g.globalCompositeOperation = 'destination-in';
        g.fillStyle = fade(0, 0, 0, height, [
            [0, '#000'],
            [0.43, '#000'],
            [1, '#0000'],
        ]);
        g.fillRect(0, 0, width, height);
        g.globalCompositeOperation = 'source-over';
    }
    const c = (height - 8) / 2;
    const pen = fade(0, c - 19, 0, c + 19, [
        [0, '#b59c7100'],
        [0.52, '#dac39ab0'],
        [1, '#90704f00'],
    ]);
    g.fillStyle = pen;
    g.fillRect(split - 0.55, c - 19, 1.1, 38);
    // Keep the edge of the partial texture transparent under linear sampling.
    g.globalCompositeOperation = 'destination-in';
    g.fillStyle = fade(0, height - 6, 0, height, [
        [0, '#000'],
        [0.76, '#0000'],
        [1, '#0000'],
    ]);
    g.fillRect(0, 0, width, height);
    return canvas;
}

export async function mount({ review, controls, hud, spriteFor }) {
    const texture = new Image();
    texture.src = '/pile-bluestone.svg';
    await texture.decode();
    const transform = (n) => n.getComponent('cc.UITransform');
    const parent = hud.node;
    const ornament = new cc.Node('StudyRail');
    ornament.layer = parent.layer;
    ornament.parent = parent;
    ornament.addComponent(transform(parent).constructor);
    ornament.setSiblingIndex(1);
    const surface = ornament.addComponent(cc.Sprite);
    surface.sizeMode = cc.Sprite.SizeMode.CUSTOM;
    const frames = new Map();
    function apply() {
        if (!hud.battleRail || !parent?.isValid) return;
        const mode = review.selected;
        const segmented = mode === 'B' || mode === 'C';
        const dock = mode === 'C';
        const { width, height, sections, utilities } = hud.geometry;
        const deck = sections[4],
            last = utilities.length - 1;
        const freeSpace = Math.max(
            0,
            utilities[0].x - deck.x - (deck.width + utilities[0].width) / 2
        );
        const groupShift = segmented ? Math.min(5, freeSpace * 0.38) : 0;
        const shift = [groupShift, -groupShift, groupShift, -groupShift];
        const slots = [deck, utilities[0], utilities[1], utilities[last]];
        controls.forEach(({ node, button }, i) => {
            if (!i) node.setPosition(shift[0], 0);
            else node.setPosition(slots[i].x + shift[i], slots[i].y);
            button.refreshInteractable();
        });
        ornament.active = segmented;
        if (!segmented) return;
        const left = deck.x - deck.width * 0.5 - 30;
        const w = Math.ceil(width / 2 - left) + 2,
            h = Math.ceil(2 * (height / 2 - deck.y)) + 12;
        const middle = (slots[1].x + slots[2].x) * 0.5 - left;
        const key = [w, h, middle, dock].join('/');
        if (!frames.has(key)) frames.set(key, spriteFor(material(w, h, middle, dock, texture)));
        surface.spriteFrame = frames.get(key);
        transform(ornament).setContentSize(w, h);
        ornament.setPosition(left + w / 2, height / 2 - h / 2 + 3);
    }
    const select = review.set;
    review.set = (code) => {
        select(code);
        apply();
    };
    apply();
    window.addEventListener('resize', () => setTimeout(apply, 375));
}
