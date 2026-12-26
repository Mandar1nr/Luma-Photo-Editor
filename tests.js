const pause=ms=>new Promise(r=>setTimeout(r,ms)),log=s=>send('log\t'+s);
async function shot(id){
    await pause(400);
    await new Promise(r=>{function get(e){if(e.data==='shot'){chrome.webview.removeEventListener('message',get);r()}}chrome.webview.addEventListener('message',get);send('shot\t'+id)})
}
function assert(b,msg){if(!b)throw Error(msg);log('OK '+msg)}
function px(c,x=10,y=10){return Array.from(ctx(c).getImageData(x,y,1,1).data)}
async function test(){
    await pause(350);log('INIT '+innerWidth+'x'+innerHeight+' '+d.name);assert(docs.length===1&&d.w===1920&&d.h===1080&&d.layers.length===1&&d.hist[d.idx]===d.saved&&!bounds(board),'empty transparent canvas on launch');
    await shot('main');act('close');
    assert(docs.length===1&&d.starter&&!bounds(board),'close last tab leaves blank canvas');
    enqueue('Sample.png',encode(solid(20,30,'#5588ee')));await queue;
    assert(docs.length===1&&d.w===20&&d.h===30,'first photo replaces empty starter tab');act('close');
    let layers=Array.from({length:6},(_,i)=>layer('Слой '+(i+1),canvas(1600,1100)));
    let gx=ctx(layers[0].c),gradient=gx.createLinearGradient(0,0,1600,1100);
    ['#122d4a','#178e9a','#9ae1e0','#f7cc80','#ff6859','#61266e'].forEach((color,i)=>gradient.addColorStop(i/5,color));
    gx.fillStyle=gradient;gx.fillRect(0,0,1600,1100);
    for(let i=1;i<6;i++){let g=ctx(layers[i].c);g.fillStyle=['','#f1fdfd','#294579','#f7b133','#006055','#def9ef'][i];g.beginPath();g.arc(250*i+42,545+Math.sin(i*2)*187,150,0,Math.PI*2);g.fill()}
    createDoc('Палитра',1600,1100,layers);
    await testGallery();await testFour();
    assert(!all('button[data-tool],button[data-do]:not(#percent)').some(b=>b.innerHTML===''),'toolbar icons');
    let a=pack(),[w,h,ls]=await unpack(a);
    assert(w===1600&&ls.length===6&&px(ls[0].c).toString()===px(d.layers[0].c).toString(),'six-layer roundtrip '+a.length);
    let psd=psdBytes(),p=psdRead(psd);assert(p[2].length===6,'psd '+psd.length);
    log('PSD '+p[2].map(l=>l.name));
    act('new');$('dw').value=200;$('dh').value=160;$('accept').click();assert(d.w===200,'New');
    function ev(x,y){let b=stage.getBoundingClientRect();return {clientX:b.x+d.x+x*d.z,clientY:b.y+d.y+y*d.z,button:0,pointerId:1,pointerType:'mouse'}}
    stage.setPointerCapture=()=>{};
    function draw(k,x,y,X,Y){choose(k);down(ev(x,y));motion(ev(X,Y));up(ev(X,Y))}
    setColor('#ff0000');draw('brush',10,10,140,10);assert(px(board)[0]===255,'brush');act('undo');assert(px(board)[3]===0,'undo');act('redo');assert(px(board)[3]===255,'redo');
    prefs.paint='gray';draw('brush',10,10,140,10);assert(px(board)[0]===px(board)[1],'retouch');act('undo');prefs.paint='normal';
    draw('erase',10,10,13,10);assert(px(board)[3]===0,'erase');
    draw('rect',0,0,50,50);act('fillFG');assert(px(board)[0]===255&&px(board,60,49)[3]===0,'selection fill');
    act('mask');assert(px(board,100,10)[3]===0,'mask');
    act('maskInv');assert(px(board,100,10)[3]>0,'invert mask');
    act('maskDrop');act('add');setColor('#22ff44');draw('fill',0,0,0,0);assert(px(board)[1]===255,'bucket');
    act('dup');act('merge');assert(d.layers.length===2,'merge');
    draw('gradient',0,0,200,160);draw('shape',10,10,140,120);draw('lasso',5,5,120,120);act('deselect');
    act('transform');$('ta').value=90;$('ta').onchange();act('okT');assert(!transform,'transform');
    textDialog({x:3,y:20});$('content').value='Тест';$('accept').click();assert(L().text.value==='Тест','text');
    let l=await unpack(pack());assert(l[2].at(-1).text.value==='Тест','text retained');
    act('merge');
    for(let id of Object.keys(fx)){act(id);if(!$('shade').hidden)$('accept').click();act('undo')}
    assert(true,'filters '+Object.keys(fx).length);
    draw('crop',10,10,110,90);assert(d.w===100&&d.h===80,'crop');
    act('cw');assert(d.w===80,'rotate');
    act('undo');act('resize');$('dw').value='70';$('dh').value='80';$('accept').click();assert(d.w===70,'resize');
    act('export');await shot('export');$('reject').click();
    act('light');$('fx0').value=15;$('accept').click();
    assert(L().effects[0].v[0]===15,'editable filters');
    effectList();document.querySelector('[data-f=edit]').click();$('fx0').value=4;$('accept').click();
    assert(L().effects[0].v[0]===4,'edit saved filter');
    activate(docs[0]);choose('brush');act('vignette');$('accept').click();
    for(let ext of ['png','jpg','webp','bmp','tiff','psd','luma']){
        save(ext,true);
        for(let i=0;i<160&&pending;i++)await pause(100);
        assert(!pending,'write '+ext)
    }
    let n=docs.length;send('readTest');
    for(let i=0;i<120&&docs.length===n;i++)await pause(100);
    assert(docs.length>n&&L().effects[0].id==='vignette','read project from disk');
    send('small');await pause(350);await shot('small');pluginDialog();await shot('fxsmall');$('reject').click();
    let dt=new DataTransfer(),source=encode(solid(200,100,'#fe1289')),original=d;
    dt.items.add(new File([source],'rose.png',{type:'image/png'}));dt.items.add(new File([source],'sky.png',{type:'image/png'}));
    function dispatchDrop(type,y,data=dt){
        stage.dispatchEvent(new DragEvent(type,{dataTransfer:data,bubbles:true,cancelable:true,clientX:470,clientY:y}))
    }
    dispatchDrop('dragenter',315);dispatchDrop('dragover',315);
    assert(!drops.hidden&&$('dropLayer').classList.contains('hot'),'highlight canvas');await shot('drop');
    dispatchDrop('drop',315);await queue;
    assert(d===original&&L().name==='sky.png'&&d.layers.at(-2).name==='rose.png'&&px(board,800,550)[0]===254,'drop 2 files as layers, exact pixel');
    dispatchDrop('dragover',65);assert($('dropTab').classList.contains('hot'),'highlight new tab');
    dispatchDrop('drop',65);await queue;
    assert(d!==original&&d.name==='sky.png'&&d.w===200&&docs.length===n+3,'drop 2 files as tabs');
    log('dock overflow '+[$('stack').scrollWidth,document.querySelector('aside').clientWidth,$('props').scrollWidth]);
    assert($('lock').getBoundingClientRect().right<=innerWidth,'panel width');
    let bg=solid(100,80,'#ffffff');ctx(bg).fillStyle='#dc2030';ctx(bg).fillRect(20,20,60,40);
    createDoc('Проверка',100,80,[layer('Снимок',bg)]);
    act('removeBG');$('accept').click();assert(px(board,2,2)[3]===0&&px(board,48,40)[0]>200,'edge removal');
    act('maskApply');act('smart');assert(L().smart,'smart');let originalSmart=L().smart;log('Original '+originalSmart.w);
    act('transform');$('tw').value=30;$('tw').onchange();act('okT');assert(L().smart.w===30&&L().smart.src.width===100,'smart scaled');
    act('restoreSmart');assert(L().smart.w===originalSmart.w&&L().c===originalSmart.src,'original restored');
    act('strokeStyle');$('accept').click();assert(L().style.stroke===6,'layer styles');
    act('add');setColor('#1144ff');act('fillFG');act('clipLayer');assert(px(board,1,1)[3]===0&&px(board,50,40)[2]===255,'clipping');
    act('adj-invert');assert(px(board,50,40)[2]===0,'adjustment invert');
    act('adj-light');$('adj0').value=32;$('accept').click();assert(L().adjust.v[0]===32,'adjustment');
    act('editAdjustment');$('adj0').value=4;$('accept').click();assert(L().adjust.v[0]===4,'adjustment edit');
    selectLayer(0);selectRow({shiftKey:true},1);act('group');$('accept').click();assert(d.layers[1].folder===L().folder&&!!L().folder,'grouping');
    draw('pen',5,10,10,20);draw('pen',65,10,70,15);draw('pen',55,65,55,65);assert(d.path.length===3,'pen nodes');
    act('pathSelect');assert(d.sel&&bounds(d.sel).w>32,'Bezier path selection');act('deselect');
    act('guide');$('accept').click();assert(d.guides.length===1,'guide');
    let [ww,hh,loaded]=await unpack(pack());assert(loaded[0].smart&&loaded[0].style&&loaded[1].clipped&&loaded[1].folder&&loaded[3].adjust.v[0]===4&&loaded.savedPath.length===3&&loaded.guides.length===1,'v2 project roundtrip');
    createDoc('Слои',ww,hh,loaded,'',0);choose('move');act('workspacePhoto');await shot('advanced');
    setDock('channels');document.querySelectorAll('.panelRow')[1].click();assert(channel===0,'channel preview');act('loadChannel');assert(d.sel&&channel===-1,'channel to selection');act('deselect');
    act('workspace');draw('move',50,40,55,42);assert(L().smart.x===55,'smart move');
    act('align-middleX');assert(L().smart.x===50,'align');
    let count=d.idx;draw('heal',30,22,36,25);draw('warp',20,20,30,28);assert(d.idx===count+2,'healing and warp');
    for(let key of Object.keys(railItems)){openDrawer(key);openDrawer(null)}
    let n2=docs.length;send('readTiff');
    for(let i=0;i<160&&docs.length===n2;i++)await pause(100);
    assert(d.w===1600&&d.h===1100&&d.name.endsWith('.tiff'),'read TIFF');
    createDoc('PSD',80,60,[layer('Голубой',solid(80,60,'#54b7df')),layer('Малиновый',solid(80,60,'#fb135e'))]);
    d.layers[0].folder='Фотографии';L().folder='Фотографии';L().mask=canvas();ctx(L().mask).fillRect(0,0,30,60);compose();
    let backup=psdRead(psdBytes());
    assert(backup[2].length===2&&backup[2][0].folder==='Фотографии'&&px(backup[2][1].mask,20,10)[3]===255&&px(backup[2][1].mask,45,10)[3]===0,'PSD group and mask roundtrip');
    n2=docs.length;send('oldTest');
    for(let i=0;i<180&&docs.length===n2;i++)await pause(100);
    assert(d.w===1600&&d.layers.length===6&&L().effects[0].id==='vignette'&&d.key==='','1.1 project retained and save as copy');
    await testV3();log('PASS')
}
test().catch(e=>log('FAIL '+e.stack)).finally(()=>send('done'));
