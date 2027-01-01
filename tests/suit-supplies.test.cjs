const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const load = require('../tools/load-ts.cjs').createLoader();
const game = (name) => load(path.join(__dirname, '../assets/game', name + '.ts'));
game('core/content/ContentRegistry').installGameContent(
    require('../assets/resources/data/cards.json'), require('../assets/resources/data/enemies.json')
);
const { SurvivalGame } = game('core/SurvivalGame');
const { createGameContent } = game('core/content/ContentRegistry');
const { validateCatalog } = game('core/content/CardCatalog');
const { RewardRules } = game('core/systems/RewardRules');
const { Random } = game('core/Random');
const { RunSaveCodec } = game('infrastructure/RunSaveCodec');
const { cardViewModel } = game('presentation/cards/CardViewModel');
const { warehousePage } = game('presentation/ui/CampViewModel');
const { seed, discovery } = require('../tools/qa/plateau-opening.cjs');
const retired = require('./fixtures/retired-supplies.json');
const appearance = require('../assets/config/presentation/classic-card-art.json');
const catalog = createGameContent();
const stocks = catalog.catalog.cards.filter((card) => card.role === 'supply');
const grades = ['common', 'rare', 'scarce', 'red'];

function start(profession, content = catalog) {
    const g = new SurvivalGame(seed, undefined, content);
    assert.ok(g.start('standard', undefined, profession).ok);
    return g;
}

test('both professions see the same 72 collectibles, with nonoverlapping value per weight', () => {
    const ids = stocks.map((c) => c.id);
    assert.equal(new Set(ids).size, 72);
    assert.equal(new Set(stocks.map((c) => c.name)).size, 72);
    for (const old of retired) assert.equal(catalog.cards[old.id], undefined);
    for (const p of ['warrior', 'magician']) {
        const g = start(p);
        assert.deepEqual(new Set(g.content.supplyPool), new Set(ids));
        assert.ok(g.discoveryPool.every((id) => !ids.includes(id)));
    }
    const counts = {};
    for (const c of stocks) {
        const view = cardViewModel(c, catalog.cards);
        const category = c.tag.split(' · ')[1];
        (counts[category] ??= [0, 0, 0, 0])[grades.indexOf(c.rarity)]++;
        assert.equal(c.effect.type, 'none');
        assert.equal(c.profession, 'shared');
        assert.equal(appearance[c.id].art, 'test');
        assert.equal(view.template, 'supply');
        assert.equal(view.supplyWeight, c.weight);
        assert.equal(view.plaqueLabel, category);
        assert.equal(view.supplyPrice, String(c.supplyValue));
        assert.equal(view.supplyUnit, '物资点');
        assert.equal(view.description, c.text);
        assert.match(c.text, /^[^\n]{1,15}\n[^\n]{1,15}$/u);
    }
    assert.deepEqual(counts, {
        生活物资: [10, 4, 0, 0],
        工具器械: [8, 4, 0, 0],
        自然珍材: [4, 4, 2, 0],
        怪物遗留: [4, 4, 2, 2],
        珠宝与艺术品: [2, 4, 6, 3],
        迷宫异物: [0, 2, 4, 3],
    });
    let upper = 0;
    for (const grade of grades) {
        const ratios = stocks.filter((c) => c.rarity === grade).map((c) => c.supplyValue / c.weight);
        assert.ok(Math.min(...ratios) > upper);
        upper = Math.max(...ratios);
    }
    const reds = stocks.filter((c) => c.rarity === 'red');
    assert.ok(reds.some((c) => c.weight > 10 && c.weight <= 30));
    assert.ok(reds.some((c) => c.weight <= 10));
});

