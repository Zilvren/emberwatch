import { SUITS, suitCard, type SuitCard } from '../../content/SuitCards';
import { allTargets, amounts, effectiveSuit } from '../../queries/SuitQueries';
import type { EffectMode, SuitEffect, SuitPlay, SuitSnapshot } from '../../state/SuitState';
import type { SuitRuntime } from './SuitRuntime';
import { executeWager, rollAndSettle } from './SuitWagers';

/** Reserve all real entities before any earlier candidate can draw or reshuffle. */
function reserveFour(r: SuitRuntime): void {
    const reserved: SuitPlay[] = [];
    for (const color of SUITS) {
        const candidates = r.b.draw.filter((card) => effectiveSuit(r.s, card, r.ports) === color);
        if (!candidates.length) continue;
        const card = r.pick(candidates);
        r.b.draw.splice(r.b.draw.indexOf(card), 1);
        reserved.push({ step: 'play', card, auto: true });
    }
    for (let i = reserved.length - 1; i >= 0; i--) r.s.stack.push(reserved[i]);
}

export function spendWeak(r: SuitRuntime, slot: number, kind: string, mode: EffectMode): void {
    const enemy = r.enemies[slot];
    if (!enemy?.hp) return;
    const count = enemy.weak ?? 0;
    enemy.weak = 0;
    const damage = suitCard(kind)!.boost;
    for (let i = 0; i < count && enemy.hp > 0; i++) r.damage(slot, damage, kind, mode);
}

function wager(r: SuitRuntime, task: SuitEffect, shot: SuitSnapshot, d: SuitCard): void {
    if (task.mode === 'copy' || task.mode === 'history') executeWager(r, d, shot.wager, task.mode);
    else if (task.owner) r.s.stack.push({ step: 'wager', owner: task.owner, kind: d.id });
}

