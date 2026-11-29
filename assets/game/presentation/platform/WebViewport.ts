import { _decorator, Component, ResolutionPolicy, screen, Size, sys, view } from 'cc';
const { ccclass, property } = _decorator;

@ccclass('WebViewport')
export class WebViewport extends Component {
    @property
    frameGameOnDesktop = false;

    private frameStyle: HTMLStyleElement | null = null;

    onEnable(): void {
        const host = typeof document !== 'undefined' && document.getElementById('GameDiv');
        if (this.frameGameOnDesktop && host && !sys.isMobile) {
            this.frameStyle = document.createElement('style');
            this.frameStyle.textContent = `
                #GameDiv {
                    box-sizing: border-box;
                    background: #1b191e;
                    border: clamp(6px, 1.5vmin, 20px) solid #1b191e;
                }
                #Cocos3dGameContainer { max-width: 1280px; max-height: 800px; }
            `;
            document.head.appendChild(this.frameStyle);
            // Cocos measures this centered container for both its framebuffer and pointer coordinates.
            view.setDesignResolutionSize(1440, 900, new ResolutionPolicy(
                ResolutionPolicy.ContainerStrategy.PROPORTION_TO_FRAME,
                ResolutionPolicy.ContentStrategy.SHOW_ALL,
            ));
            return;
        }

        if (this.frameGameOnDesktop) view.setDesignResolutionSize(1440, 900, ResolutionPolicy.SHOW_ALL);
        if (!host) return;
        window.addEventListener('resize', this.resize);
        this.resize();
    }

    onDisable(): void {
        if (this.frameStyle) {
            this.frameStyle.remove();
            this.frameStyle = null;
            view.setDesignResolutionSize(1440, 900, ResolutionPolicy.SHOW_ALL);
        }
        if (typeof window !== 'undefined') window.removeEventListener('resize', this.resize);
    }

    private resize = () => {
        const dpr = screen.devicePixelRatio;
        screen.windowSize = new Size(window.innerWidth * dpr, window.innerHeight * dpr);
    };
}
