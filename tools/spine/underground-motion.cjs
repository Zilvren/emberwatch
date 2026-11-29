// Native Spine timings in seconds. Rotations are offsets from each painted setup pose.
// Six strike keys follow the existing bestiary's anticipation, contact, hold and return.
module.exports = {
    'orthros-hound': {
        weight:'chest', cycle:2.46, breath:.9, idle:{'high-neck':[1.3,.12],'high-head':[-1.8,0],'low-neck':[-1.2,.32],'low-head':[1.7,.4],tail:[3.4,-.16]},
        ready:.72, readyRot:{chest:-3,'high-neck':-5,'low-neck':-8,'low-head':-5,'near-fore':4,tail:9},
        attack:.86, contact:.43, recoil:.33, drop:4, travel:[-22,1],
        strike:{chest:4,'low-neck':8,'low-head':6,'near-fore':-7,'near-hind':6,tail:-7},
        attackAngles:{'high-head':[0,-5,6,2,-2,0],'high-neck':[0,-4,3,-3,-4,0]},
        hurt:{chest:-5,'high-neck':-8,'low-neck':-6,'low-head':-5,tail:9},
        fall:{chest:10,'low-neck':14,'high-neck':18,'high-head':11,'near-fore':-12,'near-hind':10,tail:-13}, sink:34, rest:1.12,
    },
    'gilded-hind': {
        weight:'flank',cycle:2.82,breath:.6,idle:{neck:[1.3,.16],head:[-1.5,.08],antlers:[.6,-.06],'far-fore':[1.1,.24],tail:[2.4,.32]},
        ready:.85,readyRot:{flank:2,neck:7,head:10,antlers:2,'far-fore':8,'near-hind':-4},
        attack:1.02,contact:.54,recoil:.37,drop:3,travel:[-20,-8],
        strike:{flank:5,neck:13,head:13,antlers:2,'near-fore':-7,'far-fore':9,'near-hind':8,tail:-7},
        hurt:{flank:-3,neck:-8,head:-12,tail:8,'far-fore':-6},
        fall:{flank:8,neck:19,head:16,'near-fore':-16,'far-fore':14,'near-hind':19,'far-hind':-10},sink:47,rest:1.24,
    },
    'flint-boar': {
        weight:'barrel',cycle:2.10,breath:.8,idle:{head:[1.9,.1],ear:[3.2,-.15],ridge:[.65,.20],tail:[2.4,-.20]},
        ready:.87,readyRot:{barrel:3,head:9,ear:-6,'near-fore':-4,'near-hind':7,ridge:-2},
        attack:.94,contact:.51,recoil:.38,drop:4,travel:[-26,4],
        strike:{barrel:2,head:-10,'near-fore':-5,'far-fore':8,'near-hind':9,tail:-8},
        attackAngles:{head:[0,6,12,-10,-8,0],ear:[0,-2,-5,6,3,0],ridge:[0,-2,-3,2,1,0]},
        hurt:{barrel:-3,head:-6,ear:8,ridge:-3},fall:{barrel:8,head:12,'near-fore':-14,'near-hind':12,ridge:3,tail:10},sink:26,rest:1.14,
    },
    'well-scorpion': {
        weight:'thorax',cycle:2.78,breath:.3,idle:{'tail-base':[1.4,0],'tail-bend':[-1.5,.19],'tail-crown':[1.5,.29],sting:[2.2,.38],'near-arm':[.9,.17]},
        ready:.92,readyRot:{'tail-base':-4,'tail-bend':-9,'tail-crown':-10,sting:-9,'near-claw':-3},
        attack:.92,contact:.47,recoil:.33,drop:1,
        strike:{'tail-base':7,'tail-bend':13,'tail-crown':12,sting:11,'near-arm':-4,'far-arm':3},
        attackAngles:{'tail-crown':[0,-4,-11,12,10,0],sting:[0,1,-9,11,15,0]},
        hurt:{thorax:-3,'tail-bend':-8,sting:-10,'near-arm':8,'far-arm':-6},
        fall:{thorax:4,'tail-base':13,'tail-bend':22,'tail-crown':18,sting:12,'near-arm':10,'front-legs':-12},sink:15,rest:1.21,
    },
    'bag-of-winds': windbagClips,
    'spindle-weaver': {
        weight:'carapace',cycle:2.34,breath:.4,idle:{spindle:[1.2,.2],'near-front':[1.7,.05],'near-hook':[-2,-.12],'outer-front':[-1,.34],fangs:[1.4,-.23]},
        ready:.66,readyRot:{'near-front':-9,'near-hook':-8,'outer-front':-5,spindle:4,fangs:-3},
        attack:.74,contact:.35,recoil:.29,drop:2,
        strike:{'near-front':-16,'near-hook':-11,'outer-front':-6,spindle:-3,fangs:4},
        attackAngles:{'near-front':[0,-3,1,-16,-12,0],'near-hook':[0,-4,-2,-11,-6,0]},
        hurt:{carapace:-4,spindle:6,'outer-front':-9,'near-hook':-11},
        fall:{carapace:8,spindle:11,'near-front':-15,'outer-front':13,'near-back':-12,'near-middle':-10,'far-back':12},sink:28,rest:1.04,
    },
    'bellwing-bat': {
        weight:'body',cycle:1.32,breath:3.8,idle:{'near-wing':[5,0],'wing-fingers':[3.8,-.1],'far-wing':[-5.4,0],'far-membrane':[-2.8,-.1],'near-ear':[1.5,.14],feet:[2,.12]},
        ready:.58,readyRot:{'near-wing':13,'wing-fingers':8,'far-wing':-12,muzzle:-5,feet:5},
        attack:.76,contact:.36,recoil:.30,drop:0,travel:[-17,-17],
        strike:{body:9,muzzle:7,'near-wing':-18,'wing-fingers':-10,'far-wing':14,'far-membrane':8,'near-ear':-7,feet:10},
        hurt:{body:-5,muzzle:-7,'near-wing':13,'far-wing':-12,'near-ear':8},
        fall:{body:14,'near-wing':-30,'wing-fingers':-17,'far-wing':23,'far-membrane':12,'near-ear':8},sink:68,rest:1.07,
    },
    'vault-tortoise': {
        weight:'belly',cycle:3.2,breath:.35,idle:{neck:[.9,.04],head:[1.4,.12],tail:[1.5,-.27],dome:[.35,.22]},
        ready:1.02,readyRot:{neck:-5,head:-7,'near-front':-4,dome:-1.3},
        attack:1.19,contact:.65,recoil:.43,drop:1.7,
        strike:{neck:9,head:7,dome:-1},
        attackAngles:{neck:[0,-4,-8,9,8,0],head:[0,-1,-5,7,6,0]},
        attackTranslations:{neck:[[0,0],[7,1],[11,2],[-12,1],[-8,1],[0,0]]},
        hurt:{belly:-1.6,head:-7,neck:-4,'near-front':-5},fall:{belly:4,dome:3,neck:12,head:11,'near-front':-12,'near-back':10},sink:18,rest:1.43,
    },
    'bronze-tripod': {
        weight:'bowl',cycle:2.72,breath:.4,idle:{'left-handle':[2.4,.1],'right-handle':[-2.2,.26],'front-thigh':[.7,.07],rim:[.35,0]},
        ready:.98,readyRot:{bowl:-3,'front-thigh':-9,'front-shin':-14,'front-shoe':-7,'rear-thigh':3,'left-handle':8},
        attack:1.14,contact:.61,recoil:.38,drop:2,
        strike:{'right-handle':6},
        attackAngles:{'front-thigh':[0,-10,-18,48,47,0],'front-shin':[0,-14,-23,-24,-24,0],
            'front-shoe':[0,-5,-7,8,8,0],'left-handle':[0,3,5,-9,6,0]},
        hurt:{bowl:-4,'left-handle':11,'right-handle':-9,'front-shin':-6},
        fall:{bowl:9,'front-thigh':-16,'front-shin':-18,'rear-thigh':12,'rear-shin':15,'far-thigh':-10,'left-handle':14},sink:36,rest:1.28,
    },
    'ember-newt': {
        weight:'body',cycle:2.58,breath:.38,idle:{neck:[1.2,.1],head:[-1.1,.05],'tail-base':[2.3,.19],'tail-tip':[4.1,-.12],'fore-toes':[1.3,.32]},
        ready:.68,readyRot:{body:-2,neck:-4,head:-5,'tail-base':-6,'tail-tip':-11,'near-hind':5},
        attack:.79,contact:.39,recoil:.31,drop:2,
        strike:{neck:2,head:3,'tail-base':-10,'tail-tip':-20},
        attackAngles:{'tail-base':[0,6,12,-10,-7,0],'tail-tip':[0,1,9,-20,-13,0]},hurt:{body:-3,neck:-5,head:-7,'tail-tip':-12,'fore-toes':7},
        fall:{body:6,head:10,'near-fore':-8,'near-hind':9,'tail-base':7,'tail-tip':-16},sink:16,rest:1.05,
    },
};

