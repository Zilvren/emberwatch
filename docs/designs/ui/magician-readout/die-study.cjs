// Keep past review rounds reproducible from the same battle captures.
const path=require('node:path');
const ink=process.argv.includes('--ink');
const alloys=process.argv.includes('--alloys');
const matched=alloys||process.argv.includes('--unified');
const metal=matched||process.argv.includes('--metal');
const dir=path.join(__dirname,alloys?'die-alloys':matched?'die-unified':metal?'die-metal':ink?'die-table':'die-plastic');
const captures=metal?dir:path.join(__dirname,'die-table');
const samples=alloys
    ? [[18,'B　缎面对照'],[20,'浅金'],[21,'古铜']]
    : matched
    ? [[15,'原版　暖铜'],[17,'A　柔光'],[18,'B　缎面'],[19,'C　哑光']]
    : metal
    ? [[13,'白塑料'],[14,'A　浅金'],[15,'B　暖铜'],[16,'C　古铜']]
    : ink
    ? [[5,'00　黑刻'],[7,'01　朱红'],[8,'02　正红'],[9,'03　深红']]
    : [[10,'原版'],[11,'A　柔光'],[12,'B　亮面'],[13,'C　高抛光']];
const initial=samples[alloys?1:ink||metal?2:3][0];
module.exports={ink,metal,dir,captures,samples,initial,matched,alloys};
