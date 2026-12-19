import {
    _decorator,
    Color,
    Component,
    Graphics,
    Label,
    Node,
    Tween,
    tween,
    UIOpacity,
    UITransform,
    Vec3,
} from 'cc';
import type { EnemyView } from '../../core/state/EnemyState';

const { ccclass } = _decorator;

const ATTACK_ACCENT = new Color(236, 112, 74, 255);
const ATTACK_GLOW = new Color(255, 176, 118, 255);
const GUARD_ACCENT = new Color(92, 202, 228, 255);
const GUARD_GLOW = new Color(184, 244, 255, 255);
const PLASTER_LIGHT = new Color(230, 226, 216, 255);
const PLASTER_MID = new Color(196, 192, 182, 255);
const PLASTER_DARK = new Color(138, 136, 131, 255);
const OUTLINE_DARK = new Color(36, 38, 42, 255);

interface WhiteboxSnapshot {
    intent: 'attack' | 'prepare';
    attack: number;
    hits: number;
    armor: number;
    intentArmor: number;
    intentGrowth: number;
    echo: string;
}

/** Procedural greybox/whitebox combat construct for prototyping live Same-Turn Echo mechanics. */
@ccclass('WhiteboxActor')
export class WhiteboxActor extends Component {
    private built = false;
    private bodyRig: Node | null = null;
    private bodyOpacity: UIOpacity | null = null;
    private bodyGraphics: Graphics | null = null;
    private ringGraphics: Graphics | null = null;
    private armorBadge: Node | null = null;
    private armorBg: Graphics | null = null;
    private armorLabel: Label | null = null;
    private statePill: Node | null = null;
    private stateBg: Graphics | null = null;
    private stateLabel: Label | null = null;
    private reducedMotion = false;
    private actionBusy = false;
    private flashTimer = 0;
    private pulsePhase = 0;
    private bobTime = 0;
    private state: WhiteboxSnapshot = {
        intent: 'attack',
        attack: 3,
        hits: 2,
        armor: 0,
        intentArmor: 0,
        intentGrowth: 0,
        echo: 'finale-guard',
    };

    onLoad(): void {
        this.ensureVisuals();
    }

    onEnable(): void {
        this.ensureVisuals();
        if (this.bodyOpacity) this.bodyOpacity.opacity = 255;
        this.bodyRig?.setPosition(0, 0, 0);
        this.bodyRig?.setScale(1, 1, 1);
        this.redraw();
    }

    onDisable(): void {
        this.cancel();
    }

    setReducedMotion(value: boolean): void {
        this.reducedMotion = value;
        if (value && !this.actionBusy && this.bodyRig) {
            this.bodyRig.setPosition(0, 0, 0);
            this.bodyRig.setScale(1, 1, 1);
        }
    }

    cancel(): void {
        if (this.bodyRig) Tween.stopAllByTarget(this.bodyRig);
        if (this.bodyOpacity) Tween.stopAllByTarget(this.bodyOpacity);
        if (this.statePill) Tween.stopAllByTarget(this.statePill);
        this.actionBusy = false;
        this.flashTimer = 0;
    }

    syncEnemy(member: EnemyView): void {
        this.ensureVisuals();
        const next: WhiteboxSnapshot = {
            intent: member.intent,
            attack: member.boosted ? member.strongAttack : member.attack,
            hits: Math.max(1, member.hits ?? 1),
            armor: member.armor ?? 0,
            intentArmor: member.intentArmor ?? 0,
            intentGrowth: member.intentGrowth ?? 0,
            echo: member.echo ?? '',
        };
        const changed =
            next.intent !== this.state.intent ||
            next.attack !== this.state.attack ||
            next.hits !== this.state.hits ||
            next.armor !== this.state.armor ||
            next.intentArmor !== this.state.intentArmor ||
            next.intentGrowth !== this.state.intentGrowth;
        this.state = next;
        if (changed) this.redraw();
    }

    pulseEchoShift(reduced = false): void {
        this.ensureVisuals();
        this.redraw();
        if (reduced || this.reducedMotion || !this.statePill) return;
        Tween.stopAllByTarget(this.statePill);
        this.statePill.setScale(1, 1, 1);
        tween(this.statePill)
            .to(0.11, { scale: new Vec3(1.16, 1.16, 1) }, { easing: 'backOut' })
            .to(0.16, { scale: new Vec3(1, 1, 1) }, { easing: 'sineInOut' })
            .start();
        this.pulsePhase = 1;
    }

