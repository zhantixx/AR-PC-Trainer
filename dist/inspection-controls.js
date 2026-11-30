export function bindTouchInspection({canvas,enabled,rotate,zoom,changed,onEnd,signal}){
  let pair=null,finishing=false;
  function measure(touches){
    const [a,b]=touches;
    return {x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2,
      distance:Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))};
  }
  canvas.addEventListener('touchstart',e=>{
    if(e.touches.length!==2||!enabled())return;
    e.preventDefault();pair=measure(e.touches);finishing=true;changed(true);
  },{signal,passive:false});
  canvas.addEventListener('touchmove',e=>{
    if(!pair||e.touches.length!==2||!enabled())return;
    e.preventDefault();
    const next=measure(e.touches);
    rotate(next.x-pair.x,next.y-pair.y);
    zoom(Math.log(pair.distance/next.distance)/.0012,0,next.x,next.y);
    pair=next;
  },{signal,passive:false});
  for(const type of ['touchend','touchcancel'])canvas.addEventListener(type,e=>{
    if(finishing){e.preventDefault();pair=null;onEnd();changed(false);finishing=e.touches.length>0;}
  },{signal,passive:false});
}

export function createInspectionControls({canvas,scene,enabled,rotate,pan,zoom,focus,reset,changed}){
  const abort=new AbortController(),signal=abort.signal;
  let gesture=null,ignoreUntil=0;
  function finish(){
    if(!gesture)return;const g=gesture;gesture=null;
    if(g.moved||g.mode==='pan')ignoreUntil=performance.now()+450;
    try{canvas.releasePointerCapture(g.id);}catch{}
    canvas.classList.remove('is-inspecting');changed(false);
  }
  canvas.addEventListener('pointerdown',e=>{
    if(e.pointerType==='touch'||e.isPrimary===false||![0,1,2].includes(e.button)||!enabled())return;
    finish();ignoreUntil=0;canvas.focus({preventScroll:true});
    gesture={id:e.pointerId,startX:e.clientX,startY:e.clientY,x:e.clientX,y:e.clientY,moved:false,mode:e.button!==0||e.shiftKey?'pan':'rotate'};
    try{canvas.setPointerCapture(e.pointerId);}catch{}
    if(gesture.mode==='pan')e.preventDefault();
  },{signal});
  canvas.addEventListener('pointermove',e=>{
    if(!gesture||gesture.id!==e.pointerId)return;
    if(!enabled()){finish();return;}
    const g=gesture;
    if(!g.moved&&Math.hypot(e.clientX-g.startX,e.clientY-g.startY)<5)return;
    if(!g.moved){g.moved=true;canvas.classList.add('is-inspecting');changed(true);}
    const dx=e.clientX-g.x,dy=e.clientY-g.y;g.x=e.clientX;g.y=e.clientY;e.preventDefault();
    if(g.mode==='pan')pan(dx,dy);else rotate(dx,dy);
  },{signal,passive:false});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{if(gesture?.id===e.pointerId)finish();},{signal});
  // A-Frame emits its own click on mouse-up. Stop that event after a drag so
  // inspecting the case cannot turn into an assembly action on a hotspot.
  scene.addEventListener('click',e=>{if(gesture?.moved||performance.now()<ignoreUntil){e.preventDefault();e.stopImmediatePropagation();}},{signal,capture:true});
  bindTouchInspection({canvas,enabled,rotate,zoom,changed,signal,onEnd(){ignoreUntil=performance.now()+450;}});
  canvas.addEventListener('wheel',e=>{
    if(!enabled())return;e.preventDefault();finish();zoom(e.deltaY,e.deltaMode,e.clientX,e.clientY);
  },{signal,passive:false});
  canvas.addEventListener('contextmenu',e=>e.preventDefault(),{signal});
  canvas.addEventListener('auxclick',e=>e.preventDefault(),{signal});
  canvas.addEventListener('keydown',e=>{
    if(!enabled()||e.altKey||e.ctrlKey||e.metaKey)return;
    const arrows={ArrowLeft:[-40,0],ArrowRight:[40,0],ArrowUp:[0,-40],ArrowDown:[0,40]};
    if(arrows[e.key]){e.preventDefault();const [x,y]=arrows[e.key];if(e.shiftKey)pan(x/2,y/2);else rotate(x,y);}
    else if(e.key==='+'||e.key==='='){e.preventDefault();zoom(-150,0);}
    else if(e.key==='-'){e.preventDefault();zoom(150,0);}
    else if(e.key.toLowerCase()==='f'){e.preventDefault();focus();}
    else if(e.key==='0'||e.key==='Home'){e.preventDefault();reset();}
    else if(e.key==='Escape')finish();
  },{signal});
  window.addEventListener('blur',finish,{signal});
  return{cancel:finish,destroy(){finish();abort.abort();}};
}
