// Only candidates with existing PNGs under output/designs/ui/card-wave3b/art/ are replaced.
// Missing slots fall back to the current runtime atlas (00).
const codes=['20','21','37','38','40','41'];
const available={
    '20':['00','A'],
    '21':['00'],
    '37':['00'],
    '38':['00'],
    '40':['00'],
    '41':['00']
};
const preset={
    '00': [],
    A: ['A','A','A','A','A','A'],
    B: ['B','B','B','B','B','B'],
    rec: ['A','B','B','B','A','B']
};
const reviewSets=Object.fromEntries(Object.entries(preset).map(([key,values])=>
    [key,Object.fromEntries(codes.map((id,i)=>{
        const v=values[i]||'00';
        return [id,available[id].includes(v)?v:'00'];
    }))]));
if(typeof module!=='undefined')module.exports={codes,available,preset,reviewSets};
