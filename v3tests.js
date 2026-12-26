async function testV3(){
    let c=solid(400,300,'#f1dfce'),x=ctx(c);
    x.fillStyle='#193d88';x.beginPath();x.arc(200,155,85,0,2*PI);x.fill();
    createDoc('Тест Luma 3',400,300,[layer('Фон',c)]);choose('move');
    let gl=gpuFilter(c),testCopy=copy(gl.render(0,0,0,0,0));log('GPU '+gl.device);assert(px(testCopy,200,155)[2]===136&&px(testCopy,35,35)[0]===241,'GPU color neutral');
    testCopy=copy(gl.render(-1,0,0,0,0));assert(px(testCopy,35,35)[0]<200,'GPU exposure');gl.release();
    let r=await aiSegment(c);
    log('U2 '+r.info+' '+r.bytes[160*320+160]+' / '+r.bytes[0]);
    assert(r.bytes[160*320+160]>r.bytes[0]+100,'AI segment separates center and background');
    let mask=confidenceMask(r.bytes,400,300,0,70);L().mask=mask;record('AI');
    let ret=retouch(c,false,4,70,60);assert(px(ret,200,150)[3]>200,'retouch edges');
    L().mask=null;record('Remove mask');
    let raw=await job('rawTest');log(raw.info);assert(raw.info.includes('LibRaw')&&raw.bytes.length>100,'LibRaw 16-bit DNG');
    let data=await job('labOpen',encode(c));log(data.info);
    assert(data.bytes.length>100,'lab WIC');
    for(let type of ['rgb16','float32','cmyk','png']){
        let out=await job('labProcess',new Uint8Array(),[type,0,0,0,0,0,0]);
        assert(type==='png'?out.bytes.length>100:out.info.includes(type),'lab '+type)
    }
    textDialog({x:20,y:100});$('content').value='Пример';$('accept').click();act('adj-invert');
    let back=psdRead(psdBytes());log('PSD '+back[2].map(l=>l.text?.value||l.adjust?.id||l.name).join(','));
    assert(back[2][1].text?.value==='Пример'&&back[2][2].adjust?.id==='invert','PSD native text + adjustment');
    act('delete');act('delete');
    newVector(nodesFor({x:30,y:45},{x:130,y:142},'oval'),true,'solid');
    assert(L().vector.nodes.length===4&&new TextDecoder().decode(svgBytes()).includes('<path'),'SVG vector');
    manageFrame('copy');arrange('step',50,0);manageFrame('copy');arrange('step',50,0);
    assert(d.frames.length===3&&d.frames[0].layers[1].vector.nodes[0].x===80&&L().vector.nodes[0].x===180,'frame independence');
    let [w,h,layers,i]=await unpack(pack());assert(layers.savedFrames.length===3&&layers[1].vector.nodes[0].x===180,'v3 animation roundtrip');
    let gif=gifBytes(180,135);assert(gif[0]===71&&gif[1]===73&&gif.at(-1)===59,'GIF encoded');
    saveOther('gif',gif);await pause(250);await shot('animation');
    setFrame(0);act('frame-toggle');act('delete');
    installPlugin(JSON.stringify({luma:1,name:'Тест',steps:[{filter:'invert'}]}));$('accept').click();assert(L().name==='Тест','plugin execution');act('delete');
    let fillMask=canvas();ctx(fillMask).fillRect(86,48,225,214);
    let img=await generatePatch(c,fillMask);log('LaMa center '+px(img,200,150));assert(px(img,200,150)[0]>80,'LaMa CPU reconstruct');
    let img2=solid(512,512,'#e3cdaa'),m=canvas(512,512);ctx(m).fillRect(0,0,62,512);
    let extended=await generatePatch(img2,m);assert(px(extended,30,240)[0]>70,'LaMa expansion');
    await readAnimation(gif,'Круги.gif');assert(d.frames.length===3&&d.frames[0].ms>=120&&d.w===180,'GIF reimport');
    act('frame-toggle');await shot('small3');
    let prior=docs.length;send('previousTest');for(let i=0;i<150&&docs.length===prior;i++)await pause(100);
    assert(d.name==='sample-v2.luma'&&d.w===1600&&d.layers.length===6,'v2 compatibility');
    log('V3 PASS')
}
