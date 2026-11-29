// Explicit art authoring step for the Ashen Labyrinth protagonist.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { PNG, identifyParts, extractPart } = require('./bestiary-assets.cjs');
const { root } = require('../native-assets.cjs');
const { motions, cardTimings, paperFragments, standingDefeat, defeatDuration } = require('./lantern-keeper-motion.cjs');
const landing = require('./lantern-keeper-landing.cjs');
const { bindDefeatHand } = require('./lantern-keeper-hand.cjs');

const source = path.join(root, 'art-source/ashen-labyrinth/lantern-keeper');
const target = path.join(root, 'assets/ashen-labyrinth/lantern-keeper');
const spec = JSON.parse(fs.readFileSync(path.join(source, 'standing-registration.json'), 'utf8'));
const cuts = path.join(root, 'temp/keeper-reference-parts');
execFileSync(process.env.PYTHON || 'python', ['-B',path.join(__dirname,'lantern-keeper-reference.py'),source,cuts], {stdio:'inherit'});
const registered = JSON.parse(fs.readFileSync(path.join(cuts,'parts.json'), 'utf8'));
const unit = spec.unitsPerPixel;
const toWorld = ([x,y]) => [(x-spec.origin[0])*unit, (spec.origin[1]-y)*unit];
const write = (file, data) => fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
const round = x => Math.round(x * 1e7) / 1e7;
const clamp = x => Math.min(1, Math.max(0, x));

const bones = [], world = new Map();
function bone(name, parent, x, y, rotation = 0, transform) {
    const base = world.get(parent) ?? { x: 0, y: 0 };
    world.set(name, { x, y, index: bones.length });
    bones.push({ name, ...(parent ? { parent } : {}), x: x - base.x, y: y - base.y,
        ...(rotation ? { rotation } : {}), ...(transform ? { transform } : {}) });
}
bone('root', null, 0, 0);
bone('PoseRoot', 'root', 0, 0);
bone('Hips', 'PoseRoot', 4, 193);
bone('Chest', 'Hips', 0, 247);
bone('Head', 'Chest', ...toWorld([580,278]));
bone('CloakFront', 'Chest', ...toWorld([631,373]));
bone('CloakFold', 'CloakFront', ...toWorld([388,600]));
bone('CoatHem', 'Hips', -6, 178);
bone('CoatFlap', 'CoatHem', ...toWorld([626,853]));
bone('LiningHem', 'Hips', -38, 114);
bone('CloakBack', 'Chest', -14, 327);
bone('CloakBackMid', 'Hips', -47, 200);
bone('CloakHem', 'CoatHem', -80, 111);
bone('LiningFold','CloakHem',-80,111);
bone('RestArm', 'Chest', ...toWorld(spec.nearArm.shoulder));
bone('RestElbow', 'RestArm', ...toWorld(spec.nearArm.elbow));
bone('RightWrist', 'RestElbow', ...toWorld(spec.nearArm.wrist));
bone('RightFingers', 'RightWrist', ...toWorld([377,872]));
bone('RightThumb', 'RightWrist', ...toWorld([407,853]));
bone('CastArm', 'Chest', ...toWorld([687,450]));
bone('CastElbow', 'CastArm', ...toWorld([775,575]));
bone('Wrist', 'CastElbow', ...toWorld([876,454]));
bone('GripThumb', 'Wrist', ...toWorld([891,410]));
bone('GripFingers', 'Wrist', ...toWorld([938,394]));
// Follow the palm's position, but keep "above" vertical when the wrist turns.
const [gripX,gripY] = toWorld([919,390]);
bone('OpenPalm', 'Wrist', gripX+6, gripY+16, 0, 'onlyTranslation');
const hoverCard = { x: gripX+9, y: gripY+64, width: 26, height: 37 };
bone('CardHover', 'OpenPalm', hoverCard.x, hoverCard.y, -9);
bone('CastOrigin', 'PoseRoot', hoverCard.x, hoverCard.y, -9);
bone('PaperFoldLeft', 'CastOrigin', hoverCard.x - 10, hoverCard.y);
bone('PaperFoldRight', 'CastOrigin', hoverCard.x + 10, hoverCard.y);
const chipMeshes = paperFragments.map(({name,uv}) => {
    const u=uv.reduce((sum,p)=>sum+p[0],0)/uv.length;
    const v=uv.reduce((sum,p)=>sum+p[1],0)/uv.length;
    bone(name,'CastOrigin',hoverCard.x+(u-.5)*hoverCard.width,hoverCard.y+(.5-v)*hoverCard.height);
    const points=[...uv,[u,v]];
    return {
        name,uvs:points.flat(),hull:uv.length,
        vertices:points.flatMap(([px,py])=>[(px-u)*hoverCard.width,(v-py)*hoverCard.height]),
        triangles:uv.flatMap((_point,i)=>[uv.length,i,(i+1)%uv.length]),
    };
});
bone('Aim', 'Chest', 5, 274);
bone('AttackTip', 'Wrist', 126, 347);
bone('Approach', 'root', 0, 0);
bone('FrontFoot', 'PoseRoot', 45, 10);
bone('RearToePlant', 'PoseRoot', ...toWorld(landing.toePad));
bone('RearRoll', 'RearToePlant', ...toWorld(landing.toePivot));
bone('RearFoot', 'RearRoll', -63, 10);
bone('RearToe', 'RearToePlant', ...toWorld(landing.toePivot));
for (const leg of landing.legs) {
    bone(leg.thigh, 'Hips', ...toWorld(leg.hip));
    bone(leg.shin, leg.thigh, ...toWorld(leg.knee));
    bone(leg.cap, leg.shin, ...toWorld(leg.knee));
}
const ground=landing.groundRig({bones,bone,world,toWorld});

