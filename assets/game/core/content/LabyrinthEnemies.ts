export const LABYRINTH_BOSS_ID = 'lamp-court-warden';
export const LABYRINTH_ENEMIES = {
    'ash-moth': { title: '灰灯蛾', actorId: 'ash-moth', hp: 20, attack: 2, strongAttack: 4, rewardSupplies: 1, rewardChoices: 3 },
    'stone-claw': { title: '叩石螯', actorId: 'stone-claw', hp: 24, attack: 4, strongAttack: 7, rewardSupplies: 2, rewardChoices: 3 },
    'veil-idol': { title: '垂幡守像', actorId: 'veil-idol', hp: 17, attack: 4, strongAttack: 8, rewardSupplies: 3, rewardChoices: 3 },
    'gate-warden': { title: '镇闸石螯', actorId: 'stone-claw', hp: 58, attack: 6, strongAttack: 12, rewardSupplies: 4, rewardChoices: 3 },
    [LABYRINTH_BOSS_ID]: { title: '沉灯庭守门者', actorId: 'veil-idol', hp: 68, attack: 6, strongAttack: 14, rewardSupplies: 5, rewardChoices: 3 },
    'stymphalian-bird': { title: '斯廷法洛斯鸟', actorId: 'stymphalian-bird', hp: 27, attack: 2, strongAttack: 5, rewardSupplies: 2, rewardChoices: 3 },
    cyclops: { title: '独眼石巨人', actorId: 'cyclops', hp: 26, attack: 4, strongAttack: 9, rewardSupplies: 2, rewardChoices: 3 },
    minotaur: { title: '弥诺陶洛斯', actorId: 'minotaur', hp: 24, attack: 4, strongAttack: 9, rewardSupplies: 3, rewardChoices: 3 },
    hydra: { title: '许德拉', actorId: 'hydra', hp: 26, attack: 3, strongAttack: 6, rewardSupplies: 2, rewardChoices: 3 },
    charybdis: { title: '卡律布狄斯', actorId: 'charybdis', hp: 26, attack: 3, strongAttack: 6, rewardSupplies: 2, rewardChoices: 3 },
    symplegades: { title: '相撞双岩', actorId: 'symplegades', hp: 32, attack: 4, strongAttack: 8, rewardSupplies: 2, rewardChoices: 3 },
    'orthros-hound': { title: '双首冥犬', actorId: 'orthros-hound', hp: 26, attack: 3, strongAttack: 6, rewardSupplies: 2, rewardChoices: 3 },
    'gilded-hind': { title: '金角穴鹿', actorId: 'gilded-hind', hp: 29, attack: 3, strongAttack: 6, rewardSupplies: 2, rewardChoices: 3 },
    'flint-boar': { title: '燧牙山猪', actorId: 'flint-boar', hp: 23, attack: 4, strongAttack: 8, rewardSupplies: 3, rewardChoices: 3 },
    'well-scorpion': { title: '冥井巨蝎', actorId: 'well-scorpion', hp: 25, attack: 3, strongAttack: 6, rewardSupplies: 2, rewardChoices: 3 },
    'bag-of-winds': { title: '风神皮囊', actorId: 'bag-of-winds', hp: 31, attack: 3, strongAttack: 6, rewardSupplies: 2, rewardChoices: 3 },
    'spindle-weaver': { title: '梭腹织蛛', actorId: 'spindle-weaver', hp: 28, attack: 2, strongAttack: 4, rewardSupplies: 2, rewardChoices: 3 },
    'bellwing-bat': { title: '钟翼洞蝠', actorId: 'bellwing-bat', hp: 25, attack: 2, strongAttack: 4, rewardSupplies: 2, rewardChoices: 3 },
    'vault-tortoise': { title: '穹壳岩龟', actorId: 'vault-tortoise', hp: 31, attack: 3, strongAttack: 8, rewardSupplies: 3, rewardChoices: 3 },
    'bronze-tripod': { title: '炉心三足鼎', actorId: 'bronze-tripod', hp: 22, attack: 4, strongAttack: 8, rewardSupplies: 2, rewardChoices: 3 },
    'ember-newt': { title: '余烬火蜥', actorId: 'ember-newt', hp: 26, attack: 2, strongAttack: 4, rewardSupplies: 2, rewardChoices: 3 },
};

