// 00 refers to the prior six selected for comparison, not the shipped atlas.
const codes=['B3','01','03','04','05','19'];
const preset={
  '00':codes.map(()=>'00'),
  D:codes.map(()=>'D'),
  E:['D','D','E','E','D','D'],
  mix:['D','D','E','E','00','D']
};
const reviewSets=Object.fromEntries(Object.entries(preset).map(([version,keys])=>[version,
    Object.fromEntries(codes.map((id,i)=>[id,keys[i]]))]));
if(typeof module!=='undefined')module.exports=reviewSets;