// Bounds are in Spine world coordinates, measured from the ground. Lower leg weights
// terminate at planted foot bones so shifting weight bends the knees without foot slide.
const parts = Object.entries(registered.parts).map(([id, {bounds,joint}]) => ({id,bounds,joint}));
parts.push({ id:'card', joint:'CastOrigin', bounds:[hoverCard.x-hoverCard.width/2, hoverCard.y-hoverCard.height/2,
    hoverCard.width, hoverCard.height] });
const [leftSleeve, rightSleeve] = spec.sleeveEdge;
const [armX,armY,armWidth,armHeight] = registered.parts['rest-arm'].sourceRect;
const sleeveY = x => leftSleeve[1] + (x-leftSleeve[0]) * (rightSleeve[1]-leftSleeve[1]) / (rightSleeve[0]-leftSleeve[0]);
const restSleeveEdge = [armX,armX+armWidth].map(x => clamp((sleeveY(x)-armY)/armHeight));
function blend(a, b, t) {
    t = clamp(t);
    const eased = t * t * (3 - 2 * t);
    if (eased < .0001) return [[a,1]];
    if (eased > .9999) return [[b,1]];
    return [[a,1-eased],[b,eased]];
}
function weights(id, main, u, v, x, y, kneeling) {
    const px = spec.origin[0]+x/unit, py = spec.origin[1]-y/unit;
    switch (id) {
        case 'head': return blend('Head','Chest',(py-223)/63);
        case 'coat': {
            if (py < 785) return blend('Chest','Hips',(py-515)/270);
            if (!kneeling) return blend('Hips','CoatHem',(py-785)/260);
            const hem=blend('CoatHem','CoatFlap',(px-535)/130);
            return blend('Hips','CoatHem',(py-785)/260).flatMap(([name,w])=>
                name==='CoatHem'?hem.map(([joint,fraction])=>[joint,w*fraction]):[[name,w]]);
        }
        case 'coat-lining': {
            const tunic=blend('Hips','LiningHem',(py-788)/260);
            // The little strip on the trailing edge is the reverse of the
            // cape. Sew that strip to the same bones as its painted edge.
            const seam=clamp((383-px)/80)*clamp((py-908)/104);
            if (!seam) return tunic;
            const cape=weights('cloak-front','CloakFront',u,v,x,y,true);
            return [...cape.map(([joint,f])=>[joint==='CloakHem'?'LiningFold':joint,f*seam]),...tunic.map(([joint,f])=>[joint,f*(1-seam)])]
                .filter(([,w])=>w>0);
        }
        case 'cloak-back': return py < 785 ? blend('CloakBack','CloakBackMid',(py-515)/270) : blend('CloakBackMid','CloakHem',(py-785)/260);
        case 'cloak-front':
            if (py < 515) return blend('CloakFront','CloakFold',(py-365)/150*(kneeling ? 1-clamp((px-623)/65) : 1));
            if (py < 785) return blend('CloakFold','CloakBackMid',(py-515)/270);
            return blend('CloakBackMid','CloakHem',(py-785)/260);
        case 'cast-hand': {
            const curl = clamp((416-py)/88);
            const alongForearm = ((px-775)*101-(py-575)*121)/(101**2+121**2);
            const arm = blend('CastElbow','Wrist',(alongForearm-.16)/.74);
            const fingers = blend('GripThumb','GripFingers',(px-892)/43);
            return [...arm.map(([bone,w]) => [bone,w*(1-curl)]), ...fingers.map(([bone,w]) => [bone,w*curl])]
                .filter(([,weight]) => weight > .0001);
        }
        case 'card': return u < .5 ? blend('PaperFoldLeft','CastOrigin',2*u) : blend('CastOrigin','PaperFoldRight',2*u-1);
        case 'rest-arm': {
            if (!kneeling) return blend('RestArm','RestElbow',(py-643)/95);
            if (py < 786) return blend('RestArm','RestElbow',(py-643)/95);
            if (py < 832) return blend('RestElbow','RightWrist',(py-786)/46);
            const thumb = clamp((px-401)/17);
            const curl = blend('RightWrist','RightFingers',(py-(859-13*thumb))/41);
            return curl.flatMap(([name,w]) => name === 'RightFingers'
                ? [['RightFingers',w*(1-thumb)],['RightThumb',w*thumb]].filter(([,weight])=>weight>0)
                : [[name,w]]);
        }
        case 'rear-leg':
        case 'front-leg': {
            if (!kneeling) return blend('Hips',main,(py-1150)/230);
            const leg = id === 'front-leg' ? landing.legs[0] : landing.legs[1];
            if (py < leg.knee[1]) return blend(leg.thigh,leg.cap,(py-leg.knee[1]+113)/97);
            if (py < leg.knee[1]+85) return blend(leg.cap,leg.shin,(py-leg.knee[1]-5)/80);
            if (id==='rear-leg' && py>=1430)
                return blend(main,'RearToe',(px-345)/46*clamp((py-1430)/39));
            return blend(leg.shin,main,(py-1320)/100);
        }
        default: return [[main,1]];
    }
}
function standingDefeatWeights(id,main,u,v,x,y) {
    if (id==='rear-leg' || id==='front-leg') return weights(id,main,u,v,x,y,true);
    const px=spec.origin[0]+x/unit, py=spec.origin[1]-y/unit;
    if (id==='cast-upper' || id==='cast-hand') {
        // Both painted sides of the bent sleeve cross the same elbow crease.
        // Give that crease identical weights while the lower arm unfolds.
        const hinge=blend('CastArm','CastElbow',(px-729)/98);
        const upper=id==='cast-upper';
        const along=((px-687)*88+(py-450)*125)/(88**2+125**2);
        if (!upper) return hinge;
        const arm=blend('Chest','CastArm',(along-.22)/.72);
        return arm.flatMap(([joint,w]) => joint==='CastArm'
            ? hinge.map(([bone,f])=>[bone,w*f]) : [[joint,w]]);
    }
    // The trousers and both faces of the hem share painted boundaries.
    // Keep those edges registered as the knees press into the cloth.
    const follow=clamp((py-885)/100)*clamp((px-174)/112)*clamp((805-px)/82);
    const cloth=weights(id,main,u,v,x,y,false);
    const legs=blend('rear-leg','front-leg',(px-454)/100).flatMap(([leg,fraction]) =>
        weights(leg,leg==='rear-leg'?'RearFoot':'FrontFoot',u,v,x,y,true)
            .map(([joint,w]) => [joint,w*fraction*follow]));
    return [...cloth.map(([joint,w])=>[joint,w*(1-follow)]),...legs].filter(([,w])=>w>.00001);
}
function influence(part,u,v,pose='setup') {
    const {id,bounds:[left,bottom,w,h],joint:main} = part;
    const x=left+u*w, y=bottom+(1-v)*h;
    const weighted=pose==='defeat' ? standingDefeatWeights(id,main,u,v,x,y) : weights(id,main,u,v,x,y,pose==='kneel');
    const total = weighted.reduce((sum,entry)=>sum+entry[1],0);
    return weighted.map(([name,weight]) => {
        const joint = world.get(name);
        return [joint.index,round(x-joint.x),round(y-joint.y),round(weight/total)];
    });
}
function makeMesh(name,image,cols,rows,vertexData, mapRow = (_u,v) => v, mapColumn = (u,_v) => u) {
    const grid=[], indexes=new Map(), triangles=[], uvs=[], vertices=[];
    function vertex(x,y) {
        const column=x/cols;
        const v=Math.round(image.height*mapRow(column,y/rows))/image.height;
        const u=Math.round(image.width*mapColumn(column,v))/image.width;
        indexes.set(y*(cols+1)+x, grid.length);
        grid.push([u,v]);
        uvs.push(u,v);
        vertices.push(...vertexData(u,v));
    }
    // Spine stores the exterior vertices before the interior lattice.
    for(let x=0;x<=cols;x++) vertex(x,0);
    for(let y=1;y<=rows;y++) vertex(cols,y);
    for(let x=cols-1;x>=0;x--) vertex(x,rows);
    for(let y=rows-1;y>0;y--) vertex(0,y);
    const hull=grid.length;
    for(let y=1;y<rows;y++) for(let x=1;x<cols;x++) vertex(x,y);
    const at=(x,y)=>indexes.get(y*(cols+1)+x);
    for(let y=0;y<rows;y++) for(let x=0;x<cols;x++)
        triangles.push(at(x,y),at(x+1,y),at(x+1,y+1),at(x+1,y+1),at(x,y+1),at(x,y));
    return { type:'mesh',path:name,uvs,vertices,triangles,hull,width:image.width,height:image.height };
}

