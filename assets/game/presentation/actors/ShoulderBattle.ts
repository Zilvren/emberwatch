import { inkColor, pigment } from '../Palette';
import { Animation, Color, Node, Sprite, UITransform } from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import type { EnemyView } from '../../core/state/EnemyState';
import { backdropKey, expeditionBackdrop, sculptFrame } from '../ExpeditionArt';
import { battlefieldCrop } from '../ui/BattleWindowLayout';
import { SceneShade } from '../primitives/SceneShade';
import { ActorPresentation } from './ActorPresentation';
import { WhiteboxActor } from './WhiteboxActor';
import { ShoulderLighting } from './ShoulderLighting';
import { shoulderHero, shoulderOpponent, type ShoulderWindow } from './ShoulderComposition';
import camp from '../../../config/presentation/camp-presentation.json';

function layer(parent: Node, name: string): Node {
    const node = new Node(name);
    node.layer = parent.layer;
    node.parent = parent;
    node.addComponent(UITransform);
    return node;
}

function figure(parent: Node, id: string, actorId: string): ActorPresentation {
    const node = layer(parent, id);
    node.active = false;
    const impact = layer(node, 'ImpactAnchor');
    layer(node, 'IntentAnchor');
    layer(node, 'VitalsAnchor');
    layer(node, 'TargetBounds');
    const sculpt = node.addComponent(WhiteboxActor);
    sculpt.bind(sculptFrame(id), actorId === 'player');
    node.addComponent(Animation);
    const actor = node.addComponent(ActorPresentation);
    actor.actorId = actorId;
    actor.sculpt = sculpt;
    actor.impactAnchor = impact;
    return actor;
}

/** Both professions fight on the same native stage. */
export class ShoulderBattle {
    readonly hero: ActorPresentation;
    private readonly stage: Node;
    readonly backdrop: Sprite;
    private readonly figures = new Map<string, ActorPresentation>();
    private readonly previous: Node[];
    private readonly edge: SceneShade;
    private readonly originalTint: Color;
    private readonly surfaceLight = new ShoulderLighting();
    private light?: ShoulderLighting;
    private currentWindow?: ShoulderWindow;
    private ids: string[] = [];
    private warrior = false;

    constructor(world: Node) {
        this.edge = world.parent!.getChildByName('SceneEdgeShade')!.getComponent(SceneShade)!;
        this.originalTint = this.edge.tint;
        this.edge.tint = inkColor(pigment.ShoulderBattle.edgeTint);
        this.edge.redraw();
        this.previous = world.children.filter((node) => node.active);
        for (const node of this.previous) node.active = false;
        this.stage = layer(world, 'ShoulderStage');
        this.backdrop = layer(this.stage, 'Room').addComponent(Sprite);
        this.backdrop.sizeMode = Sprite.SizeMode.CUSTOM;
        this.hero = figure(this.stage, 'hero', 'player');
        this.hero.node.active = true;
    }

    show(game: GameReadModel, members: readonly EnemyView[]): ActorPresentation[] {
        const changed = this.warrior !== (game.profession === 'warrior');
        if (changed) {
            this.warrior = !this.warrior;
            this.hero.sculpt!.setPlayerFrame(sculptFrame(this.warrior ? camp.warrior.actorId : 'hero'), this.warrior);
        }
        const stage = game.extractionMap?.stage ?? game.expeditionMap?.stage ?? 1;
        const previousRoom = this.backdrop.spriteFrame;
        this.light = stage === 1 ? this.surfaceLight : undefined;
        this.backdrop.spriteFrame = expeditionBackdrop(game);
        this.ids = members.map((member) => member.enemy);
        for (const [id, actor] of this.figures) {
            if (this.ids.indexOf(id) < 0) actor.node.active = false;
        }
        const formation = members.map((member) => {
            const id = member.enemy;
            let actor = this.figures.get(id);
            if (!actor) {
                actor = figure(this.stage, id, game.scenario.enemies[id].actorId);
                this.figures.set(id, actor);
            }
            actor.node.active =
                member.hp > 0 || (actor.motion === 'death' && actor.isPlayingAction);
            return actor;
        });
        if (formation.length === 2) formation[1].node.setSiblingIndex(1);
        this.hero.node.setSiblingIndex(this.stage.children.length - 1);
        // The layout can reuse the same formation when the backdrop changes.
        if (this.currentWindow && (changed || previousRoom !== this.backdrop.spriteFrame)) {
            this.fit(this.currentWindow);
        }
        return formation;
    }

    fit(frame: ShoulderWindow): void {
        this.currentWindow = frame;
        const { width, height } = frame;
        this.stage.getComponent(UITransform)!.setContentSize(width, height);
        const aspect =
            this.backdrop.spriteFrame!.originalSize.width /
            this.backdrop.spriteFrame!.originalSize.height;
        const crop = battlefieldCrop(frame, aspect);
        this.backdrop.node.setPosition(0, crop.y);
        this.backdrop.getComponent(UITransform)!.setContentSize(crop.width, crop.height);
        // Each landscape has painted moonlight. Light only the figures and contact shadows.
        const hero = shoulderHero(frame, this.warrior ? camp.warrior.actorId : undefined);
        this.hero.sculpt!.place(hero, this.light, backdropKey(this.backdrop.spriteFrame));
        this.ids.forEach((id, i) =>
            this.figures
                .get(id)!
                .sculpt!.place(shoulderOpponent(frame, id, i, this.ids.length === 2), this.light)
        );
    }

    dispose(): void {
        this.edge.tint = this.originalTint;
        this.edge.redraw();
        this.stage.removeFromParent();
        this.stage.destroy();
        this.surfaceLight.dispose();
        for (const node of this.previous) node.active = true;
    }
}
