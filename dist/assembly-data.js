const target = (id, label, position, size = [.38,.38]) => ({id,label,position,size});
const point = (id, label, x,y,z=.2) => target(id,label,[x,y,z]);
const task = (id,title,description,kind,targets,options={}) => ({id,title,description,kind,targets,tool:'hand',chapter:'Сборка',...options});
const screw = (id,title,targets,options={}) => task(id,title,'Выбери нужную отвёртку, нажми на винт и вращай её по часовой стрелке. Закрепи каждую точку.', 'screw',targets,{tool:'ph2',degrees:360,passes:1,...options});
const place = (id,title,description,item,t,options={})=>task(id,title,description,'place',[t],{item,...options});
const connect = (id,title,description,item,t,options={})=>task(id,title,description,'connect',[t],{item,chapter:'Подключение',...options});

export const TOOLS = Object.freeze({hand:{name:'Руки',short:'Сборка',icon:'hand'},ph2:{name:'Отвёртка PH2',short:'PH2',icon:'driver'},ph0:{name:'Отвёртка PH0',short:'PH0',icon:'driver'},paste:{name:'Термопаста',short:'Паста',icon:'paste'},pick:{name:'Пластиковый медиатор',short:'Медиатор',icon:'hand',service:true},wipe:{name:'Безворсовая салфетка',short:'Салфетка',icon:'hand',service:true}});
export const ITEMS = Object.freeze({
  board:{name:'Материнская плата',spec:'Плата + I/O + крепёж',icon:'board',category:'parts'},
  cpu:{name:'Процессор',spec:'LGA · ключ по треугольнику',icon:'cpu',category:'parts'},
  ram:{name:'Память DIMM',spec:'Комплект 2 × 8 ГБ',icon:'ram',category:'parts'},
  sodimm:{name:'Память SO-DIMM',spec:'Ноутбучная · 16 ГБ',icon:'ram',category:'parts'},
  ssd:{name:'SSD M.2 NVMe',spec:'2280 · 1 ТБ',icon:'ssd',category:'parts'},
  cooler:{name:'Система охлаждения',spec:'Радиатор + вентилятор',icon:'fan',category:'parts'},
  psu:{name:'Блок питания',spec:'Модульный ATX',icon:'psu',category:'parts'},
  gpu:{name:'Видеокарта',spec:'PCIe x16 · 8-pin',icon:'gpu',category:'parts'},
  panel:{name:'Панель корпуса',spec:'Закрывает сборку',icon:'case',category:'parts'},
  battery:{name:'Аккумулятор',spec:'Внутренний · 54 Вт·ч',icon:'battery',category:'parts'},
  wifi:{name:'Wi-Fi-модуль',spec:'M.2 2230 · две антенны',icon:'wifi',category:'parts'},
  fanCable:{name:'Кабель CPU_FAN',spec:'4-pin · питание вентилятора',icon:'cable',category:'cables'},
  atx:{name:'Питание ATX',spec:'24-pin · материнская плата',icon:'cable',category:'cables'},
  eps:{name:'Питание CPU',spec:'EPS 4+4-pin',icon:'cable',category:'cables'},
  pcie:{name:'Питание видеокарты',spec:'PCIe 6+2-pin',icon:'cable',category:'cables'},
  front:{name:'Кнопка корпуса',spec:'PWR_SW · front panel',icon:'cable',category:'cables'},
  usb:{name:'Передний USB',spec:'Ключевой разъём USB',icon:'cable',category:'cables'},
  audio:{name:'Переднее аудио',spec:'HD_AUDIO',icon:'cable',category:'cables'},
  caseFan:{name:'Корпусные вентиляторы',spec:'SYS_FAN · 4-pin',icon:'cable',category:'cables'},
  ac:{name:'Кабель питания',spec:'Подключается в конце',icon:'plug',category:'cables'},
  display:{name:'Шлейф дисплея',spec:'eDP · разъём с фиксатором',icon:'cable',category:'cables'},
  keyboard:{name:'Шлейф клавиатуры',spec:'ZIF · замок разъёма',icon:'cable',category:'cables'},
  touchpad:{name:'Шлейф тачпада',spec:'ZIF · узкий шлейф',icon:'cable',category:'cables'},
  speakers:{name:'Динамики',spec:'Внутренний разъём',icon:'cable',category:'cables'},
  antenna:{name:'Антенны Wi-Fi',spec:'MAIN + AUX',icon:'wifi',category:'cables'},
  batteryCable:{name:'Кабель аккумулятора',spec:'Подключается после шлейфов',icon:'cable',category:'cables'},
});