const paper = PNG.sync.read(fs.readFileSync(path.join(root,'assets/ashen-labyrinth/paper-back.png')));
const images = new Map(parts.map(({id}) => [id, id === 'card' ? paper : PNG.sync.read(fs.readFileSync(path.join(cuts,id+'.png')))]));
const influences=[], triangles=[], neutralVertices=[], registers=[];
function contactOutline(part,image) {
    const start = influences.length;
    const {id,bounds:[left,bottom,w,h]} = part;
    // Sample the alpha silhouette used by melee contact queries.
    for(let row=0;row<20;row++) {
        const y=Math.round((row+.5)/20*(image.height-1));
        let low=image.width,high=-1;
        for(let x=0;x<image.width;x++) if(image.data[(y*image.width+x)*4+3]>96) {
            low=Math.min(x,low);high=Math.max(x,high);
        }
        if(high<low) continue;
        const previous=influences.length;
        for(const x of [low,high]) {
            const u=x/(image.width-1),v=y/(image.height-1);
            influences.push(influence(part,u,v));
            neutralVertices.push([round(left+u*w),round(bottom+(1-v)*h)]);
        }
        if(previous>start) triangles.push(previous-2,previous-1,previous,previous,previous-1,previous+1);
    }
    registers.push({name:id,bone:part.joint,image:id,sourceRect:registered.parts[id].sourceRect,
        vertexStart:start,vertexCount:influences.length-start});
}
const meshColumns = 4, meshRows = 9;
const handColumns = 12, handRows = 18;
const restArmSplitRow = 4;
function restSleeveRow(u,v) {
    const split = restArmSplitRow / meshRows;
    const seam = restSleeveEdge[0] + (restSleeveEdge[1] - restSleeveEdge[0]) * u;
    return v < split ? v * seam / split : seam + (v - split) * (1 - seam) / (1 - split);
}
const [,handTop,,handHeight] = registered.parts['cast-hand'].sourceRect;
function fingerRow(_u,v) {
    const seam = (401-handTop)/handHeight;
    return v <= 1/3 ? 3*v*seam : seam + (v-1/3)*1.5*(1-seam);
}
// Both faces of the near cloak share the very same lattice. Its central
// strip passes behind the sleeve along the actual painted fold.
const [capeX,capeY,capeW,capeH]=registered.parts['cloak-front'].sourceRect;
const capeColumns=20, foldColumn=8, lapelColumn=16;
const capeRows=[...new Set([capeY,capeY+capeH,385,515,...spec.outerFold.map(p=>p[1]),
    ...Array.from({length:Math.floor(capeH/64)},(_,i)=>capeY+64*(i+1))])].sort((a,b)=>a-b);