    playProcedural(
        kind: 'attack' | 'hurt' | 'prepare' | 'death',
        reduced: boolean,
        impact?: () => void,
        complete?: () => void
    ): void {
        this.ensureVisuals();
        this.cancel();
        const rig = this.bodyRig!;
        const opacity = this.bodyOpacity!;
        if (reduced || this.reducedMotion) {
            if (kind === 'death') opacity.opacity = 0;
            impact?.();
            complete?.();
            return;
        }
        this.actionBusy = true;
        rig.setPosition(0, 0, 0);
        rig.setScale(1, 1, 1);
        opacity.opacity = 255;

        const finish = () => {
            this.actionBusy = false;
            if (kind !== 'death') {
                rig.setPosition(0, 0, 0);
                rig.setScale(1, 1, 1);
            }
            complete?.();
        };

        if (kind === 'attack') {
            tween(rig)
                .to(0.09, { position: new Vec3(26, 6, 0), scale: new Vec3(0.95, 1.05, 1) }, { easing: 'sineOut' })
                .to(0.11, { position: new Vec3(-86, 10, 0), scale: new Vec3(1.09, 0.94, 1) }, { easing: 'quadIn' })
                .call(() => impact?.())
                .to(0.08, { position: new Vec3(-52, 4, 0), scale: new Vec3(1.03, 0.98, 1) }, { easing: 'sineOut' })
                .to(0.16, { position: new Vec3(0, 0, 0), scale: new Vec3(1, 1, 1) }, { easing: 'sineInOut' })
                .call(finish)
                .start();
            return;
        }

        if (kind === 'hurt') {
            this.flashTimer = 0.14;
            this.redraw();
            tween(rig)
                .to(0.06, { position: new Vec3(26, 4, 0), scale: new Vec3(0.94, 1.04, 1) }, { easing: 'quadOut' })
                .call(() => impact?.())
                .to(0.14, { position: new Vec3(0, 0, 0), scale: new Vec3(1, 1, 1) }, { easing: 'sineInOut' })
                .call(finish)
                .start();
            return;
        }

        if (kind === 'prepare') {
            tween(rig)
                .to(0.14, { position: new Vec3(0, 18, 0), scale: new Vec3(1.07, 1.07, 1) }, { easing: 'sineOut' })
                .call(() => {
                    this.pulsePhase = 1;
                    impact?.();
                })
                .to(0.18, { position: new Vec3(0, 0, 0), scale: new Vec3(1, 1, 1) }, { easing: 'sineInOut' })
                .call(finish)
                .start();
            return;
        }

        // death
        tween(rig)
            .to(0.1, { position: new Vec3(18, -8, 0), scale: new Vec3(0.92, 0.92, 1) }, { easing: 'quadOut' })
            .call(() => impact?.())
            .to(0.24, { position: new Vec3(24, -46, 0), scale: new Vec3(0.7, 0.52, 1) }, { easing: 'quadIn' })
            .call(finish)
            .start();
        tween(opacity).delay(0.06).to(0.26, { opacity: 0 }, { easing: 'sineIn' }).start();
    }

    update(dt: number): void {
        if (!this.built) return;
        let dirty = false;
        if (this.flashTimer > 0) {
            this.flashTimer = Math.max(0, this.flashTimer - dt);
            dirty = true;
        }
        if (this.pulsePhase > 0) {
            this.pulsePhase = Math.max(0, this.pulsePhase - dt * 2.6);
            dirty = true;
        }
        if (!this.reducedMotion && !this.actionBusy && this.bodyRig) {
            this.bobTime += dt;
            const y = Math.sin(this.bobTime * 2.2) * 4.5;
            this.bodyRig.setPosition(0, y, 0);
            dirty = true;
        }
        if (dirty) this.redrawRingsAndBody();
    }

    inspect(): object {
        return {
            kind: 'whitebox-procedural',
            ...this.state,
        };
    }

