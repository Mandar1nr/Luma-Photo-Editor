let batchDirectoryCallback;
chrome.webview.addEventListener('message',e=>{
    let [cmd,path,error]=e.data.split('\t');
    if(cmd==='batchDir'){batchDirectoryCallback?.({path,error});batchDirectoryCallback=null}
});
function batchDirectory(){return new Promise(resolve=>{batchDirectoryCallback=resolve;send('pickBatch')})}
async function convertPhoto(file,settings,i){
    if(file.size>240*1024*1024)throw Error('Файл больше 240 МБ');
    let {ext,max,quality,effect,opacity}=settings;
    let original=await photoRead(new Uint8Array(await file.arrayBuffer()),file.name,true);
    let r=max?Math.min(1,max/Math.max(original.width,original.height)):1;
    let c=r===1?original:copy(original,Math.max(1,round(original.width*r)),Math.max(1,round(original.height*r)));
    if(c!==original)original.width=0;
    if(effect&&opacity){
        let processed=renderFX(c,effect);
        if(opacity===1){c.width=0;c=processed}
        else{let g=ctx(c);g.globalAlpha=opacity;g.drawImage(processed,0,0);g.globalAlpha=1;processed.width=0}
    }
    if(ext==='jpg'){let g=ctx(c);g.globalCompositeOperation='destination-over';g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height)}
    let bytes;
    if(Object.hasOwn(format4,ext))bytes=customWrite(c,ext);
    else{
        let type=ext==='jpg'?'image/jpeg':'image/'+ext;
        let blob=await new Promise(ok=>c.toBlob(ok,type,quality));
        if(!blob||blob.type!==type)throw Error('Не удалось закодировать файл');
        bytes=new Uint8Array(await blob.arrayBuffer())
    }
    let size=[c.width,c.height];c.width=0;
    let label=String(i+1).padStart(4,'0')+'-'+file.name.replace(/\.[^.]+$/,'').replace(/[\t\n\r]/g,' ');
    let {info}=await job('diskBatch',bytes,[ext,label]);return {info,size}
}
function batchDialog(){
    stopPlayback();
    let files=[],running=false,stop=false,done=false;
    let html=`<section id="batchBox">
    <label id="pickPhotos">${ico('images')}<span id="batchCount">Выбрать фотографии</span><input type="file" hidden multiple id="batchFiles" accept=".jpg,.jpeg,.jfif,.webp,.bmp,.png,.avif,.tiff,.tif,.tga,.ico,.pgm,.ppm"></label>
    <div id="batchTools">
    ${field('Эффект LumaFX','<select id="batchFX"><option value="-1">Без обработки</option>'+plugins.map((p,i)=>'<option value="'+i+'">'+esc(p.name)+'</option>').join('')+'</select>')}
    ${sl('Сила','batchAmount',100)}
    ${field('Формат','<select id="batchType">'+options({jpg:'JPEG',png:'PNG',webp:'WebP',...format4},'jpg')+'</select>')}
    ${sl('Качество','batchQuality',92,1)}
    ${field('Длинная сторона','<select id="batchSize">'+options({0:'До лимита холста',4096:'4096 px',2560:'2560 px',1920:'1920 px',1280:'1280 px',800:'800 px'},0)+'</select>')}
    </div><small>Программа создаст новую папку Luma в выбранном каталоге. Оригиналы останутся на месте. Крупные фото уменьшаются до лимита режима.</small>
    <progress id="batchProgress" value="0" max="1" hidden></progress><p id="batchStatus"></p><div id="batchErrors"></div></section>`;
    async function run(){
        if(!files.length){$('batchFiles').click();return}
        let ext=$('batchType').value;
        let settings={ext,max:ext==='ico'?256:+$('batchSize').value,quality:+$('batchQuality').value/100,effect:plugins[+$('batchFX').value],opacity:+$('batchAmount').value/100};
        running=true;$('batchBox').inert=true;$('accept').disabled=true;$('reject').textContent='Остановить';
        let {path,error}=await batchDirectory();
        if(!path){running=false;$('batchBox').inert=false;$('accept').disabled=false;$('reject').textContent='Отмена';stop=false;if(error)toast(error);return}
        let progress=$('batchProgress'),ok=0,fail=0;
        progress.hidden=false;progress.max=files.length;
        for(let [i,file] of files.entries()){
            if(stop)break;
            $('batchStatus').textContent=(i+1)+' / '+files.length+'   ·   '+file.name;
            await new Promise(r=>setTimeout(r,15));
            try{await convertPhoto(file,settings,i);ok++}
            catch(e){fail++;let p=document.createElement('div');p.textContent=file.name+' • '+e.message;$('batchErrors').append(p)}
            progress.value=i+1
        }
        $('batchStatus').textContent=(stop?'Остановлено. ':'')+'Готово '+ok+' из '+files.length+' · Ошибок '+fail+'\n'+path;
        $('batchBox').inert=false;$('batchTools').hidden=true;$('pickPhotos').hidden=true;
        done=true;running=false;$('accept').disabled=false;$('reject').hidden=true;$('accept').textContent='Закрыть'
    }
    dialog('Пакетная обработка',html,()=>{if(done)return true;if(!running)run();return false},'Выбрать папку…',()=>{
        $('reject').onclick=()=>{if(running){stop=true;$('reject').textContent='Остановка…'}else $('shade').hidden=true};
        $('batchFiles').onchange=e=>{files=[...e.target.files];$('batchCount').textContent=files.length?'Выбрано фото · '+files.length:'Выбрать фотографии'};
        function change(){
            let ext=$('batchType').value;
            $('batchQuality').parentElement.hidden=!['jpg','webp'].includes(ext);
            $('batchAmount').parentElement.hidden=+$('batchFX').value===-1;
            $('batchSize').parentElement.hidden=ext==='ico';
            $('batchSize').disabled=ext==='ico'
        }
        $('batchType').onchange=$('batchFX').onchange=change;change()
    })
}
