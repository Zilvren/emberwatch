import { _decorator, Component, director, game, ResolutionPolicy, screen, settings, SettingsCategory, Size, sys, view } from 'cc';
import { DEFAULT_RESOLUTION, fittingResolution, framebufferSize, resolutionSize, type ResolutionId } from './DisplayResolution';
const { ccclass, property } = _decorator;

const DESIGN_WIDTH = 1440;
const DESIGN_HEIGHT = 900;

type WindowSize = { width: number; height: number };
const nativeWindow = globalThis as typeof globalThis & {
    theEndWindowResolutionLimit?: () => WindowSize | null;
    theEndSetWindowResolution?: (width: number, height: number) => boolean;
};

@ccclass('WebViewport')
export class WebViewport extends Component {
    @property
    frameGameOnDesktop = false;

    private frameStyle: HTMLStyleElement | null = null;
    private selected: ResolutionId = DEFAULT_RESOLUTION;
    private readonly framed = new ResolutionPolicy(
        ResolutionPolicy.ContainerStrategy.PROPORTION_TO_FRAME,
        ResolutionPolicy.ContentStrategy.SHOW_ALL
    );

    get resolution(): ResolutionId | null {
        if (sys.isNative) {
            const size = resolutionSize(this.selected);
            const window = screen.windowSize;
            if (size.width !== window.width || size.height !== window.height) return null;
        }
        return this.selected;
    }

    get resolutionLimit(): WindowSize | null {
        return nativeWindow.theEndWindowResolutionLimit?.() ?? null;
    }

    onEnable(): void {
        // JSB also supplies a mock DOM. Its swapchain follows the native window.
        if (sys.isNative || typeof document === 'undefined' || !document.getElementById('GameDiv')) return;
        // The packaged Web Desktop game follows browser bounds. Pink's subframe
        // previews additionally need an explicit frame size when their host changes.
        if (settings.querySettings(SettingsCategory.SCREEN, 'exactFitScreen') === false) {
            window.addEventListener('resize', this.fitSubframe);
            window.visualViewport?.addEventListener('resize', this.fitSubframe);
            screen.on('fullscreen-change', this.fitSubframe);
            this.fitSubframe();
        }
        if (!this.frameGameOnDesktop) return;
        this.frameStyle = document.createElement('style');
        document.head.appendChild(this.frameStyle);
        view.on('canvas-resize', this.syncRenderSize, this);
    }

    onDisable(): void {
        if (sys.isNative) return;
        if (typeof window !== 'undefined') {
            window.removeEventListener('resize', this.fitSubframe);
            window.visualViewport?.removeEventListener('resize', this.fitSubframe);
        }
        screen.off('fullscreen-change', this.fitSubframe);
        if (this.frameStyle) {
            view.off('canvas-resize', this.syncRenderSize, this);
            this.frameStyle.remove();
            this.frameStyle = null;
            view.setDesignResolutionSize(DESIGN_WIDTH, DESIGN_HEIGHT, ResolutionPolicy.SHOW_ALL);
        }
    }

    private fitSubframe = () => {
        if (screen.fullScreen()) return;
        const dpr = screen.devicePixelRatio;
        screen.windowSize = new Size(window.innerWidth * dpr, window.innerHeight * dpr);
    };

    restoreResolution(saved: ResolutionId): void {
        const limit = sys.isNative ? this.resolutionLimit : null;
        const id = limit ? fittingResolution(saved, limit) : saved;
        if (!id || !this.setResolution(id))
            view.setDesignResolutionSize(DESIGN_WIDTH, DESIGN_HEIGHT, ResolutionPolicy.SHOW_ALL);
    }

    setResolution(id: ResolutionId): boolean {
        const size = resolutionSize(id);
        if (sys.isNative) {
            if (!nativeWindow.theEndSetWindowResolution?.(size.width, size.height)) return false;
        } else if (!this.frameStyle) return false;
        this.selected = id;
        // A proportional container makes Cocos read the fitted CSS bounds for
        // layout and input. Keep the game's original responsive design coordinates.
        if (this.frameStyle) {
            this.frameStyle.textContent = `
                #Cocos3dGameContainer {
                    width: min(100vw, ${100 * size.width / size.height}vh) !important;
                    height: min(100vh, ${100 * size.height / size.width}vw) !important;
                }`;
        }
        view.setDesignResolutionSize(DESIGN_WIDTH, DESIGN_HEIGHT, this.frameStyle ? this.framed : ResolutionPolicy.SHOW_ALL);
        // A change between two presets need not dispatch a browser resize.
        view.emit('canvas-resize');
        return true;
    }

    private syncRenderSize(): void {
        const target = director.root?.mainWindow;
        const canvas = game.canvas;
        if (!target || !canvas) return;
        const display = screen.windowSize;
        const { width, height } = framebufferSize(
            this.selected,
            director.root?.device.capabilities.maxTextureSize || Number.POSITIVE_INFINITY
        );
        if (!width || !height) return;
        if (target.width !== width || target.height !== height) target.resize(width, height);
        // A policy refresh can reset the canvas even when the swapchain size is unchanged.
        if (canvas.width !== width) canvas.width = width;
        if (canvas.height !== height) canvas.height = height;
        // Cocos renders into the window in pixels, but UITransform.hitTest uses
        // camera.screenToWorld with the pointer in display pixels (including DPR).
        for (const camera of target.cameras) {
            if (camera.width !== display.width || camera.height !== display.height)
                camera.resize(display.width, display.height);
        }
    }
}