function desktop(compact=false){
  const chapter='Плата и компоненты', cool='Охлаждение', power='Питание и корпус';
  const mbScrews=[point('mb1','Винт платы 1',-1.44,1.74,-.165),point('mb2','Винт платы 2',.54,1.74,-.165),point('mb3','Винт платы 3',-1.44,-.66,-.165),point('mb4','Винт платы 4',.54,-.66,-.165)];
  if(!compact)mbScrews.push(point('mb5','Винт платы 5',-1.44,.54,-.165),point('mb6','Винт платы 6',.54,.54,-.165));
  const coolerScrews=[point('cool1','Винт охлаждения 1',-1.08,1.47,.62),point('cool2','Винт охлаждения 2',-.15,1.47,.62),point('cool3','Винт охлаждения 3',-.15,.55,.62),point('cool4','Винт охлаждения 4',-1.08,.55,.62)];
  const steps=[
    place('board','Установи материнскую плату','Совмести плату со стойками корпуса и панелью I/O. В этой конфигурации стойки и монтажная рамка кулера уже подготовлены.','board',target('board','Лоток материнской платы',[-.45,.55,-.12],[2.18,2.6]),{chapter}),
    screw('board-screws','Закрепи материнскую плату',mbScrews,{chapter,description:'Закрути все винты платы отвёрткой PH2. Стойки находятся только под монтажными отверстиями.'}),
    task('socket-open','Открой сокет процессора','Руками подними рычаг и прижимную рамку. Процессор устанавливается только в открытый сокет.','action',[point('lever','Рычаг сокета',-.99,1.01,.08)],{chapter}),
    place('cpu','Установи процессор','Совмести треугольный ключ процессора с меткой сокета. При необходимости поверни выбранную деталь кнопкой внизу списка.','cpu',target('cpu','Сокет процессора',[-.615,1.015,-.095],[.62,.62]),{chapter,orientation:true}),
    task('socket-close','Закрой рамку сокета','Опусти прижимную рамку и зафиксируй рычаг. Не переходи к охлаждению с открытым сокетом.','action',[point('lever','Рычаг сокета',-.99,1.01,.10)],{chapter}),
    task('ram-open','Открой защёлки памяти','Разведи защёлки двух учебных слотов DIMM. Проверь положение ключа на разъёмах.','action',[point('ram-lock','Защёлки DIMM',.34,1.68,.08)],{chapter}),
    place('ram1','Установи первый модуль памяти','Совмести вырез DIMM с ключом и нажми на первый слот. В реальной сборке порядок слотов указан в руководстве платы.','ram',target('ram1','Первый слот DIMM',[.255,1.015,.12],[.19,1.15]),{chapter}),
    place('ram2','Установи второй модуль памяти','Установи второй модуль комплекта в оставшийся учебный слот. Защёлки зафиксируются.','ram',target('ram2','Второй слот DIMM',[.435,1.015,.12],[.19,1.15]),{chapter}),
    place('ssd','Установи SSD M.2','Вставь накопитель в M.2 и опусти на стойку. Теперь его нужно закрепить отдельным винтом.','ssd',target('ssd','Разъём M.2',[-.585,.22,-.125],[.88,.28]),{chapter}),
    screw('ssd-screw','Зафиксируй SSD',[point('ssd1','Винт M.2',-.958,.22,-.108)],{tool:'ph0',chapter}),
    task('film','Сними плёнку с кулера','Сними защитную плёнку с основания выбранного учебного кулера. На нём нет нанесённой термопасты.','action',[point('film','Защитная плёнка',-.615,1.015,.18)],{chapter:cool}),
    task('paste','Нанеси термопасту','Выбери инструмент «Паста» и нажми на центр крышки процессора. Для этой сборки достаточно одной дозы.','paste',[point('paste','Центр процессора',-.615,1.015,-.084)],{tool:'paste',chapter:cool}),
    place('cooler','Установи охлаждение','Совмести радиатор с подготовленной рамкой и опусти его на процессор.','cooler',target('cooler','Площадка охлаждения',[-.615,1.015,.28],[1.05,1.05]),{chapter:cool}),
    screw('cooler-screws','Притяни кулер крест-накрест',coolerScrews,{order:[0,2,1,3],passes:2,degrees:180,chapter:cool,description:'Два прохода: 1 → 3 → 2 → 4. Сначала равномерно притяни крепёж, затем повтори порядок. Винты здесь пронумерованы для учебного крепления.'}),
    connect('fan-cable','Подключи CPU_FAN','Выбери кабель вентилятора и подключи его к CPU_FAN. Без него сборка не пройдёт первый запуск.','fanCable',point('fan-cable','CPU_FAN',.21,1.67,.15),{chapter:cool}),
    place('psu','Установи блок питания','Помести блок питания в нижний отсек корпуса. Сетевой кабель пока не подключён.','psu',target('psu','Отсек блока питания',[-.62,-1.68,.15],[1.95,.76]),{chapter:power}),
    screw('psu-screws','Закрепи блок питания',[point('psu1','Винт БП 1',-1.43,-1.35,.22),point('psu2','Винт БП 2',.18,-1.35,.22),point('psu3','Винт БП 3',-1.43,-2.01,.22),point('psu4','Винт БП 4',.18,-2.01,.22)],{chapter:power}),
  ];
  if(!compact)steps.push(
    task('gpu-open','Подготовь место видеокарты','Убери заглушки задних слотов и открой защёлку PCIe. В учебном корпусе заглушки безвинтовые.','action',[point('gpu-lock','Защёлка PCIe и заглушки',-1.37,-.65,.18)],{chapter:power}),
    place('gpu','Установи видеокарту','Совмести видеокарту с PCIe x16 и задними слотами корпуса.','gpu',target('gpu','Слот PCIe x16',[-.38,-.55,.24],[1.9,.42]),{chapter:power}),
    screw('gpu-screws','Закрепи видеокарту',[point('gpu1','Винт видеокарты 1',-1.43,-.46,.57),point('gpu2','Винт видеокарты 2',-1.43,-.81,.57)],{chapter:power}),
  );
  steps.push(
    connect('atx','Подключи питание платы','Выбери ATX 24-pin и совмести ключ разъёма. Не путай его с питанием процессора.','atx',point('atx','ATX 24-pin',.58,.63,-.055)),
    connect('eps','Подключи питание процессора','К разъёму CPU подключается EPS 4+4-pin. Кабель PCIe для видеокарты сюда не подходит.','eps',point('eps','EPS 8-pin',-.85,1.79,-.055)),
  );
  if(!compact)steps.push(connect('pcie','Подключи питание видеокарты','Для этой видеокарты нужен один PCIe 6+2-pin. Не подменяй его кабелем EPS.','pcie',point('pcie','Питание видеокарты',.53,-.58,.66)));
  steps.push(
    connect('front','Подключи кнопку корпуса','Подключи PWR_SW к отмеченной паре контактов front panel. Распиновка настоящей платы указана в её руководстве.','front',point('front','PWR_SW',-.19,-.72,-.055)),
    connect('usb','Подключи передний USB','Подключи кабель USB передней панели к ключевому разъёму.','usb',point('usb','Разъём USB',.51,-.38,-.055)),
    connect('audio','Подключи переднее аудио','Найди HD_AUDIO в нижней левой части платы и подключи кабель.','audio',point('audio','HD_AUDIO',-1.3,-.48,-.055)),
    connect('case-fan','Подключи вентиляторы корпуса','Подключи корпусные вентиляторы к SYS_FAN через установленный разветвитель.','caseFan',point('case-fan','SYS_FAN / разветвитель',1.3,.40,.28)),
    task('tidy','Уложи кабели','Собери кабели в канал, чтобы они не попадали в вентиляторы и не мешали закрыть корпус.','action',[point('tidy','Кабельный канал',.93,-1.69,.3)],{chapter:'Первый запуск'}),
    place('panel','Закрой корпус','Установи боковую панель на направляющие. Все внутренние компоненты и кабели уже на месте.','panel',target('panel','Боковая панель',[0,0,1.04],[2.8,3.9]),{chapter:'Первый запуск'}),
    screw('panel-screws','Закрепи боковую панель',[point('panel1','Винт панели 1',-1.62,2.08,1.045),point('panel2','Винт панели 2',1.62,-2.08,1.045)],{chapter:'Первый запуск'}),
    connect('ac','Подключи сетевой кабель','Внутренняя сборка завершена. Теперь подключи питание к блоку питания.','ac',point('ac','Сетевой разъём',-1.67,-1.73,.34),{chapter:'Первый запуск'}),
    task('psu-on','Включи блок питания','Переведи выключатель блока питания в положение I.','action',[point('psu-on','Выключатель БП',-1.67,-1.33,.34)],{chapter:'Первый запуск'}),
    task('boot','Первый запуск','Нажми кнопку питания корпуса. Тренажёр проверит завершённые операции и покажет учебный POST.','power',[point('boot','Кнопка питания',1.64,2.12,.78)],{chapter:'Первый запуск'}),
  );
  return steps;
}

