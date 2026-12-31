import { pigment, inkColor } from '../Palette';
import { Graphics, instantiate, Node, Rect, UITransform, Vec2, Vec3 } from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import { resolveEnemySpec } from '../../core/content/LabyrinthEnemies';
import { battleEnemies } from '../../core/queries/BattleQueries';
import { forecastAttacks } from '../../core/queries/EncounterQueries';
import { ActorPresentation } from '../actors/ActorPresentation';
import type { ShoulderBattle } from '../actors/ShoulderBattle';
import { HandPresentation } from '../cards/HandPresentation';
import { freeCardInPlayArea } from '../cards/CardMotionCurves';
import type { CardDrop } from './UIEvents';
import { SceneAtmosphere } from '../effects/SceneAtmosphere';
import { battleWindowLayout } from './BattleWindowLayout';
import { BattleControls } from './BattleControls';
import { BattleStatusHint, BattleVitals } from './BattleVitals';
import { battleVitals } from './BattleVitalModel';
import { BattleRelicBar } from './BattleRelicBar';
import { MagicianReadout } from './MagicianReadout';
import { ButtonAction } from './ButtonAction';
import { UIProgress } from './UIProgress';
import { UIValue } from './UIValue';
import { createStoneRail } from './BattleHudArt';
import { stoneRailHeight } from './StatusBarLayout';
import { EnemyIntent } from './EnemyIntent';
import { IntentClash } from './IntentClash';

interface EnemyControls { vitals: Node; intent: EnemyIntent; target: Node; meter?: BattleVitals; clash?: IntentClash }

