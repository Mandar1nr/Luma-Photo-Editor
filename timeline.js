let playback=null,onion=false;
async function readAnimation(bytes,name){
    let result=await job('readGif',bytes),view=new DataView(result.bytes.buffer),p=0;
    function take(){let n=view.getUint32(p,true);p+=4;return n}
    let count=take(),frames=[];
    for(let i=0;i<count;i++){
        let ms=take(),length=take(),c=await decode(result.bytes.subarray(p,p+length));p+=length;
        frames.push({ms,layers:[layer('Кадр '+(i+1),c)],a:0})
    }
    let ls=cloneLayers(frames[0].layers),c=ls[0].c;if(count>1)ls.savedFrames=frames;
    createDoc(name,c.width,c.height,ls);$('toast').hidden=true
}
const cloneLayers=ls=>ls.map(l=>({...l}));
function syncFrames(){
    if(!d.frames.length)return;
    let frames=d.frames.slice(),old=frames[d.frame];
    frames[d.frame]={ms:old?.ms||125,layers:cloneLayers(d.layers),a:d.a};
    d.frames=frames
}
function frameList(){return d.frames.length?d.frames:[{layers:d.layers,a:d.a,ms:125}]}
function setFrame(n){
    if(!d.frames.length||drag||transform)return;
    d.frame=(n+d.frames.length)%d.frames.length;
    let f=d.frames[d.frame];d.layers=cloneLayers(f.layers);d.a=f.a;d.sel=null;picked.clear();editingMask=false;
    update()
}
function framePreview(f,w,h){
    let c=canvas(w,h);if(w===d.w&&h===d.h)return renderStack(c,f.layers);
    if(f.preview?.width===w&&f.preview.height===h)return f.preview;
    f.preview=copy(renderStack(canvas(),f.layers),w,h);return f.preview
}
function stopPlayback(){
    if(playback!==null){clearTimeout(playback);playback=null;all('.frameTile').forEach(t=>t.classList.remove('playing'));$('movie').hidden=true;$('playFrame').innerHTML=ico('play');$('stage').inert=false}
}
function playFrames(){
    if(playback!==null){stopPlayback();return}
    let a=frameList();if(a.length<2)return toast('Добавьте ещё один кадр');
    let i=d.frame;
    let c=$('movie');c.hidden=false;$('stage').inert=true;$('playFrame').innerHTML=ico('pause');
    function loop(){
        let f=a[i];c.width=d.w;c.height=d.h;renderStack(c,f.layers);
        Object.assign(c.style,{left:board.style.left,top:board.style.top,width:board.style.width,height:board.style.height});
        all('.frameTile').forEach((el,j)=>el.classList.toggle('playing',i===j));i=(i+1)%a.length;
        playback=setTimeout(loop,f.ms)
    }
    loop()
}
function toggleTimeline(){
    stopPlayback();d.timeline=!d.timeline;timelineUI();if(d.auto)fit()
}
function timelineUI(){
    let el=$('timeline');if(!el)return;el.hidden=!d.timeline;stopPlayback();if(el.hidden)return;
    let row=$('frameStrip'),left=row.scrollLeft;row.replaceChildren();let frames=frameList();
    $('frameMs').value=frames[d.frame].ms;
    frames.forEach((f,i)=>{
        let t=document.createElement('button');t.className='frameTile'+(i===d.frame?' current':'');t.title='Кадр '+(i+1);
        let s=Math.min(68/d.w,39/d.h);t.append(framePreview(f,Math.max(1,round(d.w*s)),Math.max(1,round(d.h*s))));
        t.insertAdjacentHTML('beforeend','<span>'+(i+1)+' · '+f.ms+' мс</span>');t.onclick=()=>setFrame(i);row.append(t)
    });
    row.scrollLeft=left;row.querySelector('.current')?.scrollIntoView({block:'nearest',inline:'nearest'});
    $('frameCount').textContent=(d.frame+1)+' / '+frames.length
}
function manageFrame(action){
    if(drag||transform)return;stopPlayback();
    let a=frameList().slice(),i=d.frame,n=i;
    if(action==='toggle')return toggleTimeline();
    if(action==='onion'){onion=!onion;$('onion').classList.toggle('on',onion);overlay();return}
    if(action==='play')return playFrames();
    if(action==='gif')return gifDialog();
    if(action==='prev'||action==='next')return setFrame(i+(action==='prev'?-1:1));
    if(action==='layer'){
        if(a.length>1&&!confirm('Заменить кадры последовательностью из видимых слоёв?'))return;
        a=d.layers.filter(l=>l.visible&&!l.hiddenGroup&&!l.adjust).map(l=>({ms:125,layers:[{...l,clipped:false,folder:null}],a:0}));n=0;
        if(a.length<2)return toast('Нужны как минимум два видимых слоя')
    }else if(action==='delete'){
        if(a.length<2)return;a.splice(i,1);n=Math.min(i,a.length-1)
    }else if(action==='left'||action==='right'){
        n=clamp(i+(action==='left'?-1:1),0,a.length-1);[a[n],a[i]]=[a[i],a[n]]
    }else if(action==='ms')a[i]={...a[i],ms:clamp(round(+$('frameMs').value),20,10000)};
    else if(action==='copy'||action==='blank'){
        if(a.length>=120||a.reduce((n,f)=>n+f.layers.length,0)+(action==='copy'?d.layers.length:1)>512)return toast('Лимит проекта — 120 кадров и 512 слоёв');
        let layers=action==='copy'?cloneLayers(d.layers):[layer('Слой 1')];
        a.splice(i+1,0,{layers,a:action==='copy'?d.a:0,ms:a[i].ms});n++
    }else return;
    d.frames=a;d.timeline=true;setFrame(n);record('Шкала времени')
}
function initTimeline(){
    stage.insertAdjacentHTML('beforeend','<canvas id="movie" hidden></canvas>');
    document.querySelector('article').insertAdjacentHTML('beforeend',`<section id="timeline" hidden><div class="row">
    <b>Шкала времени</b><span id="frameCount"></span>
    ${btn('frame-prev','skip-back','Назад')}<button id="playFrame" data-do="frame-play" title="Просмотр">${ico('play')}</button>${btn('frame-next','skip-forward','Далее')}
    <input type="number" id="frameMs" min="20" max="10000" step="10"> мс
    ${btn('frame-copy','copy-plus','Копия кадра')}${btn('frame-blank','plus','Пустой кадр')}${btn('frame-delete','trash-2','Удалить кадр')}
    ${btn('frame-left','arrow-left','Передвинуть влево')}${btn('frame-right','arrow-right','Передвинуть вправо')}
    <button id="onion" data-do="frame-onion" title="Показать предыдущий полупрозрачный кадр">${ico('layers')}</button>
    <div class="grow"></div><button class="flat" data-do="frame-gif">Экспорт GIF</button>${btn('frame-toggle','x','Закрыть')}</div><div id="frameStrip"></div></section>`);
    $('frameMs').onchange=()=>manageFrame('ms')
}
function gifBytes(w,h){
    if(w*h*frameList().length>80000000)throw Error('Уменьшите размер GIF. Лимит — 80 Мп на анимацию.');
    let gif=gifenc.GIFEncoder();
    for(let frame of frameList()){
        let c=solid(w,h,'#ffffff');ctx(c).drawImage(renderStack(canvas(),frame.layers),0,0,w,h);
        let a=rawPixels(c),palette=gifenc.quantize(a,256);
        if(palette.length===1)palette.push([0,0,0]);
        gif.writeFrame(gifenc.applyPalette(a,palette),w,h,{palette,delay:frame.ms,repeat:0})
    }
    gif.finish();return gif.bytes()
}
function gifDialog(){
    dialog('Анимация GIF',number('Ширина, px','gifW',Math.min(900,d.w),1,4096)+'<p>Кадров — '+frameList().length+'. Бесконечный цикл, белый фон, до 256 цветов в каждом кадре.</p>',()=>{
        let w=clamp(round(+$('gifW').value),1,4096),h=Math.max(1,round(w*d.h/d.w));check(w,h);
        saveOther('gif',gifBytes(w,h))
    },'Экспорт')
}
function saveOther(ext,a){
    if(pending)return;
    if(!a.length||a.length>240*1024*1024)throw Error('Превышен размер файла');
    pending={doc:d,state:d.hist[d.idx],ext};postBytes(a);send(['save',ext,'',d.name.replace(/\.[a-z0-9]+$/i,'').replace(/[\t\r\n]/g,' ').slice(0,120)||'Luma'].join('\t'))
}
