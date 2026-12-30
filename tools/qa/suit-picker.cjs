// Exercise the exported game. Only the save is seeded. No preview renderer or input hooks.
'use strict';
const path = require('node:path'),
    fs = require('node:fs'),
    assert = require('node:assert/strict');
const { once } = require('node:events');
const { chromium } = require('playwright');
const { servePreview } = require('../serve-preview.cjs');
const { setup, actions, base } = require('../../docs/designs/ui/suit-picker/fixture.cjs');
const directory = path.resolve(
    process.env.THE_END_QA_WEB_DIR || path.join(base, 'build/web-desktop')
);
const output = path.resolve(base, process.env.THE_END_QA_SUIT_DIR || 'output/verification/suit-selection');
assert(output.startsWith(path.join(base,'output')+path.sep),'Keep suit screenshots inside output');
const file = (n) => path.join(output, n);
fs.mkdirSync(output, { recursive: true });
const serveOnly = process.argv.includes('--serve');
const movies = process.argv.includes('--capture');
const mobile = process.argv.includes('--touch');
const report = { checks: [], errors: [] };
const wait = (p, ms) => p.waitForTimeout(ms);

function serve() {
    const doc = fs.readFileSync(path.join(directory, 'index.html'), 'utf8');
    const files = new Map();
    for (const mode of Object.keys(actions)) {
        const name = 'play-' + mode + '.html';
        const db = JSON.stringify(setup(mode, true).entries).replace(/</g, '\\u003c');
        const storage =
            '<script>(()=>{const db=new Map(' +
            db +
            ');Object.defineProperty(window,"localStorage",{value:{get length(){return db.size},getItem(k){return db.get(String(k))??null},setItem(k,v){db.set(String(k),String(v))},removeItem(k){db.delete(String(k))},clear(){db.clear()},key(i){return [...db.keys()][i]??null}}})})();</script>';
        fs.writeFileSync(
            file(name),
            doc.replace('<head>', () => '<head>' + storage)
        );
        files.set('/' + name, file(name));
    }
    return servePreview({ directory, files, port: 0, label: 'Native suit picker' });
}
async function snapshot(p) {
    return p.evaluate(() => {
        const d = cc.director.getScene().getComponentInChildren('GameDirector');
        const b = d.game.battle,
            s = b.suit;
        const dialog = d.compass.dialog?.getChildByName('SuitPicker');
        const cards = dialog?.children.filter((child) => child.name.startsWith('Suit-')) || [];
        const rect = (n) => {
            if (!n?.activeInHierarchy) return null;
            const r = n.getComponent('cc.UITransform').getBoundingBoxToWorld();
            const box = cc.game.canvas.getBoundingClientRect(),
                k = Math.min(box.width / 1440, box.height / 900);
            return [
                box.x + box.width / 2 + (r.x + r.width / 2 - 720) * k,
                box.y + box.height / 2 - (r.y + r.height / 2 - 450) * k,
            ].map(Math.round);
        };
        const buttons=dialog?.getChildByName('SelectionControls');
        const readout=buttons?.getChildByName('Readout');
        const quote = readout?.children.find((c) => c.name === 'Quote' && c.active);
        const templates=cards.map(c=>c.getComponentInChildren('CardPresentation'));
        const bodies=d.hand.entries().map(c=>c.node);
        return {
            title: readout?.getChildByName('Heading')?.getComponent(cc.Label).string,
            templates:templates.map(c=>({title:c.titleLabel.string, cost:c.costBadge.activeInHierarchy,
                tab:c.sideTabNode.activeInHierarchy,shadow:c.sideTabShadow.node.activeInHierarchy,
                die:c.dieSprite.spriteFrame?.name,frame:c.artwork.spriteFrame?.name})),
            order: cards.map(c=>c.name.slice(5)),
            stack:bodies.map(n=>rect(n)),
            handIds:b.hand.map(c=>c.id),
            piles:[b.draw.length,b.discard.length],
            quote: quote?.getComponentsInChildren(cc.Label).map((l) => l.string),
            cards: cards.map((c) => c.name.slice(5)),
            marked: cards
                .filter((c) => c.getChildByPath('Face/Stake').active)
                .map((c) => c.name.slice(5)),
            points: Object.fromEntries(cards.map((c) => [c.name.slice(5), rect(c)])),
            balance: rect(d.renderer.combatMeter(-1).wagerHit),
            cancel: rect(buttons?.getChildByName('Cancel')),
            submit: rect(buttons?.getChildByName('PlaceWager')),
            canSubmit: buttons?.getChildByName('PlaceWager')?.getComponent(cc.Button).interactable,
            pot: s.pot,
            ticket: s.ticket,
            stamina: b.stamina,
            played: s.turn.played,
            face: s.face,
            lit: s.lit,
            rounds: s.rounds,
            choice: !!s.choice,
            hand: b.hand.map((c) => c.kind),
            review: !!window.suitStudy || !!window.handStudy,
        };
    });
}
async function ready(p) {
    await p.waitForFunction(
        () => {
            const s = window.__emberUI?.snapshot?.();
            return s?.phase === 'battle' && !s.busy && !s.handMotion?.dealing;
        },
        null,
        { timeout: 45000 }
    );
    await wait(p, 280);
}
async function scenario(browser, origin, mode, record = false) {
    const viewport = mobile ? { width: 844, height: 390 } : { width: 1440, height: 900 };
    const p = await browser.newPage({
        viewport,
        ...(mobile ? { hasTouch: true, isMobile: true, reducedMotion: 'reduce' } : {}),
        ...(record ? { recordVideo: { dir: file('recordings'), size: viewport } } : {}),
    });
    p.on('pageerror', (e) => report.errors.push(e.stack));
    p.on('console', (m) => {
        if (m.type() === 'error') report.errors.push(m.text());
    });
    p.on('response', (r) => {
        if (r.status() >= 400) report.errors.push([r.status(), r.url()]);
    });
    const started = Date.now();
    await p.goto(origin + '/play-' + mode + '.html?save=on&qa=1');
    await ready(p);
    const prefix = mobile ? 'touch-' : '';
    const read = () => snapshot(p);
    const shot = async (n) => {
        await wait(p, 240);
        const s = await read();
        assert(!s.review);
        assert(s.templates.every(c=>!c.cost&&!c.tab&&!c.shadow&&c.die&&c.frame));
        if(s.marked.length)assert.deepEqual(s.order.slice(-s.marked.length),s.marked);
        report.checks.push({ name: n, ...s });
        console.log(n, s.cards, s.marked, s.quote, s.ticket?.colors);
        await p.screenshot({ path: file(prefix + n + '.png') });
        return s;
    };
    const press = async (key) => {
        const s = await read(),
            point = s.points[key] || s[key];
        assert(point, 'no visible control for ' + key);
        if (mobile) await p.touchscreen.tap(...point);
        else {
            await p.mouse.move(...point, { steps: record ? 7 : 1 });
            await wait(p, record ? 210 : 25);
            await p.mouse.click(...point);
            await p.mouse.move(7, 68);
        }
        await wait(p, record ? 440 : 190);
        await p.waitForFunction(()=>!__emberUI.snapshot().busy);
    };
    return { p, read, shot, press, from: (Date.now() - started) / 1000 };
}
async function clickOverlap(p, first, next) {
    const xy=await p.evaluate(([a,b])=>{
        const root=cc.director.getScene().getComponentInChildren('GameDirector').compass.dialog.getChildByName('SuitPicker');
        const shared=[a,b].flatMap(s=>{
            const hit=root.getChildByName('Suit-'+s);
            return [hit,hit.getChildByPath('Face/SelectionCard')].map(n=>n.getComponent('cc.UITransform'));
        });
        const midpoint=(shared[0].node.worldPosition.x+shared[2].node.worldPosition.x)/2;
        for(let y=130;y>45;y-=2)for(let x=Math.round(midpoint)-12;x<=midpoint+12;x++){
            const point=new cc.Vec3(x,y,0);
            if(shared.every(r=>{
                const pos=r.convertToNodeSpaceAR(point);
                return Math.abs(pos.x)<r.width/2-1.5 && Math.abs(pos.y)<r.height/2-1.5;
            }))return [x,900-y];
        }
    },[first,next]);
    assert.ok(xy,'expected a shared part of the two fanned cards');
    await p.mouse.click(...xy);
    await p.mouse.move(7,68);
    await wait(p,260);
    return xy;
}
async function trial(browser, origin) {
    const { p, read, shot, press, from } = await scenario(browser, origin, 'open', movies);
    const original=await read();
    if (movies) await wait(p, 720);
    await press('balance');
    const opened = await shot('open');
    assert.deepEqual(opened.handIds,original.handIds);
    assert.deepEqual(opened.piles,original.piles);
    assert(Math.abs(opened.stack[0][0]-opened.stack.at(-1)[0]) < 55);
    assert.deepEqual(opened.cards, ['♠', '♦', '♣', '♥']);
    assert.equal(opened.canSubmit, false);
    if (!movies) {
        await press('submit');
        assert((await read()).choice);
        await press('♥');
        await press('♥');
        assert.deepEqual((await read()).marked, []);
        await press('♣');
        await press('cancel');
        assert.equal((await read()).pot, opened.pot);
        assert.deepEqual((await read()).stack,original.stack);
        await press('balance');
        assert.deepEqual((await read()).marked, []);
        if(!mobile){
            await press('♦');await press('♠');
            assert.deepEqual((await shot('spade-front')).order.slice(-2),['♦','♠']);
            report.overlap=[await clickOverlap(p,'♠','♦')];
            assert.deepEqual((await read()).marked,['♦']);
            await press('♦');await press('♠');await press('♦');
            assert.deepEqual((await shot('diamond-front')).order.slice(-2),['♠','♦']);
            report.overlap.push(await clickOverlap(p,'♠','♦'));
            assert.deepEqual((await read()).marked,['♠']);
            await press('♠');
            assert.deepEqual((await read()).order,opened.order);
        }
    }
    await press('♠');
    const single = await shot('single');
    assert.equal(single.order.at(-1),'♠');
    assert(single.canSubmit);
    assert.equal(single.quote.at(-1), '24');
    await press('♥');
    if (!movies) await press('♣');
    const double = await shot('double');
    assert.deepEqual(double.marked, ['♠', '♥']);
    assert.equal(double.quote.at(-1), '12');
    assert.equal(double.pot, 6);
    assert(!double.ticket);
    await press('submit');
    await ready(p);
    const committed = await shot('placed');
    assert.deepEqual(committed.handIds,original.handIds);
    assert.deepEqual(committed.piles,original.piles);
    assert.deepEqual(committed.stack,original.stack);
    assert.equal(committed.pot, 0);
    assert.equal(committed.played, opened.played);
    assert.equal(committed.stamina, opened.stamina);
    assert.deepEqual(committed.ticket.colors, double.marked);
    assert.equal(committed.ticket.entries.length, 1);
    assert.equal(committed.ticket.entries[0].amount, 6);
    if (!mobile) {
        await p.mouse.move(331, 756, { steps: 9 });
        await wait(p, 280);
        await p.mouse.down();
        await p.mouse.move(422, 554, { steps: 8 });
        await p.mouse.move(1020, 394, { steps: 12 });
        await wait(p, 190);
        await p.mouse.up();
        await p.mouse.move(1325, 80);
        await p.waitForFunction(() => __survivalGame.battle?.suit?.choice, null, { timeout: 6500 });
        await ready(p);
        const forward = await shot('forward');
        assert.deepEqual(forward.cards, ['♦', '♣', '♥']);
        assert(!forward.submit && forward.cancel && !forward.quote);
        if (movies) await wait(p, 490);
        await press('♥');
        await ready(p);
        const next = await shot('advanced');
        assert.equal(next.face, '♥');
        assert.deepEqual(next.ticket, committed.ticket);
        assert(!next.choice);
    }
    const video = p.video();
    if (video) await wait(p, 630);
    await p.close();
    if (video) {
        await video.saveAs(file('battle.webm'));
        report.from = from;
    }
}
// Compare all four screen-space corners of each actual HandCard, including their rotations.
async function corners(page) {
    return page.evaluate(()=>{
        const d=cc.director.getScene().getComponentInChildren('GameDirector');
        const picker=d.compass.dialog?.getChildByName('SuitPicker');
        const faces=picker ? picker.getComponentsInChildren('CardPresentation') : d.hand.entries();
        return faces.map(card=>{
            const rect=card.panel.node.getComponent('cc.UITransform');
            return [[-1,-1],[1,-1],[1,1],[-1,1]].flatMap(([x,y])=>{
                const v=rect.convertToWorldSpaceAR(new cc.Vec3(x*rect.width/2,y*rect.height/2,0));
                return [v.x,v.y];
            });
        }).sort((a,b)=>a[0]-b[0]);
    });
}
function equalFan(before,after,count){
    assert.equal(before.length,count);
    assert.equal(after.length,count);
    const differences=before.flat().map((v,i)=>Math.abs(v-after.flat()[i]));
    const max=Math.max(...differences);
    (report.geometry??=[]).push({count,max});
    console.log('hand alignment',count,max);
    assert(max<.01,'selection cards no longer match resting hand geometry');
}
async function cases(browser, origin) {
    for (const mode of mobile
        ? ['four','pair']
        : ['four','pair','advance','round','card','narrow','high','whole','wager','last','full','empty','follow']) {
        const { p, press, shot, read } = await scenario(browser, origin, mode);
        const start = await read();
        if(mode==='four'){
            const normal=await corners(p);
            await shot('normal-four');
            await press('balance');await shot('selection-four');
            equalFan(normal,await corners(p),4);
            await press('cancel');await ready(p);
            equalFan(normal,await corners(p),4);
        } else if (['pair','advance','round'].includes(mode)) {
            const count={pair:2,advance:3,round:4}[mode];
            const previous=await corners(p);
            assert.equal(start.cards.length, count);
            assert(start.cancel && !start.submit);
            await shot(mode);
            await press('♥');
            await ready(p);
            const done = await read();
            assert.deepEqual(done.ticket, start.ticket);
            if(mode!=='round') equalFan(previous,await corners(p),count);
            assert.deepEqual(done.lit, mode === 'round' ? ['♥'] : [...start.lit,'♥']);
            assert.equal(done.rounds, start.rounds + Number(mode === 'round'));
        } else if(mode==='full'||mode==='empty'){
            assert.equal(start.hand.length,mode==='full'?10:0);
            await press('♠');await shot(mode);await press('cancel');
            const done=await read();
            assert.deepEqual(done.handIds,start.handIds);
            assert.deepEqual(done.piles,start.piles);
            assert(!done.choice);
        } else if(mode==='follow'){
            assert(!start.choice);
            assert.equal(start.pot,0);
            assert.deepEqual(start.ticket.entries.map(entry=>entry.amount),[3,6]);
        } else if (mode === 'last') {
            assert.equal(start.lit.length, 4);
            assert(!start.choice);
        } else if (mode === 'wager') {
            await p.keyboard.press('0');
            await p.keyboard.press('5');
            assert.equal((await read()).marked.length, 0);
            await p.keyboard.press('2');
            await p.keyboard.press('3');
            await p.keyboard.press('Escape');
            await ready(p);
            assert.equal((await read()).pot, 6);
            await press('balance');
            await p.keyboard.press('2');
            await p.setViewportSize({ width: 1920, height: 1080 });
            await wait(p, 400);
            const selected = await shot('wide');
            assert.deepEqual(selected.marked, ['♦']);
            await p.keyboard.press('Enter');
            await ready(p);
            assert.deepEqual((await read()).ticket.colors, ['♦']);
        } else if (mode === 'narrow') {
            // Former narrowing fixture. Playing 60 now enhances the existing pair in place.
            assert(!start.choice);
            assert.equal(start.pot, 6);
            assert.deepEqual(start.ticket.colors, ['♠', '♥']);
            assert.equal(start.ticket.returnBonusPercent, 50);
            await press('balance');
            const followed = await shot('enhanced-pair');
            assert.equal(followed.pot, 0);
            assert.deepEqual(followed.ticket.colors, start.ticket.colors);
            assert.deepEqual(followed.ticket.entries.map(entry => entry.amount), [3, 6]);
            assert.equal(followed.ticket.returnBonusPercent, 50);
        } else {
            if (mode === 'card' || mode === 'high') {
                assert(!start.ticket && !start.choice);
                assert.equal(start.pot, 6);
                await press('balance');
            }
            await press('♠');
            if (mode !== 'whole')
                assert.equal((await read()).quote.at(-1), mode === 'card' ? '48' : '36');
            await press('♥');
            const offer = await shot(mode);
            assert.deepEqual(offer.marked, ['♠', '♥']);
            assert.equal(offer.quote.at(-1), mode === 'card' ? '24' : '18');
            if (mode === 'card') {
                await press('cancel');
                const restored = await read();
                assert.deepEqual(restored.hand, start.hand);
                assert.equal(restored.pot, start.pot);
                assert.equal(restored.stamina, start.stamina);
                await press('balance');
                await press('♥');
                assert.equal((await read()).quote.at(-1), '48');
            } else {
                await press('submit');
                await ready(p);
                const next = await read();
                assert.equal(next.pot, 0);
                assert.deepEqual(next.ticket.colors, offer.marked);
                if (mode === 'high') assert.equal(next.ticket.returnBonusPercent, 50);
            }
        }
        await p.close();
    }
}
async function main() {
    const server = serve();
    await once(server, 'listening');
    const origin = 'http://127.0.0.1:' + server.address().port;
    if (serveOnly) {
        fs.writeFileSync(file('origin.txt'), origin);
        console.log(origin + '/play-open.html?save=on&qa=1');
        return;
    }
    const b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
    try {
        if (!process.argv.includes('--cases')) await trial(b, origin);
        if (!movies) await cases(b, origin);
        assert.deepEqual(report.errors, []);
        report.ok = true;
    } finally {
        fs.writeFileSync(
            file(movies ? 'recording.json' : mobile ? 'touch.json' : 'choices.json'),
            JSON.stringify(report, null, 2)
        );
        await b.close();
        server.close();
    }
}
main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
