import { phrases } from './GameText';
import type { Random } from '../Random';
import type { EnemyDefinition } from './ScenarioTypes';
import encounters from './encounters.json';
import { freezeData } from './ImmutableData';
const say = phrases('LabyrinthEnemies');

export const ENCOUNTER_OPENING = freezeData(encounters.initialSteps);
export const LABYRINTH_ENEMIES = freezeData(encounters.enemies);
export type LabyrinthEnemyId = keyof typeof LABYRINTH_ENEMIES;
type Encounter = readonly [LabyrinthEnemyId] | readonly [LabyrinthEnemyId, LabyrinthEnemyId];

function formations(rows: string[][], name: string): readonly Encounter[] {
    if (!rows.length) throw new Error('空怪物池 ' + name);
    const groups: Encounter[] = [];
    for (const row of rows) {
        const [leader, partner] = row;
        if (!isLabyrinthEnemy(leader)) throw new Error('未知怪物 ' + leader + ' · ' + name);
        if (row.length === 1) groups.push([leader]);
        else if (row.length === 2 && isLabyrinthEnemy(partner)) groups.push([leader, partner]);
        else throw new Error('怪物编组无效 ' + name);
    }
    return freezeData(groups);
}

const easyRegularEncounters = formations(encounters.early, 'early');
const hardRegularEncounters = formations(encounters.late, 'late');
const regularEncounters = Object.freeze([...easyRegularEncounters, ...hardRegularEncounters]);
const eliteEncounters = formations(encounters.elite, 'elite');
const bossEncounter = formations(encounters.boss, 'boss');
export const LABYRINTH_BOSS_ID = bossEncounter[0][0];
export const EARLY_ENCOUNTER_THRESHOLD = encounters.earlyThreshold;

/** One entry is one equally likely formation, in front-to-back acting order. */
export function labyrinthEncounterPool(elite: boolean): readonly Encounter[] {
    return elite ? eliteEncounters : regularEncounters;
}

// Old routes identify the boss by room. The generated map can assign another room to its boss node.
export function labyrinthRoomEncounters(room: string, elite: boolean, boss = room === 'lampCourt'): readonly Encounter[] {
    return boss ? bossEncounter : labyrinthEncounterPool(elite);
}

/** Early encounters use a single enemy. Later draws include paired formations. */
export function labyrinthProgressEncounters(
    room: string,
    elite: boolean,
    battlesCompleted: number,
    boss = room === 'lampCourt'
): readonly Encounter[] {
    if (boss) return bossEncounter;
    if (elite) return eliteEncounters;
    return battlesCompleted < EARLY_ENCOUNTER_THRESHOLD
        ? easyRegularEncounters
        : hardRegularEncounters;
}

// Keep repeated rows meaningful. The front-to-back key shares its multiplier across duplicates.
const weights = freezeData(encounters.weights);
const modifiers = new Map<Encounter, number>();
for (const [rows, group] of [
    [easyRegularEncounters, weights.early], [hardRegularEncounters, weights.late],
    [eliteEncounters, weights.elite], [bossEncounter, weights.boss],
] as const) {
    for (const row of rows) {
        const weight = (group as Record<string, number>)[row.join('+')];
        if (typeof weight === 'number' && weight !== 1) modifiers.set(row, weight);
    }
}
export function pickEncounter(pool: readonly Encounter[], random: Random): Encounter {
    if (!modifiers.size || !pool.some((row) => modifiers.has(row)))
        return pool[random.int(0, pool.length - 1)];
    return random.weightedSample(pool, (row) => modifiers.get(row) ?? 1, 1)[0];
}

export function isLabyrinthEnemy(id: string): id is LabyrinthEnemyId {
    return Object.prototype.hasOwnProperty.call(LABYRINTH_ENEMIES, id);
}

export const ENEMY_ACTION_LABELS = { attack: say('attack'), prepare: say('prepare'), heavy: say('heavy') } as const;
export type EnemyAction = keyof typeof ENEMY_ACTION_LABELS;

export type EnemyEchoRule = 'finale-guard';
export function isEnemyEchoRule(value: unknown): value is EnemyEchoRule {
    return value === 'finale-guard';
}

export interface EnemyEchoConfig {
    readonly rule: EnemyEchoRule;
    readonly defaultHits: number;
    readonly armorGain: number;
    readonly growthGain: number;
}

/** Isolated prototype registry so whitebox mechanics stay out of shipped encounter pools & native scene checks. */
export const WHITEBOX_ECHO_ID = 'echo-whitebox' as const;
export const WHITEBOX_ENEMIES: Readonly<Record<'echo-whitebox', EnemyDefinition>> = freezeData({
    [WHITEBOX_ECHO_ID]: {
        title: '回响体 · 白模',
        actorId: WHITEBOX_ECHO_ID,
        hp: 36,
        attack: 3,
        strongAttack: 5,
        rewardSupplies: 2,
        rewardChoices: 3,
    },
});
export type WhiteboxEnemyId = keyof typeof WHITEBOX_ENEMIES;
export type PlayableEnemyId = LabyrinthEnemyId | WhiteboxEnemyId;

export const ENEMY_ECHO_CONFIGS: Readonly<Partial<Record<PlayableEnemyId, EnemyEchoConfig>>> =
    freezeData({
        [WHITEBOX_ECHO_ID]: {
            rule: 'finale-guard',
            defaultHits: 2,
            armorGain: 6,
            growthGain: 1,
        },
    });

export function isWhiteboxEnemy(id: string): id is WhiteboxEnemyId {
    return Object.prototype.hasOwnProperty.call(WHITEBOX_ENEMIES, id);
}

export function enemyEchoConfig(id: string): EnemyEchoConfig | undefined {
    return isWhiteboxEnemy(id) || isLabyrinthEnemy(id) ? ENEMY_ECHO_CONFIGS[id] : undefined;
}

export function resolveEnemySpec(
    enemies: Readonly<Record<string, EnemyDefinition>>,
    id: string
): EnemyDefinition {
    if (Object.prototype.hasOwnProperty.call(enemies, id)) return enemies[id];
    if (isWhiteboxEnemy(id)) return WHITEBOX_ENEMIES[id];
    throw new Error('缺少敌人定义 ' + id);
}
