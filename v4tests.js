async function testFour(){
    let original=d,oldPrefs={...prefs},oldTool=tool;
    let example=canvas(120,90),g=ctx(example);
    g.fillStyle='#285ce1';g.fillRect(0,0,120,80);
    let grad=g.createLinearGradient(25,0,80,0);grad.addColorStop(0,'#f53c24');grad.addColorStop(1,'#df5424');g.fillStyle=grad;g.fillRect(25,20,55,45);
    for(let ext of Object.keys(format4)){
        let bytes=customWrite(example,ext),out=await photoRead(bytes,'image.'+ext);
        assert(out.width===(ext==='ico'?256:120)&&px(out,40,40)[3]===255,'read and write '+ext);
        if(ext==='tga')assert(px(out,8,85)[3]===0&&px(out,40,40).join()===px(example,40,40).join(),'TGA alpha and orientation');
        if(ext==='pgm')assert(px(out,40,40)[0]===px(out,40,40)[2],'PGM grayscale')
    }
    let corrupt=false;try{customRead(new Uint8Array([80,54,10]),'ppm')}catch{corrupt=true}assert(corrupt,'reject bad PPM');
    act('batch');await shot('batch');$('reject').click();
    let path=await batchDirectory();assert(!!path.path,'batch folder');
    let file=new File([encode(example)],'a.png');
    for(let i=0;i<2;i++){
        let item=await convertPhoto(file,{ext:i?'jpg':'png',max:60,quality:.92,effect:plugins[2],opacity:.68},i);
        assert(item.size[0]===60&&item.size[1]===45&&item.info.includes('000'+(i+1)),'batch '+i)
    }
    assert(d===original,'batch leaves editor unchanged');
    choose('quick');await shot('quick');
    createDoc('Check4',120,90,[layer('Test',example)]);
    stage.setPointerCapture=()=>{};
    function ev(x,y,pressure){let b=stage.getBoundingClientRect();return {clientX:b.x+d.x+x*d.z,clientY:b.y+d.y+y*d.z,button:0,pointerId:1,pointerType:pressure?'pen':'mouse',pressure,tiltX:15,tiltY:4}}
    prefs.diam=12;down(ev(35,35));motion(ev(55,34));up(ev(55,34));
    assert(d.sel&&px(d.sel,74,60)[3]===255&&!px(d.sel,22,35)[3],'edge aware brush');
    down({...ev(35,35),altKey:true});up(ev(35,35));assert(!d.sel,'subtract quick brush');act('undo');act('deselect');
    act('brushStudio');all('#penBank button')[2].click();await shot('brushes');$('accept').click();
    assert(prefs.tip==='flat'&&tool==='brush','brush bank');
    Object.assign(prefs,brushPreset(0),{diam:30});
    act('add');down(ev(12,44,.15));motion(ev(45,44,.15));motion(ev(103,44,1));up(ev(103,44,1));
    assert(!px(C(),23,51)[3]&&px(C(),96,51)[3]>0,'pen pressure interpolation');
    let once=px(C(),65,44);act('undo');assert(d.layers.length===2&&px(C(),65,44)[3]===0&&once[3]>0,'brush undo');
    act('delete');act('plugins');document.querySelectorAll('#fxGroups button')[0].click();$('accept').click();
    assert(L().effects[0].id==='recipe','live plugin');
    effectList();document.querySelector('[data-f=edit]').click();$('liveMix').value=55;$('rfx0-0').value=5;$('recipeControls').oninput();await shot('recipe');$('accept').click();
    assert(L().effects[0].mix===55&&L().effects[0].pack.steps[0].values[0]===5,'recipe updated');
    act('invert');$('filterMix').value=48;$('accept').click();effectList();document.querySelector('[data-f=later]').click();$('accept').click();
    assert(L().effects[0].id==='invert'&&L().effects[0].mix===48,'filter reorder');
    let roundtrip=await unpack(pack());assert(roundtrip[2][1].effects[1].pack.steps[0].values[0]===5,'live recipe project roundtrip');
    d.sel=canvas();ctx(d.sel).fillRect(0,0,22,22);record('Selected');
    let recoverDoc=d,oldDoc=original;
    d.autoTest=true;watchChanges(d);assert(d.due>Date.now()&&backupQueue.has(d),'autosave scheduled');await autoTick(true);assert(!!d.backup,'automatic backup');
    await writeBackup(d);let items=JSON.parse(new TextDecoder().decode((await disk('List','all')).bytes));
    let item=items.find(o=>o.current&&o.name==='Check4');assert(!!item,'backup indexed');
    await recoveryDialog();await shot('recovery');$('reject').click();
    await recoverOne(item);assert(!d.key&&d.saved===null&&d.layers.length===2&&L().effects[0].mix===48&&px(d.sel,10,10)[3]===255,'recovered unsaved layers, effects and selection');
    docs.pop();docs.pop();activate(oldDoc);prefs=oldPrefs;choose(oldTool);galleryChoice=28;
    let oldItems=JSON.parse(new TextDecoder().decode((await disk('List','startup')).bytes));
    assert(!oldItems.some(o=>o.current),'live sessions excluded');
    for(let o of oldItems.filter(o=>o.name==='Check4')){
        await recoverOne(o);assert(L().effects.length===2&&px(d.sel,10,10)[3]===255,'recovered across process restart');docs.pop();activate(original);await disk('Delete',o.session,o.file)
    }
    let before=docs.length;send('threeTest');
    for(let n=0;n<140&&docs.length===before;n++)await pause(100);
    assert(d.name==='sample-v31.luma'&&!d.key&&L().effects.length===1,'read Luma 3.1 as new copy');docs.pop();activate(original);
    let big=solid(4000,3100,'#dfa451');economy=true;
    let reduced=await photoRead(await asyncPNG(big),'big.png',true);assert(reduced.width*reduced.height<=12000000&&reduced.width>3800,'economy 12 MP scaling');big.width=reduced.width=0;
    createDoc('History',120,90,[layer('Test',example)]);for(let i=0;i<24;i++)record('test',false);
    assert(d.hist.length===17,'economy history cap');docs.pop();activate(original);economy=false;
    act('batch');let selected=new DataTransfer();selected.items.add(file);selected.items.add(new File([new Uint8Array(20)],'bad.jpg'));selected.items.add(new File([encode(example)],'next.png'));
    $('batchFiles').files=selected.files;$('batchFiles').dispatchEvent(new Event('change'));
    $('batchFX').value='28';$('accept').click();
    for(let i=0;i<150&&$('accept').disabled;i++)await pause(100);
    assert($('batchStatus').textContent.includes('Готово 2 из 3')&&$('batchErrors').textContent.includes('bad.jpg'),'batch dialog skips unreadable photo');
    $('accept').click();
    log('V4 PASS')
}
