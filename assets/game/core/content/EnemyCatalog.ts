import {
    ENEMY_ACTION_LABELS,
    type EnemyAction,
    LABYRINTH_ENEMIES,
    isLabyrinthEnemy,
    labyrinthEncounterPool,
    type LabyrinthEnemyId,
} from './LabyrinthEnemies';

export interface EnemyActionPlan {
    readonly attack: number;
    readonly strongAttack: number;
    readonly actions: readonly EnemyAction[];
    readonly loopStart: number;
}

/** The workshop can edit either layer. Reset only drops the optional override. */
export interface EnemyProfile extends EnemyActionPlan {
    readonly hp: number;
    readonly override?: EnemyActionPlan;
}

export interface EnemyCatalog {
    readonly version: 1;
    readonly plans: Readonly<Record<LabyrinthEnemyId, EnemyProfile>>;
    readonly formationHealth: Readonly<Record<string, readonly [number, number]>>;
}

export class EnemyCatalogError extends Error {
    constructor(public readonly issues: string[]) {
        super(issues.join('\n'));
        this.name = 'EnemyCatalogError';
    }
}

function record(value: unknown): value is Record<string, unknown> {
    return !!value && typeof value === 'object' && !Array.isArray(value);
}
function integer(value: unknown, min = 0, max = 100000): value is number {
    return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}
export function validEnemyActions(steps: unknown): steps is EnemyAction[] {
    return (
        Array.isArray(steps) &&
        steps.length > 0 &&
        Array.from(steps).every(
            (step) =>
                typeof step === 'string' &&
                Object.prototype.hasOwnProperty.call(ENEMY_ACTION_LABELS, step)
        )
    );
}

function readPlan(
    raw: unknown,
    label: string,
    issues: string[],
    profile = false
): EnemyActionPlan | null {
    const allowed = ['attack', 'strongAttack', 'actions', 'loopStart'];
    if (profile) allowed.push('hp', 'override');
    if (
        !record(raw) ||
        !integer(raw.attack) ||
        !integer(raw.strongAttack) ||
        !validEnemyActions(raw.actions) ||
        !integer(raw.loopStart, 0, raw.actions.length - 1) ||
        Object.keys(raw).some((key) => allowed.indexOf(key) < 0)
    ) {
        issues.push(label + ' 的动作或伤害数值无效，请检查字段、伤害、非空序列和循环起点。');
        return null;
    }
    return Object.freeze({
        attack: raw.attack,
        strongAttack: raw.strongAttack,
        actions: Object.freeze([...raw.actions]),
        loopStart: raw.loopStart,
    });
}

/** Parse into a new immutable snapshot. The editor, tests and shipped build share this parser. */
export function validateEnemyCatalog(raw: unknown): EnemyCatalog {
    if (
        !record(raw) ||
        raw.version !== 1 ||
        !record(raw.plans) ||
        !record(raw.formationHealth) ||
        Object.keys(raw).length !== 3
    )
        throw new EnemyCatalogError([
            '怪物表需要版本 1、行动方案 plans 和编组血量 formationHealth。',
        ]);
    const issues: string[] = [];
    const plans = {} as Record<LabyrinthEnemyId, EnemyProfile>;
    for (const id of Object.keys(raw.plans))
        if (!isLabyrinthEnemy(id)) issues.push('未知怪物编号 ' + id);
    for (const id of Object.keys(LABYRINTH_ENEMIES) as LabyrinthEnemyId[]) {
        const row = raw.plans[id];
        if (!record(row) || !integer(row.hp, 1)) {
            issues.push(id + ' 缺少方案或生命值无效。');
            continue;
        }
        const plan = readPlan(row, id, issues, true);
        const override =
            row.override === undefined ? null : readPlan(row.override, id + '.override', issues);
        if (plan)
            plans[id] = Object.freeze({ hp: row.hp, ...plan, ...(override ? { override } : {}) });
    }
    const formationHealth: Record<string, readonly [number, number]> = {};
    const pairs = labyrinthEncounterPool(false)
        .filter((row) => row.length === 2)
        .map((row) => row.join('+'));
    for (const key of Object.keys(raw.formationHealth))
        if (pairs.indexOf(key) < 0) issues.push('未知双怪编组 ' + key);
    for (const key of pairs) {
        const pair = raw.formationHealth[key];
        if (
            !Array.isArray(pair) ||
            pair.length !== 2 ||
            !integer(pair[0], 1) ||
            !integer(pair[1], 1)
        )
            issues.push(key + ' 需要前后两项 1～100000 的整数生命。');
        else formationHealth[key] = Object.freeze([pair[0], pair[1]] as [number, number]);
    }
    if (issues.length) throw new EnemyCatalogError(issues);
    return Object.freeze({
        version: 1,
        plans: Object.freeze(plans),
        formationHealth: Object.freeze(formationHealth),
    });
}

export function activeEnemyPlan(row: EnemyProfile): EnemyActionPlan {
    return row.override ?? row;
}
