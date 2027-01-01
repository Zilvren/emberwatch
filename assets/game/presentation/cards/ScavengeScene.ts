import { Color, Graphics, Material, Node, Sprite, UITransform, Vec4 } from 'cc';
import { fade } from '../effects/VictoryMotion';
import { rewardClips } from '../effects/RewardArt';
import { phrases } from '../InterfaceText';
import { alpha, button, lettering, part } from './RewardElements';
import { image, meadowMaterial, rewardFrame, RewardSheets } from './RewardSprites';

const say = phrases('Victory');
const ease = (a: number, b: number, t: number) => fade((t - a) / (b - a));
const mix = (a: number, b: number, t: number) => a + t * (b - a);
const placement = { x: 1152, y: 654, scale: .322 };
const sky = [[140, 21], [306, 15], [457, 33], [737, 70], [1155, 36], [1630, 66]];

/** The hit area, clasp and animation are local to the bag, not to a particular landscape. */
class TravelBag {
    private readonly frame: Sprite;
    private readonly hit: Node;
    private readonly spark: Node;
    private focused = false;
    private readonly closed = rewardFrame('closed');
    private readonly opened = rewardFrame('opened');

    constructor(parent: Node, private readonly sheets: RewardSheets) {
        const { width, height } = rewardClips.pack;
        const body = image(parent, 'closed', width, height);
        this.frame = body.getComponent(Sprite)!;
        this.hit = button(parent, 'victory-pack', 948, 638, value => { this.focused = value; });
        this.hit.setPosition(-75, 14);
        this.spark = image(parent, 'glint', 116, 116);
        this.spark.setPosition(-37, 145);
    }
    sample(elapsed: number, age: number, reduced: boolean, overlay: boolean) {
        const waiting = elapsed < 0;
        const length = rewardClips.pack.duration;
        const t = reduced ? length * fade(elapsed / .35) : elapsed;
        this.hit.active = waiting && !overlay;
        this.frame.spriteFrame = waiting ? this.closed : t >= length ? this.opened :
            this.sheets.frame('pack', t) ?? (t > length * .5 ? this.opened : this.closed);
        this.spark.active = waiting;
        if (!waiting) return;
        const glint = reduced ? 0 : Math.max(0, Math.cos((age - 3.12) * 1.2)) ** 35;
        alpha(this.spark, this.focused ? .94 : glint * .68);
        this.spark.angle = 14 + 25 * glint;
    }
}

export class ScavengeScene {
    readonly world: Node;
    private readonly title: Node;
    private readonly rule: Node;
    private readonly harvest: Node;
    private readonly wind: Material;
    private readonly air = new Vec4();
    private readonly patch: Node;
    private readonly bag: TravelBag;
    private readonly flowers: Node;
    private readonly stars: Node[];
    private readonly petals: Node[];
    private age = 0;
    private opening = -1;

    constructor(private readonly screen: Node, sheets: RewardSheets, restoredOpen: boolean) {
        if (restoredOpen) this.opening = this.age = 10;
        else sheets.request('pack');
        const world = this.world = part(screen, 'FlowerSlope', 1, 1);
        world.setSiblingIndex(0);
        const meadow = image(world, 'meadow', 1672, 941);
        meadow.setPosition(836, -470.5);
        this.wind = meadowMaterial();
        meadow.getComponent(Sprite)!.customMaterial = this.wind;
        this.stars = sky.map(([x, y]) => {
            const star = image(world, 'glint', 48, 48);
            star.setPosition(x, -y);
            star.angle = 14;
            return star;
        });
        this.patch = part(world, 'RestingPlace', 1, 1);
        this.patch.setPosition(placement.x, -placement.y);
        const bag = part(this.patch, 'TravelBag', 1, 1);
        bag.setScale(placement.scale, placement.scale, 1);
        this.bag = new TravelBag(bag, sheets);
        this.flowers = image(this.patch, 'flowers', 480, 134);
        this.petals = Array.from({ length: 21 }, () => image(world, 'petal', 40, 24));
        this.title = part(screen, 'Location', 1, 1);
        const place = lettering(this.title, 'Place', say('meadow'), 54, 340);
        const harvest = lettering(this.title, 'Harvest', say('harvest'), 23, 300);
        this.harvest = harvest.node;
        for (const label of [place, harvest]) {
            label.enableOutline = true;
            label.outlineWidth = 2;
            label.outlineColor = new Color(8, 30, 53, 180);
        }
        this.rule = part(this.title, 'Horizon', 222, 2);
        const line = this.rule.addComponent(Graphics);
        for (let i = -55; i <= 55; i++) {
            line.fillColor = new Color(255, 239, 207, Math.round(220 * ease(56, 37, Math.abs(i))));
            line.rect(i * 2 - 1, -1, 2.1, 2);
            line.fill();
        }
    }

