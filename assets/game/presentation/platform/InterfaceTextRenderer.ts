import {
    BitmapFont,
    Director,
    director,
    EffectAsset,
    gfx,
    type IAssembler,
    type IAssemblerManager,
    Label,
    Material,
    Node,
    Texture2D,
    UITransform,
    view,
} from 'cc';
import { interfaceTextScale } from './InterfaceTextScale';

// Pink 4's canvas assembler selects its raster scale in updateProcessingData.
// Delegate the original layout, glyph drawing, vertex creation and texture upload.
// Keep this version-specific extension local to the playable scene.
type TextStyle = {
    fontScale: number;
    fontSize: number;
    isOutlined: boolean;
    outlineWidth: number;
    hasShadow: boolean;
    shadowBlur: number;
    shadowOffsetX: number;
    shadowOffsetY: number;
    underlineHeight: number;
};
type TextLayout = { lineHeight: number };
type TextOutput = {
    canvasSize: { width: number; height: number };
    nodeContentSize: { width: number; height: number };
};
type CanvasAssembler = IAssembler & {
    updateProcessingData(
        style: TextStyle,
        layout: TextLayout,
        output: TextOutput,
        render: unknown,
        label: Label,
        box: UITransform
    ): void;
    generateVertexData(style: TextStyle, output: TextOutput, render: unknown): void;
};

export function installInterfaceText(
    root: Node,
    effect: EffectAsset | null,
    hand?: Node
): (() => void) | undefined {
    const api = director.root?.device.gfxAPI;
    const previous = Label.Assembler;
    if (
        !effect ||
        !api ||
        api === gfx.API.GLES2 ||
        api === gfx.API.WEBGL ||
        !previous?.getAssembler
    )
        return;
    const material = new Material();
    material.initialize({ effectAsset: effect });
    const adapters = new Map<IAssembler, IAssembler>();
    let disposed = false;

    const adapt = (source: CanvasAssembler) => {
        const adapter: CanvasAssembler = Object.create(source);
        // Pink caps automatic font scaling at 100 px. For fixed-size headings
        // above that threshold, express the drawing metrics in raster pixels.
        // Return to layout units before the engine places the quad or sizes the node.
        const headings = new WeakMap<TextOutput, UITransform>();
        if (typeof source.generateVertexData === 'function') {
            adapter.generateVertexData = (style, output, render) => {
                const box = headings.get(output);
                if (box) {
                    output.nodeContentSize.width = box.width;
                    output.nodeContentSize.height = box.height;
                    headings.delete(output);
                }
                source.generateVertexData(style, output, render);
            };
        }
        adapter.updateProcessingData = function (style, layout, output, render, label, box) {
            source.updateProcessingData.call(this, style, layout, output, render, label, box);
            if (disposed || label.customMaterial !== material) return;
            style.fontScale = interfaceTextScale(
                style.fontScale,
                outputScale,
                label.node.scale.x,
                box.width,
                box.height
            );
            const scale = style.fontScale;
            if (
                typeof source.generateVertexData === 'function' &&
                label.overflow === Label.Overflow.SHRINK &&
                !label.enableWrapText &&
                style.fontSize < 100 &&
                scale * style.fontSize > 100 &&
                scale * Math.max(box.width, box.height) <= 2048
            ) {
                headings.set(output, box);
                style.fontScale = 1;
                style.fontSize *= scale;
                layout.lineHeight *= scale;
                style.underlineHeight *= scale;
                if (style.isOutlined) style.outlineWidth *= scale;
                if (style.hasShadow) {
                    style.shadowBlur *= scale;
                    style.shadowOffsetX *= scale;
                    style.shadowOffsetY *= scale;
                }
                output.canvasSize.width = output.nodeContentSize.width = box.width * scale;
                output.canvasSize.height = output.nodeContentSize.height = box.height * scale;
            }
            const texture = label.ttfSpriteFrame?.texture;
            if (
                texture instanceof Texture2D &&
                texture.getSamplerInfo().mipFilter !== gfx.Filter.LINEAR
            )
                texture.setMipFilter(Texture2D.Filter.LINEAR);
        };
        adapters.set(source, adapter);
        return adapter;
    };

    const manager: IAssemblerManager = {
        getAssembler(component) {
            const original = previous.getAssembler(component) as CanvasAssembler;
            if (
                disposed ||
                !(component instanceof Label) ||
                typeof original?.updateProcessingData !== 'function' ||
                component.cacheMode !== Label.CacheMode.NONE ||
                component.font instanceof BitmapFont ||
                !component.node.isChildOf(root) ||
                (hand && component.node.isChildOf(hand)) ||
                (component.customMaterial && component.customMaterial !== material)
            )
                return original;
            if (!component.customMaterial) component.customMaterial = material;
            return adapters.get(original) ?? adapt(original);
        },
    };

    // Use the selected framebuffer, even if a CSS window scales it for display.
    function rasterScale() {
        const target = director.root?.mainWindow;
        if (!target?.width || !target.height) return view.getScaleX();
        return Math.min(target.width / 1440, target.height / 900);
    }
    let outputScale = rasterScale();
    Label.Assembler = manager;
    const refresh = () => {
        if (disposed || !root.isValid) return;
        outputScale = rasterScale();
        for (const label of root.getComponentsInChildren(Label)) {
            if (label.enabledInHierarchy && label.string && (!hand || !label.node.isChildOf(hand)))
                label.updateRenderData(true);
        }
    };
    const resize = () => {
        director.off(Director.EVENT_AFTER_UPDATE, refresh);
        director.once(Director.EVENT_AFTER_UPDATE, refresh);
    };
    view.on('canvas-resize', resize);
    refresh();
    return () => {
        disposed = true;
        director.off(Director.EVENT_AFTER_UPDATE, refresh);
        view.off('canvas-resize', resize);
        if (Label.Assembler === manager) Label.Assembler = previous;
        adapters.clear();
        material.destroy();
    };
}
