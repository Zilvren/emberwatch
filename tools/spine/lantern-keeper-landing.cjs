// The same painted meshes stay on the actor. The controls below are registered
// to the standing canvas, with positive Y up in the exported Spine skeleton.
const legs = [
    { thigh:'FrontThigh', shin:'FrontShin', cap:'FrontKneecap', foot:'FrontFoot', hip:[595,815], knee:[648,1058], ankle:[666,1365] },
    { thigh:'RearThigh', shin:'RearShin', cap:'RearKneecap', foot:'RearFoot', hip:[412,814], knee:[394,1120], ankle:[320,1365] },
];
const toeContact = .425, kneeContact = .555, contact = .65, duration = 1.02;
// Hit, load the front leg, release the heel, swing, plant the back toe,
// touch the knee, brace with the right hand, absorb, settle, hold.
const beats = [0,.065,.18,.32,toeContact,kneeContact,contact,.76,.93,duration];
const toePivot = [363,1509], toePad = [404,1511];
const rad = Math.PI / 180;
const round = n => Math.round(n*10000)/10000;
const add = (a,b) => [a[0]+b[0],a[1]+b[1]];
const sub = (a,b) => [a[0]-b[0],a[1]-b[1]];
const angle = ([x,y]) => Math.atan2(y,x)/rad;
const wrap = degrees => ((degrees+540)%360)-180;
function rotate([x,y],degrees) {
    const c=Math.cos(degrees*rad), s=Math.sin(degrees*rad);
    return [c*x-s*y,s*x+c*y];
}
const rightShoulder=[449,373], rightElbow=[360,619], rightWrist=[372,809];

// As in Spineboy, each ground control sits outside the hip hierarchy. The
// oriented IK bones drive the existing painting-space bones via Match offsets.
function groundRig({bones,bone,world,toWorld}) {
    const ik=[],transform=[];
    const activeIk={},activeTransform={};
    const bind=name=>[world.get(name).x,world.get(name).y];
    let order=0;
    function match(name,art,driver,pivot,heading,mix=1,move=true) {
        const [x,y]=rotate(sub(bind(art),pivot),-heading);
        transform.push({name,order:order++,bones:[art],target:driver,rotation:-heading,x,y,
            rotateMix:0,translateMix:0,scaleMix:0,shearMix:0});
        activeTransform[name]=[{time:0,rotateMix:mix,translateMix:move?1:0,scaleMix:0,shearMix:0}];
    }
    function chain(prefix,parent,target,a,b,c,upperArt,lowerArt,bendPositive) {
        const upper=prefix+'UpperIK', lower=prefix+'LowerIK', name=prefix+'IK';
        const ab=sub(b,a),bc=sub(c,b), h1=angle(ab), h2=angle(bc);
        bone(upper,parent,...a,h1);
        bones.at(-1).length=Math.hypot(...ab);
        bone(lower,upper,...b);
        Object.assign(bones.at(-1),{x:Math.hypot(...ab),y:0,rotation:wrap(h2-h1),length:Math.hypot(...bc)});
        ik.push({name,order:order++,bones:[upper,lower],target,bendPositive,stretch:false,mix:0});
        activeIk[name]=[{time:0,mix:1,bendPositive}];
        match(upperArt+'Follow',upperArt,upper,a,h1);
        match(lowerArt+'Follow',lowerArt,lower,b,h2);
    }
    for (const leg of legs) {
        const prefix=leg.thigh.slice(0,-5), target=prefix+'AnkleTarget';
        const hip=toWorld(leg.hip), joint=toWorld(leg.knee), ankle=toWorld(leg.ankle);
        bone(target,leg.foot,...ankle);
        chain(prefix+'Leg','Hips',target,hip,joint,ankle,leg.thigh,leg.shin,false);
        match(leg.cap+'Volume',leg.cap,leg.thigh,hip,0,.5,false);
    }
    bone('RightShoulderControl','Chest',...toWorld(rightShoulder));
    bone('RightHandTarget','PoseRoot',...toWorld(rightWrist));
    chain('RightArm','RightShoulderControl','RightHandTarget',toWorld(rightShoulder),toWorld(rightElbow),
        toWorld(rightWrist),'RestArm','RestElbow',true);
    match('RightPalmDirection','RightWrist','RightHandTarget',toWorld(rightWrist),0,1,false);
    return {ik,transform,activeIk,activeTransform};
}

