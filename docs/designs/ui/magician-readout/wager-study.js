// One ticket for all selected suits. Placing a chip never lights a suit.
    // The upper-row study compares four states of layout A on one unchanged hand.
    const above=window.wagerRowAbove===true;
    let rowY=above?570:741;
    const states={N:[],Z:[],X:['♠'],V:['♠','♥']};
    if (above) {
        const line=arrangements.A;
        for (const k of Object.keys(arrangements)) delete arrangements[k];
        for (const k of Object.keys(states)) arrangements[k]=line;
        mode='V';
    } else arrangements.D=[-139,-106,-74,-41].map(a=>[67*Math.cos(a*Math.PI/180),67*Math.sin(a*Math.PI/180)]);
    detailView=above?'0 519 206 381':'0 542 230 358';
    const gridStyle=document.createElement('style');
    gridStyle.textContent='#grid{grid-template-columns:repeat(4,1fr);width:min(100vw,1480px,208vh);gap:0 9px;padding:0 13px 13px}';
    if(above) gridStyle.textContent+='#grid{padding-top:13px;width:min(100vw,1320px,207vh)} #grid b{display:none}';
    document.head.appendChild(gridStyle);
    const purse=8, stake=5;
    let ticket=['♠','♥'], showPot=true;
    function gem(id,stops,vertical=true){
        return `<linearGradient id="${id}" x2="${vertical?0:1}" y2="${vertical?1:0}">${stops.map((c,i)=>`<stop offset="${i/(stops.length-1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
    }
    function defs(id) {
        return `<defs>
          ${gem(id+'edge',['#865539','#f0cf8d','#ffebc4','#b07843','#ffe5b0','#88542f'],false)}
          ${gem(id+'paper',['#ffefce','#e7d4af','#b69b78'])}
          ${gem(id+'gold',['#fff0c6','#e3bb74','#a36e39'])}
          ${gem(id+'wood',['#91593f','#46251f','#311d1b'])}
          ${gem(id+'ink',['#17364a','#112338','#0e1727'])}
        </defs>`;
    }
    function amount(x,y,val,size=22,ink='#fff0cf') {
        return `<text x="${x}" y="${y}" fill="${ink}" font-family="Georgia,serif" font-weight="bold" font-size="${size}" text-anchor="middle" paint-order="stroke" stroke="#171420" stroke-width="3.25" stroke-linejoin="round">${val}</text>`;
    }
    function pot(m,x,y){
        if (!showPot) return '';
        return `<g transform="translate(${x} ${y})">
          <g transform="rotate(-11)" stroke-linejoin="round">
           ${[5,0,-5].map((v,i)=>`<g transform="translate(${[0,-1,1][i]} ${v})">
             <path d="M-13 -1V3C-12 10 12 10 13 3V-1Z" fill="url(#${m}edge)" stroke="#1d151a" stroke-width="1.8"/>
             <path d="M-10 1v4M-4 3v4M4 3v4M10 1v4" stroke="#283345" stroke-width="3.4"/>
             <ellipse rx="13.2" ry="6.9" fill="url(#${m}ink)" stroke="#17131a" stroke-width="1.7"/>
             <ellipse rx="12.5" ry="6.25" fill="none" stroke="url(#${m}edge)" stroke-width="1.25"/>
           </g>`).join('')}
           <ellipse cy="-5" rx="10.6" ry="4.95" stroke="#fbe2ae" stroke-width="2.5" stroke-dasharray="3.7 4.7" fill="none"/>
           <ellipse cy="-5" rx="6.9" ry="3.05" fill="#243645" stroke="#deb37d" stroke-width=".95"/>
          </g>
          ${amount(29,8,purse)}
        </g>`;
    }
    function mount(m,r){
        return `<g transform="scale(${r/16})">
          <circle r="16.6" cy="1" fill="#191520" stroke="#14111a" stroke-width="1.8"/>
          <circle r="16.1" fill="url(#${m}gold)"/>
          <circle r="13.8" fill="url(#${m}wood)" stroke="#6c4024" stroke-width="1.4"/>
          <circle r="13.85" fill="none" stroke="url(#${m}gold)" stroke-width="3.5" stroke-dasharray="4.7 6.18" transform="rotate(-10)"/>
          <circle r="11.7" fill="#261a20" stroke="#e0b77d" stroke-width="1"/>
        </g>`;
    }
    function money(m,x,y){
        return `<g transform="translate(${x} ${y})">${mount(m,15)}${amount(0,5.7,stake,16.5)}</g>`;
    }
    function slips(m,x,y,z) {
        return `<g transform="translate(${x} ${y}) scale(${z})">${ticket.map((s,i)=>{
           const one=ticket.length===1;
           return `<g transform="translate(${one?0:i?10:-10} ${i?0:1}) rotate(${one?-8:i?12:-13})">
             <rect x="-13" y="-17.5" width="26" height="37" rx="3" fill="#433127" stroke="#12121d" stroke-width="2"/>
             <rect x="-12.7" y="-18.2" width="25.4" height="35" rx="2.4" fill="url(#${m}paper)" stroke="#644739" stroke-width="1.3"/>
             <rect x="-10.4" y="-16" width="20.8" height="30.5" rx="1.4" fill="none" stroke="#88633b" stroke-width=".75"/>
             <path transform="translate(0 -2) scale(.78)" d="${shapes[s]}" fill="${s==='♥'||s==='♦'?'#883a33':'#212131'}"/>
           </g>`;
        }).join('')}</g>`;
    }
    lampMount=(m,s)=>m==='D'&&ticket.includes(s)?mount(m,18):'';
    overlay=m=>{
        if(m==='0')return '';
        let placed='', bank='';
        if(above){
            ticket=states[m];
            showPot=m!=='N';
        }
        if(m==='A'||above){
            bank=pot(m,28,rowY);
            placed=slips(m,99,rowY,.76)+amount(133,rowY+8,stake);
        } else if(m==='B'){
            bank=pot(m,62,742);
            placed=slips(m,71,596,1.2)+money(m,99,611);
        } else if(m==='C'){
            bank=pot(m,62,742);
            placed=slips(m,143,675,.89)+money(m,147,698);
        } else {
            bank=pot(m,35,741);
            placed=money(m,111,741);
        }
        return defs(m)+bank+(ticket.length ? placed:'');
    };
    window.addEventListener('keydown',e=>{
        const k=e.key.toUpperCase();
        if(k==='H') hand='hover';
        else if(!above && Object.hasOwn(states,k)){
            ticket=states[k];
            showPot=k!=='N';
        } else return;
        refresh();
    });
