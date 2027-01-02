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

    function checkWindowSize(cc) {
        const window = cc.screen.windowSize;
        const framebuffer = cc.director.root.mainWindow;
        if (framebuffer.width !== window.width || framebuffer.height !== window.height) {
            throw new Error(
                'Native framebuffer ' + framebuffer.width + 'x' + framebuffer.height +
                ' does not match the window ' + window.width + 'x' + window.height
            );
        }
        return { width: window.width, height: window.height };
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

    async function checkResolutionSettings(cc, game) {
        const status = game.scene.screens.map.getChildByName('ExpeditionStatus');
        const settings = game.scene.popups.settings;
        status.getChildByName('Settings').getComponent('ButtonAction').activate();
        await waitFor(() => settings.activeInHierarchy, 3000, 'opening display settings');
        const picker = settings.getComponentInChildren('ResolutionPicker');
        const buttons = picker.node.getComponentsInChildren('ButtonAction');
        const limit = globalThis.theEndWindowResolutionLimit?.();
        if (!limit) throw new Error('The native window resolution controls are unavailable.');
        const choices = buttons.filter(button => button.actionId === 'resolution');
        if (choices.length !== 10 || choices.some(button => !/^\d+x\d+$/.test(button.payload))) {
            throw new Error('Expected ten fixed display presets.');
        }
        const presets = choices.filter(button => button.enabled);
        const original = presets.find(button => button.node.getChildByPath('ButtonSurface/Selected').active);
        const largest = presets.reduce((best, button) => {
            const [bw, bh] = best.payload.split('x').map(Number);
            const [w, h] = button.payload.split('x').map(Number);
            return w * h > bw * bh ? button : best;
        }, presets[0]);
        const candidates = new Set(presets.length ? [presets[0], largest] : []);
        const resized = [];
        for (const button of candidates) {
            const id = button.payload;
            const [width, height] = id.split('x').map(Number);
            button.activate();
            await waitFor(() => {
                const current = cc.screen.windowSize;
                return current.width === width && current.height === height;
            }, 5000, 'selecting ' + id);
            if (!button.node.getChildByPath('ButtonSurface/Selected').active ||
                cc.sys.localStorage.getItem('the-end.display.resolution') !== id) {
                throw new Error('The native display preset was not selected and saved: ' + id);
            }
            resized.push({
                ...checkWindowSize(cc),
                borderless: globalThis.theEndWindowIsBorderless?.() ?? null,
            });
        }
        let restored = null;
        if (original) {
            const [origW, origH] = original.payload.split('x').map(Number);
            original.activate();
            await waitFor(() => {
                const current = cc.screen.windowSize;
                return current.width === origW && current.height === origH &&
                    original.node.getChildByPath('ButtonSurface/Selected').active &&
                    cc.sys.localStorage.getItem('the-end.display.resolution') === original.payload;
            }, 5000, 'restoring selected display preset');
            restored = {
                ...checkWindowSize(cc),
                borderless: globalThis.theEndWindowIsBorderless?.() ?? null,
            };
        }
        buttons.find(button => button.actionId === 'modal-close').activate();
        await waitFor(() => !settings.activeInHierarchy, 3000, 'closing display settings');
        const health = status.getChildByPath('Health/HealthValue');
        return {
            limit,
            refreshRate: globalThis.theEndMonitorRefreshRate?.() ?? null,
            frameRate: cc.game.frameRate,
            resized,
            restored,
            healthText: { fontSize: health.getComponent(cc.Label).fontSize, scale: health.scale.x },
        };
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
                if (!candidate) return null;
                if (candidate.title) return candidate;
                const view = state(candidate);
                return view.session && view.activeScreens.indexOf('camp') >= 0 ? candidate : null;
            }, 25000, 'title screen or initial camp');
            let titleFrame = null;
            if (director.title) {
                await waitFor(() => {
                    const desk = director.title && director.title.root && director.title.root.getChildByName('Desk');
                    return !!(desk && desk.getComponent(cc.Sprite) && desk.getComponent(cc.Sprite).customMaterial);
                }, 10000, 'title screen desk material');
                checkWindowSize(cc);
                titleFrame = await capture(cc, 'title');
                trace('Title ready.');
                const startChoice = director.title.root.getChildByPath('Column/Choice1');
                if (!startChoice) throw new Error('Title screen new journey choice is missing.');
                startChoice.emit(cc.Button.EventType.CLICK);
            }
            await waitFor(() => {
                const view = state(director);
                return !director.title && view.session && view.activeScreens.indexOf('camp') >= 0 ? view : null;
            }, 25000, 'game session and initial camp');
            const camp = state(director);
            const windowSize = checkWindowSize(cc);
            trace('Camp ready: ' + JSON.stringify(camp));
            const campFrame = await capture(cc, 'camp');
            // Use the same game command and presentation refresh path as player actions.
            director.act({ type: 'start', tier: 'standard' });
            const map = await waitFor(() => {
                const view = state(director);
                return view.phase === 'map' && view.activeScreens.indexOf('map') >= 0 ? view : null;
            }, 10000, 'entering the map from camp');
            trace('Map ready: ' + JSON.stringify(map));
            checkWindowSize(cc);
            const display = await checkResolutionSettings(cc, director);
            trace('Display settings: ' + JSON.stringify(display));
            const mapFrame = await capture(cc, 'map');
            if (typeof globalThis.theEndEnableAsyncLocalStorage !== 'function') {
                throw new Error('The native async storage bridge is unavailable.');
            }
            globalThis.theEndFlushStorage?.();
            if (errors.length) {
                throw new Error('Native game reported errors during startup and rendering: ' + errors[0]);
            }
            const result = { passed: true, windowSize, display, titleFrame, camp, campFrame, map, mapFrame, errors };
            save('native-smoke.json', JSON.stringify(result, null, 2));
        }).catch(error => {
            trace('Smoke failed: ' + (error.stack || error));
            save('native-smoke.json', JSON.stringify({ passed: false, error: String(error), errors }, null, 2));
        });
    };
})();
