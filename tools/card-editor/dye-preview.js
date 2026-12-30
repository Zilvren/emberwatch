import { dyeFrame, dyePalette, drawDye } from '/shared/card-dye.js';
import { dyePaper, paperHeight, paperWidth } from '/shared/dye-paper.js';
import { dividerLayout, suitNames } from '/shared/suit-face.js';
import { dieBand, face } from './faces.js';

export function inkLabel(key) {
    const [, suit, tone] = /^([a-z]+)([A-Z].+)$/.exec(key);
    const mark = {spade:'♠', diamond:'♦', club:'♣', heart:'♥'}[suit];
    const shade = {Shadow:'墨影', Deep:'深墨', Ink:'本色', Wash:'浅墨', Edge:'墨缘', Glint:'亮点'};
    return suitNames[mark] + ' · ' + shade[tone];
}

export function dyeStage(tables) {
    const card = tables['four-suit-cards'].find(row => row.code === 'B1');
    return `<div class="motion-stage"><div class="dye-card">
        ${face(card, {hand:true, profession:'magician', data:tables})}
        <canvas data-ink aria-hidden="true" width="348" height="516"></canvas>
        <canvas data-drop aria-hidden="true" width="348" height="516"></canvas>
    </div></div>`;
}

function brush(ctx, colors) {
    return {
        begin(i, a) { ctx.beginPath(); ctx.fillStyle = colors[i]; ctx.globalAlpha = a; },
        moveTo: (x,y) => ctx.moveTo(x,y),
        lineTo: (x,y) => ctx.lineTo(x,y),
        ellipse: (x,y,rx,ry) => ctx.ellipse(x,y,rx,ry,0,0,2*Math.PI),
        fill() { ctx.closePath(); ctx.fill(); },
    };
}

let field;
function makeStroke(canvas, colors) {
    const host = canvas.closest('.dye-card');
    // Match the native print stack: ink below trim, curtain, cost and die. Only the returning drop is in front.
    host.querySelector('.face-rim').before(canvas);
    const ctx = canvas.getContext('2d');
    const front = host.querySelector('canvas[data-drop]').getContext('2d');
    const pen = brush(ctx, colors), drop = brush(front, colors);
    const print = document.createElement('canvas');
    print.width = paperWidth;
    print.height = paperHeight;
    const wash = print.getContext('2d');
    const pixels = wash.createImageData(paperWidth, paperHeight);
    const tones = colors.map(hex => [1,3,5].map(i => parseInt(hex.slice(i, i+2), 16)));
    field ??= dyePaper();
    // The workshop diagram shows timing and edge falloff. Native lighting also samples the painting.
    return (frame, cfg, stampY) => {
        ctx.clearRect(0,0,canvas.width,canvas.height);
        front.clearRect(0,0,canvas.width,canvas.height);
        if (frame.t >= 1) return;
        if (frame.wet > 0) {
            for (let i=0; i<field.length; i+=4) {
                const d = frame.reach - field[i];
                const edge = Math.max(0,1-Math.abs(d-2)/4);
                const v = 1 + field[i+1]/255 + cfg.rim * (edge*2 + Math.max(0, 1-Math.abs(d-13)/23));
                const a = Math.floor(v);
                for (let c=0;c<3;c++) pixels.data[i+c] = tones[a][c]*(1+a-v)+tones[a+1][c]*(v-a);
                pixels.data[i+3] = field[i+2]*frame.wet*cfg.pigment*(.53+.45*edge)*Math.max(0,Math.min(1,(d+5)/9));
            }
            wash.putImageData(pixels,0,0);
            ctx.drawImage(print,canvas.width/2-paperWidth,stampY-2*(paperHeight-8),paperWidth*2,paperHeight*2);
        }
        for (const layer of [ctx, front]) {
            layer.save();
            layer.translate(canvas.width/2,stampY);
            layer.scale(2,-2);
        }
        drawDye(frame,cfg,pen,drop);
        ctx.restore();
        front.restore();
    };
}

export function dyePreviewFrame(host, tables, action, seconds) {
    const canvas = host.querySelector('.dye-card canvas[data-ink]');
    if (!canvas) return 0;
    const cfg = tables.motion.dye;
    const suit = action === 'inspect' ? '♥' : action;
    const duration = cfg.duration * (action === 'inspect' ? 4 : 1);
    const f = dyeFrame(Math.min(1, seconds/duration),cfg);
    const y = (dividerLayout(tables.theme.layout.dividerY).centerY + 1.75) / 340;
    canvas.drawStroke ??= makeStroke(canvas,dyePalette(tables.theme.layers.CardDye,suit));
    canvas.drawStroke(f,cfg,y*canvas.height);
    if (f.stamped && !canvas.dataset.stamped) {
        host.querySelector('.die-divider').outerHTML = dieBand(tables,suit,false);
        // Leave the atlas clipped in its original band. Give the die room to rise over the print.
        const band = host.querySelector('.die-divider');
        const stamp = band.cloneNode(false);
        stamp.removeAttribute('data-die-frame');
        stamp.style.overflow = 'visible';
        stamp.append(band.querySelector('[data-die-suit]'));
        band.before(stamp);
        canvas.dataset.stamped = suit;
    }
    const die = host.querySelector('[data-die-suit]');
    if (die) {
        die.style.transformBox = 'fill-box';
        die.style.transformOrigin = 'center';
        die.style.transform = `translateY(${-f.shiftY*3}%) scale(${f.scaleX},${f.scaleY})`;
    }
    return duration;
}
