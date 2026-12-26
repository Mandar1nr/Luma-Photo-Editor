let autoPick=false;
function pickLayer(p){
    if(!inside(p))return;
    for(let i=d.layers.length-1;i>=0;i--){
        let l=d.layers[i];if(l.lock||l.hiddenGroup||!l.visible||!l.opacity||l.adjust)continue;
        if(ctx(l.c).getImageData(p.x,p.y,1,1).data[3]<8)continue;
        if(l.mask&&!ctx(l.mask).getImageData(p.x,p.y,1,1).data[3])continue;
        selectLayer(i);return
    }
}
function shiftPixels(src,dx,dy){let c=canvas();ctx(c).drawImage(src,dx,dy);return c}
function translateLayer(l,dx,dy){
    if(!l.adjust)l.c=shiftPixels(l.c,dx,dy);
    if(l.mask)l.mask=shiftPixels(l.mask,dx,dy);
    if(l.vector)l.vector={...l.vector,nodes:l.vector.nodes.map(p=>({...p,x:p.x+dx,y:p.y+dy}))};
    if(l.text)l.text={...l.text,x:l.text.x+dx,y:l.text.y+dy};
    if(l.smart)l.smart={...l.smart,x:l.smart.x+dx,y:l.smart.y+dy}
}
function arrange(mode,dx=0,dy=0){
    let members=d.layers.filter(l=>(picked.has(l)||l===L())&&!l.lock&&!l.hiddenGroup&&!l.adjust);
    if(!members.length)return toast('Выберите доступный слой');
    let box=d.sel?bounds(d.sel):{x:0,y:0,w:d.w,h:d.h};if(!box)return;
    for(let l of members){
        let a=mode==='step'?null:bounds(l.c);
        if(a){
            if(mode==='left')dx=box.x-a.x;
            if(mode==='middleX')dx=round(box.x+(box.w-a.w)/2-a.x);
            if(mode==='right')dx=box.x+box.w-a.w-a.x;
            if(mode==='top')dy=box.y-a.y;
            if(mode==='middleY')dy=round(box.y+(box.h-a.h)/2-a.y);
            if(mode==='bottom')dy=box.y+box.h-a.h-a.y;
        }
        translateLayer(l,dx,dy)
    }
    record(mode==='step'?'Сдвиг':'Выравнивание');if(members.length>1){picked=new Set(members);drawLayers()}
}
function moveOptions(){
    return '<label><input type="checkbox" id="autoPick" '+(autoPick?'checked':'')+'>Автовыбор слоя</label><button class="flat" data-do="transform">Трансформировать</button><div class="sep"></div>'+
    [['left','align-start-vertical','Левый край'],['middleX','align-center-vertical','По горизонтали'],['right','align-end-vertical','Правый край'],['top','align-start-horizontal','Верхний край'],['middleY','align-center-horizontal','По вертикали'],['bottom','align-end-horizontal','Нижний край']].map(([id,i,s])=>btn('align-'+id,i,s)).join('')
}
