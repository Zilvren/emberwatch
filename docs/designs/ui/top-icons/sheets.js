// The review boards and the live Cocos frames sample the very same unmodified sprite sheets.
(() => {
    const ids = ['cards', 'bag', 'map', 'settings'];
    const paths = reviewSpec.sheets ?? { A: 'field-kit', B: 'satchel', C: 'album' };
    const images = {},
        crops = {};
    // Ignore transparent margin and scattered low-alpha pixels when finding the four cell anchors.
    function crop(sheet, index) {
        const x = (index % 2) * (sheet.width >> 1),
            y = (index >> 1) * (sheet.height >> 1);
        const w = sheet.width >> 1,
            h = sheet.height >> 1;
        const probe = document.createElement('canvas');
        probe.width = w;
        probe.height = h;
        const ctx = probe.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(sheet, x, y, w, h, 0, 0, w, h);
        const rgba = ctx.getImageData(0, 0, w, h).data;
        const cols = new Uint16Array(w),
            rows = new Uint16Array(h);
        for (let j = 0; j < h; j++)
            for (let i = 0; i < w; i++) {
                if (rgba[4 * (j * w + i) + 3] >= 115) {
                    cols[i]++;
                    rows[j]++;
                }
            }
        const solid = (count) => count >= 4;
        const l = cols.findIndex(solid),
            r = cols.findLastIndex(solid);
        const t = rows.findIndex(solid),
            b = rows.findLastIndex(solid);
        if (l < 0 || t < 0) throw Error('Empty sprite ' + ids[index]);
        return [x + l - 3, y + t - 3, r - l + 7, b - t + 7];
    }
    async function load(baseline = false) {
        const source = baseline ? { 0: 'hud', ...paths } : paths;
        await Promise.all(
            Object.entries(source).map(async ([mode, file]) => {
                const image = new Image();
                image.src = '/' + file + '.png';
                await image.decode();
                images[mode] = image;
                crops[mode] = ids.map((id, i) =>
                    mode === '0'
                        ? reviewSpec.frames[id].map((n) => n * reviewSpec.density)
                        : crop(image, i)
                );
            })
        );
    }
    // Retain the existing logical cell size and allow transparent breathing room.
    const sizes = { cards: 0.92, bag: 0.88, map: 0.92, settings: 0.85 };
    function draw(key, mode, pixels) {
        const i = ids.indexOf(key);
        const [x, y, w, h] = crops[mode][i];
        const target = document.createElement('canvas');
        target.width = target.height = pixels;
        const g = target.getContext('2d');
        const k = (pixels * (mode === '0' ? 1 : sizes[key])) / Math.max(w, h);
        g.imageSmoothingEnabled = true;
        g.imageSmoothingQuality = 'high';
        g.drawImage(
            images[mode],
            x,
            y,
            w,
            h,
            (pixels - w * k) / 2,
            (pixels - h * k) / 2,
            w * k,
            h * k
        );
        return target;
    }
    window.topIcons = { ids, paths, crops, load, draw };
})();
