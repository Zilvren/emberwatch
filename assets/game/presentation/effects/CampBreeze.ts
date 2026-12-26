import {
    Color,
    EffectAsset,
    Graphics,
    Material,
    Node,
    resources,
    Sprite,
    UITransform,
    Vec4,
} from 'cc';
import camp from '../../../config/presentation/camp-presentation.json';

const { breeze, plate } = camp;
const [width, height] = plate.size;

type Stem = { x: number; y: number; height: number; lean: number; phase: number; bright: boolean };

/** Local to the gate illustration. The background, vegetation and inscriptions
 * inherit the same scaling, independently of the cropped screen bounds. */
export class CampBreeze {
    private readonly air: Graphics;
    private readonly material = new Material();
    private readonly grass: Stem[] = [];
    private readonly ink = new Color();
    private readonly clock = new Vec4();
    private readonly focus = new Vec4();
    private readonly glints = new Vec4();
    private readonly weather = new Vec4();
    private loaded = false;
    private requested = false;
    private disposed = false;
    private elapsed = 0;
    private night = false;
    private active = false;
    private overlayTime = 0;

    constructor(private readonly painting: Sprite) {
        const n = new Node('CampAir');
        n.layer = painting.node.layer;
        painting.node.addChild(n);
        n.setSiblingIndex(0);
        n.addComponent(UITransform).setContentSize(width, height);
        this.air = n.addComponent(Graphics);
        n.active = false;
        // Stable spacing when returning from a station. Do not touch gameplay RNG.
        let seed = 41;
        const sample = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
        for (const [start, end, base, slope, size, count] of breeze.grassBeds) {
            for (let i = 0; i < count; i++) {
                const x = start + sample() * (end - start);
                this.grass.push({
                    x,
                    y: base + slope * (x - start) + sample() * 7,
                    height: size * (0.36 + 0.65 * sample()),
                    lean: sample() * 0.91 + 0.05,
                    phase: sample() * 1.24,
                    bright: sample() > 0.45,
                });
            }
        }
    }

    private prepare(): void {
        if (this.requested) return;
        this.requested = true;
        resources.load(breeze.effect, EffectAsset, (error, effect) => {
            if (this.disposed || !this.painting.isValid) return;
            if (error || !effect) {
                console.warn('[camp] Using still illustration', error);
                return;
            }
            const { arch, obelisk } = breeze;
            this.material.initialize({ effectAsset: effect });
            this.material.setProperty(
                'arch',
                new Vec4(arch.x, arch.base, arch.radius, arch.height)
            );
            this.material.setProperty(
                'tree',
                new Vec4(obelisk.x, obelisk.base, obelisk.height, obelisk.cycle)
            );
            this.loaded = true;
        });
    }

    fit(night: boolean): void {
        this.night = night;
        const env = night ? breeze.night : breeze.day;
        this.weather.set(env.lake, env.mist, env.runes, env.clouds);
        if (this.loaded) this.material.setProperty('weather', this.weather);
        const size = this.painting.node.getComponent(UITransform)!;
        this.air.node.setPosition(-size.width * 0.5, size.height * 0.5);
        this.air.node.setScale(size.width / width, -size.height / height, 1);
    }

    stop(): void {
        if (!this.active) return;
        this.active = false;
        if (this.air.isValid) this.air.node.active = false;
        if (this.painting.isValid && this.painting.customMaterial === this.material)
            this.painting.customMaterial = null;
        this.focus.set(0, 0, 0, 0);
        this.glints.set(0, 0, 0, 0);
    }

    dispose(): void {
        this.stop();
        this.disposed = true;
        if (this.air.isValid) this.air.node.destroy();
        this.material.destroy();
    }

    update(
        dt: number,
        gate: boolean,
        skills: boolean,
        journal: boolean,
        scales: boolean,
        chest: boolean
    ): void {
        if (!this.loaded) {
            this.prepare();
            return;
        }
        if (!this.active) {
            this.active = true;
            this.material.setProperty('weather', this.weather);
            this.painting.customMaterial = this.material;
            this.air.node.active = true;
            this.overlayTime = 1;
        }
        this.elapsed += dt;
        const t = this.elapsed;
        const blend = 1 - Math.exp(-dt * 6.8);
        const f = this.focus,
            lights = this.glints;
        f.x += (Number(gate) - f.x) * blend;
        f.y += (Number(skills) - f.y) * blend;
        f.z += (Number(journal) - f.z) * blend;
        f.w += (Number(scales) - f.w) * blend;
        lights.x += (Number(chest) - lights.x) * blend;
        const sweep = 0.5 + 0.5 * Math.sin(t * 2.28);
        lights.y = f.w * (0.28 + 0.72 * sweep);
        lights.z = f.w * (1 - 0.72 * sweep);
        lights.w = lights.x * (0.72 + 0.28 * Math.sin(t * 2.54));
        this.material.setProperty(
            'clockAndPlate',
            this.clock.set(t, Number(this.night), width, height)
        );
        this.material.setProperty('focus', f);
        this.material.setProperty('glints', lights);

        // Keep the small geometry on an independent frame budget.
        this.overlayTime += dt;
        if (this.overlayTime < 1 / 40) return;
        this.overlayTime %= 1 / 40;
        this.air.clear();
        this.verge(t);
        this.motes(t);
        if (!this.night) this.flight(t);
    }

