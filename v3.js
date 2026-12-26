const aiMenus=[['aiCut','Отделить объект…'],['aiBack','Заменить фон…'],['aiSel','Выделить объект…'],null,['eraseAI','Удалить объект в выделении'],['outpaint','Расширить изображение…'],['generate','Создать по описанию…']];
function v3menus(){
    let helpMenu=menus['Справка'];delete menus['Справка'];
    menus['ИИ']=aiMenus;
    menus['Студия']=[['labFile','Открыть RAW или TIFF…'],['labDoc','Цвет • RGB 16/32 и CMYK…'],['gpu','Цвет и резкость • GPU…'],null,['skin','Ретушь кожи…'],['hair','Уточнить волосы и маску…'],null,['frame-toggle','Шкала времени'],['frame-layer','Создать кадры из слоёв'],['frame-gif','Экспорт GIF…'],null,['vector','Свойства фигуры…'],['nodes','Редактировать узлы'],['svg','Экспорт фигур в SVG'],null,['plugins','Плагины LumaFX…'],['newHelp','Возможности 3.1']];
    menus['Справка']=[['newHelp','Новое в Luma 3.1'],...helpMenu];
    menus['Слой'].splice(2,0,['vector','Свойства фигуры…'],['nodes','Редактировать узлы'],['updateVector','Обновить фигуру из контура']);
    menus['Файл'].splice(2,0,['labFile','Открыть в проявке…']);
    menus['Фильтры'].push(['skin','Ретушь кожи…'],['hair','Уточнение маски…'],['plugins','Плагины…']);
    menus['Окно'].unshift(['frame-toggle','Шкала времени']);
}
function v3action(id){
    if(id.startsWith('frame-')){manageFrame(id.slice(6));return true}
    let actions={
        aiCut:()=>aiCut(),aiSel:()=>aiCut('select'),aiBack:()=>aiCut('color'),eraseAI:aiErase,outpaint:aiExpand,generate:generateText,
        gpu:gpuDialog,skin:()=>edgeRetouch(true),hair:()=>edgeRetouch(false),labFile:()=>send('pickAdvanced\tcolor'),labDoc:()=>openLab(encode(board),d.name),plugins:pluginDialog,
        vector:editVector,nodes:()=>changeNodes(false),updateVector:()=>changeNodes(true),makeVector:()=>newVector(d.path,true,prefs.fillStyle),
        svg:()=>saveOther('svg',svgBytes()),newHelp:()=>{
            dialog('Luma 3.1',`<p><b>Палец • K</b><br>Проведите кистью от объекта к фону. Чтобы сохранить контур на прозрачном слое, включите «Сохранить альфа-канал».</p><p><b>ИИ на компьютере</b><br>Меню «ИИ» отделяет объект на активном слое с помощью U²-Net. Для замены фона откройте второе фото во вкладке. Подправить результат можно на маске. Для удаления объекта выделите его лассо, затем нажмите «Удалить объект». LaMa работает на процессоре с областью 512 × 512. Расширение создаёт новый документ.</p>
            <p><b>Генерация</b><br>Для генерации по тексту нужна отдельно запущенная локальная Stable Diffusion WebUI с моделью и активным API на порту 7860.</p>
            <p><b>Студия</b><br>Открывайте оригинал в проявке для вывода TIFF без промежуточного преобразования в 8 бит. CMYK сохраняется по профилю RSWOP. Холст работает в RGB 8 бит. Экспорт в большую разрядность сам по себе не добавляет деталей.</p>
            <p><b>Векторы</b><br>U создаёт фигуры. Дважды щёлкните имя слоя, чтобы изменить цвет или обводку. Для правки узлов выберите «Слой → Редактировать узлы». Ctrl перемещает узел. Завершите кнопкой «Обновить фигуру». SVG содержит только геометрию видимых фигур.</p>
            <p><b>Анимация</b><br>Откройте «Студия → Шкала времени». Дублируйте кадр, изменяйте слои и длительность. Сохраните .luma для дальнейшей работы, GIF для просмотра. PSD и остальные форматы сохраняют текущий кадр.</p>
            <p><b>Плагины</b><br>В галерее LumaFX есть 30 эффектов. Перетаскивайте разделитель, чтобы сравнить результат с оригиналом. Свои файлы .lumafx можно перетащить в редактор до открытия галереи. Они доступны до выхода. Исполняемые плагины Adobe не поддерживаются.</p>`,()=>{},'Закрыть',()=>$('reject').hidden=true)
        }
    };
    if(!Object.hasOwn(actions,id))return false;
    try{actions[id]()}catch(e){toast(e.message)}return true
}
function v3ready(){
    let ai=all('#menus button').find(b=>b.textContent==='ИИ');ai.id='aiMenu';ai.insertAdjacentHTML('afterbegin',ico('sparkles'));
    $('rail').insertAdjacentHTML('beforeend','<hr>'+btn('frame-toggle','film','Шкала времени')+btn('labFile','aperture','Проявка')+btn('plugins','puzzle','Плагины'));
    $('stage').addEventListener('pointerdown',()=>{if(playback)stopPlayback()},true);
    window.addEventListener('keydown',e=>{if(e.code==='Escape')stopPlayback()});
    galleryInit()
}
