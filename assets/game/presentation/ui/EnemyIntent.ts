import { activeEffects } from '../../core/state/SuitState';
import { inkColor, pigment } from '../Palette';
import { _decorator, Color, Component, Graphics, Label, Node, Sprite, UITransform } from 'cc';
import { applySerifFont } from '../cards/CardFaceAssets';
import { encounterDescription, encounterIntent, encounterProgress } from '../../core/queries/EncounterQueries';
import { PaperPanel } from '../primitives/PaperPanel';
import type { GameReadModel } from '../../core/GameReadModel';
import { intentDamage, intentPerHitDamage, nextEnemyAction } from '../../core/queries/BattleQueries';
import { suitIncomingDamage } from '../../core/queries/SuitQueries';
import type { EnemyView } from '../../core/state/EnemyState';
import { UIValue } from './UIValue';
import { battleFrame, battleLayer } from './BattleHudArt';
import { phrases } from '../InterfaceText';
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
    private contrast?: Sprite;

    /** Attach just the two short state lines to the existing attack icon.
     * Long rules use the prefab's hold/hover detail rather than covering targets. */
    fitShoulder(width: number, height: number, paired: boolean, scale: number): void {
        this.node.setScale(scale, scale, 1);
        this.maxWidth = paired ? Math.min(258, width * .212) : Math.min(390, width * .43);
        const x = this.node.position.x;
        if (scale > 1 && height / 2 - this.node.position.y - 53 * scale < 264) {
            this.maxWidth = Math.min(this.maxWidth, (x + width / 2 - 438) * 2 / scale);
        }
        this.progress = this.line('Mechanic', 38, inkColor(pigment.EnemyIntent.mechanic));
        this.conditions = this.line('Conditions', -38, inkColor(pigment.EnemyIntent.conditions));
        this.progress.node.active = false;
        this.conditions.node.active = false;
        const margin = width / 2 - 211 * scale;
        this.hintX = (Math.max(-margin, Math.min(margin, x)) - x) / scale;
        this.hint.setPosition(this.hintX, this.hint.position.y);
        this.hint.setSiblingIndex(this.node.children.length - 1);
        // Frameless S2 attack intent: hide the opaque box on the badge itself, keep it on the hover tooltip.
        const badgePlate = this.node.getComponent(PaperPanel)!;
        badgePlate.enabled = false;
        const badgeGraphics = this.node.getComponent(Graphics)!;
        badgeGraphics.clear();
        badgeGraphics.enabled = false;

        const hintPlate = this.hint.getComponent(PaperPanel)!;
        hintPlate.fill = inkColor(pigment.EnemyIntent.hintFill);
        hintPlate.line = inkColor(pigment.EnemyIntent.hintLine);
        hintPlate.innerLine = inkColor(pigment.EnemyIntent.hintInner);
        this.hint.getComponent(Graphics)!.enabled = true;
        hintPlate.enabled = true;
        hintPlate.redraw();

        const glyph = this.attackGlyph.getComponent(Sprite)!;
        glyph.spriteFrame = battleFrame('swords');
        this.contrast = battleLayer(this.node, 'intent', 0);
        glyph.grayscale = false;
        glyph.color = Color.WHITE;
        const amount = this.amount.getComponent(Label)!;
        applySerifFont(amount);
        amount.horizontalAlign = Label.HorizontalAlign.CENTER;
        amount.isBold = true;
        amount.enableOutline = true;
        amount.outlineColor = inkColor(pigment.EnemyIntent.amountOutline);
        amount.outlineWidth = 2.0;
        this.amount.alertColor = inkColor(pigment.EnemyIntent.alert);
        const detail = this.description.getComponent(Label)!;
        applySerifFont(detail);
        detail.enableOutline = false;
        detail.color = inkColor(pigment.EnemyIntent.detail);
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
        label.outlineColor = inkColor(pigment.EnemyIntent.labelOutline);
        label.outlineWidth = 1.45;
        label.overflow = Label.Overflow.SHRINK;
        label.enableWrapText = false;
        node.getComponent(UITransform)!.setContentSize(this.maxWidth, 30);
        node.setPosition(0, y);
        return label;
    }

    private renderEncounter(enemy: EnemyView, game: GameReadModel): void {
        const suit = activeEffects(game.battle);
        const total = suit ? suitIncomingDamage(suit, enemy) : intentDamage(enemy);
        const attack = String(total);
        const intent = encounterIntent(enemy);
        const progress = encounterProgress(enemy);
        const conditions = [
            enemy.weak ? `虚弱 ${enemy.weak} 回合` : '',
            enemy.vulnerable ? `易伤 ${enemy.vulnerable} 回合` : '',
            suit?.turn.reduction ? '每段减伤 ' + suit.turn.reduction : '',
        ].filter(Boolean).join('  ·  ');
        // Keep overhead text off the monster; full trait & status details stay in the hover tooltip.
        if (this.progress) {
            this.progress.string = '';
            this.progress.node.active = false;
        }
        if (this.conditions) {
            this.conditions.string = '';
            this.conditions.node.active = false;
        }
        const amount = this.amount.getComponent(Label)!;
        const twoDigit = attack.length >= 2;
        amount.fontSize = attack.length > 3 ? 22 : twoDigit ? 26 : 29;
        amount.lineHeight = amount.fontSize + 6;
        const measure = [...attack].reduce((n, ch) => n + (ch.charCodeAt(0) > 255 ? 1 : .64), 0);
        const iconSize = 54;
        const iconScale = iconSize / 42;
        const gap = 4;
        const numW = Math.min(this.maxWidth - iconSize - gap, Math.max(24, Math.ceil(measure * amount.fontSize) + 4));
        const totalW = iconSize + gap + numW;
        const numX = twoDigit ? 18 : 22;
        // The glyph is a child of the amount. Keep its blade tips clear of
        // wider amounts without moving the intent away from the enemy.
        const glyphLocalX = Math.min(-18 - numX, -numW / 2 - 23);
        if (this.contrast) this.contrast.node.active = this.attackGlyph.active;
        this.node.getComponent(UITransform)!.setContentSize(totalW + 14, 56);
        this.amount.node.getComponent(UITransform)!.setContentSize(numW, 42);
        this.amount.node.setPosition(numX, -1);
        this.attackGlyph.setPosition(glyphLocalX, 1);
        this.attackGlyph.setScale(iconScale, iconScale, 1);
        this.prepareGlyph.setPosition(glyphLocalX, 1);
        this.delayGlyph.setPosition(glyphLocalX, 1);
        this.amount.setValue(attack);
        this.amount.setAlert(true);
        const notes = [intent, progress, conditions, encounterDescription(enemy)].filter(Boolean).join('\n');
        const lines = notes.split('\n').reduce((sum, part) => sum + Math.max(1, Math.ceil(part.length / 19)), 0) + 1;
        const h = 24 * lines + 22;
        const label = this.description.getComponent(Label)!;
        label.enableWrapText = true;
        label.horizontalAlign = Label.HorizontalAlign.LEFT;
        label.fontSize = 18;
        label.lineHeight = 24;
        this.hint.getComponent(UITransform)!.setContentSize(390, h);
        this.hint.setPosition(this.hintX, -44 - h / 2);
        this.description.node.getComponent(UITransform)!.setContentSize(358, h - 16);
        this.description.setValue(notes);
    }

    private restoreLegacy(): void {
        if (this.contrast) this.contrast.node.active = false;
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
        this.node.on('control-key-focus', (focused: boolean) => focused ? this.showHint() : this.hideHint(), this);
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
            this.renderEncounter(battle,game);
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
                  ? incoming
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
