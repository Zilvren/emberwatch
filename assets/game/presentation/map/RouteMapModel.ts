import { LABYRINTH_BOSS_ID } from '../../core/content/LabyrinthEnemies';
import { isSuitScenario } from '../../core/content/SuitExpedition';
import { canChallengeBossAtCurrentNode, canExtractAtCurrentNode, nearestSafeFire } from '../../core/queries/ExplorationQueries';
import { SURVEY_SUPPLIES } from '../../core/content/GateCamp';
import type { GameReadModel } from '../../core/GameReadModel';
import type { NodeKind, MapIcon } from '../../core/content/GameScenario';
import { nodeTitle } from '../../core/content/GameScenario';
import { MAX_SUPPLY_POINTS } from '../../core/RulesTypes';
import { ASHEN_MAP_LAST_LAYER, expeditionRoomId, nextMapNodes, pointRoomId } from '../../core/content/ExpeditionMap';
import { phrases } from '../InterfaceText';
const say = phrases('RouteMapModel');

/** The actual boss is drawn only when challenged. Travelling through the centre remains free. */
export function suitMapGuidance(game: GameReadModel, readonly = false): string {
    const map = game.extractionMap;
    if (!map || readonly || game.phase !== 'map' || !isSuitScenario(game.scenario)) return '';
    if (canChallengeBossAtCurrentNode(map))
        return '可挑战，也可直接穿过\n获胜后能返营或深入';
    if (!canExtractAtCurrentNode(map)) return '';
    if (map.currentNodeId === map.map.bossNodeId) {
        const fire = game.health < game.maxHealth ? nearestSafeFire(map) : undefined;
        const hint = fire ? '营火安全往返 ' + fire.steps * 2 + ' 步' : '保留牌组与物资';
        return '返营计为通关\n深入时保留 ' + game.health + ' 血\n' + hint;
    }
    return '裂隙撤离不计通关\n带回全部物资卡\n战斗牌仅本趟有效';
}

type ExpeditionMapView = NonNullable<GameReadModel['expeditionMap']>;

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
    resumeRewards?: boolean;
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
    supplyRange?: readonly [number, number];
}

function surveyHint(site?: GameReadModel['scenario']['nodes'][string], version?: number): string | undefined {
    if (site?.type === 'scavenge' && version === 2) return say('supply');
    if (site?.type === 'scavenge') return site.supplyCard ? say('supply') : site.discover ? say('discovery') : say('points');
}

function labyrinthPointTitle(title: string, icon: MapIcon | 'home', state: RoutePointState, surveyed?: string): string {
    if (!surveyed && (icon === 'supply' || icon === 'scavenge') && state !== 'visited' && state !== 'current')
        return say('unknown');
    return title;
}

/** The playable page projects the pre-generated branching map into fog and central category choices. */
export function visibleRouteMap(game: GameReadModel): RouteMapModel {
    return game.expeditionMap ? paintedExpedition(game, game.expeditionMap) : routeMapModel(game);
}