function laptop(){
  const board='Плата и память',cool='Охлаждение',wire='Шлейфы и питание',finish='Первый запуск';
  return [
    place('board','Установи плату ноутбука','Дисплей и клавиатура уже находятся в основании. У этой учебной модели процессор распаян на плате и отдельно не устанавливается.','board',target('board','Лоток системной платы',[-.6,.45,.12],[2.5,1.5]),{chapter:board}),
    screw('board-screws','Закрепи системную плату',[point('mb1','Винт платы 1',-1.9,1.2,.18),point('mb2','Винт платы 2',.58,1.2,.18),point('mb3','Винт платы 3',-1.9,-.3,.18),point('mb4','Винт платы 4',.58,-.3,.18),point('mb5','Винт платы 5',-.66,1.2,.18)],{tool:'ph0',chapter:board}),
    place('ram1','Установи SO-DIMM','Совмести ключ ноутбучной памяти с разъёмом и опусти модуль под боковые фиксаторы.','sodimm',target('ram1','Слот SO-DIMM',[-.12,.02,.2],[1,.45]),{chapter:board}),
    place('ssd','Установи SSD ноутбука','Вставь накопитель M.2 в разъём и опусти на монтажную стойку.','ssd',target('ssd','Разъём M.2',[1.12,.25,.17],[1.1,.3]),{chapter:board}),
    screw('ssd-screw','Закрепи накопитель',[point('ssd1','Винт M.2',1.65,.25,.23)],{tool:'ph0',chapter:board}),
    task('film','Сними защитную плёнку','У учебного нового радиатора нет преднанесённого термоинтерфейса. Удали плёнку с контактной площадки.','action',[point('film','Контактная площадка',-.85,.6,.22)],{chapter:cool}),
    task('paste','Нанеси термопасту','Выбери «Паста» и нанеси учебную дозу на процессор системной платы.','paste',[point('paste','Кристалл CPU',-.85,.6,.25)],{tool:'paste',chapter:cool}),
    place('cooler','Установи модуль охлаждения','Совмести радиатор, тепловые трубки и вентиляторы с посадочными местами.','cooler',target('cooler','Модуль охлаждения',[-.1,.8,.3],[3.4,1.1]),{chapter:cool}),
    screw('cooler-screws','Закрепи радиатор по номерам',[point('cool1','Винт радиатора 1',-1.25,.95,.47),point('cool2','Винт радиатора 2',-.45,.25,.47),point('cool3','Винт радиатора 3',-.45,.95,.47),point('cool4','Винт радиатора 4',-1.25,.25,.47)],{tool:'ph0',passes:2,degrees:180,chapter:cool,description:'В этой модели отмечен порядок 1 → 2 → 3 → 4. Выполни два равномерных прохода; у реального ноутбука следуй нумерации из сервисного руководства.'}),
    connect('fan-cable','Подключи вентиляторы','Подключи общий кабель вентиляторов к системной плате.','fanCable',point('fan-cable','Разъём вентиляторов',-1.65,.30,.3),{chapter:wire}),
    connect('display','Подключи дисплей','Подключи eDP-шлейф дисплея и зафиксируй соединение. Аккумулятор ещё не подключён.','display',point('display','Разъём eDP',-.2,1.27,.22),{chapter:wire}),
    connect('keyboard','Подключи клавиатуру','Вставь шлейф в ZIF-разъём и закрой его фиксатор.','keyboard',point('keyboard','ZIF клавиатуры',-.73,-.37,.22),{chapter:wire}),
    connect('touchpad','Подключи тачпад','Подключи узкий шлейф тачпада и зафиксируй замок разъёма.','touchpad',point('touchpad','ZIF тачпада',.12,-.37,.22),{chapter:wire}),
    connect('speakers','Подключи динамики','Подключи кабель встроенных динамиков.','speakers',point('speakers','Разъём динамиков',-1.78,-.48,.22),{chapter:wire}),
    place('wifi','Установи Wi-Fi-модуль','Вставь короткую плату Wi-Fi в разъём M.2 2230.','wifi',target('wifi','Разъём Wi-Fi',[1.22,-.28,.2],[.55,.40]),{chapter:wire}),
    screw('wifi-screw','Закрепи Wi-Fi-модуль',[point('wifi1','Винт Wi-Fi',1.48,-.28,.26)],{tool:'ph0',chapter:wire}),
    task('antennas','Подключи две антенны','Выбери антенные кабели и подключи MAIN и AUX к отмеченным контактам.','connect',[point('main','Антенна MAIN',1.08,-.12,.3),point('aux','Антенна AUX',1.37,-.12,.3)],{item:'antenna',chapter:wire}),
    place('battery','Установи аккумулятор','Помести аккумулятор в нижний отсек. Его кабель пока остаётся отключённым.','battery',target('battery','Отсек аккумулятора',[0,-.99,.2],[3.7,.7]),{chapter:wire}),
    screw('battery-screws','Закрепи аккумулятор',[point('bat1','Винт АКБ 1',-1.7,-.75,.28),point('bat2','Винт АКБ 2',0,-1.3,.28),point('bat3','Винт АКБ 3',1.7,-.75,.28)],{tool:'ph0',chapter:wire}),
    connect('battery-cable','Подключи аккумулятор','Все внутренние шлейфы подключены и детали закреплены. Теперь подсоедини аккумулятор к плате.','batteryCable',point('battery-cable','Разъём аккумулятора',.67,-.55,.28),{chapter:wire}),
    place('panel','Установи нижнюю крышку','Совмести крышку с основанием и закрой защёлки по периметру.','panel',target('panel','Нижняя крышка',[0,0,.58],[4.1,2.8]),{chapter:finish}),
    screw('panel-screws','Закрути винты крышки',[point('lid1','Винт крышки 1',-2.1,1.32,.65),point('lid2','Винт крышки 2',-.7,1.32,.65),point('lid3','Винт крышки 3',.7,1.32,.65),point('lid4','Винт крышки 4',2.1,1.32,.65),point('lid5','Винт крышки 5',2.1,-1.32,.65),point('lid6','Винт крышки 6',.7,-1.32,.65),point('lid7','Винт крышки 7',-.7,-1.32,.65),point('lid8','Винт крышки 8',-2.1,-1.32,.65)],{tool:'ph0',chapter:finish}),
    connect('ac','Подключи адаптер питания','Подключи внешний адаптер к ноутбуку.','ac',point('ac','Разъём адаптера',2.24,.91,.30),{chapter:finish}),
    task('boot','Включи ноутбук','Нажми кнопку питания. Завершённая сборка пройдёт учебный POST.','power',[point('boot','Кнопка питания',2.05,1.36,.52)],{chapter:finish}),
  ];
}