    private ensureVisuals(): void {
        if (this.built) return;
        this.built = true;
        const layer = this.node.layer;

        // Ground shadow + whitebox calibration crosshairs
        const shadowNode = new Node('GroundShadow');
        shadowNode.layer = layer;
        shadowNode.parent = this.node;
        const shadowG = shadowNode.addComponent(Graphics);
        shadowG.fillColor = new Color(10, 12, 16, 130);
        shadowG.ellipse(0, 4, 96, 16);
        shadowG.fill();
        shadowG.strokeColor = new Color(210, 206, 196, 85);
        shadowG.lineWidth = 1.5;
        shadowG.moveTo(-76, 4);
        shadowG.lineTo(76, 4);
        shadowG.moveTo(0, -10);
        shadowG.lineTo(0, 18);
        shadowG.stroke();

        // Animated body container
        const rig = new Node('BodyRig');
        rig.layer = layer;
        rig.parent = this.node;
        this.bodyOpacity = rig.addComponent(UIOpacity);
        this.bodyRig = rig;

        const ringsNode = new Node('EchoRings');
        ringsNode.layer = layer;
        ringsNode.parent = rig;
        this.ringGraphics = ringsNode.addComponent(Graphics);

        const bodyNode = new Node('BodyArt');
        bodyNode.layer = layer;
        bodyNode.parent = rig;
        this.bodyGraphics = bodyNode.addComponent(Graphics);

        // Chest Armor badge (visible when armor > 0)
        const armorNode = new Node('ArmorBadge');
        armorNode.layer = layer;
        armorNode.parent = rig;
        armorNode.setPosition(0, 134, 0);
        this.armorBg = armorNode.addComponent(Graphics);
        const armorTextNode = new Node('ArmorText');
        armorTextNode.layer = layer;
        armorTextNode.parent = armorNode;
        armorTextNode.addComponent(UITransform).setContentSize(110, 32);
        const armorLabel = armorTextNode.addComponent(Label);
        armorLabel.fontSize = 20;
        armorLabel.lineHeight = 24;
        armorLabel.isBold = true;
        armorLabel.color = new Color(218, 248, 255, 255);
        armorLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
        armorLabel.verticalAlign = Label.VerticalAlign.CENTER;
        this.armorBadge = armorNode;
        this.armorLabel = armorLabel;

        // Live Echo State Pill (directly above head crown)
        const pillNode = new Node('StatePill');
        pillNode.layer = layer;
        pillNode.parent = rig;
        pillNode.setPosition(0, 270, 0);
        this.stateBg = pillNode.addComponent(Graphics);
        const pillTextNode = new Node('StateText');
        pillTextNode.layer = layer;
        pillTextNode.parent = pillNode;
        pillTextNode.addComponent(UITransform).setContentSize(236, 30);
        const stateLabel = pillTextNode.addComponent(Label);
        stateLabel.fontSize = 16;
        stateLabel.lineHeight = 22;
        stateLabel.isBold = true;
        stateLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
        stateLabel.verticalAlign = Label.VerticalAlign.CENTER;
        this.statePill = pillNode;
        this.stateLabel = stateLabel;

        // Subtle playtest rule reminder stacked cleanly above state pill (clear of player hand cards)
        const ruleNode = new Node('RuleHint');
        ruleNode.layer = layer;
        ruleNode.parent = this.node;
        ruleNode.setPosition(0, 304, 0);
        const ruleBg = ruleNode.addComponent(Graphics);
        ruleBg.fillColor = new Color(18, 20, 25, 175);
        ruleBg.roundRect(-124, -12, 248, 24, 7);
        ruleBg.fill();
        ruleBg.strokeColor = new Color(195, 190, 178, 72);
        ruleBg.lineWidth = 1.2;
        ruleBg.roundRect(-124, -12, 248, 24, 7);
        ruleBg.stroke();
        const ruleTextNode = new Node('RuleText');
        ruleTextNode.layer = layer;
        ruleTextNode.parent = ruleNode;
        ruleTextNode.addComponent(UITransform).setContentSize(242, 22);
        const ruleLabel = ruleTextNode.addComponent(Label);
        ruleLabel.fontSize = 12;
        ruleLabel.lineHeight = 16;
        ruleLabel.color = new Color(216, 211, 198, 232);
        ruleLabel.string = '攻牌收尾→多段 · 非攻收尾→护甲+成长';
        ruleLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
        ruleLabel.verticalAlign = Label.VerticalAlign.CENTER;

        this.redraw();
    }

