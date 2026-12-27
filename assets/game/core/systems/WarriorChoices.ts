import type { CardDefinition } from '../content/CardTypes';
import type { Battle, CombatCard, CombatCardChoice } from '../RulesTypes';
import { addStamina, grantTemporary } from './WarriorCombat';

type Choice = Extract<CombatCardChoice, { mode: 'warrior' }>;

function exhaust(b: Battle, id: string): void {
    const index = b.hand.findIndex((c) => c.id === id);
    if (index < 0) throw new Error('消耗的手牌已移动');
    b.hand.splice(index, 1);
    if (b.calm?.retained === id) b.calm.retained = null;
    if (b.warrior?.freeCards) b.warrior.freeCards = b.warrior.freeCards.filter((key) => key !== id);
    if (b.fist?.finisherId === id) {
        b.fist.moves = [];
        delete b.fist.finisherId;
    }
}

function retrieve(b: Battle, pile: CombatCard[], id: string): void {
    const index = pile.findIndex((c) => c.id === id);
    if (index < 0) throw new Error('取回的牌已移动');
    const [card] = pile.splice(index, 1);
    b.hand.push(card);
}

export function payWarriorTarget(
    b: Battle,
    d: CardDefinition,
    id: string,
    nextId: (prefix: string) => string
): number {
    const skill = d.effect.warrior!;
    switch (skill.rule) {
        case 'fetchWeapon':
            retrieve(b, b.draw.some((c) => c.id === id) ? b.draw : b.discard, id);
            break;
        case 'copyAttack': {
            const source = b.draw.find((c) => c.id === id)!;
            grantTemporary(b, { id: nextId('card'), kind: source.kind, temporary: true });
            break;
        }
        case 'trade':
            exhaust(b, id);
            return skill.value!;
        case 'adapt':
            exhaust(b, id);
            addStamina(b, skill.value!);
            if (b.hand.length)
                b.cardChoice = {
                    mode: 'warrior',
                    action: 'adapt-more',
                    amount: skill.value,
                    ids: b.hand.map((c) => c.id),
                };
            break;
    }
    return 0;
}

export function completeWarriorChoice(
    b: Battle,
    choice: Choice,
    id: string,
    nextId: (prefix: string) => string
): void {
    switch (choice.action) {
        case 'adapt-more':
            exhaust(b, id);
            addStamina(b, choice.amount!);
            break;
        case 'lastRetrieve':
        case 'retrieve':
            retrieve(b, b.discard, id);
            break;
        case 'surprise':
            const free = (b.warrior!.freeCards ??= []);
            if (free.indexOf(id) < 0) free.push(id);
            break;
        case 'continue-combo':
        case 'switch-result':
            grantTemporary(b, { id: nextId('card'), kind: id, temporary: true });
            break;
    }
}