test('field and battle rolls match the regional percentages per slot, independent of combat depth', () => {
    const g = start('warrior');
    const state = { supplies: 0, discoveryPool: g.discoveryPool };
    const rules = new RewardRules(state, {}, g.content, new Random(487), {
        depth: () => 1, supplyRegion: (source) => source,
    });
    const seen = new Set();
    const rates = require('../assets/config/gameplay/rewards.json').grades.supply;
    const within = (hits, total, percentage) => {
        const p = percentage / 100;
        assert.ok(Math.abs(hits - total * p) <= 5 * Math.sqrt(total * p * (1 - p)),
            `${hits} of ${total} at ${percentage}%`);
    };
    for (const region of ['low', 'high', 'core']) {
        const n = 12000;
        const counts = grades.map(() => 0), foils = grades.map(() => 0);
        for (let i = 0; i < n; i++) {
            if (i % 2) rules.collectBattleRewards(region, 1, 3, []);
            else rules.collectFieldSupplies(region);
            const offer = i % 2 ? state.rewards.nextCards : state.rewards.cards;
            assert.equal(offer.length, 3);
            offer.forEach((id, slot) => {
                const k = grades.indexOf(g.content.cards[id].rarity);
                counts[k]++;
                if (state.rewards.supplyFoils?.[slot]) foils[k]++;
                seen.add(id);
            });
        }
        grades.forEach((grade, k) => {
            within(counts[k], n * 3, rates[grade][region]);
            within(foils[k], counts[k], rates[grade].foil);
        });
    }
    assert.deepEqual(seen, new Set(g.content.supplyPool));
});

const witness = 'supply_gate_witness';
function repeatedReds() {
    const g = start('warrior');
    const rolls = [.999, .999, .91, .999, .999, 0, .999, .999, .051];
    const next = g.random.next.bind(g.random);
    g.random.next = () => rolls.length ? rolls.shift() : next();
    assert.ok(g.enterNode(discovery).ok);
    assert.deepEqual(g.rewards.cards, Array(3).fill(witness));
    assert.deepEqual(g.rewards.supplyFoils, [false, true, true]);
    return g;
}
function reload(g) {
    const codec = new RunSaveCodec(catalog);
    return SurvivalGame.fromState(codec.decode(codec.encode(g.exportState(), '2026-12-29')), catalog);
}
test('three reds may repeat; changing rows and reloading never swap or reroll finishes', () => {
    const g = repeatedReds();
    const plain = reload(g);
    assert.equal(plain.discover(witness, 3).ok, false);
    assert.ok(plain.discover(witness, 0).ok);
    assert.equal(plain.cards.find(c => c.found).foil, undefined);
    assert.ok(plain.rewards.cardTaken);
    assert.equal(reload(plain).rewards.packOpened, true);
    assert.ok(plain.finishRewards().ok);
    assert.equal(plain.rewards, null);
    assert.equal(g.switchRoomReward().ok, false);
    // Already-displayed two-row offers in old saves still support switching and taking a foil.
    g.rewards.nextCards = g.discoveryPool.filter(id => !g.content.cards[id].fist).slice(0, 3);
    assert.ok(g.switchRoomReward().ok);
    const resumed = reload(g);
    assert.ok(resumed.discover(null).ok);
    assert.deepEqual(resumed.rewards.supplyFoils, [false, true, true]);
    assert.ok(resumed.discover(witness, 1).ok);
    assert.equal(reload(resumed).cards.find(c => c.found).foil, true);
    const invalid = g.exportState();
    invalid.rewards.supplyFoils = [true];
    assert.throws(() => SurvivalGame.fromState(invalid, catalog));
});

