// Authoring only. All four approaches meet in the same airborne pose, so
// any previous face can roll into any result using four strips instead of 16.
(() => {
    const smooth = t => t * t * (3 - 2 * t);

    // Column-major matrices, as in the studio's vertex shader.
    function compose(a, b) {
        return b.map((_, i) => {
            const row = i % 3, col = i - row;
            return a[row] * b[col] + a[row + 3] * b[col + 1] + a[row + 6] * b[col + 2];
        });
    }

    function rotateAround(axis, angle) {
        const length = Math.hypot(...axis);
        const [x, y, z] = axis.map(v => v / length);
        const c = Math.cos(angle), s = Math.sin(angle), d = 1 - c;
        return [
            c+x*x*d, y*x*d+z*s, z*x*d-y*s,
            x*y*d-z*s, c+y*y*d, z*y*d+x*s,
            x*z*d+y*s, y*z*d-x*s, c+z*z*d,
        ];
    }

    function orient(basis, amount) {
        const angle = Math.acos(Math.min(1, (basis[0] + basis[4] + basis[8] - 1) / 2));
        if (angle < 1e-6) return basis;
        const axis = [basis[5] - basis[7], basis[6] - basis[2], basis[1] - basis[3]];
        return rotateAround(axis, amount * angle);
    }

    function rotationAt(i, basis, rest, { framesPerFace, contacts }) {
        const [first, second, third, last] = contacts;
        // The throw carries angular momentum into the first bounce. Each
        // contact takes speed out until the final edge rocks back into P5.
        let degrees;
        if (i < first) {
            degrees = 330 * i / first;
        } else if (i < second) {
            degrees = 330 + 221 * (i - first) / (second - first);
        } else if (i < third) {
            degrees = 551 + 117 * (i - second) / (third - second);
        } else if (i < last) {
            degrees = 668 + 59 * (i - third) / (last - third);
        } else {
            const t = (i - last) / (framesPerFace - last);
            degrees = 720 + 7 * Math.cos(2 * Math.PI * t) * (1 - t) ** 2;
        }
        const spin = rotateAround([.42, .71, -.64], degrees * Math.PI / 180);
        const mid = framesPerFace / 2;
        const weight = i < mid ? i / mid : Math.max(0, (last - i) / (last - mid));
        return compose(spin, compose(rest, orient(basis, smooth(weight))));
    }

    function renderRollSheet(faces, spec) {
        const { tileSize, inset, columns, framesPerFace, displayScale } = spec;
        const sheet = document.createElement('canvas');
        const powerOfTwo = n => 2 ** Math.ceil(Math.log2(n));
        sheet.width = powerOfTwo(columns * tileSize);
        sheet.height = powerOfTwo(tileSize * Math.ceil(faces.length * framesPerFace / columns));
        const paint = sheet.getContext('2d');
        paint.imageSmoothingQuality = 'high';
        const viewport = document.createElement('canvas');
        viewport.width = viewport.height = 480;
        const studio = BronzeStudio.create(viewport);
        const home = BronzeStudio.poses[BronzeStudio.defaultPose];
        const size = tileSize - 2 * inset;
        const unit = size / displayScale;
        for (const [row, suit] of faces.entries()) {
            const basis = D4Mesh.faceBasis(suit);
            const rest = studio.draw(2, suit, home);
            for (let i = 0; i < framesPerFace; i++) {
                const matrix = rotationAt(i, basis, rest.mat, spec);
                const frame = studio.draw(2, suit, { matrix });
                const tile = row * framesPerFace + i;
                const x = (tile % columns) * tileSize + inset;
                const y = Math.floor(tile / columns) * tileSize + inset;
                // Undo the preview's auto-framing. The object's center of mass
                // follows the arc even when the projected silhouette changes.
                const projection = rest.factor * unit;
                const side = projection / frame.factor;
                const dx = (frame.cx - rest.cx) * projection / 2;
                const air = Math.max(0, 1 - i / spec.contacts[0]);
                const flightY = (rest.cy - frame.cy) * projection / 2;
                const groundedY = (frame.y0 - frame.cy - rest.y0 + rest.cy) * projection / 2;
                const dy = flightY * air + groundedY * (1 - air);
                paint.save();
                paint.beginPath();
                paint.rect(x, y, size, size);
                paint.clip();
                paint.drawImage(viewport, x + (size - side) / 2 + dx, y + (size - side) / 2 + dy, side, side);
                paint.restore();
            }
        }
        // Use the spare strip below the roll frames for a soft contact shadow.
        const { x, y, width, height } = spec.shadow;
        if (y < Math.ceil(faces.length * framesPerFace / columns) * tileSize ||
            x + width > sheet.width || y + height > sheet.height) {
            throw Error('Contact shadow outside the free atlas strip');
        }
        paint.translate(x + width / 2, y + height / 2);
        paint.scale(width / 2, height / 2);
        const shade = paint.createRadialGradient(0, 0, 0, 0, 0, 1);
        shade.addColorStop(0, 'rgba(6,4,10,.78)');
        shade.addColorStop(.32, 'rgba(6,4,10,.54)');
        shade.addColorStop(.68, 'rgba(6,4,10,.17)');
        shade.addColorStop(1, 'rgba(6,4,10,0)');
        paint.fillStyle = shade;
        paint.fillRect(-1, -1, 2, 2);
        return sheet;
    }
    window.renderRollSheet = renderRollSheet;
})();
