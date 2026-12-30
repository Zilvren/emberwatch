import { _decorator, Component, director, game, ResolutionPolicy, screen, settings, SettingsCategory, Size, sys, view } from 'cc';
import { framebufferSize, resolutionSize, type ResolutionId } from './DisplayResolution';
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
    private selected: ResolutionId = 'auto';
    private readonly framed = new ResolutionPolicy(
        ResolutionPolicy.ContainerStrategy.PROPORTION_TO_FRAME,
        ResolutionPolicy.ContentStrategy.SHOW_ALL
    );

    get resolution(): ResolutionId {
        if (sys.isNative) {
            const size = resolutionSize(this.selected);
            const window = screen.windowSize;
            if (size && (size.width !== window.width || size.height !== window.height)) return 'auto';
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
            if (this.selected !== 'auto') this.setResolution('auto');
            this.frameStyle.remove();
            this.frameStyle = null;
            view.off('canvas-resize', this.syncRenderSize, this);
        }
    }

    private fitSubframe = () => {
        if (screen.fullScreen()) return;
        const dpr = screen.devicePixelRatio;
        screen.windowSize = new Size(window.innerWidth * dpr, window.innerHeight * dpr);
    };

    setResolution(id: ResolutionId): boolean {
        const size = resolutionSize(id);
        const applied = !size || (sys.isNative
            ? nativeWindow.theEndSetWindowResolution?.(size.width, size.height) === true
            : !!this.frameStyle);
        if (applied) this.selected = id;
        // A proportional container makes Cocos read the fitted CSS bounds for
        // layout and input. Keep the game's original responsive design coordinates.
        const framedSize = this.frameStyle && resolutionSize(this.selected);
        if (this.frameStyle) {
            this.frameStyle.textContent = framedSize ? `
                #Cocos3dGameContainer {
                    width: min(100vw, ${100 * framedSize.width / framedSize.height}vh) !important;
                    height: min(100vh, ${100 * framedSize.height / framedSize.width}vw) !important;
                }` : '';
        }
        view.setDesignResolutionSize(DESIGN_WIDTH, DESIGN_HEIGHT, framedSize ? this.framed : ResolutionPolicy.SHOW_ALL);
        // A change between two presets need not dispatch a browser resize.
        view.emit('canvas-resize');
        return applied;
    }

    private syncRenderSize(): void {
        const target = director.root?.mainWindow;
        const canvas = game.canvas;
        if (!target || !canvas) return;
        const display = screen.windowSize;
        const { width, height } = framebufferSize(
            this.selected,
            display,
            !sys.isMobile,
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
