import { activeEffects } from '../../core/state/SuitState';
import { inkColor, pigment } from '../Palette';
import { _decorator, Color, Component, Graphics, Label, Node, Sprite, sys, UITransform } from 'cc';
import { applySerifFont } from '../cards/CardFaceAssets';
import { encounterAbility, encounterOpportunity, encounterActionNotes, encounterDescription, encounterProgress, type AttackForecast } from '../../core/queries/EncounterQueries';
import { strikeBreakdown } from '../../core/content/EncounterReadout';
import { PaperPanel } from '../primitives/PaperPanel';
import type { GameReadModel } from '../../core/GameReadModel';
import { resolveEnemySpec } from '../../core/content/LabyrinthEnemies';
import { intentDamage, intentPerHitDamage, nextEnemyAction } from '../../core/queries/BattleQueries';
import type { EnemyView } from '../../core/state/EnemyState';
import { UIValue } from './UIValue';
import { battleFrame, battleLayer } from './BattleHudArt';
import { phrases } from '../InterfaceText';
const say = phrases('EnemyIntent');
const DETAIL_WIDTH = 356;
const BODY_WIDTH = DETAIL_WIDTH - 36;
const ROW = 26;
const { ccclass, property } = _decorator;

// Both opponents share a queue. Let Cocos populate its own text measurement
// cache with the real SHRINK labels, at most one hidden line/block per frame.
// Showing an intent never waits for this queue or changes the node's visibility.
const pendingDetails = new Map<Label, Node>();
const preparedDetails = new WeakMap<Label, string>();
let scheduled = false;
function prepareNextDetail(): void {
    scheduled = false;
    for (const [label, owner] of pendingDetails) {
        pendingDetails.delete(label);
        if (!label.isValid || !owner.isValid || !owner.activeInHierarchy ||
            label.node.activeInHierarchy || !label.string || preparedDetails.get(label) === label.string) continue;
        label.updateRenderData(true);
        preparedDetails.set(label, label.string);
        break;
    }
    scheduleDetails();
}
function scheduleDetails(): void {
    if (scheduled || !pendingDetails.size) return;
    scheduled = true;
    requestAnimationFrame(() => {
        if (typeof requestIdleCallback === 'function')
            requestIdleCallback(prepareNextDetail, { timeout: 80 });
        else prepareNextDetail();
    });
}

@ccclass('EnemyIntent')
export class EnemyIntent extends Component {
    @property(Node) attackGlyph!: Node;
    @property(Node) prepareGlyph!: Node;
    @property(Node) delayGlyph!: Node;
    @property(UIValue) amount!: UIValue;
    @property(UIValue) description!: UIValue;
    @property(Node) hint!: Node;

    private attackTitle!: Label;
    private outcome!: Label;
    private action!: Label;
    private ability!: Label;
    private status!: Label;
    private divider!: Graphics;
    private maxWidth = 0;
    private target?: Node;
    private panelRight = 0;
    private panelTop = 0;
    private panelBottom = 0;
    private contrast?: Sprite;
    private cue?: Label;
    private detailRows?: { action: number; notes: number };

    /** Transient, non-interactive text only for the three optional windows. */
    private showOpportunity(line:string):void {
        if(!line){
            if(this.cue)this.cue.node.active=false;
            return;
        }
        if(!this.cue){
            const node=this.node.getChildByName('OptionalRelief')??new Node('OptionalRelief');
            if(!node.parent){
                node.layer=this.node.layer;
                this.node.addChild(node);
                node.addComponent(UITransform);
            }
            const label=node.getComponent(Label)??node.addComponent(Label);
            applySerifFont(label);
            label.fontSize=18;
            label.lineHeight=23;
            label.overflow=Label.Overflow.SHRINK;
            label.enableWrapText=false;
            label.horizontalAlign=Label.HorizontalAlign.CENTER;
            label.verticalAlign=Label.VerticalAlign.CENTER;
            label.color=inkColor(pigment.EnemyIntent.mechanic);
            label.enableOutline=true;
            label.outlineColor=inkColor(pigment.EnemyIntent.amountOutline);
            label.outlineWidth=2;
            node.setPosition(0,-36);
            this.cue=label;
        }
        this.cue.node.getComponent(UITransform)!.setContentSize(Math.min(242,this.maxWidth),27);
        this.cue.string=line;
        this.cue.node.active=true;
    }

