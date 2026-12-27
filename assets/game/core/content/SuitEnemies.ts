import type { Random } from '../Random';
import type { EnemyDefinition } from './ScenarioTypes';
import { freezeData } from './ImmutableData';
import { renderText, textIssues, textKeys } from './RuleText';
import {
    cycleAttack,
    traitRange,
    isReliefHit,
    scaledEnemyHealth,
    type CycleStep,
    type MonsterId,
    type SuitAttack,
} from './EncounterPatterns';
import table from '../../../config/gameplay/suit-enemies.json';
import traits from '../../../config/gameplay/suit-traits.json';
export type { SuitAttack } from './EncounterPatterns';

type Tier = 'normal' | 'elite' | 'boss';
interface SuitEnemy extends EnemyDefinition {
    readonly tier: Tier;
    readonly cycle: readonly SuitAttack[];
    readonly moves: readonly string[];
    readonly ability: string;
    readonly rule: string;
    readonly hp: number;
    readonly attack: number;
    readonly strongAttack: number;
}
type SuitEnemyId = MonsterId;
const traitFields: Readonly<Record<MonsterId, string>> = {
    s01: 'shell',
    s02: '',
    s03: 'snap',
    s04: 'cover pairCover',
    s05: 'sand',
    s06: 'tusk pairTusk',
    s07: 'cover',
    s08: 'cover',
    s09: 'echo',
    s10: 'shell leak',
    s11: 'nail',
    s12: 'squeeze interval',
    s13: 'cover',
    s14: 'recoil',
    s15: 'ember burn',
    e01: 'relief',
    e02: 'rune backlash',
    e03: 'shell backlash',
    e04: 'relief',
    e06: 'cover',
    e07: 'cover heat backlash melt heatCap',
    e08: 'chant voices',
    e11: 'bones boneDamage',
    e14: 'cover',
    e15: '',
    b01: 'gate1 gate2 gate3 rock',
    b05: 'plate1 plate2 plate3 weight1 weight2 weight3 backlash',
    b07: 'bell',
    b10: 'echo1 echo2 echo3',
    b12: 'piece step cuePeriod relief',
};
const integer = (n: number, min = 1, max = 1000) => Number.isSafeInteger(n) && n >= min && n <= max;
function invalid(path: string): never {
    throw new Error('怪物配置无效 ' + path);
}
function readTraits() {
    const rows = traits.traits;
    if (
        traits.version !== 2 ||
        !integer(traits.phaseTurns) ||
        !rows ||
        Object.keys(rows).length !== Object.keys(traitFields).length
    )
        invalid('suit-traits');
    for (const id of Object.keys(traitFields) as MonsterId[]) {
        const row = rows[id];
        if (
            !row ||
            typeof row.rule !== 'string' ||
            !row.rule.trim() ||
            typeof row.ability !== 'string' ||
            !row.ability.trim() ||
            /[{}\r\n]/.test(row.ability)
        )
            invalid(id + '.ability');
        const { ability, rule, ...rest } = row;
        const values: Record<string, number> = rest,
            fields = traitFields[id].split(' ').filter(Boolean);
        const keys = textKeys(rule);
        if (Object.keys(values).length !== fields.length || textIssues(rule, values).length)
            invalid(id + '.rule');
        for (const key of fields) {
            const { min, max, step } = traitRange(id, key);
            if (!integer(values[key], min, max) || values[key] % step || keys.indexOf(key) < 0)
                invalid(id + '.' + key);
        }
    }
    if (rows.b12.relief > rows.b12.piece) invalid('b12.relief');
    return freezeData(rows);
}
export const SUIT_TRAITS = readTraits();
export const MONSTER_BOOK = freezeData(traits);