export type LabyrinthEnemyId = keyof typeof LABYRINTH_ENEMIES;
type Encounter = readonly [LabyrinthEnemyId, ...LabyrinthEnemyId[]];

const easyRegularEncounters: readonly Encounter[] = [
    ['ash-moth'], ['stone-claw'], ['veil-idol'], ['hydra'], ['orthros-hound'],
    ['flint-boar'], ['well-scorpion'], ['bellwing-bat'], ['bronze-tripod'], ['ember-newt'],
];
const hardRegularEncounters: readonly Encounter[] = [
    ['stymphalian-bird'], ['cyclops'], ['minotaur'], ['charybdis'], ['symplegades'],
    ['gilded-hind'], ['bag-of-winds'], ['spindle-weaver'], ['vault-tortoise'],
    ['stymphalian-bird', 'stymphalian-bird'], ['bellwing-bat', 'bellwing-bat'],
    ['spindle-weaver', 'ember-newt'],
];
const regularEncounters: readonly Encounter[] = [
    ...easyRegularEncounters,
    ...hardRegularEncounters,
];
const eliteEncounters: readonly Encounter[] = [['gate-warden']];
const bossEncounter: readonly Encounter[] = [[LABYRINTH_BOSS_ID]];

export const EARLY_ENCOUNTER_THRESHOLD = 3;

/** Starting HP by slot in a paired encounter. In-progress battles retain the values they saved. */
export const LABYRINTH_GROUP_HEALTH: Readonly<Record<string, readonly [number, number]>> = {
    'stymphalian-bird+stymphalian-bird': [12, 12],
    'bellwing-bat+bellwing-bat': [12, 12],
    'spindle-weaver+ember-newt': [12, 10],
};

/** One entry is one equally likely formation, in front-to-back acting order. */
export function labyrinthEncounterPool(elite: boolean): readonly Encounter[] {
    return elite ? eliteEncounters : regularEncounters;
}

export function labyrinthRoomEncounters(room: string, elite: boolean): readonly Encounter[] {
    return room === 'lampCourt' ? bossEncounter : labyrinthEncounterPool(elite);
}

/** Progress-scaled encounter pool (STS2-style: early single-enemy pool -> full hard/paired pool). */
export function labyrinthProgressEncounters(
    room: string,
    elite: boolean,
    battlesCompleted: number
): readonly Encounter[] {
    if (room === 'lampCourt') return bossEncounter;
    if (elite) return eliteEncounters;
    return battlesCompleted < EARLY_ENCOUNTER_THRESHOLD
        ? easyRegularEncounters
        : hardRegularEncounters;
}

export const ENEMY_ACTION_LABELS = { attack: '普攻', prepare: '蓄势', heavy: '重击' };
export type EnemyAction = keyof typeof ENEMY_ACTION_LABELS;
export const DEFAULT_ENEMY_ACTIONS: readonly EnemyAction[] = ['attack', 'prepare', 'heavy'];
export const DEFAULT_ENEMY_LOOP_START = 1;

