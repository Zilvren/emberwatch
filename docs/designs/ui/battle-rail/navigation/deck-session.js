export async function runDeckStudy(hud,d,index){
    const painted = new URLSearchParams(location.search).has('painted');
    const {deckArt,choices}=await import(painted?'./painted-deck.js':'./deck.js');
    const source=await deckArt();
    const button=hud.bag.getComponent('ButtonPresentation');
    const icon=button.paintedIcon, baseline=icon.spriteFrame;
    const art=source.map((image,i)=>{
        if(i===0 && !painted)return baseline;
        const canvas=document.createElement('canvas');
        canvas.width=baseline.rect.width;
        canvas.height=baseline.rect.height;
        const g=canvas.getContext('2d');
        g.imageSmoothingQuality='high';
        g.drawImage(image,0,0,canvas.width,canvas.height);
        const frame=new cc.SpriteFrame();
        const tex=new cc.Texture2D();
        tex.image=new cc.ImageAsset(canvas);
        frame.texture=tex;
        frame.packable=false;
        frame.name=i?'deck-study-'+i:baseline.name;
        return frame;
    });
    const select=i=>{
        icon.spriteFrame=art[i];
        document.title='牌组 · '+choices[i];
        window.railReview.selected=i;
    };
    select(index);
    window.addEventListener('keydown',e=>{
        if(e.altKey||e.metaKey||e.ctrlKey||d.ui.overlay||d.game.phase!=='battle'||!/^\d$/.test(e.key)||+e.key>=art.length)return;
        e.preventDefault();
        e.stopImmediatePropagation();
        select(+e.key);
    },true);
}
