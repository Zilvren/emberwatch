const assert = require('node:assert/strict');
const path = require('node:path');
const version = require('../.pink/settings.json')['cocos.engine.version'];
const sdk = path.join(process.env.APPDATA, 'cocos-default', 'cocos-' + version);
const { PNG } = require(require.resolve('pngjs', { paths: [__dirname, sdk] }));

function paintedEdges(image) {
    const { data, width, height } = PNG.sync.read(image);
    const lit = (x, y) => {
        const i = (y * width + x) * 4;
        return Math.max(data[i], data[i + 1], data[i + 2]) > 20;
    };
    const edges = { top: 0, bottom: 0, left: 0, right: 0 };
    for (let i = 1; i <= 24; i++) {
        const x = Math.floor(width * i / 25), y = Math.floor(height * i / 25);
        edges.top += lit(x, 3); edges.bottom += lit(x, height - 4);
        edges.left += lit(3, y); edges.right += lit(width - 4, y);
    }
    return edges;
}

const settle = page => page.evaluate(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(resolve))));

async function measure(page) {
    return page.evaluate(() => {
        const d = cc.director.getScene().getComponentInChildren('GameDirector');
        const rect = document.getElementById('GameCanvas').getBoundingClientRect();
        const scale = Math.min(rect.width / 1440, rect.height / 900);
        const cssBox = node => {
            const b = d.bounds(node);
            return { x: (rect.width - 1440 * scale) / 2 + b.x * scale, y: (rect.height - 900 * scale) / 2 + b.y * scale,
                w:b.width * scale, h:b.height * scale };
        };
        const camp = d.scene.screens.camp;
        const stations = camp.getChildByName('CampControls').children.map(node => {
            const b = node.getComponent('ButtonAction');
            return {id:b.actionId, hit:cssBox(node), ink:cssBox(b.caption.node)};
        });
        const tree = d.scene.screens['camp-skills'].getComponentInChildren('CampSkillTree');
        const painting = tree.painting.getComponent('cc.Sprite');
        const format = ['portrait','landscape','panorama'].find(key=>painting.spriteFrame===tree[key]);
        const inkPose = node => {
            const ui = node.getComponent('cc.UITransform');
            const o = ui.convertToWorldSpaceAR(new cc.Vec3());
            const x = ui.convertToWorldSpaceAR(new cc.Vec3(1,0));
            const y = ui.convertToWorldSpaceAR(new cc.Vec3(0,1));
            const ax=x.x-o.x, ay=x.y-o.y, bx=y.x-o.x, by=y.y-o.y, norm=ax*ax+ay*ay;
            return {ratio:(ax*by-ay*bx)/norm, shear:(ax*bx+ay*by)/norm, widthScale:Math.sqrt(norm)};
        };
        const ink = tree.nodes.map(button => {
            const surface = button.node.getChildByName('ButtonSurface');
            const face = surface.getChildByName('SealFace'), rim = face.getChildByName('Rim');
            const caption = inkPose(button.caption.node);
            const nameCssPx = button.caption.actualFontSize * caption.widthScale * caption.ratio * scale / inkPose(d.node).widthScale;
            return {seal:inkPose(face.getChildByName('Seal')),caption,nameCssPx,bold:button.caption.isBold,
                ring:inkPose(face.getChildByName('Selected')), learned:inkPose(face.getChildByName('Learned')),
                hasRim:!!rim.getChildByName('LampEdge') && !!rim.getChildByName('NearEdge') && !!rim.getChildByName('Contact'),
                sealBox:cssBox(face.getChildByName('Seal')),labelBox:cssBox(button.caption.node)};
        });
        return { x:rect.x, y:rect.y, width:rect.width, height:rect.height, format, stations, campArt:cssBox(camp.getChildByName('CampPainting')), campPage:globalThis.__emberUI.snapshot().campPage,
            painting:cssBox(tree.painting), sliced:painting.type === cc.Sprite.Type.SLICED,
            note:tree.note.active ? cssBox(tree.note) : null, selected:tree.skillName.string,
            ink, seals:ink.map(mark=>mark.sealBox),
            buttons:tree.nodes.map(b=>cssBox(b.node)), fee:tree.fee.string, reason:tree.trainingStatus.string };
    });
}

