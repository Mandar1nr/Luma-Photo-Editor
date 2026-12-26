const fx={
    light:['Свет и цвет',['Яркость',-100,100,0],['Контраст',-100,100,0],['Насыщенность',-100,200,0],['Теплота',-100,100,0],['Оттенок',-180,180,0]],
    levels:['Уровни',['Тени',0,254,0],['Гамма',.1,3,1,.05],['Света',1,255,255]],
    balance:['Цветовой баланс',['Красный',-100,100,0],['Зелёный',-100,100,0],['Синий',-100,100,0]],
    curves:['Тоновая кривая',['Чёрная точка',0,255,0],['Тени',0,255,64],['Полутона',0,255,128],['Света',0,255,192],['Белая точка',0,255,255]],
    blur:['Размытие по Гауссу',['Радиус',.5,60,4,.5]],
    sharp:['Контурная резкость',['Сила',0,300,110],['Радиус',1,30,3]],
    mosaic:['Мозаика',['Размер',2,160,18]],grain:['Зерно',['Интенсивность',1,150,32]],
    vignette:['Виньетка',['Сила',0,100,58],['Радиус',0,95,32]],
    threshold:['Порог',['Уровень',0,255,128]],poster:['Постеризация',['Уровни',2,32,5]],
    gray:['Чёрно-белое'],invert:['Инверсия'],sepia:['Сепия'],auto:['Автоконтраст'],
    shadow:['Тень слоя',['Смещение X',-200,200,15],['Смещение Y',-200,200,15],['Размытие',0,100,20],['Плотность',0,100,65]],
    duotone:['Два цвета'],edges:['Поиск границ']
};
function filtered(src,id,v,scale=1,colors){
    let w=src.width,h=src.height,c=canvas(w,h),g=ctx(c),[a,b,e,k,j]=v;
    function css(f){g.filter=f;g.drawImage(src,0,0);g.filter='none';return c}
    if(id==='blur')return css('blur('+a*scale+'px)');
    if(id==='gray')return css('grayscale(1)');
    if(id==='sepia')return css('sepia(1)');
    if(id==='invert')return css('invert(1)');
    if(id==='shadow'){g.shadowColor='rgba(0,0,0,'+k/100+')';g.shadowBlur=e*scale;g.shadowOffsetX=a*scale;g.shadowOffsetY=b*scale;g.drawImage(src,0,0);return c}
    if(id==='mosaic'){g.imageSmoothingEnabled=false;g.drawImage(copy(src,Math.max(1,round(w/Math.max(1,a*scale))),Math.max(1,round(h/Math.max(1,a*scale)))),0,0,w,h);return c}
    if(id==='light')css('saturate('+(1+e/100)+') hue-rotate('+j+'deg)');else g.drawImage(src,0,0);
    let im=g.getImageData(0,0,w,h),p=im.data,extra,low=rgb(colors?.[0]||fg),high=rgb(colors?.[1]||bg),lut=[],seed=328;
    if(id==='sharp'||id==='edges'){
        let blurred=filtered(src,'blur',[id==='edges'?2:b],scale);extra=ctx(blurred).getImageData(0,0,w,h).data
    }
    if(id==='auto'){
        let hist=new Uint32Array(256),n=0;
        for(let i=0;i<p.length;i+=4)if(p[i+3]){hist[round(.299*p[i]+.587*p[i+1]+.114*p[i+2])]++;n++}
        a=0;e=255;b=1;let q=0;while(a<255&&(q+=hist[a])<n*.005)a++;q=0;while(e>0&&(q+=hist[e])<n*.005)e--;if(a>=e)return c;id='levels'
    }
    for(let u=0;u<256;u++){
        if(id==='levels')lut[u]=255*clamp((u-a)/Math.max(1,e-a))**(1/b);
        if(id==='curves'){
            let i=Math.floor(u/64),f=(u-i*64)/(i===3?63:64),t=v[i],s=v[i+1],m=(s-(v[i-1]??t))*.5,n=((v[i+2]??s)-t)*.5;
            lut[u]=t+(m+(3*(s-t)-2*m-n+(2*(t-s)+m+n)*f)*f)*f
        }
    }
    for(let i=0;i<p.length;i+=4){
        if(!p[i+3])continue;
        let l=(.299*p[i]+.587*p[i+1]+.114*p[i+2])/255,q=0;
        if(id==='grain'){seed=(Math.imul(seed,1664525)+1013904223)>>>0;q=(seed/4294967296-.5)*a}
        if(id==='vignette')q=1-a/100*clamp((Math.hypot((i/4%w)/w-.5,Math.floor(i/4/w)/h-.5)*1.45-b/100)/(1-b/100))**2;
        for(let t=0;t<3;t++){
            let u=p[i+t],f=u;
            switch(id){
            case 'light':f=(u-127.5)*(1+b*.01)**2+127.5+a*1.6+(1-t)*k*.75;break;
            case 'balance':f=u+v[t];break;
            case 'levels':case 'curves':f=lut[u];break;
            case 'sharp':f=u+(u-extra[i+t])*a*.01;break;
            case 'edges':f=255-Math.abs(u-extra[i+t])*6;break;
            case 'poster':f=round(u*(a-1)/255)*255/(a-1);break;
            case 'grain':f=u+q;break;
            case 'vignette':f=u*q;break;
            case 'threshold':f=l*255>=a?255:0;break;
            case 'duotone':f=low[t]*(1-l)+high[t]*l;break
            }p[i+t]=f
        }
    }
    g.putImageData(im,0,0);return c
}
function effectList(){
    if(!editable())return;
    if(!L().effects.length)return toast('У слоя нет сохранённых фильтров');
    let rows=L().effects.map((e,i)=>'<div class="row" data-index="'+i+'"><button title="Включить или выключить" data-f="toggle">'+ico(e.on?'eye':'eye-off')+'</button><button class="grow flat" data-f="edit">'+esc(e.id==='recipe'?e.pack.name:fx[e.id][0])+'</button><button data-f="earlier" title="Выше" '+(i?'':'disabled')+'>↑</button><button data-f="later" title="Ниже" '+(i+1<L().effects.length?'':'disabled')+'>↓</button><button data-f="remove" title="Удалить">'+ico('trash-2')+'</button></div>').join('');
    dialog('Фильтры слоя',rows+'<p class="mut">Нажмите на название для настройки. Порядок применения — сверху вниз.</p><button class="flat" id="bake">Применить все к пикселям</button>',()=>{},'Готово',()=>{
        $('reject').hidden=true;
        $('bake').onclick=()=>{bake(L());$('shade').hidden=true;record('Растрирование фильтров')};
        all('[data-f]').forEach(b=>b.onclick=()=>{
            let i=+b.parentElement.dataset.index,a=L().effects.slice(),e=a[i];$('shade').hidden=true;
            if(b.dataset.f==='edit'){editingMask=false;return e.id==='recipe'?recipeEditor(i):effect(e.id,i)}
            if(b.dataset.f==='toggle')a[i]={...e,on:!e.on};else if(b.dataset.f==='remove')a.splice(i,1);else{let j=i+(b.dataset.f==='earlier'?-1:1);[a[i],a[j]]=[a[j],a[i]]}
            L().effects=a;record('Фильтры слоя');if(a.length)effectList()
        })
    })
}
function effect(id,index=-1){
    if(!editable())return;
    let [name,...params]=fx[id],editing=index>=0,src=editingMask?C():processed(L(),editing?index:L().effects.length);
    let smart=editing||(!editingMask&&!d.sel&&L().effects.length<12);
    function apply(){
        let values=params.map((_,i)=>+$('fx'+i).value);
        let mix=+$('filterMix').value,colors=id==='duotone'?[$('fxLow').value,$('fxHigh').value]:undefined;
        if(editing||($('keepEffect')?.checked&&smart)){
            let a=L().effects.slice();a[editing?index:a.length]={id,v:values,on:true,mix,colors};L().effects=a;record('Фильтр • '+name);return
        }
        let c=applyLive(src,{id,v:values,mix,colors});if(d.sel){
            let base=alphaApply(copy(src),d.sel,'destination-out');alphaApply(c,d.sel);alphaApply(base,c,'lighter');c=base
        }
        if(!editingMask)L().effects=[];setPixels(c);record(name)
    }
    let colors=L().effects[index]?.colors||[fg,bg];
    let s=Math.min(1,356/d.w,228/d.h),thumb=copy(src,Math.max(1,round(d.w*s)),Math.max(1,round(d.h*s)));
    dialog(name,'<div class="check" id="demoFx"></div>'+params.map(([label,min,max,value,step],i)=>sl(label,'fx'+i,editing?L().effects[index].v[i]:value,min,max,'',step||1)).join('')+(id==='duotone'?field('Тени и света','<input id="fxLow" type="color" value="'+colors[0]+'"><input id="fxHigh" type="color" value="'+colors[1]+'">'):'')+sl('Сила фильтра','filterMix',L().effects[index]?.mix??100)+(smart&&!editing?'<p><label><input type="checkbox" checked id="keepEffect"> Сохранить как редактируемый фильтр</label></p>':!editing&&L().effects.length?'<p>Активные фильтры будут применены к пикселям.</p>':'')+'<small>Предпросмотр активного слоя. Удерживайте изображение, чтобы сравнить с оригиналом.</small>',apply,'Применить',()=>{
        let box=$('demoFx'),show=c=>{c.className='preview';box.replaceChildren(c)},redraw=()=>show(applyLive(thumb,{id,v:params.map((_,i)=>+$('fx'+i).value),mix:+$('filterMix').value,colors:id==='duotone'?[$('fxLow').value,$('fxHigh').value]:undefined},s));
        box.onpointerdown=e=>{box.setPointerCapture(e.pointerId);show(thumb)};box.onpointerup=redraw;all('#modal input').forEach(el=>el.oninput=redraw);redraw()
    })
}
