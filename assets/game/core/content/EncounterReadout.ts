import type texts from '../../../config/text/texts.json';
import type { MonsterActionPlan } from './EncounterOrders';
import type { EncounterBook, MonsterId, MonsterTurn, SuitAttack, projectMonsterTurn } from './EncounterPatterns';
import { bossPhase } from './EncounterOrders';

type IntentText = (
    key: keyof typeof texts.groups.EnemyIntent,
    ...values: (string | number)[]
) => string;
type ProjectedTurn = ReturnType<typeof projectMonsterTurn>;

export function strikeBreakdown(strikes: readonly SuitAttack[]): string {
    return strikes.map(({ damage, hits }) => hits === 1 ? String(damage) : damage + '×' + hits)
        .join(' ＋ ') || '0';
}

export function monsterMoveName(
    id: MonsterId,
    moves: readonly string[],
    action: number,
    step: number,
    plan: Readonly<MonsterActionPlan> | undefined,
    say: IntentText
): string {
    if (id === 'e15' && plan?.order[1] === 2) {
        if (step === 0) return say('firstAxe');
        if (step === 2) return say('secondAxe');
        if (step === 3) return say('catchAxes', moves[1], moves[3]);
    }
    return moves[action];
}

export function monsterOrderNotes(
    view: MonsterTurn,
    turn: ProjectedTurn,
    moves: readonly string[],
    book: EncounterBook,
    say: IntentText
): string[] {
    const { id, plan, round, group, armor } = view;
    const { step, action, nextPlan } = turn;
    if (!plan || !nextPlan) return [];
    const last = plan.order.length - 1;
    const nextGroupPhase = bossPhase(round + last - step + 1, book.phaseTurns);
    const odd = Math.floor((round - 1) / plan.order.length) % 2;
    const current =
        id === 's08' && step === 1 && action === 2 ? nextPlan.order : plan.order;
    const describe = (order: readonly number[], route: Readonly<MonsterActionPlan>, cursor = -1) =>
        order.map((move, index) => {
            const name = monsterMoveName(id, moves, move, index, route, say);
            return index === cursor ? '【' + name + '】' : name;
        }).join(' → ');

    const lines = [say(id === 'b12' ? 'pawnOrder' : 'actionOrder', describe(current, plan, step))];
    if (step === last) lines.push(say('followingOrder', describe(nextPlan.order, nextPlan)));
    switch (id) {
        case 's03':
            if (group !== 's03+s06' && odd)
                lines.push(say('crackedThread', moves[1]));
            break;
        case 's06':
            if (group === 's03+s06') break;
            if (action === 0 && !nextPlan.alternate) lines.push(say('biteChoice', moves[2]));
            if (plan.alternate || (action === 0 && nextPlan.alternate))
                lines.push(say('biteDelayed', moves[2]));
            break;
        case 's08':
            if (step === 1 && action === 1 && armor > 0) {
                lines.push(say('shearChoice', moves[2], moves[1]));
            } else if (step === 1 && action === 2) {
                lines.push(say('shearDelayed', moves[1]));
            }
            break;
        case 's09':
            lines.push(say('echoOrder', plan.order[1], plan.order[2]));
            break;
        case 's10':
            if (!plan.alternate && round <= plan.order.length && armor > 0)
                lines.push(say('sandShellChoice', moves[2]));
            break;
        case 's13':
            if (action === 1 || action === 2)
                lines.push(say('sandPotChoice', moves[1], moves[0]));
            break;
        case 's15':
            lines.push(say('emberOrder', moves[plan.alternate ? 1 : 2]));
            break;
        case 'e02':
            lines.push(say(odd ? 'runesApart' : 'runesTogether'));
            break;
        case 'e03':
            if (action === 0 || action === 1) lines.push(say('chainChoice', moves[2]));
            break;
        case 'e06':
            if (action === 0 || step === 1) lines.push(say('guardChoice', moves[2], moves[1]));
            break;
        case 'e08':
            lines.push(say('chantOrder', 1 + odd, book.traits.e08.voices - odd));
            break;
        case 'e11':
            if (!plan.alternate) lines.push(say('boneChoice', moves[1], moves[2]));
            break;
        case 'b01':
            if ((action === 1 || action === 2) && nextGroupPhase === 3)
                lines.push(say('gateChoice', moves[0], moves[1]));
            break;
        case 'b07': {
            const phase = bossPhase(round - step, book.phaseTurns);
            if (phase > 1) lines.push(say('bellOrder', moves[0], 1, moves[2], phase - 1));
            break;
        }
        case 'b12':
            if (nextGroupPhase === 3) lines.push(say('pawnChoice'));
            break;
    }
    return lines;
}