    private camera(width: number, height: number, reduced: boolean) {
        const aspect = width / height;
        const narrow = 1 - ease(.78, 1.64, aspect), wide = ease(1.93, 3.25, aspect);
        const enter = reduced ? 0 : 1 - ease(0, 2.52, this.age);
        const open = reduced ? 0 : ease(0, 1.04, this.opening);
        const scale = Math.max(width / 1672, height / 941) *
            (1.002 + (.17 - .11 * narrow) * enter + (.24 - .13 * narrow) * open);
        const maxX = 1672 - width / scale, maxY = 941 - height / scale;
        const room = .06 * ease(.95, 1.52, aspect);
        const tx = placement.x - width / scale * (.69 - .155 * narrow - (.09 - .06 * narrow - room) * open);
        const ty = placement.y - height / scale * (.69 - wide * .08 - open * .09);
        const left = mix(Math.max(0, Math.min(maxX, tx)), maxX * .25, enter * (1 - narrow));
        const highest = Math.max(maxY * .02, placement.y + 111 - .96 * height / scale);
        const top = mix(Math.max(0, Math.min(maxY, ty)), highest, enter * (1 - wide));
        this.world.setScale(scale, scale, 1);
        this.world.setPosition(-width / 2 - left * scale, height / 2 + top * scale);
        const prop = Math.min(1, aspect * 1.54);
        this.patch.setScale(prop, prop, 1);
    }

    private breeze(t: number) {
        this.air.x = t;
        this.wind.setProperty('wind', this.air);
        this.flowers.setPosition(4 + 1.4 * Math.sin(t * 1.7), -85 + .44 * Math.cos(t * 1.7));
        this.stars.forEach((star, i) => {
            const glow = (.5 + .5 * Math.sin(t * (1 + .09 * i) + i * 17)) ** 6;
            star.setScale(.19 + .32 * glow, .23 + .34 * glow, 1);
            alpha(star, .08 + .77 * glow);
        });
        this.petals.forEach((petal, i) => {
            const d = ((i * 19 + 3) % 23) / 23;
            const phase = t * (1.3 + d) + i * 17;
            const x = (i * 461 + t * (43 + 91 * d * d)) % 1842 - 75 + Math.sin(phase) * 8;
            const y = 320 + 560 * d + 50 * Math.sin(3.9 * i) + (8 + 20 * d) * Math.cos(phase * .61) - Math.sin(.019 * x) * 8;
            const size = .068 + .22 * d * d;
            petal.setPosition(x, -y);
            petal.setScale(size, size * (.17 + .83 * Math.abs(Math.cos(phase))), 1);
            petal.angle = 39 * Math.sin(phase * 1.1) + phase * 24;
            alpha(petal, (.35 + d * .49) * (.67 + .33 * Math.sin(.74 * phase)));
        });
    }

    tick(dt: number, open: boolean, reduced: boolean, overlay: boolean) {
        this.age += dt;
        if (open) this.opening = Math.max(0, this.opening) + dt;
        const { width, height } = this.screen.getComponent(UITransform)!;
        this.camera(width, height, reduced);
        this.bag.sample(this.opening, this.age, reduced, overlay);
        this.breeze(reduced ? 0 : this.age);
        this.title.active = this.age < 3.14 && this.opening < .28 && !overlay;
        if (this.title.active) {
            const compact = width < height * 1.25;
            const k = compact ? Math.min(height / 1080, width / 414) : height / 922;
            this.title.setScale(k, k, 1);
            this.rule.setPosition(0, compact ? -35 : -42);
            this.rule.setScale(reduced ? 1 : ease(.16, .79, this.age), 1, 1);
            this.harvest.setPosition(0, compact ? -55 : -70);
            alpha(this.harvest, reduced ? 1 : ease(.36, .99, this.age));
            alpha(this.title, (reduced ? 1 : ease(.03, .66, this.age)) *
                (1 - ease(2.36, 3.14, this.age)) * (1 - ease(0, .28, this.opening)));
        }
        return this.opening - (reduced ? .35 : rewardClips.pack.duration);
    }

    dispose() {
        for (const node of [this.title, this.world]) {
            node.active = false;
            node.destroy();
        }
        this.wind.destroy();
    }
}
