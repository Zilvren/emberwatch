
// Same vector masters as the battle meter. The live amount is a native Stacks label.
function statusBadgeArt(colors,variant,onlyCard=-1,singleChip=false) {
    const suits={
        '♠':'M0 -6C-1.2 -4 -5.5 -2.2 -5.4 .7Q-5 5 -1 2L-2.6 5.4H2.6L1 2Q5 5 5.4 .7C5.5 -2.2 1.2 -4 0 -6Z',
        '♥':'M0 -2.4C-2.1 -6.9 -7 -4 -4.5 .7L0 5.6L4.5 .7C7 -4 2.1 -6.9 0 -2.4Z',
        '♦':'M0 -6.2L4.8 0L0 6.2L-4.8 0Z',
        '♣':'M-2.1 -1.4C-5 -7.3 5 -7.3 2.1 -1.4C7.3 -2.8 6.1 5.8 1 2L2.6 5.5H-2.6L-1 2C-6.1 5.8 -7.3 -2.8 -2.1 -1.4Z'
    };
    return window.vitalsKit.statusStudy(({c,path,line,oval,group,v,base})=>{
        const honey=v(-11,11,'#ffeac0','#efb869','#bc6d3c');
        const paper=v(-11,11,'#fff1c9','#ffda99','#de9145');
        const aqua=v(-11,11,'#d8fff0','#86dbcc','#49a5a2');
        const ink='#153042';
        if(!colors){
            if(variant===0) {
                // Three levels, just one highlight on the upper rim.
                base('M-9.8 4.8Q0 10.3 9.8 4.8V8Q0 14.2 -9.8 8Z',honey);
                base('M-9.8 -1.2Q0 4.6 9.8 -1.2V2.3Q0 8.3 -9.8 2.3Z',honey);
                base('M-9.8 -6.2C-9.8 -12.7 9.8 -12.7 9.8 -6.2V-3.7Q0 2.3 -9.8 -3.7Z',honey);
                oval(0,-6.2,9.8,3.95,'#ffe6af');
                oval(0,-6.2,5.5,1.8,'#af683b');
                line('M-8 -7.2Q-4 -9.7 2 -9.2','#fff3cb',1);
            } else if(variant===1){
                c.rotate(-.25);
                // Reuse the top disc, centered for rotation in the gain sequence.
                if(singleChip)c.translate(0,4);
                else base('M-10 2Q0 9.1 10 2L9.4 6L5.2 8.5L-3.2 9.4L-9.4 6.6Z',honey);
                base('M-10.7 -4Q0 -14.9 10.5 -4V-.7Q0 6.6 -10.7 -.7Z',honey);
                oval(-.1,-4.9,10.65,5.25,'#ffdb92');
                oval(-.1,-4.9,6.2,3.05,'#ac6535');
                path('M-3 -10H1L1 -7H-2.3Z M-10.4 -5H-6V-3.5L-10 -3Z M6.1 -5H10.3L10 -3.6L6.1 -3.4Z M0 -2H3.6V.3H.4Z','#fff2cc');
                path('M-6.7 .4L-3 1.6V3L-6.7 2.1Z'+(singleChip?'':' M-6.7 6L-3 6.8V9L-6.7 7.8Z'), '#ffdfa2');
            } else {
                c.rotate(-.39);
                base('M-8 -7L-3 -10L4 -10L10 -5L11 3L6 9L-.8 11L-8 7L-11 1Z',honey);
                path('M-9 -5L-3 -10H2L8 -5L9 1L5 6L-2 8L-8 4L-11 0Z','#ffe1a5');
                oval(-.8,-1.1,6.15,5.85,'#b06b38');
                for(let j=0;j<6;j++)group(()=>{
                    c.translate(-.8,-1.1);c.rotate(j*Math.PI/3);
                    path('M-1.55 -8.8H1.55L1.1 -5H-1.1Z','#945530');
                });
                oval(-1,-1,4.4,4.2,paper);
                line('M-4.3 -2Q-3.2 -5 -.8 -4.6','#fff5d4',1.1);
            }
            return;
        }
        const dual=colors.length===2;
        colors.forEach((s,i)=>group(()=>{
            if(onlyCard>=0&&i!==onlyCard)return;
            if(variant===2){
                c.translate(dual?(i?6:-5.8):0,dual?(i?2.5:-2.5):0);
                c.rotate(dual?(i?.16:-.18):-.14);
                c.scale(dual?1.1:1.88,dual?1.25:1.88);
                base(suits[s],i?paper:aqua);
                return;
            }
            c.translate(dual?(i?5.3:-5.1):0,dual?(i?1.1:-.7):0);
            c.rotate(dual?(i?.19:-.21):-.18);
            if(!dual)c.scale(1.28,1.22);
            const face='M-5.6 -8.1L4 -8.1L5.6 -6.6L5.6 7.5L-4.1 8.1L-5.6 6.6Z';
            base(face,variant===0?paper:aqua);
            path('M-4.9 6.1L5.2 2L5.2 7.1L-4 7.7Z',variant===0?'#cd8047':'#409a9e');
            line('M-4 -7L3.4 -7',variant===0?'#fff6d8':'#e0fff4',1);
            c.translate(dual&&!i?-.45:.1,-.55);
            c.scale(.84,.88);
            path(suits[s],variant===0&&['♥','♦'].includes(s)?'#a1372e':ink);
        }));
    });
}
// The two complementary masks share the exact crease of the approved 03 study.
function tornStatusArt(colors,upper){
    const canvas=statusBadgeArt(colors,0);
    const ctx=canvas.getContext('2d');
    const crease='M-23 8 L-10 4.6 L-8.1 5.5 L-4.8 1.5 L-2.9 2.3 L.4 -1.1 L2.6 .3 L5.3 -3.8 L7.1 -2.1 L10.1 -5.4 L23 -9.1';
    const border=new Path2D(crease+(upper?' L23 -23 H-23Z':' L23 23 H-23Z'));
    const scale=canvas.width/44;
    ctx.setTransform(scale,0,0,scale,canvas.width/2,canvas.height/2);
    ctx.globalCompositeOperation='destination-in';
    ctx.fillStyle='#fff';
    ctx.fill(border);
    ctx.globalCompositeOperation='source-atop';
    ctx.strokeStyle=upper?'#683e2e':'#ffefcc';
    ctx.lineWidth=1.65;
    ctx.stroke(new Path2D(crease));
    return canvas;
}
function statusBadge(cc,colors,variant) {
    const canvas=statusBadgeArt(colors,variant);
    const texture=new cc.Texture2D();
    texture.image=new cc.ImageAsset(canvas);
    const frame=new cc.SpriteFrame();
    frame.texture=texture;
    frame.packable=false;
    return frame;
}
