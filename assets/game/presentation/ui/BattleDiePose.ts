import { Quat, Vec3 } from 'cc';
import { rollSettleAt, rollStillAt } from './MagicianReadoutModel';

// The same regular tetrahedron and local face axes as the raised gold R3 master.
// A face has side 2 and its plane is 1 / sqrt(6) from the centre of the die.
const h = 1 / Math.sqrt(3);
const radius = 1 / Math.sqrt(6);
const points = [
    new Vec3(0, 2 * h, radius),
    new Vec3(-1, -h, radius),
    new Vec3(1, -h, radius),
    new Vec3(0, 0, -3 * radius),
];
const turns = [
    [0, 1, 2],
    [0, 2, 3],
    [0, 3, 1],
    [1, 3, 2],
];
const difference = (a: Vec3, b: Vec3) => Vec3.subtract(new Vec3(), a, b);
const cross = (a: Vec3, b: Vec3) => Vec3.cross(new Vec3(), a, b).normalize();
const rotate = (v: Vec3, q: Quat) => Vec3.transformQuat(new Vec3(), v, q);
const product = (a: Quat, b: Quat) => Quat.multiply(new Quat(), a, b);
const spin = (axis: Vec3, angle: number) => Quat.fromAxisAngle(new Quat(), axis, angle);

// Sample the four R3 corner patches once. Their projected hull fills the seams
// between the printed planes while the solid is turned by hand.
const shell: Vec3[] = [];
for (const vertex of points) {
    const rays = points.filter((p) => p !== vertex).map((p) => difference(p, vertex));
    const patch = [vertex.clone().multiplyScalar(13 / 15)];
    for (let i = 0; i < 3; i++) {
        const a = rays[i],
            b = rays[(i + 1) % 3];
        for (let k = 0; k < 4; k++) {
            const u = k / 4,
                v = 1 - u,
                w = 0.2 / (u * u + u * v + v * v);
            patch.push(
                vertex
                    .clone()
                    .add(a.clone().multiplyScalar(w * u * u))
                    .add(b.clone().multiplyScalar(w * v * v))
            );
        }
    }
    shell.push(...patch);
}

export function outline(orientation: Quat) {
    const cloud = shell.map((p) => rotate(p, orientation)).sort((a, b) => a.x - b.x || a.y - b.y);
    const half = (ordered: Vec3[]) => {
        const path: Vec3[] = [];
        for (const p of ordered) {
            while (path.length >= 2) {
                const a = path[path.length - 2],
                    b = path[path.length - 1];
                if ((b.x - a.x) * (p.y - a.y) > (b.y - a.y) * (p.x - a.x)) break;
                path.pop();
            }
            path.push(p);
        }
        path.pop();
        return path;
    };
    return half(cloud).concat(half(cloud.reverse()));
}
const deg = Math.PI / 180;
const resting = product(
    spin(new Vec3(0, 0, 1), 14 * deg),
    product(spin(new Vec3(1, 0, 0), -29.33 * deg), spin(new Vec3(0, 1, 0), -25.77 * deg))
);
const flat = new Quat();
const faces = turns.map((ids) => {
    const [a, b, c] = ids.map((i) => points[i]);
    const normal = cross(difference(b, a), difference(c, a));
    const right = difference(c, b).normalize();
    const basis = Quat.fromAxes(new Quat(), right, cross(normal, right), normal);
    const inverse = Quat.invert(new Quat(), basis);
    return {
        normal,
        basis,
        centre: normal.clone().multiplyScalar(radius),
        rest: product(resting, inverse),
        open: product(flat, inverse),
    };
});

export function facePose(face: number, open = false): Quat {
    return open ? faces[face].open : faces[face].rest;
}

/** Align the already shaded face with the rotating front plane. Its centre
 * sits above the die origin, so applying only the angle would double the mark. */
export function landingPose(orientation: Quat, face: number) {
    const rest = faces[face].rest;
    const rotation = product(orientation, Quat.invert(new Quat(), rest));
    const centre = rotate(faces[face].centre, rest);
    const at = rotate(new Vec3(0, 0, centre.z), rotation);
    return { rotation, at };
}

