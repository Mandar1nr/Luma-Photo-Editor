let economy=false,intervalSec=30,writing=false;
const backupQueue=new Set(),pngCache=new WeakMap();
const disk=(kind,...params)=>job('disk'+kind,new Uint8Array(),params);
const newId=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
function watchChanges(doc){
    if(testing&&!doc.autoTest)return;
    if(doc.hist[doc.idx]===doc.saved){retireBackup(doc);return}
    doc.due??=Date.now()+(doc.backup?intervalSec:8)*1000;
    backupQueue.add(doc)
}
async function retireBackup(doc){
    backupQueue.delete(doc);doc.due=null;doc.problem=null;doc.epoch=(doc.epoch||0)+1;
    let old=doc.backup;doc.backup=null;doc.restoreId=null;
    if(old)try{await disk('Delete',...old.split('/'))}catch(e){toast(e.message)}
    if(doc===d)backupLabel()
}
function backupLabel(){
    let el=$('backupLabel');if(!el)return;
    el.textContent=writing?'Копирование…':d.problem?'Сбой копии':d.backup?'Копия '+d.backupTime:'Автокопии';
    el.title=d.problem||'Копии для восстановления • каждые '+intervalSec+' с';
    el.classList.toggle('warning',!!d.problem)
}
async function asyncPNG(c){
    let blob=await new Promise(ok=>c.toBlob(ok,'image/png'));
    if(!blob)throw Error('Ошибка сжатия изображения');return new Uint8Array(await blob.arrayBuffer())
}
async function writeBackup(doc){
    let epoch=doc.epoch||0,state=doc.hist[doc.idx],id=doc.restoreId??=newId();
    let files=frameData(state,true),total=0;
    for(let k in files){
        if(k==='project.json')continue;
        let c=files[k],bytes=pngCache.get(c)||await asyncPNG(c);
        if((doc.epoch||0)!==epoch)return;
        if(!economy&&bytes.length<1500000)pngCache.set(c,bytes);
        files[k]=bytes;total+=bytes.length;
        if(total>239*1024*1024)throw Error('Копия больше 240 МБ')
    }
    let bytes=fflate.zipSync(files,{level:0});
    let {info}=await job('diskSave',bytes,[id,doc.name.replace(/[\t\r\n]/g,' ')]);
    if((doc.epoch||0)!==epoch){await disk('Delete',...info.split('/'));return}
    doc.backup=info;doc.problem=null;
    doc.backupTime=new Date().toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
    if(doc.hist[doc.idx]!==state)watchChanges(doc);
    return info
}
async function autoTick(force=false){
    if(writing||drag||transform||pending||playback!==null)return;
    let doc=[...backupQueue].find(o=>force||Date.now()>=o.due);
    if(!doc)return;
    doc.due=null;backupQueue.delete(doc);
    if(!docs.includes(doc)||doc.saved===doc.hist[doc.idx])return;
    writing=true;backupLabel();
    try{await writeBackup(doc)}catch(e){
        if(!doc.problem)toast('Автокопия не создана • '+e.message);
        doc.problem=e.message;doc.due=Date.now()+60000;backupQueue.add(doc)
    }finally{writing=false;backupLabel()}
}
async function recoverOne(item){
    let {bytes}=await disk('Load',item.session,item.file),[w,h,ls,i]=await unpack(bytes);
    createDoc(item.name+' — восстановлено',w,h,ls,'',i,'Восстановление');
    d.sel=ls.selection||null;d.hist[0].sel=d.sel;d.saved=null;drawTabs();overlay();watchChanges(d);
    toast('Открыта копия. Сохраните её через Ctrl+S')
}
async function recoveryDialog(start=false){
    try{
        let items=JSON.parse(new TextDecoder().decode((await disk('List',start?'startup':'all')).bytes)).sort((a,b)=>b.time-a.time);
        if(start&&(!items.length||!$('shade').hidden||drag||transform))return;
        dialog('Восстановление проектов',`<div id="backups"><p>Копии открываются в новой вкладке. Для постоянного сохранения проекта нажмите Ctrl+S.</p>
        <div class="recoveryList">${items.map((o,i)=>`<div class="row"><div class="grow el">${esc(o.name)}<br><small>${new Date(o.time).toLocaleString('ru-RU')} · ${(o.bytes/1048576).toFixed(1)} МБ</small></div><button class="flat" data-recover="${i}">Открыть</button>${o.current?'':`<button title="Удалить эту копию" data-removebackup="${i}">${ico('trash-2')}</button>`}</div>`).join('')||'<p class="mut">Сохранённых копий пока нет.</p>'}</div>
        <div class="row">Интервал копирования<select id="period">${options({15:'15 секунд',30:'30 секунд',60:'1 минута',180:'3 минуты'},intervalSec)}</select></div></div>`,()=>{},'Готово',()=>{
            $('reject').hidden=true;
            $('period').onchange=e=>{intervalSec=+e.target.value;saveSettings()};
            all('[data-recover]').forEach(b=>b.onclick=async()=>{
                if($('backups').inert)return;
                $('backups').inert=true;$('accept').disabled=true;
                try{await recoverOne(items[+b.dataset.recover]);$('shade').hidden=true}catch(e){toast(e.message)}
                finally{if($('backups')){$('backups').inert=false;$('accept').disabled=false}}
            });
            all('[data-removebackup]').forEach(b=>b.onclick=async()=>{
                let o=items[+b.dataset.removebackup];
                if(confirm('Удалить копию «'+o.name+'»?'))try{await disk('Delete',o.session,o.file);b.parentNode.remove()}catch(e){toast(e.message)}
            })
        })
    }catch(e){toast('Восстановление • '+e.message)}
}
