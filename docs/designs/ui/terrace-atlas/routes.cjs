// Generate offline review data from the live map generator. Only the review projection varies.
require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const config = require('../../../../assets/config/presentation/terrace.json');
const atlas = require('./atlas.json');
const root = path.resolve(__dirname, '../../../..');
const load = require('../../../../tools/load-ts.cjs').createGameLoader();
const game = file => load(path.join(root, 'assets/game', file+'.ts'));
const {generateExtractionMap,extractionStageSeed} = game('core/content/ExtractionMap');
// The comparison button always refers to the pre-expansion three-scene baseline.
const historical = require('../../../../tools/load-ts.cjs').createLoader(new Map([
    [require.resolve('../../../../assets/config/presentation/terrace.json'),
        {...config, battlefields:require('./baseline.json')}]
]));
const {expeditionPainting} = historical(path.join(root, 'assets/game/presentation/IllustrationCatalog.ts'));
const {scenes, originals} = atlas;
const ref = path.join(root,'assets/resources/art');
for (const [id,file] of Object.entries(originals))
    fs.copyFileSync(path.join(ref,'shoulder',file+'.png'),path.join(__dirname,scenes[id]+'.png'));
for (const name of ['terrace-icons.png','terrace-m3-4k.jpg'])
    fs.copyFileSync(path.join(ref,'onion-map',name),path.join(__dirname,name));

// Percent coordinates measured from the upper left. A common affine projection keeps
// the entire graph, including the angles' cyclic order and the 59 straight connections.
const original = [50,50,...config.radii.map(v=>100*v),0];
const projection = {
    '松烟湖谷':[51,51,42,36,0],
    '孤松月湾':[47,47,38.5,33,-5],
    '凌星之巅':[46,43.5,28,19,0]
};
const summit = [[15,45],[18,34],[29,20],[39,20],[50,23],[60,22],[68,26],[80,29],
    [76,44],[72,52],[67,61],[58,65],[48,66],[36,70],[21,62],[15,55]];
function onSummit(x,y) {
    return summit.reduce((inside,[a,b],i)=>{
        const [u,v]=summit[(i+1)%summit.length];
        return (b>y)!==(v>y) && x<(u-a)*(y-b)/(v-b)+a ? !inside : inside;
    },false);
}
function dry(name,x,y) {
    if (name==='松烟湖谷') return x+y>43;
    if (name==='孤松月湾') return x+y<143;
    if (name==='凌星之巅') return onSummit(x,y);
    if (name==='星辉高台') return x+y>42 && x+y<158;
    return true;
}

// Match field shots to local terrain, independent of event type or node number.
function shot(name,x,y,old) {
    const sum=x+y;
    switch(name) {
        case '白穗长野':
            if ((y<31 && x<34) || (x<14 && y<58) || sum>145 || (y>78 && x<30)) return 'pine';
            return 'field';
        case '双壁风隘':
            if (Math.abs(.77*x+y-88)<16) return 'pass';
            return (sum>150 || sum<36)?'pine':'bluff';
        case '松烟湖谷':
            if (sum<58 && y<33) return 'north';
            if (x>76 && (y<30 || y>49 && y<63)) return 'bluff';
            return 'pine';
        case '孤松月湾':
            if (sum>134) return 'beach';
            if (sum>119 && x>47) return 'bank';
            if (x<21 && (y<38 || y>64)) return 'pine';
            if (x>60 && y<32 || x<22 && y>46 || x>30 && x<56 && y>70) return 'bluff';
            return 'field';
        case '叠翠岩阶':
            if (sum>134 || y>81 || x<11) return 'pine';
            return x>76 || (x<25 && y>58) ? 'bluff' : 'steps';
        case '凌星之巅':
            if (x<25 || x>68 || (y>57 && x<40)) return 'bluff';
            return 'summit';
        case '星辉高台':
            if (old==='bank') return x<50?'north': y>75 && x>78?'beach':'bank';
            if (((x-50)/9.5)**2 + ((y-49)/8)**2<1) return 'summit';
            if (((x-50)/16.5)**2 + ((y-53)/16)**2<1) return 'steps';
            if (x>49 && x<79 && y<40 && Math.abs(.69*x+y-68)<9) return 'pass';
            if (old==='bluff') return old;
            if ((x<18 && y<55) || (x<23 && y>59) || (x>79 && y>42) || (x<37 && y<23)) return 'pine';
            return 'field';
    }
}
const samples = {};
const report = {};
for (let seed=1;seed<=80;seed++) {
    const map=generateExtractionMap(extractionStageSeed(seed,1,1));
    assert.equal(map.nodes.length,60);
    assert.equal(map.edges.length,59);
    const ids=new Map(map.nodes.map((n,i)=>[n.id,i]));
    const edges=map.edges.map(e=>[ids.get(e.from),ids.get(e.to)]);
    const keep = [2,17,42].includes(seed);
    const saved = {edges, maps:{}};
    if (keep) samples[seed]=saved;
    for (const [name,main] of atlas.maps) {
        const [cx,cy,rx,ry,skew]=projection[name]??original;
        const stat=report[name]??={projection:[cx,cy,rx,ry,skew],nodes:0,edges:0,combat:{},minSpacing:Infinity};
        const nodes=map.nodes.map(n=>{
            const x=+(cx+n.x*rx).toFixed(3), y=+(cy-n.y*ry+skew*n.x).toFixed(3);
            assert(dry(name,x,y),[name,seed,n.id,x,y].join(' '));
            const old=name==='星辉高台'?Object.keys(originals).find(key=>originals[key]===
                expeditionPainting({extractionMap:{map,currentNodeId:n.id,stage:1}})):undefined;
            const scene=shot(name,x,y,old);
            assert(scenes[scene]);
            const combat=['monster','boss','elite'].includes(n.role);
            if (combat) stat.combat[scene]=(stat.combat[scene]??0)+1;
            stat.nodes++;
            return {id:n.id,x,y,role:n.role,combat,scene,old};
        });
        for (const [i,j] of edges) {
            const a=nodes[i],b=nodes[j];
            if (name==='凌星之巅') {
                for (let t=1;t<100;t++) assert(dry(name,a.x+(b.x-a.x)*t/100,a.y+(b.y-a.y)*t/100),name+' edge '+seed);
            } // For lake maps dry land is bounded by linear inequalities, so endpoints suffice.
            stat.edges++;
        }
        for (let i=0;i<nodes.length;i++) for(let j=0;j<i;j++){
            const a=nodes[i],b=nodes[j];
            const d=Math.hypot((a.x-b.x)*16.72,(a.y-b.y)*9.41);
            stat.minSpacing=Math.min(stat.minSpacing,+d.toFixed(2));
        }
        if (keep) saved.maps[name]=nodes;
    }
}
for(const [name,main] of atlas.maps) assert(report[name].combat[main]>0,name);
fs.writeFileSync(path.join(__dirname,'routes.js'),'window.atlas = '+JSON.stringify({...atlas,glyphs:config.glyphs,samples})+';\n');
fs.writeFileSync(path.join(__dirname,'checks.json'),JSON.stringify({seeds:[1,80],report},null,2));
console.table(Object.entries(report).map(([name,s])=>({name,spacing:s.minSpacing,combat:JSON.stringify(s.combat)})));
