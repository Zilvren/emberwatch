// Tiny, hand-authored two-tone marks used only at the wide camera distance.
// Same vocabulary and axis as the field-guide illustrations. No text layer.
window.drawFieldSign=function drawFieldSign(c,key,caseTones){
    const linen='#e6dbc5',steel='#a3aeb8',red='#e68165',warm='#dbb17c',
          ink='#182435',stone='#82949c',jade='#89dad0',night='#25485c';
    const path=(d,fill,edge=ink,w=4)=>{
        const p=new Path2D(d);
        if(edge){c.lineWidth=w;c.strokeStyle=edge;c.stroke(p)}
        if(fill){c.fillStyle=fill;c.fill(p)}
    };
    c.lineCap='round';c.lineJoin='round';
    if(['monster','elite','boss'].includes(key)){
        const boss=key==='boss',elite=key==='elite';
        if(boss){
            path('M38 3C-12 14 -4 61 42 60C16 44 13 23 38 3Z M62 3C112 14 104 61 58 60C84 44 87 23 62 3Z',warm,ink,5);
        }
        c.save();c.translate(elite?72:50,50);c.rotate(elite?0:boss?0:.41);c.translate(-50,-50);
        if(elite||boss)path(boss
          ?'M49 27Q30 18 7 37L19 41L8 61Q26 45 46 48L54 34Q71 34 84 19L77 38Q87 46 89 60L55 47Z'
          :'M50 26Q30 40 11 37Q-8 35 -19 62L-3 56L-14 78Q-3 67 16 62Q36 59 50 44Z',red,ink,5);
        path('M39 26L61 26L59 77L50 98L40 77Z',linen,ink,6);
        path('M51 30L61 30L59 76L50 95Z',steel,null);
        path('M44 5L57 5L56 22L78 22L83 33L53 30L19 34L24 23L44 21Z',boss?warm:linen,ink,5);
        c.restore();return;
    }
    if(key==='hero'){
        path('M24 94L35 7',null,ink,13);path('M24 94L35 7',null,linen,6);
        path('M34 14Q51 8 66 15Q76 21 95 13L81 34L92 50Q75 58 58 51Q41 44 30 53Z',jade,ink,6);
    }else if(['chest','relicChest','openedChest'].includes(key)){
        const open=key==='openedChest';
        path(open?'M12 48L7 11L79 5L91 41Z':'M9 50L18 23L79 20L91 48Z',open?ink:caseTones[0],ink,6);
        path('M9 48L92 45L86 84L15 87Z',caseTones[1],ink,6);
        if(open)path('M8 45L84 39L92 56L18 63Z',ink,linen,4);
        path('M14 54L88 50',null,linen,5);
        if(key==='chest')path('M43 42H57V63H43Z',warm,ink,5);
        else path('M66 49A16 16 0 1 1 34 49A16 16 0 1 1 66 49Z',open?ink:jade,open?jade:ink,6);
    }else if(key==='campfire'){
        path('M14 86L86 75M22 74L81 88',null,ink,15);
        path('M14 86L86 75M22 74L81 88',null,warm,6);
        path('M48 72C8 65 24 35 42 26L43 44Q62 26 53 3C78 21 94 62 58 72Z', '#f39c4e',ink,5);
        path('M41 68Q48 60 55 37Q66 56 56 68Z',linen,null);
    }else if(key==='unknown'){
        const d='M28 30C32 6 74 6 72 30C71 46 46 48 47 62M46 85L46 86';
        path(d,null,ink,19);path(d,null,linen,11);
    }else if(key==='rift'){
        path('M60 2Q-4 48 46 88Q23 48 60 2Z M46 98Q103 51 61 12Q79 48 46 98Z',jade,ink,5);
    }else if(key==='gate'){
        path('M29 46V31A21 21 0 0 1 71 31V48',null,ink,18);
        path('M29 46V31A21 21 0 0 1 71 31V48',null,linen,8);
        path('M16 40H84V88H16Z',warm,ink,7);path('M50 57V71',null,ink,11);
    }else if(key==='start'){
        path('M13 87V46C13 1 87 1 87 46V87H66V45C66 20 34 20 34 45V87Z',steel,ink,7);
        path('M14 90H86',null,linen,7);
    }else throw Error('Unexpected marker '+key);
};
