import { Animation, Color, Node, resources, Sprite, SpriteFrame, UITransform } from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import type { EnemyView } from '../../core/state/EnemyState';
import { sliceAtlasFrame } from '../cards/CardFaceAssets';
import { SceneShade } from '../primitives/SceneShade';
import { ActorPresentation } from './ActorPresentation';
import { WhiteboxActor } from './WhiteboxActor';
import { prepareSurfaceLight, ShoulderLighting } from './ShoulderLighting';
import {
    sculptTiles,
    shoulderHero,
    shoulderOpponent,
    type ShoulderWindow,
} from './ShoulderComposition';

const frames = new Map<string, SpriteFrame>();
let preparation: Promise<void> | undefined;

/** Load a single set for the game session. Actor changes only select a frame,
 * so a slow asset callback cannot replace a later room or resurrect an enemy. */
export function prepareShoulderBattle(): Promise<void> {
    if (preparation) return preparation;
    const ids = Object.keys(sculptTiles);
    const names = [
        ...new Set(['hero', 'surface', 'depths', ...ids.map((id) => sculptTiles[id][0])]),
    ];
    const sheets = names.map(
        (name) =>
            new Promise<SpriteFrame>((resolve, reject) => {
                const path = `art/shoulder/${name}/spriteFrame`;
                resources.load(path, SpriteFrame, (error, frame) => {
                    if (error || !frame) reject(error ?? new Error('缺少战斗原画 ' + path));
                    else resolve(frame);
                });
            })
    );
    preparation = Promise.all([Promise.all(sheets), prepareSurfaceLight()])
        .then(([loaded]) => {
            names.forEach((name, index) => {
                loaded[index].addRef();
                frames.set(name, loaded[index]);
            });
            for (const id of ids) {
                const [sheet, x, y, w, h] = sculptTiles[id];
                frames.set(id, sliceAtlasFrame(frames.get(sheet)!, x, y, w, h));
            }
        })
        .catch((error) => {
            preparation = undefined;
            throw error;
        });
    return preparation;
}

export function expeditionBackdrop(stage: number): SpriteFrame {
    return frames.get(stage === 1 ? 'surface' : 'depths')!;
}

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
    sculpt.bind(frames.get(id)!, actorId === 'player');
    node.addComponent(Animation);
    const actor = node.addComponent(ActorPresentation);
    actor.actorId = actorId;
    actor.sculpt = sculpt;
    actor.impactAnchor = impact;
    return actor;
}

/** Native battle art for the two-depth map. Legacy prefab actors stay dormant
 * and remain available if a campaign switches back to the v1 rules. */
export class ShoulderBattle {
    readonly hero: ActorPresentation;
    private readonly stage: Node;
    private readonly backdrop: Sprite;
    private readonly figures = new Map<string, ActorPresentation>();
    private readonly previous: Node[];
    private readonly edge: SceneShade;
    private readonly originalTint: Color;
    private readonly surfaceLight = new ShoulderLighting();
    private light?: ShoulderLighting;
    private currentWindow?: ShoulderWindow;
    private ids: string[] = [];

    constructor(world: Node) {
        this.edge = world.parent!.getChildByName('SceneEdgeShade')!.getComponent(SceneShade)!;
        this.originalTint = this.edge.tint;
        this.edge.tint = new Color(26, 26, 26);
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
        const stage = game.extractionMap?.stage ?? game.expeditionMap?.stage ?? 1;
        const previousLight = this.light;
        this.light = stage === 1 ? this.surfaceLight : undefined;
        this.backdrop.spriteFrame = expeditionBackdrop(stage);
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
        if (previousLight !== this.light && this.currentWindow) this.fit(this.currentWindow);
        return formation;
    }

    fit(frame: ShoulderWindow): void {
        this.currentWindow = frame;
        const { width, height } = frame;
        this.stage.getComponent(UITransform)!.setContentSize(width, height);
        const aspect =
            this.backdrop.spriteFrame!.originalSize.width /
            this.backdrop.spriteFrame!.originalSize.height;
        // Keep the paving under the rear enemy after raising the formation.
        // Crop from the sky, keeping the source art in its original proportion.
        const rise = height * .12 * frame.portrait;
        const h = Math.max(height + 12 + rise, (width + 16) / aspect);
        this.backdrop.node.setPosition(0, rise / 2);
        this.backdrop.getComponent(UITransform)!.setContentSize(h * aspect, h);
        if (this.light) this.light.apply(this.backdrop, 'room');
        else this.backdrop.customMaterial = null;
        this.hero.sculpt!.place(shoulderHero(frame), this.light);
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