/** Position the encounter HUD against the active actor's resting pose. */
export class TideBattleLayout {
    private readonly originalActors = new Map<Node, { position: Vec3; scale: Vec3 }>();
    private instrumentIcon: Node | null = null;
    private shoulder: ShoulderBattle | null = null;
    private frame = battleWindowLayout(1440, 900);
    private enemy: ActorPresentation | null = null;
    private partner: ActorPresentation | null = null;
    private readonly enemyControls: EnemyControls[];
    private playerMeter?: BattleVitals;
    private statusHint?: BattleStatusHint;
    private aimed = false;
    private canInspect = false;
    setAiming(active: boolean): void {
        this.aimed = active;
        const show = this.canInspect && !active;
        this.statusHint?.refresh(show);
        for (const { intent } of this.enemyControls) intent.enabled = show;
    }
    private readonly relicBar: BattleRelicBar;
    private stoneRail: Node | null = null;
    get usesStoneRail(): boolean { return !!this.stoneRail?.active; }
    private readonly magician: MagicianReadout;
    private readonly hand: HandPresentation;
    meter(slot: number): BattleVitals | undefined {
        return slot < 0 ? this.playerMeter : this.enemyControls[slot]?.meter;
    }
    intentClash(slot: number): IntentClash | undefined {
        return this.enemyControls[slot]?.clash;
    }
    tickIntents(dt: number): void {
        for (const row of this.enemyControls) row.clash?.tick(dt);
    }
    tickVitals(dt: number): void {
        this.magician.tick(dt);
        this.playerMeter?.tick(dt);
        for (const row of this.enemyControls) row.meter?.tick(dt);
    }
    resetVitals(): void {
        this.magician.reset();
        this.playerMeter?.reset();
        for (const row of this.enemyControls) {
            row.meter?.reset();
            row.clash?.reset();
        }
        this.statusHint?.refresh(false);
    }
    constructor(private readonly screen: Node) {
        this.enemyControls = [{ vitals: screen.getChildByName('EnemyVitals')!,
            intent: screen.getChildByName('EnemyIntent')!.getComponent(EnemyIntent)!,
            target: screen.getChildByName('enemy-target')! }];
        this.relicBar = new BattleRelicBar(screen, screen.getComponent(BattleControls)?.relicAtlas ?? null);
        this.magician = new MagicianReadout(screen);
        this.hand = screen.getChildByName('Hand')!.getComponent(HandPresentation)!;
    }
    renderRelics(game: GameReadModel, reduced = false, restoring = false): void {
        this.relicBar.render(game, reduced);
        this.magician.render(game, reduced, restoring);
    }
    private addPartnerControls(): void {
        const copy = (original: Node) => {
            const node = instantiate(original);
            node.name = original.name + '-1';
            node.parent = this.screen;
            node.setSiblingIndex(original.getSiblingIndex() + 1);
            return node;
        };
        const first = this.enemyControls[0];
        const target = copy(first.target);
        target.getComponent(ButtonAction)!.actionId = target.name;
        this.enemyControls.push({ vitals: copy(first.vitals), intent: copy(first.intent.node).getComponent(EnemyIntent)!, target });
    }
    targetAt(point: Vec2): number {
        return this.enemyControls.findIndex(({ target }) => target.activeInHierarchy &&
            target.getComponent(UITransform)!.getBoundingBoxToWorld().contains(point));
    }
    acceptsFreeCard({ point, freeDrag }: CardDrop): boolean {
        if (!freeDrag) return false;
        const area = this.screen.getChildByName('PlayArea')!.getComponent(UITransform)!.getBoundingBoxToWorld();
        if (!freeCardInPlayArea(freeDrag.start, point, freeDrag.top, area, this.screen.worldScale.y)) return false;
        if (this.playerMeter?.overChipBalance(point)) return false;
        return !['drawPile', 'discardPile', 'StaminaGauge', 'end-turn'].some((name) => {
            const control = this.screen.getChildByName(name)!;
            return control.activeInHierarchy && control.getComponent(UITransform)!.getBoundingBoxToWorld().contains(point);
        });
    }
    targetWorldBox(slot: number): Rect | null {
        const target = this.enemyControls[slot]?.target;
        if (!target?.activeInHierarchy) return null;
        return target.getComponent(UITransform)?.getBoundingBoxToWorld() ?? null;
    }
    renderCombatants(game: GameReadModel, canInspect: boolean, instant = false): void {
        const battle = game.battle!, members = battleEnemies(battle);
        const forecasts = forecastAttacks(battle);
        this.canInspect = canInspect;
        const inspect = canInspect && !this.aimed;
        this.statusHint?.refresh(inspect);
        this.playerMeter?.render(battleVitals(game), undefined, instant);
        this.enemyControls.forEach(({vitals, intent, target, meter}, slot) => {
            const member = members[slot], alive = !!member?.hp;
            target.active = intent.node.active = alive;
            vitals.active = alive || !!meter?.awaitingContact;
            if (!alive && meter?.awaitingContact) {
                const actor = slot === 0 ? this.enemy : this.partner;
                if (actor) actor.node.active = true;
            }
            if (!alive) {
                this.enemyControls[slot].clash?.reset();
                return;
            }
            const title = resolveEnemySpec(game.scenario.enemies, member.enemy).title;
            if (meter) meter.render(battleVitals(game, member), title, instant);
            else {
                for (const value of vitals.getComponentsInChildren(UIValue)) {
                    if (value.key === 'banner/text1') value.setValue(title);
                    if (value.key === 'battle/text5') value.setValue(
                        `${member.hp}/${member.maxHp}` + (member.armor ? ` · 甲${member.armor}` : '')
                    );
                }
                vitals.getComponentInChildren(UIProgress)!.setRatio(member.hp / member.maxHp);
            }
            intent.render(game, inspect, member, forecasts[slot]);
            if (this.shoulder) {
                const cue = this.enemyControls[slot].clash ??= new IntentClash(intent.node, intent.attackGlyph);
                cue.sync(battle.turn, slot < (battle.pendingEnemy ?? 0), instant);
            }
        });
    }
    fitWindow(frame: ReturnType<typeof battleWindowLayout>): void {
        if (frame.width === this.frame.width && frame.height === this.frame.height &&
            frame.scale === this.frame.scale && frame.vitalZoom === this.frame.vitalZoom) return;
        this.screen.getChildByName('Hand')!.getComponent(HandPresentation)!.cancelGestures();
        this.frame = frame;
        this.placeInWindow();
    }
    show(
        enemy: ActorPresentation,
        partner: ActorPresentation | null = null,
        shoulder: ShoulderBattle | null = null,
        surface = false
    ): void {
        if (surface && shoulder) this.stoneRail ??= createStoneRail(this.screen);
        const stone = !!(surface && shoulder && this.stoneRail);
        if (this.enemy === enemy && this.partner === partner && this.shoulder === shoulder && this.usesStoneRail === stone) return;
        if (this.stoneRail) this.stoneRail.active = stone;
        this.shoulder = shoulder;
        this.enemy = enemy;
        this.partner = partner;
        if (partner && this.enemyControls.length === 1) this.addPartnerControls();
        if (shoulder) {
            this.statusHint ??= new BattleStatusHint(this.screen);
            this.playerMeter ??= new BattleVitals(this.screen.getChildByName('PlayerVitals')!, true, this.statusHint);
            for (const controls of this.enemyControls)
                controls.meter ??= new BattleVitals(controls.vitals, false, this.statusHint);
            this.placeInWindow();
            return;
        }
        this.enemyControls[0].vitals.setScale(partner ? .86 : 1, partner ? .86 : 1, 1);
        for (const [node, before] of this.originalActors) {
            node.setPosition(before.position);
            node.setScale(before.scale);
        }
        const slot = this.screen.getChildByName('WeaponSlot')!;
        const oldIcon = slot.getChildByName('Pixel icon')!;
        oldIcon.active = false;
        if (!this.instrumentIcon) {
            this.instrumentIcon = new Node('TideInstrument');
            this.instrumentIcon.layer = slot.layer;
            this.instrumentIcon.parent = slot;
            this.instrumentIcon.setPosition(oldIcon.position);
            const symbol = this.instrumentIcon.addComponent(Graphics);
            symbol.strokeColor = inkColor(pigment.TideBattleLayout.showSymbolStrokeColor);
            symbol.lineWidth = 4;
            symbol.ellipse(0, 2, 18, 12);
            symbol.stroke();
            symbol.strokeColor = inkColor(pigment.TideBattleLayout.showSymbolStrokeColor2);
            symbol.lineWidth = 3;
            symbol.moveTo(-10, -9);
            symbol.lineTo(-14, -18);
            symbol.stroke();
        }
        this.instrumentIcon.active = true;
        const world = this.screen.getChildByName('World')!;
        for (const actor of world.getComponentsInChildren(ActorPresentation)) {
            if (!this.originalActors.has(actor.node))
                this.originalActors.set(actor.node, { position: actor.node.position.clone(), scale: actor.node.scale.clone() });
            const original = this.originalActors.get(actor.node)!.position;
            if (actor.actorId === 'player') {
                actor.node.setPosition(-320, -168, original.z);
                actor.node.setScale(.90, .90, 1);
            }
        }
        if (partner) {
            enemy.node.setPosition(112, -174);
            partner.node.setPosition(407, -146);
            enemy.node.setScale(.86, .86, 1);
            partner.node.setScale(.82, .82, 1);
            this.enemyControls[1].vitals.setScale(.86, .86, 1);
        }
        this.placeInWindow();
    }
    private placeInWindow(): void {
        const enemy = this.enemy;
        if (!enemy) return;
        const f = this.frame, a = f.actorScale;
        const child = (name: string) => this.screen.getChildByName(name)!;
        const root = this.screen.getComponent(UITransform)!;
        this.screen.setScale(f.scale, f.scale, 1);
        root.setContentSize(f.width, f.height);
        child('SceneEdgeShade').getComponent(UITransform)!.setContentSize(f.width, f.height);
        const world = child('World'), atmosphere = world.getComponent(SceneAtmosphere)!;
        const guide = child('TargetGuide');
        const message = guide.getChildByName('battle-text2')!;
        const marker = guide.getChildByName('Pixel shape')!;
        marker.active = !this.shoulder;
        const meters = this.shoulder ? f.meterScale * f.vitalZoom : 1;
        this.playerMeter?.resetOffset();
        for (const row of this.enemyControls) row.meter?.resetOffset();
        child('PlayerVitals').setScale(meters, meters, 1);
        this.relicBar.fit(f, this.usesStoneRail);
        if (this.stoneRail?.active) {
            this.stoneRail.getComponent(UITransform)!.setContentSize(f.width + 2, stoneRailHeight);
            this.stoneRail.setPosition(0, (f.height - stoneRailHeight) / 2 + 1);
        }
        if (this.shoulder) {
            world.setScale(1, 1, 1);
            atmosphere.setRestingHeight(0);
            this.shoulder.fit(f);
            const hero = this.shoulder.hero.node.getChildByName('VitalsAnchor')!;
            const playerVitals = child('PlayerVitals');
            if (this.usesStoneRail) {
                playerVitals.setPosition(-f.width / 2 + 144 * meters, f.height / 2 - 125 * meters);
            } else {
                playerVitals.setWorldPosition(hero.worldPosition);
                if (f.vitalZoom > 1) {
                    const { x, y } = playerVitals.position;
                    playerVitals.setPosition(x + 123 * (f.vitalZoom - 1), y);
                }
            }
            message.setPosition(f.portrait > 0 ? f.width / 2 - 171 : 0,
                f.portrait > 0 ? f.actionY + 122 * f.controlScale : Math.max(-64, f.actionY + 114));
            [enemy, this.partner].forEach((actor, slot) => {
                if (!actor) return;
                const controls = this.enemyControls[slot];
                controls.vitals.setScale(meters, meters, 1);
                controls.vitals.setWorldPosition(actor.node.getChildByName('VitalsAnchor')!.worldPosition);
                controls.intent.node.setWorldPosition(actor.node.getChildByName('IntentAnchor')!.worldPosition);
                controls.intent.fitShoulder(f.width, !!this.partner, f.intentScale);
            });
        } else {
            message.setPosition(320, -100);
            world.setScale(a, a, 1);
            atmosphere.setRestingHeight(f.worldY);
            atmosphere.fitBackdrop(f.width / a, f.height / a, -f.worldY / a, -168);

            const side = enemy.node.getChildByName('VitalsAnchor');
            const hpX = side ? Math.min(f.healthX, root.convertToNodeSpaceAR(side.worldPosition).x) : f.healthX;
            child('PlayerVitals').setPosition(-hpX, f.healthY);
            child('EnemyVitals').setPosition(hpX, f.healthY);
            const crown = enemy.node.getChildByName('IntentAnchor');
            const intent = child('EnemyIntent');
            if (crown) intent.setWorldPosition(crown.worldPosition);
            else intent.setPosition(enemy.node.position.x * a, f.worldY + 102 * a);
            const target = child('enemy-target');
            const box = [enemy.node.position.x + 15, 22, 390, 380];
            target.setPosition(box[0] * a, box[1] * a + f.worldY);
            target.getComponent(UITransform)!.setContentSize(box[2] * a, box[3] * a);
            if (this.partner) {
                child('PlayerVitals').setPosition(-f.healthX, f.healthY);
                [enemy, this.partner].forEach((actor, slot) => {
                    const controls = this.enemyControls[slot];
                    const top = root.convertToNodeSpaceAR(actor.node.getChildByName('IntentAnchor')!.worldPosition);
                    const x = actor.node.position.x * a;
                    controls.vitals.setPosition(x + 23, top.y + 3);
                    controls.intent.node.setPosition(x - 91, top.y + 3);
                });
            }
        }
        [enemy, this.partner].forEach((actor, slot) => {
            const bounds = actor?.node.getChildByName('TargetBounds')?.getComponent(UITransform);
            if (!bounds) return;
            const hit = this.enemyControls[slot].target;
            hit.setWorldPosition(bounds.node.worldPosition);
            const scale = bounds.node.worldScale.x / this.screen.worldScale.x;
            hit.getComponent(UITransform)!.setContentSize(bounds.width * scale, bounds.height * scale);
        });
        // Both inspectors use the same clear space, left of the nearest target.
        if (this.shoulder) {
            const first = this.enemyControls[0].target;
            const left = first.position.x - first.getComponent(UITransform)!.width / 2;
            for (const { intent, target } of this.enemyControls)
                intent.fitInspector(target, left, f.width, f.height);
        }

        child('drawPile').setPosition(-f.pileX, f.pileY);
        child('discardPile').setPosition(f.pileX, f.pileY);
        child('StaminaGauge').setPosition(f.energyX, f.actionY);
        child('end-turn').setPosition(f.endX, f.actionY);
        for (const name of ['drawPile', 'discardPile'])
            child(name).setScale(f.controlScale, f.controlScale, 1);
        child('StaminaGauge').setScale(f.energyScale, f.energyScale, 1);
        const turn = child('end-turn');
        turn.setScale(f.turnScale, f.turnScale, 1);
        turn.getComponent(UITransform)!.height = 64 + 20 * f.portrait;
        const hand = child('Hand'), handScale = f.handScale;
        hand.setPosition(f.handX, f.handY);
        hand.setScale(handScale, handScale, 1);
        this.hand.fitWidth(f.handWidth / handScale);
        const seal = child('StaminaGauge').getChildByName('StaminaSeal');
        this.magician.fit(f, (seal ?? child('StaminaGauge')).getComponent(UITransform)!.height);
        const playArea = child('PlayArea'), bottom = f.playAreaBottom, top = f.height / 2 - 85;
        playArea.setPosition(0, (bottom + top) / 2);
        playArea.getComponent(UITransform)!.setContentSize(f.width - 32, top - bottom);
        // Keep the warrior's charge and armor above the shoulder-view health bar.
        child('banner-text2').setPosition(-f.width / 2 + 354, f.height / 2 - (this.shoulder ? 90 : 137));
        const weaponY = f.stacked ? f.height / 2 - 146 : 170;
        child('WeaponSlot').setPosition(720 - f.width / 2 + 23, weaponY);
    }
}
