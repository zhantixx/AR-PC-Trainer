import {MODELS,ITEMS,TOOLS} from './assembly-data.js';
import {createAssembly} from './assembly-engine.js';
import {loadAR,startAR,stopScene} from './ar-session.js';
import './assembly-scene.js';
import {isDragStep} from './placement.js';
import {createPartDragging} from './part-dragging.js';
import {createInspectionState,inspectionPose,rotateInspection,panInspection,zoomInspection,wheelFactor,focusInspection} from './inspection-state.js';
import {bindTouchInspection,createInspectionControls} from './inspection-controls.js';

const $=s=>document.querySelector(s),host=$('#scene-host');
const sessions=new Map();
const exam=new URLSearchParams(location.search).has('exam');
document.body.classList.toggle('exam',exam);
const storagePrefix=exam?'pc-lab:exam:':'pc-lab:progress:';
const path=new URLSearchParams(location.search).get('route');
const dismantling=path==='disassembly';
const openSession=id=>createAssembly(id,undefined,path);
const progressKey=id=>storagePrefix+((dismantling||(path==='assembly'&&id==='service'))?path+':':'')+id;
let modelId='tower';
try {
  for(const id of Object.keys(MODELS)){
    const raw=localStorage.getItem(progressKey(id));
    if(!raw)continue;
    const session=openSession(id);
    try {if(session.restore(JSON.parse(raw)))sessions.set(id,session);} catch {}
  }
  const last=localStorage.getItem(storagePrefix+'last');
  if(sessions.has(last))modelId=last;
} catch {}
let training=sessions.get(modelId)??openSession(modelId);
sessions.set(modelId,training);
let pendingSave=null;
function saveProgress(){
  clearTimeout(pendingSave);pendingSave=null;
  try {
    localStorage.setItem(progressKey(modelId),JSON.stringify(training.snapshot()));
    localStorage.setItem(storagePrefix+'last',modelId);
  } catch {}
}
function scheduleSave(){
  if(pendingSave===null)pendingSave=setTimeout(saveProgress,250);
}
let category=training.step?.item?ITEMS[training.step.item].category:'parts',mode='demo',scene=null,unit=null,view=null,tracked=false,generation=0,cutaway=false,dialRotation=training.screwProgress*(training.step?.removes?-1:1),holdStart=null,holdFrame=null;
let partDragging=null;
let inspection=createInspectionState(),inspectionControls=null,followFocus=false,pendingFocus=false;
const svg=id=>`<svg aria-hidden="true"><use href="#i-${id}"/></svg>`;
const completedItem=id=>{const steps=MODELS[modelId].steps.filter(s=>s.item===id);return steps.length>0&&steps.every(s=>(training.step?.removes||dismantling) ? !training.completed.has('remove-'+s.id) : training.completed.has(s.id));};
function feedback(message,type=''){const el=$('#feedback');el.className=`feedback ${type}`;el.querySelector('p').textContent=message;el.querySelector('use').setAttribute('href',type==='success'?'#i-check':'#i-info');}
function renderInventory(){
  const ids=[...new Set(MODELS[modelId].steps.map(s=>s.item).filter(Boolean))].filter(id=>ITEMS[id].category===category);
  $('#inventory-count').textContent=String(ids.length).padStart(2,'0');
  $('#parts-tab').classList.toggle('active',category==='parts');$('#parts-tab').setAttribute('aria-pressed',String(category==='parts'));
  $('#cables-tab').classList.toggle('active',category==='cables');$('#cables-tab').setAttribute('aria-pressed',String(category==='cables'));
  $('#inventory-list').innerHTML=ids.map(id=>{const p=ITEMS[id],done=completedItem(id),selected=training.selected===id;return`<button class="item-card ${selected?'selected':''} ${done?'completed':''}" data-item="${id}" aria-pressed="${selected}" ${done?'disabled':''}><span class="item-icon">${svg(p.icon)}</span><span class="item-copy"><strong>${p.name}</strong><small>${p.spec}</small><span class="item-status ${done?'done':''}">${selected?'В руках':done?'Установлено':'На столе'}</span></span><span class="item-drag-grip" data-grip aria-hidden="true">⠿</span></button>`;}).join('');
  $('#selected-label').textContent=training.tool==='hand'?(training.selected?ITEMS[training.selected].name:'Руки свободны'):TOOLS[training.tool].name;
  $('#rotate-part').hidden=!training.selected||training.tool!=='hand'||training.step?.kind!=='place';
  $('#rotate-part span').textContent=`Повернуть 90° · ${training.rotation}°`;
}
const workTools = $('#work-tools');
workTools.open = !matchMedia('(max-width: 650px)').matches;
function renderTools(){
  $('#equipped-tool').textContent=TOOLS[training.tool].name;
  $('#tools').innerHTML=Object.entries(TOOLS).filter(([id])=>!TOOLS[id].service || training.model.id==='service').map(([id,t])=>`<button data-tool="${id}" class="${training.tool===id?'active':''}" aria-pressed="${training.tool===id}" title="${t.name}" aria-label="${t.name}">${id==='hand'?svg(t.icon):`<img class="tool-thumbnail" src="./assets/tool-${id}.png" alt="">`}${t.short}</button>`).join('');
}
$('#scenario').onchange=e=>{
  saveProgress();const url=new URL(location.href);url.searchParams.set('model',modelId);
  url.searchParams.set('route',e.target.value);location.assign(url);
};
function renderTask(){
  $('#scenario option[value=cycle]').hidden=modelId!=='service';
  $('#scenario').value=dismantling?'disassembly':modelId==='service'&&path!=='assembly'?'cycle':'assembly';
  $('#review-exam').hidden=!exam||!training.complete;
  $('#exam-mode').textContent=exam?'Вернуться к тренировке':'Экзамен';

  $('#previous-step').disabled=training.index===0;
  $('#previous-step').title=training.index ? training.model.steps[training.index-1].title : 'Начало маршрута';
  const s=training.step,n=training.model.steps.length,pct=Math.round(training.index/n*100);
  $('#step-counter').textContent=`${String(Math.min(training.index+1,n)).padStart(2,'0')} / ${n}`;
  $('#progress-percent').textContent=`${pct}%`;$('#progress-text').textContent=`${training.index} из ${n} этапов`;
  $('#progress-fill').style.width=pct+'%';$('.progress-track').setAttribute('aria-valuenow',pct);
  $('#task-chapter').textContent=s?s.chapter.toUpperCase():(dismantling?'РАЗБОРКА ЗАВЕРШЕНА':'СБОРКА ЗАВЕРШЕНА');$('#task-title').textContent=s?s.title:(dismantling?'Все детали сняты.':'Всё на своих местах.');
  $('#task-description').textContent=s?(isDragStep(s)?s.description.replace('и нажми на первый слот','и перенеси модуль в первый слот')+' Зажми деталь, совмести её с посадочным местом и отпусти.':s.description):dismantling?'Разборка завершена. Детали на столе.':'Компьютер прошёл учебный POST. Можно рассмотреть результат или выбрать другую конфигурацию.';
  $('#required-tool-name').textContent=s?TOOLS[s.tool].name:'Проверка пройдена';$('#required-icon use').setAttribute('href',s?'#i-'+TOOLS[s.tool].icon:'#i-check');
  const prepared=s&&training.tool===s.tool&&(!s.item||training.selected===s.item);
  $('#prepare-button').hidden=!s;$('#prepare-button').disabled=!!prepared;
  $('#prepare-button').textContent=!s?'Готово':prepared?(isDragStep(s)?'Деталь готова к переносу':'Инструмент готов'):s.item?'Взять: '+ITEMS[s.item].name:'Взять: '+TOOLS[s.tool].name;
  $('#mobile-step').textContent=training.complete?'ГОТОВО':`ЭТАП ${training.index+1} / ${n} · ${TOOLS[s.tool].name}`;
  $('#mobile-task-title').textContent=s?s.title:dismantling?'Разборка завершена':'Учебный POST пройден';
  $('#mobile-prepare').disabled=!!prepared||!s;$('#mobile-prepare').textContent=prepared?'Выбрано':'Взять';
  $('#hint-button').hidden=!s;
  const isScrew=s?.kind==='screw';$('#fastener-info').hidden=!isScrew;
  if(isScrew){$('#pass-label').textContent=`Проход ${training.pass} из ${s.passes}`;$('#screw-counter').textContent=`${training.fastenersDone} / ${training.fastenersTotal}`;$('#screw-pips').innerHTML=Array.from({length:training.fastenersTotal},(_,i)=>`<i class="${i<training.fastenersDone?'done':''}"></i>`).join('');}
  $('#targets-title').textContent=isScrew?'Точки крепления':isDragStep(s)?'Совмести деталь с разъёмом':'Точки на модели';
  $('#target-buttons').innerHTML=s?s.targets.map(t=>`<button data-target="${t.id}" class="${(!exam&&(!isScrew||t.id===training.expectedScrew))?'expected':''}" ${training.doneTargets.has(t.id)||isDragStep(s)?'disabled':''}>${training.doneTargets.has(t.id)?'✓ ':''}${t.label}</button>`).join(''):'';
  $('.target-controls small').textContent=isDragStep(s)?'Установка происходит при отпускании детали. Клавиатура: Enter на плашке детали, затем стрелки, R и Enter.':s?.lift?'Перетащи деталь в лоток. Для управления с клавиатуры выбери кнопку детали здесь.':'Можно нажать здесь или прямо на 3D-модели.';
  $('#route-total').textContent=n;
  if(exam){$('#mobile-step').textContent='Этап '+Math.min(n,training.index+1)+' / '+n;}
  $('#step-list').innerHTML=training.model.steps.map((step,i)=>`<li class="${training.completed.has(step.id)?'done':i===training.index?'current':''}">${step.title}${training.completed.has(step.id)?' ✓':''}</li>`).join('');
  $('#scene-label').textContent=training.complete?(dismantling?'Разборка завершена.':'POST пройден. Компьютер собран.'):isScrew?`Выбери винт · ${TOOLS[s.tool].name} · проход ${training.pass}`:s.title;
}
function renderDial(){
  const active=training.activeScrew,s=training.step;$('#driver-panel').hidden=!active;$('#viewer').classList.toggle('driving',!!active);
  if(!active)return;
  const target=s.targets.find(t=>t.id===active);$('#driver-title').textContent=target.label;$('#dial-size').textContent=training.tool==='ph0'?'0':'2';
  const progress=training.screwProgress;
  $('#driver-panel p').textContent=s.removes?'Вращай против часовой стрелки':'Вращай по часовой стрелке';
  $('#quarter-turn').textContent=s.removes?'−90°':'+90°';
  $('#driver-dial').setAttribute('aria-valuemax',s.degrees);$('#driver-dial').setAttribute('aria-valuenow',Math.round(progress));
  $('#driver-fill').style.width=progress/s.degrees*100+'%';$('#driver-degrees').textContent=`${Math.round(progress)}° / ${s.degrees}°`;
  $('#dial-handle').style.transform=`rotate(${dialRotation}deg)`;
}
let lifted=null;
function cancelLift(){
  if(!lifted)return;
  lifted.mesh.position.copy(lifted.origin);
  const {canvas,pointer}=lifted;
  lifted=null;
  if(canvas.hasPointerCapture(pointer))canvas.releasePointerCapture(pointer);
  $('#removal-tray').classList.remove('ready');
}
function bindRemoval(canvas){
  const tray=$('#removal-tray');
  function overTray(e){
    const r=tray.getBoundingClientRect();
    const point=view?.pointerToLocal(e.clientX,e.clientY,-.06);
    if(modelId==='service' && point && Math.abs(point[0])<=2.4 && Math.abs(point[1]+2.46)<=.74)return true;
    return e.clientX>=r.left && e.clientX<=r.right && e.clientY>=r.top && e.clientY<=r.bottom;
  }
  canvas.addEventListener('pointerdown',e=>{
    const step=training.step;
    if(e.pointerType==='touch' && !e.isPrimary){cancelLift();return;}
    if(!step?.lift || lifted || !e.isPrimary || e.button!==0 || (mode==='ar'&&!tracked))return;
    const target=step.targets[0], [x,y,z]=target.position;
    const point=view?.pointerToLocal(e.clientX,e.clientY,z);
    if(!point || Math.abs(point[0]-x)>target.size[0]/2 || Math.abs(point[1]-y)>target.size[1]/2)return;
    e.preventDefault();e.stopImmediatePropagation();
    if(training.tool!==step.tool){applyResult(training.use(target.id));return;}
    if(startMechanism(step,target.id,true))return;
    const board=view.board?.components['pc-board'];
    const mesh=view.groups[step.removes]??({board:view.board?.object3D,cpu:board?.parts.cpu,ssd:board?.parts.ssd,ram1:board?.parts.ram,ram2:view.ram2}[step.removes]);
    if(!mesh)return;
    canvas.setPointerCapture(e.pointerId);
    lifted={mesh,canvas,pointer:e.pointerId,point,origin:mesh.position.clone(),step,start:[e.clientX,e.clientY]};
  },true);
  canvas.addEventListener('pointermove',e=>{
    if(!lifted || lifted.pointer!==e.pointerId)return;
    const {point,mesh,origin}=lifted;
    const local=view.pointerToLocal(e.clientX,e.clientY,point[2]);
    if(local)mesh.position.set(origin.x+local[0]-point[0],origin.y+local[1]-point[1],origin.z+.12);
    tray.classList.toggle('ready',overTray(e));
  });
  canvas.addEventListener('pointerup',e=>{
    if(!lifted || lifted.pointer!==e.pointerId)return;
    const {step,start}=lifted;
    const success=step===training.step && overTray(e) && Math.hypot(e.clientX-start[0],e.clientY-start[1])>10;
    cancelLift();
    if(success)useTarget(step.targets[0].id);
    else feedback('Деталь вернулась в корпус. Отпусти её над лотком «На стол».');
  });
  for(const event of ['pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{
    if(lifted?.pointer===e.pointerId)cancelLift();
  });
}
window.addEventListener('blur',cancelLift);
window.addEventListener('keydown',e=>{if(e.key==='Escape')cancelLift();});
let openedMechanism=null;
let releasedStep=null;
function startMechanism(step,id,fromModel,finishDrop=null){
  const component=step?.removes??(finishDrop?step?.id:null);
  if(!step || modelId!=='service' || !['ram1','keyboard','touchpad'].includes(component) ||
     !step.targets.some(t=>t.id===id) || training.tool!==step.tool || releasedStep===step)return false;
  const memory=component==='ram1';
  const moves=finishDrop?(memory?['Опусти модуль до защёлкивания фиксаторов']:['Вдвинь шлейф до метки','Опусти замок ZIF']):memory?['Сдвинь левый фиксатор наружу','Сдвинь правый фиксатор наружу']:
    ['Подними замок ZIF','Вытяни шлейф из разъёма'];
  openedMechanism={step,id,fromModel,moves,index:0,memory,finishDrop};
  $('#mechanism-title').textContent=memory?'Фиксаторы SO-DIMM':'Шлейф и замок ZIF';
  setupSlider();$('#mechanism-dialog').showModal();return true;
}
function setupSlider(){
  const {moves,index,memory,finishDrop}=openedMechanism;
  const slider=$('#mechanism-slide');
  const vertical=finishDrop?(memory||index===1):(!memory&&index===0);
  slider.value=0;
  slider.dir=(!finishDrop && index===0)||(finishDrop&&!vertical)?'rtl':'ltr';
  slider.style.writingMode=vertical?'vertical-lr':'horizontal-tb';
  slider.classList.toggle('vertical',vertical);
  $('#mechanism-instruction').textContent=moves[index];slider.setAttribute('aria-label',moves[index]);
}
$('#mechanism-slide').addEventListener('change',e=>{
  if(!openedMechanism || Number(e.target.value)<95)return;
  const action=openedMechanism;
  if(++action.index<action.moves.length){setupSlider();return;}
  $('#mechanism-dialog').close();
  if(training.step!==action.step || (mode==='ar'&&!tracked))return;
  releasedStep=action.step;
  if(action.finishDrop)action.finishDrop();
  else if(action.fromModel && action.memory)feedback('Фиксаторы открыты. Перенеси память на стол.');
  else useTarget(action.id);
});
$('#mechanism-dialog').addEventListener('close',()=>{openedMechanism=null;});
$('#exam-mode').onclick=()=>{
  saveProgress();
  const url=new URL(location.href);
  if(exam)url.searchParams.delete('exam');else url.searchParams.set('exam','1');
  url.searchParams.set('model',modelId);location.assign(url);
};
const requestedModel=new URLSearchParams(location.search).get('model');
if(Object.hasOwn(MODELS,requestedModel)){
  modelId=requestedModel;training=sessions.get(modelId)??openSession(modelId);sessions.set(modelId,training);
  category=training.step?.item?ITEMS[training.step.item].category:'parts';
  dialRotation=training.screwProgress*(training.step?.removes?-1:1);
  const url=new URL(location.href);url.searchParams.delete('model');history.replaceState(null,'',url);
}
const expandButton=$('#expand-workshop');
function setImmersive(active){
  document.body.classList.toggle('immersive',active);
  expandButton.setAttribute('aria-pressed',String(active));
  expandButton.title=active?'Свернуть мастерскую':'На весь экран';
  expandButton.setAttribute('aria-label',expandButton.title);
}
expandButton.onclick=async()=>{
  if(document.body.classList.contains('immersive')){
    if(document.fullscreenElement)await document.exitFullscreen();
    setImmersive(false);return;
  }
  setImmersive(true);
  try{await document.documentElement.requestFullscreen();}catch{}
  $('#viewer').scrollIntoView({block:'start'});
};
document.addEventListener('fullscreenchange',()=>setImmersive(Boolean(document.fullscreenElement)));
function renderUI(){
  if(training.step!==releasedStep)releasedStep=null;

  cancelLift();
  $('#removal-tray').hidden=!training.step?.lift;
  $('#viewer').classList.toggle('lifting-step',!!training.step?.lift);
  renderInventory();renderTools();renderTask();renderDial();
  const source=$('#drag-source'),available=isDragStep(training.step)&&training.selected&&training.tool==='hand';source.hidden=!available;
  if(available){const p=ITEMS[training.selected];$('#drag-part-icon').innerHTML=svg(p.icon);$('#drag-part-name').textContent=p.name;source.setAttribute('aria-label',`Перенести ${p.name}. Enter — взять, стрелки — переместить, R — повернуть, Enter — отпустить.`);}
  $('#header-model-name').textContent=training.model.name;$('#viewer-model-name').textContent=training.model.name;$('#viewer-model-tag').textContent=training.model.tag;
  $('#header-model-icon use').setAttribute('href',training.model.form==='laptop'?'#i-laptop':'#i-case');
}
function sync(animateId=null){saveProgress();renderUI();view?.sync(training,animateId);}
function showSuccess(){
  const report=$('#exam-report');
  report.replaceChildren();
  if(exam){
    const title=document.createElement('h3');
    title.textContent=training.errors?'Разбор ошибок':'Экзамен пройден без ошибок';
    report.append(title);
    for(const [message,count] of training.snapshot().mistakes){
      const row=document.createElement('p');row.textContent=count+' × '+message;report.append(row);
    }
  }
  $('#success-dialog .post-log').hidden=dismantling;
  if(dismantling){
    $('#success-dialog .eyebrow').textContent='РАЗБОРКА ЗАВЕРШЕНА';
    $('#success-dialog h2').textContent='Все детали сняты';
  }
  $('#success-model').textContent=dismantling?training.model.name+' разобран.':`${training.model.name}: компоненты установлены, крепления и подключения завершены.`;
  $('#result-steps').textContent=training.index;$('#result-errors').textContent=training.errors;
  const sec=training.elapsed;$('#result-time').textContent=`${Math.floor(sec/60)}:${String(sec%60).padStart(2,'0')}`;$('#success-dialog').showModal();
}
$('#review-exam').onclick=showSuccess;
function applyResult(result){scheduleSave();
  if(result.type==='step-complete'){
    stopHold();const next=training.step;if(next?.item)category=ITEMS[next.item].category;
    sync(result.step);if(followFocus){if(result.complete)resetView();else requestFollowFocus();}feedback(`Готово. ${result.complete?'Все операции выполнены.':`Дальше: ${next.title.toLowerCase()}.`}`,'success');
    if(result.complete)showSuccess();return;
  }
  if(result.type==='screw-ready'){dialRotation=training.screwProgress*(training.step.removes?-1:1);sync();requestFollowFocus();feedback($('#driver-panel p').textContent);return;}
  if(result.type==='screw-complete'){stopHold();sync();requestFollowFocus();feedback(exam?'Винт обработан.':`Готово. Следующий винт: ${training.step.targets.find(t=>t.id===training.expectedScrew).label.toLowerCase()}.`,'success');return;}
  if(result.type==='target-complete'){sync();feedback('Подключено. Подключи оставшуюся точку.','success');return;}
  if(result.message)feedback(exam?'Действие не выполнено. Проверь свой выбор.':result.message,['wrong-tool','wrong-item','wrong-target','orientation','screw-order','misaligned','invalid-position'].includes(result.type)?'error':'');
}
function useTarget(id){if(mode==='ar'&&!tracked){feedback('Наведи камеру на карточку, чтобы увидеть место установки.');return;}if(startMechanism(training.step,id,false))return;applyResult(training.use(id));}
function turn(degrees){scheduleSave();
  if(mode==='ar'&&!tracked){stopHold();feedback('Верни карточку в кадр, чтобы продолжить работу отвёрткой.');return;}
  const before=training.screwProgress,required=training.step?.degrees??0;
  const direction=training.step?.removes?-1:1;const result=training.turn(degrees);
  if(['turn','screw-complete','step-complete'].includes(result.type)){
    const actual=Math.min(degrees,required-before);dialRotation+=direction*actual;view?.turnVisual(direction*actual);renderDial();
  }
  if(result.type!=='turn')applyResult(result);
}
function prepare(){if(exam)return;const s=training.step;if(!s)return;partDragging?.cancel();if(s.item){training.select(s.item);category=ITEMS[s.item].category;}training.setTool(s.tool);sync();feedback(s.kind==='screw'?'Отвёртка готова. Выбери отмеченный винт.':isDragStep(s)?'Зажми деталь на столе и перетащи её в корпус. Зелёная подсветка означает, что её можно отпустить.':s.lift?'Зажми деталь на модели и перенеси в лоток «На стол».':'Готово. Теперь нажми на отмеченное место модели.');}
function stopHold(){holdStart=null;if(holdFrame!==null)cancelAnimationFrame(holdFrame);holdFrame=null;}
function startHold(){if(!training.activeScrew)return;stopHold();holdStart=performance.now();let last=holdStart;const frame=time=>{if(holdStart===null)return;const dt=Math.min(50,time-last);last=time;turn(dt*.36);if(holdStart!==null)holdFrame=requestAnimationFrame(frame);};holdFrame=requestAnimationFrame(frame);}
$('#hold-turn').addEventListener('pointerdown',e=>{e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);startHold();});
for(const event of ['pointerup','pointercancel','lostpointercapture'])$('#hold-turn').addEventListener(event,stopHold);
$('#hold-turn').addEventListener('keydown',e=>{if(e.code==='Space'&&!e.repeat){e.preventDefault();startHold();}});$('#hold-turn').addEventListener('keyup',stopHold);$('#hold-turn').addEventListener('blur',stopHold);
$('#quarter-turn').addEventListener('click',()=>turn(90));
let drag=null;const dial=$('#driver-dial');
function pointerAngle(e){const r=dial.getBoundingClientRect();return Math.atan2(e.clientY-r.top-r.height/2,e.clientX-r.left-r.width/2)*180/Math.PI;}
dial.addEventListener('pointerdown',e=>{e.preventDefault();dial.setPointerCapture(e.pointerId);drag=pointerAngle(e);});
dial.addEventListener('pointermove',e=>{if(drag===null)return;const next=pointerAngle(e);let delta=next-drag;if(delta>180)delta-=360;if(delta< -180)delta+=360;drag=next;if(training.step?.removes)delta=-delta;if(delta>0)turn(delta);});
for(const event of ['pointerup','pointercancel','lostpointercapture'])dial.addEventListener(event,()=>{drag=null;flushFocus();});
dial.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowUp'){e.preventDefault();turn(90);}});
$('#close-driver').addEventListener('click',()=>{stopHold();training.cancelScrew();sync();});
$('#inventory-list').addEventListener('click',e=>{const button=e.target.closest('[data-item]');if(!button)return;stopHold();training.select(button.dataset.item);sync();feedback(`В руках: ${ITEMS[training.selected].name}.`);});
function equipTool(id){
  partDragging?.cancel();stopHold();training.setTool(id);
  if(matchMedia('(max-width: 650px)').matches)workTools.open=false;
  sync();feedback('В руках: '+TOOLS[id].name+'.');
}
$('#tools').addEventListener('click',e=>{const button=e.target.closest('[data-tool]');if(button)equipTool(button.dataset.tool);});
$('#target-buttons').addEventListener('click',e=>{const button=e.target.closest('[data-target]');if(button)useTarget(button.dataset.target);});
$('#parts-tab').addEventListener('click',()=>{category='parts';renderInventory();});$('#cables-tab').addEventListener('click',()=>{category='cables';renderInventory();});
$('#rotate-part').addEventListener('click',()=>{training.rotatePart();scheduleSave();renderInventory();feedback(`Поворот детали: ${training.rotation}°. Совмести ключ и направление разъёма.`);});
$('#prepare-button').addEventListener('click',prepare);
$('#mobile-prepare').addEventListener('click',prepare);
$('#hint-button').addEventListener('click',()=>{const s=training.step;if(!s)return;view?.hint();const t=s.targets.find(t=>t.id===training.expectedScrew)??s.targets[0];feedback(`Ищи: ${t.label}. ${s.kind==='screw'?`Инструмент ${TOOLS[s.tool].name}; ${s.degrees}° на точку в этом проходе.`:s.item?`Сначала выбери «${ITEMS[s.item].name}».`:`Выбери «${TOOLS[s.tool].name}».`}`);});
function closeDialogs(){document.querySelectorAll('dialog[open]').forEach(d=>d.close());}
document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()));
document.querySelectorAll('dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target!==d)return;const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}));
function openModels(){partDragging?.cancel();closeDialogs();$('#model-grid').innerHTML=Object.values(MODELS).map(m=>{const t=sessions.get(m.id);return`<button class="model-card ${m.id===modelId?'active':''}" data-model="${m.id}"><span class="model-card-art ${m.form}">${svg(m.form==='laptop'?'laptop':'case')}</span><span class="eyebrow">${m.tag}</span><strong>${m.name}</strong><p>${m.description}</p><small>${m.spec}<br>Этапы: ${m.steps.length} · ${m.time}</small><span class="model-card-action"><span>${m.id===modelId?'Текущая модель':t?.index?'Продолжить сборку':'Выбрать модель'}</span><span>${t?Math.round(t.index/m.steps.length*100):0}%</span></span></button>`;}).join('');$('#model-dialog').showModal();}
$('#model-button').addEventListener('click',openModels);$('#next-model').addEventListener('click',openModels);
$('#model-grid').addEventListener('click',e=>{const button=e.target.closest('[data-model]');if(!button)return;const id=button.dataset.model;closeDialogs();if(id===modelId)return;stopHold();saveProgress();modelId=id;if(!sessions.has(id))sessions.set(id,openSession(id));training=sessions.get(id);dialRotation=training.screwProgress*(training.step?.removes?-1:1);saveProgress();category=training.step?.item?ITEMS[training.step.item].category:'parts';renderUI();buildScene(mode);feedback(`Конфигурация ${training.model.name}. ${training.model.note}`);});
$('#previous-step').addEventListener('click',()=>{
  partDragging?.cancel();cancelLift();stopHold();drag=null;
  if(!training.previousStep())return;
  dialRotation=0;
  category=training.step.item ? ITEMS[training.step.item].category : 'parts';
  sync();
  requestFollowFocus();
  feedback('Повтори этап «'+training.step.title+'».');
});
$('#reset-button').addEventListener('click',()=>{if(!confirm('Начать сценарий '+training.model.name+' заново? Его сохранённый прогресс будет сброшен.'))return;partDragging?.cancel();stopHold();training.reset();category='parts';closeDialogs();sync();feedback(training.step.title);});
$('#help-button').addEventListener('click',()=>$('#help-dialog').showModal());
$('#model-note-button').addEventListener('click',()=>{$('#note-title').textContent=training.model.name;$('#note-copy').textContent=training.model.note;$('#note-dialog').showModal();});
function marker(){closeDialogs();$('#marker-dialog').showModal();}
for(const id of ['marker-button','help-marker','scan-marker-link'])$('#'+id).addEventListener('click',marker);
function modeUI(){const pin=$('#pin-ar');pin.hidden=mode!=='ar';pin.disabled=true;pin.textContent='Закрепить';pin.setAttribute('aria-pressed','false');pin.onclick=null;document.body.classList.toggle('ar-active',mode==='ar');$('#demo-mode').classList.toggle('active',mode==='demo');$('#ar-mode').classList.toggle('active',mode==='ar');$('#demo-mode').setAttribute('aria-pressed',mode==='demo');$('#ar-mode').setAttribute('aria-pressed',mode==='ar');$('.viewer-actions').hidden=mode==='ar';$('#scan-message').hidden=mode!=='ar';$('#tracking-status').textContent=mode==='ar'?'ПОДГОТОВКА КАМЕРЫ':'ИНТЕРАКТИВНАЯ МОДЕЛЬ';}
function cleanup(){cancelLift();partDragging?.cancel();stopHold();inspectionControls?.destroy();inspectionControls=null;stopScene(scene);scene=null;unit=null;view=null;host.querySelectorAll('video').forEach(v=>{v.srcObject?.getTracks().forEach(t=>t.stop());v.remove();});}
async function failCamera(message,token){if(token!==generation)return;await buildScene('demo');feedback(message,'error');}
function defaultZoom(){
  const aspect=host.clientWidth/Math.max(1,host.clientHeight);
  const halfWidth=modelId==='service'?4.4:5.55;
  return Math.max(modelId==='service'?10:12,halfWidth/(Math.max(.35,aspect)*Math.tan(Math.PI/9))+1.5);
}
function homeInspection(){
  const laptop=training.model.form==='laptop';
  return createInspectionState({distance:defaultZoom(),pitch:laptop?-26:22,yaw:laptop?-9:-12,roll:0,baseY:laptop?.4:1.10});
}
function inspectionEnabled(){return !lifted&&mode==='demo'&&!!unit&&!partDragging?.active&&drag===null&&holdStart===null;}
function updatePose(){
  if(!unit||mode!=='demo')return;
  unit.setAttribute('position',inspectionPose(inspection).join(' '));unit.setAttribute('rotation',`${inspection.pitch} ${inspection.yaw} ${inspection.roll}`);
  scene?.querySelector('a-camera')?.setAttribute('position',`0 0 ${inspection.distance}`);
  const multiplier=inspection.home.distance/inspection.distance;$('#zoom-level').textContent=`×${multiplier.toFixed(1)}`;$('#zoom-level').setAttribute('aria-label',`Масштаб ${Math.round(multiplier*100)} процентов`);
  $('#focus-step').classList.toggle('active',followFocus);$('#focus-step').setAttribute('aria-pressed',followFocus);
}
function resetView(){if(mode!=='demo')return;inspectionControls?.cancel();followFocus=false;pendingFocus=false;inspection=homeInspection();updatePose();}
function requestFollowFocus(){if(followFocus){pendingFocus=true;flushFocus();}}
function flushFocus(){if(pendingFocus&&inspectionEnabled()){pendingFocus=false;focusCurrent();}}
function focusCurrent(){
  if(exam)return;
  if(!inspectionEnabled())return;
  const s=training.step;if(!s){resetView();return;}
  const id=training.activeScrew??training.expectedScrew,target=s.targets.find(t=>t.id===id)??s.targets.find(t=>!training.doneTargets.has(t.id))??s.targets[0];
  if(!target)return;
  pendingFocus=false;followFocus=true;inspection=focusInspection(inspection,target.position,target.size,host.clientWidth/host.clientHeight,host.clientWidth<450);updatePose();
}
function zoomView(delta,deltaMode=0,x,y){
  if(!inspectionEnabled())return;
  followFocus=false;pendingFocus=false;
  const s=training.step,target=s?.targets.find(t=>t.id===training.activeScrew)??s?.targets[0];
  const anchor=Number.isFinite(x)&&Number.isFinite(y)?view?.pointerToLocal(x,y,target?.position[2]??0):null;
  inspection=zoomInspection(inspection,wheelFactor(delta,deltaMode,host.clientHeight),anchor);updatePose();
}
AFRAME.registerComponent('workshop-ar-pose',{tick(){this.el.capturePose?.();}});
async function buildScene(nextMode){
  const token=++generation;cleanup();mode=nextMode;tracked=false;modeUI();$('#render-error').hidden=true;
  if(mode==='ar'){
    if(!isSecureContext||!navigator.mediaDevices?.getUserMedia){await failCamera('Для AR нужна HTTPS-ссылка и разрешение камеры. В 3D можно продолжить без камеры.',token);return;}
    try{await loadAR();}catch{await failCamera('Не удалось загрузить AR. Продолжи в 3D.',token);return;}
    if(token!==generation)return;
  }
  const current=document.createElement('a-scene');scene=current;inspection=homeInspection();followFocus=false;pendingFocus=false;
  current.setAttribute('embedded','');current.setAttribute('renderer','antialias: true; alpha: true; colorManagement: true; precision: medium');
  for(const attr of ['vr-mode-ui','xr-mode-ui','device-orientation-permission-ui','loading-screen'])current.setAttribute(attr,'enabled: false');
  current.setAttribute('cursor','rayOrigin: mouse; fuse: false');current.setAttribute('raycaster','objects: .assembly-hit; interval: 30');
  if(mode==='ar')current.setAttribute('mindar-image','imageTargetSrc: ./assets/marker.mind; autoStart: false; uiLoading: no; uiScanning: no; uiError: no; maxTrack: 1; filterMinCF: 0.001; filterBeta: 10; warmupTolerance: 4; missTolerance: 12');
  current.innerHTML=`<a-entity light="type: ambient; color: #d5dce8; intensity: .55"></a-entity><a-entity light="type: directional; color: #fff6ec; intensity: 2.0" position="-3 4 7"></a-entity><a-entity light="type: directional; color: #cadcf0; intensity: .65" position="4 -1 4"></a-entity><a-camera position="${mode==='ar'?'0 0 0':`0 0 ${inspection.distance}`}" fov="40" near=".01" far="100" look-controls="enabled: false" wasd-controls="enabled: false"></a-camera>`;
  let parent=current;
  if(mode==='ar'){
    const anchor=document.createElement('a-entity');anchor.setAttribute('mindar-image-target','targetIndex: 0');
    current.append(anchor);
    // MindAR hides its anchor on loss. Keep a sibling with the last rendered pose.
    const mount=document.createElement('a-entity');
    mount.setAttribute('workshop-ar-pose','');
    mount.object3D.visible=false;
    mount.object3D.matrixAutoUpdate=false;
    const pin=$('#pin-ar');
    let pinned=false;
    function updateTrackingLabel(){
      $('#tracking-status').textContent=pinned?'ЗАКРЕПЛЕНО НА ЭКРАНЕ':anchor.object3D.visible?'КАРТОЧКА НАЙДЕНА':'ПОЗИЦИЯ СОХРАНЕНА';
    }
    mount.capturePose=()=>{
      if(pinned || !anchor.object3D.visible || token!==generation)return;
      mount.object3D.matrix.copy(anchor.object3D.matrix);
      mount.object3D.matrixWorldNeedsUpdate=true;
      mount.object3D.visible=true;
      if(!tracked){
        tracked=true;pin.disabled=false;$('#scan-message').hidden=true;
        updateTrackingLabel();
      }
    };
    anchor.addEventListener('targetFound',()=>queueMicrotask(()=>{if(token===generation)updateTrackingLabel();}));
    anchor.addEventListener('targetLost',()=>queueMicrotask(()=>{if(tracked&&token===generation)updateTrackingLabel();}));
    pin.onclick=()=>{
      pinned=!pinned;
      pin.textContent=pinned?'Открепить':'Закрепить';
      pin.setAttribute('aria-pressed',String(pinned));
      updateTrackingLabel();
    };
    current.append(mount);parent=mount;
  }
  unit=document.createElement('a-entity');unit.id='assembly-model';unit.setAttribute('assembly-view',`model: ${modelId}; workshop: ${mode==='demo'}`);if(mode==='ar'){
    unit.setAttribute('scale','.20 .20 .20');
    if(training.model.form!=='laptop'){
      unit.setAttribute('rotation','90 0 0');
      unit.setAttribute('position',training.model.form==='compact'?'0 0 .47':'0 0 .51');
    }
  }parent.append(unit);
  current.addEventListener('assembly-ready',e=>{if(token!==generation)return;view=e.detail.view;view.setCutaway(cutaway);view.sync(training);updatePose();});
  let suppressCursorUntil=0;
  current.addEventListener('assembly-use',e=>{
    if(performance.now()>=suppressCursorUntil&&!training.step?.lift)useTarget(e.detail.id);
  });
  current.addEventListener('renderstart',()=>{
    if(token!==generation)return;
    const canvas=current.canvas;
    let tap=null,toolPress=null;
    if(mode==='demo'){
      canvas.addEventListener('pointerdown',e=>{
        toolPress=null;
        if(e.pointerType==='mouse')suppressCursorUntil=0;
        if(!e.isPrimary||e.button!==0||!training.step)return;
        const id=view?.tableToolAt(e.clientX,e.clientY);
        if(!id)return;
        tap=null;toolPress={id,pointer:e.pointerId,x:e.clientX,y:e.clientY};
        suppressCursorUntil=performance.now()+700;e.stopImmediatePropagation();
        canvas.setPointerCapture(e.pointerId);
      },true);
      canvas.addEventListener('pointerup',e=>{
        if(toolPress?.pointer!==e.pointerId)return;
        const press=toolPress;toolPress=null;suppressCursorUntil=performance.now()+500;
        e.stopImmediatePropagation();
        if(Math.hypot(e.clientX-press.x,e.clientY-press.y)<12)equipTool(training.tool===press.id?'hand':press.id);
      },true);
      canvas.addEventListener('pointercancel',()=>{toolPress=null;},true);
    }
    canvas.addEventListener('pointerdown',e=>{
      if(e.pointerType!=='touch')return;
      suppressCursorUntil=Infinity;
      tap=e.isPrimary?{id:e.pointerId,x:e.clientX,y:e.clientY,step:training.step}:null;
    },true);
    canvas.addEventListener('pointermove',e=>{
      if(tap?.id===e.pointerId&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>12)tap=null;
    },true);
    canvas.addEventListener('pointercancel',e=>{
      if(e.pointerType==='touch'){tap=null;suppressCursorUntil=performance.now()+600;}
    },true);
    canvas.addEventListener('pointerup',e=>{
      if(e.pointerType!=='touch')return;
      suppressCursorUntil=performance.now()+600;
      const start=tap;tap=null;
      if(start?.id!==e.pointerId||!training.step||start.step!==training.step||training.step.lift||
        (mode==='ar'&&!tracked)||Math.hypot(e.clientX-start.x,e.clientY-start.y)>12)return;
      const id=view?.touchTarget(e.clientX,e.clientY);
      if(id)useTarget(id);
    },true);
    if(mode==='demo')canvas.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0||!isDragStep(training.step))return;
      const item=view?.tableItemAt(e.clientX,e.clientY);
      if(item&&partDragging.begin(item,e)){tap=null;e.stopImmediatePropagation();}
    },true);
    view?.studio();bindRemoval(current.canvas);
    if(mode==='demo'){
      current.canvas.setAttribute('tabindex','0');current.canvas.setAttribute('aria-label','Осмотр компьютера. Мышью — вращение, колесом — масштаб, правой кнопкой — сдвиг. Стрелки — вращение, Shift и стрелки — сдвиг, F — фокус этапа, Home — общий вид.');
      inspectionControls=createInspectionControls({canvas:current.canvas,scene:current,enabled:inspectionEnabled,
        rotate(dx,dy){followFocus=false;pendingFocus=false;inspection=rotateInspection(inspection,dx,dy);updatePose();},
        pan(dx,dy){followFocus=false;pendingFocus=false;inspection=panInspection(inspection,dx,dy,host.clientHeight);updatePose();},
        zoom:zoomView,focus:focusCurrent,reset:resetView,changed(active){$('#viewer').classList.toggle('inspecting',active);}
      });
    }
    if(mode==='ar'){
      const controller=new AbortController();
      let ignoreTapUntil=0;
      bindTouchInspection({canvas:current.canvas,signal:controller.signal,
        enabled:()=>tracked&&!lifted&&!partDragging?.active,
        rotate(dx,dy){
          const rotation=unit.getAttribute('rotation');
          const base=training.model.form==='laptop'?0:90;
          unit.setAttribute('rotation',{x:Math.max(base-65,Math.min(base+65,rotation.x+dy*.33)),y:rotation.y,z:rotation.z-dx*.35});
        },
        zoom(delta){
          const scale=Math.max(.09,Math.min(.52,unit.object3D.scale.x*Math.exp(-delta*.0012)));
          unit.setAttribute('scale',{x:scale,y:scale,z:scale});
          if(training.model.form!=='laptop')unit.setAttribute('position','z',scale*(training.model.form==='compact'?2.35:2.55));
        },
        changed(active){if(active)ignoreTapUntil=Infinity;},
        onEnd(){ignoreTapUntil=performance.now()+450;}
      });
      current.addEventListener('click',e=>{if(performance.now()<ignoreTapUntil)e.stopImmediatePropagation();},{capture:true,signal:controller.signal});
      inspectionControls={cancel(){},destroy(){controller.abort();}};
    }
    current.canvas.addEventListener('pointerdown',e=>{const c=current.components.cursor;if(!c)return;c.canvasBounds=current.canvas.getBoundingClientRect();c.onMouseMove(e);current.components.raycaster.checkIntersections();});
    current.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();$('#render-error').hidden=false;});
    if(mode==='ar')startAR(current,host,{valid:()=>token===generation,ready:()=>{$('#tracking-status').textContent='ПОИСК КАРТОЧКИ';feedback('Камера готова. Положи карточку на стол. Наведи камеру со стороны нижнего края под углом.');},failed:m=>failCamera(m,token)});
  },{once:true});
  host.append(current);updatePose();
}
$('#demo-mode').addEventListener('click',()=>{if(mode!=='demo')buildScene('demo');});$('#ar-mode').addEventListener('click',()=>{if(mode!=='ar')buildScene('ar');});
$('#cutaway-button').addEventListener('click',()=>{cutaway=!cutaway;view?.setCutaway(cutaway);$('#cutaway-button').classList.toggle('active',cutaway);$('#cutaway-button').setAttribute('aria-pressed',cutaway);});
$('#rotate-view').addEventListener('click',()=>{if(inspectionEnabled()){followFocus=false;pendingFocus=false;inspection=rotateInspection(inspection,57.15,0);updatePose();}});
$('#zoom-in').addEventListener('click',()=>zoomView(-150));$('#zoom-out').addEventListener('click',()=>zoomView(150));$('#view-reset').addEventListener('click',resetView);
$('#focus-step').addEventListener('click',focusCurrent);$('#focus-screw').addEventListener('click',focusCurrent);
$('#retry-render').addEventListener('click',()=>buildScene('demo'));
let narrow=host.clientWidth<450;new ResizeObserver(()=>{const next=host.clientWidth<450;if(next!==narrow){narrow=next;if(!partDragging?.active)resetView();}}).observe(host);
window.addEventListener('pagehide',()=>{saveProgress();cleanup();});window.addEventListener('pageshow',e=>{if(e.persisted&&!scene)buildScene('demo');});
document.addEventListener('visibilitychange',()=>{if(document.hidden){saveProgress();stopHold();partDragging?.cancel();inspectionControls?.cancel();}});
partDragging=createPartDragging({
  source:$('#drag-source'),inventory:$('#inventory-list'),getTraining:()=>training,getView:()=>view,canInteract:()=>mode!=='ar'||tracked,
  choose(id){stopHold();if(training.selected!==id)training.select(id);else training.setTool('hand');category=ITEMS[id].category;sync();},
  beforeDrop(point,assessment){
    if(!assessment?.aligned || !assessment.ready)return false;
    return startMechanism(training.step,assessment.target.id,false,()=>applyResult(training.drop(point)));
  },
  result:applyResult,feedback,
  activeChanged(active){if(active)inspectionControls?.cancel();$('#viewer').classList.toggle('placing',active);document.querySelectorAll('.viewer-actions button').forEach(b=>b.disabled=active);},
  rotate(){training.rotatePart();scheduleSave();renderInventory();},
  status(state,target){const el=$('#placement-hint');el.hidden=state==='idle';el.classList.toggle('good',state==='aligned');
    const messages={outside:'Перенеси деталь в область 3D-сборки',wrong:'Эта деталь не подходит для текущего этапа',orientation:'Поверни деталь: R или кнопка «Повернуть»',aligned:`Совмещено · ${target} · отпусти деталь`,moving:`Совмести деталь с посадкой · ${target}`};el.textContent=messages[state]??'';
    $('#drag-badge').textContent=training.selected?ITEMS[training.selected].name:'Деталь';if(state==='idle')$('#drag-badge').hidden=true;
  }
});
if(training.index || training.selected || training.activeScrew)feedback('Продолжаем с сохранённого места.');
renderUI();buildScene('demo').catch(()=>{$('#render-error').hidden=false;});