    /** Keep the badge's hit area fixed. Only the native inspect panel owns detail labels. */
    fitShoulder(width: number, paired: boolean, scale: number): void {
        this.detailRows = undefined;
        this.node.setScale(scale, scale, 1);
        this.maxWidth = paired ? Math.min(258, width * .212) : Math.min(390, width * .43);
        this.cue=this.node.getChildByName('OptionalRelief')?.getComponent(Label)??undefined;
        this.attackTitle = this.detailLabel('AttackTitle', 21, 160);
        this.outcome = this.detailLabel('AttackOutcome', 17, BODY_WIDTH - 160, true);
        this.action = this.detailLabel('AttackDescription', 18, BODY_WIDTH);
        this.ability = this.detailLabel('AbilityName', 21, 134);
        this.status = this.detailLabel('AbilityStatus', 16, BODY_WIDTH - 134, true);
        const divider = this.detailNode('AbilityRule');
        this.divider = divider.getComponent(Graphics) ?? divider.addComponent(Graphics);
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

    /** Inspect the existing actor hit area. No extra interactive layers over the battlefield. */
    fitInspector(target: Node, leftEdge: number, width: number, height: number): void {
        if (this.target !== target) {
            this.target?.targetOff(this);
            this.target = target;
            if (this.enabledInHierarchy) this.watch(target);
        }
        const scale = sys.isMobile && width > 1300 ? 1.28 : 1;
        const ownScale = this.node.scale.x;
        this.hint.setScale(scale / ownScale, scale / ownScale, 1);
        this.panelRight = Math.max(-width / 2 + 18 + DETAIL_WIDTH * scale, leftEdge - 28);
        this.panelTop = Math.min(height / 2 - 82, this.node.position.y + 27);
        this.panelBottom = -height / 2 + 238;
        this.placeDetail(this.hint.getComponent(UITransform)!.height);
    }

    private placeDetail(height: number): void {
        const { x, y } = this.node.position;
        const scale = this.node.scale.x;
        const size = this.hint.scale.x * scale;
        const top = Math.max(this.panelTop, this.panelBottom + height * size);
        this.hint.setPosition(
            (this.panelRight - DETAIL_WIDTH * size / 2 - x) / scale,
            (top - height * size / 2 - y) / scale
        );
    }

    private detailNode(name: string): Node {
        const node = this.hint.getChildByName(name) ?? new Node(name);
        if (!node.parent) {
            node.layer = this.hint.layer;
            node.parent = this.hint;
            node.addComponent(UITransform);
        }
        return node;
    }

    private detailLabel(name: string, size: number, width: number, right = false): Label {
        const node = this.detailNode(name);
        const label = node.getComponent(Label) ?? node.addComponent(Label);
        applySerifFont(label);
        label.horizontalAlign = right ? Label.HorizontalAlign.RIGHT : Label.HorizontalAlign.LEFT;
        label.verticalAlign = Label.VerticalAlign.CENTER;
        label.fontSize = size;
        label.lineHeight = ROW;
        label.isBold = size > 18;
        label.color = inkColor(size === 18 ? pigment.EnemyIntent.detail : pigment.EnemyIntent.mechanic);
        label.overflow = Label.Overflow.SHRINK;
        label.enableWrapText = width === BODY_WIDTH;
        node.getComponent(UITransform)!.setContentSize(width, ROW + 4);
        return label;
    }

    private detailHeight(text: string): number {
        return text.split('\n').reduce((h, part) => {
            const units = [...part].reduce((len, c) => len + (c.charCodeAt(0) > 255 ? 1 : .6), 0);
            return h + ROW * Math.ceil(units * 18 / (BODY_WIDTH - 10));
        }, 0);
    }

    private renderEncounter(enemy: EnemyView, game: GameReadModel, forecast: AttackForecast): void {
        const suit = activeEffects(game.battle);
        const attack = forecast.label;
        const progress = encounterProgress(enemy);
        const prompt = encounterOpportunity(enemy);
        this.showOpportunity(game.battle?.calm?.deferred==='scheduled'?'':prompt);
        const extras = encounterActionNotes(enemy);
        const conditions = [
            enemy.weak ? `虚弱 ${enemy.weak} 回合` : '',
            enemy.vulnerable ? `易伤 ${enemy.vulnerable} 回合` : '',
            suit?.turn.reduction ? '每段减伤 ' + suit.turn.reduction : '',
        ].filter(Boolean).join('  ·  ');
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
        const delayed = game.battle?.calm?.deferred === 'scheduled';
        this.attackTitle.string = game.battle?.companions?.length
            ? say('namedAttack', resolveEnemySpec(game.scenario.enemies, enemy.enemy).title)
            : say('attack');
        this.outcome.string = delayed ? '' : forecast.loss >= game.health ? say('death')
            : forecast.loss === forecast.total ? ''
            : forecast.loss ? say('loss', forecast.loss) : say('safe');
        this.outcome.color = inkColor(forecast.loss ? pigment.EnemyIntent.conditions : pigment.EnemyIntent.detail);
        const action = forecast.repeated ? say('repeat', forecast.count, forecast.strikes[0].damage)
            : forecast.count > 1 ? say('mixed', forecast.count, forecast.total)
                + ' ' + say('strikeDetails', strikeBreakdown(forecast.strikes))
            : say('single', forecast.total);
        this.action.string = delayed ? say('deferred') : [action, extras.join(' · '), conditions].filter(Boolean).join('\n');
        this.ability.string = encounterAbility(enemy);
        this.status.string = progress.length <= 11 ? progress : '';
        const notes = [encounterDescription(enemy), progress.length > 11 ? progress : ''].filter(Boolean).join('\n');
        this.description.setValue(notes);
        const label = this.description.getComponent(Label)!;
        if (sys.isBrowser && typeof requestAnimationFrame === 'function' && !this.hint.active) {
            for (const part of [label, this.action, this.attackTitle, this.ability, this.outcome, this.status]) {
                if (part.string && preparedDetails.get(part) !== part.string) pendingDetails.set(part, this.node);
            }
            scheduleDetails();
        }
        this.layoutDetail(notes);
    }

    private layoutDetail(notes: string): void {
        const firstHeight = this.detailHeight(this.action.string);
        const secondHeight = this.detailHeight(notes);
        if (this.detailRows?.action === firstHeight && this.detailRows.notes === secondHeight) return;
        this.detailRows = { action: firstHeight, notes: secondHeight };
        const height = firstHeight + secondHeight + 116;
        const top = height / 2;
        const rule = top - 56 - firstHeight;
        const position = (label: Label, y: number, right = false) => {
            const width = label.node.getComponent(UITransform)!.width;
            label.node.active = true;
            label.node.setPosition((right ? 1 : -1) * (BODY_WIDTH - width) / 2, y);
        };
        position(this.attackTitle, top - 26);
        position(this.outcome, top - 26, true);
        this.action.node.getComponent(UITransform)!.setContentSize(BODY_WIDTH, firstHeight + 4);
        position(this.action, top - 44 - firstHeight / 2);
        this.divider.node.active = true;
        this.divider.clear();
        this.divider.strokeColor = inkColor(pigment.EnemyIntent.hintLine);
        this.divider.lineWidth = 1;
        this.divider.moveTo(-BODY_WIDTH / 2, rule);
        this.divider.lineTo(BODY_WIDTH / 2, rule);
        this.divider.stroke();
        position(this.ability, rule - 26);
        position(this.status, rule - 26, true);
        const label = this.description.getComponent(Label)!;
        label.enableWrapText = true;
        label.horizontalAlign = Label.HorizontalAlign.LEFT;
        label.fontSize = 18;
        label.lineHeight = ROW;
        label.node.getComponent(UITransform)!.setContentSize(BODY_WIDTH, secondHeight + 4);
        position(label, rule - 44 - secondHeight / 2);
        this.hint.getComponent(UITransform)!.setContentSize(DETAIL_WIDTH, height);
        this.placeDetail(height);
    }

    private restoreLegacy(): void {
        this.showOpportunity('');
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
        for (const item of [this.attackTitle, this.outcome, this.action, this.ability, this.status, this.divider])
            item.node.active = false;
        this.hint.setScale(1, 1, 1);
        this.target?.targetOff(this);
        this.target = undefined;
        this.description.node.setPosition(0, 0);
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
        this.watch(this.node);
        if (this.target) this.watch(this.target);
    }
    private watch(node: Node): void {
        node.on(Node.EventType.MOUSE_ENTER, this.showHint, this);
        node.on(Node.EventType.MOUSE_LEAVE, this.hideHint, this);
        node.on(Node.EventType.TOUCH_START, this.showHint, this);
        node.on(Node.EventType.TOUCH_END, this.hideHint, this);
        node.on(Node.EventType.TOUCH_CANCEL, this.hideHint, this);
    }
    onDisable(): void {
        this.node.targetOff(this);
        this.target?.targetOff(this);
        this.hideHint();
    }
    private showHint(): void { if (this.enabledInHierarchy) this.hint.active = true; }
    private hideHint(): void { this.hint.active = false; }

    render(game: GameReadModel, canInspect: boolean, battle: EnemyView, forecast: AttackForecast): void {
        const delayed = game.battle?.calm?.deferred === 'scheduled';
        const attacking = !delayed && battle.intent === 'attack';
        this.attackGlyph.active = attacking;
        this.prepareGlyph.active = !delayed && !attacking;
        this.delayGlyph.active = delayed;
        if (battle.encounter && this.maxWidth) {
            this.renderEncounter(battle, game, forecast);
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
        const damage = forecast.loss;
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