    private redraw(): void {
        this.redrawRingsAndBody();
        this.redrawBadges();
    }

    private redrawRingsAndBody(): void {
        const g = this.bodyGraphics;
        const r = this.ringGraphics;
        if (!g || !r) return;

        const guardMode = this.state.intent === 'prepare';
        const accent = guardMode ? GUARD_ACCENT : ATTACK_ACCENT;
        const glow = guardMode ? GUARD_GLOW : ATTACK_GLOW;
        const flash = this.flashTimer > 0;
        const pulse = 1 + this.pulsePhase * 0.14 + Math.sin(this.bobTime * 3.1) * 0.025;

        // 1. Twin Reactive Echo Rings behind body
        r.clear();
        const rx = (guardMode ? 104 : 96) * pulse;
        const ry = (guardMode ? 116 : 90) * pulse;
        r.fillColor = new Color(accent.r, accent.g, accent.b, guardMode ? 34 : 28);
        r.ellipse(0, 138, rx, ry);
        r.fill();

        r.strokeColor = new Color(accent.r, accent.g, accent.b, 210);
        r.lineWidth = guardMode ? 3.5 : 3;
        if (guardMode) {
            this.drawHexagon(r, 0, 138, 108 * pulse);
            r.stroke();
            r.strokeColor = new Color(glow.r, glow.g, glow.b, 140);
            r.lineWidth = 1.8;
            this.drawHexagon(r, 0, 138, 122 * pulse);
            r.stroke();
        } else {
            r.ellipse(0, 138, 104 * pulse, 78 * pulse);
            r.stroke();
            r.strokeColor = new Color(glow.r, glow.g, glow.b, 165);
            r.lineWidth = 2;
            r.ellipse(0, 138, 76 * pulse, 104 * pulse);
            r.stroke();
        }

        // 2. Faceted Greybox Monolith Body
        g.clear();
        const lit = flash ? new Color(255, 255, 255, 255) : PLASTER_LIGHT;
        const mid = flash ? new Color(255, 248, 240, 255) : PLASTER_MID;
        const dark = flash ? new Color(235, 232, 228, 255) : PLASTER_DARK;

        // Lower pedestal / legs block
        this.fillPoly(g, [[-34, 18], [0, 8], [0, 86], [-44, 82]], lit);
        this.fillPoly(g, [[0, 8], [34, 18], [44, 82], [0, 86]], dark);
        this.strokePoly(g, [[-34, 18], [0, 8], [34, 18], [44, 82], [0, 86], [-44, 82]], OUTLINE_DARK, 2.2);

        // Main faceted torso prism
        this.fillPoly(g, [[-56, 86], [0, 74], [0, 198], [-48, 186]], lit);
        this.fillPoly(g, [[0, 74], [56, 86], [48, 186], [0, 198]], mid);
        this.fillPoly(g, [[-48, 186], [0, 198], [48, 186], [0, 206]], new Color(242, 239, 232, 255));
        this.strokePoly(g, [[-56, 86], [0, 74], [56, 86], [48, 186], [0, 206], [-48, 186]], OUTLINE_DARK, 2.5);

        // Subtle greybox measurement grid lines across torso
        g.strokeColor = new Color(70, 72, 78, 70);
        g.lineWidth = 1;
        g.moveTo(0, 74);
        g.lineTo(0, 206);
        g.moveTo(-52, 134);
        g.lineTo(52, 134);
        g.stroke();

        // Floating shoulder prisms (shift slightly inward in Guard mode, outward/forward in Attack mode)
        const sx = guardMode ? 62 : 74;
        const sy = guardMode ? 168 : 162;
        const tilt = guardMode ? 8 : -10;
        this.fillPoly(g, [[-sx - 18, sy - 14 + tilt], [-sx + 10, sy - 24], [-sx + 14, sy + 20], [-sx - 14, sy + 28 + tilt]], lit);
        this.strokePoly(g, [[-sx - 18, sy - 14 + tilt], [-sx + 10, sy - 24], [-sx + 14, sy + 20], [-sx - 14, sy + 28 + tilt]], OUTLINE_DARK, 2.2);

        this.fillPoly(g, [[sx - 10, sy - 24], [sx + 18, sy - 14 - tilt], [sx + 14, sy + 28 - tilt], [sx - 14, sy + 20]], dark);
        this.strokePoly(g, [[sx - 10, sy - 24], [sx + 18, sy - 14 - tilt], [sx + 14, sy + 28 - tilt], [sx - 14, sy + 20]], OUTLINE_DARK, 2.2);

        // Floating head octahedron
        this.fillPoly(g, [[-24, 224], [0, 206], [0, 246]], lit);
        this.fillPoly(g, [[0, 206], [24, 224], [0, 246]], dark);
        this.strokePoly(g, [[-24, 224], [0, 206], [24, 224], [0, 246]], OUTLINE_DARK, 2.4);

        // Head visor slit (glows with active Echo color)
        g.fillColor = glow;
        g.roundRect(-14, 222, 28, 5, 2.5);
        g.fill();

        // Chest Echo Core Crystal
        this.fillPoly(g, [[0, 162], [-22, 136], [0, 110], [22, 136]], accent);
        this.fillPoly(g, [[0, 152], [-11, 136], [0, 120], [11, 136]], glow);
        this.strokePoly(g, [[0, 162], [-22, 136], [0, 110], [22, 136]], OUTLINE_DARK, 2);

        // Active Armor Hex Shield Shell when carrying armor > 0
        if (this.state.armor > 0) {
            g.fillColor = new Color(92, 202, 228, 42);
            this.drawHexagon(g, 0, 136, 86);
            g.fill();
            g.strokeColor = new Color(152, 236, 255, 235);
            g.lineWidth = 3.2;
            this.drawHexagon(g, 0, 136, 86);
            g.stroke();
        }
    }