/** Copies and histories enter directly. Only their actual resource operations are repeated. */
export function resolveEffect(r: SuitRuntime, task: SuitEffect): void {
    const finish = r.finish(task.owner),
        shot = finish?.shot ?? task.shot,
        mode = task.mode;
    const { b, s } = r,
        d = suitCard(shot.kind);
    const activeCard = mode === 'active' ? finish?.card : undefined;
    if (task.remaining > 0)
        s.stack.push({ ...task, shot, mode: 'copy', remaining: task.remaining - 1 });
    if (!d) {
        if (!r.ports.customEffect) throw new Error('缺少自定义卡牌效果 ' + shot.kind);
        r.ports.customEffect(task,finish?.card,r.ports.emit);
        return;
    }
    if (shot.type === 'power') {
        if (d.code === '67' || d.code === '69') r.enterGamble();
        s.powers.push(shot.kind);
        return;
    }
    const slot = r.enemies[task.target]?.hp ? task.target : r.living[0];
    const { damage, hits, block, nextBlock, cash, follow } = amounts(b, shot);
    if (d.code === '11') s.turn.loss = 0;
    r.cash(cash);
    if (shot.type === 'attack') {
        const slots = allTargets(s, shot) ? r.living : [slot];
        for (const index of slots) {
            if (d.code === '06') {
                r.damage(index, damage, d.id, mode);
                r.status(index, 'vulnerable', d.vulnerable);
                r.damage(index, follow, d.id, mode);
            } else {
                for (let hit = 0; hit < hits && r.enemies[index]?.hp > 0; hit++)
                    r.damage(index, hit === 0 ? damage : follow, d.id, mode);
            }
        }
    }
    if (d.code !== '39') r.block(block, d.id, activeCard);
    s.nextBlock += nextBlock;
    if (!r.active) return;

    const on = shot.onSuit,
        ids = () => b.hand.map((c) => c.id);
    const move = (direction: 'forward' | 'back') => {
        if (mode === 'history') {
            if (direction === 'forward') r.advance();
            else {
                const options = r.backChoices();
                if (options.length) r.back(r.pick(options, 'forward'));
            }
        } else s.stack.push({ step: 'move', direction });
    };
    switch (d.code) {
        case 'B4':
        case '37':
            move('forward');
            break;
        case '01':
            r.deposit(d.chips);
            wager(r, task, shot, d);
            break;
        case '09':
            if (s.lit.length === SUITS.length && r.advance().full)
                r.damage(slot, damage, d.id, mode);
            break;
        case '10':
            if (s.ticket) s.ticket.riders.push({ kind: d.id, damage: d.boost });
            break;
        case '18':
            s.stack.push({ step: 'replay', index: 0, focus: slot });
            break;
        case '20':
            s.turn.guardIncome += d.chips;
            break;
        case '28':
            move('back');
            break;
        case '29':
            s.turn.reduction += d.reduction;
            break;
        case '34':
            s.encoreEnergy += d.energy;
            s.encoreDraw += d.draw;
            break;
        case '36':
            if (shot.colors >= 2) s.preventHits++;
            if (shot.colors >= 3) s.nextExtra++;
            break;
        case '38':
            if (d.upgraded && on) {
                r.draw(d.bonus);
                move('forward');
            } else {
                r.draw(d.draw);
                r.advance();
                if (on) r.draw(d.boost);
            }
            break;
        case '39':
            r.draw(d.draw);
            if (s.ticket) {
                r.block(d.block, d.id, activeCard);
                s.ticket.rescues++;
            }
            break;
        case '40': {
            const old = ids();
            for (const card of r.draw(d.draw)) r.dye(card, s.face);
            if (on && !s.gamble)
                s.stack.push({ step: 'dye', ids: old, count: d.dye, color: s.face, draw: 0 });
            break;
        }
        case '41':
            r.draw(d.draw);
            break;
        case '42':
            if (on) {
                if (d.upgraded) move('forward');
                else r.advance();
            }
            break;
        case '43':
            if (!s.gamble && !s.turn.locked) {
                r.advance();
                if (r.active) r.advance();
                if (on) r.draw(d.draw);
            }
            break;
        case '44':
            s.stack.push({ step: 'retain' });
            break;
        case '45':
            r.draw(d.draw);
            if (!s.gamble && b.hand.filter((c) => effectiveSuit(s, c,r.ports) === s.face).length >= 3)
                r.energy(d.energy);
            break;
        case '46':
            r.draw(d.draw);
            rollAndSettle(r, false, d.boost);
            break;
        case '47':
            r.energy(d.energy);
            s.debt += d.debt;
            break;
        case '51': {
            if (s.gamble) break;
            const extinguished = Math.max(0, s.lit.length - 1);
            s.lit = [s.face];
            r.energy(extinguished * d.energy);
            r.draw(extinguished * d.draw);
            break;
        }
        case '53':
            executeWager(r, d, shot.wager, mode);
            break;
        case '54':
            if (!s.gamble) s.turn.wheels.push(d.id);
            break;
        case '55':
            r.status(slot, 'weak', d.weak);
            break;
        case '56':
            r.status(slot, 'weak', d.weak);
            if (!s.gamble) {
                if (on) for (const card of b.hand) r.dye(card, s.face);
                else
                    s.stack.push({ step: 'dye', ids: ids(), count: d.dye, color: s.face, draw: 0 });
            }
            break;
        case '57':
            r.advance();
            if (on) for (const index of r.living) r.status(index, 'weak', d.weak);
            break;
        case '58':
            if (!s.gamble)
                s.stack.push({ step: 'dye', ids: ids(), count: d.dye, draw: on ? d.draw : 0 });
            break;
        case '59':
            r.deposit(d.chips);
            wager(r, task, shot, d);
            break;
        case '60':
            r.draw(d.draw);
            wager(r, task, shot, d);
            break;
        case '61':
            if (mode === 'copy' || mode === 'history') {
                if (shot.spendWeak) spendWeak(r, slot, d.id, mode);
            } else if (r.enemies[slot]?.hp && r.enemies[slot].weak && task.owner)
                s.stack.push({
                    step: 'spend-weak',
                    owner: task.owner,
                    kind: d.id,
                    target: slot,
                    mode,
                });
            else r.record(task.owner, { spendWeak: false });
            break;
        case '62':
            if (allTargets(s, shot))
                for (const index of r.living) r.status(index, 'vulnerable', d.vulnerable);
            else r.status(slot, 'vulnerable', d.vulnerable);
            break;
        case '64':
            r.draw(d.draw);
            if (on) r.energy(d.energy);
            if (!s.gamble) s.turn.attackCopies++;
            break;
        case '65':
            for (const index of r.living) r.status(index, 'weak', d.weak);
            break;
        case '71':
            if (s.gamble) break;
            s.turn.locked = true;
            for (const card of b.hand) {
                r.dye(card, s.face);
                s.turn.discounts[card.id] = (s.turn.discounts[card.id] ?? 0) + d.boost;
            }
            break;
        case '72':
            reserveFour(r);
            break;
    }
}
