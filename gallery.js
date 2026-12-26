const specialFX={bloom:[[1,70,22],[0,100,62],[0,255,142]],rgbSplit:[[1,75,8]],halftone:[[2,60,9]],tiltShift:[[1,65,17],[0,100,53],[1,45,15]],synthMap:[],tape:[[1,60,4],[1,100,21],[0,100,17]]};
function extraFilter(c,key,v,s){
    let [a,b,f]=v,w=c.width,h=c.height,t=copy(c),g=ctx(t),im=g.getImageData(0,0,w,h),data=im.data,src=data.slice(),seed=747;
    let radius=Math.max(1,round(a*s)),blur;
    if(key==='bloom'||key==='tiltShift'){
        let base=c;
        if(key==='bloom'){
            base=copy(c);let x=ctx(base),pix=x.getImageData(0,0,w,h),p=pix.data;
            for(let j=0;j<p.length;j+=4){
                let factor=clamp((p[j]*.27+p[j+1]*.65+p[j+2]*.08-f)/Math.max(1,255-f));
                for(let k=j;k<j+3;k++)p[k]*=factor
            }
            x.putImageData(pix,0,0)
        }
        blur=ctx(filtered(base,'blur',[radius])).getImageData(0,0,w,h).data
    }
    if(key==='halftone'){
        let pitch=Math.max(3,radius);g.fillStyle='#fff3d8';g.fillRect(0,0,w,h);g.fillStyle='#211f31';g.beginPath();
        for(let y=0,row=0;y<h+pitch;y+=pitch,row++)for(let x=row%2?pitch*.5:0;x<w+pitch;x+=pitch){
            let l=4*(Math.min(y,h-1)*w+Math.min(round(x),w-1)),r=pitch*.67*Math.sqrt(clamp(1-(src[l]*.27+src[l+1]*.65+src[l+2]*.08)/255));
            g.moveTo(x+r,y);g.arc(x,y,r,0,PI*2)
        }
        g.fill();return alphaApply(t,c)
    }
    const colors=[[16,9,44],[56,34,126],[181,43,151],[251,109,109],[255,230,149],[255,251,229]];
    let rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
    for(let y=0;y<h;y++){
        let fade=clamp((Math.abs(y/h-b/100)-f/100)/.21),offset=key==='tape'?round((sin(y*.06)+rnd()-.5+(rnd()<.018?3:0))*radius):0;
        for(let x=0;x<w;x++){
            let j=(y*w+x)*4;if(!data[j+3])continue;
            if(key==='synthMap'){
                let n=clamp((data[j]*.23+data[j+1]*.7+data[j+2]*.07)/255)*4.999,i=Math.floor(n);
                for(let k=0;k<3;k++)data[j+k]=colors[i][k]+(colors[i+1][k]-colors[i][k])*(n-i)
            }else if(key==='rgbSplit'||key==='tape'){
                let noise=key==='tape'?f*(rnd()-.5):0,scan=key==='tape'&&y%3===0?1-b/100:1;
                for(let k=0;k<3;k++){
                    let l=(w*y+clamp(x+offset+radius*(k-1),0,w-1))*4;
                    data[j+k]=(src[l+3]?src[l+k]:src[j+k])*scan+noise
                }
            }else for(let k=j;k<j+3;k++)data[k]=key==='bloom'?src[k]+(255-src[k])*blur[k]*b/25500:src[k]+(blur[k]-src[k])*fade*fade*(3-2*fade)
        }
    }
    g.putImageData(im,0,0);return t
}
function renderFX(c,pack,scale=1){
    for(let {filter,values} of pack.steps)c=Object.hasOwn(specialFX,filter)?extraFilter(c,filter,values,scale):filtered(c,filter,values,scale);
    return c
}
function parsePack(spec){
    if(!spec||![1,2].includes(spec.luma)||typeof spec.name!=='string'||!spec.name.trim()||!Array.isArray(spec.steps)||!spec.steps.length||spec.steps.length>10)throw Error('Нужен файл LumaFX с 1–10 операциями');
    let pack={name:spec.name.trim().slice(0,50),group:'Мои',note:String(spec.note||'Пользовательская цепочка фильтров').slice(0,145),steps:[]};
    for(let e of spec.steps){
        if(typeof e?.filter!=='string'||!Object.hasOwn(fx,e.filter)&&!Object.hasOwn(specialFX,e.filter))throw Error('Неизвестный фильтр');
        let params=Object.hasOwn(specialFX,e.filter)?specialFX[e.filter]:fx[e.filter].slice(1).map(x=>x.slice(1));
        let values=params.map((p,i)=>Number.isFinite(e.values?.[i])?clamp(e.values[i],p[0],p[1]):p[2]);
        pack.steps.push({filter:e.filter,values})
    }
    return pack
}
let galleryChoice=0,galleryScope='all',gallerySession=null;
function installPlugin(code){
    let result=parsePack(JSON.parse(code.replace(/^\uFEFF/,'')));
    let i=plugins.findIndex(p=>p.group==='Мои'&&p.name===result.name);
    if(i===-1)i=plugins.length;
    plugins[i]=result;galleryChoice=i;
    if(gallerySession&&!$('shade').hidden&&$('gallery'))gallerySession.select(i,true);else pluginDialog()
}
function galleryInit(){
    for(let data of stockFX)plugins.push({...parsePack(data),group:data.group,stock:true});
    galleryChoice=plugins.findIndex(p=>p.name==='Синтвейв')
}
function pluginDialog(){
    if(transform||drag)return;
    stopPlayback();
    let idx=clamp(galleryChoice,0,plugins.length-1),category=plugins[idx].group;
    let src,scaled,rendered,scale,split=.47,thumb=new Map(),frame=0;
    if(L().adjust)galleryScope='all';
    function source(){
        src=galleryScope==='all'?board:renderedLayer(L());
        scale=Math.min(1,840/src.width,650/src.height);
        scaled=copy(src,Math.max(1,round(src.width*scale)),Math.max(1,round(src.height*scale)));thumb.clear()
    }
    function show(){
        let c=$('compare'),g=ctx(c),w=c.width,h=c.height,xx=split*w;
        g.clearRect(0,0,w,h);g.drawImage(scaled,0,0);
        g.save();g.beginPath();g.rect(xx,0,w-xx,h);g.clip();
        g.globalAlpha=+$('fxStrength').value/100;g.drawImage(rendered,0,0);g.restore();
        $('divider').style.left=split*100+'%';
        $('beforeTag').hidden=split<.18;$('afterTag').hidden=split>.82
    }
    function updatePreview(){
        rendered=renderFX(scaled,plugins[idx],scale);
        let c=$('compare');c.width=scaled.width;c.height=scaled.height;
        let box=$('previewFX'),k=Math.min((box.clientWidth-16)/c.width,(box.clientHeight-16)/c.height);
        $('splitFX').style.width=Math.max(1,round(c.width*k))+'px';$('splitFX').style.height=Math.max(1,round(c.height*k))+'px';
        show()
    }
    function tiles(){
        let groups=[...new Set(plugins.map(p=>p.group))];
        $('fxGroups').replaceChildren();$('fxTiles').replaceChildren();
        for(let group of groups){
            let b=document.createElement('button');b.textContent=group;b.classList.toggle('active',category===group);
            b.onclick=()=>select(plugins.findIndex(p=>p.group===group),true);$('fxGroups').append(b)
        }
        let z=Math.min(1,190/src.width,146/src.height),sample=copy(src,Math.max(1,round(src.width*z)),Math.max(1,round(src.height*z)));
        for(let [i,p] of plugins.entries())if(p.group===category){
            let b=document.createElement('button');b.className='fxTile';b.dataset.plugin=String(i);b.title=p.note;
            if(!thumb.has(i))thumb.set(i,renderFX(sample,p,z));
            b.append(thumb.get(i));let name=document.createElement('span');name.textContent=p.name;b.append(name);
            b.onclick=()=>select(i,false);$('fxTiles').append(b)
        }
    }
    function select(i,rebuild=false){
        idx=i;galleryChoice=i;let p=plugins[i];category=p.group;
        if(rebuild)tiles();
        $('fxName').textContent=p.name;$('fxNote').textContent=p.note;
        $('fxRemove').hidden=!!p.stock;
        all('#fxTiles button').forEach(b=>b.classList.toggle('selected',+b.dataset.plugin===i));updatePreview()
    }
    function close(){gallerySession=null;cancelAnimationFrame(frame);window.removeEventListener('resize',schedule)}
    function schedule(){cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{if($('compare')&&!$('shade').hidden)updatePreview()})}
    function apply(){
        if(!canAdd())return false;
        let opacity=+$('fxStrength').value/100;
        let pack=plugins[idx],out=copy(src);
        let l=layer(pack.name,out);l.opacity=opacity;l.effects=[{id:'recipe',pack:structuredClone(pack),on:true,v:[],mix:100}];
        if(d.sel)l.mask=copy(d.sel);
        if(galleryScope==='all'){
            d.layers.push(l);d.a=d.layers.length-1;editingMask=false;dockPage='layers';historyMode=false;record('LumaFX • '+pack.name);stack.scrollTop=0
        }else add(l,'LumaFX • '+pack.name);
        close();toast('Новый слой • '+pack.name);return true
    }
    let html=`<div id="gallery">
        <div id="galleryTop"><select id="scope"><option value="all">Весь кадр</option><option value="layer" ${L().adjust?'disabled':''}>Активный слой</option></select><div class="grow"></div><button id="fxImport">${ico('folder-open')}Загрузить .lumafx</button></div>
        <div id="fxColumns"><div id="previewFX"><div id="splitFX" class="check"><canvas id="compare"></canvas>
        <span id="beforeTag">До</span><span id="afterTag">После</span><i id="divider"><b>↔</b></i></div></div>
        <div id="fxBrowse"><div id="fxGroups"></div><div id="fxTiles"></div></div></div>
        <div id="fxDetails"><div><b id="fxName"></b><p id="fxNote"></p></div><button id="fxRemove" title="Убрать из списка">${ico('trash-2')}</button><div class="grow"></div>${sl('Сила','fxStrength',100,1)}</div>
        <small class="galleryNote">${d.sel?'Эффект применится только внутри выделения.':'Перетащите разделитель для сравнения.'} Настройки доступны по кнопке fx на слое.</small>
    </div>`;
    dialog('LumaFX',html,apply,'На новый слой',()=>{
        gallerySession={select};$('scope').value=galleryScope;
        $('fxImport').onclick=()=>send('pickAdvanced\tplugin');
        $('fxRemove').onclick=()=>{if(!plugins[idx].stock){plugins.splice(idx,1);select(0,true)}};
        $('scope').onchange=e=>{galleryScope=e.target.value;source();select(idx,true)};
        $('fxStrength').oninput=show;
        let bar=$('splitFX');
        let slide=e=>{let b=bar.getBoundingClientRect();split=clamp((e.clientX-b.left)/b.width,0,1);show()};
        bar.onpointerdown=e=>{bar.setPointerCapture(e.pointerId);slide(e)};
        bar.onpointermove=e=>{if(bar.hasPointerCapture(e.pointerId))slide(e)};
        bar.ondblclick=()=>{split=.5;show()};
        window.addEventListener('resize',schedule);source();select(idx,true)
    },close)
}
