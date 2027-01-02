import shader from '/shared/title-window-shader.js';

// A single small render target survives slider changes. The full-size artwork is
// uploaded once, and the native titleWindow function works in original plate UVs.
let renderer;
function makeRenderer() {
    const canvas = document.createElement('canvas');
    canvas.width = 820;
    canvas.height = 516;
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false });
    if (!gl) return null;
    const program = gl.createProgram();
    function compile(type, text) {
        const stage = gl.createShader(type);
        gl.shaderSource(stage, text);
        gl.compileShader(stage);
        if (!gl.getShaderParameter(stage, gl.COMPILE_STATUS))
            throw Error(gl.getShaderInfoLog(stage));
        gl.attachShader(program, stage);
        gl.deleteShader(stage);
    }
    compile(
        gl.VERTEX_SHADER,
        `#version 300 es
        void main() {
            vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
            gl_Position = vec4(p,0.,1.);
        }`
    );
    compile(
        gl.FRAGMENT_SHADER,
        `#version 300 es
        precision highp float;
        uniform sampler2D plate;
        uniform vec4 night;
        out vec4 color;
        ${shader}
        void main() {
            vec2 uv = vec2(gl_FragCoord.x+1500.,516.-gl_FragCoord.y)/vec2(2560.,1440.);
            color = vec4(titleWindow(texture(plate,uv).rgb,uv,night),1.);
        }`
    );
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
        throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const uniform = gl.getUniformLocation(program, 'night');
    let source = '';
    canvas.addEventListener('webglcontextlost', () => {
        renderer = undefined;
    });
    return (image, night) => {
        if (image.src !== source) {
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
            source = image.src;
        }
        gl.uniform4fv(uniform, night);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        return canvas;
    };
}

export function drawTitleWindow(context, image, night) {
    if (!image.complete || !image.naturalWidth) return;
    if (renderer === undefined) renderer = makeRenderer();
    if (!renderer) return;
    const window = renderer(image, night);
    const scale = context.canvas.width / image.naturalWidth;
    context.drawImage(window, 1500 * scale, 0, window.width * scale, window.height * scale);
}