function foldX(y) {
    const points=spec.outerFold, next=points.findIndex(p=>p[1]>=y);
    if (next<0) return points.at(-1)[0];
    if (!next) return points[0][0];
    const [x0,y0]=points[next-1], [x1,y1]=points[next];
    return x0+(x1-x0)*(y-y0)/(y1-y0);
}
function capeRow(_u,v) { return (capeRows[Math.round(v*(capeRows.length-1))]-capeY)/capeH; }
function capeColumn(u,v) {
    const col=Math.round(u*capeColumns), at=Math.max(capeX+foldColumn,Math.min(636,foldX(capeY+v*capeH)));
    const lapel=645;
    if (col<=foldColumn) return (at-capeX)*col/foldColumn/capeW;
    if (col<=lapelColumn) return (at-capeX+(lapel-at)*(col-foldColumn)/(lapelColumn-foldColumn))/capeW;
    return (lapel-capeX+(capeX+capeW-lapel)*(col-lapelColumn)/(capeColumns-lapelColumn))/capeW;
}
const attachments={};
for(const part of parts) {
    const {id,joint}=part, image=images.get(id);
    const [columns,rows] = id === 'cast-hand' ? [handColumns,handRows] : id === 'cloak-front' ? [capeColumns,capeRows.length-1] : [meshColumns,meshRows];
    attachments[id] = { [id]:makeMesh(id,image,columns,rows,(u,v)=>{
        const weights=influence(part,u,v);
        return [weights.length,...weights.flat()];
    }, id === 'rest-arm' ? restSleeveRow : id === 'cast-hand' ? fingerRow : id === 'cloak-front' ? capeRow : undefined,
       id === 'cloak-front' ? capeColumn : undefined) };
    if(id!=='card') contactOutline(part,image);
    else registers.push({name:id,bone:joint,image:id,vertexStart:influences.length,vertexCount:0});
}

