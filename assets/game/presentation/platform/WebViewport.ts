import { _decorator, Component, ResolutionPolicy, screen, Size, sys, view } from 'cc';
const { ccclass, property } = _decorator;

@ccclass('WebViewport')
export class WebViewport extends Component {
    @property
    frameGameOnDesktop = false;

    private frameStyle: HTMLStyleElement | null = null;
    private readonly framePolicy = new ResolutionPolicy(
        ResolutionPolicy.ContainerStrategy.PROPORTION_TO_FRAME,
        ResolutionPolicy.ContentStrategy.SHOW_ALL,
    );

    onEnable(): void {
        const host = typeof document !== 'undefined' && document.getElementById('GameDiv');
        if (this.frameGameOnDesktop && host && !sys.isMobile) {
            this.frameStyle = document.createElement('style');
            this.frameStyle.textContent = `
                html, body { background: #1b191e; }
                #GameDiv {
                    --frame-border: clamp(6px, 1.5vmin, 20px);
                    position: absolute;
                    inset: 0;
                    margin: auto;
                    max-width: calc(1280px + 2 * var(--frame-border));
                    max-height: calc(800px + 2 * var(--frame-border));
                    box-sizing: border-box;
                    background: #1b191e;
                    border: var(--frame-border) solid #1b191e;
                }
            `;
            document.head.appendChild(this.frameStyle);
            // Cocos measures GameDiv when sizing the canvas and mapping pointer coordinates.
            window.addEventListener('resize', this.resizeFrame);
            this.resizeFrame();
            return;
        }

        if (this.frameGameOnDesktop) view.setDesignResolutionSize(1440, 900, ResolutionPolicy.SHOW_ALL);
        if (!host) return;
        window.addEventListener('resize', this.resize);
        this.resize();
    }

    onDisable(): void {
        if (this.frameStyle) {
            window.removeEventListener('resize', this.resizeFrame);
            this.frameStyle.remove();
            this.frameStyle = null;
            view.setDesignResolutionSize(1440, 900, ResolutionPolicy.SHOW_ALL);
        }
        if (typeof window !== 'undefined') window.removeEventListener('resize', this.resize);
    }

    private resizeFrame = () => {
        view.setDesignResolutionSize(1440, 900, this.framePolicy);
    };

    private resize = () => {
        const dpr = screen.devicePixelRatio;
        screen.windowSize = new Size(window.innerWidth * dpr, window.innerHeight * dpr);
    };
}