const fourSteps: readonly string[] = ['e01', 'e04', 'e08', 'e15', 'b01', 'b07', 'b10'];
function validateCycle(id: string, cycle: readonly CycleStep[]) {
    if (!Array.isArray(cycle) || cycle.length !== (fourSteps.indexOf(id) >= 0 ? 4 : 3))
        invalid(id + '.cycle');
    for (const [index, v] of cycle.entries()) {
        if (Array.isArray(v) && v.length !== 2) invalid(id + '.cycle.' + index);
        const { damage, hits } = cycleAttack(v);
        if (
            !integer(damage, 1, 10000) ||
            !integer(hits, 1, 20) ||
            damage * hits > 90000 ||
            (id === 'b10' && damage * hits > 45000)
        )
            invalid(id + '.cycle.' + index);
        if (isReliefHit(id, index)) {
            const relief = id === 'e01' ? SUIT_TRAITS.e01.relief : SUIT_TRAITS.e04.relief;
            if (hits !== 1 || damage <= relief)
                invalid(id + '.cycle.' + index + ' · 可选减伤招式须为单段，伤害大于减伤值');
        }
    }
}
export function spawnHealth(id: string, hp: number, stage: number) {
    return scaledEnemyHealth(hp, stage, id, table.deepHealthBonus);
}
function validHp(id: string, hp: number) {
    return integer(hp, 1, 100000) && spawnHealth(id, hp, 2) <= 100000;
}
function readEnemies(): Readonly<Record<string, SuitEnemy>> {
    if (
        table.version !== 2 ||
        !integer(table.deepHealthBonus, 0, 1000) ||
        !integer(table.earlyBattles, 1, 10000) ||
        !integer(table.earlyEliteBattles, 1, 10000) ||
        Object.keys(table.enemies).length !== Object.keys(traitFields).length
    )
        invalid('suit-enemies');
    const result: Record<string, SuitEnemy> = {};
    for (const id of Object.keys(traitFields) as MonsterId[]) {
        const row = table.enemies[id];
        const tier: Tier = id[0] === 'b' ? 'boss' : id[0] === 'e' ? 'elite' : 'normal';
        if (
            !row ||
            typeof row.title !== 'string' ||
            !row.title.trim() ||
            !validHp(id, row.hp) ||
            (tier === 'normal' && (!('soloOnly' in row) || typeof row.soloOnly !== 'boolean')) ||
            !integer(row.supplies, 1, 10000) ||
            !integer(row.rewardChoices, 0, 3)
        )
            invalid(id);
        validateCycle(id, row.cycle);
        if (
            !Array.isArray(row.moves) ||
            row.moves.length !== row.cycle.length ||
            row.moves.some(
                (m) => typeof m !== 'string' || !m.trim() || m.length > 24 || /[{}\r\n]/.test(m)
            )
        )
            invalid(id + '.moves');
        const cycle = row.cycle.map(cycleAttack);
        const { ability, rule, ...fields } = SUIT_TRAITS[id];
        result[id] = {
            tier,
            title: row.title,
            ability,
            rule: renderText(rule, fields),
            moves: row.moves,
            cycle,
            actorId: 'clay-' + tier,
            hp: row.hp,
            attack: cycle[0].damage,
            strongAttack: Math.max(...cycle.map((a) => a.damage)),
            rewardSupplies: row.supplies,
            rewardChoices: row.rewardChoices,
        };
    }
    return freezeData(result);
}
export const SUIT_ENEMIES = readEnemies();
export interface FormationBudget {
    readonly hp: readonly number[];
    readonly cycle: readonly (readonly CycleStep[])[];
    readonly supplies: number;
    readonly rewardChoices: number;
}
const formations: Readonly<Record<string, FormationBudget>> = freezeData(table.formations);
export function pairBudget(key: string): FormationBudget | undefined {
    return Object.prototype.hasOwnProperty.call(formations, key) ? formations[key] : undefined;
}
export function attackCycle(id: MonsterId, group: string, slot: number): readonly CycleStep[] {
    return pairBudget(group)?.cycle[slot] ?? table.enemies[id].cycle;
}
/** Exclude authored titles and explanations from ongoing expedition identities. */
export const ENCOUNTER_RULES = freezeData({
    version: table.version,
    deepHealthBonus: table.deepHealthBonus,
    phaseTurns: traits.phaseTurns,
    formations,
    monsters: (Object.keys(traitFields) as MonsterId[]).map((id) => {
        const { hp, cycle, supplies, rewardChoices } = table.enemies[id];
        const { ability, rule, ...values } = SUIT_TRAITS[id];
        return [id, hp, cycle, supplies, rewardChoices, values];
    }),
});

