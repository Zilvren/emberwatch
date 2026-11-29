// Times are seconds; each bone channel is relative to the illustrated setup pose.
const turn = (...keys) => keys.map(([time, angle]) => ({ time, angle }));
const move = (...keys) => keys.map(([time, x, y]) => ({ time, x, y }));
const cardTimings = {
    attack: { duration: .66, contact: .42 },
    prepare: { duration: .58, contact: .28 },
};
const defeatDuration = .78;
// Adjacent pieces share the same cut in card UV space.
const middle = [.48,.51], topCut = [.64,0], rightCut = [1,.35], bottomCut = [.32,1], leftCut = [0,.67];
const topTear = [.51,.26], rightTear = [.73,.47], bottomTear = [.44,.77], leftTear = [.24,.53];
const paperFragments = [
    { name: 'paper-chip-left', uv: [[0,0],topCut,topTear,middle,leftTear,leftCut], drift: [-6,4], turn: -19 },
    { name: 'paper-chip-high', uv: [topCut,[1,0],rightCut,rightTear,middle,topTear], drift: [4,7], turn: 24 },
    { name: 'paper-chip-right', uv: [middle,rightTear,rightCut,[1,1],bottomCut,bottomTear], drift: [7,-3], turn: -22 },
    { name: 'paper-chip-low', uv: [leftCut,leftTear,middle,bottomTear,bottomCut,[0,1]], drift: [-4,-6], turn: 18 },
];

function phrase(times, angles) {
    return { rotate: turn(...angles.map((angle, index) => [times[index], angle])) };
}

// Each part relaxes once. Hold the silhouette after the last cloth movement.
function standingDefeat() {
    const ease = { curve: .30, c2: 0, c3: .58, c4: 1 };
    const lower = (start, end, angle) => ({ rotate: [
        { time: start, angle: 0, ...ease }, { time: end, angle },
    ] });
    const sink = (start, end, x, y) => [
        { time: start, x: 0, y: 0, ...ease }, { time: end, x, y },
    ];
    return {
        bones: {
            Hips: { translate: sink(.05, .43, -1.8, -7) },
            Chest: { ...lower(.06, .46, -6.5), translate: sink(.07, .45, .6, -3.2) },
            Head: lower(.13, .59, -13.5),
            // The near right arm hangs under the shoulder as the torso bows.
            RestArm: lower(.09, .46, 6),
            RestElbow: lower(.19, .51, 1.5),
            // The elbow lowers the casting arm along the far thigh. The
            // wrist stays nearly neutral while the palm mesh uncurls.
            CastArm: lower(.06, .47, -23),
            CastElbow: lower(.11, .60, -94),
            Wrist: lower(.17, .62, -5),
            CardHover: { translate: sink(.03, .22, 0, -6) },
            CloakFront: lower(.11, .51, 2.6),
            CloakFold: lower(.16, .57, 2),
            CloakBackMid: lower(.24, .63, -.9),
            CoatHem: lower(.17, .47, -.6),
            CloakHem: { rotate: [
                { time: .26, angle: 0, ...ease }, { time: .54, angle: -1.9, ...ease },
                { time: .69, angle: -.9 }, { time: defeatDuration, angle: -.9 },
            ] },
        },
        slots: {
            card: {
                color: [{ time: .03, color: 'ffffffff', ...ease }, { time: .22, color: 'ffffff00' }],
                attachment: [{ time: .22, name: null }],
            },
        },
    };
}

function crushCard({ contact }) {
    const bones = {};
    const separate = contact + .065, fade = contact + .18;
    const slots = { card: { attachment: [{ time: 0, name: 'card' }, { time: contact, name: null }] } };
    for (const { name, drift: [x,y], turn: spin } of paperFragments) {
        bones[name] = {
            translate: move([contact,0,0],[separate,x*.75,y*.75],[fade,x,y-2]),
            rotate: turn([contact,0],[fade,spin]),
            scale: move([contact,1,1],[separate,.80,.80],[fade,.23,.23]),
        };
        slots[name] = {
            attachment: [{ time: contact, name }, { time: fade, name: null }],
            color: [{ time: contact, color: 'ffffffff' }, { time: separate, color: 'fffffff4' }, { time: fade, color: 'ffffff00' }],
        };
    }
    return {
        bones, slots,
        transform: { CardFollowsPalm: [{ time:0, rotateMix:0, translateMix:0, scaleMix:0, shearMix:0 }] },
        events: [{ time: contact, name: 'impact' }],
    };
}

