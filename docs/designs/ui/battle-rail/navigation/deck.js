// A deck consists of three separately placed cards. The same underlying sword
// and blue-green wash used in the draw pile also supply the foreground here.
export const choices=['现行 T2','前牌居中','向左展开','错位叠放'];
const poses=[
    [[81,106,-19,.88],[125,106,19,.88],[103,104,0,1.08]],
    [[79,104,-19,.90],[100,92,-7.5,.97],[119,112,6,1.07]],
    [[91,94,-10],[104,104,-10],[117,114,-10]],
];
async function load(url) {
    const image=new Image();
    image.src=url;
    await image.decode();
    return image;
}
async function svgDoc(url) {
    const response=await fetch(url);
    if(!response.ok)throw Error(url);
    return new DOMParser().parseFromString(await response.text(),'image/svg+xml');
}
function card([x,y,angle,scale=1],index){
    const top=index===2;
    return `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})">
     <rect x="-56" y="-70" width="112" height="146" rx="11" fill="#100f19" stroke="#05070c" stroke-width="8"/>
     <rect x="-56" y="-73" width="112" height="146" rx="11" fill="url(#rim)" stroke="#0c0c14" stroke-width="5"/>
     <rect x="-48" y="-65" width="96" height="130" rx="6" fill="#184456" stroke="#94673e" stroke-width="2"/>
     <g clip-path="url(#picture)">
       <use xlink:href="#stone" transform="translate(-48 -65) scale(.155 .151)"/>
       <path fill="url(#depth)" d="M-50 -67H50V68H-50Z"/>
       <path fill="#368493" opacity=".4" d="M-48 -21L11 -65H35L-48 4M-48 46L17 -15 48 -32V-17L-19 38Z"/>
       <path fill="#8bc7c4" opacity=".35" d="M-48 -46L-24 -65H-9L-48 -35 M-32 58L48 -11V-4Z"/>
       <path fill="#09253f" opacity=".2" d="M-48 51L47 -9V66H-48Z"/>
       <path fill="#5f9395" opacity=".25" d="M-48 57Q0 47 48 -9V27Q13 57 -30 66Z"/>
       ${top?'': '<rect x="-48" y="-65" width="96" height="130" fill="#091c32" opacity=".45"/>'}
     </g>
     <path d="M-53 -32V-62Q-53 -70 -42 -70H26L-40 -67Q-50 -67 -50 -58Z" fill="#fff0d6"/>
     <path d="M-49 66Q-28 69 40 65L50 62Q49 70 41 70H-42Z" fill="#a57850" opacity=".65"/>
     ${top?`<g transform="translate(-14 20) rotate(35.5) scale(.107)">
       <g transform="scale(1.54 1.075)"><use xlink:href="#blade"/><use xlink:href="#hilt"/></g>
     </g>`:''}
    </g>`;
}
export async function deckArt(){
    const [baseline,sword,stone]=await Promise.all([load('/navigation/sword-deck.png'),svgDoc('/pile-swords.svg'),svgDoc('/pile.svg')]);
    const stoneDefs=stone.querySelector('defs');
    stoneDefs.remove();
    const defs=`<defs>${sword.querySelector('defs').innerHTML}${stoneDefs.innerHTML}
     <g id="stone">${stone.documentElement.innerHTML}</g>
     <linearGradient id="depth" x1=".2" y1="0" x2=".4" y2="1">
       <stop stop-color="#02738b" stop-opacity=".36"/><stop offset=".5" stop-color="#07475c" stop-opacity=".68"/><stop offset="1" stop-color="#123b52" stop-opacity=".76"/>
     </linearGradient>
     <linearGradient id="rim" x1=".2" y1=".1" x2=".72" y2=".97">
       <stop stop-color="#ffedc7"/><stop offset=".46" stop-color="#e6bf8a"/>
       <stop offset=".76" stop-color="#ffdf9f"/><stop offset="1" stop-color="#ba946f"/>
     </linearGradient>
     <clipPath id="picture"><rect x="-48" y="-65" width="96" height="130" rx="6"/></clipPath>
    </defs>`;
    const symbols=await Promise.all(poses.map(async set=>{
        const svg=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="840" height="840" viewBox="0 0 210 210">${defs}${set.map(card).join('')}</svg>`;
        return load('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg));
    }));
    return [baseline,...symbols].map(image=>{
        const canvas=document.createElement('canvas');
        canvas.width=canvas.height=210;
        const ctx=canvas.getContext('2d');
        ctx.imageSmoothingQuality='high';
        ctx.drawImage(image,0,0,210,210);
        return canvas;
    });
}