export function isSuitEnemy(id: string): boolean {
    return Object.prototype.hasOwnProperty.call(SUIT_ENEMIES, id);
}

/** Spawn constraints belong to the roster, not the stats of a monster already in a fight. */
function canPair(id: string): boolean {
    if (!isSuitEnemy(id) || SUIT_ENEMIES[id].tier !== 'normal') return false;
    const row = table.enemies[id as SuitEnemyId];
    return 'soloOnly' in row && row.soloOnly === false;
}

/** Only authored pairs can spawn. The order fixes which enemy acts first. */
export function validEncounter(ids: readonly string[], elite: boolean, boss: boolean): boolean {
    if (ids.length === 1 && isSuitEnemy(ids[0])) {
        const tier = boss ? 'boss' : elite ? 'elite' : 'normal';
        return SUIT_ENEMIES[ids[0]].tier === tier;
    }
    return (
        !boss &&
        !elite &&
        ids.length === 2 &&
        ids[0] !== ids[1] &&
        ids.every(canPair) &&
        table.pairs.some(([front, rear]) => ids[0] === front && ids[1] === rear)
    );
}

function singles(ids: readonly string[]): string[][] {
    return ids.map((id) => [id]);
}

const first = singles(table.first);
const early = singles(table.early);
for (const pair of table.pairs) {
    if (!Array.isArray(pair) || pair.length !== 2 || pair[0] === pair[1] || !pair.every(canPair))
        throw new Error('双怪编组只能选择允许组队的普通怪物');

    const key = pair.join('+'),
        budget = pairBudget(key);
    if (
        !budget ||
        !Array.isArray(budget.hp) ||
        budget.hp.length !== 2 ||
        !Array.isArray(budget.cycle) ||
        budget.cycle.length !== 2 ||
        !integer(budget.supplies, 1, 10000) ||
        !integer(budget.rewardChoices, 0, 3)
    )
        invalid('formations.' + key);
    pair.forEach((id, i) => {
        if (!validHp(id, budget.hp[i])) invalid('formations.' + key + '.hp');
        validateCycle(id, budget.cycle[i]);
    });
}
for (const key of Object.keys(formations))
    if (!table.pairs.some((p) => p.join('+') === key)) invalid('formations.' + key);
const late = [...singles(table.late), ...table.pairs];
const firstElites = singles(table.firstElites);
const elites = singles(table.elites);
const firstBosses = singles(table.firstBosses);
const deepBosses = singles(table.deepBosses);

for (const pool of [first, early, late, firstElites, elites, firstBosses, deepBosses]) {
    const boss = pool === firstBosses || pool === deepBosses;
    const elite = pool === firstElites || pool === elites;
    if (
        !pool.length ||
        pool.some((row) => !validEncounter(row, elite, boss) || row.some((id) => !isSuitEnemy(id)))
    )
        throw new Error('四面骰怪物编组无效');
    freezeData(pool);
}

/** Stage progression is authored alongside the encounter pools. */
export function selectEncounter(
    random: Random,
    stage: number,
    completed: number,
    elite: boolean,
    boss: boolean
): string[] {
    let pool: string[][];
    if (boss) pool = stage <= 1 ? firstBosses : deepBosses;
    else if (elite) pool = stage <= 1 && completed < table.earlyEliteBattles ? firstElites : elites;
    else if (completed === 0 && stage <= 1) pool = first;
    else pool = completed < table.earlyBattles ? early : late;
    return pool[random.int(0, pool.length - 1)].slice();
}
