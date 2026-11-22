import { PARTS, createTraining } from './core.js';
import './board.js';

const $ = selector => document.querySelector(selector);
const training = createTraining();
let mode = 'demo', scene = null, board = null, tracked = false, generation = 0, zoom = 7, angle = 0, arTimer = null;
const host = $('#scene-host');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

function feedback(message, type = '') {
  $('#feedback').className = `feedback ${type}`;
  $('#feedback p').textContent = message;
  $('#feedback use').setAttribute('href', type === 'success' ? '#i-check' : '#i-info');
}
function updateUI() {
  for (const card of document.querySelectorAll('[data-part]')) {
    const id = card.dataset.part, installed = training.installed.has(id), selected = !installed && training.selected === id;
    card.classList.toggle('selected',selected);card.classList.toggle('installed',installed);
    card.setAttribute('aria-pressed',String(selected));card.disabled=installed;
    card.querySelector('.part-status').textContent=installed?'Установлено':selected?'Выбрано':'Не установлено';
    card.querySelector('.part-indicator').textContent=installed?'✓':'';
  }
  for(const row of document.querySelectorAll('[data-check]')) {
    const done=training.installed.has(row.dataset.check);row.classList.toggle('done',done);row.querySelector('.check-circle').textContent=done?'✓':'';
  }
  $('#progress-number').innerHTML=`${training.count}<span> / 3</span>`;
  $('#progress-fill').style.width=`${training.count/3*100}%`;
  $('.progress-track').setAttribute('aria-valuenow',training.count);
  $('#task-title').textContent=training.complete?'Компьютер собран!':PARTS[training.selected].title;
  $('#task-description').textContent=training.complete?'Все три компонента на своих местах. Отличная работа!':PARTS[training.selected].description;
  $('#task-step').textContent=training.complete?'ГОТОВО · 3 ИЗ 3':'ТЕКУЩАЯ ЗАДАЧА';
  $('#hint-button').hidden=training.complete;
  $('#task-svg use').setAttribute('href',training.complete?'#i-check':'#i-chip');
}
function install(id) {
  if(mode==='ar'&&!tracked){feedback('Сначала наведи камеру на карточку: разъёмы появятся вместе с платой.');return;}
  const result=training.install(id);
  if(result.type==='wrong') {
    feedback(`Пока не тот разъём. Найди ${PARTS[result.part].socket}.`,'error');
    return;
  }
  if(result.type==='duplicate'){feedback('Эта деталь уже установлена. Выбери следующую.');return;}
  if(result.type!=='installed')return;
  board?.components['pc-board']?.install(result.part);
  updateUI();
  feedback(`${PARTS[result.part].name} — установлено! ${result.complete?'Сборка завершена: 3 из 3.':`Теперь: ${PARTS[training.selected].name.toLowerCase()}.`}`,'success');
  if(result.complete) {
    $('#result-errors').textContent=training.errors;
    const seconds=training.elapsed;$('#result-time').textContent=`${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;
    $('#success-dialog').showModal();
  }
}
function reset() {
  training.reset();board?.components['pc-board']?.resetParts();
  updateUI();feedback('Новая сборка. Процессор выбран — найди его сокет.');
  document.querySelectorAll('dialog[open]').forEach(d=>d.close());
}
function setModeUI() {
  document.body.classList.toggle('ar-active',mode==='ar');
  $('#demo-mode').classList.toggle('active',mode==='demo');$('#demo-mode').setAttribute('aria-pressed',String(mode==='demo'));
  $('#ar-mode').classList.toggle('active',mode==='ar');$('#ar-mode').setAttribute('aria-pressed',String(mode==='ar'));
  $('#viewer-controls').hidden=mode==='ar';$('#scan-message').hidden=mode!=='ar';
  $('#tracking-status').innerHTML=mode==='ar'?'<span></span>ПОДГОТОВКА КАМЕРЫ':'<span></span>3D-МОДЕЛЬ';
  $('#board-subtitle').textContent=mode==='ar'?'Плата появится над карточкой':'Учебная модель · вид сверху';
  $('#viewer-hint').innerHTML=mode==='ar'?'<span class="mouse-icon"></span>Держи карточку в кадре':'<span class="mouse-icon"></span>Нажми на выделенный разъём';
}
let mindarPromise;
function loadMindAR() {
  if(!mindarPromise)mindarPromise=new Promise((resolve,reject)=>{
    const script=document.createElement('script');script.src='./assets/mindar-image-aframe.prod.js';
    script.onload=resolve;script.onerror=()=>{script.remove();mindarPromise=null;reject(new Error('Не удалось загрузить MindAR.'));};document.head.append(script);
  });
  return mindarPromise;
}
function cleanup() {
  clearTimeout(arTimer);
  const old=scene;scene=null;board=null;
  if(!old)return;
  if(old.hasAttribute('mindar-image')){
    const ar=old.systems?.['mindar-image-system'];
    if(ar?._pcSafeStop)ar.stop();
    else if(ar)ar.stop=()=>{};
  }
  old.pause();old.remove();
  old.renderer?.dispose();
  host.querySelectorAll('video').forEach(video=>{video.srcObject?.getTracks().forEach(track=>track.stop());video.remove();});
}
async function cameraFailure(message, token) {
  if(token!==generation)return;
  await buildScene('demo');feedback(message,'error');
}
function startAR(current, token) {
  const system=current.systems['mindar-image-system'];
  let stopped=false;
  system._pcSafeStop=true;
  // MindAR 1.2.5 assumes the camera has started in stop(). Handle denial and
  // switching modes while permission or model loading is still pending.
  system.stop=function(){
    stopped=true;clearTimeout(arTimer);
    try{this.controller?.stopProcessVideo();}catch{}
    this.video?.srcObject?.getTracks().forEach(track=>track.stop());
    this.video?.pause();this.video?.remove();
    if(!this._disposed){try{this.controller?.dispose();}catch{}this._disposed=true;}
  };
  system._startVideo=async function(){
    const video=document.createElement('video');this.video=video;video.autoplay=true;video.muted=true;video.playsInline=true;
    video.setAttribute('playsinline','');video.style.cssText='position:absolute;top:0;left:0;z-index:0;';host.prepend(video);
    try {
      const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}}});
      if(stopped||token!==generation){stream.getTracks().forEach(track=>track.stop());return;}
      video.addEventListener('loadedmetadata',async()=>{
        if(stopped||token!==generation)return;
        video.setAttribute('width',video.videoWidth);video.setAttribute('height',video.videoHeight);
        try { await this._startAR(); if(stopped||token!==generation)this.stop(); }
        catch { if(!stopped)cameraFailure('Не удалось запустить распознавание. Попробуй AR ещё раз или продолжи 3D-тренировку.',token); }
      },{once:true});
      video.srcObject=stream;await video.play();
    } catch(error) {
      if(!stopped)cameraFailure(error.name==='NotAllowedError'?'Камера недоступна: разреши доступ в настройках браузера. Можно продолжить в 3D.':error.name==='NotFoundError'?'Камера не найдена. Открой сайт на телефоне или продолжи в 3D.':'Не удалось открыть камеру. Закрой другие приложения с камерой и попробуй снова.',token);
    }
  };
  current.addEventListener('arReady',()=>{
    if(stopped||token!==generation){system.stop();return;}
    clearTimeout(arTimer);$('#tracking-status').innerHTML='<span></span>ПОИСК КАРТОЧКИ';
    feedback('Камера готова. Наведи её на карточку, затем установи детали.');
  },{once:true});
  system.start();
  arTimer=setTimeout(()=>cameraFailure('Камера или распознавание не ответили. Проверь разрешение камеры и попробуй AR снова.',token),45000);
}
async function buildScene(nextMode) {
  const token=++generation;
  cleanup();mode=nextMode;tracked=false;setModeUI();$('#render-error').hidden=true;
  if(mode==='ar') {
    if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia){await cameraFailure('Для AR открой HTTPS-ссылку в браузере телефона. В 3D-тренировке камера не нужна.',token);return;}
    try{await loadMindAR();}catch{await cameraFailure('Не удалось загрузить AR-модуль. Попробуй ещё раз.',token);return;}
    if(token!==generation)return;
  }
  const current=document.createElement('a-scene');scene=current;
  current.setAttribute('embedded','');current.setAttribute('renderer','antialias: true; alpha: true; colorManagement: true; precision: medium');
  current.setAttribute('vr-mode-ui','enabled: false');current.setAttribute('device-orientation-permission-ui','enabled: false');
  current.setAttribute('xr-mode-ui','enabled: false');
  current.setAttribute('loading-screen','enabled: false');
  current.setAttribute('cursor','rayOrigin: mouse; fuse: false');current.setAttribute('raycaster','objects: .socket; interval: 40');
  if(mode==='ar')current.setAttribute('mindar-image','imageTargetSrc: ./assets/marker.mind; autoStart: false; uiLoading: no; uiScanning: no; uiError: no; maxTrack: 1');
  zoom=host.clientWidth<420?8.2:7;
  current.innerHTML=`<a-entity light="type: ambient; color: #e1ead6; intensity: 1.1"></a-entity><a-entity light="type: directional; color: #fff6df; intensity: 1.6" position="-2 4 6"></a-entity><a-entity light="type: directional; color: #bdf88b; intensity: 0.5" position="3 -2 2"></a-entity><a-camera position="${mode==='ar'?'0 0 0':`0 0 ${zoom}`}" fov="40" near="0.01" far="100" look-controls="enabled: false" wasd-controls="enabled: false"></a-camera>`;
  let parent=current;
  if(mode==='ar'){
    const anchor=document.createElement('a-entity');anchor.setAttribute('mindar-image-target','targetIndex: 0');
    anchor.addEventListener('targetFound',()=>{if(token!==generation)return;tracked=true;$('#scan-message').hidden=true;$('#tracking-status').innerHTML='<span></span>КАРТОЧКА НАЙДЕНА';$('#viewer-hint').innerHTML='<span class="mouse-icon"></span>Нажми на разъём на плате';});
    anchor.addEventListener('targetLost',()=>{if(token!==generation)return;tracked=false;$('#scan-message').hidden=false;$('#tracking-status').innerHTML='<span></span>ПОИСК КАРТОЧКИ';});
    current.append(anchor);parent=anchor;
  }
  board=document.createElement('a-entity');board.setAttribute('pc-board','');board.id='pc-board';
  if(mode==='ar'){board.setAttribute('scale','.30 .30 .30');board.setAttribute('position','0 0 0.04');}
  else{board.setAttribute('position',host.clientWidth<420?'0 -0.45 0':'0 -0.27 0');board.setAttribute('rotation','-18 -22 -12');angle=0;}
  parent.append(board);
  current.addEventListener('socket-click',e=>install(e.detail.id));
  current.addEventListener('board-ready',()=>{for(const id of training.installed)board?.components['pc-board']?.install(id,false);});
  current.addEventListener('renderstart',()=>{
    if(token!==generation)return;
    $('#loading-message')?.remove();
    current.canvas?.addEventListener('webglcontextlost',event=>{event.preventDefault();$('#render-error').hidden=false;});
    current.canvas?.addEventListener('pointerdown',event=>{
      // Refresh the embedded canvas bounds and ray before A-Frame's mouse-down
      // handler; an immediate click must not use the previous frame's target.
      const cursor=current.components.cursor;
      if(!cursor)return;
      cursor.canvasBounds=current.canvas.getBoundingClientRect();
      cursor.onMouseMove(event);current.components.raycaster.checkIntersections();
    });
    if(mode==='ar')startAR(current,token);
  },{once:true});
  current.addEventListener('loaded',()=>{if(token===generation&&mode==='demo')requestAnimationFrame(()=>window.dispatchEvent(new Event('resize')));},{once:true});
  host.append(current);
}
for(const card of document.querySelectorAll('[data-part]'))card.addEventListener('click',()=>{
  if(training.select(card.dataset.part)){updateUI();feedback(`${PARTS[training.selected].name} — выбрано. Найди ${PARTS[training.selected].socket}.`);}
});
for(const button of document.querySelectorAll('[data-socket]'))button.addEventListener('click',()=>install(button.dataset.socket));
$('#hint-button').addEventListener('click',()=>{
  feedback(PARTS[training.selected].hint);
  board?.components['pc-board']?.showHint(training.selected);
});
$('#reset-button').addEventListener('click',reset);$('#try-again').addEventListener('click',reset);
$('#demo-mode').addEventListener('click',()=>{if(mode!=='demo')buildScene('demo');});
$('#ar-mode').addEventListener('click',()=>{if(mode!=='ar')buildScene('ar');});
$('#rotate-button').addEventListener('click',()=>{
  angle=(angle+45)%360;if(!board)return;
  board.removeAttribute('animation__rotate');
  if(reducedMotion)board.setAttribute('rotation',`-18 -22 ${-12+angle}`);
  else board.setAttribute('animation__rotate',`property: rotation; to: -18 -22 ${-12+angle}; dur: 450; easing: easeInOutQuad`);
});
function setZoom(value){zoom=Math.min(9,Math.max(5.2,value));scene?.querySelector('a-camera')?.setAttribute('position',`0 0 ${zoom}`);$('#zoom-in').disabled=zoom<=5.2;$('#zoom-out').disabled=zoom>=9;}
$('#zoom-in').addEventListener('click',()=>setZoom(zoom-.6));$('#zoom-out').addEventListener('click',()=>setZoom(zoom+.6));
function resetView(){angle=0;setZoom(host.clientWidth<420?8.2:7);board?.setAttribute('position',host.clientWidth<420?'0 -0.45 0':'0 -0.27 0');board?.removeAttribute('animation__rotate');board?.setAttribute('rotation','-18 -22 -12');}
$('#view-reset').addEventListener('click',resetView);
let narrowView=host.clientWidth<420;
new ResizeObserver(()=>{const narrow=host.clientWidth<420;if(narrow!==narrowView){narrowView=narrow;if(mode==='demo'&&board)resetView();}}).observe(host);
function openMarker(){document.querySelectorAll('dialog[open]').forEach(d=>d.close());$('#marker-dialog').showModal();}
$('#marker-button').addEventListener('click',openMarker);$('#help-marker').addEventListener('click',openMarker);$('#scan-marker-link').addEventListener('click',openMarker);
$('#help-button').addEventListener('click',()=>$('#help-dialog').showModal());
document.querySelectorAll('[data-close]').forEach(button=>button.addEventListener('click',()=>button.closest('dialog').close()));
document.querySelectorAll('dialog').forEach(dialog=>dialog.addEventListener('click',event=>{if(event.target!==dialog)return;const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();}));
$('#reload-button').addEventListener('click',()=>buildScene('demo'));
window.addEventListener('pagehide',cleanup);
window.addEventListener('pageshow',event=>{if(event.persisted&&!scene)buildScene('demo');});
updateUI();
buildScene('demo').catch(()=>{$('#loading-message')?.remove();$('#render-error').hidden=false;});
