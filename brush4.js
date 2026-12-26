const nibs={round:'Круг',square:'Квадрат',flat:'Каллиграфия',bristle:'Щетина',dust:'Уголь',spray:'Распылитель'};
const pressureChoices={size:'Размер',flow:'Подача краски',both:'Размер и подача',none:'Отключён'};
const brushBank=[
 ['Тушь','round',14,96,100,10,0,'size'],['Аэрограф','round',110,0,14,8,0,'flow'],
 ['Каллиграфия','flat',46,92,98,6,0,'size'],['Пастель','dust',36,50,67,15,5,'both'],
 ['Сухая кисть','bristle',48,86,85,9,1,'both'],['Брызги','spray',90,30,74,20,14,'flow'],
 ['Маркер','square',24,100,48,12,0,'none'],['Карандаш','dust',9,67,92,9,0,'size']
];
function brushPreset(i){
    let [,tip,diam,hard,flow,gap,jitter,pressure]=brushBank[i];
    return {tip,diam,hard,flow,gap,jitter,pressure,angle:32,tilt:true,alpha:100,paint:'normal'}
}
function layDab(g,p,size,color,settings,pressure,pen){
    let r=size/2,{tip,flow,hard,jitter,angle,tilt}=settings;
    g.save();g.globalAlpha=flow/100*pressure;
    g.translate(p.x+(Math.random()-.5)*size*jitter/50,p.y+(Math.random()-.5)*size*jitter/50);
    let tiltAmount=tilt&&pen?Math.hypot(pen.tiltX||0,pen.tiltY||0):0;
    g.rotate(tiltAmount>4?Math.atan2(pen.tiltY,pen.tiltX):angle*PI/180);
    if(tiltAmount>4)g.scale(1+Math.min(.85,tiltAmount/90),1);
    g.fillStyle=color;
    if(tip==='square'){g.rotate(-angle*PI/180);g.fillRect(-r,-r,size,size)}
    else if(tip==='bristle'){
        for(let j=-8;j<=8;j++)g.fillRect(r*j/9,-r*(.16+.06*sin(j*4)),r*(.04+.037*(1+cos(j*2))),r*.39)
    }else if(tip==='dust'||tip==='spray'){
        let dust=tip==='dust',n=dust?49:24;
        for(let i=0;i<n;i++){
            let a=Math.random()*PI*2,z=r*Math.random()**(dust?.64:.46),k=Math.max(.46,r*(dust?.25:.075)*(.12+Math.random()));
            g.fillRect(z*cos(a)-k/2,z*sin(a)-k/2,k,k)
        }
    }else{
        if(tip==='flat')g.scale(1,.26);
        if(hard<100){let grad=g.createRadialGradient(0,0,r*hard/100,0,0,r);grad.addColorStop(0,color);grad.addColorStop(1,color+'00');g.fillStyle=grad}
        g.beginPath();g.arc(0,0,r,0,PI*2);g.fill()
    }
    g.restore()
}
function penStroke(q,p,e){
    let dx=p.x-q.last.x,dy=p.y-q.last.y,dist=Math.hypot(dx,dy),pen=e.pointerType==='pen';
    let input=pen?clamp(e.pressure||.025,.025,1):1,from=q.pressure??input;
    if(q.started&&!dist)return;
    let useSize=['size','both'].includes(prefs.pressure),useFlow=['flow','both'].includes(prefs.pressure);
    let steps=Math.max(1,Math.ceil(dist/Math.max(.55,prefs.diam*prefs.gap/100*(useSize?Math.min(input,from):1))));
    for(let i=1;i<=steps;i++){
        let t=i/steps,f=from+(input-from)*t,point={x:q.last.x+dx*t,y:q.last.y+dy*t};
        if(q.kind==='brush'&&!q.retouch){
            layDab(ctx(q.ink),point,prefs.diam*(useSize?f:1),editingMask?'#ffffff':fg,prefs,useFlow?f:1,pen?e:null)
        }else stamp(q,point,pen?f:1)
    }
    let pad=prefs.diam*2+3;
    let area=q.dirty??={left:d.w,right:0,top:d.h,bottom:0};
    area.left=Math.max(0,Math.floor(Math.min(area.left,q.last.x-pad,p.x-pad)));
    area.top=Math.max(0,Math.floor(Math.min(area.top,q.last.y-pad,p.y-pad)));
    area.right=Math.min(d.w,Math.ceil(Math.max(area.right,q.last.x+pad,p.x+pad)));
    area.bottom=Math.min(d.h,Math.ceil(Math.max(area.bottom,q.last.y+pad,p.y+pad)));
    q.started=true;q.pressure=input
}
function brushSample(c,settings){
    let g=ctx(c),w=c.width,h=c.height;
    g.clearRect(0,0,w,h);
    let size=Math.min(h*.6,Math.max(5,settings.diam*.7));
    for(let i=0;i<w-50;i+=Math.max(.7,size*settings.gap/100)){
        let t=i/(w-50),k=.15+.85*sin(t*PI);
        layDab(g,{x:i+25,y:h*.5+sin(t*PI*2)*h*.17},size*(['size','both'].includes(settings.pressure)?k:1),'#c9e6ff',settings,['flow','both'].includes(settings.pressure)?k:1,null)
    }
}
function brushDialog(){
    let preset=-1,settings={...prefs};
    function read(){
        for(let k of ['diam','hard','flow','gap','angle','jitter'])settings[k]=+$('pen'+k).value;
        settings.pressure=$('penPressure').value;settings.tip=$('penTip').value;settings.tilt=$('penTilt').checked;
        brushSample($('penPreview'),settings)
    }
    function update(){
        let rows=[['Размер','diam',1,700,' px'],['Жёсткость','hard',0,100],['Подача','flow',1,100],['Интервал','gap',2,140],['Угол','angle',0,180,'°'],['Разброс','jitter',0,60]];
        $('penParams').innerHTML=field('Форма','<select id="penTip">'+options(nibs,settings.tip)+'</select>')+
            rows.map(([name,k,min,max,u])=>sl(name,'pen'+k,settings[k],min,max,u)).join('')+
            field('Нажим','<select id="penPressure">'+options(pressureChoices,settings.pressure)+'</select>')+
            '<label><input type="checkbox" id="penTilt" '+(settings.tilt?'checked':'')+'> Учитывать наклон пера</label>';
        $('penParams').oninput=read;ranges();read();
        all('#penBank button').forEach((b,i)=>b.classList.toggle('chosen',preset===i))
    }
    dialog('Мастерская кистей',`<div id="penStudio"><div id="penBank"></div><div><canvas id="penPreview" width="352" height="92"></canvas><div id="penParams"></div></div></div>`,()=>{
        read();Object.assign(prefs,settings,{paint:'normal'});choose('brush')
    },'Выбрать кисть',()=>{
        for(let [i,[name]] of brushBank.entries()){
            let b=document.createElement('button'),c=canvas(174,55);brushSample(c,brushPreset(i));b.append(c,name);
            b.onclick=()=>{preset=i;Object.assign(settings,brushPreset(i));update()};$('penBank').append(b)
        }update()
    })
}
