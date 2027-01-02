import { load, surface } from './stage.js';
import { shade, foreground, petals } from './field.js';
import { travelBag } from './backpack/travel-bag.js';
import { reclining } from './backpack/reclining.js';
import { drawPanel, drawRow, drawNext } from './rewards.js';
import * as gold from './gold-light.js';
import { goldTrails } from './gold-trails.js';
import { moonlight } from './blue-light.js';
import { scarlet } from './red-light.js';

// Off-line adapter for the backpack, static halos and fallback sprite sheets.
function stage() {
  const layers = [];
  const group = () => ({
    active: true, position: { x: 0, y: 0 }, scale: { x: 1, y: 1 },
    setPosition(x, y) { this.position = typeof x === 'object' ? x : { x, y }; },
    setScale(x, y) { this.scale = typeof x === 'object' ? x : { x, y }; }
  });
  function sprite(parent, name, image) {
    const layer = {
      node: group(), name, image, color: [1, 1, 1, 1],
      view: { spriteFrame: { texture: { uploadData() {} } } },
      tint(r, g, b, a = 1) { layer.color = [r / 255, g / 255, b / 255, a]; }
    };
    layers.push(layer);
    return layer;
  }
  function grid(layer, columns, rows, deform, prepare) {
    const { width, height } = layer.image;
    const points = [], back = [], front = [];
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= columns; i++) {
      const u = i / columns, v = j / rows, p = points.length;
      const point = { u, v, x: u * width, y: v * height };
      prepare?.(point);
      point.u = point.x / width;
      point.v = point.y / height;
      points.push(point);
      if (i < columns && j < rows) {
        const q = p + columns + 1;
        (point.behind ? back : front).push(q, q + 1, p, q + 1, p + 1, p);
      }
    }
    layer.mesh = { points, deform, indices: new Uint16Array(back.concat(front)) };
  }
  return { layers, grid, group, sprite };
}

async function backpack(clip) {
  const { width: w, height: h } = clip.raster;
  const scene = stage(), sheet = await load(reclining.image);
  shade(scene, null, { x: 0, y: 0, scale: 1 }, sheet, reclining);
  const bag = travelBag(scene, null, sheet, reclining);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true });
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, `attribute vec4 vertex; attribute float light; varying vec3 uv;
      void main(){gl_Position=vec4(vertex.xy,0.,1.);uv=vec3(vertex.zw,light);}`],
    [gl.FRAGMENT_SHADER, `precision highp float; varying vec3 uv; uniform sampler2D img; uniform vec4 tint;
      void main(){gl_FragColor=texture2D(img,uv.xy)*vec4(tint.rgb*uv.z,1.)*tint.a;}`],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  gl.useProgram(program);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  for (const [name, length, offset] of [['vertex', 4, 0], ['light', 1, 16]]) {
    const loc = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, length, gl.FLOAT, false, 20, offset);
  }
  const color = gl.getUniformLocation(program, 'tint');
  const passes = scene.layers.map(layer => {
    if (!layer.mesh) scene.grid(layer, 1, 1, () => {});
    const { points, indices, deform } = layer.mesh;
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, layer.image);
    for (const edge of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, edge, gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);
    const vertices = new Float32Array(points.length * 5);
    return () => {
      const { x, y } = layer.node.position;
      points.forEach((p, i) => {
        const out = { x: p.x, y: p.y, light: 1 };
        deform(p, out);
        vertices.set([(x + out.x - layer.image.width / 2) * 2 / clip.width,
          (y - out.y + layer.image.height / 2) * 2 / clip.height, p.u, p.v, out.light], 5 * i);
      });
      gl.uniform4fv(color, layer.color);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STREAM_DRAW);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STREAM_DRAW);
      gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
    };
  });
  return (ctx, t) => {
    bag.sample(t);
    gl.clear(gl.COLOR_BUFFER_BIT);
    for (const draw of passes) draw();
    ctx.drawImage(canvas, 0, 0);
  };
}

function lightLayers(id) {
  const scene = stage(), root = scene.group();
  const draw = id === 'rare' ? moonlight(scene, root, gold.lightMap)
    : id === 'scarce' ? goldTrails(scene, root, gold) : scarlet(scene, root, gold.lightMap);
  return { layers: scene.layers, draw };
}

export function halo(id) {
  return lightLayers(id).layers[0].image;
}

function light(id, clip, w, h) {
  const { layers, draw } = lightLayers(id);
  return (ctx, t) => {
    draw(t + clip.offset);
    ctx.translate(w / 2, h / 2);
    ctx.scale(w / clip.width, h / clip.height);
    for (const { node, image, color } of layers) {
      if (!node.active) continue;
      ctx.save();
      ctx.scale(node.scale.x, node.scale.y);
      ctx.globalAlpha = color[3];
      ctx.drawImage(image, -image.width / 2, -image.height / 2);
      ctx.restore();
    }
  };
}

export async function bake(id, clip) {
  if (id === 'closed' || id === 'opened') {
    const draw = await backpack(clip);
    return surface(clip.raster.width, clip.raster.height, ctx => draw(ctx, id === 'closed' ? 0 : clip.duration));
  }
  if (!clip) {
    const scene = stage();
    if (id === 'flowers') foreground(scene, null, await load('漫山遍野.png'));
    if (id === 'petal') petals(scene, null);
    if (scene.layers.length) return scene.layers[0].image;
    if (id === 'glint') return surface(48, 48, ctx => {
      ctx.translate(24, 24);
      for (let i = 0; i < 2; i++) {
        const ray = ctx.createLinearGradient(-22, 0, 22, 0);
        ray.addColorStop(0, '#c1edff00');
        ray.addColorStop(.5, '#fbfdff');
        ray.addColorStop(1, '#c1edff00');
        ctx.fillStyle = ray;
        ctx.fill(new Path2D('M-22 0 L0 -2 L22 0 L0 2Z'));
        ctx.rotate(Math.PI / 2);
      }
    });
    const art = await load('reward-art.png');
    const [w, h, draw] = { panel: [560, 716, drawPanel], row: [508, 82, drawRow],
      proceed: [214, 64, drawNext] }[id];
    return surface((w + 80) * 2, (h + 80) * 2, ctx => {
      ctx.scale(2, 2);
      ctx.translate(40, 40);
      draw(ctx, art);
    });
  }
  const [w, h] = id === 'pack' ? [clip.raster.cellWidth, clip.raster.cellHeight]
    : { rare: [216, 303], scarce: [264, 300], red: [264, 296] }[id];
  const draw = id === 'pack' ? await backpack(clip) : light(id, clip, w, h);
  const { columns, frames, duration } = clip;
  return surface(columns * w, Math.ceil(frames / columns) * h, ctx => {
    for (let i = 0; i < frames; i++) {
      ctx.save();
      ctx.translate(i % columns * w, Math.floor(i / columns) * h);
      ctx.clip(new Path2D(`M0 0 H${w} V${h} H0Z`));
      if (id === 'pack') ctx.translate((w - clip.raster.width) / 2, (h - clip.raster.height) / 2);
      draw(ctx, duration * i / (id === 'pack' ? frames - 1 : frames));
      ctx.restore();
    }
  });
}
