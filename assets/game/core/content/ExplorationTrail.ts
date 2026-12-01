import { Random } from '../Random';
import { ASHEN_MAP_LAST_LAYER, ASHEN_MAP_OUTER_LANE, type ExpeditionMap, type ExpeditionMapPoint } from './ExpeditionMap';
import type { NodeDefinition, NodeKind } from './GameScenario';

export const EXPLORATION_STEPS = 4;
export const SCAVENGE_LIMIT = 3;
const rests = ['warmAlcove', 'leeAlcove', 'innerAlcove'] as const;
export const TRAIL_LANDMARKS = [
    { layer: 0, id: 'threshold' },
    ...rests.map((id, index) => ({ layer: (index + 1) * (EXPLORATION_STEPS + 1), id })),
    { layer: ASHEN_MAP_LAST_LAYER, id: 'lampCourt' },
];
export const LAST_ORDINARY_LAYER = TRAIL_LANDMARKS[rests.length].layer - 1;
type Sites = Readonly<Record<NodeKind, NodeDefinition>>;
type Pace = { scavenges: number; afterBattle: boolean };
type OfferRule = 'with-scavenge' | 'two-battles' | 'normal';
type OrdinaryType = 'battle' | 'scavenge';

/** Count chosen ordinary actions across rests. The guaranteed entrance supplies are outside this count. */
export function trailPace(path: readonly NodeKind[], sites: Readonly<Record<NodeKind, Pick<NodeDefinition, 'type'>>>): Pace {
    let scavenges = 0;
    for (let i = path.length - 1; i > 0; i--) {
        const site = sites[path[i]];
        if (site.type === 'rest') continue;
        if (site.type === 'battle') return { scavenges, afterBattle: scavenges === 0 };
        scavenges++;
    }
    return { scavenges, afterBattle: false };
}

export function trailOfferRule(layer: number, pace: Pace): OfferRule {
    if (layer === LAST_ORDINARY_LAYER || pace.afterBattle) return 'with-scavenge';
    return pace.scavenges >= SCAVENGE_LIMIT ? 'two-battles' : 'normal';
}

function rollTypes(rule: OfferRule, roll: number): readonly [OrdinaryType, OrdinaryType] {
    if (rule === 'two-battles') return ['battle', 'battle'];
    if (rule === 'with-scavenge') return roll < .75 ? ['battle', 'scavenge'] : ['scavenge', 'scavenge'];
    if (roll < .6) return ['battle', 'scavenge'];
    return roll < .8 ? ['battle', 'battle'] : ['scavenge', 'scavenge'];
}

export function siteProfile(site: NodeDefinition): string {
    if (site.type === 'battle') return site.enemyId;
    if (site.type === 'scavenge') return site.supplyCard ? 'supply-card' : site.discover ? 'combat-card' : 'supplies';
    return 'rest';
}

// A local stream keeps drawing the map independent of battle rolls, UI refreshes and save/load.
function stepRandom(seed: number, path: readonly string[]): Random {
    let hash = seed;
    for (const id of path) {
        hash = Math.imul(hash ^ 255, 16777619);
        for (let i = 0; i < id.length; i++) hash = Math.imul(hash ^ id.charCodeAt(i), 16777619);
    }
    return new Random(hash);
}

function nextOffer(random: Random, path: readonly NodeKind[], sites: Sites): readonly NodeKind[] {
    const layer = path.length;
    if (layer > ASHEN_MAP_LAST_LAYER) return [];
    const landmark = TRAIL_LANDMARKS.find(point => point.layer === layer);
    if (landmark) return [landmark.id];
    const rule = trailOfferRule(layer, trailPace(path, sites));
    const [firstType, secondType] = rollTypes(rule, random.next());
    const unused = random.shuffle(Object.keys(sites).filter(id =>
        path.indexOf(id) < 0 && !TRAIL_LANDMARKS.some(point => point.id === id) && sites[id].type !== 'rest'));
    const first = unused.find(id => sites[id].type === firstType);
    const second = first && unused.find(id => sites[id].type === secondType && siteProfile(sites[id]) !== siteProfile(sites[first]));
    if (!first || !second) throw new Error('焦土迷宫缺少两处符合本轮类型、遭遇或收益不同的未探索地点。');
    return random.shuffle([first, second]);
}

export function createExplorationTrail(campaignSeed: number, day: number, sites: Sites): ExpeditionMap {
    const seed = (campaignSeed ^ Math.imul(day, 0x9e3779b9)) >>> 0;
    const path = ['threshold'];
    const entrance = { id: path[0], layer: 0, lane: 0, next: nextOffer(stepRandom(seed, path), path, sites) };
    return { mode: 'trail-v1', version: 2, seed, points: [entrance], activeNode: null };
}

/** Called after costs and reachability pass. Only the current offer is kept alongside the inked trail. */
export function enterMapRoom(map: ExpeditionMap, id: NodeKind, sites: Sites): ExpeditionMap {
    if (map.mode !== 'trail-v1' || id === 'threshold') return { ...map, activeNode: id };
    const previous = map.points[map.points.length - 1];
    const path = [...map.points.map(point => point.id), id];
    const random = stepRandom(map.seed, path);
    const lane = previous.next.length === 1 ? 0 : Math.max(-ASHEN_MAP_OUTER_LANE,
        Math.min(ASHEN_MAP_OUTER_LANE, previous.lane + random.int(-1, 1)));
    const point: ExpeditionMapPoint = { id, layer: previous.layer + 1, lane, next: nextOffer(random, path, sites) };
    return { ...map, points: [...map.points.slice(0, -1), { ...previous, next: [id] }, point], activeNode: id };
}
