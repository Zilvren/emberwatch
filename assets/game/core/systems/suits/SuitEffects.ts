import { SUITS, suitCard } from '../../content/SuitCards';
import { amounts, cardPairs, effectiveSuit } from '../../queries/SuitQueries';
import type { SuitEffect, SuitPlay } from '../../state/SuitState';
import type { SuitRuntime } from './SuitRuntime';

/** Reserve all four real entities first. An earlier draw, nested 72 or shuffle cannot take a later candidate. */
function reserveFour(r: SuitRuntime): void {
    const reserved: SuitPlay[] = [];
    for (const color of SUITS) {
        const candidates = r.b.draw.filter((card) => effectiveSuit(r.s, card) === color);
        if (!candidates.length) continue;
        const card = r.pick(candidates);
        r.b.draw.splice(r.b.draw.indexOf(card), 1);
        reserved.push({ step: 'play', card, auto: true });
    }
    for (let i = reserved.length - 1; i >= 0; i--) r.s.stack.push(reserved[i]);
}

/** Copies and replays enter here directly. They never pay, reserve a listener, or create a play record. */
export function resolveEffect(r: SuitRuntime, task: SuitEffect): void {
    const { shot, mode } = task;
    const { b, s } = r;
    const d = suitCard(shot.kind)!;
    const owner = s.stack[s.stack.length - 1];
    const activeCard = mode === 'active' && owner?.step === 'finish' ? owner.card : undefined;
    if (task.remaining > 0) s.stack.push({ ...task, mode: 'copy', remaining: task.remaining - 1 });
    if (shot.type === 'power') {
        s.powers.push(shot.kind);
        return;
    }

    const slot = r.enemies[task.target]?.hp ? task.target : r.living[0];
    const target = r.enemies[slot];
    const { damage, hits, block, draw, nextBlock } = amounts(b, shot, target);
    if (shot.type === 'attack') {
        const slots = d.all ? r.living : [slot];
        for (const index of slots) {
            for (let hit = 0; hit < hits && r.enemies[index].hp > 0; hit++) {
                r.damage(index, damage, d.id, mode);
            }
        }
    }
    r.block(block, d.id, activeCard);
    s.nextBlock += nextBlock;
    if (!r.active) return;

    const on = shot.onSuit;
    const ids = () => b.hand.map((c) => c.id);
    const move = (
        direction: 'forward' | 'back',
        afterDraw = 0,
        energy = 0,
        requireMove = false
    ) => {
        if (mode === 'history') {
            // Only forward attacks exist today. Keep a replay entirely automatic.
            if (direction === 'forward') r.advance();
            return;
        }
        s.stack.push({ step: 'move', direction, draw: afterDraw, energy, requireMove });
    };
    switch (d.code) {
        case 'B4':
        case '37':
            move('forward');
            break;
        case '01':
        case '32':
        case '34':
        case '59':
            r.draw(draw);
            break;
        case '03':
            r.temporary('suit_b1_s');
            break;
        case '06':
            r.status(slot, 'vulnerable', on ? d.boost : d.vulnerable);
            break;
        case '07':
            if (!target.hp) r.draw(d.draw);
            break;
        case '09':
            if (s.lit.length === SUITS.length && r.advance()) r.damage(slot, damage, d.id, mode);
            break;
        case '11':
            if (mode === 'history') {
                const attacks = b.hand.filter((c) => suitCard(c.kind)!.type === 'attack');
                if (attacks.length) r.temporary(r.pick(attacks).kind);
            } else s.stack.push({ step: 'copy', filter: 'attack', draw: 0 });
            break;
        case '18':
            s.stack.push({ step: 'replay', index: 0, focus: slot });
            break;
        case '20':
            s.stack.push({ step: 'copy', filter: 'basic', draw: 0 });
            break;
        case '28':
            move('back');
            break;
        case '36':
            if (shot.colors >= 2) s.preventHits++;
            if (shot.colors >= 3) s.nextExtra++;
            break;
        case '38':
            r.draw(d.draw);
            r.advance();
            if (on) r.draw(d.boost);
            break;
        case '39': {
            const first = r.draw(d.draw)[0];
            if (first) r.temporary(first.kind);
            break;
        }
        case '40': {
            const old = ids();
            for (const card of r.draw(d.draw)) r.dye(card, s.face);
            if (on) s.stack.push({ step: 'dye', ids: old, count: d.dye, color: s.face, draw: 0 });
            break;
        }
        case '41':
            r.draw(d.draw);
            if (on) s.nextDraw += d.next;
            break;
        case '42':
            if (on) {
                if (d.upgraded) move('forward');
                else r.advance();
            }
            break;
        case '43':
            if (!s.turn.locked) {
                r.advance();
                if (r.active) r.advance();
                if (on) r.draw(d.draw);
            }
            break;
        case '44':
            move('forward', draw, 0, true);
            break;
        case '45':
            r.draw(d.draw);
            if (b.hand.filter((c) => effectiveSuit(s, c) === s.face).length >= 3)
                r.energy(d.energy);
            break;
        case '46':
            s.stack.push({ step: 'show', draw: d.draw, energy: d.energy });
            break;
        case '47':
            move('forward', d.draw, shot.turned ? d.energy : 0);
            break;
        case '51': {
            const extinguished = s.lit.length - 1;
            s.lit = [s.face];
            r.energy(extinguished * d.energy);
            r.draw(extinguished * d.draw);
            break;
        }
        case '53':
            r.draw(d.draw);
            for (const card of cardPairs(b.hand).singles) r.temporary(card.kind);
            break;
        case '54':
            s.turn.wheels++;
            break;
        case '55':
            if (on) for (const index of r.living) r.status(index, 'weak', d.boost);
            else r.status(slot, 'weak', d.weak);
            break;
        case '56':
            r.status(slot, 'weak', d.weak);
            if (on) for (const card of b.hand) r.dye(card, s.face);
            else s.stack.push({ step: 'dye', ids: ids(), count: d.dye, color: s.face, draw: 0 });
            break;
        case '57':
            r.advance();
            if (on) for (const index of r.living) r.status(index, 'weak', d.weak);
            break;
        case '58':
            s.stack.push({ step: 'dye', ids: ids(), count: d.dye, draw });
            break;
        case '60':
            s.stack.push({ step: 'copy', filter: 'action', draw: d.draw });
            break;
        case '62':
            if (shot.colors >= 2)
                for (const index of r.living) r.status(index, 'vulnerable', d.vulnerable);
            else r.status(slot, 'vulnerable', d.vulnerable);
            break;
        case '64':
            r.draw(d.draw);
            if (on) r.energy(d.energy);
            s.turn.attackCopies++;
            break;
        case '65':
            r.status(slot, 'weak', d.weak);
            if (on) r.status(slot, 'vulnerable', d.vulnerable);
            move('back');
            break;
        case '71':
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
