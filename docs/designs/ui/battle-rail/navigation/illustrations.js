// The moonlit sheet is a transparent review atlas. Only the first three sprites
// are used. All new versions use a separately drawn open gear in slot four.
const fields = [
    [310,338,576], [930,330,586], [318,949,584]
];
const medium = 168;
const colorDefs = `
<linearGradient id="ivory" x1=".18" y1=".16" x2=".83" y2=".9">
 <stop stop-color="#fff2d3"/><stop offset=".48" stop-color="#eadcc4"/><stop offset="1" stop-color="#baa98f"/>
</linearGradient>
<linearGradient id="silver" x1=".15" y1="0" x2=".7" y2="1">
 <stop stop-color="#faf1db"/><stop offset=".32" stop-color="#c0cdda"/>
 <stop offset=".69" stop-color="#8f9aac"/><stop offset="1" stop-color="#536277"/>
</linearGradient>
<linearGradient id="blue" x1="0" y1="0" x2=".6" y2="1">
 <stop stop-color="#536b7d"/><stop offset=".47" stop-color="#293e54"/><stop offset="1" stop-color="#151f35"/>
</linearGradient>
<linearGradient id="seaglass" x2=".36" y2="1">
 <stop stop-color="#72a4aa"/><stop offset=".35" stop-color="#436f7c"/><stop offset="1" stop-color="#233548"/>
</linearGradient>
<linearGradient id="gold" x1=".05" y1=".12" x2=".86" y2="1">
 <stop stop-color="#ffe8b6"/><stop offset=".46" stop-color="#cfb486"/><stop offset="1" stop-color="#87684e"/>
</linearGradient>
<linearGradient id="vellum" x1="0" y1=".2" x2=".88" y2=".6">
 <stop stop-color="#8a867f"/><stop offset=".24" stop-color="#d6ccb2"/><stop offset=".69" stop-color="#e7dcc1"/><stop offset="1" stop-color="#b3aa95"/>
</linearGradient>
<linearGradient id="saddle" x1=".05" y1=".05" x2=".6" y2="1">
 <stop stop-color="#d2aa79"/><stop offset=".42" stop-color="#976749"/><stop offset=".75" stop-color="#684033"/><stop offset="1" stop-color="#3b2931"/>
</linearGradient>
<linearGradient id="lift" x1="0" y1=".3" x2="1" y2=".3">
 <stop stop-color="#8a644b"/><stop offset=".19" stop-color="#ddbc86"/><stop offset=".42" stop-color="#fff0bf"/>
 <stop offset=".66" stop-color="#d5ad76"/><stop offset="1" stop-color="#755041"/>
</linearGradient>
<linearGradient id="tooth" x1=".2" y1=".2" x2=".76" y2=".9">
 <stop stop-color="#ffefd6"/><stop offset=".41" stop-color="#d7d1c9"/><stop offset=".43" stop-color="#afb2c3"/><stop offset="1" stop-color="#636582"/>
</linearGradient>`;

// A fan with dark edges rather than a chunky block of gilded card edges.
// The blade and crossguard come straight from the draw-pile illustration.
const swordCards = `
<path d="M5 29L51 9 80 76 33 95Z" fill="url(#blue)" stroke="#0f1524" stroke-width="6"/>
<path d="M31 91L7 30 49 11" fill="none" stroke="url(#silver)" stroke-width="4"/>
<path d="M15 17L69 6 83 85 30 93Z" stroke="#101527" stroke-width="6" fill="url(#blue)"/>
<path d="M30 91L17 19 62 9" fill="none" stroke="url(#ivory)" stroke-width="4"/>
<g transform="rotate(5 58 50)">
 <rect x="29" y="6" width="59" height="84" rx="4" fill="#243e4b" stroke="#101424" stroke-width="8"/>
 <svg x="29" y="6" width="59" height="84" viewBox="0 0 620 910" preserveAspectRatio="none"><use xlink:href="#bluestone"/></svg>
 <rect x="29" y="6" width="59" height="84" rx="4" fill="none" stroke="url(#gold)" stroke-width="3.2"/>
 <path d="M31 79V86Q32 88 36 88H84L86 81Q58 89 31 79Z" fill="url(#lift)"/>
 <path d="M30 41V11Q30 7 34 7H69" fill="none" stroke="#f9e3ba" stroke-width="2"/>
 <g transform="translate(46 65) rotate(32) scale(.104 .064)"><use xlink:href="#blade"/><use xlink:href="#hilt"/></g>
</g>`;

