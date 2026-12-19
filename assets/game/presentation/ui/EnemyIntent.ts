import { _decorator, Color, Component, Graphics, Label, Node, Sprite, UITransform } from 'cc';
import { applySerifFont } from '../cards/CardFaceAssets';
import { encounterDescription, encounterIntent, encounterProgress } from '../../core/queries/EncounterQueries';
import { PaperPanel } from '../primitives/PaperPanel';
import type { GameReadModel } from '../../core/GameReadModel';
import { intentDamage, intentPerHitDamage, nextEnemyAction } from '../../core/queries/BattleQueries';
import type { EnemyView } from '../../core/state/EnemyState';
import { UIValue } from './UIValue';
import { phrases } from '../../core/content/GameText';
const say = phrases('EnemyIntent');
const { ccclass, property } = _decorator;

@ccclass('EnemyIntent')
export class EnemyIntent extends Component {
    @property(Node) attackGlyph!: Node;
    @property(Node) prepareGlyph!: Node;
    @property(Node) delayGlyph!: Node;
    @property(UIValue) amount!: UIValue;
    @property(UIValue) description!: UIValue;
    @property(Node) hint!: Node;

    private progress: Label | null = null;
    private conditions: Label | null = null;
    private maxWidth = 0;
    private hintX = 0;

    /** Attach just the two short state lines to the existing attack icon.
     * Long rules use the prefab's hold/hover detail rather than covering targets. */
    fitShoulder(width: number, height: number, paired: boolean, scale: number): void {
        this.node.setScale(scale, scale, 1);
        this.maxWidth = paired ? Math.min(258, width * .212) : Math.min(390, width * .43);
        const x = this.node.position.x;
        if (scale > 1 && height / 2 - this.node.position.y - 53 * scale < 264) {
            this.maxWidth = Math.min(this.maxWidth, (x + width / 2 - 438) * 2 / scale);
        }
        this.progress = this.line('Mechanic', 38, new Color(245, 223, 183));
        this.conditions = this.line('Conditions', -38, new Color(255, 201, 177));
        const margin = width / 2 - 211 * scale;
        this.hintX = (Math.max(-margin, Math.min(margin, x)) - x) / scale;
        this.hint.setPosition(this.hintX, this.hint.position.y);
        this.hint.setSiblingIndex(this.node.children.length - 1);
        for (const target of [this.node, this.hint]) {
            const plate = target.getComponent(PaperPanel)!;
            plate.fill = new Color(28, 26, 30, target === this.hint ? 249 : 226);
            plate.line = new Color(172, 134, 93, 207);
            plate.innerLine = new Color(140, 108, 76, 80);
            target.getComponent(Graphics)!.enabled = true;
            plate.enabled = true;
            plate.redraw();
        }
        const glyph = this.attackGlyph.getComponent(Sprite)!;
        glyph.grayscale = true;
        glyph.color = new Color(255, 232, 193);
        const amount = this.amount.getComponent(Label)!;
        applySerifFont(amount);
        amount.horizontalAlign = Label.HorizontalAlign.CENTER;
        amount.enableOutline = false;
        this.amount.alertColor = new Color(255, 219, 172);
        const detail = this.description.getComponent(Label)!;
        applySerifFont(detail);
        detail.enableOutline = false;
        detail.color = new Color(244, 235, 217);
    }

    private line(name: string, y: number, color: Color): Label {
        const existing = this.node.getChildByName(name);
        const node = existing ?? new Node(name);
        node.layer = this.node.layer;
        if (!existing) {
            node.parent = this.node;
            node.addComponent(UITransform);
        }
        const label = node.getComponent(Label) ?? node.addComponent(Label);
        applySerifFont(label);
        label.fontSize = 18;
        label.lineHeight = 24;
        label.color = color;
        label.enableOutline = true;
        label.outlineColor = new Color(25, 21, 24);
        label.outlineWidth = 1.45;
        label.overflow = Label.Overflow.SHRINK;
        label.enableWrapText = false;
        node.getComponent(UITransform)!.setContentSize(this.maxWidth, 30);
        node.setPosition(0, y);
        return label;
    }