function motions() {
    const breath = [0, .55, 1.25, 1.85, 2.5];
    const cast = [0, .11, .23, .34, .42, .51, .6, .66];
    const guard = [0, .09, .20, .28, .58];
    const recoil = [0, .055, .145, .245, .38];
    const attackPaper = crushCard(cardTimings.attack);
    const guardPaper = crushCard(cardTimings.prepare);
    const relaxed = { translate: move([0,0,0]), rotate: turn([0,0]) };
    const openPalm = {
        GripThumb: relaxed,
        GripFingers: { ...relaxed, scale: move([0,1,1]) },
        PaperFoldLeft: relaxed,
        PaperFoldRight: relaxed,
    };
    return {
        idle: {
            bones: {
                ...openPalm,
                Hips: { translate: move([0,0,0],[.55,-.5,-.75],[1.25,0,1.25],[1.85,.45,.5],[2.5,0,0]) },
                Chest: phrase(breath, [0,.6,-1.1,-.4,0]),
                Head: phrase(breath, [0,-.8,1.55,.8,0]),
                CloakFront: phrase(breath, [0,.45,-.65,-.4,0]),
                CloakFold: phrase(breath, [0,-.7,1.3,.55,0]),
                CloakBackMid: phrase([0,.72,1.49,2.02,2.5], [0,-1.2,1.4,.8,0]),
                CloakHem: phrase([0,.88,1.66,2.18,2.5], [0,-1.4,2.1,1.2,0]),
                CastArm: phrase(breath, [0,1.2,-1.4,-.35,0]),
                CastElbow: phrase(breath, [0,-1.8,2,1.2,0]),
                Wrist: phrase(breath, [0,2.8,-2.4,-1.2,0]),
                CardHover: {
                    ...phrase(breath, [0,3,5,-2,0]),
                    translate: move([0,0,0],[.55,-.8,2.8],[1.25,.4,4],[1.85,.8,-1],[2.5,0,0]),
                    scale: move([0,1,1]),
                },
                CoatHem: phrase(breath, [0,.65,-1,-.4,0]),
            },
        },
        attack: {
            ...attackPaper,
            bones: {
                ...attackPaper.bones,
                Hips: { translate: move([0,0,0],[.11,-1,-1],[.23,-2,-3],[.34,-3,-4],[.42,2,-5],[.51,1,-2],[.6,0,-.5],[.66,0,0]) },
                Chest: phrase(cast, [0,1,3,5,-5,-2,0,0]),
                Head: phrase(cast, [0,-1,-4,-7,-2,0,1,0]),
                CastArm: phrase(cast, [0,1,-6,-12,-17,-10,-2,0]),
                CastElbow: phrase(cast, [0,2,12,20,24,13,4,0]),
                Wrist: phrase(cast, [0,-3,4,7,12,6,-1,0]),
                RestArm: phrase(cast, [0,1,3,5,-3,-2,0,0]),
                CloakFront: phrase(cast, [0,.4,1,2,-1.5,-2,.5,0]),
                CloakFold: phrase(cast, [0,-.4,-.6,-1,1,2,.7,0]),
                CoatHem: phrase(cast, [0,-.4,-1,-2,1,.5,0,0]),
                CloakBackMid: phrase(cast, [0,.5,.7,1.2,-1.5,-2.5,-.5,0]),
                CloakHem: phrase(cast, [0,.3,.5,.8,.4,-1,-.7,0]),
            },
        },
        prepare: {
            ...guardPaper,
            bones: {
                ...guardPaper.bones,
                Hips: { translate: move([0,0,0],[.09,-1,-2],[.20,-3,-4],[.28,-4,-5],[.58,0,0]) },
                Chest: phrase(guard, [0,1,2.5,4,0]), Head: phrase(guard,[0,-1,-4,-5,0]),
                CloakFront: phrase(guard,[0,-.7,-1.5,-2,0]), CloakFold: phrase(guard,[0,.8,1.4,2,0]),
                CastArm: phrase(guard,[0,-3,-9,-14,0]), CastElbow: phrase(guard,[0,5,17,24,0]),
                Wrist: phrase(guard,[0,2,7,13,0]), CloakBackMid: phrase(guard,[0,.5,1.5,2.5,0]),
                CloakHem: phrase(guard,[0,0,1.5,3,0]),
            },
        },
        hurt: {
            bones: {
                ...openPalm,
                CardHover: { ...relaxed, scale: move([0,1,1]) },
                Hips: { translate: move([0,0,0],[.055,-14,-9],[.145,-9,-8],[.245,1,-2],[.38,0,0]) },
                Chest: phrase(recoil,[0,8,5,-1.5,0]), Head: phrase(recoil,[0,5,-3,1,0]),
                RestArm: phrase(recoil,[0,-4,-2.5,.7,0]),
                CastArm: phrase(recoil,[0,-13,-9,3,0]), CastElbow: phrase(recoil,[0,15,9,-3,0]),
                CloakFront: phrase(recoil,[0,-3.5,-6,2,0]), CloakFold: phrase(recoil,[0,3,5,-1,0]),
                CloakBackMid: phrase(recoil,[0,3,6,-2,0]), CloakHem: phrase(recoil,[0,-2,2,3,0]),
            },
        },
    };
}
module.exports = { motions, cardTimings, paperFragments, standingDefeat, defeatDuration };