const travelPack = `
<path d="M24 23Q12 30 10 50L8 79 22 86H78L91 80 88 48Q86 32 76 23Z" fill="url(#blue)" stroke="#0f1624" stroke-width="6"/>
<path d="M19 39L13 48 10 75 20 69 24 42M82 39L89 76 79 65Z" fill="#8798a2"/>
<path d="M23 24L19 80Q50 103 81 80L77 24Z" fill="url(#saddle)" stroke="#171728" stroke-width="5"/>
<path d="M22 45L26 79Q50 93 76 77L77 56 54 70 43 68Z" fill="#1a1727" opacity=".35"/>
<path d="M20 74Q45 96 81 74L80 82Q51 103 21 81Z" fill="url(#lift)" stroke="#191827" stroke-width="2.6"/>
<path d="M27 80Q49 93 75 80L51 89Z" fill="#fff1cd"/>
<path d="M17 29Q50 19 82 29L78 49Q51 74 20 49Z" fill="url(#saddle)" stroke="#141727" stroke-width="4"/>
<path d="M20 37Q20 54 50 57Q69 56 80 40L78 48Q52 72 21 48Z" fill="url(#lift)"/>
<path d="M20 33L24 45 45 36 40 40 68 32Z" fill="#fae0b0" opacity=".42"/>
<path d="M44 45H56V74L50 80 44 74Z" fill="#253042" stroke="#121628" stroke-width="4"/>
<path d="M40 52H60V67H40Z" stroke="#171728" stroke-width="8" fill="#232337"/>
<path d="M40 52H60V67H40ZM50 51V57" stroke="url(#gold)" stroke-width="4.8" fill="none"/>
<path d="M19 9Q9 12 10 24T20 34H80Q91 32 90 20T80 9Z" fill="url(#seaglass)" stroke="#111727" stroke-width="5"/>
<path d="M14 22Q14 11 23 11H75L71 16 22 17Z" fill="#9bc5c0"/>
<ellipse cx="80" cy="21" rx="9" ry="12" fill="#192e40" stroke="#111729" stroke-width="3"/>
<path d="M81 31Q71 28 74 17C78 6 88 15 84 22Q80 28 79 21" fill="none" stroke="#83a7a8" stroke-width="3.2"/>
<path d="M34 9Q27 19 33 34M65 9Q58 19 64 34" stroke="#101627" stroke-width="11" fill="none"/>
<path d="M34 9Q27 19 33 34M65 9Q58 19 64 34" stroke="url(#gold)" stroke-width="5.3" fill="none"/>`;

