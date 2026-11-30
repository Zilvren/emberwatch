import type { GameReadModel } from '../../core/GameReadModel';
import type { NodeKind, MapIcon } from '../../core/content/GameScenario';
import { ownsRelic } from '../../core/content/GateCamp';
import { nextMapNodes, type ExpeditionMap } from '../../core/content/ExpeditionMap';
import { TRAIL_LANDMARKS } from '../../core/content/ExplorationTrail';
import { MAX_SUPPLY_POINTS } from '../../core/RulesTypes';

export type RoutePointState = 'available' | 'current' | 'visited' | 'locked' | 'excluded';
export interface RoutePointModel {
    id: string;
    kind: string;
    icon: MapIcon | 'home';
    title: string;
    layer: number;
    x: number;
    y: number;
    state: RoutePointState;
    action: string;
    decisionHint?: string;
    fieldSymbol?: 'buoy' | 'rotor';
}
export interface RouteEdgeModel {
    from: string;
    to: string;
    excluded: boolean;
    visited: boolean;
    available?: boolean;
}
export interface RouteMapModel {
    points: RoutePointModel[];
    edges: RouteEdgeModel[];
    height: number;
    focusY: number;
    choices?: RouteChoice[];
    campfireSteps?: number;
}

export interface RouteChoice {
    action: string;
    icon: RoutePointModel['icon'];
    title: string;
    detail: string;
    emblem?: 'moth' | 'claw' | 'cards' | 'pack' | 'supplies';
    supplyRange?: readonly [number, number];
}

function trailModel(game: GameReadModel, map: Readonly<ExpeditionMap>): RouteMapModel {
    const sites = game.scenario.nodes;
    const here = map.points[map.points.length - 1];
    const boss = TRAIL_LANDMARKS[TRAIL_LANDMARKS.length - 1];
    const rowHeight = 116, topMargin = 250, bottomMargin = 170;
    const height = topMargin + boss.layer * rowHeight + bottomMargin;
    const yAt = (layer: number) => -(topMargin + (boss.layer - layer) * rowHeight);
    const exits = game.phase === 'map' ? nextMapNodes(map, game.visited[game.visited.length - 1]) : [];
    const points: RoutePointModel[] = [];
    const visible = [...map.points, ...TRAIL_LANDMARKS.filter(p => p.layer > here.layer).map(p => ({ ...p, lane: 0 }))];
    for (const { id, layer, lane } of visible) {
        const state = exits.indexOf(id) >= 0 ? 'available' : layer === here.layer ? 'current'
            : layer < here.layer ? 'visited' : 'locked';
        points.push({ id, kind: id, layer, x: lane * 112, y: yAt(layer), state,
            title: sites[id].title, icon: sites[id].icon, action: state === 'available' ? 'enter-' + id : '' });
    }
    const edges = map.points.slice(1).map((p, i) => ({
        from: map.points[i].id, to: p.id, visited: true, excluded: false,
    }));
    const surveyed = ownsRelic(game, 'survey_map');
    const choices = exits.map((id): RouteChoice => {
        const site = sites[id];
        let detail: string;
        let emblem: RouteChoice['emblem'];
        let supplyRange: RouteChoice['supplyRange'];
        if (site.type === 'battle') {
            const enemy = game.scenario.enemies[site.enemyId];
            detail = enemy.title + ' · 生命 ' + enemy.hp;
            if (site.enemyId === 'ash-moth') emblem = 'moth';
            if (site.enemyId === 'stone-claw') emblem = 'claw';
        } else if (site.type === 'rest') detail = '恢复最多 ' + site.restoreHealth + ' 点血量';
        else {
            const discovery = site.discover && game.discoveryPool?.some(kind => !game.content.cards[kind].fist);
            const supplyCard = site.supplyCard && game.content.supplyPool.length > 0;
            emblem = discovery ? 'cards' : supplyCard ? 'pack' : 'supplies';
            detail = discovery ? '发现战斗牌' : supplyCard ? '拾取物资卡' : '领取物资点';
            if (surveyed || (!discovery && !supplyCard)) {
                const extra = Number(ownsRelic(game, 'salvage_magnet'));
                const [min, max] = site.supplies.map(n => Math.min(n + extra, MAX_SUPPLY_POINTS - game.supplies));
                if (surveyed) supplyRange = [min, max];
                detail += ' · 物资 +' + (min === max ? String(min) : min + '–' + max);
            }
        }
        return { action: 'enter-' + id, icon: site.icon, title: site.title, detail, emblem, supplyRange };
    });
    const nextFire = TRAIL_LANDMARKS.find(p => p.layer > here.layer && sites[p.id].type === 'rest');
    return { points, edges, choices, height, focusY: yAt(here.layer),
        campfireSteps: nextFire ? nextFire.layer - here.layer - 1 : undefined };
}

function surveyHint(site?: GameReadModel['scenario']['nodes'][string]): string | undefined {
    if (site?.type === 'scavenge') return site.supplyCard ? '物资卡' : site.discover ? '发现战斗牌' : '物资点';
}

