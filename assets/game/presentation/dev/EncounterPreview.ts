import type { GameCommand, GameSession } from '../../application/GameSession';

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
        while (session.view.phase === 'map') {
            const map = session.view.expeditionMap;
            const exits = map.points[map.points.length - 1].next;
            const id = exits.find(node => session.view.scenario.nodes[node].type === 'battle') ?? exits[0];
            if (!id) throw new Error('当前地图缺少可前往的遭遇。');
            execute({ type: 'enter-node', id });
            if (session.view.rewards?.discovery) execute({ type: 'discover', kind: null });
        }
    } else {
        execute({ type: 'choose-route', route: 'A' });
        execute({ type: 'enter-node' });
    }
    if (session.view.battle?.discovery) session.execute({ type: 'discover', kind: null });
}
