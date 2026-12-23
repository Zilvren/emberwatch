// Offline cross-check. The production table owns names and rules. The plan owns compositions and batches.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const cards = require('../assets/game/core/content/four-suit-cards.json');
const approved = require('../art-source/ashen-labyrinth/suit-paintings/approved.json');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const plan = read('docs/designs/card-illustration-plan.md');
const sheetBlock = read('assets/game/presentation/cards/SuitArt.ts').match(/const sheets = \[([^\]]+)\]/)[1];
const sheets = [...sheetBlock.matchAll(/['"]([a-z]+)['"]/g)].map(m => m[1]);
const seen = new Set(), families = {}, batches = {}, poses = {}, samples = [], released = [];
const count = (stats,key) => stats[key] = (stats[key] || 0) + 1;
let sheet;
for (const line of plan.split(/\r?\n/)) {
    const title = line.match(/^### 图集 (\d+) · `([a-z]+)`/);
    if (title) {
        sheet = Number(title[1]);
        assert.equal(sheets[sheet], title[2], line);
    }
    if (!/^\| `(?:B\d|\d\d)`/.test(line)) continue;
    const [,id,name,kind,slot,family,pose,subject,difference,status] =
        line.split('|').map(s => s.replace(/[`*]/g, '').trim());
    const card = cards.find(c => c.code === id);
    assert.ok(card && !seen.has(id), 'Unknown or duplicate: '+id);
    seen.add(id);
    assert.equal(name, card.name, id);
    const type = {attack:'攻击',skill:'技能',power:'能力',joker:'双面'}[card.type];
    const rarity = {basic:'基础',common:'普通',rare:'稀有',scarce:'罕见'}[card.rarity];
    assert.equal(kind, type+' · '+rarity+(card.rank?' '+card.rank:''), id);
    const basic = id.startsWith('B');
    const at = Number(basic?id.slice(1):id)-1;
    const size = basic?2:3;
    assert.equal(sheet, basic?0:1+Math.floor(at/9), id);
    assert.equal(slot, JSON.stringify([Math.floor(at/size)%size,at%size]), id);
    assert.match(family,/^F[1-5](\/F[1-5])* · .+$/,id);
    assert.match(pose,/^(物件|瞬间|过程|展开|因果|场景)$/,id);
    assert.ok(subject && difference,id);
    assert.match(status,/^(?:[1-9]|10)(?: · (?:待选|已接入))?$/,id);
    const batch = Number.parseInt(status,10);
    if (batch === 2) samples.push(id);
    if (status.includes('已接入')) released.push(id);
    count(families,family.slice(0,2));
    count(batches,batch);
    count(poses,pose);
}
assert.deepEqual([...seen].sort(),cards.map(c=>c.code).sort());
assert.deepEqual(released.sort(),Object.keys(approved).sort());
for (const [code, record] of Object.entries(approved)) {
    const card = cards.find(c => c.code === code);
    assert.equal(record.file, card.name + '.png', code);
    assert.match(record.sha256, /^[a-f0-9]{64}$/);
    assert.ok(fs.existsSync(path.join(__dirname, '..', 'art-source/ashen-labyrinth/suit-paintings', record.file)), code);
}
const sampleRows=[...plan.matchAll(/^\| (B\d|\d\d) (\S+) \|/gm)];
for(const [,code,name] of sampleRows) assert.equal(name,cards.find(c=>c.code===code)?.name);
assert.deepEqual(samples.sort(),sampleRows.map(m=>m[1]).sort());
console.log({cards:seen.size,families,batches,poses,samples,released});
