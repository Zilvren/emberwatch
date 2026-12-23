(() => {
    const $ = id => document.getElementById(id);
    const {make,names,labels,types,samples}=HandHD;
    const modes={compare:'整牌对比',craft:'细节对比',types:'四种帘形',suits:'骰面压印',inspect:'单牌细看'};
    const finishes=['原模板','平磨细边','圆脊旧铜','双棱深槽'];
    const marks=['♠ 黑桃','♦ 方片','♣ 梅花','♥ 红桃','无花色'];
    const query=new URLSearchParams(location.search);
    const state={
        view:Object.hasOwn(modes,query.get('view'))?query.get('view'):'compare',
        version:[1,2,3].includes(+query.get('v'))?+query.get('v'):2,
        id:names.includes(query.get('id'))?query.get('id'):'spade',
        painting:query.get('art')==='1',original:false
    };
    const serial=v=>'0'+v;
    const exportMode=query.has('export');
    if(exportMode)document.body.classList.add('shot');
    const canDownload=location.protocol!=='file:' || !!window.MASTER_PACK;
    if(!canDownload){$('save').textContent='8 倍原图 ↗';$('clean').textContent='透明模板 ↗'}
    $('paint').checked=state.painting;
    const element=(tag,css,text)=>{
        const node=document.createElement(tag);
        if(css) node.className=css;
        if(text) node.textContent=text;
        return node;
    };
    function choose(node,fn) {
        node.tabIndex=0;
        node.setAttribute('role','button');
        node.dataset.pick='true';
        node.onclick=fn;
        node.onkeydown=(e)=>{if(e.key==='Enter')fn()};
    }
    function show(id,v) {
        state.id=id;
        if(v)state.version=v;
        state.view='inspect';
        render();
    }
    const titleFor=id=>Number.isInteger(id)?labels[id]:samples[id].title;
    function viewCard(id,v,scale,region){
        return make({id,scale,region,version:state.original?0:v,painting:state.painting});
    }
    async function panel(id,v,scale,key,text) {
        const tile=element('figure');
        const label=element('figcaption');
        label.append(element('b',null,key),element('span',null,text));
        tile.append(await viewCard(id,v,scale),label);
        if(v)choose(tile,()=>show(id,v));
        return tile;
    }
    async function comparison(id) {
        return Promise.all([0,1,2,3].map(v=>panel(id,v,1.66,serial(v),finishes[v])));
    }
    async function closeups(id) {
        const nodes=['','费用与火焰','帘布与缝边','右上角铜线','中央分隔纹'].map(s=>element('div','column',s));
        // Same camera for all four rows. The region each image sees is in face coordinates.
        const regions=[[-8,-7,83,83],[-6,87,83,83],[177,-5,52,40],[63,201,98,46]];
        for(const v of [0,1,2,3]){
            const caption=element('div','stamp');
            caption.append(element('b',null,serial(v)),element('span',null,finishes[v]));
            nodes.push(caption);
            for(const crop of regions){
                const box=element('div','close');
                const canvas=await viewCard(id,v,6,crop);
                box.append(canvas);
                if(v)choose(box,()=>show(id,v));
                nodes.push(box);
            }
        }
        return nodes;
    }
    async function inspection(id,v) {
        const portrait=element('figure');
        portrait.append(await viewCard(id,v,2.64));
        choose(portrait,()=>zoom(false));
        const aside=element('aside');
        for(const [label,region] of [
            ['挂点与包边',[-2,-6,142,81]],['铜线与中央纹',[47,198,130,28]],['底板与转角',[85,314,142,30]]
        ]){
            const stack=element('div');
            stack.append(element('figcaption',null,label),await viewCard(id,v,8,region));
            aside.append(stack);
        }
        return [portrait,aside];
    }
    const options={
        compare:()=>comparison(state.id),
        craft:()=>closeups(state.id),
        types:()=>Promise.all(types.map((_,i)=>panel(i,state.version,1.66,['攻击','防御 / 技能','武器 / 能力','物资'][i],
                ['交叉束紧','自然垂弧','中央提帘','左提斜垂'][i]))),
        suits:()=>Promise.all(['neutral',...names.slice(0,4)].map(id=>panel(id,state.version,1.29,
                marks[names.indexOf(id)],titleFor(id)))),
        inspect:()=>inspection(state.id,state.version),
    };
    function fit(){
        const fraction=$('window').clientWidth/1760;
        $('plate').style.transform='scale('+fraction+')';
        $('window').style.height=Math.ceil($('plate').offsetHeight*fraction)+'px';
    }
    let count=0;
    async function render(){
        const ticket=++count;
        document.body.dataset.ready='0';
        const {view,id,version}=state;
        const variant=serial(version)+'　'+finishes[version];
        const info={
            compare:['高清手牌 · 铜边对比','A · R3　 /　 '+titleFor(id),'00 保留原稿。三版高清稿沿用相同的帘布、花色和文字位置。','01   —   03　铜边由薄至厚'],
            craft:['高清手牌 · 局部对比','每列固定位置与倍率','从左至右观察挂件、帘布、角花和分隔线。','224 × 340　 /　 8× 母版'],
            types:['手牌模板 · 四种帘形',variant,'灰布与浅色缝边。物资只留重量铜环，中央铜线贯通。','R3　旧铜压印'],
            suits:['手牌模板 · 中央分隔纹',variant,'职业牌统一使用四面骰。无花色四面刻问号，有花色四面采用 03 深刻实心。','A　/　R3　/　P5'],
            inspect:['高清手牌 · '+titleFor(id),variant,'保留定稿的费用、帘形、牌名和分隔线位置。','224 × 340　 /　 8× 母版']
        }[view];
        const line=await options[view]();
        if(ticket!==count)return;
        const plate=$('plate');
        plate.dataset.view=view;
        for(const [i,q] of ['h1','header p','footer span','footer em'].entries())plate.querySelector(q).textContent=info[i];
        $('lineup').replaceChildren(...line);
        for(const [group,value] of [['views',view],['styles',version],['subjects',id]])
            for(const b of $(group).children)b.setAttribute('aria-pressed',String(b.value===String(value)));
        $('paint').disabled=view==='types'||view==='inspect'&&Number.isInteger(id);
        if(!exportMode){
            const url=new URL(location.href);
            url.searchParams.set('view',view);url.searchParams.set('v',version);
            url.searchParams.set('id',Number.isInteger(id)?types[id]:id);
            url.searchParams.set('art',state.painting?'1':'0');
            history.replaceState(null,'',url.href);
        }
        fit();
        document.body.dataset.ready='1';
    }
    function group(key,list,handler){
        for(const [v,title] of list){
            const b=element('button',null,title);
            b.value=v;
            b.onclick=()=>{handler(v);render()};
            $(key).append(b);
        }
    }
    group('views',Object.entries(modes),view=>{
        if(Number.isInteger(state.id)&&!['types','inspect'].includes(view))state.id='spade';
        state.view=view;
    });
    group('styles',[1,2,3].map(v=>[v,serial(v)+' '+finishes[v]]),v=>{
        state.version=v;
        if(['compare','craft'].includes(state.view))state.view='inspect';
    });
    group('subjects',names.map((name,i)=>[name,marks[i]]),id=>{
        state.id=id;
        if(['types','suits'].includes(state.view))state.view='inspect';
    });
    $('paint').onchange=()=>{state.painting=$('paint').checked;render()};
    const full=clean=>make({id:state.id,version:state.version,painting:false,scale:8,text:!clean,transparentArt:clean});
    function dismiss(){
        const box=$('window');
        if(!box.classList.contains('zoom'))return;
        box.querySelector(':scope > canvas')?.remove();
        box.classList.remove('zoom');
        box.onclick=null;
        fit();
    }
    async function zoom(clean){
        const display=await full(clean);
        const box=$('window');
        box.classList.add('zoom');box.style.height='auto';
        box.append(display);box.scrollTop=0;
        box.scrollLeft=Math.max(0,(display.width-box.offsetWidth)/2);
        box.onclick=e=>{if(e.target===display||e.target===box)dismiss()};
    }
    $('save').onclick=()=>download(false);
    $('clean').onclick=()=>download(true);
    async function download(clean){
        if(!canDownload){await zoom(clean);return}
        const snapshot=await full(clean);
        snapshot.toBlob(blob=>{
            const link=document.createElement('a');
            link.href=URL.createObjectURL(blob);
            link.download='The-end-'+serial(state.version)+'-'+(types[state.id]||state.id)+(clean?'-template':'')+'-8x.png';
            link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);
        },'image/png');
    }
    window.addEventListener('resize',fit);
    window.addEventListener('keydown',e=>{
        if(e.code==='Escape')dismiss();
        if(e.code!=='Space'||e.target.matches('button,input,a')||$('window').classList.contains('zoom'))return;
        e.preventDefault();
        if(!state.original){state.original=true;document.body.classList.add('original');render()}
    });
    function release(){
        if(state.original){state.original=false;document.body.classList.remove('original');render()}
    }
    window.addEventListener('blur',release);
    window.addEventListener('keyup',e=>{if(e.code==='Space')release()});
    if(state.view==='inspect' && types.includes(query.get('id')))state.id=types.indexOf(query.get('id'));
    render().catch(err=>{$('status').textContent='加载失败，请保持模板与 layers 目录相邻。';console.error(err)});
})();
