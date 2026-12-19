import type { GameReadModel } from '../../core/GameReadModel';

interface DiagnosticsTarget {
    __survivalGame?: GameReadModel;
    __emberUI?: { snapshot: () => object };
}

/** Explicit QA URLs keep the existing inspection hooks. A normal player's session is never published. */
export function exposeSessionDiagnostics(
    query: URLSearchParams | null,
    view: GameReadModel,
    snapshot: () => object,
    target: DiagnosticsTarget = globalThis as DiagnosticsTarget
): (() => void) | undefined {
    if (
        !query ||
        !(
            query.has('seed') ||
            query.get('save') === 'off' ||
            query.get('cards') === 'live' ||
            query.get('preview') === 'whitebox' ||
            query.get('qa') === '1'
        )
    )
        return undefined;
    const ui = { snapshot };
    target.__survivalGame = view;
    target.__emberUI = ui;
    return () => {
        if (target.__emberUI === ui) delete target.__emberUI;
        if (target.__survivalGame === view) delete target.__survivalGame;
    };
}
