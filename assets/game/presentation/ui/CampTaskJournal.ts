import { pigment } from '../Palette';
import { _decorator, Component, Graphics, Node, Sprite, Color, UIOpacity, UITransform, Vec3 } from 'cc';
import { ButtonPresentation } from './ButtonPresentation';
import type { ButtonState } from './ButtonStyle';
import { phrases } from '../../core/content/GameText';
const say = phrases('CampTaskJournal');
const { ccclass, property } = _decorator;

@ccclass('CampTaskJournal')
export class CampTaskJournal extends Component {
    @property(Node) spread: Node = null!;
    @property(Node) hinge: Node = null!;
    @property(Sprite) turningLeaf: Sprite = null!;
    @property(UIOpacity) writing: UIOpacity = null!;
    @property(ButtonPresentation) sound: ButtonPresentation = null!;
    @property(Graphics) seal: Graphics = null!;
    @property(ButtonPresentation) closeTab: ButtonPresentation = null!;
    @property(Sprite) ribbon: Sprite = null!;
    private readonly source = new Vec3();
    private readonly paper = new Color();
    private elapsed = 1;
    private muted = false;
    private soundState?: ButtonState;
    private tabState?: ButtonState;
    private reduced = false;

    openFrom(world: Readonly<Vec3>, reduced: boolean): void {
        this.reduced = reduced;
        this.spread.parent!.getComponent(UITransform)!.convertToNodeSpaceAR(world, this.source);
        this.elapsed = reduced ? 1 : 0;
        this.pose();
    }
    finishOpening(): void {
        this.reduced = true;
        if (this.elapsed >= 1) return;
        this.elapsed = 1;
        this.pose();
    }
    update(dt: number): void {
        if (this.soundState !== this.sound.state) this.drawSoundSeal();
        if (this.tabState !== this.closeTab.state) this.shadeBookmark();
        if (this.elapsed >= 1) return;
        this.elapsed = Math.min(1, this.elapsed + dt / 0.78);
        this.pose();
    }
    setMuted(muted: boolean): void {
        if (muted === this.muted && this.soundState === this.sound.state) return;
        this.muted = muted;
        this.drawSoundSeal();
    }
    private drawSoundSeal(): void {
        const g = this.seal;
        this.soundState = this.sound.state;
        const marked = this.soundState !== 'normal';
        const ink = new Color().fromHEX(marked ? pigment.CampTaskJournal.drawSoundSealInk : pigment.CampTaskJournal.drawSoundSealInk2);
        this.sound.caption!.string = this.muted ? say('muted') : say('enabled');
        this.sound.caption!.color = ink;
        g.clear();
        g.strokeColor = ink;
        g.lineWidth = marked ? 2.4 : 1.8;
        g.ellipse(0, 0, 16, 17);
        g.stroke();
        if (marked) {
            g.ellipse(0, 0, 20, 21);
            g.stroke();
        }
        // A small handbell impressed into the page.
        g.moveTo(-9, -5);
        g.quadraticCurveTo(-5, -1, -5, 4);
        g.bezierCurveTo(-5, 11, 5, 11, 5, 4);
        g.quadraticCurveTo(5, -1, 9, -5);
        g.quadraticCurveTo(0, -8, -9, -5);
        g.stroke();
        g.fillColor = ink;
        g.circle(0, -9, 1.8);
        g.fill();
        if (this.muted) {
            g.moveTo(-11, -12);
            g.lineTo(11, 12);
            g.stroke();
        }
    }
    private shadeBookmark(): void {
        this.tabState = this.closeTab.state;
        const marked = this.tabState !== 'normal';
        this.ribbon.color = new Color().fromHEX(marked ? pigment.CampTaskJournal.shadeBookmarkRibbonColor : pigment.CampTaskJournal.shadeBookmarkRibbonColor2);
        const caption = this.closeTab.caption!;
        caption.color = new Color().fromHEX(marked ? pigment.CampTaskJournal.shadeBookmarkCaptionColor : pigment.CampTaskJournal.shadeBookmarkCaptionColor2);
        caption.isUnderline = marked;
        this.closeTab.surface!.setPosition(this.reduced || !marked ? 0 : 4, 0);
    }
    private pose(): void {
        const t = this.elapsed, away = (1 - t) ** 3;
        this.spread.setPosition(this.source.x * away, this.source.y * away);
        this.spread.setScale(1 - .92 * away, 1 - .965 * away, 1);
        this.spread.angle = -7 * away;
        const turn = Math.min(1, Math.max(0, (t - .13) / .74));
        const angle = Math.PI * turn, lifted = Math.sin(angle);
        this.hinge.active = turn < 1;
        this.hinge.setScale(Math.cos(angle), 1 + .055 * lifted, 1);
        this.hinge.angle = 3.5 * lifted;
        const light = Math.round(248 - 66 * lifted);
        this.paper.set(light, light - 4, light - 12, 255);
        this.turningLeaf.color = this.paper;
        this.writing.opacity = Math.round(255 * Math.min(1, Math.max(0, (t - .68) / .26)));
    }
}
