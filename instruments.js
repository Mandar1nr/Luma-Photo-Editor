let showGuides=true,pathEditing=null,channelSurface=null,maskSurface=null;
const path2=(nodes,close=false)=>{
    let p=new Path2D();if(!nodes.length)return p;
    p.moveTo(nodes[0].x,nodes[0].y);
    for(let i=1;i<nodes.length+(close?1:0);i++){
        let a=nodes[i-1],b=nodes[i%nodes.length];
        p.bezierCurveTo(a.x+a.dx,a.y+a.dy,b.x-b.dx,b.y-b.dy,b.x,b.y)
    }
    if(close)p.closePath();return p
};
function guideLine(){
    dialog('Новая направляющая',field('Ориентация','<select id="guideAxis"><option value="x">Вертикальная</option><option value="y">Горизонтальная</option></select>')+number('Положение, px','guideN',round(d.w/2),0),()=>{
        let x=$('guideAxis').value==='x';d.guides=[...d.guides,{x,value:clamp(+$('guideN').value,0,x?d.w:d.h)}];showGuides=true;record('Направляющая')
    },'Добавить',()=>$('guideAxis').onchange=()=>{$('guideN').value=round(($('guideAxis').value==='x'?d.w:d.h)/2)})
}
function drawExtras(g,z){
    if(channel>=0&&channelSurface)g.drawImage(channelSurface,0,0,d.w,d.h);
    if(quickMask&&d.sel){
        if(maskSurface?.mask!==d.sel){let t=solid(d.w,d.h,'rgba(255,25,25,.51)');maskSurface={mask:d.sel,c:alphaApply(t,d.sel,'destination-out')}}
        g.drawImage(maskSurface.c,0,0)
    }
    if(showGuides)for(let p of d.guides){
        g.strokeStyle='#20e8ff';g.lineWidth=1/z;g.beginPath();
        if(p.x){g.moveTo(p.value,-90000);g.lineTo(p.value,90000)}else{g.moveTo(-90000,p.value);g.lineTo(90000,p.value)}
        g.stroke()
    }
    let nodes=pathEditing||d.path;
    if((tool==='pen'||dockPage==='paths')&&nodes.length){
        g.lineWidth=1.5/z;g.strokeStyle='#4ebaff';g.fillStyle='#fff';g.stroke(path2(nodes));
        for(let p of nodes){
            if(p.dx||p.dy){
                g.beginPath();g.moveTo(p.x-p.dx,p.y-p.dy);g.lineTo(p.x+p.dx,p.y+p.dy);g.stroke();
                for(let sign of [-1,1]){g.beginPath();g.arc(p.x+sign*p.dx,p.y+sign*p.dy,3/z,0,PI*2);g.fill();g.stroke()}
            }
            g.fillRect(p.x-3/z,p.y-3/z,6/z,6/z);g.strokeRect(p.x-3/z,p.y-3/z,6/z,6/z)
        }
    }
}
function penStart(e,p){
    if(!inside(p))return;let a=d.path.map(k=>({...k})),i=a.findIndex(k=>Math.hypot(k.x-p.x,k.y-p.y)*d.z<8);
    if(i===0&&a.length>=3&&!e.ctrlKey&&!e.altKey)return usePath('pathSelect');
    if(e.altKey&&i>=0){a.splice(i,1);d.path=a;record('Удалить точку');return}
    let moving=i>=0&&e.ctrlKey;
    if(i<0){i=a.length;a.push({...p,dx:0,dy:0})}
    stage.setPointerCapture(e.pointerId);pathEditing=a;drag={kind:'pen',i,moving};overlay()
}
function penMove(q,p){
    let pt=pathEditing[q.i];if(q.moving){pt.x=p.x;pt.y=p.y}else{pt.dx=p.x-pt.x;pt.dy=p.y-pt.y}overlay()
}
function usePath(kind){
    if(kind==='clearPath'){d.path=[];record('Очистка контура');return}
    if(d.path.length<2)return toast('Добавьте точки инструментом «Перо»');
    let c=canvas(),x=ctx(c);x.fillStyle=fg;x.strokeStyle=fg;x.lineWidth=prefs.diam;x.lineCap=x.lineJoin='round';
    if(kind==='strokePath')x.stroke(path2(d.path));else x.fill(path2(d.path,true));
    if(kind==='pathSelect'){selectArea(c);choose('rect')}else add(layer('Контур',c),'Из контура')
}
function removeMatte(selectOnly=false){
    if(L().adjust||L().lock)return toast('Выберите разблокированный слой с фотографией');
    let src=processed(L()),w=d.w,h=d.h,scale=Math.min(1,350/w,200/h),small=copy(src,Math.max(1,round(scale*w)),Math.max(1,round(scale*h)));
    function mask(c,t,feather){
        let w=c.width,h=c.height,n=w*h,im=ctx(c).getImageData(0,0,w,h),p=im.data;
        let bins=new Map(),edge=[];
        for(let i=0;i<w;i++)edge.push(i,n-i-1);
        for(let y=1;y<h-1;y++)edge.push(y*w,y*w+w-1);
        for(let a of edge){let i=a*4;if(!p[i+3])continue;
            let b=(p[i]>>4)*256+(p[i+1]>>4)*16+(p[i+2]>>4);
            if(!bins.has(b))bins.set(b,[0,0,0,0]);let q=bins.get(b);
            q[0]++;for(let j=0;j<3;j++)q[j+1]+=p[i+j]
        }
        let dominant=Array.from(bins.values()).sort((a,b)=>b[0]-a[0])[0]||[1,0,0,0];
        let a=dominant.slice(1).map(x=>x/dominant[0]);
        let q=new Uint32Array(n),seen=new Uint8Array(n),head=0,tail=0;
        function visit(j){
            if(seen[j])return;seen[j]=1;let i=j*4;
            if(!p[i+3]||Math.abs(a[0]-p[i])+Math.abs(a[1]-p[i+1])+Math.abs(a[2]-p[i+2])<=t*3){
                p[i+3]=0;q[tail++]=j
            }
        }
        for(let j of edge)visit(j);
        while(head<tail){let j=q[head++];if(j%w)visit(j-1);if((j+1)%w)visit(j+1);if(j>=w)visit(j-w);if(j<n-w)visit(j+w)}
        for(let i=3;i<p.length;i+=4)p[i]=p[i]?255:0;
        let m=canvas(w,h);ctx(m).putImageData(im,0,0);return feather?filtered(m,'blur',[feather]):m
    }
    dialog(selectOnly?'Выделить объект':'Удалить фон','<div class="check" id="cutPreview"></div><p class="mut">Выделение по преобладающему цвету краёв. Лучше всего работает на однотонном фоне.</p>'+sl('Допуск','cutTol',32,1,160,'')+sl('Смягчение','cutSoft',1,0,15,' px'),()=>{
        let m=mask(src,+$('cutTol').value,+$('cutSoft').value);
        if(!bounds(m)){toast('Уменьшите допуск, чтобы сохранить объект');return false}
        if(selectOnly)selectArea(m);else{L().mask=L().mask?alphaApply(copy(L().mask),m):m;record('Маска фона')}
    },selectOnly?'Выделить':'Создать маску',()=>{
        function refresh(){let c=alphaApply(copy(small),mask(small,+$('cutTol').value,+$('cutSoft').value*scale));c.className='preview';$('cutPreview').replaceChildren(c)}
        $('cutTol').oninput=$('cutSoft').oninput=refresh;refresh()
    })
}
function growSelection(sign){
    if(!d.sel)return toast('Создайте выделение');
    dialog(sign>0?'Расширить выделение':'Сжать выделение',number('Радиус, px','radius',4,1,100),()=>{
        let r=clamp(+$('radius').value,1,100),c=copy(d.sel),x=ctx(c);
        x.globalCompositeOperation=sign>0?'source-over':'destination-in';
        for(let i=0;i<32;i++)x.drawImage(d.sel,round(r*cos(i*PI/16)),round(r*sin(i*PI/16)));
        selectArea(c)
    })
}
function spot(q,p,dx,dy){
    let radius=Math.max(2,prefs.diam*.5),size=Math.ceil(radius*1.35)+3,x0=Math.max(0,Math.floor(p.x-size)),y0=Math.max(0,Math.floor(p.y-size));
    let w=Math.min(d.w-x0,2*size+1),h=Math.min(d.h-y0,2*size+1);if(w<=0||h<=0)return;
    let g=ctx(q.work),im=g.getImageData(x0,y0,w,h),a=im.data,b=a.slice(),u=p.x-x0,v=p.y-y0;
    let sx=(x,y)=>4*(clamp(round(y),0,h-1)*w+clamp(round(x),0,w-1));
    let m=d.sel?ctx(d.sel).getImageData(x0,y0,w,h).data:null;
    let mean=[0,0,0],cnt=0;
    if(q.kind==='heal'){
        for(let i=0;i<48;i++){let j=sx(u+radius*1.12*cos(PI*i/24),v+radius*1.12*sin(PI*i/24));if(!b[j+3])continue;cnt++;for(let t=0;t<3;t++)mean[t]+=b[j+t]}
        if(!cnt)return;mean=mean.map(t=>t/cnt)
    }
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        let X=x-u,Y=y-v,f=Math.sqrt(X*X+Y*Y)/radius;
        if(f>=1)continue;let i=(y*w+x)*4,weight=clamp((1-f)/(1-prefs.hard*.0095))*prefs.alpha/100*(m?m[i+3]/255:1);
        if(q.kind==='heal'){
            let j=sx(u+X/Math.max(.01,f)*radius*1.1,v+Y/Math.max(.01,f)*radius*1.1);
            for(let t=0;t<3;t++)a[i+t]=b[i+t]*(1-weight)+weight*(mean[t]*(1-f)+b[j+t]*f)
        }else{
            let amount=weight*(1-f*f),j=sx(x-dx*amount,y-dy*amount);
            for(let t=0;t<4;t++)a[i+t]=b[j+t]
        }
    }
    g.putImageData(im,x0,y0);preview=q.work
}
function toolPopup(e,id){
    let presets={
        brush:[['Мягкая круглая','hard',0],['Жёсткая круглая','hard',100],['Карандаш','tip','square'],['Размытие','paint','soft'],['Резкость','paint','sharp'],['Осветлитель','paint','dodge'],['Затемнитель','paint','burn'],['Губка','paint','gray']],
        rect:[['Прямоугольная область','selType','rect'],['Овальная область','selType','oval']],
        gradient:[['Линейный','grad','line'],['Радиальный','grad','radial'],['С переходом в прозрачность','grad','fade']],
        shape:[['Прямоугольник','geo','box'],['Эллипс','geo','oval'],['Треугольник','geo','triangle'],['Звезда','geo','star'],['Линия','geo','line']]
    };
    if(!presets[id])return;
    e.preventDefault();let el=$('popup');el.replaceChildren();
    for(let [name,key,v] of presets[id]){
        let b=document.createElement('button');b.textContent=name;b.onclick=()=>{if(id==='brush'){prefs.tip='round';prefs.paint='normal'}prefs[key]=v;choose(id);closeMenu()};el.append(b)
    }
    el.hidden=false;el.style.left='42px';el.style.top=Math.max(2,Math.min(e.clientY,innerHeight-el.offsetHeight-5))+'px'
}