const patterns: Partial<Record<LabyrinthEnemyId, readonly EnemyAction[]>> = {
    [LABYRINTH_BOSS_ID]: ['prepare', 'attack', 'prepare', 'heavy', 'prepare'],
    'gate-warden': ['attack', 'prepare', 'heavy', 'prepare'],
    'stymphalian-bird': ['attack', 'prepare', 'heavy'],
    cyclops: ['prepare', 'heavy', 'prepare', 'attack'],
    minotaur: ['attack', 'prepare', 'heavy', 'prepare'],
    hydra: ['attack', 'attack', 'prepare', 'heavy'],
    charybdis: ['prepare', 'heavy', 'attack'],
    symplegades: ['prepare', 'prepare', 'heavy'],
    'orthros-hound': ['attack', 'attack', 'prepare', 'heavy'],
    'gilded-hind': ['prepare', 'heavy', 'attack', 'prepare'],
    'flint-boar': ['prepare', 'heavy', 'attack'],
    'well-scorpion': ['attack', 'prepare', 'heavy', 'prepare'],
    'bag-of-winds': ['prepare', 'attack', 'prepare', 'heavy'],
    'spindle-weaver': ['prepare', 'attack', 'attack'],
    'bellwing-bat': ['attack', 'prepare', 'heavy'],
    'vault-tortoise': ['prepare', 'prepare', 'heavy'],
    'bronze-tripod': ['attack', 'prepare', 'heavy'],
    'ember-newt': ['attack', 'attack', 'prepare', 'heavy'],
};

export function defaultEnemyPlan(id: LabyrinthEnemyId): EnemyActionPlan {
    const { attack, strongAttack } = LABYRINTH_ENEMIES[id];
    return { attack, strongAttack, actions: [...(patterns[id] ?? DEFAULT_ENEMY_ACTIONS)],
        loopStart: patterns[id] ? 0 : DEFAULT_ENEMY_LOOP_START };
}

export interface EnemyActionPlan {
    attack: number;
    strongAttack: number;
    actions: EnemyAction[];
    loopStart: number;
}

export interface EnemySequence {
    actions: EnemyAction[];
    index: number;
    loopStart: number;
}

export function isLabyrinthEnemy(id: string): id is LabyrinthEnemyId {
    return Object.prototype.hasOwnProperty.call(LABYRINTH_ENEMIES, id);
}

export function validEnemyActions(actions: unknown): actions is EnemyAction[] {
    return Array.isArray(actions) && actions.length > 0 &&
        actions.every(action => typeof action === 'string' && Object.prototype.hasOwnProperty.call(ENEMY_ACTION_LABELS, action));
}

type SequenceView = Omit<Readonly<EnemySequence>, 'actions'> & { readonly actions: readonly EnemyAction[] };

export interface BattleEnemy {
    enemy: string;
    hp: number;
    maxHp: number;
    attack: number;
    strongAttack: number;
    bloodErosionTurns?: number;
    intent: 'attack' | 'prepare';
    boosted: boolean;
    enemySequence?: EnemySequence;
}
export type EnemyView = Omit<Readonly<BattleEnemy>, 'enemySequence'> & { readonly enemySequence?: SequenceView };
type EnemyLine = EnemyView & { readonly companions?: readonly EnemyView[] };

/** The lead occupies slot zero in both historical and group saves. Slots survive individual defeats. */
export function battleEnemies(battle: BattleEnemy & { companions?: BattleEnemy[] }): BattleEnemy[];
export function battleEnemies(battle: EnemyLine): EnemyView[];
export function battleEnemies(battle: EnemyLine): EnemyView[] {
    return [battle, ...(battle.companions ?? [])];
}

export function hasLivingEnemy(battle: EnemyLine): boolean {
    return battle.hp > 0 || !!battle.companions?.some(enemy => enemy.hp > 0);
}

export function intentDamage(enemy: EnemyView): number {
    return enemy.hp <= 0 || enemy.intent === 'prepare' ? 0 : enemy.boosted ? enemy.strongAttack : enemy.attack;
}

export function nextEnemyStep(sequence: SequenceView): number {
    return sequence.index + 1 < sequence.actions.length ? sequence.index + 1 : sequence.loopStart;
}

export function nextEnemyAction(battle: {
    readonly intent: 'attack' | 'prepare';
    readonly enemySequence?: SequenceView;
}): EnemyAction {
    const sequence = battle.enemySequence;
    if (sequence) return sequence.actions[nextEnemyStep(sequence)];
    return battle.intent === 'prepare' ? 'heavy' : 'prepare';
}
