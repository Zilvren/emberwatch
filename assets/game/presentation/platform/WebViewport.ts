import { _decorator, Component, ResolutionPolicy, screen, Size, sys, view } from 'cc';
const { ccclass, property } = _decorator;

const DESIGN_WIDTH = 1440;
const DESIGN_HEIGHT = 900;

@ccclass('WebViewport')
export class WebViewport extends Component {
    @property
    frameGameOnDesktop = false;

    private frameStyle: HTMLStyleElement | null = null;
    private syncTimer: number | null = null;
    private rafId: number | null = null;

    onEnable(): void {
        const host = typeof document !== 'undefined' && document.getElementById('GameDiv');
        if (!host) {
            if (this.frameGameOnDesktop) view.setDesignResolutionSize(DESIGN_WIDTH, DESIGN_HEIGHT, ResolutionPolicy.SHOW_ALL);
            return;
        }

        if (this.frameGameOnDesktop && !sys.isMobile) {
            host.removeAttribute('cc_exact_fit_screen');
            this.frameStyle = document.createElement('style');
            // CRITICAL: Never set `!important` on #GameDiv width/height!
            // In Cocos SubFrame mode, `screen.windowSize = ...` sizes `#GameDiv` inline and sets
            // `#Cocos3dGameContainer` to 100%x100% of `#GameDiv`. Centering `#GameDiv` inside `body`
            // keeps CSS box, WebGL framebuffer, and pointer coordinates 1:1 across any window stretch.
            this.frameStyle.textContent = `
                html, body {
                    width: 100%;
                    height: 100%;
                    margin: 0;
                    padding: 0;
                    overflow: hidden;
                    background: #141218;
                    display: flex !important;
                    align-items: center !important;
                    justify-content: center !important;
                }
                #GameDiv {
                    position: relative !important;
                    margin: 0 !important;
                    padding: 0 !important;
                    border: 0 !important;
                    border-radius: 0 !important;
                    box-sizing: content-box !important;
                    flex: 0 0 auto;
                    background: #141218;
                    overflow: hidden;
                    box-shadow: 0 12px 44px rgba(0, 0, 0, 0.58);
                }
                #Cocos3dGameContainer, #GameCanvas {
                    width: 100% !important;
                    height: 100% !important;
                    display: block;
                }
            `;
            document.head.appendChild(this.frameStyle);
        }

        window.addEventListener('resize', this.scheduleResize);
        window.visualViewport?.addEventListener('resize', this.scheduleResize);
        screen.on('fullscreen-change', this.scheduleResize);
        this.resize();
        // Re-sync once after scene start() finishes (e.g., after GameDirector calls setDesignResolutionSize).
        if (typeof window !== 'undefined') {
            this.syncTimer = window.setTimeout(this.resize, 80);
        }
    }

    onDisable(): void {
        if (this.syncTimer !== null && typeof window !== 'undefined') {
            window.clearTimeout(this.syncTimer);
            this.syncTimer = null;
        }
        if (this.rafId !== null && typeof window !== 'undefined') {
            window.cancelAnimationFrame(this.rafId);
            this.rafId = null;
        }
        if (this.frameStyle) {
            this.frameStyle.remove();
            this.frameStyle = null;
            view.setDesignResolutionSize(DESIGN_WIDTH, DESIGN_HEIGHT, ResolutionPolicy.SHOW_ALL);
        }
        if (typeof window !== 'undefined') {
            window.removeEventListener('resize', this.scheduleResize);
            window.visualViewport?.removeEventListener('resize', this.scheduleResize);
        }
        screen.off('fullscreen-change', this.scheduleResize);
    }

    private scheduleResize = () => {
        this.resize();
        if (typeof window === 'undefined') return;
        if (this.rafId !== null) window.cancelAnimationFrame(this.rafId);
        // Re-run on next animation frame so continuous drag-resize settles with exact final dimensions.
        this.rafId = window.requestAnimationFrame(() => {
            this.rafId = null;
            this.resize();
        });
    };

    private resize = () => {
        if (typeof window === 'undefined' || typeof document === 'undefined') return;
        const dpr = screen.devicePixelRatio || window.devicePixelRatio || 1;
        const availW = Math.max(320, Math.floor(window.innerWidth));
        const availH = Math.max(200, Math.floor(window.innerHeight));

        if (this.frameGameOnDesktop && !sys.isMobile) {
            if (!screen.fullScreen()) {
                // Exact 8:5 (16:10 === 1440:900) integer CSS dimensions -> zero aspect error, zero stretch, 1:1 pointer hit!
                const unit = Math.max(40, Math.floor(Math.min(availW / 8, availH / 5)));
                const cssW = unit * 8;
                const cssH = unit * 5;
                screen.windowSize = new Size(Math.round(cssW * dpr), Math.round(cssH * dpr));
            }
            view.setDesignResolutionSize(DESIGN_WIDTH, DESIGN_HEIGHT, ResolutionPolicy.SHOW_ALL);
            return;
        }

        if (!screen.fullScreen()) {
            screen.windowSize = new Size(Math.round(availW * dpr), Math.round(availH * dpr));
        }
    };
}