/** Keep the saved coordinate graph available to the existing route inspection and compatibility tools. */
export function routeMapModel(game: GameReadModel): RouteMapModel {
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
                ? game.settlement !== null && game.phase === 'shelter'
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
        const title = kind === 'home' ? say('camp') : (game.scenario.nodes[kind]?.title ?? kind);
        const icon = kind === 'home' ? ('home' as const) : game.scenario.nodes[kind].icon;
        const surveyed = available && SURVEY_SUPPLIES && (game.carriedRelics?.indexOf('survey_map') ?? -1) >= 0 ? surveyHint(game.scenario.nodes[kind]) : undefined;
        const point = {
            id,
            kind,
            title: labyrinthPointTitle(title, icon, state, surveyed),
            icon,
            layer,
            x,
            y: -(height - 120 - layer * 230),
            state,
            fieldSymbol: undefined,
            decisionHint:
                choice && game.currentNode === 'choice'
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

function mazeChoices(game: GameReadModel, map: ExpeditionMapView, exits: readonly NodeKind[]): RouteChoice[] {
    const surveyed = SURVEY_SUPPLIES && (game.carriedRelics?.indexOf('survey_map') ?? -1) >= 0;
    return exits.map((id): RouteChoice => {
        const site = game.scenario.nodes[expeditionRoomId(map, id)];
        const icon = id === 'lampCourt' ? 'elite' : site.icon;
        const title = id === 'lampCourt' ? say('boss')
            : icon === 'elite' ? say('elite')
            : site.type === 'battle' ? say('battle')
            : site.type === 'rest' ? say('rest')
            : say('scavenge');
        let supplyRange: RouteChoice['supplyRange'];
        if (site.type === 'scavenge' && surveyed) {
            const cap = MAX_SUPPLY_POINTS - game.supplies;
            const [min, max] = site.supplies;
            supplyRange = [Math.min(min, cap), Math.min(max, cap)];
        }
        return { action: 'enter-' + id, icon, title, detail: '', supplyRange };
    });
}

function paintedExpedition(game: GameReadModel, map: ExpeditionMapView): RouteMapModel {
    const byId = new Map(map.points.map(point => [point.id, point]));
    const path = [...game.visited];
    if (map.activeNode !== null) path.push(map.activeNode);
    if (!path.length) path.push(map.points[0].id);
    const here = byId.get(path[path.length - 1])!;
    const travelled = path.map(id => byId.get(id)!);
    const exits = game.phase === 'map'
        ? [...nextMapNodes(map, game.visited[game.visited.length - 1])].sort(
            (a, b) => (byId.get(a)?.lane ?? 0) - (byId.get(b)?.lane ?? 0)
        )
        : [];
    const finalLayer = byId.get('lampCourt')?.layer ?? ASHEN_MAP_LAST_LAYER;
    const distance = new Map([[here.id, 0]]);
    const queue = [here];
    const landmarks: { id: string; layer: number; lane: number }[] = [];
    let campfireSteps: number | undefined;
    for (let i = 0; i < queue.length; i++) {
        const point = queue[i], steps = distance.get(point.id)!;
        if (steps > 0) {
            const isRest = game.scenario.nodes[pointRoomId(point)].type === 'rest';
            if (isRest || point.id === 'lampCourt') landmarks.push(point);
            if (isRest && campfireSteps === undefined) campfireSteps = steps - 1;
        }
        for (const id of point.next) {
            if (distance.has(id)) continue;
            distance.set(id, steps + 1);
            queue.push(byId.get(id)!);
        }
    }
    const yAt = (layer: number) => -(250 + (finalLayer - layer) * 116);
    const points = [...travelled, ...landmarks].map(({ id, layer, lane }): RoutePointModel => {
        const room = expeditionRoomId(map, id), site = game.scenario.nodes[room];
        const state = exits.indexOf(id) >= 0 ? 'available' : id === here.id ? 'current'
            : layer < here.layer ? 'visited' : 'locked';
        const resume = map.deferredRewards?.source === id;
        return { id, kind: room, layer, x: lane * 112, y: yAt(layer), state, title: site.title,
            icon: id === 'lampCourt' ? 'elite' : site.icon, action: state === 'available' || resume ? 'enter-' + id : '',
            ...(resume ? { resumeRewards: true } : {}) };
    });
    const edges = path.slice(1).map((id, i) => ({ from: path[i], to: id, visited: true, excluded: false }));
    const choices = mazeChoices(game, map, exits);
    if (game.phase === 'map' && game.currentNode === 'return' && map.deferredRewards)
        choices.push({ action: 'enter-return', icon: 'home', title: say('returnCamp'), detail: '' });
    return { points, edges, choices, height: 420 + finalLayer * 116, focusY: yAt(here.layer), campfireSteps };
}


function expeditionMapModel(game: GameReadModel, map: ExpeditionMapView): RouteMapModel {
    const last = game.visited[game.visited.length - 1];
    const available = game.phase === 'map' ? nextMapNodes(map, last) : [];
    const resumeRewards = map.deferredRewards?.source;
    const current = map.activeNode ?? (game.phase === 'map' && (available.length || resumeRewards) ? last : undefined);
    const surveyed = SURVEY_SUPPLIES && (game.carriedRelics?.indexOf('survey_map') ?? -1) >= 0 ? nextMapNodes(map, map.activeNode ?? last) : [];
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

    const points: RoutePointModel[] = ordered.map((point) => {
        const { id, layer, lane } = point;
        const room = pointRoomId(point);
        const site = game.scenario.nodes[room];
        const boss = id === 'lampCourt';
        let state: RoutePointState = 'excluded';
        if (id === current) state = 'current';
        else if (visited.has(id)) state = 'visited';
        else if (available.indexOf(id) >= 0) state = 'available';
        else if (remaining.has(id)) state = 'locked';
        const survey = surveyed.indexOf(id) >= 0 ? surveyHint(site, map.version) : undefined;
        return {
            id, kind: room, title: boss ? nodeTitle(game.scenario, id, map) + say('bossTitle')
                : labyrinthPointTitle(nodeTitle(game.scenario, id, map), site.icon, state, survey), icon: site.icon, layer,
            x: lane * 196 + (layer > 0 && layer < top ? Math.sin(layer * 5 + lane) * 9 : 0),
            y: -(topMargin + (top - layer) * rowHeight),
            state, action: 'enter-' + id,
            decisionHint: boss
                ? isSuitScenario(game.scenario) ? say('boss') : game.scenario.enemies[LABYRINTH_BOSS_ID]?.title
                : survey,
            ...(id === resumeRewards ? { resumeRewards: true } : {}),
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
