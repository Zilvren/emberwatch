import { _decorator, Component, Node } from 'cc';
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
        const following = nextEnemyAction(battle);
        const nextDamage = following === 'heavy' ? battle.strongAttack : battle.attack;
        const incoming = intentDamage(battle);
        const hits = Math.max(1, battle.hits ?? 1);
        const perHit = intentPerHitDamage(battle);
        const intentArmor = battle.intentArmor ?? 0;
        const intentGrowth = battle.intentGrowth ?? 0;
        const echoGuard = !delayed && !attacking && (intentArmor > 0 || intentGrowth > 0);
        this.amount.setValue(
            delayed
                ? 1
                : attacking
                  ? hits > 1
                      ? `${perHit}×${hits}`
                      : incoming
                  : echoGuard
                    ? `甲${intentArmor}`
                    : following === 'prepare'
                      ? ''
                      : nextDamage
        );
        this.amount.setAlert(attacking);
        const damage = Math.max(0, incoming - availableBlock);
        let detail: string;
        if (delayed) detail = say('deferred');
        else if (echoGuard)
            detail = `当回合回响：不攻击，获得 ${intentArmor} 护甲，且每段攻击永久 +${intentGrowth}。`;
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
