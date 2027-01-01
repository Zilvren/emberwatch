import { clamp, ease, mix, surface } from '../stage.js';

// All times are relative to the click. No stage, camera, or loot state lives
// in this clip. Another pose can supply its own sheet and hinge measurements.
// The selected upright pose is at 0.65s on the original lift curve.
// Play the last 0.10s at decreasing speed, arriving with zero velocity.
const brake = .55, upright = .65;
export const duration = upright + (upright - brake);
export const reducedDuration = .35;
function motion(t, reduced) {
  const u = clamp((t - brake) / (duration - brake));
  const frame = reduced ? upright * ease(0, reducedDuration, t)
    : t <= brake ? t : mix(brake, upright, u * (2 - u));
  const elapsed = Math.max(0, frame - brake);
  const clock = frame - .5 * elapsed + .02 * (1 - Math.exp(-elapsed / .04));
  return {
    press: reduced ? 0 : ease(0, .11, t) - ease(.11, .29, t),
    unlatch: reduced ? 0 : ease(.07, .2, t) - ease(.2, .41, t),
    turn: ease(.17, .72, clock),
    flex: ease(.55, 1, clock)
  };
}

export function travelBag(stage, parent, sheet, pose) {
  const root = stage.group(parent, 'TravelBag');
  const [ox, oy] = pose.origin;
  const [hx, hy] = pose.hinge;
  const [dx, dy] = pose.closedOffset;
  const [mx, my] = pose.mouth;
  function place(name, rect, offsetX, offsetY, draw) {
    const [x, y, w, h] = rect;
    const image = surface(w, h, ctx => {
      ctx.drawImage(sheet, x, y, w, h, 0, 0, w, h);
      draw?.(ctx, w, h);
    });
    const layer = stage.sprite(root, name, image);
    layer.node.setPosition(x + w / 2 + offsetX - ox, oy - y - h / 2 - offsetY);
    return { ...layer, image };
  }

  const backing = place('SewnBacking', pose.lid, dx, dy);
  const body = place('Body', pose.body, 0, 0);
  const under = place('LidShade', pose.body, 0, 0, (ctx, w, h) => {
    ctx.globalCompositeOperation = 'source-in';
    ctx.translate(mx - pose.body[0] - 12, my - pose.body[1] + 85);
    ctx.rotate(Math.atan(pose.slope));
    ctx.scale(1, .38);
    const shade = ctx.createRadialGradient(0, 0, 80, 0, 0, 355);
    shade.addColorStop(0, '#090e19');
    shade.addColorStop(.67, '#0b111dd0');
    shade.addColorStop(1, '#101b2300');
    ctx.fillStyle = shade;
    ctx.fillRect(-w, -h * 3, w * 2, h * 6);
  });
  const flap = stage.sprite(root, 'LeatherLid', backing.image);
  flap.node.setPosition(backing.node.position);
  // Use the actual rim as the occluder instead of swapping the whole lid
  // behind the bag in a single frame.
  const rim = stage.sprite(root, 'MouthRim', body.image);
  rim.node.setPosition(body.node.position);
  stage.grid(rim, 1, 1, () => {}, point => {
    point.x = pose.rim[0] - pose.body[0] + point.u * pose.rim[2];
    point.y = pose.rim[1] - pose.body[1] + point.v * pose.rim[3];
  });
  const [cx, cy] = pose.clasp;
  const [left, startY] = pose.seamStart;
  const [tipX, tipY] = pose.returnTip;
  const right = pose.shoulder;
  const rear = pose.rearProjection;
  const rearSlope = (mx - cx - dx) / (cy + dy - my) * rear.travel;
  const span = tipX - right;
  function profile(points, x) {
    let k = 1;
    while (k < points.length - 1 && x > points[k][0]) k++;
    const [x0, y0] = points[k - 1], [x1, y1] = points[k];
    return mix(y0, y1, (x - x0) / (x1 - x0)) - pose.lid[1];
  }
  // This strip is underneath the bag. Its lower row is sewn to a straight
  // line all the way to the tip, even when the flap above it rolls over.
  stage.grid(backing, 48, 1, (point, out) => {
    out.y = point.attachedY;
    out.light = .61;
  }, point => {
    const ax = mix(left, tipX, point.u);
    const seam = mix(startY, tipY, point.u) - pose.lid[1];
    const taper = ease(left, left + 48, ax) * ease(tipX, right, ax);
    const edge = profile(pose.lip, ax) - pose.foldThickness * taper;
    point.x = ax - pose.lid[0];
    point.attachedY = mix(seam, edge, point.v);
    point.y = mix(seam, profile(pose.roll, ax), point.v);
  });
  function bindLid(point) {
    const ax = pose.lid[0] + point.x;
    const fold = profile(pose.roll, ax);
    const v = 1 - point.v;
    point.y = v <= .25 ? fold * v * 4 : mix(fold, pose.lid[3], (v - .25) / .75);
    const ay = point.y + pose.lid[1], depth = point.y - fold;
    point.depth = depth;
    point.behind = ax >= right;
    // Roll the arch back between its two ends. The downturned tip stays
    // against the shoulder strap, including before the flap goes edge-on.
    const side = (ax - right) / span;
    const tip = side + .21 * ease(tipY - 10, tipY + 25, ay);
    point.mobility = 1 - ease(.68, .96, tip);
    point.returnWeight = ease(-.4, .5, side);
    const flex = point.mobility * ease(tipY + 5, tipY - 58, ay);
    point.arch = Math.sin(Math.PI * clamp(side)) * span * flex;
    point.wrap = (tipX - ax) * ease(0, .8, side) * flex;
    const foldShadow = ease(-25, 0, depth) * (1 - ease(0, 85, depth));
    point.shade = .37 * ease(-20, 10, depth) + .27 * foldShadow;
    if (depth <= 0) return;

    // Only the free leather reaches the full projected arc. At the seam
    // both the turn and the sideways perspective correction decay to zero.
    const projection = ay + dy - hy - (ax + dx - hx) * pose.slope;
    point.free = ease(0, 125, depth);
    point.released = ease(0, 27, depth);
    point.sweep = pose.backSweep * ease(0, 95, depth);
    point.press = ease(right, right - 115, ax);
    point.arm = mix(.76 * depth, projection, point.free);
    point.curl = Math.sin(clamp(point.arm / 210) * Math.PI);
    point.side = (ax + dx - hx) * .125;
    point.corner = ease(.25, .065, point.u) * ease(0, 100, depth);
    point.buckle = clamp(1 - Math.hypot((ax - cx) / 75, (ay - cy - 18) / 55));
    const shoulder = ease(right - 75, right + 15, ax);
    const sag = 64 * ease(left, left - 96, ax) + 10 * ease(cx, right - 90, ax) + 46 * shoulder;
    point.drape = depth * (depth / 114 - 1.56) + sag * ease(0, 76, depth)
      + .44 * Math.max(0, left - ax) * ease(0, 26, depth);
    point.overhang = depth * depth / 285 + 26 * shoulder * ease(0, 92, depth);
    point.carryX = (.52 * point.overhang + .66 * point.sweep) * ease(right - 28, hx - dx, ax);
    point.carryY = 16 * ease(90, 0, Math.abs(ax - left)) * ease(20, 120, depth)
      + 16 * ease(left, left - 48, ax) * ease(0, 18, depth);
    point.crest = ease(14, 66, depth) * (1 - ease(77, 124, depth));
  }
  let sine = 0, across = 0, height = 1, inside = 0, pressDepth = 0;
  let catchLift = 0, catchLight = 0, tuck = 0, roll = 0, flex = 0, follow = 0;
  stage.grid(flap, 48, 24, (point, out) => {
    out.light = 1 - inside * point.shade;
    const mobile = point.mobility * (1 - point.returnWeight * roll);
    out.x += point.wrap * (.18 * roll + .38 * inside - .16 * flex);
    out.y -= point.arch * (.18 * roll + .4 * inside - .21 * flex);
    if (point.depth <= 0) {
      out.y -= mobile * point.depth * 1.2 * roll;
      return;
    }
    const { free, arm, buckle } = point;
    const slide = inside * free * (pose.openSlide ?? 0) + point.sweep * roll;
    const curl = point.curl * sine;
    const bend = point.corner * tuck;
    const reach = slide + arm * across - inside * free * point.side - flex * point.overhang;
    const lift = slide * pose.slope + arm * (height - 1) - 15 * curl + 26 * bend;
    const press = (pressDepth * free - .045 * catchLift * arm) * point.press;
    out.x += mobile * (reach + point.carryX * follow + 35 * bend + 4 * catchLift * buckle);
    out.y += mobile * (mix(lift, point.drape + reach * pose.slope - point.depth, flex)
      + point.carryY * follow - 23 * catchLift * buckle + press);
    if (follow > 0) {
      const weight = follow * mobile * point.released;
      const x = pose.lid[0] + dx + out.x, y = pose.lid[1] + dy + out.y;
      const rise = Math.max(0, hy - y + (x - hx) * pose.slope);
      out.x += weight * rearSlope * rise * ease(tipX + dx + rear.shoulder, mx, x);
      out.y += weight * rear.tuck * ease(hx + 35, left + dx, x);
      out.y += follow * point.mobility * point.returnWeight * Math.min(point.depth, 16);
    }
    out.light *= (1 - .2 * curl) * (1 + catchLight * buckle) * (1 - .23 * inside * buckle);
    out.light *= 1 + .42 * point.crest * flex;
  }, bindLid);

  function sample(seconds, hover = 0, reduced = false, glint = 0) {
    const { press, unlatch, turn, flex: curvature } = motion(seconds, reduced);
    flex = curvature;
    const angle = 2.12 * turn + .56 * flex;
    const cosine = Math.cos(angle);
    sine = Math.sin(angle);
    inside = ease(.55, 1.85, angle);
    roll = ease(0, .54, turn);
    follow = ease(.05, .94, flex);
    tuck = ease(.1, .38, turn) * (1 - ease(.38, .76, turn));
    pressDepth = 10 * press;
    height = cosine - pose.foreshortening * sine;
    across = pose.reach * (1 - cosine) + .05 * sine;
    catchLift = unlatch;
    catchLight = .78 * unlatch + .39 * hover + .42 * glint;
    const brightness = 1 + .048 * hover;
    backing.tint(234, 234, 247, ease(.92, 1, inside));
    body.tint(226 * brightness, 239 * brightness, 253);
    rim.tint(226 * brightness, 239 * brightness, 253, ease(.44, .62, turn));
    flap.tint(234 * brightness, 234 * brightness, 247);
    under.tint(255, 255, 255, .66 * (1 - ease(.06, .46, turn)));
  }
  sample(0);
  return {
    root, sample,
    hit: [pose.hitBounds[0] - ox, pose.hitBounds[1] - oy, ...pose.hitBounds.slice(2)]
  };
}