    private color(r: number, g: number, b: number, a: number): void {
        this.ink.set(r, g, b, Math.round(a));
        this.air.fillColor = this.ink;
    }

    private verge(t: number): void {
        const g = this.air;
        for (const bright of [false, true]) {
            if (bright) {
                if (this.night) this.color(150, 182, 146, 85);
                else this.color(202, 219, 119, 115);
            } else if (this.night) this.color(9, 30, 45, 72);
            else this.color(61, 94, 47, 92);
            for (const s of this.grass) {
                if (s.bright !== bright) continue;
                const wind = t * 1.66 - s.x * 0.015 - s.y * 0.004 + s.phase;
                const turn = 0.18 * Math.sin(wind) + 0.065 * Math.cos(2.39 * wind);
                const first = s.lean + 0.35 * turn;
                const tip = s.lean + 0.33 + turn;
                const mx = s.x + 0.5 * s.height * Math.sin(first),
                    my = s.y - 0.5 * s.height * Math.cos(first);
                const dx = 0.5 * s.height * Math.sin(tip),
                    dy = 0.5 * s.height * Math.cos(tip);
                const w = 0.44 + 0.031 * s.height;
                g.moveTo(s.x, s.y);
                g.lineTo(mx - w, my);
                g.lineTo(mx + dx, my - dy);
                g.lineTo(mx + w, my + 0.34);
                g.close();
            }
            g.fill();
        }
    }

    private motes(t: number): void {
        const g = this.air;
        const { arch } = breeze;
        const n = this.night ? breeze.night.motes : breeze.day.motes;
        for (let i = 0; i < n; i++) {
            const age = (t / (4.8 + ((i * 1.37) % 4)) + i * 0.618034) % 1;
            const light = Math.sin(age * Math.PI) ** 2;
            if (light < 0.055) continue;
            const x =
                arch.x + (arch.radius - 15) * Math.sin(i * 29.3) + 7 * Math.sin(i * 17 + t * 0.72);
            const y = arch.base - 4 - age * (101 + 74 * ((i * 0.731) % 1));
            const r = 0.51 + 0.22 * (i % 4);
            const a = light * (0.66 + 0.28 * this.focus.x) * (0.71 + 0.26 * Math.cos(t * 1.73 + i));
            this.color(94, 176, 234, 42 * a);
            g.circle(x, y, r * 2.9);
            g.fill();
            this.color(191, 225, 248, 202 * a);
            g.circle(x, y, r);
            g.fill();
        }
        // Fine seeds catch light only above the banks. Leave the walkway clear.
        for (let i = 0; i < 20; i++) {
            const age = (t / (4.7 + (i % 6) * 0.61) + i * 0.38197) % 1;
            const x = (i % 2 ? 646 : 1427) + ((i * 41) % 147) + age * 79;
            const y = 449 - ((i * 13) % 41) - age * 49 + 7 * Math.sin(i + t * 1.2);
            const a = Math.sin(Math.PI * age) ** 2;
            this.color(255, 243, 185, a * (this.night ? 94 : 133));
            g.ellipse(x, y, 0.86 + (i % 4) * 0.21, 0.82);
            g.fill();
        }
    }

    /** A distant flock crosses the sky with gliding intervals between wingbeats. */
    private flight(t: number): void {
        const { start, duration, period, birds } = breeze.flight;
        if (t < start) return;
        const phase = (t - start) % period;
        if (phase > duration) return;
        const u = phase / duration,
            g = this.air;
        const alpha = Math.min(1, u * 7, (1 - u) * 6);
        for (const [i, [lag, dy, scale]] of birds.entries()) {
            const x = 44 + 822 * u + lag;
            const y = 212 - 147 * u - 36 * Math.sin(u * Math.PI) + dy + 4 * Math.sin(t * 0.98 + i);
            const r = (6.1 + 2.3 * Math.sin(u * Math.PI)) * scale;
            const glide = Math.max(0, Math.sin(t * 1.91 + i * 0.52));
            const beat = glide * Math.sin(t * (15.6 + i * 0.72) + i * 1.83);
            const roll = 0.14 * Math.sin(2.1 * t + i);
            this.color(41, 68, 96, alpha * (105 + 54 * scale));
            g.ellipse(x, y, r * 0.35, r * 0.118);
            g.fill();
            for (const side of [-1, 1]) {
                const bend = 0.24 + 0.39 * beat + side * roll;
                const wrist = x + side * r * 0.55,
                    wy = y - bend * r;
                const tipX = x + side * r * (1 - 0.16 * Math.abs(beat)),
                    tipY = y - r * (0.08 + 0.9 * beat + side * roll);
                g.moveTo(x - r * 0.13, y);
                g.lineTo(wrist, wy - r * 0.098);
                g.lineTo(tipX, tipY);
                g.lineTo(wrist, wy + r * 0.099);
                g.lineTo(x + r * 0.12, y + r * 0.105);
                g.close();
            }
            g.fill();
        }
    }
}