// The toe pad and heel rocker are outside the pelvis hierarchy. The toe pad
// travels only during the step; the shoe can roll on it after it plants.
function kneel({bones,world,toWorld,backedSlots}) {
    const bind=name=>[world.get(name).x,world.get(name).y];
    const parents=new Map(bones.map(b=>[b.name,b.parent]));
    const localBind=name=>sub(bind(name),bind(parents.get(name)));
    const channels={};
    const rear=legs[1], ankle=toWorld(rear.ankle), ball=toWorld(toePivot), pad=toWorld(toePad);
    const settledHip=[-42,88], settledRoll=-13, heelAngle=-60, toeAngle=-15;
    const thighBase=add(settledHip,rotate(localBind(rear.thigh),settledRoll));
    const femur=Math.hypot(...localBind(rear.shin)), tibia=Math.hypot(...sub(ankle,bind(rear.shin)));
    const kneeHeight=21.5;
    const knee=[thighBase[0]-Math.sqrt(femur*femur-(thighBase[1]-kneeHeight)**2),kneeHeight];
    const ankleFromToe=add(rotate(sub(ball,pad),toeAngle),rotate(sub(ankle,ball),heelAngle));
    const plantedToeX=knee[0]-Math.sqrt(tibia*tibia-(pad[1]+ankleFromToe[1]-kneeHeight)**2)-ankleFromToe[0];
    for (const [step,time] of beats.entries()) {
        const at=values=>values[step], pose=new Map([['PoseRoot',{pos:bind('PoseRoot'),turn:0}]]);
        function setBone(name,offset,turn) {
            const parent=pose.get(parents.get(name));
            const pos=add(parent.pos,rotate(add(localBind(name),offset),parent.turn));
            pose.set(name,{pos,turn:parent.turn+turn});
            const track=channels[name]??={translate:[],rotate:[]};
            track.translate.push({time,x:round(offset[0]),y:round(offset[1])});
            track.rotate.push({time,angle:round(wrap(turn))});
        }
        function worldBone(name,pos,turn) {
            const parent=pose.get(parents.get(name));
            setBone(name,sub(rotate(sub(pos,parent.pos),-parent.turn),localBind(name)),turn-parent.turn);
        }
        function turnTo(name,turn,offset=[0,0]) {
            setBone(name,offset,turn-pose.get(parents.get(name)).turn);
        }

        const roll=at([0,1,-2,-7,-10,-10,-13,-16,settledRoll,settledRoll]);
        // After knee contact, rock the hip about that knee. The thigh length
        // and the planted ankle then give the same knee position during recoil.
        const hips=time<kneeContact ? [at([4,4,16,0,-34]),at([193,192,179,143,109])]
            : sub(add(knee,rotate(sub(thighBase,knee),at([0,0,0,0,0,4,0,-3,0,0]))),rotate(localBind(rear.thigh),roll));
        worldBone('Hips',hips,roll);
        turnTo('Chest',at([0,3.5,-6,-19,-31,-40,-46,-50,-44,-44]),
            [at([0,-1,1,0,-3,-5,-8,-10,-8,-8]),at([0,1,-1,-3,-5,-7,-8,-11,-7,-7])]);
        turnTo('Head',at([0,4,-4,-14,-20,-23,-26,-30,-25,-25]));

        turnTo('CoatHem',at([0,2,-2,-8,-14,-20,-24,-27,-23,-23]),
            [at([0,0,0,-2,-5,-9,-12,-12,-12,-12]),at([0,0,1,3,6,10,13,15,12,12])]);
        const flap=bind('CoatFlap');
        worldBone('CoatFlap',[at([flap[0],flap[0],41,23,-8,-44,-64,-73,-67,-67]),
            at([flap[1],flap[1]-1,183,167,149,136,130,124,127,127])],at([0,0,2,7,12,19,24,27,22,22]));
        worldBone('LiningHem',[at([-38,-37,-29,-31,-53,-95,-119,-135,-124,-124]),
            at([114,114,112,105,96,89,84,78,83,83])],at([0,0,-1,-4,-7,-10,-13,-17,-12,-12]));
        turnTo('CloakFront',pose.get('Chest').turn+at([0,-1,1,2,3,4,5,3,0,0]));
        const fold=bind('CloakFold');
        worldBone('CloakFold',[at([fold[0],-39,-23,-29,-43,-57,-55,-54,-44,-44]),
            at([fold[1],265,252,226,190,157,148,136,145,145])],at([0,1,-1,-7,-13,-20,-25,-30,-24,-24]));
        turnTo('CloakBack',pose.get('CloakFront').turn);
        worldBone('CloakBackMid',[at([-47,-48,-40,-47,-65,-91,-106,-115,-101,-101]),
            at([200,201,195,180,157,122,104,86,91,91])],at([0,0,2,-4,-13,-24,-33,-39,-34,-34]));
        worldBone('CloakHem',[at([-80,-81,-77,-83,-105,-135,-160,-180,-171,-171]),
            at([111,112,113,101,86,69,52,28,24,24])],at([0,0,2,-4,-15,-29,-40,-45,-32,-32]));
        // The turned-under lining gathers on top of the back boot while
        // the outer face of the cape is still settling past it.
        setBone('LiningFold',[0,at([0,0,1,2,4,10,16,23,21,21])],0);

        turnTo('CastArm',at([0,-7,-25,-60,-87,-105,-103,-108,-102,-102]));
        turnTo('CastElbow',at([0,-9,-2,25,71,100,96,101,97,97]));
        turnTo('Wrist',at([0,-6,-25,-56,-103,-166,-201,-202,-202,-202]));

        const wrist0=bind('RightWrist'), socket0=toWorld(rightShoulder);
        worldBone('RightShoulderControl',[at([socket0[0],-28,-7,4,1,-13,-29,-32,-29,-29]),
            at([socket0[1],326,305,276,237,183,149,142,148,148])],pose.get('Chest').turn);
        worldBone('RightHandTarget',[at([wrist0[0],-44,-21,1,11,-3,-25,-25,-25,-25]),
            at([wrist0[1],200,180,153,112,60,23,23,23,23])],at([0,-2,1,8,11,6,3,3,3,3]));

        turnTo('RearToePlant',at([0,0,0,-18,toeAngle,toeAngle,toeAngle,toeAngle,toeAngle,toeAngle]));
        turnTo('RearRoll',at([0,-1,-22,-46,-56,heelAngle,heelAngle,heelAngle,heelAngle,heelAngle]));
    }
    // Roll through a low arc between toe-off and landing, slowing at both
    // ends. The foot target holds its last position while the knee descends.
    const release=.18;
    channels.RearToePlant.translate=[{time:0,x:0,y:0},...Array.from({length:7},(_,i)=>{
        const s=i/6, advance=s*s*(3-2*s);
        return {time:round(release+s*(toeContact-release)),x:round(advance*(plantedToeX-pad[0])),
            y:round(13*Math.sin(Math.PI*s)**2)};
    })];
    for (const [name,track] of Object.entries(channels)) {
        if (track.translate.every(k=>!k.x&&!k.y)) delete track.translate;
        if (track.rotate.every(k=>!k.angle)) delete track.rotate;
        if (!track.translate && !track.rotate) delete channels[name];
        for(const keys of Object.values(track)) {
            // Ease out of the release and into the supports. Between the
            // descending poses keep the velocity flowing across the breakdown.
            for (const i of [0,1,4,6,7]) if (keys[i] && keys!==channels.RearToePlant.translate) Object.assign(keys[i],
                i===0?{curve:.23,c2:.61,c3:.65,c4:1}:i===1?{curve:.36,c2:0,c3:.70,c4:.80}:
                i===4?{curve:.28,c2:.38,c3:.68,c4:.88}:{curve:.33,c2:0,c3:.67,c4:1});
            while (keys.length>2 && ['angle','x','y'].every(f=>keys.at(-3)[f]===keys.at(-2)[f]&&keys.at(-2)[f]===keys.at(-1)[f]))
                keys.splice(-2,1);
        }
    }
    const grip=(closedX,closedY,angle)=>({
        scale:[{time:0,x:1,y:1},{time:.11,x:1,y:1},{time:.24,x:1.03,y:.66},{time:.39,x:closedX,y:closedY}],
        rotate:[{time:0,angle:0},{time:.11,angle:0},{time:.39,angle}],
    });
    channels.RightFingers=grip(1.12,.16,-7);
    channels.RightThumb=grip(.83,.27,-18);
    const slots=Object.fromEntries(backedSlots.map(name=>[name,{attachment:[{time:0,name:name+'-backed'}]}]));
    slots['mantle-reverse']={attachment:[{time:0,name:'mantle-reverse'}],color:[{time:0,color:'c6bac9ff'}]};
    slots.card={color:[{time:0,color:'ffffffff'},{time:.075,color:'ffffff00'}],attachment:[{time:.08,name:null}]};
    return {bones:channels,slots};
}

