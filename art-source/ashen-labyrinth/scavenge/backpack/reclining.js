// Coordinates are measured on the transparent parts sheet. The local origin is
// the centre of the closed pose, not a point in any particular background.
export const reclining = {
  image: new URL('./旅行背包-仰倒.png', import.meta.url),
  origin: [790, 666],
  body: [140, 330, 1300, 690],
  rim: [620, 330, 590, 235],
  lid: [500, 8, 620, 285],
  closedOffset: [69, 302],
  // The stitching is straight. The lip in front of it is not.
  seamStart: [615, 61],
  returnTip: [1095, 176],
  shoulder: 990,
  roll: [[500, 64], [615, 61], [660, 51], [716, 48], [780, 53],
    [810, 58], [870, 75], [930, 89], [990, 104], [1024, 116], [1120, 130]],
  lip: [[500, 90], [615, 58], [660, 49], [720, 45], [780, 50],
    [820, 58], [880, 75], [940, 88], [1000, 104], [1020, 113],
    [1040, 128], [1060, 135], [1080, 144], [1095, 167], [1120, 200]],
  foldThickness: 7,
  backSweep: 46,
  rearProjection: { travel: .91, tuck: 38, shoulder: 60 },
  hinge: [895, 392],
  slope: 0.19,
  openSlide: 28,
  foreshortening: 0.82,
  reach: 0.56,
  clasp: [684, 219],
  mouth: [884, 423],
  hitBounds: [715, 652, 948, 638]
};