// The shoulder cape covers the upper sleeve. The sleeve below the crease and
// the glove hang in front of its lining, using the same weights and texture.
const splitTriangle = restArmSplitRow * meshColumns * 6;
const arm = attachments['rest-arm']['rest-arm'];
attachments['rest-upper'] = { 'rest-upper': { ...arm, triangles: arm.triangles.slice(0, splitTriangle) } };
arm.triangles = arm.triangles.slice(splitTriangle);

// The fixed fingers appear in front of the paper as it folds into the palm.
// The two slots share the same wrist-space geometry.
const hand = attachments['cast-hand']['cast-hand'];
const fingerTriangles = 6 * handColumns * 6;
attachments['cast-fingers'] = { 'cast-fingers': { ...hand, triangles: hand.triangles.slice(0, fingerTriangles) } };
hand.triangles = hand.triangles.slice(fingerTriangles);

const cape=attachments['cloak-front']['cloak-front'], outer=[], lining=[];
for (let row=0;row<capeRows.length-1;row++) for (let col=0;col<capeColumns;col++) {
    const y=(capeRows[row]+capeRows[row+1])/2, index=6*(row*capeColumns+col);
    const layer=y>=385 && col>=foldColumn && (y>=515 || col<lapelColumn) ? lining : outer;
    layer.push(...cape.triangles.slice(index,index+6));
}
attachments['cloak-lining']={'cloak-lining':{...cape,triangles:lining}};
cape.triangles=outer;

