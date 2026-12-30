import type { GameScenario } from './ScenarioTypes';
import { freezeData } from './ImmutableData';
import { BASE_STAMINA, entryTier, type EntryTierId } from './EntryTiers';
import balance from '../../../config/gameplay/suit-expedition.json';

export const SUIT_BALANCE = freezeData(balance);
export const SUIT_VERSION = 5;
export function isSuitScenario(scenario: Pick<GameScenario, 'id' | 'version'>): boolean {
    return scenario.id === 'ashen-labyrinth' && scenario.version === SUIT_VERSION;
}

export function expeditionStamina(tier: EntryTierId | null, suits: boolean): number {
    if (suits && tier === 'emergency') return SUIT_BALANCE.emergencyStamina;
    return entryTier(tier) ?? BASE_STAMINA;
}
