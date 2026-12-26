import {
    _decorator, Animation, AnimationState, Component, Node, Sprite, UIOpacity, UITransform,
} from 'cc';
import { SUITS, type Suit } from '../../core/content/SuitCards';
import type { GameReadModel } from '../../core/GameReadModel';
import type { CombatEvent } from '../../core/state/CombatEvents';
import { dieResultFrame, dieRollClip, dieShadowFrame, startingRelicFrame } from './StartingRelicArt';
import art from '../../../config/presentation/starting-relic-art.json';
import type { DieRollAudio } from '../audio/DieRollAudio';

const { ccclass } = _decorator;
const roll = art.four_suit_die_roll;
const contacts = roll.contacts.map(frame => frame / roll.fps);
const first = contacts[0], last = contacts[contacts.length - 1];
const settled = roll.framesPerFace / roll.fps;
const reveal = settled + roll.settleSeconds;
const fadeAt = reveal + roll.revealSeconds + roll.holdSeconds;
const end = fadeAt + roll.fadeSeconds;

function ramp(time: number, start: number, finish: number): number {
    const x = Math.min(1, Math.max(0, (time - start) / (finish - start)));
    return x * x * (3 - 2 * x);
}

/** A single, non-interactive throw in battle-local coordinates. */
@ccclass('RelicDieRoll')
export class RelicDieRoll extends Component {
    private lastStart?: CombatEvent;
    private result: Suit = SUITS[0];
    private elapsed = 0;
    private rollAudio!: DieRollAudio;
    private quiet = false;
    private relicIcon?: Sprite;
    private player!: Animation;
    private motion!: AnimationState;
    private die!: Sprite;
    private shadow!: UIOpacity;
    private mark!: Sprite;
    private markAlpha!: UIOpacity;
    private dieAlpha!: UIOpacity;
    private opacity!: UIOpacity;

    static attach(screen: Node, audio: DieRollAudio): RelicDieRoll {
        const root = new Node('RelicDieRoll');
        root.active = false;
        root.layer = screen.layer;
        screen.addChild(root);
        root.addComponent(UITransform);
        const component = root.addComponent(RelicDieRoll);
        component.rollAudio = audio;
        return component;
    }

    private child(name: string): Node {
        const node = new Node(name);
        node.layer = this.node.layer;
        this.node.addChild(node);
        node.addComponent(UITransform);
        return node;
    }

    onLoad(): void {
        this.opacity = this.node.addComponent(UIOpacity);
        const floor = this.child('ContactShadow');
        this.shadow = floor.addComponent(UIOpacity);
        floor.getComponent(UITransform)!.setContentSize(roll.dieSize, roll.dieSize * .19);
        const shade = floor.addComponent(Sprite);
        shade.sizeMode = Sprite.SizeMode.CUSTOM;
        shade.spriteFrame = dieShadowFrame();

        const die = this.child('Die');
        die.getComponent(UITransform)!.setContentSize(roll.dieSize, roll.dieSize);
        this.die = die.addComponent(Sprite);
        this.die.sizeMode = Sprite.SizeMode.CUSTOM;
        this.dieAlpha = die.addComponent(UIOpacity);
        this.player = die.addComponent(Animation);

        const result = this.child('Result');
        const size = art.four_suit_die_result.displaySize;
        result.getComponent(UITransform)!.setContentSize(size, size);
        this.mark = result.addComponent(Sprite);
        this.mark.sizeMode = Sprite.SizeMode.CUSTOM;
        this.markAlpha = result.addComponent(UIOpacity);
    }