// Bending the joints uncovers the inner coat, shoulder and trouser tops.
// Each backed part uses one fixed mesh/material for the entire fall.
const backingImages=new Map();
const backedSlots=[];
const sleeveColumns=12, sleeveRows=28, sleeveSplit=6;
for (const [id,registration] of Object.entries(registered.backings)) {
    const name=id+'-backed', image=PNG.sync.read(fs.readFileSync(path.join(cuts,name+'.png')));
    backingImages.set(name,image);
    const part={...registration,id:id==='cloak-back'?'coat-lining':id};
    const sleeve=id==='rest-arm', leg=id.endsWith('-leg');
    const [left,top,w,h]=registration.sourceRect;
    const sleeveRow=(u,v)=>{
        const seam=clamp((sleeveY(left+u*w)-top)/h), breakAt=sleeveSplit/sleeveRows;
        return v<breakAt ? v*seam/breakAt : seam+(v-breakAt)*(1-seam)/(1-breakAt);
    };
    const mesh=makeMesh(name,image,sleeve?sleeveColumns:10,sleeve?sleeveRows:leg?40:22,(u,v)=>{
        const values=influence(part,u,v,'kneel');
        return [values.length,...values.flat()];
    },sleeve?sleeveRow:undefined);
    attachments[id][name]=mesh;
    backedSlots.push(id);
    if (sleeve) {
        const edge=sleeveSplit*sleeveColumns*6;
        attachments['rest-upper']['rest-upper-backed']={...mesh,triangles:mesh.triangles.slice(0,edge)};
        mesh.triangles=mesh.triangles.slice(edge);
        backedSlots.push('rest-upper');
    }
}
// The short front lapel stays at the clasp as the shoulder leans. Both
// sides keep their original triangles, UVs and paint across the sleeve seam.
const mantleSlots=['cloak-front','cloak-lining'];
function bindLayers(id,layerNames,pose,suffix) {
    const part=parts.find(p=>p.id===id), {uvs}=attachments[id][id];
    const vertices=[];
    for (let i=0;i<uvs.length;i+=2) {
        const values=influence(part,uvs[i],uvs[i+1],pose);
        vertices.push(values.length,...values.flat());
    }
    for (const name of layerNames)
        attachments[name][name+suffix]={...attachments[name][name],vertices};
}
bindLayers('cloak-front',mantleSlots,'kneel','-backed');
backedSlots.push(...mantleSlots);
// The rear face of the cloak is fully painted in the costume parts sheet.
// At rest it sits under the outer folds. The deep bend reveals its lining.
const costume=PNG.sync.read(fs.readFileSync(path.join(source,'parts.png')));
const pieces=identifyParts(costume,3,3);
const reverse=extractPart(costume,pieces.ids,pieces.cells[8]).image;
const reversePart={id:'cloak-front',joint:'CloakBack',bounds:[-112,139,120,165]};
backingImages.set('mantle-reverse',reverse);
attachments['mantle-reverse']={'mantle-reverse':makeMesh('mantle-reverse',reverse,12,24,(u,v)=>{
    const weights=influence(reversePart,u,v,'kneel');
    return [weights.length,...weights.flat()];
})};

const slotBones = new Map(parts.map(({id,joint}) => [id,joint]));
slotBones.set('rest-upper', slotBones.get('rest-arm'));
slotBones.set('cast-fingers', slotBones.get('cast-hand'));
slotBones.set('cloak-lining',slotBones.get('cloak-front'));
const slots = [
    'cloak-back', 'front-leg', 'rear-leg', 'cast-upper', 'coat', 'cloak-lining', 'cast-hand',
    'rest-upper', 'cloak-front', 'rest-arm', 'head', 'neck-wrap', 'card', 'cast-fingers',
].map(name => ({ name, bone: slotBones.get(name), attachment: name }));
slots.unshift({name:'mantle-reverse',bone:'CloakBack'});
for (const {name,uvs,vertices,triangles,hull} of chipMeshes) {
    slots.push({ name, bone: name });
    attachments[name] = { [name]: {
        type: 'mesh', path: 'card', uvs, vertices, triangles, hull,
        width: paper.width, height: paper.height,
    } };
}

