let dense=null;
const windowsMenu=[['workspace','Стандартная рабочая среда'],['workspacePhoto','Фотография'],['workspaceArt','Рисование'],null,['side','Панели справа'],['middle','Свойства и коррекция'],['colorPanel','Цвет и образцы'],['bar','Контекстная панель'],['columns','Один или два ряда инструментов'],null,...Object.entries(railItems).map(([k,v])=>['panel-'+k,v[1]]),['dock-channels','Каналы'],['dock-paths','Контуры'],['dock-layers','Слои']];
function workspace(type){
    document.body.classList.remove('focus','narrow');
    document.body.style.removeProperty('--dock');$('contextBar').removeAttribute('style');
    showBar=true;$('colorPanel').hidden=false;$('midPanel').hidden=false;$('midPanel').classList.remove('force');
    if(pane)openDrawer(null);
    midPage=type==='workspacePhoto'?'adjust':'property';setDock('layers');
    if(type==='workspacePhoto')openDrawer('histogram');
    if(type==='workspaceArt'){openDrawer('brushes');choose('brush');$('midPanel').hidden=true}
    dense=null;sizeNav();fit()
}
function sizeNav(){
    document.body.classList.toggle('doubleTools',dense??(innerHeight<800))
}
function studioAction(id){
    if(v4action(id)||v3action(id))return true;
    if(id.startsWith('align-')){arrange(id.slice(6));return true}
    if(id.startsWith('adj-')){adjust(id.slice(4));return true}
    if(id.startsWith('panel-')){openDrawer(id.slice(6));return true}
    if(id.startsWith('dock-')){setDock(id.slice(5));return true}
    if(id.startsWith('workspace')){workspace(id);return true}
    if(['resize','canvas','cw','ccw'].includes(id)&&(d.path.length||d.guides.length||d.layers.some(l=>l.smart||l.text||l.vector)||d.frames.length>1)){
        if(!confirm('Изменение холста затронет все кадры, растрирует фигуры, текст и смарт-слои, очистит контур и направляющие. Продолжить?'))return true
    }
    switch(id){
    case 'group':groupLayers();break;
    case 'ungroup':ungroup();break;
    case 'clipLayer':if(!d.a)return toast('Под этим слоем нет основы')||true;L().clipped=!L().clipped;record('Обтравочная маска');break;
    case 'smart':smartLayer();break;
    case 'restoreSmart':refreshSmart();break;
    case 'style':styleDialog();break;
    case 'shadowStyle':styleDialog({shadow:75});break;
    case 'strokeStyle':styleDialog({stroke:6});break;
    case 'glowStyle':styleDialog({glow:28});break;
    case 'editAdjustment':if(L().adjust)adjust(L().adjust.id,true);else toast('Выберите корректирующий слой');break;
    case 'newAdjustment':openDrawer('adjustments');break;
    case 'subject':case 'removeBG':removeMatte(id==='subject');break;
    case 'grow':case 'shrink':growSelection(id==='grow'?1:-1);break;
    case 'pen':case 'heal':case 'smudge':case 'warp':choose(id);break;
    case 'textTool':choose('text');break;
    case 'clearPath':case 'fillPath':case 'strokePath':case 'pathSelect':usePath(id);break;
    case 'guide':guideLine();break;
    case 'toggleGuides':showGuides=!showGuides;drawerContent();overlay();break;
    case 'clearGuides':d.guides=[];record('Очистка направляющих');break;
    case 'redMask':quickMask=!quickMask;overlay();toast(quickMask?'Красным показана область вне выделения':'Предпросмотр выделения выключен');break;
    case 'loadChannel':loadChannel();break;
    case 'columns':dense=!document.body.classList.contains('doubleTools');sizeNav();break;
    case 'side':document.body.classList.toggle('narrow');if(pane)openDrawer(null);break;
    case 'middle':$('midPanel').hidden=!$('midPanel').hidden;if(!$('midPanel').hidden)$('midPanel').classList.add('force');break;
    case 'colorPanel':$('colorPanel').hidden=!$('colorPanel').hidden;break;
    case 'bar':showBar=!showBar;contextBar();if(d.auto)fit();break;
    case 'resetColors':bg='#ffffff';setColor('#000000');break;
    case 'studioHelp':dialog('Новое в Luma 2.0',`<p><b>Рабочая среда</b><br>Меню «Окно» переключает панели и наборы инструментов. Правой кнопкой мыши нажмите на инструмент с треугольником для выбора варианта.</p>
        <p><b>Слои</b><br>Выберите имена строк с Ctrl или Shift и нажмите Ctrl+G. Перетащите строку на папку, чтобы добавить слой в группу. Ctrl+Alt+G ограничивает слой прозрачностью нижнего. Настраивайте коррекцию значком слева от её маски.</p>
        <p><b>Смарт-слои</b><br>Преобразуйте слой в смарт-слой перед Ctrl+T для сохранения исходных пикселей при повторном масштабировании. Рисование и прямые изменения пикселей растрируют его.</p>
        <p><b>Перо и ретушь</b><br>P — перо. Замкните фигуру щелчком по первой точке. J — кисть для мелких дефектов на однородной поверхности. F — пластика. Q — цветной просмотр выделения.</p>
        <p>Проекты 2.0 открываются в новой версии. Файлы Luma 1.1 также поддерживаются. Сохраняйте резервные копии исходных файлов.</p>`,()=>{},'Закрыть',()=>$('reject').hidden=true);break;
    default:return false
    }
    return true
}
function studioKey(e){
    let k=e.code,action;
    if(k.startsWith('Arrow')&&tool==='move'&&!transform&&e.target.tagName!=='SELECT'&&e.target.type!=='range'){
        e.preventDefault();let s=e.shiftKey?10:1;arrange('step',k==='ArrowLeft'?-s:k==='ArrowRight'?s:0,k==='ArrowUp'?-s:k==='ArrowDown'?s:0);return true
    }
    if(e.ctrlKey){
        if(k==='KeyG')action=e.altKey?'clipLayer':e.shiftKey?'ungroup':'group';
        if(k==='Semicolon')action='toggleGuides';
        if(k==='Enter'&&tool==='pen')action='pathSelect'
    }else if(!e.altKey){
        if(k==='KeyQ')action='redMask';
        if(k==='F7')action='dock-layers';
        if(k==='F6')action='colorPanel';
        if(k==='F8')action='panel-info';
        if(k==='KeyO'){prefs.paint='dodge';choose('brush');return true}
        if(k==='KeyB'){prefs.paint='normal';choose('brush');return true}
    }
    if(action){e.preventDefault();act(action);return true}return false
}
function extendMenus(){
    let last=menus['Справка'];delete menus['Справка'];
    menus['Слой'].splice(2,0,['newAdjustment','Новый корректирующий слой…'],['style','Стиль слоя…'],['smart','Смарт-слой / растрировать'],['restoreSmart','Вернуть исходный размер'],['clipLayer','Обтравочная маска','Ctrl+Alt+G'],['group','Сгруппировать…','Ctrl+G'],['ungroup','Разгруппировать','Ctrl+Shift+G'],null);
    menus['Выделение'].push(null,['subject','Выделить объект…'],['removeBG','Удалить фон…'],['grow','Расширить…'],['shrink','Сжать…'],['redMask','Наложение маски','Q']);
    menus['Фильтры'].push(null,['smudge','Палец','K'],['warp','Пластика','F'],['heal','Восстанавливающая кисть','J']);
    menus['Вид'].push(null,['guide','Новая направляющая…'],['toggleGuides','Направляющие','Ctrl+;'],['clearGuides','Удалить направляющие']);
    menus['Текст']=[['textTool','Горизонтальный текст','T'],['editText','Изменить текст…'],['panel-character','Символ'],['style','Стиль слоя…']];
    menus['Окно']=windowsMenu;menus['Справка']=[['studioHelp','Новое в Luma 2.0'],...last]
}
function setupStudio(){
    let nav=$('tools'),set=document.createElement('div');set.id='toolset';
    for(let b of all('nav [data-tool]')){
        set.append(b);let id=b.dataset.tool;
        if(['brush','rect','shape','gradient'].includes(id)){
            b.classList.add('alt');b.title+=' · правый щелчок — варианты';
            b.oncontextmenu=e=>toolPopup(e,id);
            let timer;b.onpointerdown=e=>{if(e.button===0)timer=setTimeout(()=>toolPopup(e,id),480)};b.onpointerup=b.onpointerleave=()=>clearTimeout(timer)
        }
    }
    let inks=$('inks');
    nav.innerHTML='<button data-do="columns" class="railHead" title="Один или два столбца">'+ico('chevrons-right')+'</button>';
    nav.append(set,inks);
    nav.insertAdjacentHTML('beforeend',btn('redMask','scan-eye','Предпросмотр маски (Q)'));
    $('layeractions').innerHTML=btn('clipLayer','corner-down-right','Создать обтравочную маску (Ctrl+Alt+G)')+'<button title="Стиль слоя" data-do="style"><b style="font:italic bold 16px Georgia">fx</b></button>'+btn('mask','square-dot','Добавить маску')+btn('newAdjustment','contrast','Корректирующий слой')+btn('group','folder','Создать группу (Ctrl+G)')+btn('add','square-plus','Создать слой')+btn('delete','trash-2','Удалить слой');
    let menusEl=$('menus');menusEl.insertBefore(Array.from(menusEl.children).find(b=>b.textContent==='Текст'),menusEl.children[4]);
    setupPanels();sizeNav();window.addEventListener('resize',sizeNav);
    $('options').addEventListener('contextmenu',e=>{e.preventDefault();if(tool==='brush')openDrawer('brushes')});
    choose('move');setColor('#53a9ff');update();fit()
}
extendMenus();v3menus();v4menus();initTimeline();init();setupStudio();v3ready();v4ready();
