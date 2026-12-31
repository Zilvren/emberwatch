// All three studies share the B3 position, alpha, counter and real Cocos interaction layer.
import {paintSymbols} from './illustrations.js';
const ids=['cards','bag','map','settings'];
const options=['0','A','B','C'];
export const saturationBoost=[0,25,50,75];

// Apply the material setting only while drawing an A icon for Cocos. The atlas
// and all other HUD nodes (including the count and native hover tint) stay intact.
export function saturatedFrame(source,boost) {
    if(!boost) return source;
    const surface=document.createElement('canvas');
    surface.width=source.width;
    surface.height=source.height;
    const ctx=surface.getContext('2d');
    if(!('filter' in ctx))throw Error('This preview needs Canvas 2D filters');
    ctx.filter='saturate('+(100+boost)+'%)';
    ctx.drawImage(source,0,0);
    return surface;
}

function makeFrame(canvas, name) {
    const texture = new cc.Texture2D();
    texture.image = new cc.ImageAsset(canvas);
    const frame = new cc.SpriteFrame();
    frame.texture = texture;
    frame.packable = false;
    frame.name = name;
    return frame;
}

export async function mount(buttons,initial){
    const choices=buttons.map(({icon},i)=>{
        const baseline=icon.spriteFrame;
        if(baseline.name!=='battle-'+ids[i])throw Error('Unexpected icon: '+baseline.name);
        return {'0':baseline};
    });
    const toneStudy=/^[APKFRHT][0-3]$/.test(initial);
    const rounded=/^[RHT][0-3]$/.test(initial);
    const designs=rounded?null:await paintSymbols(toneStudy);
    if(toneStudy){
        const prefix=initial[0];
        if(prefix==='K'||prefix==='F'){
            const {buildPaletteFrames}=await import('./palettes.js');
            const {mountInk}=await import('./outline.js');
            const art=buildPaletteFrames(designs.A)[1];
            return mountInk(buttons,art,makeFrame,ids,prefix==='F');
        }
        const series=rounded?await (await import('./rounded.js')).roundedFrames(prefix!=='R',prefix==='T')
            :prefix==='P' ? (await import('./palettes.js')).buildPaletteFrames(designs.A)
            : saturationBoost.map(boost=>designs.A.map(source=>saturatedFrame(source,boost)));
        const levels=series.map((row,index)=>row.map((source,i)=>makeFrame(source,prefix+index+'-'+ids[i])));
        // StatusBar resets the hit boxes on a viewport change. Reapply only in this study.
        const fit = prefix==='T'?()=>buttons.slice(0,3).forEach(({node,icon},i)=>{
            const art=icon.node.getComponent('cc.UITransform');
            const box=node.getComponent('cc.UITransform');
            const source=series[0][i];
            icon.sizeMode=cc.Sprite.SizeMode.CUSTOM;
            const height=art.width*source.height/source.width;
            if(art.height!==height)art.height=height;
            const needed=Math.ceil(height*icon.node.scale.y);
            if(box.height<needed)box.height=needed;
        }):undefined;
        fit?.();
        return {keys:'0123',fit,select(value){
            const index=Number(value.slice(-1));
            this.current=prefix+index;
            buttons.forEach(({icon},i)=>{
                icon.sizeMode=cc.Sprite.SizeMode.CUSTOM;
                icon.spriteFrame=levels[index][i];
            });
            document.title=rounded?'战斗导航 · '+this.current:prefix==='P'?'月光手绘 · 配色 '+index:'月光手绘 · '+this.current+' · '+(index?'饱和度 +'+saturationBoost[index]+'%':'原稿');
        }};
    }
    for (const code of options.slice(1)) {
        for (let i=0;i<ids.length;i++) {
            choices[i][code]=makeFrame(designs[code][i],code+'-'+ids[i]);
        }
    }
    return {keys:options, select(value) {
        const code=/^[0ABC]{1,4}$/.test(value)&&(value.length===1||value.length===4) ? value : '0';
        this.current=code;
        buttons.forEach(({icon},i)=>{
            icon.sizeMode=cc.Sprite.SizeMode.CUSTOM;
            icon.spriteFrame=choices[i][code.length===1 ? code : code[i]];
        });
        document.title='地表战斗 · 右上角图标 '+code;
    }};
}
