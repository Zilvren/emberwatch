// Render a padded native texture and an 8x review master from the same R3 mesh.
(() => {
    const order=['','♠','♦','♣','♥'];
    const positions=BronzeStudio.poses;
    const sheet=async(scale=3,pose=BronzeStudio.defaultPose,dieBottom=48,dieSize=44.5,questionStroke=D4Mesh.defaultQuestionStroke,glowWidth=BronzeStudio.defaultGlowWidth,suitFinish=D4Mesh.defaultSuitFinish,topLight=BronzeStudio.defaultTopLight)=>{
        const viewport=document.createElement('canvas');
        viewport.width=viewport.height=620;
        const studio=BronzeStudio.create(viewport);
        const img=document.createElement('canvas');
        const runtime=scale===2;
        const layout=window.dividerLayout;
        if(runtime && (!layout || layout.frames!==order.length*2+2)) throw Error('Missing native divider layout');
        img.width=runtime?1024:212*scale*3;
        img.height=runtime?1024:48*scale*4;
        const g=img.getContext('2d');
        const rail=CardMaster.surface('wire',2,8);
        const plain=CardMaster.surface('plain',2,8);
        const dieX=(212-dieSize)/2;
        const dieY=dieBottom-dieSize;
        g.scale(scale,scale);
        g.imageSmoothingEnabled=true;
        g.imageSmoothingQuality='high';
        // 10 is the continuous supply line. 11 leaves the arch free for the warrior's relic.
        for(let i=0;i<12;i++){
            const active=i>5 && i<10;
            g.save();
            if(runtime){
                const {columns,inset,strideX,strideY,width,height}=layout;
                g.translate((inset+i%columns*strideX)/scale,(inset+Math.floor(i/columns)*strideY)/scale);
                g.scale(width/(212*scale),height/(48*scale));
            }
            else g.translate(i%3*212,Math.floor(i/3)*48);
            g.beginPath();g.rect(0,0,212,48);g.clip();
            g.drawImage(i===10?plain:rail,0,21,212,24);
            if(i<10){
                studio.draw(2,order[i%5],positions[pose],active,1,undefined,questionStroke,glowWidth,suitFinish,topLight);
                const tile=new Image();
                tile.src=viewport.toDataURL();
                await tile.decode();
                g.shadowBlur=1.6*scale;
                g.shadowOffsetY=.8*scale;
                g.shadowColor='#090708ea';
                g.drawImage(tile,dieX,dieY,dieSize,dieSize);
            }
            g.restore();
        }
        return img;
    };
    window.d4Divider={sheet,order,positions};
})();
