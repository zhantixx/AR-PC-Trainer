import {assessPlacement,isDragStep} from './placement.js';

export function createPartDragging({source,inventory,getTraining,getView,canInteract,choose,beforeDrop,result,feedback,status,activeChanged,rotate}){
  let active=null,ignoreClickUntil=0;
  const getTarget=()=>{const t=getTraining();return t.step?.targets.find(p=>!t.doneTargets.has(p.id))??t.step?.targets[0];};
  function assess(point){const t=getTraining(),a=assessPlacement(t.step,point,t.rotation);a.ready=t.selected===t.step?.item&&t.tool===t.step?.tool;return a;}
  function update(point){
    if(!active)return;active.point=point;
    const t=getTraining(),a=assess(point);getView()?.movePreview(point,a,t.rotation);
    const next=!point?'outside':!a.ready?'wrong':a.reason==='orientation'?'orientation':a.aligned?'aligned':'moving';
    if(next!==active.status){active.status=next;status(next,a.target?.label??'');}
  }
  function end(){
    if(!active)return;const previous=active;active=null;getView()?.endPreview();
    if(previous.pointerId!=null){try{document.body.releasePointerCapture(previous.pointerId);}catch{}}
    document.body.classList.remove('carrying-part');activeChanged(false);ignoreClickUntil=performance.now()+450;status('idle','');
    return previous;
  }
  function cancel(message){if(!active)return;end();getView()?.sync(getTraining());if(message)feedback(message);}
  function begin(itemId,event,keyboard=false){
    const t=getTraining(),view=getView();
    if(!isDragStep(t.step)||!itemId)return false;
    if(!canInteract()){feedback('Сначала верни карточку в кадр.');return false;}
    if(!view)return false;
    cancel();
    if(event){event.preventDefault();event.stopPropagation();try{document.body.setPointerCapture(event.pointerId);}catch{}}
    choose(itemId);
    if(!view.beginPreview(itemId,t.step,t.rotation)){feedback('Деталь ещё загружается. Попробуй взять её снова.');return false;}
    active={itemId,step:t.step.id,model:t.model.id,pointerId:event?.pointerId??null,keyboard,startX:event?.clientX??0,startY:event?.clientY??0,moved:keyboard,point:null,status:null};
    document.body.classList.add('carrying-part');activeChanged(true);
    if(keyboard){const p=getTarget().position;update([p[0]-.7,p[1]-.5,p[2]+.08]);feedback('Деталь в руках. Стрелки — перемещение, R — поворот, Enter — отпустить, Esc — отменить.');}
    else move(event);
    return true;
  }
  function stillValid(){const t=getTraining();return active&&active.model===t.model.id&&active.step===t.step?.id&&canInteract();}
  function move(event){
    if(!active||active.keyboard||event.pointerId!==active.pointerId)return;
    if(!stillValid()){cancel('Перетаскивание отменено.');return;}
    event.preventDefault();
    active.moved ||= Math.hypot(event.clientX-active.startX,event.clientY-active.startY)>8;
    const target=getTarget();update(getView()?.pointerToLocal(event.clientX,event.clientY,target.position[2]+.08)??null);
    const badge=document.querySelector('#drag-badge');if(badge){badge.style.transform=`translate3d(${event.clientX+15}px,${event.clientY+17}px,0)`;badge.hidden=!!active.point;}
  }
  function drop(){
    if(!active)return;if(!stillValid()){cancel('Перетаскивание отменено.');return;}
    const {point,moved}=end();
    if(!moved||!point){getView()?.sync(getTraining());feedback(point?'Зажми деталь и перенеси её к разъёму.':'Деталь возвращена на стол.');return;}
    if(!beforeDrop?.(point,assess(point)))result(getTraining().drop(point));
  }
  const startSource=e=>{if(e.button!==0||e.isPrimary===false)return;begin(getTraining().selected,e);};
  source.addEventListener('pointerdown',startSource);
  inventory.addEventListener('pointerdown',e=>{
    const card=e.target.closest('[data-item]');if(!card||card.disabled||e.button!==0||e.isPrimary===false)return;
    if(e.pointerType!=='mouse'&&!e.target.closest('[data-grip]'))return;
    begin(card.dataset.item,e);
  },true);
  window.addEventListener('pointermove',move,{capture:true,passive:false});
  window.addEventListener('pointerup',e=>{if(active&&!active.keyboard&&e.pointerId===active.pointerId){e.preventDefault();e.stopPropagation();move(e);drop();}},{capture:true,passive:false});
  window.addEventListener('pointercancel',e=>{if(active&&e.pointerId===active.pointerId)cancel('Деталь возвращена на стол.');},true);
  window.addEventListener('lostpointercapture',e=>{if(active&&e.pointerId===active.pointerId)cancel();},true);
  window.addEventListener('blur',()=>cancel());
  window.addEventListener('click',e=>{if(performance.now()<ignoreClickUntil&&(e.target===document.body||e.target.closest?.('#drag-source,[data-item]'))){ignoreClickUntil=0;e.preventDefault();e.stopImmediatePropagation();}},true);
  source.addEventListener('keydown',e=>{
    if(!active&&(e.key==='Enter'||e.code==='Space')){e.preventDefault();begin(getTraining().selected,null,true);}
  });
  window.addEventListener('keydown',e=>{
    if(!active)return;
    if(e.key==='Escape'){e.preventDefault();cancel('Деталь возвращена на стол.');return;}
    if(e.key.toLowerCase()==='r'){e.preventDefault();rotate();update(active.point);return;}
    if(!active.keyboard)return;
    if(e.key==='Enter'){e.preventDefault();e.stopPropagation();drop();return;}
    const offsets={ArrowLeft:[-.1,0],ArrowRight:[.1,0],ArrowUp:[0,.1],ArrowDown:[0,-.1]};
    if(offsets[e.key]){e.preventDefault();const [x,y]=offsets[e.key],factor=e.shiftKey?2:1;update([active.point[0]+x*factor,active.point[1]+y*factor,active.point[2]]);}
  },true);
  return{begin,cancel,get active(){return!!active;}};
}
