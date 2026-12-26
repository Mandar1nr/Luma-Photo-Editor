let vectorMode=true;
function nodesFor(a,b,geo){
    let {x,y,w,h}=rect(a,b),cx=x+w/2,cy=y+h/2;
    const p=(x,y,dx=0,dy=0)=>({x,y,dx,dy});
    if(geo==='line')return [p(a.x,a.y),p(b.x,b.y)];
    if(geo==='oval'){let k=.276142375;return [p(cx,y,w*k,0),p(x+w,cy,0,h*k),p(cx,y+h,-w*k,0),p(x,cy,0,-h*k)]}
    if(geo==='star')return Array.from({length:10},(_,i)=>p(cx+w*(i%2?.22:.5)*sin(i*PI/5),cy-h*(i%2?.22:.5)*cos(i*PI/5)));
    if(geo==='triangle')return [p(cx,y),p(x,y+h),p(x+w,y+h)];
    return [p(x,y),p(x+w,y),p(x+w,y+h),p(x,y+h)]
}
function vectorPixels(v,w=d.w,h=d.h){
    let c=canvas(w,h),x=ctx(c),path=path2(v.nodes,v.closed);
    x.lineWidth=v.width;x.lineCap=x.lineJoin='round';x.globalAlpha=v.alpha;
    if(v.fill!=='none'){x.fillStyle=v.fill;x.fill(path)}
    if(v.stroke!=='none'){x.strokeStyle=v.stroke;x.stroke(path)}
    return c
}
function safeVector(v){
    if(!v||!Array.isArray(v.nodes)||v.nodes.length>5000||v.nodes.length<2||!v.nodes.every(p=>p&&[p.x,p.y,p.dx,p.dy].every(Number.isFinite)))return null;
    let col=c=>typeof c==='string'&&/^#[a-f\d]{6}$/i.test(c)?c:'none';
    return {nodes:v.nodes.map(({x,y,dx,dy})=>({x,y,dx,dy})),closed:!!v.closed,alpha:clamp(Number.isFinite(v.alpha)?v.alpha:1),width:clamp(+v.width||1,.1,500),fill:col(v.fill),stroke:col(v.stroke)}
}
function newVector(nodes,closed,style){
    if(nodes.length<2)return toast('Добавьте точки пером');
    let v={nodes,closed,alpha:prefs.alpha/100,width:prefs.width,fill:style==='stroke'?'none':fg,stroke:style==='solid'?'none':style==='both'?bg:fg};
    let l=layer('Фигура '+(d.layers.length+1),vectorPixels(v));l.vector=v;add(l,'Векторная фигура')
}
function editVector(){
    if(!L().vector||L().lock)return toast('Выберите доступный векторный слой');
    let v=L().vector;
    dialog('Свойства фигуры',field('Заливка',`<label><input id="vf" type="checkbox" ${v.fill!=='none'?'checked':''}> Включить</label><input type="color" id="vfc" value="${v.fill==='none'?fg:v.fill}">`)+
    field('Обводка',`<label><input id="vs" type="checkbox" ${v.stroke!=='none'?'checked':''}> Включить</label><input type="color" id="vsc" value="${v.stroke==='none'?bg:v.stroke}">`)+sl('Толщина','vw',v.width,1,200,' px')+sl('Плотность','va',round(v.alpha*100),1)+
    `<label><input id="vc" type="checkbox" ${v.closed?'checked':''}> Замкнуть контур</label><p>Узлов — ${v.nodes.length}. Используйте «Редактировать узлы» в меню «Слой» для изменения контура.</p>`,()=>{
        if(!$('vf').checked&&!$('vs').checked){toast('Включите заливку или обводку');return false}
        v={...v,width:+$('vw').value,alpha:$('va').value/100,closed:$('vc').checked,fill:$('vf').checked?$('vfc').value:'none',stroke:$('vs').checked?$('vsc').value:'none'};
        L().vector=v;L().c=vectorPixels(v);record('Свойства фигуры')
    })
}
function changeNodes(commit){
    if(!L().vector||L().lock)return toast('Выберите векторный слой');
    if(!commit){d.path=L().vector.nodes.map(p=>({...p}));choose('pen');overlay();toast('Ctrl — переместить узел. Затем нажмите «Обновить фигуру»');return}
    if(d.path.length<2)return toast('Недостаточно точек');
    L().vector={...L().vector,nodes:d.path.map(p=>({...p}))};L().c=vectorPixels(L().vector);d.path=[];choose('move');record('Редактирование контура')
}
function transformVector(v,t){
    let rx=t.w/t.r.w,ry=t.h/t.r.h,c=cos(t.angle),s=sin(t.angle);
    function rotate(a,b){return [rx*a*c-ry*b*s,rx*a*s+ry*b*c]}
    let nodes=v.nodes.map(p=>{
        let [x,y]=rotate(p.x-t.r.x-t.r.w/2,p.y-t.r.y-t.r.h/2),[dx,dy]=rotate(p.dx,p.dy);
        return {x:x+t.x,y:y+t.y,dx,dy}
    });
    return {...v,nodes,width:clamp(v.width*Math.sqrt(rx*ry),.1,500)}
}
function svgBytes(){
    let vectors=d.layers.filter(l=>l.vector&&l.visible&&!l.hiddenGroup);if(!vectors.length)throw Error('Нет видимых векторных фигур');
    let markup=`<svg xmlns="http://www.w3.org/2000/svg" width="${d.w}" height="${d.h}" viewBox="0 0 ${d.w} ${d.h}">`;
    for(let l of vectors){
        let v=l.vector,a=v.nodes,p='M '+a[0].x+' '+a[0].y;
        for(let i=1;i<a.length+(v.closed?1:0);i++){
            let b=a[i-1],c=a[i%a.length];p+=' C '+[b.x+b.dx,b.y+b.dy,c.x-c.dx,c.y-c.dy,c.x,c.y].join(' ')
        }
        markup+=`<path d="${p}${v.closed?' Z':''}" stroke="${v.stroke}" stroke-width="${v.width}" stroke-linejoin="round" stroke-linecap="round" fill="${v.fill}" opacity="${v.alpha*l.opacity}"/>`
    }
    return utf(markup+'</svg>')
}