const clips = motions();
// Keep the earlier three-point kneel editable alongside the playable defeat.
clips.kneel=landing.kneel({bones,world,toWorld,backedSlots});
const profiles={...registered.backings};
for(const [id,registration] of Object.entries(registered.profiles)) {
    const image=PNG.sync.read(fs.readFileSync(path.join(cuts,id+'.png')));
    backingImages.set(id,image);
    profiles[id]={...registration,image};
}
const registration=JSON.parse(fs.readFileSync(path.join(source,'kneel-registration.json'),'utf8'));
landing.skinProfiles({bones,world,clip:clips.kneel,slots,attachments,profiles,registration,makeMesh,toWorld,influence});
clips.kneel.ik=ground.activeIk;
clips.kneel.transform=ground.activeTransform;

const defeat = clips.death = standingDefeat();
defeat.ik = {};
defeat.transform = {};
function addDefeatMesh(id, columns, rows) {
    const part = parts.find(p => p.id === id);
    const name = id + '-defeat';
    attachments[id][name] = makeMesh(id, images.get(id), columns, rows, (u,v) => {
        const values = influence(part,u,v,'defeat');
        return [values.length,...values.flat()];
    });
    defeat.slots[id] = { attachment: [{ time: 0, name }] };
}
addDefeatMesh('cast-upper',8,14);
addDefeatMesh('cloak-back',22,16);
addDefeatMesh('coat',18,24);
bindLayers('cloak-front',mantleSlots,'defeat','-defeat');
for (const id of mantleSlots) defeat.slots[id]={attachment:[{time:0,name:id+'-defeat'}]};
for (const name of ['left-arm-release','left-palm-relaxed'])
    backingImages.set(name,PNG.sync.read(fs.readFileSync(path.join(cuts,name+'.png'))));
