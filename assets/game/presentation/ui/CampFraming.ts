import layout from '../../../config/presentation/camp-presentation.json';
export type CampFormat = 'landscape' | 'square' | 'tall';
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

// JSON input is inferred as variable-length arrays. Check the plate before using its tuples.
function readPlate(data: typeof layout.plate): Artboard {
    const pair = (values: number[]): [number, number] => {
        if (values.length !== 2 || !values.every(Number.isFinite))
            throw Error('Invalid camp coordinate');
        return [values[0], values[1]];
    };
    const marks: Record<string, Station> = {};
    for (const id of Object.keys(data.marks) as (keyof typeof data.marks)[]) {
        const values = data.marks[id];
        if (values.length !== 6 || !values.every(Number.isFinite))
            throw Error('Invalid camp anchor: ' + id);
        const [x, y, w, h, tx, ty] = values;
        marks[id] = [x, y, w, h, tx, ty];
    }
    return {
        size: pair(data.size),
        safe: pair(data.safe),
        book: pair(data.book),
        stars: data.stars.map(pair),
        marks,
    };
}

// Each plate uses top-left image coordinates for object bounds and label centers.
const plates: Record<CampFormat, Artboard> = {
    landscape: readPlate(layout.plate),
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
    const format: CampFormat = aspect < 0.73 ? 'tall' : aspect < 1.15 ? 'square' : 'landscape';
    const plate = plates[format],
        [w, h] = plate.size;
    const cover = Math.max(width / w, height / h);
    const sx = Math.max(width / w, Math.min(cover, width / plate.safe[0]));
    const sy = Math.max(height / h, Math.min(cover, height / plate.safe[1]));
    const scale = Math.max(width / 1440, Math.min(0.74 * pixel, width / 490));
    const point = (x: number, y: number) => ({ x: (x - w / 2) * sx, y: (h / 2 - y) * sy });
    const station = (id: string, labelWidth: number) => {
        const [x, y, dx, dy, tx, ty] = plate.marks[id];
        const limit = (width - labelWidth * scale) / 2 - 6 * pixel;
        const tag = point(tx, ty);
        tag.x = Math.max(-limit, Math.min(limit, tag.x));
        const center = point(x, y);
        // Some labels sit beside the object. The same native button covers both.
        const halfWidth = Math.max((dx * sx) / 2, 22 * pixel);
        const halfHeight = Math.max((dy * sy) / 2, 22 * pixel);
        const left = Math.min(center.x - halfWidth, tag.x - (labelWidth * scale) / 2);
        const right = Math.max(center.x + halfWidth, tag.x + (labelWidth * scale) / 2);
        const top = Math.max(center.y + halfHeight, tag.y + 21 * scale);
        const bottom = Math.min(center.y - halfHeight, tag.y - 21 * scale);
        return {
            x: (left + right) / 2,
            y: (bottom + top) / 2,
            width: right - left,
            height: top - bottom,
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
