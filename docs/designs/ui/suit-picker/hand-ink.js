// The hand supplies its real stock and trim. This layer only prints the suit.
(() => {
 const study=window.handStudy;
 const {ink,grad}=study.art;
 // Engraved, opaque pigments. Only a narrow lip catches light, with a single soft tone on the face.
 const suitPaths={
    '♠':'M0 -37C-6 -27 -32 -11 -32 4C-32 20 -14 26 -4.5 14Q-6 26 -15 32Q0 30 15 32Q6 26 4.5 14C14 26 32 20 32 4C32 -11 6 -27 0 -37Z',
    '♦':'M0 -37C-6 -26 -18 -10 -27 0C-18 10 -6 26 0 37C6 26 18 10 27 0C18 -10 6 -26 0 -37Z',
    '♣':'M-10 -6 C-23 -17 -16 -36 0 -36 C16 -36 23 -17 10 -6 C29 -15 42 6 29 17 C21 24 11 21 4.2 14 Q5 25 14 32 Q0 30 -14 32 Q-5 25 -4.2 14 C-11 21 -21 24 -29 17 C-42 6 -29 -15 -10 -6Z',
    '♥':'M0 -18C-8 -38 -34 -33 -34 -14C-34 4 -11 18 0 34C11 18 34 4 34 -14C34 -33 8 -38 0 -18Z'
 };
 function pip(c,s,x,y,k,finish,chosen){
    c.save();c.translate(x,y);c.scale(k,k);
    const red=s==='♥'||s==='♦',path=new Path2D(suitPaths[s]);
    const depth=finish.depth;
    c.lineJoin='round';
    c.shadowBlur=12;c.shadowOffsetY=8;c.shadowColor='rgba(4,5,14,.84)';
    c.fillStyle=red?'#260e1a':'#211a1a'; c.fill(path);
    c.lineWidth=2.5;c.strokeStyle=c.fillStyle;c.stroke(path);c.shadowColor='transparent';
    if(depth>0){
        c.save();c.translate(.45*depth,2.1*depth);
        c.lineWidth=2.4;c.strokeStyle=red?'#5c2022':'#62442d';c.stroke(path);
        c.fillStyle=c.strokeStyle;c.fill(path);c.restore();
    }
    const shades=red?['#e78c69','#ce5741','#b23e35','#91302d']:['#f4dfaf','#e2c58e','#c7a36e','#ac8455'];
    const pal=red?['#e38a61','#7c2928','#501420']:['#ffebc5','#ad8150','#543323'];
    c.fillStyle=grad(c,-19,-35,13,34,shades);c.fill(path);
    c.save();c.clip(path);
    // Broad directional brush texture follows the same light as the hand illustrations.
    let seed=38;const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    c.save();c.rotate(-.45);
    for(let i=0;i<2600;i++){
        const a=r()*88-44,b=r()*88-44;
        c.fillStyle=r()>.44?'rgba(255,241,205,.060)':'rgba(69,24,15,.055)';
        c.fillRect(a,b,r()*1.35+.15,r()*.46+.16);
    }
    c.restore();
    if(depth>0){
        c.lineWidth=depth*4.2;
        c.strokeStyle=grad(c,-16,-29,17,28,pal);c.stroke(path);
        c.lineWidth=depth*1.3;
        c.strokeStyle=grad(c,-14,-30,16,25,red?['#f9b283','#cd6541','#a75439']:['#fff1cd','#dbb67b','#b78347']);
        c.stroke(path);
    }
    c.restore();
    if(chosen){
        c.lineWidth=1.35;
        c.strokeStyle=red?'#ffbb77':'#ffdb8d';c.stroke(path);
    }
    c.restore();
 }
 study.paintIllustration=(card,suit,v,status)=>{
    const finish=study.cfg.poses[v],selected=status==='chosen';
    const n=card?.artwork.node,box=n?.getComponent('cc.UITransform');
    const w=box?.width??168,h=box?.height??(258*230/340);
    const red=suit==='♥'||suit==='♦';
    const spr=ink(n,'print/'+suit+v+status,w,h,c=>{
        const cap=c.createRadialGradient(7,-12,0,4,-9,w*.77);
        const mix=study.cfg.backgroundInk;
        cap.addColorStop(0,red?'#512740':'#283654');
        cap.addColorStop(.58,red?'#2c182c':'#111c38');cap.addColorStop(1,'#070d1d');
        c.fillStyle=cap;c.fillRect(-w/2,-h/2,w,h);
        let seed=17;
        const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
        c.save();c.rotate(-.24);
        for(let i=0;i<55;i++){
            const y=rand()*h*1.5-h*.75;
            c.strokeStyle=red?'rgba(223,80,84,'+rand()*.095+')':'rgba(110,160,231,'+rand()*.1+')';
            c.lineWidth=rand()*4+1;c.beginPath();c.moveTo(-114,y+14);c.bezierCurveTo(-26,y+24,10,y-55,128,y-32);c.stroke();
        }
        c.restore();
        c.save();c.translate(7,-4);
        for(let i=0;i<32;i++){
            const a=rand()*Math.PI*2,r=rand()*45+41;
            c.fillStyle='rgba(249,203,125,'+(rand()*.57+.12)*mix+')';
            c.beginPath();c.arc(Math.cos(a)*r,Math.sin(a)*r,.36+rand()*.9,0,2*Math.PI);c.fill();
        }
        c.restore();
        if (study.motif) study.motif(c,suit,v,selected);
        else pip(c,suit,0,-4,study.cfg.printScale,finish,selected);
    },4);
    if(!card)return spr;
    card.finishIllustration(spr,spr.spriteFrame);
 };
})();