bindDefeatHand({
    registration:JSON.parse(fs.readFileSync(path.join(source,'left-hand-registration.json'),'utf8')),
    arm:backingImages.get('left-arm-release'),palm:backingImages.get('left-palm-relaxed'),
    part:{id:'cast-hand',...registered.parts['cast-hand']},world,toWorld,makeMesh,influence,attachments,slots,clip:defeat,
});
defeat.drawOrder=landing.farArmBehindCoat(slots,['cast-hand','cast-fingers','left-glove-rest']);
for (const [id, leg] of [['front-leg', landing.legs[0]], ['rear-leg', landing.legs[1]]]) {
    addDefeatMesh(id,6,24);
    const constraint = leg.foot.replace('Foot','LegIK');
    defeat.ik[constraint] = ground.activeIk[constraint];
    for (const follow of [leg.thigh+'Follow',leg.shin+'Follow',leg.cap+'Volume'])
        defeat.transform[follow] = ground.activeTransform[follow];
}
const doc = {
    skeleton:{spine:'3.8.75',images:'./',fps:30}, bones, slots,
    ik:ground.ik,transform:[...ground.transform,{
        name:'CardFollowsPalm',order:ground.ik.length+ground.transform.length,bones:['CastOrigin'],
        target:'CardHover',rotateMix:1,translateMix:1,scaleMix:0,shearMix:0,
    }],
    skins:[{name:'default',attachments}],events:{impact:{}},animations:clips,
};
const contract = {
    schemaVersion:1,actor:'ashen-lantern-keeper',sourceSha256:registered.sourceSha256,baseline:0,boneNames:bones.map(b=>b.name),
    landing:{ duration:landing.duration, toeContact:landing.toeContact, kneeContact:landing.kneeContact, contact:landing.contact,
        toePad:'RearToePlant', rightWrist:'RightWrist', rearKnee:'RearShin', plantedFoot:'FrontFoot',
        rearBootRect:registered.backings['rear-leg'].sourceRect },
    influences,triangles,neutralVertices,parts:registers,
    contactBone:'AttackTip',contactTip:[126,347],approachBone:'Approach',
    motions:{
        idle:{duration:2.5,loop:true}, attack:{...cardTimings.attack,loop:false,holdBone:'CastOrigin'},
        prepare:{...cardTimings.prepare,loop:false,holdBone:'CastOrigin'}, hurt:{duration:.38,loop:false}, death:{duration:defeatDuration,loop:false},
    },
};
function packPage(filename, entries) {
    const limit=2048, margin=4, packed=[];
    let free=[[0,0,limit,limit]], height=0;
    entries.sort((a,b)=>b[1].height-a[1].height || b[1].width-a[1].width);
    for (const [name,image] of entries) {
        const w=image.width+2*margin, h=image.height+2*margin;
        const fit=free.filter(([l,t,r,b])=>w<=r-l && h<=b-t).sort((a,b)=>a[1]-b[1] || a[0]-b[0])[0];
        if (!fit) throw Error(filename+' cannot fit '+name+' at original resolution');
        const [x,y]=fit, right=x+w, bottom=y+h;
        packed.push({name,image,x:x+margin,y:y+margin});
        height=Math.max(height,bottom);
        const remaining=[];
        for (const [l,t,r,b] of free) {
            if (right<=l || bottom<=t || x>=r || y>=b) { remaining.push([l,t,r,b]); continue; }
            if (l<x) remaining.push([l,t,x,b]);
            if (right<r) remaining.push([right,t,r,b]);
            if (t<y) remaining.push([l,t,r,y]);
            if (bottom<b) remaining.push([l,bottom,r,b]);
        }
        free=remaining.filter((rect,i)=>!remaining.some(([l,t,r,b],j)=>j!==i &&
            l<=rect[0] && t<=rect[1] && r>=rect[2] && b>=rect[3] &&
            (l<rect[0] || t<rect[1] || r>rect[2] || b>rect[3] || j<i)));
    }
    height=filename==='lantern-keeper-standing.png' ? limit : Math.ceil(height/16)*16;
    const atlas = new PNG({width:limit,height});
    const lines=[filename,`size: ${limit},${height}`,'format: RGBA8888','filter: Linear,Linear','repeat: none'];
    for(const {name,image,x,y} of packed) {
        PNG.bitblt(image,atlas,0,0,image.width,image.height,x,y);
        lines.push(name,'  rotate: false',`  xy: ${x}, ${y}`,`  size: ${image.width}, ${image.height}`,
            `  orig: ${image.width}, ${image.height}`,'  offset: 0, 0','  index: -1');
    }
    return { filename, atlas, text: lines.join('\n') };
}
const pages=[packPage('lantern-keeper.png',[...backingImages]),packPage('lantern-keeper-standing.png',[...images])];
fs.mkdirSync(target,{recursive:true});
write(path.join(target,'lantern-keeper.json'),doc);
write(path.join(target,'lantern-keeper.contract.json'),contract);
for(const page of pages) fs.writeFileSync(path.join(target,page.filename),PNG.sync.write(page.atlas));
fs.writeFileSync(path.join(target,'lantern-keeper.atlas'),'\n'+pages.map(page=>page.text).join('\n\n')+'\n');
function meta(file, template, settings={}) {
    const dest=path.join(target,file)+'.meta';
    if(fs.existsSync(dest)) return JSON.parse(fs.readFileSync(dest)).uuid;
    const data=JSON.parse(fs.readFileSync(path.join(root,template)));
    const uuid=crypto.randomUUID();
    write(dest,{ver:data.ver,importer:data.importer,imported:false,uuid,files:[],subMetas:{},userData:settings});
    return uuid;
}
const template='assets/ashen-labyrinth/survivor/survivor-flick';
meta('', 'assets/ashen-labyrinth/survivor.meta');
const atlasId=meta('lantern-keeper.atlas',template+'.atlas.meta');
for(const page of pages) meta(page.filename,template+'-parts.png.meta',{type:'texture',hasAlpha:true,fixAlphaTransparencyArtifacts:false});
meta('lantern-keeper.json',template+'.json.meta',{atlasUuid:atlasId});
meta('lantern-keeper.contract.json',template+'.contract.json.meta');
console.log(`Lantern Keeper: ${slots.length} slots, ${bones.length} bones; ${pages.map(p=>p.atlas.width+'×'+p.atlas.height).join(', ')}`);