function labyrinthPointTitle(title: string, icon: MapIcon | 'home', state: RoutePointState, surveyed?: string): string {
    if (!surveyed && (icon === 'supply' || icon === 'scavenge') && state !== 'visited' && state !== 'current')
        return '未知地点';
    return title;
}

function hearthBattleHints(game: GameReadModel, map: Readonly<ExpeditionMap>, from?: NodeKind): Map<NodeKind, string> {
    const hints = new Map<NodeKind, string>();
    if (!from) return hints;
    const rooms = new Map(map.points.map(point => [point.id, point]));
    const here = rooms.get(from), hearth = rooms.get('warmAlcove'), nextRest = rooms.get('leeAlcove');
    if (!here || !hearth || !nextRest || here.layer < hearth.layer || here.layer >= nextRest.layer ||
        here.next.length < 2) return hints;
    const stopId = nextRest.id, stopLayer = nextRest.layer;

    // Count only public battle rooms on each actual route up to the next rest, including saved routes.
    function collectBattles(id: NodeKind, battles: number[], outcomes: number[][]): void {
        const point = rooms.get(id)!;
        if (id === stopId) {
            outcomes.push(battles);
            return;
        }
        if (point.layer >= stopLayer || !point.next.length) {
            outcomes.push([]); // A route that bypasses the rest cannot promise this forecast.
            return;
        }
        const floors = game.scenario.nodes[id].type === 'battle' ? [...battles, point.layer + 1] : battles;
        for (const exit of point.next) collectBattles(exit, floors, outcomes);
    }
    for (const id of here.next) {
        const outcomes: number[][] = [];
        collectBattles(id, [], outcomes);
        const first = outcomes[0];
        if (!first?.length) continue;
        const last = first[first.length - 1];
        if (!outcomes.every(floors => floors[floors.length - 1] === last &&
            (floors.length === 1 || (floors.length === 2 && floors[0] === last - 1)))) continue;
        const pairs = outcomes.filter(floors => floors.length === 2).length;
        const hint = pairs === 0 ? `第 ${last} 层遇战` :
            `第 ${last - 1}、${last} 层${pairs === outcomes.length ? '连战' : '可能连战'}`;
        hints.set(id, hint);
    }
    return hints;
}

export function routeMapModel(game: GameReadModel): RouteMapModel {
    if (game.expeditionMap?.mode === 'trail-v1') return trailModel(game, game.expeditionMap);
    if (game.expeditionMap) return expeditionMapModel(game, game.expeditionMap);

    const routes = (
        Object.keys(game.scenario.routes) as Array<keyof typeof game.scenario.routes>
    ).map((route) => [route, game.scenario.routes[route]] as const);
    const shortest = Math.min(...routes.map(([, steps]) => steps.length));
    let common = 0;
    while (
        common < shortest - 1 &&
        routes.every(
            ([, steps]) =>
                steps[steps.length - 1 - common] === routes[0][1][routes[0][1].length - 1 - common]
        )
    )
        common++;
    const prefixes = routes.map(([route, steps]) => ({
        route,
        steps: steps.slice(0, steps.length - common),
    }));
    const depth = Math.max(1, ...prefixes.map((p) => p.steps.length));
    const suffix = routes[0][1].slice(routes[0][1].length - common);
    const layers = depth + suffix.length + 2;
    const height = Math.max(1100, layers * 230 + 160);
    const points: RoutePointModel[] = [],
        edges: RouteEdgeModel[] = [];
    const add = (
        id: string,
        kind: string,
        layer: number,
        x: number,
        branch = '',
        choice = false
    ) => {
        const excluded = !!branch && !!game.route && game.route !== branch;
        const visited =
            kind === 'home'
                ? game.settlement !== null && (game.phase === 'shelter' || game.phase === 'journal')
                : game.visited.indexOf(kind as NodeKind) >= 0 && (!branch || game.route === branch);
        const available =
            !excluded &&
            ((choice && game.currentNode === 'choice') ||
                (game.currentNode === kind && (!branch || game.route === branch)));
        const state: RoutePointState = excluded
            ? 'excluded'
            : visited
              ? 'visited'
              : available
                ? 'available'
                : 'locked';
        const title = kind === 'home' ? '避难所' : (game.scenario.nodes[kind]?.title ?? kind);
        const icon = kind === 'home' ? ('home' as const) : game.scenario.nodes[kind].icon;
        const surveyed = available && ownsRelic(game, 'survey_map') ? surveyHint(game.scenario.nodes[kind]) : undefined;
        const point = {
            id,
            kind,
            title: game.scenario.labyrinth ? labyrinthPointTitle(title, icon, state, surveyed) : title,
            icon,
            layer,
            x,
            y: -(height - 120 - layer * 230),
            state,
            fieldSymbol: game.scenario.fieldDeck && !game.scenario.labyrinth
                ? game.scenario.nodes[kind]?.icon === 'battle'
                    ? ('buoy' as const)
                    : game.scenario.nodes[kind]?.icon === 'elite'
                      ? ('rotor' as const)
                      : undefined
                : undefined,
            decisionHint:
                game.scenario.fieldDeck && choice && game.currentNode === 'choice'
                    ? game.scenario.routeDescriptions?.[branch]
                    : surveyed,
            action:
                kind === 'home'
                    ? ''
                    : choice && game.currentNode === 'choice'
                      ? 'route-' + branch
                      : 'enter-' + kind,
        };
        points.push(point);
        return point;
    };
    const edge = (a: RoutePointModel, b: RoutePointModel) =>
        edges.push({
            from: a.id,
            to: b.id,
            excluded: a.state === 'excluded' || b.state === 'excluded',
            visited: a.state === 'visited' && b.state === 'visited',
        });
    const start = add(game.scenario.fixedNodeId, game.scenario.fixedNodeId, 0, 0);
    const tails: RoutePointModel[] = [];
    prefixes.forEach(({ route, steps }, index) => {
        let previous = start;
        const x =
            (index - (routes.length - 1) / 2) * Math.min(440, 860 / Math.max(1, routes.length - 1));
        steps.forEach((kind, step) => {
            const point = add(
                route + '-' + step,
                kind,
                step + 1,
                x + Math.sin(step * 2 + index) * 18,
                route,
                step === 0
            );
            edge(previous, point);
            previous = point;
        });
        tails.push(previous);
    });
    let previous: RoutePointModel | undefined;
    suffix.forEach((kind, index) => {
        const point = add('shared-' + index, kind, depth + 1 + index, Math.sin(index * 1.7) * 34);
        if (previous) edge(previous, point);
        else tails.forEach((tail) => edge(tail, point));
        previous = point;
    });
    const home = add('home', 'home', layers - 1, 0);
    if (previous) edge(previous, home);
    else tails.forEach((tail) => edge(tail, home));
    const focus =
        points.find((point) => point.state === 'available') ??
        [...points].reverse().find((point) => point.state === 'visited') ??
        start;
    return { points, edges, height, focusY: focus.y };
}

