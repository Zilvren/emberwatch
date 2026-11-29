// The two palm views share a cuff, a silhouette mesh and the same deform
// keys. The leather turns over that moving surface as the fingers uncurl.
function bindDefeatHand({registration:r, arm, palm, part, world, toWorld, makeMesh, influence, attachments, slots, clip}) {
    const [wx,wy]=r.castWrist, [ex,ey]=r.castElbow;
    const length=Math.hypot(wx-ex,wy-ey), dx=(wx-ex)/length, dy=(wy-ey)/length;
    const sourcePoint=(s,t)=>[wx-dy*s+dx*t,wy+dx*s+dy*t];
    const wristPoint=(x,y)=>toWorld(sourcePoint(x-r.handOrigin[0],y-r.handOrigin[1]));
    const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
    const round=n=>Math.round(n*1e5)/1e5;

    const [left,top,width,height]=part.sourceRect;
    const cuff=r.armOrigin[1]+r.cuffRow-r.handOrigin[1];
    const sleeve=makeMesh('left-arm-release',arm,16,28,(u,v)=>{
        const [x,y]=sourcePoint(u*arm.width-r.armOrigin[0],v*arm.height-r.armOrigin[1]);
        const weights=influence(part,(x-left)/width,(y-top)/height,'defeat');
        return [weights.length,...weights.flat()];
    },(_u,v)=>v*cuff/arm.height);
    attachments['cast-hand']['cast-sleeve-defeat']=sleeve;
    clip.slots['cast-hand']={attachment:[{time:0,name:'cast-sleeve-defeat'}]};

    const vertices=[], halfway=[], offsets=[], openUV=[], restUV=[];
    for (const [i,[ox,oy,rx,ry]] of r.points.entries()) {
        const start=wristPoint(ox,oy), end=wristPoint(rx,ry);
        const middle=wristPoint(...r.breakdown[i]);
        // Keep both edges sewn into the original cuff. Apply the full
        // shape change below the wrist, starting at the palm heel.
        const shape=smooth((Math.min(oy,ry)-49)/32);
        const wristMix=smooth((oy-r.cuffRow)/30);
        const bones=[['CastElbow',1-wristMix],['Wrist',wristMix]].filter(([,w])=>w>0);
        vertices.push(bones.length);
        for(const [name,w] of bones) {
            const joint=world.get(name);
            vertices.push(joint.index,round(start[0]-joint.x),round(start[1]-joint.y),round(w));
            halfway.push(round(middle[0]-start[0]),round(middle[1]-start[1]));
            offsets.push(round((end[0]-start[0])*shape),round((end[1]-start[1])*shape));
        }
        openUV.push((ox-r.handOrigin[0]+r.armOrigin[0])/arm.width,(oy-r.handOrigin[1]+r.armOrigin[1])/arm.height);
        restUV.push(rx/palm.width,ry/palm.height);
    }
    const mesh={type:'mesh',vertices,triangles:r.triangles,hull:r.points.length};
    attachments['cast-fingers']['left-palm-open']={...mesh,path:'left-arm-release',uvs:openUV,width:arm.width,height:arm.height};
    const slot='left-glove-rest', name='left-palm-relaxed';
    slots.splice(slots.findIndex(s=>s.name==='cast-fingers')+1,0,{name:slot,bone:'Wrist'});
    attachments[slot]={[name]:{...mesh,path:name,uvs:restUV,width:palm.width,height:palm.height}};
    // The breakdown follows the finger segments' turning arcs. Moving
    // the tips on straight chords would pinch them as the palm opens.
    const pose=[{time:0},{time:.075,curve:.34,c2:0,c3:.70,c4:.58},
        {time:.25,curve:.30,c2:.42,c3:.60,c4:1,vertices:halfway},{time:.445,vertices:offsets}];
    clip.deform={default:{'cast-fingers':{'left-palm-open':pose},[slot]:{[name]:pose}}};
    clip.slots['cast-fingers']={attachment:[{time:0,name:'left-palm-open'},{time:.40,name:null}]};
    clip.slots[slot]={
        attachment:[{time:0,name}],
        color:[{time:0,color:'ffffff00'},{time:.16,color:'ffffff00',curve:.33,c2:0,c3:.67,c4:1},{time:.36,color:'ffffffff'}],
    };
}

module.exports={bindDefeatHand};
