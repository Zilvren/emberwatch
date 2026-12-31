// Standalone UI material for the live review. One set of masks, four material
// families per prop. Only palette uniforms vary; the four native alpha shapes
// and their ink strokes are supplied by the approved A drawing.
export const palettes=[
    {name:'月光原稿',note:'蓝灰与银'},
    {name:'海青与栗棕',note:'栗棕包 · 青毯',
     deck:'#145a6b',leather:'#985436',roll:'#288582',paper:'#eacb93',mountain:'#387184',metal:'#babac0'},
    {name:'绯红与象牙',note:'酒红包 · 米白毯',
     deck:'#8a2e40',leather:'#942d41',roll:'#d6b985',paper:'#eee0bd',mountain:'#6a4560',metal:'#dcb16c'},
    {name:'松绿与蜜金',note:'松绿包 · 金毯',
     deck:'#226554',leather:'#246348',roll:'#d3994d',paper:'#e2d5ac',mountain:'#366853',metal:'#adc1bd'}
];
const vertex=`
 attribute vec2 pos;
 varying vec2 uv;
 void main() {
    uv=vec2(pos.x,-pos.y)*0.5+0.5;
    gl_Position=vec4(pos,0.0,1.0);
 }`;
const fragment=`
 precision highp float;
 varying vec2 uv;
 uniform sampler2D art;
 uniform int slot;
 uniform vec3 deck, leather, roll, paper, mountain, metal;
 // Keep the original value gradations on each side of the material's local midtone.
 vec3 dye(vec3 pigment,float l,float mid) {
    vec3 shade=mix(vec3(0.044,0.048,0.093),pigment,clamp((l-0.042)/(mid-0.042),0.,1.));
    return mix(shade,vec3(1.,0.979,0.917),clamp((l-mid)/(1.-mid),0.,1.));
 }
 void main(){
    vec4 src=texture2D(art,uv);
    vec3 c=src.rgb;
    float y=dot(c,vec3(0.2126,0.7152,0.0722));
    float blue=c.b-c.r;
    float teal=c.g-c.r;
    vec3 ink=c;
    if(slot==0) {
        // Do not paint over the blade or the ivory edges of the three cards.
        float face=smoothstep(.042,.096,teal)*smoothstep(.067,.14,blue);
        ink=mix(c,dye(deck,y,.238),face);
    } else if(slot==1) {
        // The blanket is greener than its straps; keep the brass buckle separate.
        float cloth=smoothstep(.058,.099,teal)*(1.-smoothstep(.273,.324,uv.y));
        float hide=smoothstep(-.043,.018,blue)*smoothstep(.058,.135,y)*smoothstep(.19,.306,uv.y);
        float strap=1.-smoothstep(.022,.101,blue);
        ink=mix(c,dye(leather,y,.242)*(1.-.28*strap),hide);
        ink=mix(ink,dye(roll,y,.395),cloth);
    } else if(slot==2) {
        float trail=smoothstep(.054,.135,c.r-c.g);
        float sheet=smoothstep(.018,.078,c.r-c.b)*smoothstep(.30,.59,y);
        ink=mix(c,dye(paper,y,.776),sheet);
        ink=mix(ink,dye(mountain,y,.395),smoothstep(.027,.091,blue));
        ink=mix(ink,dye(vec3(.62,.192,.168),y,.38),trail);
    } else {
        // Midtone of the polished teeth. Leave the central hole and gold rim alone.
        float teeth=smoothstep(.20,.347,y)*(1.-smoothstep(.06,.158,c.r-c.b));
        ink=mix(c,dye(metal,y,.673),teeth);
    }
    gl_FragColor=vec4(ink,src.a);
 }`;

// The four material previews are cached as Cocos frames. No per-frame readback,
// recolouring of the battle canvas, or changes to the original PNG.
export function buildPaletteFrames(art) {
    const surface=document.createElement('canvas');
    surface.width=art[0].width;
    surface.height=art[0].height;
    const gl=surface.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:false});
    if(!gl)throw Error('WebGL is required to preview the navigation materials');
    const program=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
        const shader=gl.createShader(type);
        gl.shaderSource(shader,source);
        gl.compileShader(shader);
        if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
        gl.attachShader(program,shader);
        gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const buffer=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    const position=gl.getAttribLocation(program,'pos');
    gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);
    gl.enableVertexAttribArray(position);
    const texture=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    const frames=palettes.map((palette,index)=>{
        if(!index)return art;
        for(const key of ['deck','leather','roll','paper','mountain','metal']){
            const rgb=palette[key].slice(1).match(/../g).map(s=>parseInt(s,16)/255);
            gl.uniform3fv(gl.getUniformLocation(program,key),rgb);
        }
        return art.map((image,slot)=>{
            gl.uniform1i(gl.getUniformLocation(program,'slot'),slot);
            gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
            gl.drawArrays(gl.TRIANGLES,0,3);
            const frame=surface.cloneNode(false);
            frame.getContext('2d').drawImage(surface,0,0);
            return frame;
        });
    });
    gl.deleteTexture(texture);gl.deleteBuffer(buffer);gl.deleteProgram(program);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return frames;
}
