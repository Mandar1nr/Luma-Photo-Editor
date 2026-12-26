const menus={
'Файл':[['new','Создать…','Ctrl+N'],['open','Открыть…','Ctrl+O'],['import','Открыть как слой…','Ctrl+Shift+O'],null,['save','Сохранить проект','Ctrl+S'],['saveas','Сохранить проект как…','Ctrl+Shift+S'],['export','Экспорт…','Ctrl+Alt+S'],null,['close','Закрыть документ','Ctrl+W'],['quit','Выход','Alt+F4']],
'Правка':[['undo','Отменить','Ctrl+Z'],['redo','Повторить','Ctrl+Shift+Z'],null,['cut','Вырезать','Ctrl+X'],['copy','Копировать','Ctrl+C'],['copyAll','Копировать видимое','Ctrl+Shift+C'],['paste','Вставить','Ctrl+V'],['eraseSel','Очистить','Del'],null,['transform','Трансформировать','Ctrl+T'],['flipX','Отразить по горизонтали'],['flipY','Отразить по вертикали'],['fillFG','Залить основным цветом','Alt+Del'],['fillBG','Залить фоновым цветом','Ctrl+Del']],
'Изображение':[['resize','Размер изображения…','Ctrl+Alt+I'],['canvas','Размер холста…'],['cropSel','Кадрировать по выделению'],['cw','Повернуть на 90° вправо'],['ccw','Повернуть на 90° влево'],null,...['light','levels','curves','balance','auto','gray','invert','sepia','duotone','threshold','poster'].map(k=>[k,fx[k][0],({light:'Ctrl+U',levels:'Ctrl+L',curves:'Ctrl+M',invert:'Ctrl+I'})[k]])],
'Слой':[['add','Новый слой','Ctrl+Shift+N'],['dup','Создать копию','Ctrl+J'],['rename','Переименовать…'],['editText','Редактировать текст…'],['lock','Блокировка слоя'],['delete','Удалить слой'],null,['up','Переместить выше','Ctrl+]'],['down','Переместить ниже','Ctrl+['],['merge','Объединить с нижним','Ctrl+E'],['flatten','Свести видимые в один'],null,['mask','Добавить маску'],['maskApply','Применить маску'],['maskInv','Инвертировать маску'],['maskDrop','Удалить маску']],
'Выделение':[['all','Выделить всё','Ctrl+A'],['deselect','Снять выделение','Ctrl+D'],['inverse','Инвертировать','Ctrl+Shift+I'],['pixels','По прозрачности слоя'],['feather','Растушёвка…'],['cropSel','Обрезать по выделению']],
'Фильтры':[['effectList','Фильтры слоя…'],null,...['blur','sharp','mosaic','grain','vignette','edges','shadow'].map(k=>[k,fx[k][0]])],
'Вид':[['fit','Вписать','Ctrl+0'],['one','Масштаб 100%','Ctrl+1'],['plus','Увеличить','Ctrl++'],['minus','Уменьшить','Ctrl+−'],null,['grid','Сетка',"Ctrl+'"],['rulers','Линейки','Ctrl+R'],['focus','Скрыть панели','Tab']],
'Справка':[['help','Начало работы','F1'],['keys','Клавиши инструментов'],['about','О программе Luma'],['licenses','Лицензии компонентов']]
};
function closeMenu(){$('popup').hidden=true;all('#menus button').forEach(b=>b.classList.remove('lit'))}
function menu(name,x,y){
    if(drag||transform)return;
    closeMenu();let el=$('popup');el.innerHTML=menus[name].map(t=>t?`<button data-do="${t[0]}">${(['grid','rulers'].includes(t[0])&&(t[0]==='grid'?grid:rulers))?'✓ ':''}${t[1]}<kbd>${t[2]||''}</kbd></button>`:'<hr>').join('');
    el.hidden=false;el.style.left=clamp(x,4,innerWidth-el.offsetWidth-5)+'px';el.style.top=clamp(y,4,innerHeight-el.offsetHeight-5)+'px'
}
function help(type){
    let title='Luma   /   4.0.1',html='';
    if(type==='help'){title='Работа в Luma';html=`<p><b>Начало</b><br>Создайте холст через Ctrl+N или перетащите одно или несколько фото из Проводника на холст. Каждое станет отдельным слоем. Для отдельной вкладки бросьте файл на верхнюю полосу. Проекты Luma и PSD всегда открываются отдельно. При запуске открывается прозрачный холст 1920 × 1080.</p>
    <p><b>Слои</b><br>Перетаскивайте строки для изменения порядка. Глаз скрывает слой, замок защищает пиксели. Ctrl+J копирует слой или выделенный фрагмент. Маска показывает белые области. Кисть открывает пиксели, ластик скрывает.</p>
    <p><b>Инструменты</b><br>Удерживайте пробел для перемещения холста. Колесо меняет масштаб. Shift добавляет к выделению, Alt вычитает. Вместо краски для кисти можно выбрать размытие, резкость, осветление, затемнение или обесцвечивание. Для точного значения дважды щёлкните по числу у ползунка. Для штампа выберите источник через Alt + щелчок. X меняет цвета местами.</p>
    <p><b>Правки</b><br>Ctrl+T меняет размер и поворачивает слой. Подтвердите клавишей Enter. Цветокоррекция находится в меню «Изображение». Значок fx открывает настройки сохранённых фильтров. Обычные фильтры, рисование и трансформация текста превращают его в пиксели. Сохраните копию слоя перед обработкой.</p>
    <p><b>Сохранение</b><br>Ctrl+S сохраняет проект со слоями в формате .luma. Экспорт создаёт PNG, JPEG, WebP, BMP, TIFF или PSD. При несовместимых коррекциях экспорт PSD сводит изображение. Для сохранения всех настроек используйте .luma. История и выделение хранятся только до закрытия документа.</p>`}
    if(type==='keys'){title='Клавиши инструментов';html=tools.filter(Boolean).map(t=>field(t[2],'<kbd>'+t[3]+'</kbd>')).join('')}
    if(type==='about')html='<p>Фоторедактор для Windows x64. Все операции с изображениями выполняются на компьютере.</p><p>RGB, 8 бит на канал. До 32 Мп на холст, до 128 Мп суммарно по слоям. История хранит до 50 состояний в зависимости от размера проекта. Максимальный размер файла 240 МБ.</p><p>PSD поддерживает один уровень групп, обычный текст и часть коррекций. Оформление может отличаться. GIF открывается покадрово в отдельной вкладке. В режиме добавления как слой используется первый кадр.</p>';
    if(type==='licenses'){title='Лицензии';html='<textarea readonly style="height:55vh">'+esc(licenses)+'</textarea>'}
    dialog(title,html,()=>{},'Закрыть',()=>$('reject').hidden=true)
}
function maskOp(id){
    if(L().adjust&&id==='maskApply')return toast('Маска корректирующего слоя должна оставаться редактируемой');
    if(!L().adjust&&!editable()||L().adjust&&L().lock)return;
    if(id==='mask'){
        if(!L().mask){L().mask=d.sel?copy(d.sel):solid(d.w,d.h,'white');d.sel=null;editingMask=true;record('Добавление маски')}
        else selectLayer(d.a,!editingMask);
        return
    }
    if(!L().mask)return toast('У слоя нет маски');
    if(id==='maskInv')L().mask=alphaApply(solid(d.w,d.h,'white'),L().mask,'destination-out');
    else{if(id==='maskApply'){L().smart=null;bake(L());L().c=masked(L());L().text=null}L().mask=null;editingMask=false}
    record('Изменение маски')
}
function act(id){
    closeMenu();
    if(drag)return;
    if(transform&&!['okT','cancelT','fit','one','plus','minus'].includes(id))return toast('Завершите трансформацию • Enter или Esc');
    if(Object.hasOwn(fx,id))return effect(id);
    if(studioAction(id))return;
    switch(id){
        case 'new':case 'resize':case 'canvas':dimensions(id);break;
        case 'close':closeDoc(d);break;
        case 'quit':send('quit');break;
        case 'open':case 'import':send('open\t'+Number(id==='import'));break;
        case 'save':case 'saveas':save('luma',id==='saveas');break;
        case 'export':exportDialog();break;
        case 'undo':restore(d.idx-1);break;case 'redo':restore(d.idx+1);break;
        case 'pick':choose('pick');break;
        case 'fit':fit();break;case 'one':zoom(1);break;case 'minus':zoom(d.z/1.25);break;case 'plus':zoom(d.z*1.25);break;
        case 'focus':document.body.classList.toggle('focus');break;
        case 'rulers':rulers=!rulers;d.auto?fit():overlay();break;
        case 'grid':grid=!grid;overlay();break;
        case 'cw':case 'ccw':rotate(id==='cw'?1:-1);break;
        case 'flipX':case 'flipY':flip(id==='flipX');break;
        case 'transform':beginTransform();break;case 'okT':case 'cancelT':endTransform(id==='okT');break;
        case 'copy':case 'copyAll':case 'cut':clipboard(id==='copyAll',id==='cut');break;
        case 'paste':send('paste');break;
        case 'effectList':effectList();break;
        case 'eraseSel':eraseSelection();break;
        case 'fillFG':case 'fillBG':if(editable()){
            let c=solid(d.w,d.h,id==='fillFG'?fg:bg);if(d.sel)c=alphaApply(copy(C()),alphaApply(c,d.sel),'source-over');setPixels(c);record('Заливка цветом')
        }break;
        case 'add':add(layer('Слой '+(d.layers.length+1)));break;
        case 'dup':if(d.sel)add(layer(L().name+' • фрагмент',alphaApply(copy(masked(L())),d.sel)),'Копия выделения');else add({...L(),name:L().name+' • копия',lock:false},'Копия слоя');break;
        case 'rename':renameLayer();break;
        case 'delete':if(!L().lock){d.layers.splice(d.a,1);if(!d.layers.length)d.layers.push(layer('Слой 1'));d.a=Math.max(0,d.a-1);editingMask=false;record('Удаление слоя')}else toast('Слой заблокирован');break;
        case 'up':case 'down':moveLayer(d.a,d.a+(id==='up'?1:-1));break;
        case 'lock':L().lock=!L().lock;record('Блокировка');break;
        case 'editText':if(L().text)textDialog(null,L().text);else toast('Выберите текстовый слой');break;
        case 'mask':case 'maskApply':case 'maskDrop':case 'maskInv':maskOp(id);break;
        case 'merge':case 'flatten':merge(id==='flatten');break;
        case 'all':d.sel=solid(d.w,d.h,'white');record('Выделить всё');break;
        case 'inverse':if(d.sel)selectArea(alphaApply(solid(d.w,d.h,'white'),d.sel,'destination-out'));else act('all');break;
        case 'pixels':selectArea(copy(masked(L())));break;
        case 'deselect':if(d.sel){d.sel=null;record('Снять выделение')}break;
        case 'feather':if(d.sel)dialog('Растушёвка',sl('Радиус','feather',5,1,80,' px'),()=>selectArea(filtered(d.sel,'blur',[+$('feather').value])));else toast('Создайте выделение');break;
        case 'cropSel':crop(d.sel&&bounds(d.sel));break;
        case 'help':case 'about':case 'keys':case 'licenses':help(id);break
    }
}
const hotkeys={KeyN:'new',KeyO:'open',KeyS:'save',KeyW:'close',KeyZ:'undo',KeyY:'redo',KeyA:'all',KeyD:'deselect',KeyJ:'dup',KeyT:'transform',KeyE:'merge',KeyU:'light',KeyL:'levels',KeyM:'curves',KeyI:'invert',KeyC:'copy',KeyX:'cut',KeyV:'paste',Digit0:'fit',Digit1:'one',Minus:'minus',Equal:'plus',KeyR:'rulers',Quote:'grid',BracketLeft:'down',BracketRight:'up',Delete:'fillBG'};
window.onkeydown=e=>{
    let k=e.code;
    if(!$('shade').hidden){
        if(k==='Escape')$('reject').click();if(k==='Enter'&&!$('accept').hidden&&(e.target.tagName!=='TEXTAREA'||e.ctrlKey)&&e.target.tagName!=='BUTTON'){e.preventDefault();$('accept').click()}return
    }
    if(e.target.matches('input:not([type=range]),textarea')){if(k==='Escape'||k==='Enter')e.target.blur();return}
    if(k==='Escape'){closeMenu();if(drag)stopDrag();if(transform)endTransform(false);return}
    if(k==='Enter'&&transform){act('okT');return}
    if(k==='Space'){space=true;e.preventDefault();stage.style.cursor='grab';return}
    if(drag)return;
    if(studioKey(e))return;
    if(e.ctrlKey){
        let a=e.shiftKey?({KeyO:'import',KeyS:'saveas',KeyN:'add',KeyZ:'redo',KeyI:'inverse',KeyC:'copyAll'})[k]:e.altKey?({KeyS:'export',KeyI:'resize'})[k]:hotkeys[k];
        if(a){e.preventDefault();act(a)}return
    }
    if(k==='Tab'){e.preventDefault();act('focus');return}
    if(k==='F1'){e.preventDefault();act('help');return}
    if(k==='Delete')return act(e.altKey?'fillFG':'eraseSel');
    if(k==='KeyX')return swap();
    if(k==='KeyD'){bg='#ffffff';return setColor('#000000')}
    if(k.startsWith('Bracket')){prefs.diam=clamp(round(prefs.diam*(k==='BracketLeft'?.82:1.2))+(k==='BracketLeft'?-1:1),1,700);choose(tool)}
    let t=tools.find(t=>t&&'Key'+t[3]===k);if(t&&!e.altKey)choose(t[0])
};
window.onkeyup=e=>{if(e.code==='Space'){space=false;if(!transform&&!drag)choose(tool);else stage.style.cursor='move'}};
window.onblur=()=>{space=false;closeMenu()};
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#popup,#menus'))closeMenu()});
document.onclick=e=>{
    let b=e.target.closest('button');if(!b)return;
    if(b.dataset.do)act(b.dataset.do);if(b.dataset.tool)choose(b.dataset.tool)
};
function init(){
    all('[data-i]').forEach(b=>b.insertAdjacentHTML('afterbegin',ico(b.dataset.i)));
    for(let m of Object.keys(menus)){
        let b=document.createElement('button');b.textContent=m;
        function open(){let a=b.getBoundingClientRect();menu(m,a.left,a.bottom+4);b.classList.add('lit')}
        b.onclick=()=>b.classList.contains('lit')?closeMenu():open();b.onmouseenter=()=>{if(!$('popup').hidden)open()};$('menus').append(b)
    }
    $('tools').innerHTML=tools.map(t=>t?`<button data-tool="${t[0]}" title="${t[2]}  (${t[3]})">${ico(t[1])}</button>`:'<hr>').join('')+
    '<div id="inks"><button id="back" title="Фоновый цвет"></button><button id="fore" title="Основной цвет"></button><button id="swap" title="Поменять цвета (X)">'+ico('arrow-left-right')+'</button></div>';
    $('blend').innerHTML=options(blends,'source-over');
    $('layeractions').innerHTML=[['add','plus','Новый слой'],['dup','copy','Создать копию'],['mask','square-dot','Маска слоя'],['up','chevron-up','Выше'],['down','chevron-down','Ниже'],['merge','layers','Объединить с нижним'],['delete','trash-2','Удалить слой']].map(t=>btn(...t)).join('');
    $('layerMenu').onclick=e=>menu('Слой',e.clientX-240,e.clientY);
    for(let [first,second,fun] of [['colorTab','swatchTab',v=>{$('picker').hidden=v;$('swatches').hidden=!v}],['layersTab','historyTab',v=>{historyMode=v;drawLayers()}]]){
        for(let id of [first,second])$(id).onclick=()=>{$(first).classList.toggle('active',id===first);$(second).classList.toggle('active',id===second);fun(id===second)}
    }
    colors();choose('brush');emptyWorkspace();send('ready')
}

