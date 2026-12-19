export type CampFormat = 'landscape' | 'square' | 'wide' | 'tall';
type Station = readonly [
    x: number,
    y: number,
    width: number,
    height: number,
    labelX: number,
    labelY: number,
];

interface Artboard {
    size: readonly [number, number];
    safe: readonly [number, number];
    book: readonly [number, number];
    marks: Record<string, Station>;
    stars: readonly (readonly [number, number])[];
}

// Coordinates are measured from the upper left of each painting. Only the sky twinkles.
const plates: Record<CampFormat, Artboard> = {
    landscape: {
        size: [1440, 810],
        safe: [1200, 768],
        book: [315, 579],
        marks: {
            'camp-gate': [1040, 310, 450, 406, 1047, 338],
            'camp-skills': [360, 294, 265, 376, 287, 299],
            'camp-keeper': [341, 690, 280, 130, 262, 683],
            'camp-warehouse': [672, 646, 274, 221, 675, 728],
            'camp-journal': [269, 551, 339, 143, 208, 525],
        },
        stars: [
            [172, 117],
            [64, 76],
            [321, 58],
            [235, 174],
            [52, 52],
        ],
    },
    square: {
        size: [1254, 1254],
        safe: [1040, 952],
        book: [226, 820],
        marks: {
            'camp-gate': [890, 535, 502, 467, 890, 555],
            'camp-skills': [285, 520, 269, 371, 203, 551],
            'camp-keeper': [293, 946, 285, 174, 235, 1001],
            'camp-warehouse': [593, 915, 300, 270, 597, 991],
            'camp-journal': [241, 782, 341, 150, 207, 740],
        },
        stars: [
            [356, 138],
            [124, 152],
            [417, 236],
            [276, 179],
            [244, 123],
        ],
    },
    wide: {
        size: [2001, 786],
        safe: [1580, 735],
        book: [620, 552],
        marks: {
            'camp-gate': [1380, 288, 487, 389, 1384, 290],
            'camp-skills': [676, 292, 320, 362, 532, 303],
            'camp-keeper': [646, 664, 344, 155, 554, 672],
            'camp-warehouse': [994, 623, 315, 211, 974, 704],
            'camp-journal': [569, 527, 308, 136, 467, 480],
        },
        stars: [
            [496, 73],
            [301, 275],
            [442, 175],
            [613, 86],
            [102, 115],
        ],
    },
    tall: {
        size: [941, 1672],
        safe: [787, 1350],
        book: [176, 1111],
        marks: {
            'camp-gate': [687, 734, 425, 548, 700, 722],
            'camp-skills': [260, 724, 370, 480, 367, 789],
            'camp-keeper': [270, 1344, 382, 265, 264, 1426],
            'camp-warehouse': [678, 1235, 390, 362, 691, 1338],
            'camp-journal': [246, 1090, 367, 221, 345, 1133],
        },
        stars: [
            [407, 175],
            [295, 170],
            [179, 117],
            [563, 196],
            [148, 152],
        ],
    },
};

export function campFraming(width: number, height: number, pixel: number) {
    const aspect = width / height;
    const format: CampFormat =
        aspect < 0.73 ? 'tall' : aspect < 1.38 ? 'square' : aspect < 2.08 ? 'landscape' : 'wide';
    const plate = plates[format],
        [w, h] = plate.size;
    const cover = Math.max(width / w, height / h);
    const sx = Math.max(width / w, Math.min(cover, width / plate.safe[0]));
    const sy = Math.max(height / h, Math.min(cover, height / plate.safe[1]));
    const scale = Math.max(Math.min(sx, sy), Math.min(0.74 * pixel, width / 472));
    const point = (x: number, y: number) => ({ x: (x - w / 2) * sx, y: (h / 2 - y) * sy });
    const station = (id: string, labelWidth: number) => {
        const [x, y, dx, dy, tx, ty] = plate.marks[id];
        const limit = (width - labelWidth * scale) / 2 - 6 * pixel;
        const tag = point(tx, ty);
        tag.x = Math.max(-limit, Math.min(limit, tag.x));
        const center = point(x, y);
        return {
            ...center,
            width: Math.max(dx * sx, 44 * pixel),
            height: Math.max(dy * sy, 44 * pixel),
            tag,
        };
    };
    return {
        format,
        station,
        width: w * sx,
        height: h * sy,
        signScale: scale,
        book: point(...plate.book),
        stars: plate.stars.map(([x, y]) => point(x, y)),
    };
}
