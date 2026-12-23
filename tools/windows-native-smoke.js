// This prelude is added only to an isolated copy of the generated native main.js.
(function () {
    const output = __THE_END_NATIVE_SMOKE_PATH__;
    const errors = [];
    const lines = [];

    function save(name, value) {
        jsb.fileUtils.writeStringToFile(value, output + '/' + name);
    }

    function trace(message) {
        lines.push(new Date().toISOString() + ' ' + message);
        save('startup.log', lines.join('\n'));
    }

    const originalError = console.error;
    console.error = function () {
        const message = Array.from(arguments).map(value => value && value.stack || String(value)).join(' ');
        errors.push(message);
        trace(message);
        if (originalError) originalError.apply(console, arguments);
    };
    trace('Native main script reached.');

    function currentDirector(cc) {
        const scene = cc.director.getScene();
        return scene && scene.getComponentInChildren('GameDirector');
    }

    function state(director) {
        const screens = director && director.scene && director.scene.screens;
        return {
            phase: director && director.game && director.game.phase,
            session: !!(director && director.session),
            activeScreens: screens ? Object.keys(screens).filter(key => screens[key].activeInHierarchy) : [],
            playingAudio: jsb.AudioEngine ? jsb.AudioEngine.getPlayingAudioCount() : null,
        };
    }

    function waitFor(check, timeout, description) {
        const start = Date.now();
        return new Promise((resolve, reject) => {
            function poll() {
                try {
                    const result = check();
                    if (result) resolve(result);
                    else if (Date.now() - start > timeout) reject(new Error('Timed out: ' + description));
                    else setTimeout(poll, 200);
                } catch (error) { reject(error); }
            }
            poll();
        });
    }

    // Render the actual Canvas camera to a native render texture in the test process.
    // This provides a pixel-level check without controlling the user's desktop.
    async function capture(cc, name) {
        const scene = cc.director.getScene();
        const canvas = scene && scene.getChildByName('Canvas');
        const camera = canvas && canvas.getComponentInChildren(cc.Camera);
        if (!camera) throw new Error('Smoke test could not find the Canvas camera.');
        const previous = camera.targetTexture;
        const size = cc.screen.windowSize;
        const width = Math.floor(size.width), height = Math.floor(size.height);
        const target = new cc.RenderTexture();
        target.reset({ width, height });
        camera.targetTexture = target;
        try {
            await new Promise(resolve => setTimeout(resolve, 500));
            const pixels = target.readPixels(0, 0, width, height);
            if (!pixels) throw new Error('The native render texture returned no pixels.');
            let visible = 0, min = 255, max = 0;
            for (let i = 0; i < pixels.length; i += 4) {
                const level = Math.max(pixels[i], pixels[i + 1], pixels[i + 2]);
                if (level > 8) visible++;
                min = Math.min(min, level);
                max = Math.max(max, level);
            }
            jsb.fileUtils.writeDataToFile(pixels.buffer, output + '/' + name + '.rgba');
            const result = { width, height, visiblePixels: visible, min, max };
            trace(name + ' frame: ' + JSON.stringify(result));
            if (visible < width * height * 0.005 || max - min < 8) {
                throw new Error(name + ' frame is blank or nearly uniform.');
            }
            return result;
        } finally {
            camera.targetTexture = previous;
            target.destroy();
        }
    }

    globalThis.__theEndNativeSmokeStart = function () {
        System.import('cc').then(async cc => {
            const director = await waitFor(() => {
                const candidate = currentDirector(cc);
                const view = state(candidate);
                return view.session && view.activeScreens.indexOf('camp') >= 0 ? candidate : null;
            }, 25000, 'game session and initial camp');
            const camp = state(director);
            trace('Camp ready: ' + JSON.stringify(camp));
            const campFrame = await capture(cc, 'camp');
            // Use the same game command and presentation refresh path as player actions.
            director.act({ type: 'start', tier: 'standard' });
            const map = await waitFor(() => {
                const view = state(director);
                return view.phase === 'map' && view.activeScreens.indexOf('map') >= 0 ? view : null;
            }, 10000, 'entering the map from camp');
            trace('Map ready: ' + JSON.stringify(map));
            const mapFrame = await capture(cc, 'map');
            const result = { passed: true, camp, campFrame, map, mapFrame, errors };
            save('native-smoke.json', JSON.stringify(result, null, 2));
        }).catch(error => {
            trace('Smoke failed: ' + (error.stack || error));
            save('native-smoke.json', JSON.stringify({ passed: false, error: String(error), errors }, null, 2));
        });
    };
})();
