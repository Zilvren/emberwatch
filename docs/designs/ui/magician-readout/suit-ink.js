// Coordinates are in the game's 1440 x 900 reference frame. The bet cards keep their own ink.
    const pen = [
        'M2.6 -12.5 C.1 -8.8 -10.5 -6.3 -11 .9 C-11.4 7.9 -3.7 8.7 -.6 3.2 Q-1.5 9.4 -7.5 11.3 Q-1.7 10.2 4 11.5 Q.9 8.6 1.5 3.5 C4 9.3 10.6 5.5 10.6 .5 C10.6 -4.8 4.5 -6.1 2.6 -12.5Z',
        'M3.1 -13 C2.6 -7.1 5.4 -3.2 10 -.9 C5.6 1.4 1.8 3.4 -2.4 12.8 C-2.3 7.7 -4.2 3.6 -9.6 1.1 C-4.4 -1.5 -.2 -5.9 3.1 -13Z',
        'M-3.7 -1.2 C-10.1 -7 2 -16.9 5.4 -10.3 C7.5 -6.3 4.3 -3 2.4 -1.1 C10.3 -8 14.7 4.5 6.6 6.6 C3.8 7.4 1.8 5.8 1.2 3.2 Q.3 8.5 4.4 11.2 Q-2 10 -7.5 11.7 Q-1.8 8.8 -.7 3.2 C-4.6 10.8 -14.2 6.3 -10 .3 Q-7.5 -3.6 -3.7 -1.2Z',
        'M-.8 -3.6 C-2.7 -14 -13 -8.6 -10.2 -.6 C-8.9 3.3 -2.5 6.2 -2.6 11.8 C1.4 6.3 11.2 2.7 11.9 -4.9 C12.6 -12.3 3.5 -12.6 -.8 -3.6Z'
    ];
    const flicks=[
        'M-8.9 3 C-10.3 -1.2 -5.7 -4.6 -1.1 -6.3 Q-7.1 -1.8 -8.9 3Z',
        'M-6.6 1 Q-1.5 -2.3 1 -6.5 Q.1 -2.4 -4.2 1.1Z',
        'M-2.5 -5.5 Q-2.6 -10.6 2.6 -10.8 Q-.1 -9.2 -2.5 -5.5Z',
        'M2.8 -3.5 Q6.5 -10.7 9.8 -7.3 Q7.8 -7.4 2.8 -3.5Z'
    ];
    const cuts=[
        'M0 -13 L9 -4.2 L11 1.4 L8.4 6 L4.4 7 L1 4.2 L4.8 11.1 L-5.9 11.1 L-1 4.2 L-5.2 7 L-9.5 5.3 L-11 .7 L-8 -5Z',
        'M0 -13 L9.8 -.5 L-.4 13 L-9.9 .2Z',
        'M-3.8 -2 L-5.8 -6.9 L-3.2 -11 L1.6 -12 L5.9 -8.3 L5.2 -4.2 L3.2 -2 L8 -3.4 L11.9 .8 L10.2 5.7 L5.2 7.2 L1 4.3 L5.6 11.5 L-5.8 11.5 L-1.2 4.2 L-5.8 7.3 L-10 5.5 L-11.8 .5 L-8.3 -3.6Z',
        'M0 -5 L5.4 -10 L10 -8.5 L12 -3.1 L9.3 2 L-.8 11.8 L-10.9 .2 L-11.3 -5 L-7.5 -9.5 L-3.7 -9.3Z'
    ];
    const folds=[
        ['M0 -13 L-.5 -.1 L-11 .7Z M0 2 L-1 4.2 L-5.9 11.1 L0 9Z','M0 -13 L11 1.4 L-.5 -.1Z M-11 .7 L-.5 -.1 L-5.2 7Z','M9 -4.2 L.1 -12.6 L3 1.5 L11 1.4Z','M0 -13 L1 4.2 L0 10.7 L-.7 1Z'],
        ['M0 -13 L-9.9 .2 L-1 -1.8Z','M-9.9 .2 L-1 -1.8 L-.4 13Z','M0 -13 L9.8 -.5 L-1 -1.8Z','M0 -13 L.7 -.8 L-.4 13 L-1 -1.8Z'],
        ['M1.6 -12 L-1 -1 L-6 -6.9Z M-8.3 -3.6 L-1 -1 L-11.8 .5Z','M4.8 -9.8 L-1 -1 L5.6 -4Z M-11.8 .5 L-1 -1 L-5.8 7.3Z M0 2 L-6 11.5 L0 9Z','M5 -2.4 L11.9 .8 L-.9 .1Z','M1.6 -12 L.5 1 L-.5 4Z M-2 1 L10.8 .8 L4.5 2Z'],
        ['M-11.3 -5 L-7.5 -9.5 L0 -5 L-3 1Z M0 -5 L5.4 -10 L10 -8.5 L5.8 -5Z','M-10.9 .2 L-3 -1 L-.8 11.8Z M0 -5 L10 -8.5 L12 -3.1 L1 1Z','M0 -5 L-2 -1 L-.8 11.8 L3 2Z','M0 -5 L1 .2 L-.8 11.8 L-1 -.1Z']
    ];
    const seals=[
        'M0 -12.7 C-2 -8 -11 -5.1 -11 .9 C-11 7.8 -3.8 9.1 -1.4 4.5 C-1.8 8 -3.2 9.8 -5.5 11.4 Q0 10 5.5 11.4 C3.2 9.8 1.8 8 1.4 4.5 C3.8 9.1 11 7.8 11 .9 C11 -5.1 2 -8 0 -12.7Z',
        'M0 -13 Q3.1 -5.2 10 0 Q3.1 5.2 0 13 Q-3.1 5.2 -10 0 Q-3.1 -5.2 0 -13Z',
        'M-4.7 -2.4 C-9 -12.9 2.5 -14.7 5 -8.7 Q6.4 -5.6 4.6 -2.4 C13.6 -4.5 13.3 7 6.3 7 Q2.9 7.3 1.3 4.7 Q1.4 9.1 5.5 11.8 Q0 10 -5.5 11.8 Q-1.4 9.1 -1.3 4.7 Q-2.9 7.3 -6.3 7 C-13.3 7 -13.6 -4.5 -4.7 -2.4Z',
        'M0 -5.7 C-4.8 -15.4 -15.3 -8.2 -10.1 .9 Q-8 4.8 0 11.8 Q8 4.8 10.1 .9 C15.3 -8.2 4.8 -15.4 0 -5.7Z'
    ];
    const inlay=[
        'M-6 2 Q-5 -1 -1 -4.5 M6.4 .6 Q6.7 2.1 5 3.5',
        'M-5.1 0 L0 -6.9 L-.6 -2.1Z M4.6 0 L0 6.2 L.6 2Z',
        'M-2.1 -6.1 Q-1.5 -9 1.1 -8.8 M-8 2 Q-7.8 .1 -6 .1',
        'M-7.5 -1.4 Q-9.5 -7.8 -4.3 -6.4 M6.2 .8 L1 6.9'
    ];
    // A single lifted corner and a curved fold on each sign, with no extra frame.
    const curls=[
        ['M-9.1 5.4 C-10 -1 -2.6 -4.6 2.6 -12.5 C-2.9 -7.4 -15 -3.7 -9.1 5.4Z','M10.4 -2.3 Q6.6 -2.5 1.2 4.4 Q.4 10.1 -6.8 11.2 L7.7 13Z'],
        ['M-9.6 1.1 Q.2 -.4 3.1 -13 L-7.2 -8Z','M10 -.9 Q.8 -1.5 -2.4 12.8 L8.2 10Z'],
        ['M-3.8 -.9 Q-2.3 -8.5 4.9 -11.1 L-3 -14Z M-11 5 Q-9 1 -4 -1.1 L-11.9 -3Z','M10.3 -.9 Q3.2 1.1 1.1 3.1 Q.9 8.2 -7.6 11.7 L10.8 12Z'],
        ['M-10.5 .1 Q-8.8 -9.6 -.7 -3.8 L-4.9 -11 L-11.1 -9.8Z M-.8 -3.6 Q6.8 -10.1 12 -6.7 L8.5 -13.5Z','M12.5 -5.1 Q9.3 .8 -.4 3.7 Q-3.3 5 -2.6 11.8 L10 10Z']
    ];
    function mark(key,index,on,current,marker=true){
        const lit=current&&on;
        // A/B borrow 04's paper without turning the pen outlines away from 01's angles.
        const folded=key==='4'||key==='A'||key==='B';
        const point=(key==='2'?cuts:key==='3'?seals:pen)[index];
        const stamp=key==='3';
        const edge=stamp&&on?'#f2d5a2':'#171622';
        const face=lit?'#ffc465':'#f1dcaf';
        const body=!on?'#132337':stamp?'url(#'+key+'bronze)':folded?'url(#'+key+(lit?'sun':'bone')+')':face;
        const outline=!on?'#a7bac9':edge;
        const fill=key==='1'?'#ffedca':key==='2'?'#fff6df':'#fff2cc';
        let detail='';
        if(on&&key==='1')detail=`<path d="${flicks[index]}" fill="#5a392b"/>`;
        if(on&&folded) {
            const [highlight,shadow]=curls[index];
            detail=`<path d="${highlight}" fill="#fff9df"/>
                <path d="${shadow}" fill="${lit?'#c46a2f':'#ac754e'}" opacity="${key==='B' ? .54 : 1}"/>
                <path d="${flicks[index]}" fill="#6c391b" opacity=".7"/>`;
        }
        if(on&&key==='2')detail=folds[index].map((d,j)=>`<path d="${d}" fill="${[fill,lit?'#dc873c':'#ba9472',lit?'#ffe7ab':'#ffecca',fill][j]}"/>`).join('');
        if(on&&stamp)detail=`<path d="${point}" transform="scale(.72)" fill="url(#${key}${current?'sun':'bone'})" stroke="#37221b" stroke-width="1.5"/>
            <path d="${inlay[index]}" stroke-linecap="round" fill="${index===1?'#fffefa':'none'}" stroke="#fffefa" stroke-width="${index===1?0:1.3}"/>`;
        if(on&&(folded||key==='2'))detail=`<clipPath id="facet-${key}-${index}"><path d="${point}"/></clipPath><g clip-path="url(#facet-${key}-${index})">${detail}</g>`;
        return `<g transform="translate(0 ${current?-1.6:0}) rotate(${key==='4'?[-8,-3,3,8][index]:0}) scale(${current?1.07:1})" stroke-linejoin="round">
        <path d="${point}" transform="translate(0 1.05)" fill="#0e1423" stroke="#0e1423" stroke-width="3.4" opacity=".83"/>
        <path d="${point}" fill="${body}" stroke="${outline}" stroke-width="${on?(stamp?1.25:1.4):1.5}"/>
        ${detail}
        </g>
        ${current&&marker?'<path d="M-11 14 Q-1 17.3 11 13.4 Q.4 23.3 -11 14Z" fill="#ffc778" stroke="#161420" paint-order="stroke" stroke-width="1.8" stroke-linejoin="round"/>':''}`;
    }


    const slots=arrangements.V;
    Object.keys(arrangements).forEach(k=>delete arrangements[k]);
    const mix=window.inkMix===true;
    const keys=mix?['01','A','B']:['00','01','02','03','04'];
    for(const key of keys)arrangements[key]=slots;
    mode=mix?'A':'04';
    if(mix) lamps=4;
    detailView='0 528 161 206';
    const former=lights, bets=overlay;
    const sheet=document.createElement('style');
    sheet.textContent='#grid b{display:block}#grid{padding-top:0;grid-template-columns:repeat(5,1fr);width:min(100vw,1560px,300vh)}';
    if(mix) sheet.textContent+='#grid{grid-template-columns:repeat(3,1fr);width:min(100vw,1176px,183vh)}';
    document.head.appendChild(sheet);
    let kind='V';
    overlay=version=>bets(kind).replaceAll('id="'+kind,'id="bet'+version).replaceAll('url(#'+kind,'url(#bet'+version);
    const litSuits=n=>['♦','♠','♥','♣'].slice(0,n);
    lights=(version,marker=true)=>{
        if(version==='00'||version==='0')return former(version);
        const key=version.at(-1);
        const lit=litSuits(lamps);
        return `<defs>
            ${gem(key+'bronze',['#523629','#251b22','#a57543'])}
            ${gem(key+'sun',['#fffedf','#ffd276','#ee8f28'])}
            ${gem(key+'bone',['#fff9de','#f4d9a5','#c19c6b'])}
        </defs>`+order.map((s,i)=>{
            const [x,y]=slots[i];
            return `<g transform="translate(${78+x} ${678+y})">${mark(key,i,lit.includes(s),s==='♦',marker)}</g>`;
        }).join('');
    };
    window.addEventListener('keydown',e=>{
        const key=e.key.toUpperCase();
        if(Object.hasOwn(states,key)){kind=key;refresh()}
        if(mix && key!=='O')return;
        const idx=['O','A','B','C','D'].indexOf(key);
        if(idx>=0 && idx<keys.length)open(keys[idx]);
    });
