const railItems={
    history:['history','История'],navigator:['map','Навигатор'],histogram:['chart-no-axes-combined','Гистограмма'],info:['info','Инфо'],brushes:['paintbrush','Кисти'],adjustments:['sliders-horizontal','Коррекция'],character:['type','Символ'],styles:['blend','Стили слоя'],guides:['ruler','Направляющие']
};
const textButton=(action,s,icon='')=>'<button class="flat" data-do="'+action+'">'+ico(icon)+esc(s)+'</button>';
const layerType=l=>l.vector?'Векторная фигура':l.adjust?'Корректирующий слой':l.smart?'Смарт-слой':l.text?'Текстовый слой':'Пиксельный слой';
function contextBar(){
    let c=$('contextBar');c.hidden=!showBar||!!transform;
    if(c.hidden)return;
    let items=L().vector&&tool!=='pen'?[['vector','Свойства фигуры','shapes'],['nodes','Узлы','pen-tool'],['transform','','scaling']]:tool==='pen'?[['pathSelect','Выделение','square-dashed'],['fillPath','Залить','paint-bucket'],['clearPath','','trash-2']]:
        d.sel?[['eraseAI','Удалить • ИИ','sparkles'],['inverse','Инверсия','contrast'],['mask','','square-dot'],['deselect','Снять выделение','x']]:
        L().adjust?[['editAdjustment','Настроить коррекцию','sliders-horizontal'],['clipLayer','Обтравочная маска','corner-down-right']]:
        L().text?[['editText','Изменить текст','type'],['transform','Трансформация','scaling']]:
        [['aiCut','Отделить объект','sparkles'],['aiBack','Заменить фон','image'],['transform','','scaling'],['newAdjustment','','contrast']];
    c.innerHTML='<span class="grip" title="Перетащите панель">'+ico('grip-vertical')+'</span>'+items.map(([id,t,i])=>'<button title="'+(t||({mask:'Добавить маску',transform:'Трансформировать',newAdjustment:'Коррекция',clearPath:'Очистить контур'})[id])+'" class="'+(t?'action':'')+'" data-do="'+id+'">'+ico(i)+t+'</button>').join('')+btn('bar','ellipsis','Скрыть панель • вернуть через меню «Окно»');
    c.firstChild.onpointerdown=e=>{
        let b=c.getBoundingClientRect(),a=c.parentElement.getBoundingClientRect();
        c.setPointerCapture(e.pointerId);
        c.onpointermove=p=>{if(c.hasPointerCapture(p.pointerId)){c.style.left=clamp(b.x+b.width/2-a.x+p.clientX-e.clientX,b.width/2,a.width-b.width/2)+'px';c.style.bottom=clamp(a.bottom-b.bottom+e.clientY-p.clientY,0,a.height-75)+'px'}}
    }
}
function adjustIcons(){
    return '<div class="iconShelf">'+Object.entries(adjustments).map(([k,n])=>btn('adj-'+k,n,fx[k][0])).join('')+'</div>'
}
function stylesUI(){
    return '<div class="row">'+textButton('style','Стиль слоя…','blend')+textButton('effectList','Фильтры','sliders-horizontal')+'</div><div class="row">'+textButton('shadowStyle','Тень')+textButton('strokeStyle','Обводка')+textButton('glowStyle','Свечение')+'</div>'
}
function midPanel(){
    let m=$('midBody'),l=L();if(!l)return;
    for(let id of ['property','adjust','styles'])$(id+'Tab').classList.toggle('active',midPage===id);
    if(midPage==='adjust'){m.innerHTML='<div class="row mut">Добавить корректирующий слой</div>'+adjustIcons();return}
    if(midPage==='styles'){m.innerHTML=stylesUI();return}
    let r=l.smart,type=layerType(l);
    let info=`<div class="row typeLine">${ico(l.adjust?'contrast':l.smart?'file-box':l.text?'type':'layers')}<b class="grow el">${type}</b>${btn('rename','pencil','Переименовать')}</div>`;
    if(l.adjust){
        m.innerHTML=info+'<div class="row">'+textButton('editAdjustment','Изменить параметры','sliders-horizontal')+btn('clipLayer','corner-down-right','Обтравочная маска')+'</div><span class="mut">Влияние регулируется непрозрачностью и маской.</span>';return
    }
    let data=`<div class="numbers">Ш<span>${r?round(r.w):d.w} px</span>В<span>${r?round(r.h):d.h} px</span></div>`;
    let actions=l.vector?textButton('vector','Свойства фигуры'):l.text?textButton('editText','Изменить текст'):r?textButton('restoreSmart','Оригинал'):textButton('aiCut','Убрать фон • ИИ');
    m.innerHTML=info+data+'<div class="row">'+textButton('transform','Трансформация','scaling')+actions+'</div>'
}
function channelImage(c,index){
    if(index<0)return c;
    let t=copy(c),im=ctx(t).getImageData(0,0,t.width,t.height),a=im.data;
    for(let i=0;i<a.length;i+=4){let v=a[i+index];a[i]=a[i+1]=a[i+2]=v;a[i+3]=255}
    ctx(t).putImageData(im,0,0);return t
}
function specialTab(){
    $('props').hidden=$('layeractions').hidden=true;
    if(dockPage==='channels'){
        ['RGB','Красный','Зелёный','Синий','Альфа'].forEach((name,i)=>{
            let t=document.createElement('div');t.className='panelRow'+(channel===i-1?' sel':'');
            t.append(channelImage(copy(board,74,52),i-1),document.createTextNode(name));
            t.insertAdjacentHTML('beforeend','<span class="grow"></span>'+ico(channel===i-1?'eye':'eye-off'));
            t.onclick=()=>{channel=i-1;drawLayers();overlay()};stack.append(t)
        });
        if(channel>=0)stack.insertAdjacentHTML('beforeend','<div class="actions">'+textButton('loadChannel','Загрузить как выделение','square-dashed')+'</div>')
    }else{
        stack.innerHTML='<div class="panelRow">'+ico('pen-tool')+' Рабочий контур · точек '+d.path.length+'</div><div class="actions">'+btn('pen','pen-tool','Перо')+btn('fillPath','paint-bucket','Заливка')+btn('strokePath','brush','Обводка')+btn('pathSelect','square-dashed','Выделение')+btn('clearPath','trash-2','Удалить')+'</div><p style="padding:0 12px">Ставьте точки пером. Тяните мышь для плавной кривой. Ctrl перемещает точку, Alt удаляет.</p>'
    }
}
function loadChannel(){
    if(channel<0)return;
    let m=channelImage(board,channel),im=ctx(m).getImageData(0,0,d.w,d.h);for(let i=0;i<im.data.length;i+=4)im.data[i+3]=im.data[i];ctx(m).putImageData(im,0,0);
    setDock('layers');selectArea(m)
}
function setDock(page){
    if(transform||drag)return;
    dockPage=page;historyMode=page==='history';if(page!=='channels')channel=-1;
    drawLayers();overlay()
}
function histogram(){
    let small=copy(board,332,216),p=ctx(small).getImageData(0,0,332,216).data,a=[0,1,2].map(()=>new Uint32Array(256)),c=canvas(256,128),x=ctx(c);
    for(let i=0;i<p.length;i+=4)if(p[i+3])for(let j=0;j<3;j++)a[j][p[i+j]]++;
    x.fillStyle='#232323';x.fillRect(0,0,256,128);x.globalCompositeOperation='screen';
    a.forEach((v,j)=>{
        let high=Math.max(1,...v);x.fillStyle=['#ff5050','#4ccb67','#388ffe'][j];
        for(let i=0;i<256;i++)x.fillRect(i,128,1,-126*Math.sqrt(v[i]/high))
    });return c
}
function drawerContent(){
    if(!pane)return;
    let b=$('drawerBody');b.replaceChildren();$('drawerTitle').textContent=railItems[pane][1];
    if(pane==='history'){
        d.hist.forEach((s,i)=>{let t=document.createElement('div');t.className='hist'+(d.idx===i?' sel':'');t.textContent=(i+1)+'   '+s.name;t.onclick=()=>restore(i);b.append(t)});b.querySelector('.sel')?.scrollIntoView({block:'nearest'})
    }
    if(pane==='navigator'){
        let z=Math.min(236/d.w,200/d.h),c=copy(board,Math.max(1,round(z*d.w)),Math.max(1,round(z*d.h))),g=ctx(c);
        g.strokeStyle='#ff594b';g.lineWidth=2;g.strokeRect(-d.x*z/d.z,-d.y*z/d.z,stage.clientWidth*z/d.z,stage.clientHeight*z/d.z);
        c.style.cursor='crosshair';c.onclick=e=>{let rect=c.getBoundingClientRect();d.auto=false;d.x=stage.clientWidth/2-(e.clientX-rect.x)*d.w*d.z/rect.width;d.y=stage.clientHeight/2-(e.clientY-rect.y)*d.h*d.z/rect.height;place();drawerContent()};
        b.append(c);b.insertAdjacentHTML('beforeend','<div class="actions">'+btn('minus','minus','Уменьшить')+textButton('fit','Вписать')+textButton('one','100%')+btn('plus','plus','Увеличить')+'</div>')
    }
    if(pane==='histogram'){b.append(histogram());b.insertAdjacentHTML('beforeend','<small>RGB · по сводной миниатюре</small>')}
    if(pane==='info')b.innerHTML='Холст &nbsp; '+d.w+' × '+d.h+' px<p>'+layerType(L())+'</p>Каналы &nbsp; RGB / 8 <p>Слоёв &nbsp; '+d.layers.length+'</p><span id="cursorInfo">Наведите курсор на холст</span>';
    if(pane==='adjustments')b.innerHTML=adjustIcons();
    if(pane==='styles')b.innerHTML=stylesUI();
    if(pane==='guides')b.innerHTML=textButton('guide','Новая направляющая…')+textButton('toggleGuides',showGuides?'Скрыть направляющие':'Показать направляющие')+textButton('clearGuides','Удалить все');
    if(pane==='character')b.innerHTML=textButton('textTool','Добавить текст','type')+textButton('editText','Редактировать слой')+'<p>'+(L().text?esc(L().text.font)+' • '+L().text.size+' px':'Для изменения шрифта выберите текстовый слой.')+'</p>';
    if(pane==='brushes'){
        b.insertAdjacentHTML('beforeend','<button class="flat" data-do="brushStudio">Мастерская кистей…</button>');
        let set=[['Мягкая круглая',90,0,'round'],['Жёсткая круглая',30,100,'round'],['Перо',6,94,'round'],['Аэрограф',160,0,'round'],['Пиксель',1,100,'square'],['Плоская кисть',42,95,'square']];
        for(let [name,size,h,tip] of set){let a=document.createElement('button');a.className='flat';a.textContent=name+'  ·  '+size+' px';a.onclick=()=>{Object.assign(prefs,{diam:size,hard:h,tip,gap:10,jitter:0,flow:100,pressure:'size',angle:0,alpha:size===160?20:100,paint:'normal'});choose('brush')};b.append(a)}
    }
}
function openDrawer(key){
    pane=pane===key?null:key;$('drawer').hidden=!pane;
    all('#rail [data-do]').forEach(b=>b.classList.toggle('on',b.dataset.do==='panel-'+pane));
    drawerContent()
}
function refreshPanels(){
    syncZoom();midPanel();contextBar();
    for(let key of ['layers','history','channels','paths'])$(key+'Tab').classList.toggle('active',dockPage===key);
    if(dockPage!=='channels')channel=-1;
    channelSurface=channel<0?null:channelImage(board,channel);
    drawerContent();overlay()
}
function setupPanels(){
    $('rail').innerHTML='<button class="railHead" data-do="side" title="Свернуть панели">'+ico('chevrons-right')+'</button>'+Object.entries(railItems).map(([id,[i,n]],k)=>([4,8].includes(k)?'<hr>':'')+btn('panel-'+id,i,n)).join('');
    $('dismissDrawer').onclick=()=>openDrawer(null);
    for(let key of ['layers','history','channels','paths'])$(key+'Tab').onclick=()=>setDock(key);
    for(let key of ['property','adjust','styles'])$(key+'Tab').onclick=()=>{midPage=key;midPanel()};
    for(let key of ['color','swatch','grad'])$(key+'Tab').onclick=()=>{
        for(let [id,el] of [['color','picker'],['swatch','swatches'],['grad','gradients']]){$(id+'Tab').classList.toggle('active',key===id);$(el).hidden=key!==id}
    };
    for(let pair of [['#141e30','#6dd5ed'],['#662d8c','#ed1e79'],['#f3904f','#3b4371'],['#ee9ca7','#ffdde1'],['#1d976c','#93f9b9'],['#000000','#ffffff']]){
        let b=document.createElement('button');b.style.cssText='width:100%;height:21px;margin-bottom:4px;background:linear-gradient(90deg,'+pair.join(',')+')';b.title=pair.join(' → ');
        b.onclick=()=>{bg=pair[1];setColor(pair[0]);prefs.grad='line';choose('gradient')};$('gradients').append(b)
    }
    $('midHide').onclick=()=>act('middle');
    $('searchLayer').oninput=()=>drawLayers();
    all('[data-kind]').forEach(b=>b.onclick=()=>{
        kindFilter=kindFilter===b.dataset.kind?'':b.dataset.kind;
        if(kindFilter==='reset'){kindFilter='';$('searchLayer').value=''}
        all('[data-kind]').forEach(k=>k.classList.toggle('on',kindFilter===k.dataset.kind));drawLayers()
    });
    let g=$('sideGrip');g.onpointerdown=e=>g.setPointerCapture(e.pointerId);
    g.onpointermove=e=>{if(g.hasPointerCapture(e.pointerId))document.body.style.setProperty('--dock',clamp(innerWidth-e.clientX,270,innerWidth*.46)+'px')};
    stage.addEventListener('pointermove',e=>{if(pane==='info'){let p=coords(e);if(inside(p))$('cursorInfo').textContent='RGB    '+Array.from(ctx(board).getImageData(p.x,p.y,1,1).data).slice(0,3).join('   ')}})
}