const pathMap = `
<g transform="rotate(-13 50 50)">
 <path d="M21 13L75 11C89 9 92 23 86 29H78Q70 56 79 69Q94 71 87 84Q84 90 75 89H22Q10 89 14 74Q22 46 17 31Q7 31 9 21Q10 14 21 13Z" fill="url(#vellum)" stroke="#141928" stroke-width="6"/>
 <path d="M19 31L78 18 73 29 20 44Z" fill="#746967" opacity=".66"/>
 <path d="M19 76Q36 74 77 58L79 73 19 81Z" fill="#88786c" opacity=".57"/>
 <path d="M19 29H11Q4 13 20 12L80 11Q73 15 74 25L20 32Q11 34 14 22Q17 17 20 21L22 26Z" fill="url(#ivory)" stroke="#302933" stroke-width="3"/>
 <path d="M10 23Q9 14 20 14L74 12 67 16 21 17Z" fill="#ffefce"/>
 <path d="M23 53L42 30 51 41 57 36 67 50 43 47Z" fill="#405771"/>
 <path d="M42 30L34 42 43 38 48 42Z" fill="#fff4d5"/>
 <path d="M29 71Q25 61 43 61T58 52" fill="none" stroke="#4a3e45" stroke-width="4" stroke-dasharray="6 5"/>
 <path d="M57 30L69 42M69 30L57 42" stroke="#904a44" stroke-width="5"/>
 <path d="M21 72L77 67Q89 66 88 78C87 90 76 90 76 81L79 77 77 85 21 88C12 88 11 74 21 72Z" fill="url(#ivory)" stroke="#232333" stroke-width="3.5"/>
 <path d="M20 74L76 69 73 73 21 77Z" fill="#fff1ce"/>
 <path d="M27 87L69 79 74 86Z" fill="url(#brass)"/>
</g>`;
// The radius changes only at the eight tooth roots. Leave the round centre open.
function cog(style) {
    const ring=(r)=>'M'+(50-r)+' 50a'+r+' '+r+' 0 1 0 '+2*r+' 0a'+r+' '+r+' 0 1 0 '+(-2*r)+' 0Z';
    const teeth=Array.from({length:8},(_,i)=>[
        [-18,34],[-13,35],[-10,45],[10,45],[13,35],[18,34],
    ].map(([a,r])=>{
        const rad=(i*45+a)*Math.PI/180;
        return [50+r*Math.sin(rad),50-r*Math.cos(rad)].join(' ');
    }).join(' ')).join(' ');
    const face='M'+teeth+'Z'+ring(15);
    const shadow='<path d="'+face+'" transform="translate(0 3)" fill="#19182a" fill-rule="evenodd" stroke="#101423" stroke-width="5"/>';
    const rim=style==='C'?'dusk':style==='B'?'brass':'silver';
    const body=style==='A'?'silver':style==='B'?'tooth':'gold';
    // A crescent shaped bevel keeps the same light direction as the stamina seal.
    return shadow+'<path d="'+face+'" fill-rule="evenodd" fill="url(#'+body+')" stroke="#141426" stroke-width="3.7"/>'+
        '<path d="M7 43L16 43 25 28 18 21 28 12 37 20 42 17 43 6H57L60 17 64 19 74 12 68 22 58 21 53 12 47 12 44 23 34 27 27 23 25 25 30 32 20 48 8 48Z" fill="#fff5dd" opacity=".72"/>'+
        '<circle cx="50" cy="50" r="20" stroke="#141929" stroke-width="12" fill="none"/>'+
        '<circle cx="50" cy="50" r="20" stroke="url(#'+rim+')" stroke-width="7.5" fill="none"/>'+
        '<path d="M21 53A29 29 0 0 0 79 53Q69 76 50 76T21 53Z" fill="url(#lift)"/>'+
        '<path d="M29 50Q30 31 51 29" fill="none" stroke="#fff0cf" stroke-width="2.6"/>';
}

async function bitmap(url){
    const img=new Image(); img.src=url;
    await img.decode();return img;
}
function raster(img,cell){
    const ctx=Object.assign(document.createElement('canvas'), {width:medium,height:medium}).getContext('2d');
    ctx.imageSmoothingQuality='high';
    const [x,y,s]=cell || [img.width/2,img.height/2,img.width];
    ctx.drawImage(img,x-s/2,y-s/2,s,s,0,0,medium,medium);
    return ctx.canvas;
}
export async function paintSymbols(onlyMoonlight=false){
    const [objects,arms,stone]=await Promise.all([
        bitmap('/navigation/moonlit-objects.png'),
        ...['pile-swords','pile'].map(async id=>{
            const r=await fetch('/'+id+'.svg');
            if(!r.ok)throw Error(id+' unavailable');
            const xml=new DOMParser().parseFromString(await r.text(),'image/svg+xml');
            const defs=xml.querySelector('defs');
            const markup=defs.innerHTML;
            if(id==='pile-swords')return markup;
            defs.remove();
            return markup+'<g id="bluestone">'+xml.documentElement.innerHTML+'</g>';
        })
    ]);
    const draw=async (inside)=>{
        const svg='<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="504" height="504" viewBox="0 0 100 100"><defs>'+
                arms+stone+colorDefs+
            '</defs><g stroke-linejoin="round" stroke-linecap="round" fill="none">'+inside+'</g></svg>';
        return raster(await bitmap('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)));
    };
    const A=[...fields.map(c=>raster(objects,c)),await draw(cog('A'))];
    if(onlyMoonlight)return {A};
    return {
        A,
        B:await Promise.all([swordCards,travelPack,pathMap,cog('B')].map(draw)),
        C:await Promise.all([swordCards,
            travelPack.replaceAll('#saddle','#dusk'),
            pathMap.replaceAll('#ivory','#seaglass').replaceAll('#232333','#1a1926'),
            cog('C')].map(draw)),
    };
}
