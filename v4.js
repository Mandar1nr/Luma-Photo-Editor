function v4menus(){
    menus['Файл'].splice(4,0,['batch','Пакетная обработка…']);
    menus['Файл'].splice(-2,0,['backups','Восстановление проектов…'],['performance','Производительность…'],null);
    menus['Выделение'].unshift(['quickSelect','Умная кисть','A'],null);
    menus['Окно'].unshift(['brushStudio','Мастерская кистей…']);
    menus['Справка'].unshift(['guide4','Новое в Luma 4.0.1']);
}
function saveSettings(){
    if(!testing)send('settings4\t'+intervalSec+'\t'+Number(economy));
    backupLabel()
}
function performanceDialog(){
    dialog('Производительность',`<div id="economy"><label><input type="checkbox" id="eco" ${economy?'checked':''}> Экономить память</label>
        <p>В этом режиме история хранит до 16 отмен вместо 50. Умная кисть ищет границы на копии до 1100 пикселей по длинной стороне. Кэш PNG для автосохранения отключается.</p>
        <p>При открытии фото больше 12 Мп редактор предложит уменьшенную копию. Пакетная обработка уменьшает такие фото автоматически. Разрешение открытых документов сохраняется.</p></div>`,()=>{
        economy=$('eco').checked;saveSettings();toast(economy?'Экономия памяти включена':'Обычный режим')
    })
}
function guide4(){
    dialog('Luma 4.0.1',`<div id="guide4">
    <p><b>A · Умная кисть</b><br>Проведите внутри объекта. Уменьшите допуск для точной границы. Alt вычитает из выделения.</p>
    <p><b>B · Мастерская кистей</b><br>Кнопка «Кисти» над холстом открывает восемь образцов. Выберите реакцию на нажим и наклон пера.</p>
    <p><b>Фильтры и плагины</b><br>Нажмите fx у названия слоя для повторной настройки, отключения или перестановки эффектов. Сохраните проект в формате Luma 4.</p>
    <p><b>Файл → Пакетная обработка</b><br>Выберите фотографии, эффект, формат и размер. Дополнительно поддерживаются TGA, PPM, PGM и ICO.</p>
    <p><b>Восстановление</b><br>Первая копия создаётся примерно через 8 секунд после правки. Нажмите «Автокопии» внизу для выбора интервала. В меню «Файл» доступны копии и экономия памяти.</p></div>`,()=>{},'Закрыть',()=>$('reject').hidden=true)
}
function v4action(id){
    let actions={batch:batchDialog,quickSelect:()=>choose('quick'),brushStudio:brushDialog,performance:performanceDialog,backups:()=>recoveryDialog(),guide4};
    if(!Object.hasOwn(actions,id))return false;
    stopPlayback();actions[id]();return true
}
function v4ready(){
    $('xy').insertAdjacentHTML('afterend','<button data-do="backups" id="backupLabel"></button>');
    backupLabel();
    if(!testing){
        setInterval(()=>autoTick(),1500);
        document.addEventListener('visibilitychange',()=>{if(document.hidden)autoTick(true)});
        chrome.webview.addEventListener('message',e=>{
            let [k,period,eco]=e.data.split('\t');
            if(k==='settings4'){intervalSec=[15,30,60,180].includes(+period)?+period:30;economy=eco==='1';backupLabel()}
            if(k==='launch4')choose('quick')
        });
        recoveryDialog(true)
    }
}
