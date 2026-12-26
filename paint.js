const tools=[
['move','move','Перемещение','V'],['rect','square-dashed','Выделение','M'],['lasso','lasso','Лассо','L'],['quick','scan-search','Умная кисть','A'],['wand','wand-sparkles','Волшебная палочка','W'],['crop','crop','Кадрирование','C'],null,
['pick','pipette','Пипетка','I'],['heal','bandage','Восстанавливающая кисть','J'],['brush','brush','Кисть','B'],['erase','eraser','Ластик','E'],['clone','stamp','Штамп','S'],['fill','paint-bucket','Заливка','G'],['gradient','blend','Градиент','R'],null,
['smudge','pointer','Палец','K'],['warp','waves','Пластика','F'],['pen','pen-tool','Перо','P'],['text','type','Текст','T'],['shape','shapes','Фигура','U'],['hand','hand','Рука','H'],['zoom','zoom-in','Масштаб','Z']];
const brushTools=['brush','erase','clone'],selTools=['quick','rect','lasso','wand'];
let fg='#bf9afa',bg='#ffffff',hue=262,sat=.38,val=.98;
let prefs={pickMode:'plus',edge:36,angle:32,tilt:true,jitter:0,flow:100,gap:10,pressure:'size',smear:68,softEdge:72,alphaLock:false,diam:52,hard:84,alpha:100,tol:32,width:6,geo:'box',fillStyle:'solid',selType:'rect',area:'near',grad:'line',tip:'round',paint:'normal'};
function rgb(hex){return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))}
function hexColor(a){return '#'+Array.from(a).slice(0,3).map(v=>round(v).toString(16).padStart(2,'0')).join('')}
function setColor(c){
    let [a,b,z]=rgb(c).map(t=>t/255),m=Math.max(a,b,z),v=m-Math.min(a,b,z);
    val=m;sat=m?v/m:0;if(v)hue=(60*(m===a?(b-z)/v:m===b?2+(z-a)/v:4+(a-b)/v)+360)%360;
    syncColor()
}
function syncColor(){
    let k=hue/60,f=n=>val*(1-sat*clamp(Math.min((n+k)%6,4-(n+k)%6)));
    fg=hexColor([5,3,1].map(n=>255*f(n)));
    $('sv').style.backgroundColor='hsl('+hue+' 100% 50%)';$('sv').firstChild.style.left=sat*100+'%';$('sv').firstChild.style.top=(1-val)*100+'%';
    $('hue').firstChild.style.top=hue/3.6+'%';
    $('fore').style.background=$('colorchip').style.background=fg;$('back').style.background=bg;$('hex').value=fg;$('rgb').textContent=rgb(fg).join('  ')
}
function colors(){
    for(let el of [$('sv'),$('hue')]){
        el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);el.onpointermove(e)};
        el.onpointermove=e=>{if(!el.hasPointerCapture(e.pointerId))return;let b=el.getBoundingClientRect(),x=clamp((e.clientX-b.x)/b.width);if(el.id==='sv'){sat=x;val=1-clamp((e.clientY-b.y)/b.height)}else hue=clamp((e.clientY-b.y)/b.height)*360;syncColor()}
    }
    $('hex').onchange=e=>{let c=e.target.value.replace('#','');if(/^[a-f0-9]{6}$/i.test(c))setColor('#'+c);else syncColor()};
    $('hex').onkeydown=e=>{if(e.key==='Enter')e.target.blur()};
    $('fore').onclick=$('colorchip').onclick=()=>colorDialog(true);$('back').onclick=()=>colorDialog(false);$('swap').onclick=swap;
    $('swatches').innerHTML='ffffff e4e4eb bdbec9 989aa7 757788 494957 272631 000000 ffd0ce ffe1bd fff6bd d4fdb8 bff7e9 bce4ff d9caff ffc3df ff878f ffa966 ffe460 a5ef69 6be0ca 65bdfa b697ff fa7bc0 f54e5a fc7e31 f8c537 6dcc4e 11bda1 348bfe 8f63ff e94597 b52345 c35425 b28524 348850 008b80 195bc3 613fc1 a8216f 711338 803b20 614221 1c593d 10555c 243078 422376 67154e'.split(' ').map(s=>`<button style="background:#${s}" title="#${s}"></button>`).join('');
    $('swatches').onclick=e=>{if(e.target.title)setColor(e.target.title)};
    syncColor()
}
function swap(){let a=fg;setColor(bg);bg=a;syncColor()}
function choose(id){
    if(transform||drag)return;
    tool=id;let t=tools.find(t=>t?.[0]===id);
    all('nav [data-tool]').forEach(b=>b.classList.toggle('on',b.dataset.tool===id));
    let html=ico(t[1])+'<b>'+t[2]+'</b><div class="sep"></div>',hint='Пробел — панорама  ·  Колесо — масштаб';
    const slider=(name,key,min=0,max=100,unit='%')=>sl(name,key,prefs[key],min,max,unit),sel=(key,list)=>`<select id="${key}">${options(list,prefs[key])}</select>`;
    if(id==='quick'){html+=slider('Размер','diam',1,700,' px')+slider('Допуск','edge',1,100)+sel('pickMode',{plus:'Добавить',minus:'Вычесть',new:'Заменить'});hint='Проведите внутри объекта · Alt — вычесть · Ctrl+D — снять выделение'}
    if(id==='smudge'){
        prefs.diam=clamp(prefs.diam,3,600);
        html+=slider('Размер','diam',3,600,' px')+slider('Мягкость','softEdge')+slider('Сила','smear',1)+'<label title="Не изменять прозрачность слоя"><input id="alphaLock" type="checkbox" '+(prefs.alphaLock?'checked':'')+'>Сохранить альфа-канал</label>';
        hint='Тяните от цвета, который нужно размазать · [ ] — размер'
    }
    if(id==='heal'||id==='warp')html+=slider('Диаметр','diam',4,600,' px')+slider('Жёсткость','hard')+slider('Сила','alpha',1);
    if(id==='pen'){html+='<button class="flat" data-do="pathSelect">Выделение</button><button class="flat" data-do="fillPath">Заливка</button><button class="flat" data-do="strokePath">Обводка</button><button data-do="clearPath">Очистить</button> <span class="mut">Ctrl — двигать точку · Alt — удалить</span>';hint='Тяните для изгиба. Нажмите на первую точку для выделения'}
    if(id==='brush')html+='<button class="flat" data-do="brushStudio">'+ico('settings-2')+'Кисти</button>';
    if(brushTools.includes(id)){
        html+=slider('Размер','diam',1,700,' px')+slider('Жёсткость','hard')+slider('Непрозр.','alpha',1);
        if(id!=='clone')html+=sel('tip',id==='brush'?nibs:{round:'Круг',square:'Квадрат'});
        if(id==='brush')html+=sel('paint',{normal:'Краска',soft:'Размытие',sharp:'Резкость',dodge:'Осветление',burn:'Затемнение',gray:'Обесцвечивание'});
        hint=id==='clone'?'Alt + щелчок — выбрать источник штампа':'[ ] — размер  ·  Alt — пипетка  ·  Пробел — рука'
    }
    if(id==='fill'||id==='wand')html+=slider('Допуск','tol',0,255,'')+sel('area',{near:'Смежные пиксели',all:'Все похожие'});
    if(id==='rect')html+=sel('selType',{rect:'Прямоугольник',oval:'Овал'});
    if(selTools.includes(id)){html+='<span class="mut">Shift — добавить &nbsp; Alt — вычесть</span>'+btn('deselect','square-dashed','Снять выделение');hint='Ctrl+D — снять выделение'}
    if(id==='gradient')html+=sel('grad',{line:'Линейный',radial:'Радиальный',fade:'В прозрачность'});
    if(id==='shape')html+=sel('geo',{box:'Прямоугольник',oval:'Эллипс',line:'Линия',star:'Звезда',triangle:'Треугольник'})+sel('fillStyle',{solid:'Заливка',stroke:'Контур',both:'Заливка + контур'})+slider('Контур','width',1,100,' px');
    if(id==='shape')html+='<label><input type="checkbox" id="vectorMode" '+(vectorMode?'checked':'')+'>Вектор</label>';
    if(id==='pen')html+='<button class="flat" data-do="makeVector">В фигуру</button><button class="flat" data-do="updateVector">Обновить фигуру</button>';
    if(['shape','gradient','fill'].includes(id))html+=slider('Непрозр.','alpha',1);
    if(id==='move'){html+=moveOptions();hint='Ctrl + щелчок — выбрать слой  ·  Стрелки — сдвиг  ·  Ctrl+T — трансформация'}
    if(id==='hand'||id==='zoom')html+='<button class="flat" data-do="fit">Вписать</button><button class="flat" data-do="one">100%</button> <span class="mut">Alt + щелчок — уменьшить</span>';
    if(id==='text')html+='Щёлкните на холсте для ввода текста <button class="flat" data-do="editText">Изменить текст слоя</button>';
    if(id==='pick')html+='Цвет со всех видимых слоёв';
    if(id==='crop')html+='Обведите область кадра <button class="flat" data-do="cropSel">Обрезать по выделению</button>';
    $('options').innerHTML=html;$('hint').textContent=hint;ranges();
    all('#options input,#options select').forEach(el=>el.oninput=()=>prefs[el.id]=el.type==='range'?+el.value:el.value);
    if($('alphaLock'))$('alphaLock').oninput=e=>prefs.alphaLock=e.target.checked;
    if($('vectorMode'))$('vectorMode').oninput=e=>vectorMode=e.target.checked;
    if($('autoPick'))$('autoPick').oninput=e=>autoPick=e.target.checked;
    stage.style.cursor=({hand:'grab',zoom:'zoom-in',text:'text',move:'move'})[id]||'crosshair';$('pointer').hidden=true;if(d){overlay();contextBar()}
}
const rect=(a,b)=>({x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),w:Math.abs(b.x-a.x),h:Math.abs(b.y-a.y)});
function coords(e){
    let b=stage.getBoundingClientRect();return {x:(e.clientX-b.x-d.x)/d.z,y:(e.clientY-b.y-d.y)/d.z}
}
const inside=p=>p.x>=0&&p.x<d.w&&p.y>=0&&p.y<d.h;
const limit=p=>({x:clamp(round(p.x),0,d.w),y:clamp(round(p.y),0,d.h)});
function sample(p){if(inside(p))setColor(hexColor(ctx(board).getImageData(p.x,p.y,1,1).data))}
function flood(c,p){
    let w=d.w,h=d.h,n=w*h,a=ctx(c).getImageData(0,0,w,h).data,seed=~~p.x+~~p.y*w,k=seed*4,t=prefs.tol;
    let m=canvas(),im=ctx(m).createImageData(w,h),o=new Uint32Array(im.data.buffer);
    function same(i){i*=4;return Math.abs(a[i]-a[k])<=t&&Math.abs(a[i+1]-a[k+1])<=t&&Math.abs(a[i+2]-a[k+2])<=t&&Math.abs(a[i+3]-a[k+3])<=t}
    if(prefs.area==='all'){for(let i=0;i<n;i++)if(same(i))o[i]=0xffffffff}
    else{
        let queue=new Uint32Array(n),head=0,tail=0;
        function push(v){if(!o[v]&&same(v)){queue[tail++]=v;o[v]=0xffffffff}}
        push(seed);while(head<tail){let j=queue[head++];if(j%w)push(j-1);if((j+1)%w)push(j+1);if(j>=w)push(j-w);if(j<n-w)push(j+w)}
    }
    ctx(m).putImageData(im,0,0);return m
}
function selectArea(m,add=false,subtract=false){
    if(d.sel&&(add||subtract))m=alphaApply(copy(d.sel),m,subtract?'destination-out':'source-over');
    d.sel=bounds(m)?m:null;record('Выделение')
}
function bounds(c){
    let w=c.width,h=c.height,a=ctx(c).getImageData(0,0,w,h).data,x0=w,y0=h,x1=-1,y1=-1;
    for(let y=0;y<h;y++)for(let x=0,k=y*w*4+3;x<w;x++,k+=4)if(a[k]){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;y1=y}
    return x1<0?null:{x:x0,y:y0,w:x1-x0+1,h:y1-y0+1}
}
function shape(a,b,type){
    let r=rect(a,b),p=new Path2D(),x=r.x+r.w/2,y=r.y+r.h/2;
    if(type==='oval')p.ellipse(x,y,r.w/2,r.h/2,0,0,2*PI);
    else if(type==='line'){p.moveTo(a.x,a.y);p.lineTo(b.x,b.y)}
    else if(type==='triangle'){p.moveTo(x,r.y);p.lineTo(r.x,r.y+r.h);p.lineTo(r.x+r.w,r.y+r.h);p.closePath()}
    else if(type==='star'){for(let i=0;i<10;i++){let s=i%2?.22:.5;p.lineTo(x+sin(i*PI/5)*s*r.w,y-cos(i*PI/5)*s*r.h)}p.closePath()}
    else p.rect(r.x,r.y,r.w,r.h);return p
}
function stamp(q,p,pressure){
    let g=ctx(q.ink),s=prefs.diam*(pressure||1),r=s/2;
    if(q.kind==='clone'){
        let a=clonePoint.x+p.x-q.start.x,b=clonePoint.y+p.y-q.start.y;
        g.save();g.beginPath();g.arc(p.x,p.y,r,0,2*PI);g.clip();g.drawImage(q.src,a-r,b-r,s,s,p.x-r,p.y-r,s,s);g.restore();return
    }
    let color=q.kind==='erase'||editingMask||q.retouch?'#ffffff':fg;
    g.fillStyle=color;
    if(prefs.tip==='square'){g.fillRect(p.x-r,p.y-r,s,s);return}
    if(prefs.hard<100){let grad=g.createRadialGradient(p.x,p.y,r*prefs.hard/100,p.x,p.y,r);grad.addColorStop(0,color);grad.addColorStop(1,color+'00');g.fillStyle=grad}
    g.beginPath();g.arc(p.x,p.y,r,0,PI*2);g.fill()
}
function inkPreview(q){
    let c=q.work,g=ctx(c);
    if(q.dirty&&!q.retouch&&!d.sel){
        let {left:x,top:y,right,bottom}=q.dirty,w=right-x,h=bottom-y;
        if(!q.primed){g.drawImage(q.src,0,0);q.primed=true}
        if(w>0&&h>0){g.clearRect(x,y,w,h);g.drawImage(q.src,x,y,w,h,x,y,w,h);g.save();g.globalAlpha=prefs.alpha/100;g.globalCompositeOperation=q.kind==='erase'?'destination-out':'source-over';g.drawImage(q.ink,x,y,w,h,x,y,w,h);g.restore()}
        preview=c;return
    }
    g.globalCompositeOperation='copy';g.drawImage(q.src,0,0);
    let top=d.sel?alphaApply(copy(q.ink),d.sel):q.ink;
    if(q.retouch)top=alphaApply(copy(q.retouch),top);
    g.globalCompositeOperation=q.kind==='erase'?'destination-out':'source-over';g.globalAlpha=prefs.alpha/100;g.drawImage(top,0,0);g.globalAlpha=1;preview=c
}
let frame=0;
function paintNow(){cancelAnimationFrame(frame);frame=0;if(drag?.ink)inkPreview(drag);let a=drag?.dirty;
    if(a&&d.layers.every(l=>!l.adjust&&!l.clipped&&!l.style&&!l.mask&&!l.effects.length)){
        let g=ctx(board);g.save();g.beginPath();g.rect(a.left,a.top,Math.max(0,a.right-a.left),Math.max(0,a.bottom-a.top));g.clip();compose();g.restore()
    }else compose();if(drag)drag.dirty=null;overlay()}
