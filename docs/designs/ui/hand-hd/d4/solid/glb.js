// Standard glTF binary. Corner patches and recessed marks are
// part of the mesh; COLOR_0 only darkens the oxidised bottom of the recess.
(() => {
    function binary({packed,indices,bounds},name,rotation) {
        const count=packed.length/9;
        const pos=new Float32Array(count*3),norm=new Float32Array(count*3),col=new Uint8Array(count*4);
        for(let i=0;i<count;i++){
            for(let axis=0;axis<3;axis++){
                pos[i*3+axis]=packed[i*9+axis];
                norm[i*3+axis]=packed[i*9+3+axis];
            }
            const oxide=packed[i*9+6];
            const edge=packed[i*9+7];
            const noise=Math.sin(pos[i*3]*72+pos[i*3+1]*57)*.035;
            const patina=(1-.945*oxide)*(1+noise+edge*.45);
            for(let c=0;c<3;c++)col[i*4+c]=Math.round(255*[.43,.299,.178][c]*patina);
            col[i*4+3]=255;
        }
        const buffers=[pos,norm,col,indices],views=[];
        let len=0;
        for(const [i,buf] of buffers.entries()){
            views.push({buffer:0,byteOffset:len,byteLength:buf.byteLength,target:i===3?34963:34962});
            len+=buf.byteLength;
        }
        const model={
            asset:{version:'2.0',generator:'The end · D4 studio'},scene:0,scenes:[{nodes:[0]}],
            nodes:[{name,mesh:0,matrix:[...rotation.slice(0,3),0,...rotation.slice(3,6),0,...rotation.slice(6),0,0,0,0,1]}],
            materials:[{name:'Aged bronze',pbrMetallicRoughness:{metallicFactor:.69,roughnessFactor:.42}}],
            meshes:[{name,primitives:[{attributes:{POSITION:0,NORMAL:1,COLOR_0:2},indices:3,material:0}]}],
            accessors:[
                {bufferView:0,componentType:5126,count,type:'VEC3',min:bounds[0],max:bounds[1]},
                {bufferView:1,componentType:5126,count,type:'VEC3'},
                {bufferView:2,componentType:5121,normalized:true,count,type:'VEC4'},
                {bufferView:3,componentType:5125,count:indices.length,type:'SCALAR'}
            ],bufferViews:views,buffers:[{byteLength:len}]
        };
        const json=new TextEncoder().encode(JSON.stringify(model)),jsonSize=(json.byteLength+3)&~3;
        const bytes=new Uint8Array(28+jsonSize+len);
        const hdr=new DataView(bytes.buffer);
        const word=(offset,n)=>hdr.setUint32(offset,n,true);
        word(0,0x46546c67);word(4,2);word(8,bytes.byteLength);
        word(12,jsonSize);word(16,0x4e4f534a);
        bytes.fill(32,20,20+jsonSize);bytes.set(json,20);
        word(20+jsonSize,len);word(24+jsonSize,0x004e4942);
        for(const [i,buf] of buffers.entries())bytes.set(new Uint8Array(buf.buffer),28+jsonSize+views[i].byteOffset);
        return bytes;
    }
    window.dieBinary=binary;
})();
