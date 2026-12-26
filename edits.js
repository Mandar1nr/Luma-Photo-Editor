function mapAll(w,h,fn,title){
    check(w,h,d.layers.length);
    function f(c){let t=canvas(w,h),x=ctx(t);x.imageSmoothingQuality='high';fn(x,c);return t}
    let remap=l=>({...l,smart:null,vector:null,c:f(l.c),mask:l.mask&&f(l.mask),text:null});
    let layers=d.layers.map(remap);
    if(d.frames.length>1){check(w,h,d.frames.reduce((n,f)=>n+f.layers.length,0));d.frames=d.frames.map((frame,i)=>i===d.frame?frame:{...frame,layers:frame.layers.map(remap)})}
    d.path=[];d.guides=[];d.layers=layers;d.w=w;d.h=h;d.sel=null;record(title);fit()
}
function crop(r){if(d.frames.length>1&&!confirm('Кадрирование затронет все кадры и растрирует векторные слои. Продолжить?')){overlay();return}if(!r)return toast('Сначала выделите область');mapAll(r.w,r.h,(x,c)=>x.drawImage(c,-r.x,-r.y),'Кадрирование')}
function rotate(dir){mapAll(d.h,d.w,(g,c)=>{g.translate(d.h/2,d.w/2);g.rotate(dir*PI/2);g.drawImage(c,-d.w/2,-d.h/2)},'Поворот холста')}
function flip(horiz){
    if(!editable())return;let c=canvas(),x=ctx(c);
    x.translate(horiz?d.w:0,horiz?0:d.h);x.scale(horiz?-1:1,horiz?1:-1);x.drawImage(C(),0,0);setPixels(c);record('Отражение слоя')
}
function beginTransform(){
    if(!editable())return;
    let src=d.sel?alphaApply(copy(C()),d.sel):C(),r=bounds(src);
    if(!r)return toast('На слое нет пикселей в этой области');
    transform={src,r,base:d.sel?alphaApply(copy(C()),d.sel,'destination-out'):canvas(),x:r.x+r.w/2,y:r.y+r.h/2,w:r.w,h:r.h,angle:0,ratio:r.w/r.h};
    if(L().smart&&!d.sel&&!editingMask)Object.assign(transform,L().smart,{ratio:L().smart.w/L().smart.h});$('contextBar').hidden=true;
    $('options').innerHTML=`${ico('scaling')}<b>Трансформация</b><label>Ш <input id="tw" type="number" value="${r.w}" min="1"></label><label>В <input id="th" type="number" value="${r.h}" min="1"></label><label>° <input type="number" id="ta" value="0"></label><label><input type="checkbox" checked id="ratio">Пропорции</label><button data-do="cancelT">Отмена</button><button class="primary" data-do="okT">Применить</button>`;
    for(let id of ['tw','th','ta'])$(id).onchange=()=>{
        let t=transform;t.w=clamp(+$('tw').value,1,50000);t.h=clamp(+$('th').value,1,50000);
        if($('ratio').checked){if(id==='th')t.w=t.h*t.ratio;else t.h=t.w/t.ratio}
        t.angle=+$('ta').value*PI/180;renderTransform()
    };
    stage.style.cursor='move';$('pointer').hidden=true;$('hint').textContent='Углы — размер  ·  Верхний маркер — поворот  ·  Enter — применить';
    $('stack').inert=$('props').inert=true;renderTransform()
}
function transformed(c,base){
    let t=transform,r=t.r,out=base?copy(base):canvas(),g=ctx(out);
    g.translate(t.x,t.y);g.rotate(t.angle);g.imageSmoothingQuality='high';g.drawImage(c,r.x,r.y,r.w,r.h,-t.w/2,-t.h/2,t.w,t.h);return out
}
function renderTransform(){let t=transform;preview=transformed(t.src,t.base);$('tw').value=round(t.w);$('th').value=round(t.h);$('ta').value=round(t.angle*180/PI);compose();overlay()}
function transformHandles(g,z){
    let t=transform;g.save();g.translate(t.x,t.y);g.rotate(t.angle);g.lineWidth=1.5/z;g.strokeStyle='#4d9dff';g.fillStyle='#fff';
    g.strokeRect(-t.w/2,-t.h/2,t.w,t.h);
    g.beginPath();g.moveTo(0,-t.h/2);g.lineTo(0,-t.h/2-24/z);g.stroke();
    for(let i of [-1,1])for(let j of [-1,1]){g.fillRect(i*t.w/2-5/z,j*t.h/2-5/z,10/z,10/z);g.strokeRect(i*t.w/2-5/z,j*t.h/2-5/z,10/z,10/z)}
    g.beginPath();g.arc(0,-t.h/2-24/z,5/z,0,2*PI);g.fill();g.stroke();g.restore()
}
function local(t,p){let x=p.x-t.x,y=p.y-t.y;return {x:x*cos(t.angle)+y*sin(t.angle),y:y*cos(t.angle)-x*sin(t.angle)}}
function beginHandle(q,p){
    let t=q.orig={...transform},a=local(t,p),pad=12/d.z;
    q.action=Math.hypot(a.x,a.y+t.h/2+24/d.z)<pad?'rotate':Math.abs(Math.abs(a.x)-t.w/2)<pad&&Math.abs(Math.abs(a.y)-t.h/2)<pad?'size':'move'
}
function moveHandle(q,p,shift){
    let t=transform,o=q.orig,a=local(o,p);
    if(q.action==='size'){t.w=Math.max(1,Math.abs(a.x)*2);t.h=Math.max(1,Math.abs(a.y)*2);if($('ratio').checked!==shift)t.h=t.w/t.ratio}
    else if(q.action==='rotate'){t.angle=Math.atan2(p.y-t.y,p.x-t.x)+PI/2;if(shift)t.angle=round(t.angle*12/PI)*PI/12}
    else{t.x=o.x+p.x-q.start.x;t.y=o.y+p.y-q.start.y}renderTransform()
}
function endTransform(ok){
    if(ok){let keep=L().smart&&!d.sel&&!editingMask,v=L().vector&&!d.sel&&!editingMask?transformVector(L().vector,transform):null;setPixels(preview);if(v){L().vector=v;L().c=vectorPixels(v)}if(keep){let {src,r,x,y,w,h,angle}=transform;L().smart={src,r,x,y,w,h,angle}}if(d.sel)d.sel=transformed(d.sel)}
    $('stack').inert=$('props').inert=false;preview=null;transform=null;choose(tool);if(ok)record('Трансформация');else update()
}
function eraseSelection(){
    if(!editable())return;setPixels(d.sel?alphaApply(copy(C()),d.sel,'destination-out'):canvas());record('Удаление пикселей')
}
function clipboard(merged=false,cut=false){
    let c=merged?board:C(),a=d.sel?alphaApply(copy(c),d.sel):copy(c);
    if(d.sel){let r=bounds(d.sel);if(!r)return;let part=canvas(r.w,r.h);ctx(part).drawImage(a,-r.x,-r.y);a=part}
    clip=a;postBytes(from64(a.toDataURL().split(',')[1]));send('copy');if(cut)eraseSelection();else toast('Скопировано')
}
function pasteCanvas(c,name='Вставка'){
    let a=canvas(),g=ctx(a),s=Math.min(1,d.w/c.width,d.h/c.height);
    g.imageSmoothingQuality='high';g.drawImage(c,round((d.w-c.width*s)/2),round((d.h-c.height*s)/2),round(c.width*s),round(c.height*s));
    d.sel=null;add(layer(name,a),name)
}
function dialog(title,html,yes,ok='Применить',init=null,cancel=null){
    let m=$('modal');
    $('shade').hidden=false;m.innerHTML=`<h2>${esc(title)}</h2>${html}<div class="row buttons"><button id="reject">Отмена</button><button id="accept" class="primary">${ok}</button></div>`;
    $('reject').onclick=()=>{$('shade').hidden=true;if(cancel)cancel()};
    $('accept').onclick=()=>{try{if(yes()!==false)$('shade').hidden=true}catch(e){toast(e.message)}};
    ranges();init?.();m.querySelector('textarea,input:not([type=range]):not([type=color]),select')?.focus()
}
function field(label,el){return '<div class="row"><span>'+label+'</span>'+el+'</div>'}
function number(label,id,value,min=1,max=12288){return field(label,`<input type="number" min="${min}" max="${max}" id="${id}" value="${value}">`)}
function colorDialog(fore){
    dialog(fore?'Основной цвет':'Фоновый цвет',field('Цвет',`<input type="color" id="newColor" value="${fore?fg:bg}">`),()=>{if(fore)setColor($('newColor').value);else{bg=$('newColor').value;syncColor()}})
}
function renameLayer(){
    dialog('Имя слоя',`<input id="rename" style="width:100%" maxlength="100" value="${esc(L().name)}">`,()=>{L().name=$('rename').value.trim()||'Слой';record('Имя слоя')},'Готово',()=>$('rename').select())
}
function dimensions(kind){
    let fresh=kind==='new',scale=kind==='resize',w=fresh?1920:d.w,h=fresh?1080:d.h;
    dialog(fresh?'Новый документ':scale?'Размер изображения':'Размер холста',
    (fresh?field('Название',`<input id="docname" value="Без имени ${serial}" maxlength="80">`)+field('Шаблон',`<select id="preset">${options({'1920x1080':'Full HD · 16∶9','1080x1080':'Квадрат · 1∶1','1080x1920':'История · 9∶16','2480x3508':'A4 · 300 пикс./дюйм','3840x2160':'4K UHD','1600x1200':'Фото · 4∶3'},'1920x1080')}</select>`):'')+
    number('Ширина, px','dw',w)+number('Высота, px','dh',h)+
    (fresh?field('Фон','<select id="paper"><option value="">Прозрачный</option><option value="#ffffff">Белый</option><option value="#000000">Чёрный</option><option value="'+bg+'">Фоновый цвет</option></select>'):
    (scale?'<label><input id="linked" type="checkbox" checked> Сохранить пропорции</label>':field('Привязка','<select id="anchor"><option value="center">По центру</option><option value="left">Слева сверху</option></select>'))+'<p class="mut">Текстовые слои будут растрированы.</p>'),
    ()=>{
        let W=+$('dw').value,H=+$('dh').value;check(W,H,fresh?1:d.layers.length);
        if(fresh){let color=$('paper').value;createDoc($('docname').value.trim()||'Без имени',W,H,[layer(color?'Фон':'Слой 1',color?solid(W,H,color):canvas(W,H))],'',0,'Создание');serial++}
        else if(scale)mapAll(W,H,(x,c)=>x.drawImage(c,0,0,W,H),'Размер изображения');
        else{let center=$('anchor').value==='center';mapAll(W,H,(x,c)=>x.drawImage(c,center?round((W-w)/2):0,center?round((H-h)/2):0),'Размер холста')}
    },fresh?'Создать':'Применить',()=>{
        if(fresh)$('preset').onchange=e=>{[$('dw').value,$('dh').value]=e.target.value.split('x')};
        if(scale){$('dw').oninput=()=>{if($('linked').checked)$('dh').value=round(h*$('dw').value/w)};$('dh').oninput=()=>{if($('linked').checked)$('dw').value=round(w*$('dh').value/h)}}
    })
}
const fonts=['Segoe UI','Arial','Calibri','Cambria','Consolas','Constantia','Courier New','Georgia','Impact','Palatino Linotype','Tahoma','Times New Roman','Trebuchet MS','Verdana','Bahnschrift','Segoe Script'];
function textDialog(p,old){
    if(old&&!editable())return;
    let t=old||{x:round(p.x),y:round(p.y),size:clamp(round(d.w/18),14,250),color:fg,align:'left',font:'Segoe UI',bold:true,value:''};
    dialog('Текстовый слой',`<textarea id="content" placeholder="Введите текст" maxlength="5000">${esc(t.value)}</textarea>`+
        field('Шрифт','<select id="font">'+options(Object.fromEntries(fonts.map(f=>[f,f])),t.font)+'</select>')+
        number('Размер, px','fs',t.size,1,4096)+field('Начертание',`<div><label><input type="checkbox" id="bold" ${t.bold?'checked':''}>Жирный</label> <label><input type="checkbox" id="italic" ${t.italic?'checked':''}>Курсив</label></div>`)+
        field('Выравнивание','<select id="align">'+options({left:'Слева',center:'По центру',right:'Справа'},t.align)+'</select>')+
        field('Цвет',`<input id="tc" type="color" value="${esc(t.color)}">`),
        ()=>{
            let v=$('content').value;if(!v.trim())return false;
            t={...t,value:v,size:clamp(+$('fs').value,1,4096),font:$('font').value,align:$('align').value,color:$('tc').value,bold:$('bold').checked,italic:$('italic').checked};
            let c=canvas(),g=ctx(c);g.font=(t.italic?'italic ':'')+(t.bold?'bold ':'')+t.size+'px "'+t.font+'"';g.textBaseline='top';g.textAlign=t.align;g.fillStyle=t.color;
            v.split('\n').forEach((line,i)=>g.fillText(line,t.x,t.y+i*t.size*1.18));
            let name=v.trim().slice(0,32);if(old){Object.assign(L(),{name,c,text:t,smart:null});record('Правка текста')}else add({...layer(name,c),text:t},'Текст');
            choose('move')
        },'Готово')
}