const models={
  tower:{id:'tower',name:'Forge ATX',type:'Игровой системный блок',tag:'ATX / DISCRETE GPU',description:'Просторный корпус, отдельная видеокарта и полный комплект кабелей.',spec:'2 × 8 ГБ · NVMe 1 ТБ · БП 650 Вт',color:'#9ed75e',steps:desktop(),time:'15–20 минут',form:'tower',note:'Стойки платы, рамка кулера и корпусные вентиляторы уже установлены. Процессор LGA; кулер с четырьмя винтами.'},
  compact:{id:'compact',name:'Core mATX',type:'Компактный системный блок',tag:'mATX / INTEGRATED GPU',description:'Светлый компактный корпус и встроенная графика. Меньше деталей, тот же порядок работы.',spec:'2 × 8 ГБ · NVMe 1 ТБ · БП 450 Вт',color:'#d7d9d1',steps:desktop(true),time:'12–15 минут',form:'compact',note:'Учебная конфигурация со встроенной графикой: отдельная видеокарта и кабель PCIe не нужны. Стойки и вентиляторы подготовлены.'},
  laptop:{id:'laptop',name:'Nova 15',type:'Ноутбук с доступными модулями',tag:'15″ / SO-DIMM / M.2',description:'Шлейфы, тепловые трубки, аккумулятор и мелкий крепёж PH0.',spec:'SO-DIMM 16 ГБ · NVMe 1 ТБ · АКБ 54 Вт·ч',color:'#91b5db',steps:laptop(),time:'15–20 минут',form:'laptop',note:'Типовая учебная модель с распаянным процессором. Дисплей и клавиатура уже в основании. Геометрия и крепёж не копируют конкретную марку.'}
};

