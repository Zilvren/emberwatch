const density = 2;

function raised(ctx, outline, draw) {
  ctx.save();
  ctx.fillStyle = '#061422';
  ctx.shadowColor = '#020c19e6';
  ctx.shadowOffsetY = 9 * density;
  ctx.shadowBlur = 17 * density;
  ctx.fill(outline);
  ctx.shadowBlur = 5 * density;
  ctx.shadowOffsetY = 3 * density;
  ctx.fill(outline);
  ctx.shadowColor = 'transparent';
  ctx.clip(outline);
  draw();
  ctx.restore();
}

// Alternating the weave keeps its highlights continuous at each tile boundary.
function strip(ctx, art, x, y, w, h, left, right, weave) {
  const span = (w - left - right) / 3;
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.translate(left + (i === 1 ? 2 : i) * span, 0);
    if (i === 1) ctx.scale(-1, 1);
    ctx.drawImage(art, weave, y, span, h, 0, 0, span, h);
    ctx.restore();
  }
  ctx.drawImage(art, x, y, left, h, 0, 0, left, h);
  ctx.drawImage(art, x + w - right, y, right, h, w - right, 0, right, h);
}

// The approved board is a texture source only. Sample the frame, unused fabric,
// ornaments and end caps separately, leaving the meadow and all captions out.
export function drawPanel(ctx, art) {
  const frame = new Path2D('M0 0 H560 V700 Q560 716 544 716 H16 Q0 716 0 700 Z');
  raised(ctx, frame, () => {
    ctx.drawImage(art, 552, 368, 560, 246, 0, 0, 560, 246);
    ctx.drawImage(art, 552, 114, 560, 9, 0, 0, 560, 9);
    ctx.drawImage(art, 552, 360, 560, 470, 0, 246, 560, 470);
    ctx.save();
    ctx.clip(new Path2D('M98 57 L145 54 L151 59 L145 65 L98 62 Z M412 59 L418 54 L463 57 V62 L418 65 Z'));
    for (const x of [645, 957]) ctx.drawImage(art, x, 161, 70, 27, x - 552, 47, 70, 27);
    ctx.restore();
  });
}

export function drawRow(ctx, art) {
  const bar = new Path2D('M17 0 H490 L508 16 V64 L490 82 H18 L0 64 V16 Z');
  raised(ctx, bar, () => {
    strip(ctx, art, 578, 235, 508, 82, 128, 50, 824);
  });
}

export function drawNext(ctx, art) {
  const badge = new Path2D('M24 0 H191 L214 32 L191 64 H24 L0 32 Z');
  raised(ctx, badge, () => {
    strip(ctx, art, 1414, 831, 214, 64, 62, 65, 1447);
  });
}
