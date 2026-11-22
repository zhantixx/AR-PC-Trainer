let library;
export async function loadAR(){
  if(!library)library=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='./assets/mindar-image-aframe.prod.js';s.onload=resolve;s.onerror=()=>{s.remove();library=null;reject(new Error('AR module unavailable'));};document.head.append(s);});
  await library;
}
export function startAR(scene,host,{valid,ready,failed}){
  const system=scene.systems['mindar-image-system'];let stopped=false,timer;
  system._pcSafeStop=true;
  system.stop=function(){
    stopped=true;clearTimeout(timer);try{this.controller?.stopProcessVideo();}catch{}
    this.video?.srcObject?.getTracks().forEach(t=>t.stop());this.video?.pause();this.video?.remove();
    if(!this._disposed){try{this.controller?.dispose();}catch{}this._disposed=true;}
  };
  system._startVideo=async function(){
    const video=document.createElement('video');this.video=video;video.autoplay=true;video.muted=true;video.playsInline=true;video.setAttribute('playsinline','');video.style.cssText='position:absolute;top:0;left:0;z-index:0';host.prepend(video);
    try{
      const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}}});
      if(stopped||!valid()){stream.getTracks().forEach(t=>t.stop());return;}
      video.addEventListener('loadedmetadata',async()=>{
        if(stopped||!valid())return;
        video.setAttribute('width',video.videoWidth);video.setAttribute('height',video.videoHeight);
        try{await this._startAR();if(stopped||!valid())this.stop();}
        catch{if(!stopped)failed('Не удалось запустить распознавание. Продолжи в 3D или попробуй AR снова.');}
      },{once:true});video.srcObject=stream;await video.play();
    }catch(error){if(!stopped)failed(error.name==='NotAllowedError'?'Разреши доступ к камере в настройках браузера. Можно продолжить в 3D.':'Камера недоступна. Открой сайт на телефоне или продолжи в 3D.');}
  };
  scene.addEventListener('arReady',()=>{if(stopped||!valid()){system.stop();return;}clearTimeout(timer);ready();},{once:true});
  system.start();timer=setTimeout(()=>{if(!stopped&&valid())failed('Камера не ответила. Проверь разрешение и попробуй ещё раз.');},45000);
}
export function stopScene(scene){
  if(!scene)return;
  if(scene.hasAttribute('mindar-image')){const ar=scene.systems?.['mindar-image-system'];if(ar?._pcSafeStop)ar.stop();else if(ar)ar.stop=()=>{};}
  scene.pause();scene.remove();scene.renderer?.dispose();
}