test('foil stock and regular copies share value and weight but never sell each other', () => {
    const g = repeatedReds();
    assert.ok(g.discover(witness, 2).ok);
    assert.ok(g.finishRewards().ok);
    assert.equal(g.phase, 'map');
    const plain = g.inventoryRules.addDiscovery(witness, 'base');
    assert.equal(g.cards.find(c => c.foil).packedWeight, plain.packedWeight);
    g.extractionMap.currentNodeId = g.extractionMap.map.mainRiftNodeId;
    assert.ok(g.chooseMapExit('camp').ok);
    const home = reload(g);
    const counts = { [witness]: 1, ['foil:' + witness]: 1 };
    assert.deepEqual(warehousePage(home, 0).counts, counts);
    const before = home.supplies, value = catalog.cards[witness].supplyValue;
    assert.ok(home.redeemSupply(witness).ok);
    assert.equal(home.redeemSupply(witness).ok, false);
    assert.equal(home.supplies, before + value);
    assert.ok(home.redeemSupply(witness, true).ok);
    assert.equal(home.supplies, before + value * 2);
    assert.equal(reload(home).storedFoils[witness], 0);
    assert.deepEqual(warehousePage(home, 0).counts, {});
    const all = reload(g);
    assert.ok(all.redeemAllSupplies().ok);
    assert.equal(all.supplies, home.supplies);
    assert.equal(reload(all).storedFoils[witness], 0);
});

test('only secured foils get recorded on defeat; invalid foil counts and battle foils are rejected', () => {
    const g = start('magician');
    const invalid = g.exportState();
    invalid.cards[0].foil = true;
    assert.throws(() => SurvivalGame.fromState(invalid, catalog));
    g.inventoryRules.addDiscovery(witness, 'overflow').foil = true;
    g.inventoryRules.addDiscovery('supply_water', 'base').foil = true;
    g.fail('返营');
    const saved = reload(g);
    assert.deepEqual(saved.storedFoils, { [witness]: 1 });
    const broken = saved.exportState();
    broken.storedFoils[witness]++;
    assert.throws(() => SurvivalGame.fromState(broken, catalog));
});

test('retired supplies migrate in both bags, storage and open offers without changing value or weight', () => {
    const draft = structuredClone(require('../assets/resources/data/cards.json'));
    draft.cards = draft.cards.filter((c) => c.role !== 'supply').concat(retired);
    const previous = createGameContent(validateCatalog(draft));
    const oldCodec = new RunSaveCodec(previous);
    const current = new RunSaveCodec(catalog);
    for (const profession of ['warrior', 'magician']) {
        const g = start(profession, previous);
        g.inventoryRules.addDiscovery('salvage_rope', 'base');
        g.inventoryRules.addDiscovery('sealed_battery', 'overflow');
        g.storedSupplies = { ration_voucher: 2, supply_1: 3 };
        assert.ok(g.enterNode(discovery).ok);
        g.rewards.cards = ['ration_voucher'];
        delete g.rewards.supplyFoils;
        if (profession === 'magician') {
            g.rewards.nextCards = g.rewards.cards;
            g.rewards.cards = g.discoveryPool.slice(0, 3);
        }
        const save = oldCodec.encode(g.exportState(), '2026-12-29');
        const migrated = current.decode(save);
        assert.deepEqual(migrated.storedSupplies, { supply_north_pearl: 2, supply_moon_signet: 3 });
        const carried = migrated.cards.filter((c) => c.found);
        assert.deepEqual(carried.map((c) => [c.kind, c.zone, c.packedWeight]), [
            ['supply_cliff_rope', 'base', 4],
            ['supply_wind_lamp', 'overflow', 6],
        ]);
        const offer = profession === 'magician' ? migrated.rewards.nextCards : migrated.rewards.cards;
        assert.deepEqual(offer, ['supply_north_pearl']);
        const kinds = [...carried.map((c) => c.kind), ...Object.keys(migrated.storedSupplies)];
        for (const [i, id] of kinds.entries()) {
            const c = catalog.cards[id];
            assert.equal(c.weight, retired[i].weight);
            assert.equal(c.supplyValue, retired[i].supplyValue);
        }
        const reopened = SurvivalGame.fromState(migrated, catalog).exportState();
        assert.deepEqual(current.decode(current.encode(reopened, '2026-12-29')), reopened);
    }
});
