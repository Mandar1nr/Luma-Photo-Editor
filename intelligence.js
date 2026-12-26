const requests=new Map(),utf=s=>new TextEncoder().encode(s);
let taskNum=0,colorInput=null;
function job(kind,data=new Uint8Array(),extra=[]){
    return new Promise((resolve,reject)=>{
        let id=String(++taskNum);
        requests.set(id,{resolve,reject,parts:[]});postBytes(data);send(['job',id,kind,...extra].join('\t'))
    })
}
function joined(parts){let out=new Uint8Array(parts.reduce((n,a)=>n+a.length,0)),i=0;for(let a of parts){out.set(a,i);i+=a.length}return out}
chrome.webview.addEventListener('message',e=>{
    let [k,id,value]=e.data.split('\t'),r=requests.get(id);
    if(k==='colorStart')colorInput={name:id,parts:[]};
    if(k==='colorData')colorInput.parts.push(from64(id));
    if(k==='colorEnd'){let m=colorInput;colorInput=null;openLab(joined(m.parts),m.name)}
    if(k==='smudgeTool'){
        choose('smudge')
    }
    if(k==='plugin'){try{installPlugin(new TextDecoder().decode(from64(id)))}catch(e){toast(e.message)}}
    if(!r)return;
    if(k==='piece')r.parts.push(from64(value));
    if(k==='finish'){requests.delete(id);r.resolve({bytes:joined(r.parts),info:value})}
    if(k==='jobError'){requests.delete(id);r.reject(Error(value))}
});
let runId=0;
async function waitJob(title,task,success,desc='Обработка выполняется на компьютере'){
    let id=++runId,doc=d;
    dialog(title,'<div class="busyLine"></div><p>'+esc(desc)+'</p><small>Можно скрыть окно и продолжить работу. В таком случае результат не будет применён.</small>',()=>{},'Готово',()=>{$('accept').hidden=true;$('reject').textContent='Отменить'},()=>{runId++});
    try{
        let result=await task();
        if(id!==runId||d!==doc)return;
        $('shade').hidden=true;await success(result)
    }catch(e){
        if(id!==runId)return;
        send('log\t'+e.stack);dialog(title,'<p>'+esc(e.message)+'</p>',()=>{},'Понятно',()=>$('reject').hidden=true)
    }
}
function rawPixels(c){return new Uint8Array(ctx(c).getImageData(0,0,c.width,c.height).data.buffer)}
function rgbaCanvas(bytes,w,h){
    let c=canvas(w,h);ctx(c).putImageData(new ImageData(new Uint8ClampedArray(bytes.buffer,bytes.byteOffset,bytes.length),w,h),0,0);return c
}
async function aiSegment(c){
    let src=solid(320,320,'#808080');ctx(src).imageSmoothingQuality='high';ctx(src).drawImage(c,0,0,320,320);
    let r=await job('segment',rawPixels(src));return r
}
function confidenceMask(bytes,w,h,offset,soft){
    let t=canvas(320,320),x=ctx(t),a=x.createImageData(320,320);
    for(let i=0;i<bytes.length;i++){
        let v=clamp((bytes[i]-offset-128)/(2*soft)+.5);a.data[i*4+3]=round(255*v*v*(3-2*v))
    }
    x.putImageData(a,0,0);return copy(t,w,h)
}
function aiCut(mode='mask'){
    if(L().lock||L().adjust||!L().visible)return toast('Выберите видимый слой с фотографией');
    let src=processed(L()),w=d.w,h=d.h;
    if(!bounds(src))return toast('Активный слой пуст');
    waitJob('ИИ • Отделение объекта',()=>aiSegment(src),({bytes,info})=>{
        let entries={mask:'Маска на слое',select:'Только выделение',color:'Заменить на цвет'};
        docs.forEach((o,i)=>{if(o!==d)entries['doc'+i]='Фон • '+o.name});
        let s=Math.min(1,360/w,218/h),sm=copy(src,Math.max(1,round(w*s)),Math.max(1,round(h*s)));
        function getMask(W,H){let m=confidenceMask(bytes,W,H,+$('aiThreshold').value,+$('aiSoft').value);if($('aiInvert').checked)m=alphaApply(solid(W,H,'white'),m,'destination-out');return m}
        function back(W,H){
            let kind=$('cutAction').value;if(kind==='color')return solid(W,H,$('matteColor').value);
            if(kind.startsWith('doc')){
                let doc=docs[+kind.slice(3)],c=canvas(W,H),b=canvas(doc.w,doc.h);renderStack(b,doc.layers);
                let k=Math.max(W/doc.w,H/doc.h);ctx(c).drawImage(b,(W-doc.w*k)/2,(H-doc.h*k)/2,doc.w*k,doc.h*k);return c
            }
            return canvas(W,H)
        }
        dialog('ИИ • Объект и фон','<div id="aiView" class="check"></div>'+field('Результат','<select id="cutAction">'+options(entries,mode)+'</select>')+
        '<div class="row"><label><input type="checkbox" id="aiInvert"> Инверсия</label><input type="color" id="matteColor" value="#ebebe8"></div>'+
        sl('Граница','aiThreshold',0,-120,120,'')+sl('Мягкость','aiSoft',76,1,128,'')+'<small>'+esc(info)+' · для фона из фотографии откройте её в другой вкладке.</small>',()=>{
            let m=getMask(w,h),kind=$('cutAction').value;
            if(!bounds(m)){toast('Пустая маска. Измените границу');return false}
            if(kind==='select'){selectArea(m);return}
            let mask=L().mask?alphaApply(copy(L().mask),m):m;
            if(kind==='mask'){L().mask=mask;editingMask=false;record('ИИ • Маска объекта');return}
            let top={...L(),mask,folder:null,hiddenGroup:false,clipped:false};createDoc('Новый фон',w,h,[layer('Фон',back(w,h)),top]);d.saved=null;drawTabs()
        },'Применить',()=>{
            function redraw(){
                let c=back(sm.width,sm.height);ctx(c).drawImage(alphaApply(copy(sm),getMask(sm.width,sm.height)),0,0);
                c.className='preview';$('aiView').replaceChildren(c);$('matteColor').hidden=$('cutAction').value!=='color'
            }
            all('#modal input,#modal select').forEach(i=>i.oninput=redraw);redraw()
        })
    })
}
async function generatePatch(input,mask){
    let work=copy(input,512,512),buf=rawPixels(work),m=rawPixels(copy(mask,512,512));
    for(let j=3;j<buf.length;j+=4)buf[j]=m[j]>64?0:255;
    let out=await job('fill',buf);return copy(rgbaCanvas(out.bytes,512,512),input.width,input.height)
}
function aiErase(){
    if(!d.sel)return toast('Обведите удаляемый объект лассо или прямоугольником');
    if(!canAdd())return;let r=bounds(d.sel);if(!r)return;
    let pad=round(Math.max(64,Math.max(r.w,r.h)*.7));
    let x=Math.max(0,r.x-pad),y=Math.max(0,r.y-pad),w=Math.min(d.w,r.x+r.w+pad)-x,h=Math.min(d.h,r.y+r.h+pad)-y;
    let cut=canvas(w,h),m=canvas(w,h);ctx(cut).drawImage(board,-x,-y);ctx(m).drawImage(d.sel,-x,-y);
    let a=rawPixels(copy(m,64,64));if(a.filter((v,i)=>i%4===3&&v>128).length>3900)return toast('Оставьте часть фона вокруг объекта');
    let wide=copy(m),g=ctx(wide);for(let i=0;i<12;i++)g.drawImage(m,4*cos(i*PI/6),4*sin(i*PI/6));
    waitJob('ИИ • Удаление объекта',()=>generatePatch(cut,wide),patch=>{
        let layerCanvas=canvas();ctx(layerCanvas).drawImage(alphaApply(patch,filtered(wide,'blur',[1.3])),x,y);
        d.a=d.layers.length-1;d.sel=null;let l=layer('Ретушь • LaMa',layerCanvas);l.folder=null;
        d.layers.push(l);d.a++;editingMask=false;setDock('layers');record('ИИ • Удаление')
    },'LaMa восстанавливает выделенную часть изображения на процессоре. Первый запуск может занять несколько десятков секунд.')
}
function aiExpand(){
    dialog('ИИ • Расширение холста',sl('Поля','expandRatio',15,5,45)+field('Сторона','<select id="expandSide">'+options({all:'Все стороны',left:'Слева',right:'Справа',top:'Сверху',bottom:'Снизу',both:'Слева и справа'},'all')+'</select>')+'<p class="mut">Результат появится в новом документе. Исходная часть останется отдельным слоем.</p>',()=>{
        let k=+$('expandRatio').value/100,side=$('expandSide').value;
        let gap=(p,v)=>side===p||side==='all'||side==='both'&&['left','right'].includes(p)?Math.max(1,round(v*k)):0;
        let x=gap('left',d.w),y=gap('top',d.h),w=d.w+x+gap('right',d.w),h=d.h+y+gap('bottom',d.h);check(w,h,2);
        let source=canvas(w,h),mask=solid(w,h,'#fff');ctx(source).drawImage(board,x,y);ctx(mask).clearRect(x,y,d.w,d.h);
        waitJob('ИИ • Дорисовка краёв',()=>generatePatch(source,mask),result=>{
            createDoc('Расширение',w,h,[layer('Края • LaMa',alphaApply(result,mask)),layer('Оригинал',source)]);d.saved=null;drawTabs()
        },'LaMa заполняет новые поля по соседним пикселям. Исходный документ не изменяется.');return false
    },'Расширить')
}
function generateText(){
    dialog('ИИ • Изображение по описанию','<textarea id="promptText" placeholder="Опишите изображение" maxlength="1600"></textarea>'+field('Исключить','<input id="negative" maxlength="600">')+field('Размер','<select id="genSize">'+options({'512x512':'512 × 512','768x512':'768 × 512','512x768':'512 × 768','768x768':'768 × 768','1024x1024':'1024 × 1024'},'512x512')+'</select>')+sl('Шаги','genSteps',20,4,45,'')+'<p class="mut">Требуется локальная модель Stable Diffusion в WebUI с включённым API. Только текст и настройки будут переданы на 127.0.0.1:7860. Модель генерации в Luma не входит.</p>',()=>{
        let prompt=$('promptText').value.trim();if(!prompt){toast('Введите описание');return false}
        let [w,h]=$('genSize').value.split('x').map(Number);
        let data=utf(JSON.stringify({prompt,negative:$('negative').value,w,h,steps:+$('genSteps').value}));
        waitJob('ИИ • Генерация',()=>job('generate',data),async result=>{let c=await decode(result.bytes);createDoc('Генерация',c.width,c.height,[layer('Генерация',c)]);d.saved=null;drawTabs()},'Ожидание ответа локального сервера Stable Diffusion…');return false
    },'Создать')
}
