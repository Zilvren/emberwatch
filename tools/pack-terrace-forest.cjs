'use strict';
// Opt-in import of the painted clean plate and transparent rig sheets.
// Each hillside is a continuous, registered painting. Never run during a game build.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { browser } = require('./playwright.config.json');
const { PNG } = require('./spine/bestiary-assets.cjs');
const root = path.resolve(__dirname, '..');
const source = path.join(root,'art-source/ashen-labyrinth/route-map');
const target = path.join(root,'assets/resources/art/onion-map');
const original = name => fs.readFileSync(path.join(source, name + '.png'));

// Each outline follows a landform (bank, ledge or edge of a flower bed).
// It must not follow branch tips: trees are independent, moving sprites.
const woods = require('../art-source/ashen-labyrinth/route-map/星辉高台-林区.json');

function pack() {
    const result = new PNG({width:1792,height:1920});
    result.data.fill(0);
    for (const [name,w,h,top] of [['星辉高台-树冠',1774,887,0],['星辉高台-树干与侧枝',1536,1024,896]]) {
        const sheet = PNG.sync.read(original(name));
        assert.equal(sheet.width, w);
        assert.equal(sheet.height, h);
        PNG.bitblt(sheet,result,0,0,w,h,0,top);
    }
    // The contact shadow is already painted in the M3 glyph sheet. Pack
    // it next to the trunks so all forest sprites can use one texture.
    const m = require('../assets/config/presentation/terrace.json');
    const icons = PNG.sync.read(fs.readFileSync(path.join(root,'assets/resources',m.atlas+'.png')));
    const tile = m.glyphs.indexOf('contact');
    PNG.bitblt(icons,result,2+tile%m.columns*m.tile,2+Math.floor(tile/m.columns)*m.tile,192,192,1568,1040);
    return PNG.sync.write(result);
}

async function renderGround() {
    const chrome = await chromium.launch({...browser.launchOptions,args:[...(browser.launchOptions.args||[]),'--mute-audio']});
    try {
        const page = await chrome.newPage();
        return await page.evaluate(async ({names,woods})=>{
            const [master,light,...plates] = await Promise.all(names.map(async s=>{
                const img = new Image();
                img.src='data:image/png;base64,'+s;
                await img.decode(); return img;
            }));
            const canvas = (w,h) => {
                const c=document.createElement('canvas');
                c.width=w;c.height=h;
                return c.getContext('2d');
            };
            const [w,h]=[master.width,master.height];
            const ground=canvas(w,h), small=canvas(1344,756);
            ground.drawImage(master,0,0);
            for (const [i,{rect,areas}] of woods.entries()) {
                const [left,top,width,height] = rect;
                if (left<0 || top<0 || left+width>w || top+height>h ||
                    width<=0 || height<=0 || !areas.length)
                    throw Error('Invalid hillside bounds: '+woods[i].sheet);
                const layer = canvas(width,height), stencil = canvas(width+64,height+64);
                stencil.translate(32,32);
                stencil.lineWidth=6;
                stencil.lineJoin='round';
                for (const poly of areas) {
                    stencil.beginPath();
                    for (const [x,y] of poly) stencil.lineTo(x,y);
                    stencil.closePath();
                    stencil.fill();
                    stencil.stroke();
                }
                const plate=plates[i];
                if (plate.width < width*.9 || plate.height < height*.9 ||
                    Math.abs(plate.width*height/(width*plate.height)-1) > .01)
                    throw Error('Check hillside resolution and aspect: '+woods[i].sheet);
                layer.imageSmoothingQuality='high';
                layer.drawImage(plate,0,0,width,height);
                // Preserve each painting's own brushwork and local relief. Correct
                // only the broad lighting difference to the moonlit reference.
                const illumination = (image,sx,sy,sw,sh) => {
                    const grid = canvas(Math.ceil(width/72), Math.ceil(height/72));
                    grid.imageSmoothingQuality='high';
                    grid.drawImage(image,sx,sy,sw,sh,0,0,grid.canvas.width,grid.canvas.height);
                    const full = canvas(width,height);
                    full.drawImage(grid.canvas,0,0,width,height);
                    return full.getImageData(0,0,width,height).data;
                };
                const ambient = illumination(light,left/w*light.width,top/h*light.height,
                    width/w*light.width,height/h*light.height);
                const painted = illumination(layer.canvas,0,0,width,height);
                const tile=layer.getImageData(0,0,width,height);
                for (let p=0;p<tile.data.length;p+=4) for (let c=0;c<3;c++) {
                    const j=p+c;
                    tile.data[j] += (ambient[j]-painted[j])*.68;
                }
                layer.putImageData(tile,0,0);
                // Feather the mask only. The painting stays at native resolution.
                layer.globalCompositeOperation='destination-in';
                layer.filter='blur(9px)';
                layer.drawImage(stencil.canvas,-32,-32);
                ground.drawImage(layer.canvas,left,top);
            }
            small.imageSmoothingQuality='high';
            small.drawImage(ground.canvas,0,0,1344,756);
            return [ground,small].map(ctx=>ctx.canvas.toDataURL('image/jpeg',.975).split(',')[1]);
        }, {names:['terrace-m3-4k','星辉高台-林下月光',...woods.map(w=>w.sheet)].map(n=>original(n).toString('base64')),woods});
    } finally { await chrome.close(); }
}

if (require.main === module) (async()=>{
    const [large,small]=await renderGround();
    const parts=pack();
    fs.writeFileSync(path.join(target,'terrace-m3-4k.jpg'),Buffer.from(large,'base64'));
    fs.writeFileSync(path.join(target,'terrace-m3.jpg'),Buffer.from(small,'base64'));
    fs.writeFileSync(path.join(target,'星辉高台-林木.png'),parts);
})().catch(e=>{console.error(e);process.exitCode=1});
module.exports = {pack,renderGround};
