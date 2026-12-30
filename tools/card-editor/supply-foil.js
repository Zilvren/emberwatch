// The stage, zoom and comparison share one renderer and the game's exact F1 coating.
const previews = new Set();
const width = 448, height = 680;
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let renderer, frame;

async function build() {
    const source = await fetch('/art/supply-foil.effect').then((r) => r.text());
    const coating = source.split('// BEGIN shared foil')[1].split('// END shared foil')[0];
    const surface = document.createElement('canvas');
    surface.width = width;
    surface.height = height;
    const gl = surface.getContext('webgl2', { premultipliedAlpha: false, antialias: false });
    if (!gl) return null;
    const program = gl.createProgram();
    function attach(type, code) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, '#version 300 es\nprecision highp float;\n' + code);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
        gl.attachShader(program, shader);
        gl.deleteShader(shader);
    }
    attach(gl.VERTEX_SHADER, `out vec2 uv;
        void main() {
            vec2 p = vec2(gl_VertexID == 1 ? 2. : 0., gl_VertexID == 2 ? 2. : 0.);
            uv = vec2(p.x, 1. - p.y);
            gl_Position = vec4(p * 2. - 1., 0., 1.);
        }`);
    attach(gl.FRAGMENT_SHADER, `in vec2 uv; uniform float seconds; out vec4 pixel;
        ${coating}
        void main() { pixel = foilLayer(uv, seconds); }`);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const time = gl.getUniformLocation(program, 'seconds');
    return function draw(now) {
        gl.uniform1f(time, motion.matches ? 4.64 : now / 1000);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        for (const ctx of previews) ctx.drawImage(surface, 0, 0);
        frame = !motion.matches && previews.size ? requestAnimationFrame(draw) : 0;
    };
}

function refresh(draw) {
    if (draw && !frame && previews.size) frame = requestAnimationFrame(draw);
}
motion.addEventListener('change', () => renderer?.then(refresh));
customElements.define('supply-foil', class extends HTMLElement {
    async connectedCallback() {
        renderer ??= build().catch((err) => {
            console.warn('闪卡预览使用静态反光', err);
            return null;
        });
        const draw = await renderer;
        if (!this.isConnected || this.context) return;
        if (!draw) return this.classList.add('static');
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        this.replaceChildren(canvas);
        this.context = canvas.getContext('2d');
        this.context.globalCompositeOperation = 'copy';
        previews.add(this.context);
        refresh(draw);
    }
    disconnectedCallback() {
        previews.delete(this.context);
        this.context = null;
        if (!previews.size) {
            cancelAnimationFrame(frame);
            frame = 0;
        }
    }
});
