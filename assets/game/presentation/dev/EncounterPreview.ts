import { nextMapNodes } from '../../core/content/ExpeditionMap';
import type { GameCommand, GameSession } from '../../application/GameSession';
import { nodeDefinition } from '../../core/content/GameScenario';

/** Reproduce the first encounter using ordinary commands in an explicitly temporary preview. */
export function enterEncounterPreview(session: GameSession): void {
    const commands: GameCommand[] = [
        { type: 'start' },
        { type: 'enter-node' },
        ...(session.view.scenario.fieldDeck
            ? []
            : ([
                  { type: 'claim-supplies' },
                  { type: 'claim-card', index: 0 },
                  { type: 'finish-rewards' },
              ] as GameCommand[])),
    ];
    function execute(command: GameCommand): void {
        const result = session.execute(command);
        if (!result.ok) throw new Error(`战斗预览初始化失败：${result.message}`);
    }
    for (const command of commands) execute(command);
    if (session.view.expeditionMap) {
        while (session.view.rewards?.discovery) execute({ type: 'discover', kind: null });
        while (session.view.phase === 'map') {
            const map = session.view.expeditionMap;
            const exits = nextMapNodes(map, session.view.visited[session.view.visited.length - 1]);
            const id = exits.find(room => nodeDefinition(session.view.scenario, room, map)?.type === 'battle') ?? exits[0];
            if (!id) throw new Error('当前地图缺少可前往的遭遇。');
            const rest = nodeDefinition(session.view.scenario, id, map)?.type === 'rest';
            execute({ type: 'enter-node', id });
            while (session.view.rewards?.discovery) execute({ type: 'discover', kind: null });
            if (rest) execute({ type: 'finish-rest' });
        }
    } else {
        execute({ type: 'choose-route', route: 'A' });
        execute({ type: 'enter-node' });
    }
    if (session.view.battle?.discovery) session.execute({ type: 'discover', kind: null });
}
