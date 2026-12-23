// Only candidates named here are temporarily replaced. Blank slots use the current atlas.
const codes=['B3','01','03','04','05','19'];
const preset={
    '00': [],
    GA: ['GA','GA','GA','GA'],
    GB: ['GB','GB','GB','GB'],
    old: ['GA','GB','GA','GA'],
    A: codes.map(()=>'A'),
    B: codes.map(()=>'B'),
    mix: ['A','B','B','A','B','A'],
    C: ['C','C','C','C','B','C'],
    rec: ['B','C','C','C','B','C']
};
const reviewSets=Object.fromEntries(Object.entries(preset).map(([key,values])=>
    [key,Object.fromEntries(codes.map((id,i)=>[id,values[i]||'00']))]));
if(typeof module!=='undefined')module.exports=reviewSets;
