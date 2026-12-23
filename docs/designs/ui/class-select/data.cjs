if (require.main === module) require("../../../../tools/stage-art-review.cjs").runReview(__filename);
// Snapshot the current project data so the review can also be opened using file://.
const fs=require('node:fs'),path=require('node:path');
const content=path.resolve(__dirname,'../../../../assets/game/core/content');
const read=name=>JSON.parse(fs.readFileSync(path.join(content,name+'.json'),'utf8'));
const die=read('starting-relics').fourSuit.four_suit_die;
const suits=read('starting-relic-art').four_suit_die.faces;
const deck=read('four-suit-cards').filter(c=>c.starter).map(c=>{
    const plain=typeof c.starter==='number';
    const count=plain?c.starter:c.starter.reduce((a,n)=>a+n,0);
    const suit=plain?'':suits[c.starter.findIndex(n=>n>0)];
    return {code:c.code, name:c.name, suit, count, cost:c.cost,
        text:c.text.replace(/\{(\w+)\}/g,(_,key)=>c[key][0]??c[key])};
});
const magician={
    id:'magician',name:'魔术师',background:null,figure:'stand-in.png',
    subtitle:'The Magician',accent:'#e6c18c',
    summary:'每回合掷骰定花色。\n同花色的牌可触发当令效果。',
    intro:'纸牌掠过指尖，\n现实也跟着换了花色。',
    hp:read('suit-expedition').startingHealth,draw:read('limits').combat.drawPerTurn,
    relic:die,deck
};
fs.writeFileSync(path.join(__dirname,'class-data.js'),'const magician = '+JSON.stringify(magician,null,2)+';\n');