function inside(box, left, top, right, bottom) {
    return box.x >= left-1 && box.y >= top-1 && box.x+box.w <= right+1 && box.y+box.h <= bottom+1;
}
function separated(a,b) {
    return a.x+a.w <= b.x+1 || b.x+b.w <= a.x+1 || a.y+a.h <= b.y+1 || b.y+b.h <= a.y+1;
}
function checkWorkbench(s) {
    const {width:w,height:h} = s;
    const format = w/h < 1.10 ? 'portrait' : w/h > 2.20 ? 'panorama' : 'landscape';
    assert.equal(s.format,format);
    const [pw,ph,side,top,bottom] = {
        portrait:[1086,1448,95,174,174], landscape:[1586,992,125,178,161], panorama:[2172,724,122,137,127],
    }[format];
    const unit = Math.min(w/pw,h/ph);
    assert.equal(s.campPage,'camp-skills');
    assert.ok(s.sliced && Math.abs(s.painting.w-w)<1.5 && Math.abs(s.painting.h-h)<1.5);
    for(const {seal,caption,ring,learned,nameCssPx,bold,hasRim,sealBox,labelBox} of s.ink) {
        assert.ok(hasRim && seal.ratio>.76 && seal.ratio<.88, 'Shallow relief on the slate');
        assert.ok(Math.abs(caption.ratio-1)<.002 && Math.abs(caption.shear)<.002, 'Undistorted skill name');
        assert.ok(nameCssPx>=17.8, 'Skill name too small: '+nameCssPx+' CSS px');
        if (nameCssPx<22) assert.equal(bold,true);
        if (nameCssPx>27) assert.equal(bold,false);
        assert.ok(labelBox.y+(labelBox.h-nameCssPx)/2>=sealBox.y+sealBox.h-.5, 'Name overlaps seal');
        for (const layer of [ring,learned]) {
            assert.ok(Math.abs(layer.ratio-seal.ratio)<.002 && Math.abs(layer.shear-seal.shear)<.002);
        }
    }
    assert.ok(s.ink.slice(1).every(i=>i.seal.widthScale>s.ink[0].seal.widthScale), 'Near row must be larger');
    const boxes = s.note ? [...s.buttons,s.note] : s.buttons;
    for(const [i,b] of boxes.entries()) {
        assert.ok(inside(b,side*unit,top*unit,w-side*unit,h-bottom*unit),'Outside wood rim '+JSON.stringify(b));
        for(const other of boxes.slice(i+1)) assert.ok(separated(b,other),'Skill controls overlap');
    }
}