    private renderEncounter(enemy: EnemyView): void {
        const intent = encounterIntent(enemy);
        const attack = intent.replace(/^攻击\s*/, '');
        const progress = encounterProgress(enemy);
        const conditions = [
            enemy.weak ? `虚弱 ${enemy.weak} 回合` : '',
            enemy.vulnerable ? `易伤 ${enemy.vulnerable} 回合` : '',
        ].filter(Boolean).join('  ·  ');
        this.progress!.string = progress;
        this.conditions!.string = conditions;
        const amount = this.amount.getComponent(Label)!;
        amount.fontSize = attack.length > 7 ? 21 : 26;
        const measure = [...attack].reduce((n, ch) => n + (ch.charCodeAt(0) > 255 ? 1 : .63), 0);
        const w = Math.min(this.maxWidth - 52, Math.max(44, Math.ceil(measure * amount.fontSize) + 10));
        this.node.getComponent(UITransform)!.setContentSize(w + 52, 48);
        this.amount.node.getComponent(UITransform)!.setContentSize(w, 39);
        this.amount.node.setPosition(19, 0);
        this.attackGlyph.setPosition(-w / 2 - 17, 0);
        this.attackGlyph.setScale(.83, .83, 1);
        this.amount.setValue(attack);
        this.amount.setAlert(true);
        const description = encounterDescription(enemy);
        const lines = Math.ceil(description.length / 19) + 2;
        const h = 24 * lines + 22;
        const label = this.description.getComponent(Label)!;
        label.enableWrapText = true;
        label.horizontalAlign = Label.HorizontalAlign.LEFT;
        label.fontSize = 18;
        label.lineHeight = 24;
        this.hint.getComponent(UITransform)!.setContentSize(390, h);
        this.hint.setPosition(this.hintX, -56 - h / 2);
        this.description.node.getComponent(UITransform)!.setContentSize(358, h - 16);
        this.description.setValue(intent + '\n' + description);
    }

    private restoreLegacy(): void {
        this.node.setScale(1, 1, 1);
        this.maxWidth = 0;
        for (const target of [this.node, this.hint]) {
            target.getComponent(PaperPanel)!.enabled = false;
            target.getComponent(Graphics)!.enabled = false;
        }
        const glyph = this.attackGlyph.getComponent(Sprite)!;
        glyph.grayscale = false;
        glyph.color = Color.WHITE;
        this.progress!.string = this.conditions!.string = '';
        this.node.getComponent(UITransform)!.setContentSize(90, 48);
        this.amount.node.getComponent(UITransform)!.setContentSize(45, 42);
        this.amount.node.setPosition(35, 0);
        this.amount.getComponent(Label)!.fontSize = 27;
        this.attackGlyph.setPosition(-49, 0);
        this.attackGlyph.setScale(1, 1, 1);
        this.hint.getComponent(UITransform)!.setContentSize(260, 38);
        this.hint.setPosition(0, 48);
        this.description.node.getComponent(UITransform)!.setContentSize(250, 34);
        const label = this.description.getComponent(Label)!;
        label.enableWrapText = false;
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
    }

    onEnable(): void {
        this.node.on(Node.EventType.MOUSE_ENTER, this.showHint, this);
        this.node.on(Node.EventType.MOUSE_LEAVE, this.hideHint, this);
        this.node.on(Node.EventType.TOUCH_START, this.showHint, this);
        this.node.on(Node.EventType.TOUCH_END, this.hideHint, this);
        this.node.on(Node.EventType.TOUCH_CANCEL, this.hideHint, this);
    }
    onDisable(): void {
        this.node.targetOff(this);
        this.hideHint();
    }
    private showHint(): void { this.hint.active = true; }
    private hideHint(): void { this.hint.active = false; }

    render(game: GameReadModel, canInspect: boolean, battle: EnemyView, availableBlock: number): void {
        const delayed = game.battle?.calm?.deferred === 'scheduled';
        const attacking = !delayed && battle.intent === 'attack';
        this.attackGlyph.active = attacking;
        this.prepareGlyph.active = !delayed && !attacking;
        this.delayGlyph.active = delayed;
        if (battle.encounter && this.maxWidth) {
            this.renderEncounter(battle);
            this.enabled = canInspect;
            return;
        }
        if (this.maxWidth) this.restoreLegacy();
        const following = nextEnemyAction(battle);
        const nextDamage = following === 'heavy' ? battle.strongAttack : battle.attack;
        const incoming = intentDamage(battle);
        const hits = Math.max(1, battle.hits ?? 1);
        const perHit = intentPerHitDamage(battle);
        this.amount.setValue(
            delayed
                ? 1
                : attacking
                  ? hits > 1
                      ? `${perHit}×${hits}`
                      : incoming
                  : following === 'prepare'
                    ? ''
                    : nextDamage
        );
        this.amount.setAlert(attacking);
        const damage = Math.max(0, incoming - availableBlock);
        let detail: string;
        if (delayed) detail = say('deferred');
        else if (!attacking)
            detail = following === 'prepare' ? say('preparing') : say('charged', nextDamage);
        else if (!damage) detail = say('blocked');
        else if (damage >= game.health) detail = say('death');
        else if (hits > 1) detail = `多段 ${perHit}×${hits}（共 ${incoming}，预计扣血 ${damage}）`;
        else detail = say('hurt', damage);
        this.description.setValue(detail);
        this.enabled = canInspect;
    }
}
