import type { Random } from '../Random';
import type { EnemyDefinition } from './ScenarioTypes';
import { freezeData } from './ImmutableData';
import { renderText, textIssues, textKeys } from './RuleText';
import table from '../../../config/gameplay/suit-enemies.json';
import traits from '../../../config/gameplay/suit-traits.json';
import limits from '../../../config/gameplay/limits.json';

type Tier = 'normal' | 'elite' | 'boss';
export interface SuitAttack {
    readonly damage: number;
    readonly hits: number;
}
interface SuitEnemy extends EnemyDefinition {
    readonly tier: Tier;
    readonly cycle: readonly SuitAttack[];
    readonly rule: string;
    readonly hp: number;
    readonly attack: number;
    readonly strongAttack: number;
}

type SuitEnemyId = keyof typeof table.enemies;

/** A field cannot disappear by deleting its placeholder and its value together. */
const traitFields: Readonly<Record<SuitEnemyId, string>> = {
    s01: 'reduction',
    s02: 'bite',
    s03: 'bonus',
    s04: 'armor armorCap',
    s05: 'blast',
    s06: 'bonus',
    s07: 'reduction',
    s08: 'guards shave',
    s09: 'pounce',
    s10: 'gaps armor',
    s11: 'nails shot',
    s12: 'penalty limit',
    s13: 'armorCap',
    s14: 'turns bonus',
    s15: 'marks followUp',
    e01: 'earlyHit',
    e02: 'slot fee',
    e03: 'locks reduction',
    e04: 'length followUp',
    e06: 'armor',
    e07: 'armorPercent armorCap',
    e08: 'bonus bonusCap',
    e11: 'leftSlot rightSlot spike',
    e14: 'followUp fee',
    e15: 'damageGoal blockGoal followUp',
    b01: 'barDamage barCap',
    b05: 'cost weightCap bonus smelt strength strengthCap',
    b07: 'threshold bonus armor followUp shave',
    b10: 'blockPerEcho echoCap echoDamage tunedBlock',
    b12: 'size start penalty occupiedCap',
};

function invalidTrait(key: string): never {
    throw new Error('四面骰怪物机制参数无效 ' + key);
}

function readTraits() {
    const rows = traits.traits;
    if (
        traits.version !== 1 ||
        !rows ||
        Object.keys(rows).length !== Object.keys(traitFields).length
    )
        invalidTrait('traits');
    for (const id of Object.keys(traitFields) as SuitEnemyId[]) {
        const row = rows[id];
        if (!row || typeof row.rule !== 'string' || !row.rule.trim()) invalidTrait(id);
        const { rule, ...values } = row;
        const fields = traitFields[id].split(' ');
        const used = textKeys(rule);
        const data: Record<string, number> = values;
        if (Object.keys(data).length !== fields.length || textIssues(rule, data).length)
            invalidTrait(id);
        for (const key of fields) {
            const n = data[key];
            if (!Number.isSafeInteger(n) || n <= 0 || n > 1000 || used.indexOf(key) < 0)
                invalidTrait(id + '.' + key);
        }
    }
    const { s04, s10, s15, e04, e07, e08, e11, b01, b10, b12 } = rows;
    if (s04.armor > s04.armorCap) invalidTrait('s04.armorCap');
    if (s10.armor * s10.gaps > 100000) invalidTrait('s10.armor');
    if (s15.marks > limits.combat.handLimit) invalidTrait('s15.marks');
    if (e04.length > 256) invalidTrait('e04.length');
    if (e07.armorPercent > 100) invalidTrait('e07.armorPercent');
    if (e08.bonus > e08.bonusCap) invalidTrait('e08.bonusCap');
    if (
        e11.leftSlot < 2 ||
        e11.leftSlot >= e11.rightSlot ||
        e11.rightSlot >= limits.combat.handLimit
    )
        invalidTrait('e11.spikes');
    if (b01.barCap > 20) invalidTrait('b01.barCap');
    if (b10.tunedBlock >= b10.blockPerEcho || b10.echoCap > 10) invalidTrait('b10.echo');
    if (
        b12.start > b12.size ||
        !Array.isArray(traits.sealedSquares) ||
        traits.sealedSquares.length !== table.enemies.b12.cycle.length
    )
        invalidTrait('b12.board');
    for (const squares of traits.sealedSquares) {
        if (
            !Array.isArray(squares) ||
            !squares.length ||
            new Set(squares).size !== squares.length ||
            squares.some((n) => !Number.isInteger(n) || n < 1 || n > b12.size) ||
            squares.length + b12.occupiedCap >= b12.size
        )
            invalidTrait('b12.sealedSquares');
    }
    return freezeData(rows);
}

export const SUIT_TRAITS = readTraits();
export const SEALED_SQUARES: readonly (readonly number[])[] = freezeData(traits.sealedSquares);

/** Cycle entries are single hits, or [damage per hit, number of hits]. */
function readEnemies(): Readonly<Record<string, SuitEnemy>> {
    const result: Record<string, SuitEnemy> = {};
    for (const key of Object.keys(table.enemies) as (keyof typeof table.enemies)[]) {
        const row = table.enemies[key];
        const tier = key[0] === 'b' ? 'boss' : key[0] === 'e' ? 'elite' : 'normal';
        const cycle = row.cycle.map((value) => {
            const [damage, hits = 1] = Array.isArray(value) ? value : [value];
            return { damage, hits };
        });
        const positive = (n: number) => Number.isSafeInteger(n) && n > 0;
        if (
            cycle.length !== 3 ||
            cycle.some((a) => !positive(a.damage) || !positive(a.hits)) ||
            !positive(row.hp) ||
            !positive(row.supplies) ||
            !row.title
        )
            throw new Error('四面骰怪物数据无效 ' + key);
        if (
            key === 'e01' &&
            cycle.some((hit) => hit.hits !== 1 || hit.damage <= SUIT_TRAITS.e01.earlyHit)
        )
            invalidTrait('e01.earlyHit');
        const { rule, ...values } = SUIT_TRAITS[key];
        result[key] = {
            tier,
            title: row.title,
            rule: renderText(rule, values),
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

export function isSuitEnemy(id: string): boolean {
    return Object.prototype.hasOwnProperty.call(SUIT_ENEMIES, id);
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
        table.pairs.some(([front, rear]) => ids[0] === front && ids[1] === rear)
    );
}

function singles(ids: readonly string[]): string[][] {
    return ids.map((id) => [id]);
}

const first = singles(table.first);
const early = singles(table.early);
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
