export type WorkbenchFormat = 'landscape' | 'portrait' | 'panorama';

// Local y of the near lip of an 80-unit seal centred at y = 14.
export const sealFoot = -26;
const lipHeight = 2.5;

/** Tilt only the raised face toward the reader. Its near lip stays over the original contact point. */
export function sealRelief(ground: {scaleX:number; scaleY:number; skew:number}) {
    const groundRatio = ground.scaleY / ground.scaleX;
    const groundShear = Math.tan(ground.skew * Math.PI / 180);
    const faceRatio = groundRatio + (1 - groundRatio) * .55;
    const faceShear = groundShear * .45;
    return {
        ratio: faceRatio,
        skew: Math.atan(faceShear) * 180 / Math.PI,
        x: sealFoot * (groundShear - faceShear),
        y: sealFoot * (groundRatio - faceRatio) + lipHeight,
        contactY: sealFoot * groundRatio,
    };
}

// Each rail lists its left x/y and right x/y insets from the respective picture corners.
// The rear foreshortening uses the round lamp fittings as a reference in each painting.
const rails = {
    landscape: { back: [137,140,138,134], front: [47,139,55,141], rearRatio: .56 },
    portrait:  { back: [84,124,82,122],   front: [30,110,30,110], rearRatio: .54 },
    panorama:  { back: [131,97,133,96],  front: [76,94,66,95],   rearRatio: .50 },
};

/** Projects a flat ink drawing onto the painted slate, relative to the chart's chosen origin. */
export class WorkbenchPlane {
    readonly depthScale: number;
    readonly angle: number;
    private readonly axisX: number;
    private readonly axisY: number;
    private readonly perspective: number;
    private readonly vanishingOffset: number;

    constructor(format: WorkbenchFormat, width: number, height: number, pixel: number, cx: number, cy: number) {
        const { back, front, rearRatio } = rails[format];
        // The corners live in fixed nine-slice borders. Only the span between them changes on resize.
        const farWidth = width - (back[0] + back[2]) * pixel;
        const nearWidth = width - (front[0] + front[2]) * pixel;
        const farX = (back[0] - back[2]) * pixel / 2, farY = (height - (back[1] + back[3]) * pixel) / 2;
        const nearX = (front[0] - front[2]) * pixel / 2, nearY = (-height + (front[1] + front[3]) * pixel) / 2;

        const row = (farY - cy) / (farY - nearY);
        const farSlope = (back[1] - back[3]) * pixel / farWidth;
        const nearSlope = (front[3] - front[1]) * pixel / nearWidth;
        const tilt = Math.atan(farSlope + (nearSlope - farSlope) * row);
        this.axisX = Math.cos(tilt);
        this.axisY = Math.sin(tilt);
        this.angle = tilt * 180 / Math.PI;

        // Extend the side rails to the point at which their separation reaches zero.
        const beyond = farWidth / (nearWidth - farWidth);
        const vx = farX + (farX - nearX) * beyond, vy = farY + (farY - nearY) * beyond;
        const normalDistance = (x: number, y: number) => (vy - y) * this.axisX - (vx - x) * this.axisY;
        this.perspective = rearRatio / normalDistance(farX, farY);
        this.depthScale = this.perspective * normalDistance(cx, cy);
        this.vanishingOffset = (vx - cx) * this.axisX + (vy - cy) * this.axisY;
    }

    project(x: number, y: number) {
        const depth = this.perspective * y;
        const along = (x + this.vanishingOffset * depth) / (1 + depth);
        const across = this.depthScale * y / (1 + depth);
        return { x: this.axisX * along - this.axisY * across, y: this.axisY * along + this.axisX * across };
    }

    /** Tangent of the projected slate at the contact point of a seal. */
    stamp(x: number, y: number, size: number) {
        const factor = 1 / (1 + this.perspective * y);
        return {
            position: this.project(x, y),
            scaleX: size * factor,
            scaleY: size * this.depthScale * factor * factor,
            skew: Math.atan(this.perspective * (this.vanishingOffset - x) * factor) * 180 / Math.PI,
        };
    }

    /** Point on the slate directly under the raised rim, for an ink line that meets that rim. */
    rimPoint(x: number, y: number, size: number, directionX: number, directionY: number) {
        const ground = this.stamp(x, y, size), face = sealRelief(ground);
        const radius = 39.5 / Math.hypot(directionX, directionY);
        const localX = directionX * radius, localY = 14 + directionY * radius;
        const faceX = face.x + localX + Math.tan(face.skew * Math.PI / 180) * localY;
        const faceY = face.y + face.ratio * localY;
        const along = this.axisX * ground.position.x + this.axisY * ground.position.y + faceX * ground.scaleX;
        const across = -this.axisY * ground.position.x + this.axisX * ground.position.y + faceY * ground.scaleX;
        // Invert the same plane projection used by the two edges of the stroke.
        const flatY = across / (this.depthScale - this.perspective * across);
        const depth = this.perspective * flatY;
        return { x: along * (1 + depth) - this.vanishingOffset * depth, y: flatY };
    }

    /** Largest drawing scale whose projected buttons and focus marks fit the allocated chart. */
    fit(anchors: readonly {x:number; y:number; width:number; height:number}[], size: number, rowDepth: number,
        halfWidth: number, bottom: number, top: number, minHit: number): number {
        const fits = (fraction: number) => anchors.every(anchor => {
            const p = this.stamp(anchor.x * size * fraction, anchor.y * rowDepth * fraction, size * fraction);
            const halfX = Math.max((anchor.width + 8) * p.scaleX, minHit) / 2;
            // The button also contains the upright name. Only the face inside it is foreshortened.
            const halfY = Math.max((anchor.height + 10) * p.scaleX, minHit) / 2;
            const rx = Math.abs(this.axisX) * halfX + Math.abs(this.axisY) * halfY;
            const ry = Math.abs(this.axisY) * halfX + Math.abs(this.axisX) * halfY;
            return Math.abs(p.position.x) + rx <= halfWidth && p.position.y - ry >= bottom && p.position.y + ry <= top;
        });
        if (fits(1)) return 1;
        let low = 0, high = 1;
        for (let i = 0; i < 10; i++) {
            const mid = (low + high) / 2;
            if (fits(mid)) low = mid;
            else high = mid;
        }
        return low;
    }
}