const serviceTitles = {
  boot: 'Выключи ноутбук', ac: 'Отсоедини адаптер питания',
  'panel-screws': 'Выкрути винты нижней крышки', panel: 'Сними нижнюю крышку',
  'battery-cable': 'Отсоедини аккумулятор', 'battery-screws': 'Освободи крепления аккумулятора',
  battery: 'Извлеки аккумулятор', antennas: 'Отсоедини антенны MAIN и AUX',
  'wifi-screw': 'Выкрути винт Wi-Fi', wifi: 'Извлеки модуль Wi-Fi',
  speakers: 'Отсоедини динамики', touchpad: 'Открой фиксатор и отсоедини тачпад',
  keyboard: 'Открой фиксатор и отсоедини клавиатуру', display: 'Отсоедини шлейф дисплея',
  'fan-cable': 'Отключи вентиляторы', 'cooler-screws': 'Ослабь крепления радиатора',
  cooler: 'Сними модуль охлаждения', paste: 'Удали старую термопасту',
  'ssd-screw': 'Выкрути винт накопителя', ssd: 'Извлеки SSD',
  ram1: 'Освободи защёлки и извлеки SO-DIMM', 'board-screws': 'Выкрути винты платы',
  board: 'Извлеки системную плату'
};
const nitroSteps = laptop();
function nitroStep(id){return nitroSteps.find(step=>step.id===id);}
// Normalized from Acer's lower case diagram (AN515-46/47, figure 1-2).
const coverHoles=[[-2.04,1.4],[0,1.47],[2.04,1.4],[-2.18,.28],[2.20,.26],
  [-2.21,-.52],[-2.20,-1.46],[-.71,-1.46],[.72,-1.46],[2.23,-1.46],[.15,.16]];