    render(game: GameReadModel, icon: Sprite, skip: boolean): void {
        const battle = game.battle;
        const face = battle?.suit?.face;
        // Refreshing the UI reuses the same turn event. A new event can roll
        // the same suit, and loading a save supplies no historical events.
        const start = game.lastCombatEvents.find(
            event => event.type === 'turn-started' && event.turn === battle?.turn
        );
        const fresh = start && start !== this.lastStart;
        if (start) this.lastStart = start;
        const from = battle?.turn === 1 ? SUITS[0] : this.result;
        if (face) this.result = face;
        if (skip || !face || !start) {
            this.node.active = false;
            return;
        }
        if (!fresh) return;

        this.node.active = true;
        // The slot stays in place and keeps its previous face until the die lands.
        this.relicIcon = icon;
        icon.spriteFrame = startingRelicFrame('four_suit_die', from);
        this.mark.spriteFrame = dieResultFrame(face);
        const clip = dieRollClip(from, face);
        this.motion = this.player.getState(clip.name) ?? this.player.addClip(clip);
        this.setQuiet(false);
        this.elapsed = -roll.windupSeconds;
        this.paint(this.elapsed);
    }

    private revealIcon(): void {
        if (this.relicIcon?.isValid) this.relicIcon.spriteFrame = startingRelicFrame('four_suit_die', this.result);
        this.relicIcon = undefined;
    }

    onDisable(): void {
        this.revealIcon();
        this.setQuiet(false);
    }

    private setQuiet(quiet: boolean): void {
        if (quiet === this.quiet) return;
        this.quiet = quiet;
        this.rollAudio.setDieQuiet(quiet);
    }

    update(dt: number): void {
        // A long scene-activation frame must not skip the launch.
        const previous = this.elapsed;
        this.elapsed += Math.min(dt, .05);
        if (this.elapsed >= end) {
            this.node.active = false;
            return;
        }
        this.paint(this.elapsed);
        // Cross each contact once even when a display frame spans multiple samples.
        for (let i = 0; i < contacts.length; i++) {
            if (previous < contacts[i] && this.elapsed >= contacts[i]) this.rollAudio.playDieContact(i);
        }
        this.setQuiet(this.elapsed >= last && this.elapsed < reveal);
    }

    private paint(time: number): void {
        const t = Math.max(0, time);
        const pull = ramp(time, -roll.windupSeconds, 0) * (1 - ramp(t, 0, first * .35));
        this.die.node.angle = roll.windupDegrees * pull;
        const { dieSize, bounceHeight } = roll;
        let height: number;
        if (t < first) {
            const u = t / first;
            height = 4 * roll.launchRise * u * (1 - u) - roll.dip * pull;
        } else {
            // Each shorter flight produces a lower bounce about the same point.
            const next = contacts.findIndex(contact => contact > t);
            height = next < 0 ? 0 : 4 * bounceHeight * (t - contacts[next - 1]) *
                (contacts[next] - t) / (contacts[1] - first) ** 2;
        }

        this.die.node.setPosition(0, height);
        if (t < settled) {
            this.motion.setTime(t);
            this.motion.sample();
            this.die.node.setScale(roll.displayScale, roll.displayScale, 1);
        } else if (this.relicIcon) {
            this.die.node.setScale(1, 1, 1);
            this.die.spriteFrame = startingRelicFrame('four_suit_die', this.result);
            this.revealIcon();
        }

        const gap = Math.max(0, Math.min(1, height / dieSize));
        this.shadow.node.setPosition(-9, -dieSize * .45);
        const spread = 1 + gap * .55;
        this.shadow.node.setScale(spread, spread, 1);
        // Lift the imprint out of the tilted P5 face and square it to the screen.
        const phase = (t - reveal) / roll.revealSeconds;
        const lift = ramp(phase, .12, 1);
        const metal = 1 - ramp(phase, .12, .69);
        this.dieAlpha.opacity = Math.round(255 * metal);
        this.shadow.opacity = Math.round(240 * (1 - gap) ** 2 * metal);
        this.markAlpha.opacity = Math.round(255 * ramp(phase, 0, .32));
        this.mark.node.setPosition(-9 * (1 - lift), -4.5 * (1 - lift));
        this.mark.node.angle = 21 * (1 - lift);
        const size = .56 + .44 * lift;
        this.mark.node.setScale(size, size, 1);
        const appear = ramp(time, -roll.windupSeconds, -roll.windupSeconds * .4);
        this.opacity.opacity = Math.round(255 * appear * (1 - ramp(t, fadeAt, end)));
    }
}
