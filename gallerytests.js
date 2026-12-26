async function testGallery(){
    let original=d,oldPrefs={...prefs},oldTool=tool;
    let sample=copy(board,280,192);
    function hashFX(c){
        let h=137;for(let n of ctx(c).getImageData(0,0,c.width,c.height).data)h=Math.imul(h^n,16777619);
        return h
    }
    let hashes=new Set([hashFX(sample)]);
    for(let p of stockFX)hashes.add(hashFX(renderFX(sample,parsePack(p),.4)));
    assert(hashes.size===31&&plugins.length===30,'30 distinct effects');
    let bad=false;try{parsePack({name:'Bad',luma:2,steps:[{filter:'constructor'}]})}catch{bad=true}
    assert(bad,'invalid plugin refused');
    act('plugins');await shot('gallery');
    assert(all('.fxTile').length===6&&all('#fxGroups button').length===5,'gallery navigation');
    for(let b of ['Плёнка','Свет','Пейзаж','Графика','Студия']){
        let item=all('#fxGroups button').find(el=>el.textContent===b);if(item)item.click();
    }
    document.querySelector('[data-plugin="28"]').click();
    $('fxStrength').value=63;$('fxStrength').oninput();$('accept').click();
    assert(d.layers.length===7&&L().name==='Синтвейв'&&L().opacity===.63,'effect strength');
    act('undo');assert(d.layers.length===6,'effect undo');
    document.body.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyK',bubbles:true}));
    assert(tool==='smudge','smudge hotkey');await shot('smudge');
    let c=canvas(120,80),g=ctx(c);g.fillStyle='red';g.fillRect(0,0,40,80);g.fillStyle='blue';g.fillRect(40,0,80,40);
    createDoc('Smudge',120,80,[layer('Color',c)]);
    stage.setPointerCapture=()=>{};prefs.diam=24;
    function ev(x,y){let b=stage.getBoundingClientRect();return {clientX:b.x+d.x+x*d.z,clientY:b.y+d.y+y*d.z,button:0,pointerId:1,pointerType:'mouse'}}
    function stroke(y){down(ev(24,y));motion(ev(77,y));up(ev(77,y))}
    down(ev(24,20));up(ev(24,20));assert(d.idx===0,'no empty stroke');
    stroke(20);let p=px(board,58,20);log('smear '+p);
    assert(p[0]>20&&p[2]>0&&p[3]===255&&d.idx===1,'mixed red and blue');
    act('undo');assert(px(board,58,20)[0]===0,'smudge undo');
    prefs.smear=12;stroke(20);assert(px(board,58,20)[0]<p[0],'smudge strength');act('undo');prefs.smear=68;
    stroke(60);assert(px(board,58,60)[3]>20,'pulled onto transparency');act('undo');
    prefs.alphaLock=true;stroke(60);assert(px(board,58,60)[3]===0,'alpha locked');act('undo');
    prefs.alphaLock=false;d.sel=canvas();ctx(d.sel).fillRect(0,0,53,80);stroke(20);
    assert(px(board,49,20)[0]>5&&px(board,56,20)[0]===0,'selection preserved');
    pluginDialog();$('scope').value='layer';$('scope').dispatchEvent(new Event('change'));$('accept').click();
    assert(L().mask&&px(L().mask,56,20)[3]===0,'selection mask on plugin layer');
    galleryScope='all';
    let item=stockFX[0];enqueue('sample.lumafx',new File([JSON.stringify(item)],'sample.lumafx'));await queue;
    assert(!$('shade').hidden&&$('fxName').textContent===item.name,'lumafx file drop');$('fxRemove').click();$('reject').click();
    assert(plugins.length===30,'remove imported effect');docs.pop();activate(original);prefs=oldPrefs;choose(oldTool)
}
