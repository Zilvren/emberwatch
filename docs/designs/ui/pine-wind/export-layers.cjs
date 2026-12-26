// Package the six paintings and the exact Cocos rest pose as an editable PSD.
if(require.main===module)require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright');
const forest=require('./paint.js');
const defaultDir=path.resolve(__dirname,'../pine-layers');
const {readPsd,writePsdBuffer,initializeCanvas}=require(path.join(defaultDir,'packaging/node_modules/ag-psd'));
const {PNG}=require(path.join(defaultDir,'packaging/node_modules/pngjs'));
initializeCanvas(null,(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)}));
async function pack(art=forest,dir=defaultDir){
    const title=art.label??'林间空地';
    const browser=await chromium.launch({channel:'chrome'});
    try{
        const p=await browser.newPage();
        const files=art.files.map(k=>'data:image/png;base64,'+fs.readFileSync(path.join(dir,'paint',k+'.png')).toString('base64'));
        const {width,height}=art;
        const paints=await p.evaluate(async({files,art})=>{
            const imgs=await Promise.all(files.map(async uri=>{
                const img=new Image();img.src=uri;await img.decode();return img;
            }));
            const {width,height}=art;
            const make=()=>{const c=document.createElement('canvas');c.width=width;c.height=height;return c};
            const composite=make(),scene=composite.getContext('2d');
            const layers=[];
            const base=(id,name)=>{
                const layer=make();layer.getContext('2d').drawImage(imgs[id],0,0,width,height);
                scene.drawImage(layer,0,0);layers.push({name,png:layer.toDataURL().split(',')[1]});
            };
            const atlas=art.files.indexOf(art.atlas??'pine-sprays');
            if(art.atlas)base(0,art.label+' · 固定底图');
            else {base(0,'星空与远山');base(1,'远林与岩坡');base(2,'月光草甸');base(3,'主干与树根')}
            const out=c=>c.toDataURL().split(',')[1];
            for(const [name,tile,x,y,span,angle] of art.boughs){
                const [sx,sy,w,h,ox,oy,outline]=art.sprays[tile];
                const canvas=make(),g=canvas.getContext('2d');
                g.imageSmoothingQuality='high';
                g.translate(x,y);g.rotate(angle*Math.PI/180);g.scale(span/w,Math.abs(span)/w);
                if(outline){
                    g.beginPath();
                    for(let i=0;i<outline.length;i+=2)g.lineTo(outline[i]-ox,outline[i+1]-oy);
                    g.closePath();g.clip();
                }
                g.drawImage(imgs[atlas],sx,sy,w,h,-ox,-oy,w,h);
                scene.drawImage(canvas,0,0);
                layers.push({name,png:out(canvas)});
            }
            if(!art.atlas)base(5,'近景蕨草与岩石');
            return {layers,composite:out(composite)};
        },{files,art});
        function png(buffer){
            const {width,height,data}=PNG.sync.read(buffer);
            return {width,height,data:new Uint8ClampedArray(data)};
        }
        const composite=Buffer.from(paints.composite,'base64');
        fs.writeFileSync(path.join(dir,title+'.png'),composite);
        const planes=paints.layers.map(layer=>({
            name:layer.name,imageData:png(Buffer.from(layer.png,'base64'))
        }));
        const children=art.atlas?[planes[0],{name:'植被 · 独立挂点',opened:false,children:planes.slice(1)}]:[...planes.slice(0,4),{name:'松枝 · 独立挂点',opened:false,children:planes.slice(4,-1)},planes.at(-1)];
        const data=writePsdBuffer({width,height,children,imageData:png(composite)},{trimImageData:true});
        const file=path.join(dir,title+'.psd');
        fs.writeFileSync(file,data);
        const check=readPsd(fs.readFileSync(file),{useImageData:true,skipThumbnail:true});
        assert.equal(check.width,width);assert.equal(check.height,height);
        assert.equal(check.children.find(layer=>layer.children).children.length,art.boughs.length);
        const flattened=check.children.flatMap(l=>l.children??[l]);
        assert.deepEqual(flattened.map(l=>l.name),planes.map(l=>l.name));
        assert.ok(flattened.every(l=>l.imageData?.width>12&&l.imageData?.height>12));
        fs.writeFileSync(path.join(dir,'paint',art.atlas?art.name+'-placement.json':'placement.json'),JSON.stringify(art,null,2)+'\n');
        console.log('PSD read back',data.length,width,height,flattened.length);
    }finally{await browser.close()}
}
module.exports=pack;
if(require.main===module)pack().catch(e=>{console.error(e);process.exitCode=1})