function refresh(){if(!frame)frame=requestAnimationFrame(paintNow)}
function down(e){
    if(drag||!$('shade').hidden||e.button===2)return;
    document.activeElement.blur();let p=coords(e),k=space||e.button===1?'hand':transform?'transform':tool;
    if(k==='pen')return penStart(e,p);
    if(k==='zoom')return zoom(d.z*(e.altKey?.67:1.5),e.offsetX,e.offsetY);
    if(k==='pick'||(e.altKey&&['brush','erase'].includes(k)))return sample(p);
    if(k==='clone'&&e.altKey){clonePoint=p;return toast('Источник штампа выбран')}
    if(k==='clone'&&!clonePoint)return toast('Выберите источник через Alt + щелчок');
    if(k==='text')return textDialog(p);
    if(!['hand','move','transform','crop',...selTools].includes(k)&&!editable())return;
    if(k==='move'&&!d.sel&&!editingMask&&(autoPick!==!!e.ctrlKey)&&!picked.size)pickLayer(p);
    if(k==='move'&&!editable())return;
    if(k==='wand'||k==='fill'){
        if(!inside(p))return;
        let m=flood(C(),p);
        if(k==='wand')return selectArea(m,e.shiftKey,e.altKey);
        let ink=alphaApply(solid(d.w,d.h,fg),m);
        inkPreview({work:canvas(),ink,src:C(),kind:k});setPixels(preview);preview=null;record('Заливка');return
    }
    if(['rect','crop','lasso'].includes(k))p=limit(p);
    stage.setPointerCapture(e.pointerId);$('pointer').hidden=true;
    let q=drag={kind:k,start:p,last:p,x:e.clientX,y:e.clientY,ox:d.x,oy:d.y,src:C(),add:e.shiftKey,sub:e.altKey};
    if(k==='quick'){startQuick(q,p);return}
    if(k==='smudge'){beginSmudge(q);return}
    if(k==='warp'||k==='heal'){q.work=copy(C());preview=q.work;motion(e);return}
    if(k==='transform'){beginHandle(q,p);return}
    if(k==='lasso'){q.path=new Path2D();q.path.moveTo(p.x,p.y)}
    if(k==='move'&&!d.sel&&!editingMask){
        q.members=d.layers.filter(l=>(l===L()||picked.has(l))&&!l.lock&&!l.hiddenGroup);
        q.moving=new Map(q.members.map(l=>[l,{...l}]));return
    }
    if(k==='move'){q.part=d.sel?alphaApply(copy(C()),d.sel):C();q.base=d.sel?alphaApply(copy(C()),d.sel,'destination-out'):canvas();q.work=canvas()}
    if(brushTools.includes(k)||['shape','gradient'].includes(k)){q.work=canvas();q.ink=canvas()}
    if(k==='brush'&&prefs.paint!=='normal'&&!editingMask){
        const variants={soft:['blur',[Math.max(1,prefs.diam*.08)]],sharp:['sharp',[150,2]],dodge:['light',[20,0,0,0,0]],burn:['light',[-20,0,0,0,0]],gray:['gray',[]]};
        q.retouch=filtered(q.src,...variants[prefs.paint])
    }
    motion(e)
}
function motion(e){
    let p=coords(e),q=drag,k=q?q.kind:tool;
    $('xy').textContent=inside(p)?round(p.x)+', '+round(p.y)+' px':'';
    let circle=(brushTools.includes(k)||k==='quick'||k==='smudge'||k==='heal'||k==='warp')&&inside(p)&&!transform&&!space;
    $('pointer').hidden=!circle;
    if(circle)Object.assign($('pointer').style,{left:e.offsetX+'px',top:e.offsetY+'px',width:Math.max(2,d.z*prefs.diam)+'px',height:Math.max(2,d.z*prefs.diam)+'px'});
    if(!q)return;
    let a=q.start;
    if(k==='pen')return penMove(q,p);
    if(k==='quick')return extendQuick(q,p);
    if(k==='smudge')return smudgeMove(q,p,e);
    if(k==='warp'||k==='heal'){
        let x=p.x-q.last.x,y=p.y-q.last.y,n=Math.max(1,Math.ceil(Math.hypot(x,y)/Math.max(2,prefs.diam*.16)));
        for(let i=1;i<=n;i++)spot(q,{x:q.last.x+x*i/n,y:q.last.y+y*i/n},x/n,y/n);
        q.last=p;refresh();return
    }
    if(k==='hand'){d.auto=false;d.x=q.ox+e.clientX-q.x;d.y=q.oy+e.clientY-q.y;place();return}
    if(k==='transform')return moveHandle(q,p,e.shiftKey);
    if(['rect','lasso','crop'].includes(k))p=limit(p);
    if(e.shiftKey&&['shape','crop'].includes(k)&&prefs.geo!=='line'){let n=Math.max(Math.abs(p.x-a.x),Math.abs(p.y-a.y));p={x:a.x+n*Math.sign(p.x-a.x||1),y:a.y+n*Math.sign(p.y-a.y||1)};if(k==='crop')p=limit(p)}
    if(q.moving){
        let dx=round(p.x-a.x),dy=round(p.y-a.y);
        for(let [l,v] of q.moving){v.c=shiftPixels(l.c,dx,dy);if(l.mask)v.mask=shiftPixels(l.mask,dx,dy)}
    }else if(k==='move'){
        let g=ctx(q.work);g.clearRect(0,0,d.w,d.h);g.drawImage(q.base,0,0);g.drawImage(q.part,round(p.x-a.x),round(p.y-a.y));preview=q.work
    }else if(k==='rect'||k==='crop')q.path=shape(a,p,k==='rect'?prefs.selType:'box');
    else if(k==='lasso')q.path.lineTo(p.x,p.y);
    else if(brushTools.includes(k)){
        penStroke(q,p,e)
    }else if(q.ink){
        let g=ctx(q.ink);g.clearRect(0,0,d.w,d.h);
        if(k==='shape'){
            let path=shape(a,p,prefs.geo);g.lineWidth=prefs.width;g.lineJoin='round';g.fillStyle=fg;g.strokeStyle=prefs.fillStyle==='both'?bg:fg;
            if(prefs.fillStyle!=='stroke'&&prefs.geo!=='line')g.fill(path);
            if(prefs.fillStyle!=='solid'||prefs.geo==='line')g.stroke(path)
        }else{
            let grad=prefs.grad==='radial'?g.createRadialGradient(a.x,a.y,0,a.x,a.y,Math.hypot(a.x-p.x,a.y-p.y)):g.createLinearGradient(a.x,a.y,p.x,p.y);
            grad.addColorStop(0,fg);grad.addColorStop(1,prefs.grad==='fade'?fg+'00':bg);g.fillStyle=grad;g.fillRect(0,0,d.w,d.h)
        }
    }
    q.last=p;refresh()
}
function up(e){
    if(!drag)return;let q=drag,k=q.kind;
    if(k==='pen'){drag=null;d.path=pathEditing;pathEditing=null;record('Перо');return}
    if(k!=='hand'&&k!=='transform'&&e.pointerType!=='pen'&&(e.clientX!==q.x||e.clientY!==q.y))motion(e);
    if(k==='quick'){drag=null;finishQuick(q);return}
    paintNow();drag=null;
    if(k==='smudge'&&!q.changed){preview=null;return}
    if(k==='hand'||k==='transform')return;
    if(q.moving){
        let dx=round(q.last.x-q.start.x),dy=round(q.last.y-q.start.y);
        if(dx||dy){for(let l of q.members)translateLayer(l,dx,dy);record('Перемещение');if(q.members.length>1){picked=new Set(q.members);drawLayers()}}
        else compose();return
    }
    if(k==='crop'){let r=rect(q.start,q.last);if(r.w&&r.h)crop(r);else overlay();return}
    if(selTools.includes(k)){let m=canvas();ctx(m).fill(q.path);selectArea(m,q.add,q.sub);return}
    if(k==='shape'&&vectorMode&&!editingMask&&!d.sel){
        preview=null;let geo=prefs.geo;compose();
        if(Math.hypot(q.start.x-q.last.x,q.start.y-q.last.y)>1)newVector(nodesFor(q.start,q.last,geo),geo!=='line',geo==='line'?'stroke':prefs.fillStyle);
        return
    }
    if(preview){
        let smart=L().smart,txt=L().text;setPixels(preview);preview=null;
        if(k==='move'){let dx=round(q.last.x-q.start.x),dy=round(q.last.y-q.start.y);
            if(d.sel){let m=canvas();ctx(m).drawImage(d.sel,dx,dy);d.sel=m}
            else if(smart&&!editingMask)L().smart={...smart,x:smart.x+dx,y:smart.y+dy};else if(txt&&!editingMask)L().text={...txt,x:txt.x+dx,y:txt.y+dy}
        }
        record(q.retouch?$('paint').selectedOptions[0].textContent:tools.find(t=>t?.[0]===k)[2])
    }
}
function stopDrag(){pathEditing=null;cancelAnimationFrame(frame);frame=0;drag=null;preview=null;compose();overlay()}
stage.onpointerdown=down;stage.onpointermove=e=>{let events=e.pointerType==='pen'&&drag?.kind==='brush'?e.getCoalescedEvents?.():null;if(events?.length)for(let pt of events)motion(pt);else motion(e)};stage.onpointerup=up;
stage.onpointercancel=stopDrag;stage.onpointerleave=()=>{$('pointer').hidden=true};
stage.oncontextmenu=e=>{e.preventDefault();if(!transform)menu('Правка',e.clientX,e.clientY)};
