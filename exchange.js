function psdAdj(a){
    if(!a)return null;
    let [x,y,z]=a.v;
    if(a.id==='invert')return {type:'invert'};
    if(a.id==='poster')return {type:'posterize',levels:x};
    if(a.id==='threshold')return {type:'threshold',level:x};
    if(a.id==='levels')return {type:'levels',channels:[{shadowInput:x,highlightInput:z,shadowOutput:0,highlightOutput:255,midtoneInput:y}]};
    if(a.id==='light'&&!z&&!a.v[3]&&!a.v[4])return {type:'brightness/contrast',brightness:x,contrast:y};
    if(a.id==='curves')return {type:'curves',channels:[a.v.map((output,i)=>({input:Math.min(255,i*64),output}))]};
    return null
}
function fromPsdAdj(a){
    if(!a)return null;
    let c=a.channels?.[0];
    if(a.type==='invert')return {id:'invert',v:[]};
    if(a.type==='threshold')return {id:'threshold',v:[a.level??128]};
    if(a.type==='posterize')return {id:'poster',v:[clamp(a.levels??5,2,32)]};
    if(a.type==='levels')return {id:'levels',v:[c?.shadowInput??0,c?.midtoneInput??1,c?.highlightInput??255]};
    if(a.type==='brightness/contrast')return {id:'light',v:[clamp(a.brightness||0,-100,100),a.contrast||0,0,0,0]};
    if(a.type==='hue/saturation')return {id:'light',v:[a.master?.lightness||0,0,a.master?.saturation||0,0,a.master?.hue||0]};
    if(a.type==='curves'&&c?.length){
        let sorted=c.slice().sort((a,b)=>a.input-b.input);return {id:'curves',v:[0,64,128,192,255].map(q=>{
            let k=sorted.findIndex(p=>p.input>=q);if(k<=0)return k===0?sorted[0].output:sorted.at(-1).output;
            let a=sorted[k-1],b=sorted[k];return round(a.output+(b.output-a.output)*(q-a.input)/(b.input-a.input))
        })}
    }
    return null
}
function psdText(t){
    let [r,g,b]=rgb(t.color);
    return {text:t.value,transform:[1,0,0,1,t.x,t.y+t.size*.8],shapeType:'point',style:{font:{name:t.font.replaceAll(' ','')},fontSize:t.size,fauxBold:!!t.bold,fauxItalic:!!t.italic,fillColor:{r,g,b}},paragraphStyle:{justification:t.align}}
}
function fromPsdText(l){
    let t=l.text,s=t.style||t.styleRuns?.[0]?.style||{},color=s.fillColor||{},m=t.transform||[];
    let font=fonts.find(x=>x.replaceAll(' ','').toLowerCase()===(s.font?.name||'').split('-')[0].toLowerCase())||'Segoe UI';
    let size=clamp(round((s.fontSize||32)*(Math.hypot(m[2],m[3])||1)),1,4096);
    return {value:String(t.text||'').replace(/\r\n?/g,'\n'),font,size,bold:!!s.fauxBold,italic:!!s.fauxItalic,align:['right','center'].includes(t.paragraphStyle?.justification)?t.paragraphStyle.justification:'left',x:m[4]??l.left??0,y:m[5]!==undefined?round(m[5]-size*.8):l.top||0,color:hexColor([color.r||0,color.g||0,color.b||0].map(n=>clamp(n,0,255)))}
}
function frameData(d,backup=false){
    let files={},indexes=new Map(),meta={version:4,path:d.path,guides:d.guides,w:d.w,h:d.h,a:d.a,frame:d.frame,frames:[],layers:[]};
    function store(c){
        if(!c)return null;
        if(!indexes.has(c)){
            let i=indexes.size;indexes.set(c,i);
            if(indexes.size*d.w*d.h>192000000)throw Error('Проект слишком велик. Уменьшите количество кадров.');
            files[i+'.png']=c
        }
        return indexes.get(c)
    }
    if(backup&&d.sel)meta.selection=store(d.sel);
    for(let frame of (d.frames.length?d.frames:[{layers:d.layers,ms:125,a:d.a}])){
        meta.frames.push({ms:frame.ms,a:frame.a,count:frame.layers.length});
        for(let l of frame.layers){
            let {name,visible,lock,opacity,mode,text,effects,adjust,style,folder,hiddenGroup,clipped,vector}=l,smart=null;
            if(l.smart){let {src,...t}=l.smart;smart={...t,pix:store(src)}}
            meta.layers.push({name,visible,lock,opacity,mode,text,effects,adjust,style,folder,hiddenGroup,clipped,vector,smart,pix:store(l.c),mask:store(l.mask)})
        }
    }
    if(meta.layers.length>512)throw Error('Лимит анимации — 512 слоёв');
    files['project.json']=fflate.strToU8(JSON.stringify(meta));return files
}
function packFrames(){
    syncFrames();let files=frameData(d),total=0;
    for(let k in files){if(k!=='project.json')files[k]=encode(files[k]);total+=files[k].length;if(total>239*1024*1024)throw Error('Лимит файла проекта — 240 МБ')}
    return fflate.zipSync(files,{level:0})
}
function unpackFrames(ls,frames,index,w,h){
    if(!Array.isArray(frames)||!frames.length||frames.length>120)throw Error('Некорректная шкала времени');
    let at=0,timeline=frames.map(f=>{
        if(!Number.isInteger(f.count)||f.count<1||f.count>120)throw Error('Некорректный кадр');
        check(w,h,f.count);let layers=ls.slice(at,at+=f.count);return {layers,a:clamp(f.a|0,0,layers.length-1),ms:clamp(f.ms|0,20,10000)}
    });
    if(at!==ls.length)throw Error('Не хватает слоёв');
    index=clamp(index|0,0,timeline.length-1);
    let active=timeline[index],layers=cloneLayers(active.layers);
    Object.assign(layers,{savedFrames:timeline.length>1||timeline[0].ms!==125?timeline:[],frame:index,savedPath:ls.savedPath,guides:ls.guides,version:ls.version,selection:ls.selection});
    return [w,h,layers,active.a]
}
