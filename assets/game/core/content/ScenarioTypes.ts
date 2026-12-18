/** Stable authored IDs also appear in saves. Display names and behavior belong to definitions. */
export type Route = string;
export type NodeKind = string;
export type EnemyId = string;
export type MapIcon = 'scavenge' | 'supply' | 'battle' | 'elite' | 'rest';
export interface EnemyDefinition {
    readonly title: string;
    readonly actorId: string;
    // Standalone scenarios may provide their own stats. The labyrinth uses data/enemies.json.
    readonly hp?: number;
    readonly attack?: number;
    readonly strongAttack?: number;
    readonly rewardSupplies: number;
    readonly rewardChoices: number;
}
interface NodeDefinitionBase {
    readonly title: string;
    readonly icon: MapIcon;
}
export type NodeDefinition = NodeDefinitionBase &
    (
        | { type: 'battle'; enemyId: EnemyId; companions?: readonly EnemyId[] }
        | { type: 'rest'; restoreHealth: number }
        | {
              type: 'scavenge';
              cost: number;
              supplies: readonly [number, number];
              cardReward: 'fixed' | 'random';
              discover?: boolean;
              supplyCard?: true;
          }
    );
export interface GameScenario {
    readonly id: string;
    readonly version: number;
    readonly title: string;
    readonly initialDay: number;
    readonly initialSupplies: number;
    readonly initialHealth: number;
    readonly maxHealth?: number;
    readonly fixedNodeId: NodeKind;
    readonly nodes: Readonly<Record<NodeKind, Readonly<NodeDefinition>>>;
    readonly routes: Readonly<Record<Route, readonly NodeKind[]>>;
    readonly routeDescriptions?: Readonly<Record<Route, string>>;
    readonly enemies: Readonly<Record<EnemyId, EnemyDefinition>>;
}
