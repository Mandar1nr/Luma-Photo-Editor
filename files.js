const b64=bytes=>{let s='';for(let i=0;i<bytes.length;i+=24576)s+=String.fromCharCode(...bytes.subarray(i,i+24576));return btoa(s)};
function from64(s){let raw=atob(s),a=new Uint8Array(raw.length);for(let i=0;i<a.length;i++)a[i]=raw.charCodeAt(i);return a}
function postBytes(a){send('reset\t'+a.length);for(let i=0;i<a.length;i+=393216)send('chunk\t'+b64(a.subarray(i,i+393216)))}
const encode=c=>from64(c.toDataURL('image/png').split(',')[1]);
async function decode(a){
    let im=await createImageBitmap(new Blob([a]));check(im.width,im.height);let c=copy(im);im.close();return c
}
function pack(){
    return packFrames()
}
async function unpack(a){
    let total=0;
    let files=fflate.unzipSync(a,{filter:f=>{
        total+=f.originalSize;
        if(total>260*1024*1024||f.compression!==0||!/^(\d+(-mask|-smart)?\.png|project\.json)$/.test(f.name))throw Error('Некорректный архив проекта');return true
    }});
    let {selection,version,w,h,a:index,layers,path,guides,frames,frame}=JSON.parse(fflate.strFromU8(files['project.json']));
    if(![1,2,3,4].includes(version)||!Array.isArray(layers)||!layers.length||layers.length>(version>=3?512:120))throw Error('Неизвестная версия проекта');
    check(w,h,version>=3?1:layers.length);
    let decoded=new Map();
    async function image(key){if(decoded.has(key))return decoded.get(key);if(version>=3&&(!Number.isInteger(key)||key<0||(decoded.size+1)*w*h>192000000))throw Error('Повреждённые пиксели');let c=await decode(files[key+'.png']);if(c.width!==w||c.height!==h)throw Error('Повреждённый слой');decoded.set(key,c);return c}
    let ls=[];
    for(let [i,l] of layers.entries()){
        let x=layer(String(l.name).slice(0,100),await image(version>=3?l.pix:i));x.visible=!!l.visible;x.lock=!!l.lock;x.opacity=clamp(+l.opacity||0);if(Object.hasOwn(blends,l.mode))x.mode=l.mode;
        if(Array.isArray(l.effects))for(let e of l.effects.slice(0,12)){
            let validated=restoreEffect(e);if(validated)x.effects.push(validated)
        }
        restoreExtra(x,l,files,i,w,h);
        if(l.smart&&l.smart.r&&[l.smart.x,l.smart.y,l.smart.w,l.smart.h,l.smart.angle,l.smart.r.x,l.smart.r.y,l.smart.r.w,l.smart.r.h].every(Number.isFinite))x.smart={...l.smart,src:await image(version>=3?l.smart.pix:i+'-smart')};
        x.vector=safeVector(l.vector);
        if(version>=3?l.mask!=null:l.mask)x.mask=await image(version>=3?l.mask:i+'-mask');
        if(l.text&&typeof l.text.value==='string'&&Number.isFinite(l.text.x)&&Number.isFinite(l.text.y)&&Number.isFinite(l.text.size)&&fonts.includes(l.text.font)&&/^#[0-9a-f]{6}$/i.test(l.text.color))x.text=l.text;
        ls.push(x)
    }
    ls.version=version;if(version>=4&&selection!=null)ls.selection=await image(selection);
    if(Array.isArray(path))ls.savedPath=path.slice(0,5000).filter(p=>p&&[p.x,p.y,p.dx,p.dy].every(Number.isFinite));
    if(Array.isArray(guides))ls.guides=guides.slice(0,500).filter(p=>p&&Number.isFinite(p.value));
    if(version>=3)return unpackFrames(ls,frames,frame,w,h);
    return [w,h,ls,clamp(index|0,0,ls.length-1)]
}
function psdBytes(){
    let children=[];
    if(d.layers.some(l=>l.adjust&&!psdAdj(l.adjust)))children.push({name:'Сведение • коррекции',canvas:board});
    else for(let l of d.layers){
        let output={name:l.name,opacity:l.opacity,hidden:!l.visible,clipping:!!l.clipped,blendMode:l.mode==='source-over'?'normal':l.mode.replaceAll('-',' '),canvas:l.style?renderedLayer(l):processed(l)};
        if(l.adjust){output.adjustment=psdAdj(l.adjust);delete output.canvas}
        if(l.text&&!l.style&&!l.effects.length)output.text=psdText(l.text);
        if(l.mask&&!l.style){
            let gray=solid(d.w,d.h,'black'),white=solid(d.w,d.h,'white');
            ctx(gray).drawImage(alphaApply(white,l.mask),0,0);output.mask={canvas:gray,left:0,top:0,defaultColor:0}
        }
        if(!l.folder)children.push(output);
        else{
            let last=children.at(-1);
            if(!last?.children||last.name!==l.folder){last={name:l.folder,children:[],hidden:!!l.hiddenGroup,opened:!d.closed.has(l.folder),blendMode:'pass through'};children.push(last)}
            last.children.push(output)
        }
    }
    return new Uint8Array(agPsd.writePsd({width:d.w,height:d.h,canvas:board,children},{generateThumbnail:false,trimImageData:false}))
}
function psdRead(a){
    let v=new DataView(a.buffer,a.byteOffset,a.byteLength);check(v.getUint32(18),v.getUint32(14));
    let p=agPsd.readPsd(a,{skipThumbnail:true,skipLinkedFilesData:true}),w=p.width,h=p.height,ls=[];
    function walk(children,visible,folder=null){
        for(let l of children){
            if(l.children){walk(l.children,visible&&!l.hidden,folder||l.name||"Группа");continue}
            let adjust=fromPsdAdj(l.adjustment);
            if(!l.canvas&&!adjust&&!l.text)continue;
            check(w,h,ls.length+1);let c=canvas(w,h);if(l.canvas&&!adjust)ctx(c).drawImage(l.canvas,l.left||0,l.top||0);
            let m=layer(l.name||'Слой',c);m.adjust=adjust;if(l.text)m.text=fromPsdText(l);m.clipped=!!l.clipping;m.folder=folder;m.hiddenGroup=!visible;m.visible=!l.hidden;m.opacity=l.opacity??1;
            let mode=(l.blendMode||'').replaceAll(' ','-');if(Object.hasOwn(blends,mode))m.mode=mode;
            if(l.mask?.canvas&&!l.mask.disabled){
                let z=l.mask,mc=solid(w,h,z.defaultColor?'white':'black');ctx(mc).drawImage(z.canvas,z.left||0,z.top||0);
                let im=ctx(mc).getImageData(0,0,w,h);for(let i=0;i<im.data.length;i+=4)im.data[i+3]=im.data[i];ctx(mc).putImageData(im,0,0);m.mask=mc
            }
            ls.push(m)
        }
    }
    walk(p.children||[],true);
    if(!ls.length&&p.canvas)ls.push(layer('Изображение',p.canvas));
    if(!ls.length)throw Error('В PSD не найдены растровые слои');
    return [w,h,ls,ls.length-1]
}
let pending=null,fileMessage,queue=Promise.resolve(),tiffResult=null;
function readTiff(a){return new Promise((ok,fail)=>{
    tiffResult=s=>{tiffResult=null;if(!s)fail(Error('Не удалось открыть TIFF'));else ok(from64(s))};
    postBytes(a);send('decodeTiff')
})}
function enqueue(name,a,asLayer=false,key='',dropDoc=null){
    queue=queue.then(async()=>{
        if(transform||drag||!$('shade').hidden)return toast('Сначала завершите текущую операцию');
        toast('Открытие • '+name);
        if(a instanceof File)a=new Uint8Array(await a.arrayBuffer());
        if(/\.lumafx$/i.test(name)){$('toast').hidden=true;return installPlugin(new TextDecoder().decode(a))}
        if(/\.(dng|cr2|cr3|arw|nef|orf|rw2|raf|srw|pef)$/i.test(name))return openLab(a,name);
        if(!asLayer&&/\.gif$/i.test(name))return readAnimation(a,name);
        
        let w,h,ls,index;
        if(/\.luma$/i.test(name))[w,h,ls,index]=await unpack(a);
        else if(/\.psd$/i.test(name))[w,h,ls,index]=psdRead(a);
        else{let c=await photoRead(a,name);w=c.width;h=c.height;ls=[layer('Фон',c)];index=0}
        if(asLayer){
            if(dropDoc&&(dropDoc!==d||drag||transform||!$('shade').hidden))throw Error('Документ изменился, перетащите ещё раз');
            if(!canAdd())return;
            let temp=canvas(w,h),g=ctx(temp);
            renderStack(temp,ls);
            pasteCanvas(temp,name);if(dropDoc){choose('move');toast('Добавлен слой • '+name+'  ·  Ctrl+T — изменить размер')}
        }else createDoc(name,w,h,ls,ls.version<4?'':key,index);
        if(/\.psd$/i.test(name))toast('PSD • поддерживается один уровень групп. Текст и эффекты могут отличаться');else if(!dropDoc)$('toast').hidden=true
    }).catch(e=>{toast('Не удалось открыть файл • '+e.message);send('log\t'+e.stack)})
}
function save(ext='luma',as=false,quality=.92,scale=1){
    if(pending)return;
    let a;
    if(ext==='luma')a=pack();
    else if(ext==='psd')a=psdBytes();
    else{
        let w=Math.max(1,round(d.w*scale)),h=Math.max(1,round(d.h*scale));check(w,h);
        let c=['jpg','bmp'].includes(ext)?solid(w,h,'white'):canvas(w,h);ctx(c).imageSmoothingQuality='high';ctx(c).drawImage(board,0,0,w,h);
        a=Object.hasOwn(format4,ext)?customWrite(c,ext):from64(c.toDataURL(ext==='jpg'?'image/jpeg':['tiff','bmp'].includes(ext)?'image/png':'image/'+ext,quality).split(',')[1])
    }
    if(!a.length||a.length>240*1024*1024)throw Error('Файл пуст или превышает 240 МБ');
    let name=d.name.replace(/\.[a-z0-9]+$/i,'').replace(/[\t\r\n]/g,' ').slice(0,125)||'Проект';
    if(ext==='luma'&&!d.key&&d.layers.version<4)name+=' 4.0';
    pending={doc:d,state:d.hist[d.idx],ext};postBytes(a);send(['save',ext,as?'':d.key,name].join('\t'))
}
function exportDialog(){
    dialog('Экспорт изображения',field('Формат','<select id="filetype">'+options({png:'PNG',jpg:'JPEG',webp:'WebP',tiff:'TIFF',bmp:'BMP',...format4,psd:'PSD • растровые слои'},'png')+'</select>')+
        sl('Качество','quality',92,1)+sl('Размер','scale',100,5,200)+'<p id="resultSize"></p><p class="mut" id="exportInfo"></p>',
        ()=>save($('filetype').value,true,+$('quality').value/100,$('filetype').value==='ico'?1:+$('scale').value/100),'Экспорт',()=>{
            function change(){
                let ext=$('filetype').value,psd=ext==='psd',s=psd?1:$('scale').value/100;
                $('scale').parentElement.hidden=psd||ext==='ico';$('quality').parentElement.hidden=!['jpg','webp'].includes(ext);
                $('resultSize').textContent=ext==='ico'?'256 × 256 px':round(d.w*s)+' × '+round(d.h*s)+' px';
                $('exportInfo').textContent=psd&&d.layers.some(l=>l.adjust&&!psdAdj(l.adjust))?'Часть коррекций несовместима с PSD. Для сохранения внешнего вида PSD будет сведён. Сохраните .luma для редактирования.':psd?'Простой текст и часть коррекций останутся редактируемыми. Векторные фигуры и стили растрируются. Для дальнейшей работы сохраните проект Luma.':['jpg','bmp','ppm','pgm'].includes(ext)?'Прозрачные области станут белыми.':'Прозрачность сохраняется. Слои сводятся в одно изображение.'
            }
            $('filetype').onchange=$('scale').oninput=change;change()
        })
}
chrome.webview.addEventListener('message',async e=>{
    let [cmd,...p]=e.data.split('\t');
    switch(cmd){
        case 'tiff':tiffResult?.(p[0]);break;
        case 'start':fileMessage={layer:p[0]==='1',key:p[1],name:p[2],chunks:[]};break;
        case 'data':fileMessage.chunks.push(from64(p[0]));break;
        case 'end':{let f=fileMessage;fileMessage=null;let a=new Uint8Array(f.chunks.reduce((n,x)=>n+x.length,0)),i=0;
            for(let c of f.chunks){a.set(c,i);i+=c.length}enqueue(f.name,a,f.layer,f.key);break}
        case 'error':toast(p[0]);pending=null;break;
        case 'cancel':pending=null;break;
        case 'saved':if(pending){
            if(pending.ext==='luma'){let doc=pending.doc;doc.saved=pending.state;doc.name=p[1];doc.key=p[0];retireBackup(doc);drawTabs()}
            toast('Сохранено • '+p[1]);pending=null
        }break;
        case 'paste':if(p[0])pasteCanvas(await decode(from64(p[0])));else if(clip)pasteCanvas(clip);else toast('В буфере нет изображения');break
    }
});
const drops=$('dropZones');
function isFileDrag(e){return Array.from(e.dataTransfer?.types||[]).includes('Files')}
function tabDrop(e){return e.clientY<=140||e.altKey}
let dropTimer;
function hideDrops(){clearTimeout(dropTimer);drops.hidden=true}
function handleDrag(e){
    if(!isFileDrag(e))return;
    e.preventDefault();closeMenu();
    if(drag||transform||!$('shade').hidden){e.dataTransfer.dropEffect='none';hideDrops();return}
    e.dataTransfer.dropEffect='copy';
    drops.hidden=false;
    $('dropTab').classList.toggle('hot',tabDrop(e));$('dropLayer').classList.toggle('hot',!tabDrop(e));
    clearTimeout(dropTimer);dropTimer=setTimeout(hideDrops,1100)
}
window.addEventListener('dragenter',handleDrag,true);
window.addEventListener('dragover',handleDrag,true);
window.addEventListener('dragleave',e=>{if(!e.relatedTarget)hideDrops()},true);
window.addEventListener('dragend',hideDrops,true);
window.addEventListener('drop',e=>{
    hideDrops();
    if(!isFileDrag(e)&&!e.dataTransfer?.files.length)return;
    e.preventDefault();e.stopPropagation();
    let files=Array.from(e.dataTransfer.files),toTab=tabDrop(e);
    if(!files.length)return toast('Перетащите сами изображения из папки');
    for(let file of files){
        if(file.size>240*1024*1024){toast('Файл больше 240 МБ');continue}
        let layer=!toTab&&!/\.(luma|psd)$/i.test(file.name);
        enqueue(file.name,file,layer,'',layer?d:null)
    }
},true);
window.addEventListener('dragover',e=>e.preventDefault());
window.addEventListener('drop',e=>e.preventDefault());