export function dragPose(start: Quat, x: number, y: number): Quat {
    const delta = new Vec3(-y, x, 0.09 * x);
    if (delta.lengthSqr() === 0) return start;
    return product(spin(delta.normalize(), Math.hypot(x, y) * 3.04), start);
}

export function facing(pose: Quat, exclude = -1): number {
    let best = -Infinity,
        selected = 0;
    faces.forEach(({ normal }, i) => {
        const z = rotate(normal, pose).z;
        if (i !== exclude && z > best) {
            best = z;
            selected = i;
        }
    });
    return selected;
}

// Order neighbours in the plane of the active face. The third face folds
// with the right panel and then opens on its own crease, making a four-link strip.
const strips = faces.map((face, centre) => {
    const neighbours = faces
        .map((other, i) => ({ i, x: rotate(other.normal, face.open).x }))
        .filter((item) => item.i !== centre)
        .sort((a, b) => a.x - b.x);
    return { left: neighbours[0].i, tail: neighbours[1].i, right: neighbours[2].i };
});

function phase(t: number, start: number, end: number) {
    const x = Math.max(0, Math.min(1, (t - start) / (end - start)));
    return x * x * (3 - 2 * x);
}

export function panelPose(i: number, centre: number, orientation: Quat, amount: number) {
    const face = faces[i],
        strip = strips[centre];
    let at = face.centre.clone(),
        rotation = face.basis;
    function crease(from: number, to: number, fraction: number) {
        if (!fraction) return;
        const a = faces[from].normal,
            b = faces[to].normal;
        const hinge = spin(cross(a, b), fraction * Math.acos(-1 / 3));
        const edge = Vec3.add(new Vec3(), a, b).multiplyScalar(1.5 * radius);
        at = rotate(difference(at, edge), hinge).add(edge);
        rotation = product(hinge, rotation);
    }
    if (i === strip.left) crease(i, centre, phase(amount, 0.12, 0.58));
    if (i === strip.tail) crease(i, strip.right, phase(amount, 0.47, 1));
    if (i === strip.right || i === strip.tail)
        crease(strip.right, centre, phase(amount, 0.24, 0.73));
    const q = product(orientation, rotation);
    const normal = rotate(new Vec3(0, 0, 1), q);
    const offset = rotate(at, orientation);
    const align = phase(amount, 0.4, 1);
    offset.x = (offset.x - 0.5 * align) * (1 + 0.035 * align);
    offset.y = (offset.y - 0.5 * h * align) * (1 + 0.035 * align);
    return { q, at: offset, normal };
}

// A short wind-up, a free spin, two diminishing bounces, then a readable hold.
// Only the angle and height are animated. The face comes from the combat event.
export function rollingPose(start: Quat, index: number, t: number, sign: number) {
    const air = Math.max(0, Math.min(1, (t - 0.11) / 0.62));
    const flight = (a: number, b: number) => {
        const k = Math.max(0, Math.min(1, (air - a) / (b - a)));
        return 4 * k * (1 - k);
    };
    const height = 0.72 * flight(0, 0.56) + 0.2 * flight(0.56, 0.85) + 0.055 * flight(0.85, 1);
    const spinT = 1 - (1 - air) ** 1.52;
    const wind = -0.38 * Math.sin(Math.PI * phase(t, 0, 0.14));
    const settle = phase(t, rollSettleAt, rollStillAt);
    const bounce = 0.13 * Math.sin(settle * 2 * Math.PI) * (1 - settle);
    const angle = (wind + spinT * 4 * Math.PI + bounce) * sign;
    const axis = new Vec3(0.81, 0.53 * sign, 0.31).normalize();
    const base = Quat.slerp(new Quat(), start, facePose(index), phase(air, 0.03, 0.99));
    const rot = product(spin(axis, angle), base);
    const tilt = 0.45 * Math.sin(air * Math.PI * 2) * (1 - air);
    return {
        rotation: product(spin(new Vec3(0, 1, 0), tilt), rot),
        lift: height / 0.72,
    };
}
