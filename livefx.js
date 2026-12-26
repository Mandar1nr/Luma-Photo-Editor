const fxTitles={bloom:['Ореол','Радиус','Сила','Порог'],rgbSplit:['Сдвиг RGB','Сдвиг'],halftone:['Растровая печать','Шаг'],tiltShift:['Миниатюра','Радиус','Центр','Полоса'],synthMap:['Синтвейв'],tape:['Видеокассета','Сдвиг','Развёртка','Шум']};
function applyLive(c,e,s=1){
    let result=e.id==='recipe'?renderFX(c,e.pack,s):filtered(c,e.id,e.v,s,e.colors);
    if((e.mix??100)===100)return result;
    let out=copy(c),g=ctx(out);g.globalAlpha=e.mix/100;g.drawImage(result,0,0);g.globalAlpha=1;return out
}
function restoreEffect(e){
    if(!e||typeof e.id!=='string')return null;
    let common={on:!!e.on,mix:Number.isFinite(e.mix)?clamp(e.mix,0,100):100};
    if(e.id==='recipe'){
        let pack=parsePack({...e.pack,luma:2});return {...common,id:e.id,pack,v:[]}
    }
    if(!Object.hasOwn(fx,e.id)||!Array.isArray(e.v))return null;
    let v=fx[e.id].slice(1).map((f,i)=>Number.isFinite(e.v[i])?clamp(e.v[i],f[1],f[2]):f[3]);
    let colors=Array.isArray(e.colors)&&e.colors.length===2&&e.colors.every(x=>typeof x==='string'&&/^#[a-f0-9]{6}$/i.test(x))?e.colors:undefined;
    return {...common,id:e.id,v,colors}
}
function recipeEditor(index){
    let old=L().effects[index],pack=structuredClone(old.pack),s=Math.min(1,440/d.w,320/d.h);
    let src=copy(processed(L(),index),Math.max(1,round(d.w*s)),Math.max(1,round(d.h*s)));
    let html=`<section id="liveEditor"><div id="recipeSample" class="check"></div><div id="recipeControls">${sl('Сила','liveMix',old.mix??100)}
        ${pack.steps.map(({filter,values},i)=>{
            let [label,...params]=fx[filter]||[fxTitles[filter][0],...specialFX[filter].map((p,j)=>[fxTitles[filter][j+1],...p])];
            return '<details '+(i===0?'open':'')+'><summary>'+esc(label)+'</summary>'+params.map(([name,min,max,value,step],j)=>sl(name,'rfx'+i+'-'+j,values[j],min,max,'',step||1)).join('')+(params.length?'':'<p class="mut">Настраивается общей силой эффекта</p>')+'</details>'
        }).join('')}</div></section>`;
    function value(){
        pack.steps.forEach((e,i)=>e.values=e.values.map((v,j)=>+$('rfx'+i+'-'+j).value));
        return {...old,pack,mix:+$('liveMix').value,on:true}
    }
    dialog(pack.name,html,()=>{
        let effects=L().effects.slice();effects[index]=value();L().effects=effects;record('Настройка • '+pack.name)
    },'Обновить',()=>{
        function render(){$('recipeSample').replaceChildren(applyLive(src,value(),s))}
        $('recipeControls').oninput=render;render()
    })
}