module.exports = async function checkCampWindows(browser, url, { input, observe, output, actions }) {
    const rows = [];
    const cases = [
        { dpr:1.25, touch:false, sizes:[[970,966],[687,772],[1024,768],[768,480],[1440,900],[1920,540]] },
        { dpr:2, touch:true, sizes:[[390,844],[844,390],[320,693],[1021,452]] },
    ];
    for(const {dpr,touch,sizes} of cases) {
        const page=await browser.newPage({viewport:{width:sizes[0][0],height:sizes[0][1]},
            deviceScaleFactor:dpr,hasTouch:touch,isMobile:touch,reducedMotion:'reduce',
            ...(touch ? {userAgent:'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36'} : {})});
        try {
            observe(page);
            await page.goto(url);
            const native=input(page);
            await native.idle();
            const initial=await native.save();
            const point=async (id,x,y)=>{
                if(touch) await page.touchscreen.tap(x,y); else await page.mouse.click(x,y);
                actions.push({id,input:touch?'touch':'mouse',viewport:page.viewportSize()});
            };
            const action=async id=>{await point(id,...await native.target(id));await settle(page);};
            const canvas = page.locator('#GameCanvas');
            for(const [width,height] of sizes) {
                await page.setViewportSize({width,height}); await settle(page);
                const tag=width+'x'+height;
                let s=await measure(page);
                const campImage=await canvas.screenshot({path:path.join(output,'camp-'+tag+'.png'),scale:'css'});
                const edges=paintedEdges(campImage);
                assert.ok(Object.values(edges).every(n=>n>=22),tag+' unpainted border '+JSON.stringify(edges));
                assert.equal(s.stations.length,5);
                for(const {hit,ink} of s.stations) {
                    assert.ok(inside(ink,0,0,s.width,s.height),'Inscription clipped '+tag);
                    assert.ok(hit.w>=43 && hit.h>=43,'Touch target too small '+tag);
                    assert.ok(inside({x:ink.x+ink.w/2,y:ink.y+ink.h/2,w:0,h:0},hit.x,hit.y,hit.x+hit.w,hit.y+hit.h));
                }
                const gate=s.stations.find(v=>v.id==='camp-gate').ink;
                const ratio=s.width/s.height;
                const anchor=ratio<.73?[700/941,722/1672]:ratio<1.15?[890/1254,555/1254]:
                    [1223/1671,402/941];
                const art=s.campArt;
                assert.ok(Math.abs(gate.x+gate.w/2-art.x-art.w*anchor[0])<1.5 &&
                    Math.abs(gate.y+gate.h/2-art.y-art.h*anchor[1])<1.5,tag+' camp gate label detached');
                if(width===970 || width===390) {
                    for(const id of ['camp-warehouse','camp-journal','camp-keeper','camp-gate']) {
                        const ink=s.stations.find(v=>v.id===id).ink;
                        await point(id,s.x+ink.x+ink.w/2,s.y+ink.y+ink.h/2); await settle(page);
                        const snap=await native.state();
                        if(id==='camp-gate' && snap.scenarioVersion===5){
                            assert.equal(snap.campPage,'camp-class');
                            await action('camp-class-confirm');
                            assert.equal((await native.state()).overlay,'entry');
                            await action('modal-close');
                            await action('camp-back');
                        } else if(id==='camp-gate'){
                            assert.equal(snap.overlay,'entry');
                            await action('modal-close');
                        } else {
                            assert.equal(snap.campPage,id);
                            await action('camp-back');
                        }
                    }
                }
                const ink=s.stations.find(v=>v.id==='camp-skills').ink;
                await point('camp-skills',s.x+ink.x+ink.w/2,s.y+ink.y+ink.h/2); await settle(page);
                const overview=await measure(page);checkWorkbench(overview);assert.equal(overview.note,null);
                await canvas.screenshot({path:path.join(output,'workbench-'+tag+'.png'),scale:'css'});
                const shield = overview.seals[1];
                await point('camp-select-guard',s.x+shield.x+.75*shield.w,s.y+shield.y+.5*shield.h);
                await settle(page);s=await measure(page);checkWorkbench(s);
                assert.equal(s.selected,'固守'); assert.match(s.reason,/先学/);
                assert.deepEqual(s.buttons,overview.buttons);
                await canvas.screenshot({path:path.join(output,'detail-'+tag+'.png'),scale:'css'});
                if(width===970 || width===390) {
                    await page.setViewportSize(touch?{width:844,height:390}:{width:640,height:720});
                    await settle(page);
                    const resized=await measure(page);checkWorkbench(resized);assert.equal(resized.selected,'固守');
                    await page.setViewportSize({width,height});await settle(page);
                    const restored=await measure(page);assert.deepEqual(restored.buttons,s.buttons);
                }
                rows.push({width,height,canvas:{x:s.x,y:s.y,width:s.width,height:s.height},dpr,touch,edges,format:s.format,
                    sealWidth:s.seals[0].w,ink:s.ink.map(v=>({seal:v.seal,caption:v.caption,nameCssPx:v.nameCssPx,bold:v.bold})),reader:s.note,
                    placement:s.note.x>=s.buttons[2].x+s.buttons[2].w-1?'right':'below'});
                const label=s.ink[1].labelBox;
                await point('camp-select-guard',s.x+label.x+label.w/2,s.y+label.y+label.h/2);
                await settle(page);assert.equal((await measure(page)).note,null);
                await action('camp-back');assert.equal((await native.state()).campPage,null);
            }
            assert.deepEqual(await native.save(),initial);
            await action('camp-skills');
            await action('camp-select-footing');
            await action('camp-learn');
            const trained = await native.save();
            assert.deepEqual(trained.campSkills,['footing']);
            assert.equal(trained.supplies,initial.supplies-2);
        } finally { await page.close(); }
    }
    return rows;
};