function windbagClips({ idle, movement }) {
    // The belly expands under the tie. Counter-scale the gathered throat so the binding stays tight.
    const pressure = shapes => ({
        belly: shapes,
        gather: shapes.map(([x,y]) => {
            const inverse = 1 / Math.sqrt(x*y);
            return [inverse,inverse];
        }),
    });
    const resting = idle(2.64,1,{
        gather:[.9,.08], 'near-lip':[-1.7,-.1], 'long-cord':[3.7,-.16], 'long-knot':[2.2,-.28],
        'short-cord':[-2.1,.21], 'short-knot':[-1.8,.11],
    }, {belly:[[0],[1.63]]}, {belly:[[.017],[.022]],gather:[[-.015],[-.019]]});
    const prepare = movement([0,.16,.37,.56,.72,.88], {
        belly:[0,-1,-4,-5,-4,0], gather:[0,1,3,4,2,0], 'near-lip':[0,-2,-5,-6,-3,0],
        'long-cord':[0,-3,6,10,4,0], 'short-cord':[0,2,-3,-6,-2,0],
    }, {belly:[[0,0],[1,3],[4,10],[6,16],[4,11],[0,0]]},
        pressure([[1,1],[1.04,1.02],[1.15,1.09],[1.22,1.14],[1.15,1.09],[1,1]]));

    // Pressure gathers at the back, then breaks against the wall facing the player.
    // The tied mouth and the bottom fold stay planted. The cord ends catch up after the pulse.
    const contact = .42;
    const times = [0,.14,.27,.32,contact,.49,.61,.72,.84];
    const attack = movement(times, {
        'near-lip': [0,0,-1,-1,2,1,-.5,0,0],
        'long-cord': [0,-2,-5,-6,11,18,-5,2,0],
        'long-knot': [0,0,-1,-3,1,9,-4,1,0],
        'short-cord': [0,-1,-3,-4,7,10,-3,1,0],
        'short-knot': [0,0,-1,-2,1,5,-2,1,0],
    }, {
        'rear-wall': [[0,0],[13,4],[30,9],[32,9],[-7,-1],[-6,-1],[4,1],[-1,0],[0,0]],
        'front-wall': [[0,0],[3,0],[8,-2],[6,-1],[-38,5],[-35,5],[3,-1],[-2,0],[0,0]],
    });
    attack.events=[{time:contact,name:'impact'}];

    const hurt = movement([0,.08,.17,.27,.40], {
        belly:[0,-9,-5,2,0],gather:[0,4,3,-1,0],'long-cord':[0,10,14,-5,0],'short-cord':[0,5,8,-3,0],
    }, {belly:[[0,0],[9,11.5],[6,3],[-1,1],[0,0]]},pressure([[1,1],[.91,1.08],[1.05,.95],[1.02,.98],[1,1]]));
    const death = movement([0,.17,.42,.70,1.02,1.26], {
        belly:[0,3,-6,-10,-13,-13],gather:[0,-3,-9,-17,-21,-21],'near-lip':[0,2,-6,-10,-12,-12],
        'long-cord':[0,-6,-8,2,30,30],'short-cord':[0,-3,-9,-15,-29,-29],
    }, {belly:[[0,0],[1,9],[2,-6],[4,-21],[5,-32],[5,-32]]},
        {belly:[[1,1],[1.06,1.04],[1.11,.80],[1.18,.56],[1.18,.35],[1.18,.35]],
            gather:[[1,1],[.97,.97],[.97,1.08],[.94,1.20],[.94,1.27],[.94,1.27]]});
    return {contact,animations:{idle:resting,prepare,attack,hurt,death}};
}
