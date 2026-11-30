const {test} = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {WorkbenchPlane, sealRelief, sealFoot} = require('../tools/load-ts.cjs').createLoader()(
    path.resolve(__dirname,'../assets/game/presentation/ui/WorkbenchPlane.ts')
);
const close = (actual, expected) => assert.ok(Math.abs(actual-expected)<1e-6, actual+' ≠ '+expected);

for (const [format,w,h,pixel] of [['landscape',1440,900,1],['portrait',500,1020,.6],['panorama',1800,600,1]]) {
    test(format+' stamps use the tangent of the painted route plane', () => {
        const plane = new WorkbenchPlane(format,w,h,pixel,-w*.12,5);
        const rear = plane.stamp(0,110,1), front = plane.stamp(-124,-98,1);
        assert.ok(front.scaleX>rear.scaleX);
        assert.ok(front.scaleY/front.scaleX>rear.scaleY/rear.scaleX);
        for (const [x,y] of [[0,110],[-124,-98],[124,-98]]) {
            const ink=plane.stamp(x,y,1), step=.01;
            const left=plane.project(x-step,y), right=plane.project(x+step,y);
            const down=plane.project(x,y-step), up=plane.project(x,y+step);
            const theta=plane.angle*Math.PI/180, shear=ink.scaleX*Math.tan(ink.skew*Math.PI/180);
            close((right.x-left.x)/(2*step),Math.cos(theta)*ink.scaleX);
            close((right.y-left.y)/(2*step),Math.sin(theta)*ink.scaleX);
            close((up.x-down.x)/(2*step),Math.cos(theta)*shear-Math.sin(theta)*ink.scaleY);
            close((up.y-down.y)/(2*step),Math.sin(theta)*shear+Math.cos(theta)*ink.scaleY);
        }
    });
    test(format+' relief keeps the near edge in contact while opening the face', () => {
        const plane = new WorkbenchPlane(format,w,h,pixel,-w*.12,5);
        const positions = [[0,110],[-124,-98],[124,-98]];
        const faces = positions.map(([x,y]) => {
            const p = plane.stamp(x,y,1), face = sealRelief(p);
            assert.ok(face.ratio>.76 && face.ratio<.88 && face.ratio>p.scaleY/p.scaleX);
            close(face.x + sealFoot*Math.tan(face.skew*Math.PI/180),sealFoot*Math.tan(p.skew*Math.PI/180));
            close(face.contactY,sealFoot*p.scaleY/p.scaleX);
            close(face.y + sealFoot*face.ratio - face.contactY,2.5);
            return face;
        });
        assert.ok(faces[1].ratio>faces[0].ratio);
    });
    test(format+' ink lines meet the visible rim without crossing the glyph', () => {
        const plane = new WorkbenchPlane(format,w,h,pixel,-w*.12,5);
        for (const [x,y,dx,dy] of [[0,110,-1,-.42],[-124,-98,.37,1],[124,-98,-.37,1]]) {
            const p = plane.stamp(x,y,1.1), face = sealRelief(p);
            const point = plane.rimPoint(x,y,1.1,dx,dy), visible = plane.project(point.x,point.y);
            const theta = plane.angle*Math.PI/180;
            const sx = (visible.x-p.position.x)/p.scaleX, sy = (visible.y-p.position.y)/p.scaleX;
            const inkY = (-sx*Math.sin(theta)+sy*Math.cos(theta)-face.y)/face.ratio;
            const inkX = sx*Math.cos(theta)+sy*Math.sin(theta)-face.x-Math.tan(face.skew*Math.PI/180)*inkY;
            close(Math.hypot(inkX,inkY-14),39.5);
            close(inkX/(inkY-14),dx/dy);
        }
    });
}
test('a narrow ink area fits the near row and its minimum click targets',()=>{
    const plane=new WorkbenchPlane('landscape',1000,670,.69,-180,0);
    const anchors=[{x:0,y:85},{x:-154,y:-78},{x:154,y:-78}].map(p=>({...p,width:148,height:126}));
    const rowDepth=1.4/plane.depthScale, halfWidth=198, minHit=50;
    const fit=plane.fit(anchors,1,rowDepth,halfWidth,-170,170,minHit);
    assert.ok(fit>.5 && fit<1);
    for(const a of anchors){
        const p=plane.stamp(a.x*fit,a.y*rowDepth*fit,fit);
        const hw=Math.max(a.width+8,minHit/p.scaleX)/2, hh=Math.max(a.height+10,minHit/p.scaleX)/2;
        const t=plane.angle*Math.PI/180;
        for(const ix of [-hw,hw]) for(const iy of [-hh,hh]){
            const across=ix*p.scaleX, depth=iy*p.scaleX;
            assert.ok(Math.abs(p.position.x+Math.cos(t)*across-Math.sin(t)*depth)<=halfWidth+1e-6);
            assert.ok(Math.abs(p.position.y+Math.sin(t)*across+Math.cos(t)*depth)<=170+1e-6);
        }
    }
});
