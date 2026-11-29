const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const roster = require('../tools/spine/underground-bestiary.cjs');

const root = path.resolve(__dirname, '..');
const read = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const digest = file => crypto.createHash('sha256').update(fs.readFileSync(path.join(root, file))).digest('hex');

test('the sealed windbag transfers pressure from the rear wall to the front while its base and tie stay planted', () => {
    const rig = read('assets/ashen-labyrinth/bag-of-winds/bag-of-winds.json');
    const { attack, death } = rig.animations;
    const hit = attack.events.find(e => e.name === 'impact').time;
    const rear = attack.bones['rear-wall'].translate, front = attack.bones['front-wall'].translate;
    assert.ok(rear.some(k => k.time < hit && k.x > 20));
    assert.ok(rear.find(k => k.time === hit).x < 0);
    assert.ok(front.find(k => k.time === hit).x < -25);
    for (const fixed of ['root', 'stance', 'belly', 'gather', 'bottom-fold', 'binding', 'Approach'])
        assert.equal(attack.bones[fixed], undefined, fixed);
    const meshes = rig.skins[0].attachments;
    for (const [name, control] of [['belly', 'front-wall'], ['gusset', 'rear-wall']]) {
        const mesh = meshes[name][name], controlIndex = rig.bones.findIndex(b => b.name === control);
        assert.equal(mesh.type, 'mesh');
        let driven = false, fixed = false;
        for (let i = 0; i < mesh.vertices.length;) {
            const count = mesh.vertices[i++];
            let sum = 0;
            for (let j = 0; j < count; j++, i += 4) {
                const bone = mesh.vertices[i], weight = mesh.vertices[i + 3];
                if (bone === controlIndex && weight > .5) driven = true;
                if (rig.bones[bone].name === name && weight === 1) fixed = true;
                sum += weight;
            }
            assert.ok(Math.abs(sum - 1) < .002, name);
        }
        assert.ok(driven && fixed, name);
    }
    assert.equal(rig.bones.find(b => b.name === 'long-cord').parent, 'binding');
    assert.equal(rig.bones.find(b => b.name === 'short-cord').parent, 'binding');
    const [rest, end] = death.bones.belly.scale.slice(-2);
    assert.ok(end.y < .5);
    assert.deepEqual([end.x, end.y], [rest.x, rest.y]);
});

test('all ten underground actors reconstruct their source and have a playable battle prefab with the authored impact', () => {
    const battle = read('assets/prefabs/screens/BattleScreen.prefab');
    assert.equal(Object.keys(roster).length, 10);
    for (const [id, spec] of Object.entries(roster)) {
        const folder = 'art-source/ashen-labyrinth/battle-bestiary/' + id + '/';
        const report = read(folder + 'export-report.json');
        const parts = read(folder + 'parts-register.json');
        assert.equal(report.projectSha256, digest(folder + id + '.spine'), id);
        assert.equal(report.runtimeSha256, digest(folder + 'runtime/' + id + '.json'), id);
        assert.equal(parts.sourceSha256, digest(folder + 'master.png'), id);
        assert.equal(parts.setupAudit.differentPixels, 0, id);
        assert.equal(parts.setupAudit.missingPixels, 0, id);
        assert.equal(parts.parts.length, report.slots, id);
        assert.deepEqual(parts.drawOrder, spec.layout.draw, id);
        const resource = 'assets/ashen-labyrinth/' + id + '/' + id;
        const rig = read(resource + '.json');
        const contract = read(resource + '.contract.json');
        assert.deepEqual(Object.keys(rig.animations).sort(), ['attack', 'death', 'hurt', 'idle', 'prepare']);
        assert.deepEqual(rig.animations.attack.events, [{ time: report.impact, name: 'impact' }], id);
        assert.equal(rig.bones.find(bone => bone.name === contract.contactBone).parent, spec.stage.contact, id);
        const approach = rig.animations.attack.bones[contract.approachBone];
        assert.equal(!!contract.stationaryAttack, !!spec.stage.stationaryAttack, id);
        if (spec.stage.stationaryAttack) {
            assert.equal(approach, undefined, id);
        } else {
            const hold = approach.translate.filter(key => key.x === 1);
            assert.equal(hold.length, 2, id);
            assert.ok(hold[1].time - hold[0].time >= .089, id);
        }
        const prefab = 'assets/prefabs/actors/' + id + '.prefab';
        const uuid = read(prefab + '.meta').uuid;
        assert.equal(battle.filter(record => record.asset?.__uuid__ === uuid).length, 1, id);
        assert.ok(read(prefab).some(record => record._skeletonData?.__uuid__ === read(resource + '.json.meta').uuid), id);
    }
});

test('planted creatures keep their supporting parts fixed while the working limb strikes', () => {
    const poses = [
        ['cyclops', 'pounding-fist', ['torso', 'near-leg', 'far-leg']],
        ['hydra', 'mid-neck', ['coils']],
        ['well-scorpion', 'sting', ['thorax', 'front-legs', 'back-legs']],
        ['spindle-weaver', 'near-front', ['carapace', 'far-back', 'near-back']],
        ['vault-tortoise', 'neck', ['belly', 'near-front', 'near-back']],
        ['bronze-tripod', 'front-thigh', ['bowl', 'far-thigh', 'far-shin', 'rear-thigh', 'rear-shin']],
        ['ember-newt', 'tail-tip', ['body', 'near-fore', 'near-hind']],
    ];
    for (const [id, moving, supports] of poses) {
        const rig = read('assets/ashen-labyrinth/' + id + '/' + id + '.json');
        const tracks = rig.animations.attack.bones;
        for (const name of supports) {
            assert.ok(rig.bones.some(b => b.name === name), id + '/' + name);
            assert.equal(tracks[name], undefined, id + '/' + name);
        }
        assert.ok(tracks[moving].rotate.some(key => Math.abs(key.angle ?? 0) >= 6), id);
    }
});