nitroStep('panel-screws').targets=coverHoles.map(([x,y],i)=>point('lid'+(i+1),i===10?'Центральный винт 11':'Винт крышки '+(i+1),x,y,.65));
nitroStep('battery-screws').targets = [point('bat1','Винт аккумулятора',0,-1.3,.28)];
nitroStep('board-screws').targets = nitroStep('board-screws').targets.slice(0,3);
const shieldPosition = nitroSteps.indexOf(nitroStep('ram1'))+1;
nitroSteps.splice(shieldPosition,0,
  task('shield','Установи экран памяти','Совмести металлический экран с модулем SO-DIMM.','action',[point('shield','Экран памяти',-.12,.02,.31)]),
  screw('shield-screw','Закрепи экран памяти',[point('shield1','Винт экрана',.47,.02,.32)],{tool:'ph0'})
);
serviceTitles.shield = 'Сними металлический экран памяти';
serviceTitles['shield-screw'] = 'Выкрути винт экрана памяти';
const removal = nitroSteps.filter(step => step.id !== 'film').reverse().map(step => {
  const screw = step.kind === 'screw';
  const lift = step.kind === 'place' || step.id === 'shield';
  return {
    ...step, lift, id: 'remove-' + step.id, removes: step.id, title: serviceTitles[step.id],
    description: screw ? 'Выбери отмеченный винт и вращай отвёртку против часовой стрелки.' : lift ? 'Зажми деталь в отмеченной области и перенеси в лоток «На стол». Отпускание вне лотка возвращает деталь в корпус.' : 'Коснись отмеченного места на модели, чтобы выполнить операцию.',
    chapter: 'Разборка', kind: screw ? 'screw' : 'action', item: null, tool: screw ? step.tool : ({panel:'pick', paste:'wipe'}[step.id] ?? 'hand'),
    order: screw ? step.targets.map((_, i) => i).reverse() : undefined
  };
});
models.service = {
  ...models.laptop, id: 'service', name: 'Acer Nitro 5', spec: 'AN515-46 · SO-DIMM · M.2', note: 'Учебная компоновка AN515-46. Крепёж крышки, аккумулятора и экрана памяти учтён по руководству Acer. Геометрия и маршрут упрощены.', tag: 'РАЗБОРКА И СБОРКА',
  description: 'Разбери собранный ноутбук, затем собери его и проверь запуск.',
  time: '30–40 минут', steps: [...removal, ...nitroSteps.filter(step => step.id !== 'film')]
};
export const MODELS = Object.freeze(models);