function expeditionMapModel(game: GameReadModel, map: Readonly<ExpeditionMap>): RouteMapModel {
    const last = game.visited[game.visited.length - 1];
    const available = game.phase === 'map' ? nextMapNodes(map, last) : [];
    const current = map.activeNode ?? (game.phase === 'map' && available.length ? last : undefined);
    const surveyed = ownsRelic(game, 'survey_map') ? nextMapNodes(map, map.activeNode ?? last) : [];
    const hints = hearthBattleHints(game, map, current);
    const visited = new Set(game.visited);
    const remaining = new Set(map.activeNode === null ? nextMapNodes(map, last) : [map.activeNode]);
    const path = map.activeNode === null ? game.visited : [...game.visited, map.activeNode];
    const ordered = [...map.points].sort((a, b) => a.layer - b.layer || a.lane - b.lane);
    const top = ordered[ordered.length - 1].layer;
    const topMargin = 88;
    const rowHeight = 172;
    const bottomMargin = 112;
    const height = topMargin + top * rowHeight + bottomMargin;
    for (const point of ordered)
        if (remaining.has(point.id)) for (const next of point.next) remaining.add(next);

    const points: RoutePointModel[] = ordered.map(({ id, layer, lane }) => {
        const site = game.scenario.nodes[id];
        let state: RoutePointState = 'excluded';
        if (id === current) state = 'current';
        else if (visited.has(id)) state = 'visited';
        else if (available.indexOf(id) >= 0) state = 'available';
        else if (remaining.has(id)) state = 'locked';
        const survey = surveyed.indexOf(id) >= 0 ? surveyHint(site) : undefined;
        return {
            id, kind: id, title: labyrinthPointTitle(site.title, site.icon, state, survey), icon: site.icon, layer,
            x: lane * 157 + (layer > 0 && layer < top ? Math.sin(layer * 5 + lane) * 9 : 0),
            y: -(topMargin + (top - layer) * rowHeight),
            state, action: 'enter-' + id, decisionHint: hints.get(id) ?? survey,
        };
    });
    const edges: RouteEdgeModel[] = [];
    for (const point of map.points) {
        const step = path.indexOf(point.id);
        for (const next of point.next) {
            const visited = step >= 0 && path[step + 1] === next;
            const availableEdge = point.id === last && available.indexOf(next) >= 0;
            edges.push({
                from: point.id, to: next, visited, available: availableEdge,
                excluded: !visited && !availableEdge && !(remaining.has(point.id) && remaining.has(next)),
            });
        }
    }
    const focus = points.filter((point) => point.state === 'available' || point.state === 'current');
    const focusY = focus.length > 0
        ? (focus[0].y + focus[focus.length - 1].y) * 0.5
        : points.find((point) => point.id === last)?.y ?? points[0].y;
    return { points, edges, height, focusY };
}
