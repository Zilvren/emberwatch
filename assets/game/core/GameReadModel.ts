import type { SurvivalGame } from './SurvivalGame';
/** UI selectors only. Commands and persistence are owned by GameSession. */
type ReadonlyValue<T> = T extends (...args: any[]) => any
    ? T
    : T extends readonly (infer Item)[]
      ? readonly ReadonlyValue<Item>[]
      : T extends object
        ? { readonly [Key in keyof T]: ReadonlyValue<T[Key]> }
        : T;
export type GameReadModel = ReadonlyValue<
    Pick<
        SurvivalGame,
        | 'phase'
        | 'day'
        | 'mapClears'
        | 'taskRewards'
        | 'supplies'
        | 'campSkills'
        | 'relicShopSales'
        | 'storedRelics'
        | 'carriedRelic'
        | 'entryTier'
        | 'health'
        | 'maxHealth'
        | 'lowHealth'
        | 'cards'
        | 'carriedCards'
        | 'supplySlots'
        | 'storedSupplies'
        | 'route'
        | 'expeditionMap'
        | 'extractionMap'
        | 'fixedDone'
        | 'pathIndex'
        | 'visited'
        | 'discoveryPool'
        | 'battle'
        | 'rewards'
        | 'settlement'
        | 'failureReason'
        | 'revision'
        | 'run'
        | 'baseWeight'
        | 'overflowWeight'
        | 'usableCards'
        | 'currentNode'
        | 'canChooseMapExit'
        | 'canDescendDeeper'
        | 'canChallengeBoss'
        | 'incomingDamage'
        | 'strength'
        | 'lastCombatEvents'
        | 'scenario'
        | 'content'
    >
> &
    Pick<SurvivalGame, 'cardBlocked' | 'cardConditionState' | 'rewardCardBlocked' | 'rewardZone' | 'supplyMoveBlocked' | 'supplyDropBlocked' | 'attackDamage' | 'cardCost'>;