const desktopRemovalTitles={
  boot:'Заверши работу компьютера','psu-on':'Выключи блок питания',ac:'Отсоедини сетевой кабель',
  'panel-screws':'Выкрути винты боковой панели',panel:'Сними боковую панель',tidy:'Освободи кабели из держателей',
  'case-fan':'Отключи вентиляторы корпуса',audio:'Отсоедини HD_AUDIO',usb:'Отсоедини передний USB',
  front:'Отсоедини PWR_SW',pcie:'Отключи питание видеокарты',eps:'Отсоедини питание процессора',
  atx:'Отсоедини питание платы','gpu-screws':'Выкрути винты видеокарты',gpu:'Освободи защёлку PCIe и извлеки видеокарту',
  'psu-screws':'Выкрути винты блока питания',psu:'Извлеки блок питания','fan-cable':'Отсоедини CPU_FAN',
  ram2:'Открой защёлки и извлеки второй модуль DIMM',ram1:'Открой защёлки и извлеки первый модуль DIMM',
  'socket-close':'Открой прижимную рамку',cpu:'Извлеки процессор','socket-open':'Опусти пустую рамку'
};
export function scenarioModel(id,path){
  const model=MODELS[id];
  if(path!=='assembly'&&path!=='disassembly')return model;
  const steps=model.steps.filter(s=>!s.removes);
  if(path==='assembly')return {...model,steps};
  if(id==='service')return {...model,steps:model.steps.filter(s=>s.removes)};
  const titles=model.form==='laptop'?serviceTitles:{...serviceTitles,...desktopRemovalTitles};
  const reverse=steps.filter(s=>!['film','gpu-open','ram-open'].includes(s.id)).reverse().map(s=>{
    const screw=s.kind==='screw',lift=s.kind==='place';
    return {...s,id:'remove-'+s.id,removes:s.id,lift,item:null,tool:screw?s.tool:'hand',
      kind:screw?'screw':'action',chapter:'Разборка',title:titles[s.id],
      description:screw?'Выбери винт и вращай отвёртку против часовой стрелки.':lift?'Перенеси снятую деталь в лоток «На стол».':'Выбери отмеченную точку на модели.',
      order:screw?[...(s.order??s.targets.map((_,i)=>i))].reverse():undefined};
  });
  return {...model,steps:reverse};
}