// The front thigh, folded rear leg and knuckles stay on their own joints.
// A strip has two registered outlines: standing and kneeling. Its one UV
// chart stays fixed while a Spine deform key corrects the foreshortening.
function skinProfiles({bones,world,clip,slots,attachments,profiles,registration,makeMesh,toWorld,influence}) {
    const deform={};
    function insertAfter(after,name,bone,mesh) {
        slots.splice(slots.findIndex(s=>s.name===after)+1,0,{name,bone});
        attachments[name]={[name]:mesh};
        clip.slots[name]={attachment:[{time:0,name}]};
    }
    for(const id of ['raised-trousers','folded-leg']) {
        const front=id==='raised-trousers', leg=front?'front-leg':'rear-leg';
        const {strip,image}=profiles[id], part={id:leg,...profiles[leg]};
        const offsets=[], cols=8, rows=3*(strip.length-1);
        // The pose drawing supplies local folds in the trousers. Register
        // them against its own hip, knee and ankle, separate from the timing.
        const ref=registration.heldJoints[id].map(([x,y])=>[96+(x-1473)*.8,2+(994-y)*.8]);
        const side=front?legs[0]:legs[1];
        const neutral=[side.hip,side.knee,side.ankle].map(toWorld);
        const upper=wrap(angle(sub(ref[1],ref[0]))-angle(sub(neutral[1],neutral[0])));
        const lower=wrap(angle(sub(ref[2],ref[1]))-angle(sub(neutral[2],neutral[1])));
        const foldedSpace={
            [side.thigh]:[ref[0],upper], [side.shin]:[ref[1],lower],
            [side.cap]:[ref[1],upper+wrap(lower-upper)*.5],
        };
        const mesh=makeMesh(id,image,cols,rows,(u,v)=>{
            const row=v*(strip.length-1), i=Math.min(strip.length-2,Math.floor(row)), f=row-i;
            function crossSection(view) {
                const a=strip[i][view], b=strip[i+1][view];
                const corner=k=>a[k]+f*(b[k]-a[k]);
                return [corner(0)+u*(corner(2)-corner(0)),corner(1)+u*(corner(3)-corner(1))];
            }
            const start=toWorld(crossSection(0)), target=crossSection(1);
            const end=[96+(target[0]-1473)*.8,2+(994-target[1])*.8];
            const [left,bottom,w,h]=part.bounds;
            const weights=influence(part,(start[0]-left)/w,1-(start[1]-bottom)/h,'kneel');
            // Pin the bottom of the raised trouser to the original boot cuff.
            // Each local offset is solved against the bone's held matrix.
            const correction=Math.min(1,(1-v)/.18,front?1:v/.13);
            for (const [index,x,y] of weights) {
                const [pivot,turn]=foldedSpace[bones[index].name];
                const [lx,ly]=rotate(sub(end,pivot),-turn);
                offsets.push(round((lx-x)*correction),round((ly-y)*correction));
            }
            return [weights.length,...weights.flat()];
        });
        // Only the soft trouser fabric has a corrective shape. The existing
        // illustrated boots are separately skinned all the way to the soles.
        const boot=attachments[leg][leg+'-backed'], [,top,,h]=part.sourceRect;
        const retained=[];
        for(let i=0;i<boot.triangles.length;i+=3) {
            const tri=boot.triangles.slice(i,i+3);
            if(top+h*tri.reduce((sum,k)=>sum+boot.uvs[2*k+1],0)/3>=(front?1203:1220)) retained.push(...tri);
        }
        boot.triangles=retained;
        const crease=[{time:0},{time:.15,curve:.36,c2:.05,c3:.67,c4:.98},{time:kneeContact,vertices:offsets}];
        insertAfter(leg,id,side.thigh,mesh);
        deform[id]={[id]:crease};
    }
    clip.deform={default:deform};
    const id='closed-glove', {rect:[left,top,w,h],image}=profiles[id];
    const mesh=makeMesh(id,image,4,4,(u,v)=>[1,world.get('RightWrist').index,
        round((left+u*w-1292)*.60),round((956-top-v*h)*.60),1]);
    insertAfter('rest-arm',id,'RightWrist',mesh);
    clip.slots[id].color=[{time:0,color:'ffffff00'},{time:.20,color:'ffffff00'},{time:.38,color:'f6f1eeff'}];
    // The far hand withdraws behind the coat. The knee emerges through the
    // actual hem opening, with a single draw order for the whole action.
    clip.drawOrder=farArmBehindCoat(slots);
}
function farArmBehindCoat(slots, armSlots=['cast-hand','cast-fingers']) {
    const order=slots.map(s=>s.name), coatIndex=order.indexOf('coat');
    return [{time:0,offsets:armSlots.map((slot,i)=>({
        slot,offset:coatIndex+i-order.indexOf(slot),
    }))}];
}
module.exports={legs,kneel,groundRig,skinProfiles,farArmBehindCoat,toePivot,toePad,toeContact,kneeContact,contact,duration};