    private redrawBadges(): void {
        const guardMode = this.state.intent === 'prepare';
        const accent = guardMode ? GUARD_ACCENT : ATTACK_ACCENT;

        if (this.stateBg && this.stateLabel) {
            const text = guardMode
                ? `即时回响 · 护甲 +${this.state.intentArmor} / 攻 +${this.state.intentGrowth}`
                : `即时回响 · 多段 ${this.state.attack}×${this.state.hits}`;
            this.stateLabel.string = text;
            this.stateLabel.color = guardMode
                ? new Color(196, 245, 255, 255)
                : new Color(255, 214, 188, 255);
            const w = guardMode ? 228 : 196;
            const h = 30;
            this.stateBg.clear();
            this.stateBg.fillColor = guardMode
                ? new Color(18, 36, 46, 225)
                : new Color(46, 22, 18, 225);
            this.stateBg.roundRect(-w / 2, -h / 2, w, h, 10);
            this.stateBg.fill();
            this.stateBg.strokeColor = accent;
            this.stateBg.lineWidth = 2;
            this.stateBg.roundRect(-w / 2, -h / 2, w, h, 10);
            this.stateBg.stroke();
        }

        if (this.armorBadge && this.armorBg && this.armorLabel) {
            const hasArmor = this.state.armor > 0;
            this.armorBadge.active = hasArmor;
            if (hasArmor) {
                this.armorLabel.string = `护甲 ${this.state.armor}`;
                const w = 96;
                const h = 30;
                this.armorBg.clear();
                this.armorBg.fillColor = new Color(14, 38, 52, 238);
                this.armorBg.roundRect(-w / 2, -h / 2, w, h, 9);
                this.armorBg.fill();
                this.armorBg.strokeColor = GUARD_GLOW;
                this.armorBg.lineWidth = 2.2;
                this.armorBg.roundRect(-w / 2, -h / 2, w, h, 9);
                this.armorBg.stroke();
            }
        }
    }

    private fillPoly(g: Graphics, pts: readonly [number, number][], color: Color): void {
        g.fillColor = color;
        g.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
        g.close();
        g.fill();
    }

    private strokePoly(
        g: Graphics,
        pts: readonly [number, number][],
        color: Color,
        width: number
    ): void {
        g.strokeColor = color;
        g.lineWidth = width;
        g.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
        g.close();
        g.stroke();
    }

    private drawHexagon(g: Graphics, cx: number, cy: number, radius: number): void {
        for (let i = 0; i < 6; i++) {
            const angle = (Math.PI / 3) * i - Math.PI / 2;
            const x = cx + Math.cos(angle) * radius;
            const y = cy + Math.sin(angle) * radius;
            if (i === 0) g.moveTo(x, y);
            else g.lineTo(x, y);
        }
        g.close();
    }
}
