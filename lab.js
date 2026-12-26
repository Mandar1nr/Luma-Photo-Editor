let labTicket=0;
function openLab(input,name){
    let ticket=++labTicket;
    waitJob('Проявка • '+name,()=>job('labOpen',input,[/\.(dng|nef|cr2|cr3|arw|orf|rw2|raf|srw|pef)$/i.test(name)?'raw':'standard']),async({bytes,info})=>{
        let params=[['Экспозиция',-4,4,.1],['Температура',-100,100],['Тени',-100,100],['Света',-100,100],['Контраст',-90,100],['Насыщенность',-100,150]];
        let values=()=>params.map((_,i)=>+$('dev'+i).value);
        let current=0,timer=0,live=true;
        function release(){live=false;clearTimeout(timer);job('labClear')}
        dialog('Проявка • 32 бита с плавающей точкой','<div id="labSource"><img id="labPic"><small>'+esc(info)+'</small></div>'+params.map(([s,min,max,step],i)=>sl(s,'dev'+i,0,min,max,'',step||1)).join('')+field('Вывод','<select id="labTarget">'+options({png:'На холст · RGB 8 бит',rgb16:'TIFF · RGB 16 бит',float32:'TIFF · RGB 32 бит float',cmyk:'TIFF · CMYK 8 бит'},'png')+'</select>')+'<small>TIFF сохраняет цвет без прозрачности. CMYK использует профиль Windows RSWOP. Глубина источника зависит от декодера.</small>',()=>{
            let type=$('labTarget').value;
            clearTimeout(timer);live=false;
            waitJob('Обработка цвета',()=>job('labProcess',new Uint8Array(),[type,...values()]).finally(release),async result=>{
                if(type==='png'){let c=await decode(result.bytes);createDoc(name+' • Проявка',c.width,c.height,[layer('Проявка',c)]);d.saved=null;drawTabs()}
                else if(result.info)toast('Сохранено • '+result.info)
            });return false
        },'Готово',()=>{
            let im=$('labPic'),before='data:image/png;base64,'+b64(bytes),after=before;im.src=before;
            im.title='Удерживайте для просмотра исходника';
            im.onpointerdown=e=>{im.setPointerCapture(e.pointerId);im.src=before};im.onpointerup=()=>im.src=after;im.ondragstart=e=>e.preventDefault();
            all('#modal input').forEach(el=>el.oninput=()=>{
                clearTimeout(timer);let n=++current;
                timer=setTimeout(async()=>{let r=await job('labProcess',new Uint8Array(),['preview',...values()]);if(n===current&&live&&ticket===labTicket)im.src=after='data:image/png;base64,'+b64(r.bytes)},100)
            })
        },release)
    },'Windows декодирует изображение. Коррекция будет рассчитана в линейном RGB.')
}
function retouch(c,skin,radius,amount,tolerance){
    let w=c.width,h=c.height,base=copy(c),g=ctx(base),im=g.getImageData(0,0,w,h),p=im.data;
    let blur=filtered(c,'blur',[radius]),low=ctx(blur).getImageData(0,0,w,h).data;
    if(skin){
        let fine=ctx(filtered(c,'blur',[1.3])).getImageData(0,0,w,h).data;
        for(let i=0;i<p.length;i+=4){
            let diff=Math.abs(p[i]-low[i])+Math.abs(p[i+1]-low[i+1])+Math.abs(p[i+2]-low[i+2]);
            let weight=amount/100*Math.exp(-diff*diff/(tolerance*tolerance));
            for(let j=i;j<i+3;j++)p[j]+=weight*(low[j]-fine[j])
        }
    }else{
        let mask=copy(L().mask,w,h),a=ctx(mask).getImageData(0,0,w,h).data;
        let blurred=ctx(filtered(mask,'blur',[radius])).getImageData(0,0,w,h).data;
        for(let i=0;i<p.length;i+=4){
            let avg=blurred[i+3]/255;
            if(avg<=.005||avg>=.995){p[i+3]=a[i+3];continue}
            let factor=0;
            for(let k=0;k<3;k++)factor+=(p[i+k]-low[i+k])*(p[i+k]-low[i+k]);
            let detail=clamp(Math.sqrt(factor)/tolerance);
            p[i+3]=a[i+3]*(1-amount/100)+amount/100*(detail*a[i+3]+(1-detail)*avg*255)
        }
    }
    g.putImageData(im,0,0);return base
}
function edgeRetouch(skin){
    if(L().lock||L().adjust)return toast('Выберите доступный слой');
    if(!skin&&!L().mask)return toast('Сначала создайте маску слоя, например через «ИИ → Отделить объект»');
    let c=skin?renderedLayer(L()):processed(L()),k=Math.min(1,348/d.w,210/d.h),small=copy(c,Math.max(1,round(k*d.w)),Math.max(1,round(k*d.h)));
    let process=(src,ratio)=>retouch(src,skin,Math.max(.5,ratio*+$('edgeRad').value),+$('edgeAmount').value,+$('edgeTol').value);
    dialog(skin?'Ретушь кожи':'Волосы и края маски','<div id="retPreview" class="check"></div>'+sl('Радиус','edgeRad',skin?8:4,2,40,' px')+sl('Сила','edgeAmount',62)+sl('Допуск','edgeTol',skin?65:42,5,155,'')+'<p class="mut">'+(skin?'Уменьшает пятнистость с сохранением мелкой текстуры. Предварительно выделите область кожи.':'Смягчает переходы маски рядом с тонкими деталями. Чёткие границы сохраняются сильнее.')+'</p>',()=>{
        let result=process(c,1);
        if(skin){let l=layer('Ретушь кожи',result);if(d.sel)l.mask=copy(d.sel);add(l,'Ретушь кожи')}
        else{L().mask=result;record('Уточнение маски')}
    },'Применить',()=>{
        function draw(){let c=process(small,k);c.className='preview';$('retPreview').replaceChildren(c)}
        all('#modal input').forEach(el=>el.oninput=draw);draw()
    })
}
const plugins=[];
