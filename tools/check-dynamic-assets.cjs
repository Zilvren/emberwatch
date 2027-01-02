// Audit the same catalog entries consumed by native loaders. Runtime fallbacks
// tolerate a failed request, but each shipped default still needs a valid import.
function checkDynamicAssets({ read, indexed, illustrations, magicianTiles, rewards, fail }) {
    const { MAP_ART, EXPEDITION_PAINTINGS, roomArtPaths } = illustrations;
    const view = name => read('assets/config/presentation/' + name + '.json');
    const assets = new Map();
    const effects = new Set();

    function effect(name) {
        const file = 'assets/resources/' + name + '.effect';
        effects.add(file);
        if (!indexed.has(file) || !indexed.has(file + '.meta') ||
            read(file + '.meta').importer !== 'effect') fail(file + ': missing dynamic effect');
    }

    function sprite(name, extension = '.png') {
        const file = 'assets/resources/' + name + extension;
        if (assets.has(file)) return assets.get(file);
        let frame;
        if (!indexed.has(file) || !indexed.has(file + '.meta'))
            fail(file + ': missing dynamic illustration');
        else {
            const sub = Object.values(read(file + '.meta').subMetas ?? {});
            frame = sub.find(meta => meta.importer === 'sprite-frame' && meta.name === 'spriteFrame')?.userData;
            if (!frame) fail(file + ': missing SpriteFrame import');
        }
        assets.set(file, frame);
        return frame;
    }

    function region(name, frame, x, y, w, h) {
        if (frame && (![x,y,w,h].every(Number.isInteger) || x < 0 || y < 0 || w <= 0 || h <= 0 ||
            x + w > frame.width || y + h > frame.height)) fail(name + ': invalid atlas rectangle');
    }
    const { paintings, divider } = read('assets/config/catalogs/card-atlases.json');
    const codes = new Set(read('assets/config/gameplay/four-suit-cards.json').map(card => card.code));
    const sheets = new Set();
    for (const { name, codes: slots, grid, targetSize } of paintings.sheets) {
        const frame = sprite(paintings.directory + '/' + name);
        if (sheets.has(name) || !/^[a-z0-9-]+$/.test(name)) fail('Invalid or repeated card sheet ' + name);
        sheets.add(name);
        if (!Number.isInteger(grid) || grid < 1 || slots.length !== grid * grid ||
            !Number.isInteger(targetSize) || targetSize % grid || !Number.isInteger(paintings.gutter) ||
            paintings.gutter < 0 || targetSize / grid <= 2 * paintings.gutter ||
            (frame && (frame.width !== frame.height || frame.width % grid || frame.width / grid <= 2 * paintings.gutter)))
            fail('Invalid painting grid ' + name);
        for (const code of slots) if (!codes.delete(code)) fail('Duplicate or unknown painting ' + code);
    }
    for (const code of codes) fail('Unmapped painting ' + code);
    const strip = sprite(divider.resource);
    if (divider.frames !== 12) fail('Expected ten dice, one supply line and one warrior rail');
    for (let i = 0; i < 12; i++)
        region('hand divider ' + i, strip, divider.inset + i % divider.columns * divider.strideX,
            divider.inset + Math.floor(i / divider.columns) * divider.strideY, divider.width, divider.height);
    const actors = read('assets/config/catalogs/actor-atlases.json');
    const roster = new Set(Object.keys(read('assets/config/gameplay/suit-enemies.json').enemies));
    const actorSheet = name => sprite(actors.directory + '/' + name);
    actorSheet(actors.player);
    for (const [id, [sheet, ...bounds]] of Object.entries(actors.tiles)) {
        if (!roster.delete(id)) fail('Unknown actor tile ' + id);
        region(id, actorSheet(sheet), ...bounds);
    }
    for (const id of roster) fail('Missing actor tile ' + id);
    for (const name of EXPEDITION_PAINTINGS) actorSheet(name);
    const hud = view('battle-hud');
    const hudSheet = sprite(hud.resource);
    sprite(hud.navigation.stoneRail);
    const die = hud.magician;
    const pickerSheet = sprite(die.picker.resource);
    for (const [name, rect] of Object.entries(die.picker.frames))
        region('Suit selection ' + name, pickerSheet, ...rect);
    const side = die.cellSize * die.density;
    region('Magician readout', sprite(die.resource), 0, 0, die.columns * side, Math.ceil(magicianTiles.total / die.columns) * side);
    for (const [name, rect] of Object.entries(hud.frames))
        region('HUD ' + name, hudSheet, ...rect.map(n => n * hud.density));
    for (const {resource} of Object.values(view('starting-relic-art'))) sprite(resource);
    for (const [, name] of MAP_ART) sprite(name);
    for (const name of roomArtPaths()) sprite(name, '.jpg');
    const terrace = view('terrace');
    sprite(terrace.background, '.jpg');
    sprite(terrace.fallbackBackground, '.jpg');
    const woodland = sprite(terrace.forest.atlas);
    if (woodland && (woodland.width !== 1792 || woodland.height !== 1920))
        fail(terrace.forest.atlas + ': invalid forest sprite sheet');
    sprite(terrace.atlas);
    const relics = sprite(terrace.relicSheet.resource);
    for (const [name, cut] of Object.entries(terrace.relicSheet.frames))
        region('relic chest ' + name, relics, ...cut);
    const atlasPath = 'assets/ashen-labyrinth/interface/relic-objects';
    const texture = Object.values(read(atlasPath + '.png.meta').subMetas).find(s => s.name === 'spriteFrame')?.userData;
    const atlas = Object.values(read(atlasPath + '.plist.meta').subMetas);
    for (const [id, key] of Object.entries(view('artwork').relicFrames)) {
        const frame = atlas.find(s => s.name === key)?.userData;
        if (!frame || !texture) fail(atlasPath + ': missing native relic frame for ' + id);
        else region('relic ' + id, texture, frame.trimX, frame.trimY, frame.width, frame.height);
    }
    effect(terrace.detailEffect);
    for (const name of Object.values(rewards.rewardImages)) sprite('art/scavenge/' + name);
    const meadow = 'art/scavenge/' + rewards.rewardImages.meadow;
    const plate = sprite(meadow);
    if (plate && (plate.width !== 2560 || plate.height !== 1440 || plate.packable))
        fail(meadow + ': expected a full 2560x1440 unatlased background');
    const pack = rewards.rewardClips.pack;
    const { width, height, cellWidth, cellHeight } = pack.raster;
    for (const pose of ['closed', 'opened']) {
        const frame = sprite('art/scavenge/' + rewards.rewardImages[pose]);
        if (frame && (frame.width !== width || frame.height !== height || frame.packable))
            fail(pose + ': invalid travel bag pose size');
    }
    for (const { name, frames, columns, raster, halo, haloWidth, height: h } of Object.values(rewards.rewardClips)) {
        if (halo) {
            const base = sprite('art/scavenge/' + halo);
            if (base && (base.width !== haloWidth || base.height !== h || base.packable ||
                base.rawWidth !== haloWidth || base.rawHeight !== h)) fail(halo + ': invalid reward halo');
        }
        const frame = sprite('art/scavenge/' + name);
        if (frame && (frame.width % columns || frame.height % Math.ceil(frames / columns) ||
            frame.width !== frame.rawWidth || frame.height !== frame.rawHeight || frame.packable))
            fail(name + ': invalid reward sheet grid');
        if (frame && raster && (frame.width !== columns * cellWidth ||
            frame.height !== Math.ceil(frames / columns) * cellHeight || Math.max(frame.width, frame.height) > 4096))
            fail(name + ': invalid travel bag atlas size');
    }
    const lighting = view('shoulder-lighting');
    effect(lighting.surface.effect);
    effect(lighting.magician.effect);
    effect(view('camp-presentation').breeze.effect);
    effect('art/title-window');
    const { scenes, scavenge, sheets: vegetation } = view('battle-breeze');
    if (scavenge.planes.length !== 1 || scavenge.planes[0] !== meadow)
        fail('Scavenging breeze must use the reward background');
    for (const [name, cuts] of Object.entries(vegetation)) {
        const frame = sprite(name);
        for (const [x, y, w, h, ox, oy] of cuts) {
            region(name, frame, x, y, w, h);
            if (!(ox >= 0 && ox < w && oy >= 0 && oy < h)) fail(name + ': invalid sprig pivot');
        }
    }
    for (const name of [...EXPEDITION_PAINTINGS.filter(key => key !== 'depths'), 'scavenge']) {
        const scene = name === 'scavenge' ? scavenge : scenes[name];
        if (!scene) { fail('Missing breeze scene for ' + name); continue; }
        const cuts = vegetation[scene.atlas];
        if (name === 'scavenge') {
            const { width, height, top, clusters } = read('assets/config/catalogs/meadow-blooms.json');
            const frame = sprite(scene.atlas);
            if (cuts || !clusters.length || scene.branches.length || scene.beds.length || scene.grass || scene.bladeOpacity)
                fail(name + ': expected only the original flower clusters');
            region(name, frame, 0, 0, width, height - top);
            for (const [u, v, w, h, x, y] of clusters) {
                region(name, frame, u, v, w, h);
                region(name, plate, x, y, w, h);
            }
        } else if (!cuts || scene.branches.some(branch => !Number.isInteger(branch.tile) || !cuts[branch.tile]))
            fail(name + ': missing sprig in ' + scene.atlas);
        effect(scene.effect);
        for (const layer of [...scene.planes, ...scene.still, ...scene.foreground, scene.atlas])
            sprite(layer);
    }
    const { sound } = read('assets/config/catalogs/media-directories.json');
    const audio = view('sound');
    const clips = new Set([audio.campfire.file, ...Object.values(audio.files)]);
    for (const clip of clips) {
        const file = 'assets/resources/' + sound + '/' + clip;
        if (!indexed.has(file) || !indexed.has(file + '.meta') ||
            read(file + '.meta').importer !== 'audio-clip') fail(file + ': missing audio import');
    }
    const tables = read('assets/config/loading/bundled-tables.json');
    for (const name of ['cards', 'enemies']) {
        const file = 'assets/resources/' + tables[name] + '.json';
        if (!indexed.has(file) || !indexed.has(file + '.meta') ||
            read(file + '.meta').importer !== 'json') fail(file + ': missing bundled table');
    }
    return { dynamicArt: assets.size, dynamicEffects: effects.size, dynamicAudio: clips.size };
}
module.exports = { checkDynamicAssets };
