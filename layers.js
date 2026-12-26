const adjustments={light:'sun',levels:'chart-column-increasing',curves:'chart-spline',balance:'scale',gray:'circle-slash-2',invert:'contrast',sepia:'aperture',threshold:'circle-dot',poster:'layers-3',auto:'wand-sparkles',vignette:'scan',grain:'grain',blur:'droplet',sharp:'triangle'};
adjustments.grain='scatter-chart';
let picked=new Set(),kindFilter='',dockPage='layers',midPage='property',channel=-1,pane=null,showBar=true,quickMask=false;
function renderedLayer(l){
    let c=masked(l);
    if(l.style)c=styled(c,l.style);
    return c
}
function renderStack(out,layers){
    let g=ctx(out),base=null;
    g.save();g.clearRect(0,0,out.width,out.height);
    for(let l of layers){
        if(!l.clipped&&!l.adjust)base=null;
        if(!l.visible||l.hiddenGroup||!l.opacity)continue;
        let v=drag?.moving?.get(l)||(preview&&l===L()?{...l,[target()]:preview}:l),c;
        if(v.adjust){
            let a=v.adjust;c=filtered(out,a.id,a.v);
            if(v.mask)alphaApply(c,v.mask);
        }else c=renderedLayer(v);
        if(v.clipped){
            if(!base)continue;
            c=alphaApply(copy(c),base)
        }else if(!v.adjust)base=c;
        g.globalAlpha=v.opacity;g.globalCompositeOperation=v.adjust&&v.mode==='source-over'?'source-atop':v.mode;g.drawImage(c,0,0)
    }
    g.restore();return out
}
function adjust(id,edit=false){
    if(!Object.hasOwn(adjustments,id))return;
    if(edit&&L().lock)return toast('Слой заблокирован');
    if(!edit&&!canAdd())return;
    let [name,...params]=fx[id],old=edit?L().adjust:null;
    let source=compose(canvas(),d.layers.slice(0,d.a+(edit?0:1)));
    let scale=Math.min(1,348/d.w,215/d.h),small=copy(source,Math.max(1,round(d.w*scale)),Math.max(1,round(d.h*scale)));
    function values(){return params.map((_,i)=>+$('adj'+i).value)}
    function apply(){
        let a={id,v:values()};
        if(edit){L().adjust=a;record('Настройка • '+name)}
        else{
            let l=layer(name);l.adjust=a;l.mask=d.sel?copy(d.sel):solid(d.w,d.h,'white');d.sel=null;
            add(l,'Коррекция • '+name);editingMask=false
        }
        midPage='property';drawLayers()
    }
    if(!params.length&&!edit)return apply();
    dialog('Корректирующий слой • '+name,'<div id="adjustPreview" class="check"></div>'+params.map(([s,min,max,value,step],i)=>sl(s,'adj'+i,old?.v[i]??value,min,max,'',step||1)).join('')+'<p class="mut">Обрабатывает видимые слои ниже. Для локальной коррекции используйте маску.</p>',apply,edit?'Сохранить':'Добавить',()=>{
        function repaint(){let c=filtered(small,id,values(),scale);c.className='preview';$('adjustPreview').replaceChildren(c)}
        all('#modal input').forEach(e=>e.oninput=repaint);repaint()
    })
}
function styled(src,s,k=1){
    let c=canvas(src.width,src.height),g=ctx(c),w=src.width,h=src.height;
    if(s.shadow>0){g.shadowOffsetX=k*s.dx;g.shadowOffsetY=k*s.dy;g.shadowBlur=k*s.blur;g.shadowColor=s.shadowColor;g.globalAlpha=s.shadow/100;g.drawImage(src,0,0);g.shadowColor='transparent';g.globalAlpha=1}
    if(s.glow>0){g.shadowBlur=s.glow*k;g.shadowColor=s.glowColor;g.drawImage(src,0,0);g.shadowColor='transparent'}
    if(s.stroke>0){
        let st=canvas(w,h),x=ctx(st),r=k*s.stroke;
        for(let i=0;i<24;i++)x.drawImage(src,r*cos(PI*i/12),r*sin(PI*i/12));
        x.globalCompositeOperation='source-in';x.fillStyle=s.strokeColor;x.fillRect(0,0,w,h);g.drawImage(st,0,0)
    }
    g.drawImage(src,0,0);
    if(s.tint>0){let fill=alphaApply(solid(w,h,s.tintColor),src);g.globalAlpha=s.tint/100;g.drawImage(fill,0,0)}
    return c
}
const defaultsStyle={shadow:0,shadowColor:'#000000',dx:12,dy:14,blur:22,stroke:0,strokeColor:'#ffffff',glow:0,glowColor:'#fff1ac',tint:0,tintColor:'#558cff'};
function readStyle(raw){
    let s={...defaultsStyle};for(let k in s)if(typeof s[k]==='number'&&Number.isFinite(raw[k]))s[k]=clamp(raw[k],-200,200);else if(typeof s[k]==='string'&&/^#[a-f0-9]{6}$/i.test(raw[k]))s[k]=raw[k];
    return s
}
function styleDialog(preset={}){
    if(L().adjust||L().lock)return toast('Выберите обычный разблокированный слой');
    let s={...defaultsStyle,...L().style,...preset},source=masked(L()),k=Math.min(1,338/d.w,145/d.h),thumb=copy(source,Math.max(1,round(k*d.w)),Math.max(1,round(k*d.h)));
    let props=[['shadow','Тень',100],['dx','Смещение X',150,-150],['dy','Смещение Y',150,-150],['blur','Размытие',120],['stroke','Обводка',40],['glow','Свечение',150],['tint','Цвет',100]];
    dialog('Стиль слоя','<div id="stylePreview" class="check"></div>'+props.map(([id,title,max,min])=>'<div class="row">'+sl(title,'sty'+id,s[id],min||0,max,max===100?'%':' px')+(s[id+'Color']?'<input type="color" id="sty'+id+'Color" value="'+s[id+'Color']+'">':'')+'</div>').join('')+'<button id="clearStyle" class="flat">Очистить стиль</button>',()=>{L().style=s;record('Стиль слоя')},'ОК',()=>{
        function refreshStyle(){for(let key in s){let el=$('sty'+key);s[key]=el.type==='range'?+el.value:el.value}
            let c=styled(thumb,s,k);c.className='preview';$('stylePreview').replaceChildren(c)}
        all('#modal input').forEach(i=>i.oninput=refreshStyle);refreshStyle();
        $('clearStyle').onclick=()=>{L().style=null;record('Удаление стиля');$('shade').hidden=true}
    })
}
function smartLayer(){
    if(!editable())return;
    if(L().smart){L().smart=null;record('Растрирование смарт-слоя');return}
    let r=bounds(C());if(!r||editingMask)return toast('Выберите непустой слой');
    L().smart={src:C(),r,x:r.x+r.w/2,y:r.y+r.h/2,w:r.w,h:r.h,angle:0};record('Создание смарт-слоя')
}
function refreshSmart(){
    if(!L().smart)return toast('Выберите смарт-слой');if(!editable())return;
    L().c=L().smart.src;L().smart=null;let r=bounds(L().c);if(r)L().smart={src:L().c,r,x:r.x+r.w/2,y:r.y+r.h/2,w:r.w,h:r.h,angle:0};
    record('Исходный размер')
}
function selectRow(e,i){
    if(drag||transform)return;
    if(e.shiftKey){
        picked.clear();for(let k=Math.min(i,d.a);k<=Math.max(i,d.a);k++)picked.add(d.layers[k]);drawLayers()
    }else if(e.ctrlKey){
        if(picked.has(d.layers[i])&&i!==d.a)picked.delete(d.layers[i]);else{picked.add(L());picked.add(d.layers[i]);d.a=i}
        drawLayers()
    }else if(i!==d.a||picked.size||editingMask)selectLayer(i)
}
function groupLayers(){
    let a=d.layers.filter(l=>picked.has(l)||l===L()),name='Группа '+(new Set(d.layers.map(l=>l.folder).filter(Boolean)).size+1);
    dialog('Новая группа',field('Имя','<input id="folderName" maxlength="45" value="'+name+'">')+'<small>Слоёв в группе — '+a.length+'. Для выбора нескольких слоёв нажимайте на имена с Ctrl или Shift.</small>',()=>{
        let id=$('folderName').value.trim()||name;
        if(d.layers.some(l=>l.folder===id&&!a.includes(l))){toast('Это имя группы уже занято');return false}
        let active=L(),index=d.layers.indexOf(a.at(-1))-a.length+1;
        d.layers=d.layers.filter(l=>!a.includes(l));d.layers.splice(index,0,...a);d.a=d.layers.indexOf(active);
        for(let l of a){l.folder=id;l.hiddenGroup=false}
        record('Группировка')
    },'Создать',()=>$('folderName').select())
}
function ungroup(){
    let id=L().folder;if(!id)return toast('Выберите слой в группе');
    for(let l of d.layers)if(l.folder===id){l.folder=null;l.hiddenGroup=false}
    record('Разгруппировка')
}
function groupRow(l,i){
    let name=l.folder,closed=d.closed.has(name),members=d.layers.filter(m=>m.folder===name);
    let b=document.createElement('div');b.className='layer folder'+(members.includes(L())?' selected':'');
    b.innerHTML='<button title="Показать или скрыть группу">'+ico(l.hiddenGroup?'eye-off':'eye')+'</button><button title="Свернуть или развернуть">'+ico(closed?'chevron-right':'chevron-down')+'</button>'+ico(closed?'folder':'folder-open')+'<span class="el grow">'+esc(name)+'</span><small>'+members.length+'</small>';
    b.children[0].onclick=e=>{e.stopPropagation();let hide=!l.hiddenGroup;members.forEach(m=>m.hiddenGroup=hide);record('Видимость группы')};
    b.children[1].onclick=e=>{e.stopPropagation();if(closed)d.closed.delete(name);else d.closed.add(name);drawLayers()};
    b.onclick=()=>{picked=new Set(members);d.a=i;editingMask=false;drawLayers()};
    b.ondragover=e=>e.preventDefault();
    b.ondrop=e=>{let v=e.dataTransfer.getData('text/plain');if(!/^layer\d+$/.test(v))return;
        let j=+v.slice(5),src=d.layers[j];if(src===l)return;
        src.folder=name;src.hiddenGroup=l.hiddenGroup;d.layers.splice(j,1);d.a=d.layers.indexOf(l)+1;d.layers.splice(d.a,0,src);record('В группу')
    };stack.append(b)
}
function filterRow(l,i){
    let k=l.adjust?'adjust':l.smart?'smart':l.text?'text':'pixels',query=$('searchLayer').value.trim().toLowerCase();
    if(kindFilter&&k!==kindFilter||!l.name.toLowerCase().includes(query))return true;
    if(l.folder&&!kindFilter&&!query){
        if(d.layers[i+1]?.folder!==l.folder)groupRow(l,i);
        if(d.closed.has(l.folder))return true
    }
    return false
}
function layerSpecial(b,l,i){
    b.classList.toggle('multi',picked.has(l)&&i!==d.a);if(l.folder)b.classList.add('indent');
    if(l.clipped)b.insertAdjacentHTML('beforeend',ico('corner-down-right'));
    if(l.smart)b.insertAdjacentHTML('beforeend',ico('file-box'));
    if(l.adjust){
        let a=document.createElement('button');a.innerHTML=ico(adjustments[l.adjust.id]);a.title='Настроить коррекцию';a.onclick=e=>{e.stopPropagation();selectLayer(i);adjust(l.adjust.id,true)};b.append(a)
    }
    if(l.style){let a=document.createElement('button');a.innerHTML='<b><i>fx</i></b>';a.title='Стиль слоя';a.onclick=e=>{e.stopPropagation();selectLayer(i);styleDialog()};b.append(a)}
}
function restoreExtra(x,l,files,i,w,h){
    x.folder=typeof l.folder==='string'?l.folder.slice(0,45):null;
    x.hiddenGroup=!!(x.folder&&l.hiddenGroup);x.clipped=!!l.clipped;
    if(l.style)x.style=readStyle(l.style);
    if(l.adjust&&Object.hasOwn(adjustments,l.adjust.id)){
        let id=l.adjust.id,v=fx[id].slice(1).map((p,j)=>Number.isFinite(l.adjust.v?.[j])?clamp(l.adjust.v[j],p[1],p[2]):p[3]);x.adjust={id,v}
    }
}
function saveExtra(l,i,files){
    let {adjust,style,folder,hiddenGroup,clipped}=l,smart=null;
    if(l.smart){let {src,...data}=l.smart;smart=data;files[i+'-smart.png']=encode(src)}
    return {adjust,style,folder,hiddenGroup,clipped,smart}
}
