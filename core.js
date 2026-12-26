'use strict';
const $=id=>document.getElementById(id), all=q=>[...document.querySelectorAll(q)], send=s=>chrome.webview.postMessage(s),ico=n=>icons[n]||'',clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),PI=Math.PI,cos=Math.cos,sin=Math.sin,round=Math.round;
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const btn=(act,icon,title)=>`<button data-do="${act}" title="${title}">${ico(icon)}</button>`;
const options=(list,v)=>Object.entries(list).map(([k,n])=>`<option value="${esc(k)}" ${String(v)===k?'selected':''}>${esc(n)}</option>`).join('');
const sl=(name,id,value,min=0,max=100,unit='%',step=1)=>`<label class="sl"><span>${name}</span><input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}" data-unit="${unit}"><output></output></label>`;
function range(i){i.style.setProperty('--p',100*(i.value-i.min)/(i.max-i.min)+'%');i.nextElementSibling.textContent=i.value+i.dataset.unit}
function ranges(){all('input[type=range]').forEach(range)}
document.addEventListener('dblclick',e=>{
    if(e.target.tagName!=='OUTPUT')return;
    let s=e.target.previousElementSibling;
    let n=prompt('Значение от '+s.min+' до '+s.max,s.value);
    if(n===null||!n.trim()||!Number.isFinite(Number(n.replace(',','.'))))return;
    s.value=n.replace(',','.');s.dispatchEvent(new Event('input',{bubbles:true}));s.dispatchEvent(new Event('change',{bubbles:true}))
})
document.addEventListener('input',e=>{if(e.target.type==='range')range(e.target)});
let timer;
function toast(msg){$('toast').textContent=msg;$('toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,3300)}
window.onerror=(msg,url,line,col)=>{toast('Ошибка • '+msg);send('log\t'+msg+' '+line+':'+col)};
window.onunhandledrejection=e=>{toast(e.reason.message||String(e.reason));send('log\t'+e.reason.stack)};
const blends={'source-over':'Обычный',darken:'Затемнение',multiply:'Умножение','color-burn':'Затемнение основы',lighten:'Осветление',screen:'Экран','color-dodge':'Осветление основы',overlay:'Перекрытие','soft-light':'Мягкий свет','hard-light':'Жёсткий свет',difference:'Разница',exclusion:'Исключение',hue:'Цветовой тон',saturation:'Насыщенность',color:'Цветность',luminosity:'Яркость'};
const board=$('board'),guide=$('guide'),stage=$('stage'),stack=$('stack'),ctx=c=>c.getContext('2d');
let docs=[],d,tool='brush',drag=null,historyMode=false,editingMask=false,space=false,grid=false,rulers=true,serial=1,clip=null,clonePoint=null,transform=null,preview=null,showing=false;
function canvas(w=d.w,h=d.h){let c=document.createElement('canvas');c.width=w;c.height=h;return c}
function copy(c,w=c.width,h=c.height){let t=canvas(w,h),x=ctx(t);x.imageSmoothingQuality='high';x.drawImage(c,0,0,w,h);return t}
function solid(w,h,color){let c=canvas(w,h);ctx(c).fillStyle=color;ctx(c).fillRect(0,0,w,h);return c}
function layer(name,c=canvas()){return {name,c,visible:true,lock:false,opacity:1,mode:'source-over',mask:null,text:null,effects:[]}}
const L=()=>d.layers[d.a],target=()=>editingMask?'mask':'c',C=()=>L()[target()];
function editable(){if(L().adjust&&!editingMask){toast('Для работы кистью выберите миниатюру маски');return false}if(L().lock||!L().visible||L().hiddenGroup){toast(L().lock?'Сначала снимите блокировку слоя':'Сначала включите видимость слоя');return false}return true}
function valid(w,h,n=1){return Number.isInteger(w)&&Number.isInteger(h)&&w>0&&h>0&&Math.max(w,h)<=12288&&w*h<=32000000&&w*h*n<=128000000}
function check(w,h,n=1){if(!valid(w,h,n))throw Error('Слишком большой документ. До 32 Мп и 12 288 пикселей по стороне, суммарно до 128 Мп по слоям.')}
function canAdd(n=1){if((d.frames.length&&d.frames.reduce((s,f)=>s+f.layers.length,0)+n>512)||d.layers.length+n>120||!valid(d.w,d.h,d.layers.length+n)){toast('Достигнут предел слоёв для этого размера');return false}return true}
function emptyWorkspace(){
    createDoc('Без имени '+serial++,1920,1080,[layer('Слой 1',canvas(1920,1080))],'',0,'Создание');
    d.starter=true
}
function createDoc(name,w,h,layers,key='',a=layers.length-1,initial='Открытие'){
    check(w,h,layers.length);
    if(docs.length===1&&d?.starter&&d.idx===0&&d.hist.length===1&&d.hist[0]===d.saved&&!d.key&&!pending)docs.pop();
    d={name,w,h,layers,a,key,frames:layers.savedFrames||[],frame:layers.frame||0,timeline:!!layers.savedFrames?.length,hist:[],idx:-1,saved:null,sel:null,closed:new Set(),path:layers.savedPath||[],guides:layers.guides||[],z:1,x:0,y:0,auto:true};
    docs.push(d);record(initial,false);d.saved=d.hist[0];activate(d);
}
function activate(doc){
    d=doc;channel=-1;quickMask=false;picked.clear();editingMask=false;clonePoint=null;transform=null;drag=null;preview=null;
    update();if(d.auto)fit();else place();$('docs').querySelector('.active')?.scrollIntoView({block:'nearest',inline:'nearest'});
}
function closeDoc(doc){
    if(doc.saved!==doc.hist[doc.idx]&&!confirm('Закрыть «'+doc.name+'» без сохранения изменений?'))return;
    retireBackup(doc);let n=docs.indexOf(doc);docs.splice(n,1);
    if(!docs.length)emptyWorkspace();else activate(doc===d?docs[Math.max(0,n-1)]:d);
}
function snapshot(name){return {name,frames:d.frames,frame:d.frame,w:d.w,h:d.h,a:d.a,layers:d.layers.map(l=>({...l})),sel:d.sel,path:d.path,guides:d.guides}}
function record(name,refresh=true){
    syncFrames();picked.clear();d.hist.splice(++d.idx);d.hist.push(snapshot(name));
    let used=0,seen=new Set();
    for(let i=d.idx;i>=0;i--){
        const h=d.hist[i];for(let c of [h.sel,...(h.frames.length?h.frames.flatMap(f=>f.layers):h.layers).flatMap(l=>[l.c,l.mask,l.smart?.src])])if(c&&!seen.has(c)){used+=c.width*c.height;seen.add(c)}
        if((used>(economy?36000000:84000000)||d.idx-i>(economy?16:50))&&i<d.idx-1){let removed=d.hist.splice(0,i+1);if(removed.includes(d.saved))d.saved=null;d.idx-=i+1;break}
    }
    if(refresh){d.starter=false;watchChanges(d);update()}
}
function restore(i){
    if(i<0||i>=d.hist.length)return;
    let s=d.hist[d.idx=i],resize=s.w!==d.w||s.h!==d.h;
    Object.assign(d,{frames:s.frames,frame:s.frame,w:s.w,h:s.h,a:s.a,sel:s.sel,path:s.path,guides:s.guides,layers:s.layers.map(l=>({...l}))});
    picked.clear();editingMask=false;clonePoint=null;watchChanges(d);update();if(resize)fit();
}
function setPixels(c){L()[target()]=c;if(!editingMask){L().text=null;L().smart=null;L().vector=null}}
function alphaApply(c,mask,op='destination-in'){let x=ctx(c);x.save();x.globalCompositeOperation=op;x.drawImage(mask,0,0);x.restore();return c}
const filterCache=new WeakMap();
function processed(l,upto=l.effects.length){
    if(!upto)return l.c;
    let key=l.effects,c=l.c,cached=filterCache.get(c);
    if(c!==preview&&cached?.key===key&&cached.upto===upto)return cached.c;
    for(let e of key.slice(0,upto))if(e.on)c=applyLive(c,e);
    if(l.c!==preview)filterCache.set(l.c,{key,upto,c});return c
}
function masked(l){let c=processed(l);return l.mask?alphaApply(copy(c),l.mask):c}
function bake(l){if(l.effects.length){l.c=processed(l);l.effects=[];l.text=null}}
function compose(out=board,layers=d.layers){
    if(out.width!==d.w||out.height!==d.h){out.width=d.w;out.height=d.h}
    return renderStack(out,layers)
}
function update(){
    if(!L().mask)editingMask=false;
    compose();place();drawTabs();drawLayers();ranges();timelineUI();
    $('size').textContent=d.w+' × '+d.h+' px';
    document.querySelector('[data-do=undo]').disabled=d.idx<=0;
    document.querySelector('[data-do=redo]').disabled=d.idx===d.hist.length-1;
}
function drawTabs(){
    backupLabel();
    $('docs').innerHTML='';
    for(let doc of docs){
        let tab=document.createElement('div');tab.className='tab'+(doc===d?' active':'');
        tab.innerHTML=`<span>${esc(doc.name)}${doc.saved!==doc.hist[doc.idx]?' •':''}</span><small class="tabmeta"></small><button title="Закрыть">${ico('x')}</button>`;
        tab.onclick=e=>{if(drag||transform)return;if(e.target.closest('button'))closeDoc(doc);else activate(doc)};
        $('docs').append(tab)
    }
    send('title\t'+Number(docs.some(o=>o.saved!==o.hist[o.idx]))+'\t'+d.name);
}
function syncZoom(){let t=document.querySelector('.active .tabmeta');if(t)t.textContent='@ '+round(d.z*1000)/10+'% (RGB/8)'}
function fit(){
    d.auto=true;let pad=rulers?18:0;
    d.z=Math.max(.01,Math.min((stage.clientWidth-pad-74)/d.w,(stage.clientHeight-pad-(showBar?103:55))/d.h));
    d.x=round((stage.clientWidth+pad-d.w*d.z)/2);d.y=round((stage.clientHeight+pad-d.h*d.z-(showBar?45:0))/2);place()
}
function zoom(z,x=stage.clientWidth/2,y=stage.clientHeight/2){
    d.auto=false;z=clamp(z,.01,48);d.x=x-(x-d.x)*z/d.z;d.y=y-(y-d.y)*z/d.z;d.z=z;place()
}
function place(){
    syncZoom();
    Object.assign(board.style,{left:d.x+'px',top:d.y+'px',width:d.w*d.z+'px',height:d.h*d.z+'px',imageRendering:d.z>=4?'pixelated':'auto'});
    $('percent').textContent=(round(d.z*1000)/10)+'%';overlay()
}
const outlineCache=new WeakMap();
function outline(c){
    if(outlineCache.has(c))return outlineCache.get(c);
    let w=c.width,h=c.height,a=ctx(c).getImageData(0,0,w,h).data,path=new Path2D(),count=0;
    for(let y=0;y<h&&count<180000;y++)for(let x=0;x<w;x++){
        let k=(y*w+x)*4+3;if(a[k]<100)continue;
        if(!x||a[k-4]<100){path.moveTo(x,y);path.lineTo(x,y+1);count++}
        if(x===w-1||a[k+4]<100){path.moveTo(x+1,y);path.lineTo(x+1,y+1);count++}
        if(!y||a[k-4*w]<100){path.moveTo(x,y);path.lineTo(x+1,y);count++}
        if(y===h-1||a[k+4*w]<100){path.moveTo(x,y+1);path.lineTo(x+1,y+1);count++}
    }
    outlineCache.set(c,path);return path
}
function overlay(){
    let w=stage.clientWidth,h=stage.clientHeight,z=d.z;
    if(guide.width!==w||guide.height!==h){guide.width=w;guide.height=h}
    let g=ctx(guide);g.clearRect(0,0,w,h);g.save();g.translate(d.x,d.y);g.scale(z,z);g.lineWidth=1/z;
    if(grid){let s=z>=9?1:Math.max(1,Math.ceil(35/z));g.strokeStyle='#ffffff42';g.beginPath();for(let x=0;x<=d.w;x+=s){g.moveTo(x,0);g.lineTo(x,d.h)}for(let y=0;y<=d.h;y+=s){g.moveTo(0,y);g.lineTo(d.w,y)}g.stroke()}
    if(d.sel&&!transform){
        let p=outline(d.sel);g.strokeStyle='#101014';g.lineWidth=2/z;g.stroke(p);g.strokeStyle='white';g.lineWidth=1/z;g.stroke(p)
    }
    if(drag?.kind==='quick'){g.save();g.globalAlpha=.5;g.drawImage(drag.mask,0,0,d.w,d.h);g.restore()}
    if(drag?.path){
        let p=drag.path;g.strokeStyle='black';g.stroke(p);g.strokeStyle='white';g.setLineDash([5/z,5/z]);g.stroke(p);
        if(drag.kind==='crop'){let r=rect(drag.start,drag.last);g.fillStyle='#0007';g.beginPath();g.rect(0,0,d.w,d.h);g.rect(r.x,r.y,r.w,r.h);g.fill('evenodd')}
    }
    if(onion&&d.timeline&&d.frame>0){g.save();g.globalAlpha=.28;g.drawImage(framePreview(d.frames[d.frame-1],d.w,d.h),0,0);g.restore()}
    drawExtras(g,z);
    if(transform)transformHandles(g,z);
    g.restore();
    if(rulers){
        g.fillStyle='#3c3c3c';g.fillRect(0,0,w,18);g.fillRect(0,0,18,h);g.font='10px Segoe UI';g.fillStyle='#c9c9c9';
        let s=10**Math.floor(Math.log10(75/z));if(s*z<32)s*=5;else if(s*z<55)s*=2;
        for(let axis=0;axis<2;axis++){
            let offset=axis?d.y:d.x;
            for(let i=Math.floor(-offset/(s*z));i*s*z+offset<(axis?h:w);i++){
                for(let j=0;j<5;j++){
                    let n=round(offset+(i+j/5)*s*z);if(n<18)continue;
                    if(axis)g.fillRect(j?15:11,n,j?3:7,1);else g.fillRect(n,j?15:11,1,j?3:7);
                    if(!j){g.save();if(axis){g.translate(10,n+4);g.rotate(PI/2)}else g.translate(n+4,11);g.fillText(round(i*s),0,0);g.restore()}
                }
            }
        }
    }
}
new ResizeObserver(()=>{if(d)d.auto?fit():place()}).observe(stage);
stage.onwheel=e=>{e.preventDefault();let b=stage.getBoundingClientRect();zoom(d.z*(e.deltaY<0?1.15:1/1.15),e.clientX-b.left,e.clientY-b.top)};
function selectLayer(i,mask=false){if(transform||drag)return;picked.clear();d.a=i;editingMask=mask;drawLayers();if(mask)toast('Маска • кисть открывает, ластик скрывает')}
const miniatureCache=new WeakMap();
function drawLayers(){
    let top=stack.scrollTop;stack.innerHTML='';refreshPanels();
    if(dockPage==='channels'||dockPage==='paths')return specialTab();
    $('props').hidden=historyMode;$('layeractions').hidden=historyMode;
    if(historyMode){
        d.hist.forEach((s,i)=>{let b=document.createElement('div');b.className='hist'+(i===d.idx?' sel':'');b.innerHTML=ico(i?'history':'file')+esc(s.name);b.style.opacity=i>d.idx?.45:1;b.onclick=()=>restore(i);stack.append(b)});
        stack.querySelector('.sel')?.scrollIntoView({block:'nearest'});return
    }
    $('blend').value=L().mode;$('lock').innerHTML=ico(L().lock?'lock':'lock-open');
    $('opacity').innerHTML=sl('Непрозр.','opLayer',round(L().opacity*100));range($('opLayer'));
    $('opLayer').oninput=e=>{L().opacity=e.target.value/100;compose()};
    $('opLayer').onchange=()=>record('Непрозрачность слоя');
    $('blend').onchange=e=>{L().mode=e.target.value;record('Режим наложения')};
    for(let i=d.layers.length-1;i>=0;i--){
        let l=d.layers[i];if(filterRow(l,i))continue;let b=document.createElement('div');b.className='layer'+(i===d.a?' sel':'');b.draggable=true;
        b.innerHTML=`<button title="Видимость">${ico(l.visible?'eye':'eye-off')}</button>`;
        b.querySelector('button').onclick=e=>{e.stopPropagation();l.visible=!l.visible;record('Видимость слоя')};
        layerSpecial(b,l,i);
        for(let m of ['c','mask'])if(l[m]&&!(m==='c'&&l.adjust)){
            let t=canvas(86,64),x=ctx(t),s=Math.min(86/d.w,64/d.h);
            if(m==='mask'){x.fillStyle='black';x.fillRect(0,0,86,64);let tmp=solid(86,64,'white');x.drawImage(alphaApply(tmp,copy(l.mask,86,64)),0,0)}
            else {let c=processed(l),small=miniatureCache.get(c);if(!small){small=canvas(86,64);ctx(small).drawImage(c,(86-d.w*s)/2,(64-d.h*s)/2,d.w*s,d.h*s);miniatureCache.set(c,small)}x.drawImage(small,0,0)}
            t.className='check'+(l.mask&&i===d.a&&target()===m?' target':'');t.title=m==='mask'?'Редактировать маску':'Пиксели слоя';
            t.onclick=e=>{e.stopPropagation();if(e.ctrlKey||e.shiftKey)selectRow(e,i);else selectLayer(i,m==='mask')};b.append(t);
        }
        let name=document.createElement('div');name.className='grow el';name.textContent=l.name;name.title=l.name+' • Дважды нажмите для переименования';b.append(name);
        if(l.effects.length){
            let fxButton=document.createElement('button');fxButton.innerHTML='<b style="color:var(--ac);font-style:italic">fx</b>';fxButton.title='Редактируемые фильтры';
            fxButton.onclick=e=>{e.stopPropagation();selectLayer(i);effectList()};b.append(fxButton)
        }
        if(l.lock||l.text||l.vector)b.insertAdjacentHTML('beforeend',ico(l.lock?'lock':l.vector?'pen-tool':'type'));
        b.onclick=e=>selectRow(e,i);
        b.ondblclick=()=>l.vector?editVector():l.adjust?adjust(l.adjust.id,true):l.text?textDialog(null,l.text):renameLayer();
        b.oncontextmenu=e=>{e.preventDefault();selectLayer(i);menu('Слой',e.clientX,e.clientY)};
        b.ondragstart=e=>e.dataTransfer.setData('text/plain','layer'+i);
        b.ondragover=e=>e.preventDefault();
        b.ondrop=e=>{let id=e.dataTransfer.getData('text/plain');if(!/^layer\d+$/.test(id))return;e.preventDefault();moveLayer(+id.slice(5),i)};
        stack.append(b)
    }
    stack.scrollTop=top;
}
function moveLayer(from,to){if(to<0||to>=d.layers.length||from===to)return;let dst=d.layers[to],src=d.layers[from];src.folder=dst.folder;src.hiddenGroup=dst.hiddenGroup;d.layers.splice(to,0,d.layers.splice(from,1)[0]);d.a=to;record('Порядок слоёв')}
function add(l,name='Новый слой'){
    if(!canAdd())return;dockPage='layers';historyMode=false;if(!l.folder&&L().folder){l.folder=L().folder;l.hiddenGroup=L().hiddenGroup}if(l.folder)d.closed.delete(l.folder);d.layers.splice(++d.a,0,l);editingMask=false;record(name);stack.querySelector('.sel')?.scrollIntoView({block:'nearest'})
}
function merge(all=false){
    if(all){d.layers=[layer('Сведение',copy(compose()))];d.a=0}
    else{if(!d.a||!editable()||d.layers[d.a-1].lock||!d.layers[d.a-1].visible)return toast('Нужен видимый разблокированный слой снизу');
        let c=compose(canvas(),d.layers.slice(d.a-1,d.a+1));d.layers.splice(--d.a,2,layer(d.layers[d.a].name,c))}
    editingMask=false;record('Объединение слоёв')
}
