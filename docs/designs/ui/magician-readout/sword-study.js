// Reuse the draw-pile master for both static and articulated blades. The value label stays native.
async function mountSwordStudy(d,master){
    const parsed=new DOMParser().parseFromString(master,'image/svg+xml');
    const defs=parsed.querySelector('defs').innerHTML;
    const draw=parsed.getElementById('draw');
    const ratio=draw.getAttribute('transform').match(/scale\([^)]+\)/)[0];
    const sword=angle=>`<g transform="rotate(${angle}) scale(.041) translate(0 266) ${ratio}">${draw.innerHTML}</g>`;
    const build=async angles=>{
        const svg=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="216" height="216" viewBox="-27 -27 54 54"><defs>${defs}</defs>${angles.map(sword).join('')}</svg>`;
        const img=new Image();
        img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
        await img.decode();
        const canvas=document.createElement('canvas');canvas.width=canvas.height=216;
        canvas.getContext('2d').drawImage(img,0,0);
        const texture=new cc.Texture2D();
        texture.image=new cc.ImageAsset(canvas);
        const frame=new cc.SpriteFrame();
        frame.texture=texture;
        frame.packable=false;
        return frame;
    };
    const [upright,crossed,single]=await Promise.all([[0],[-43,43],[45]].map(build));
    const layout=d.renderer.battleLayout;
    const original=new Map();
    let choice=1;
    function update(){
        for(const {intent,clash} of layout.enemyControls){
            if(!intent||!clash)continue;
            const glyph=intent.attackGlyph.getComponent('cc.Sprite');
            const left=clash.left.getComponent('cc.Sprite'),right=clash.right.getComponent('cc.Sprite');
            if(!original.has(glyph))original.set(glyph,{rest:glyph.spriteFrame,sword:left.spriteFrame});
            const base=original.get(glyph);
            glyph.spriteFrame=choice===0?base.rest:choice===1?crossed:single;
            left.spriteFrame=right.spriteFrame=choice===0?base.sword:upright;
        }
    }
    window.swordStudy={
        set(n){choice=n;update()},
        get mode(){return choice}
    };
    document.addEventListener('keydown',e=>{
        const k=e.key.toLowerCase();
        if(['o','q','w'].includes(k))window.swordStudy.set(['o','q','w'].indexOf(k));
    });
    update();
    const previous=layout.renderCombatants.bind(layout);
    layout.renderCombatants=(...args)=>{previous(...args);update()};
}
