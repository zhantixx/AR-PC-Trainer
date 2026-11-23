const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
export const isDragStep=step=>step?.kind==='place'||step?.kind==='connect';

// All coordinates are in the local frame of the model, independent of camera,
// viewport size and the AR anchor. Only the centre of the carried part snaps.
export function assessPlacement(step,point,rotation=0){
  if(!isDragStep(step)||!Array.isArray(point)||point.length!==3||!point.every(Number.isFinite))return{aligned:false,target:null,reason:'invalid'};
  let best=null;
  for(const target of step.targets){
    const [w,h]=target.size??[.38,.38],tx=clamp(w*.22,.11,.25),ty=clamp(h*.22,.11,.25);
    const dx=point[0]-target.position[0],dy=point[1]-target.position[1],dz=point[2]-target.position[2];
    const score=(dx/tx)**2+(dy/ty)**2;
    if(!best||score<best.score)best={target,score,dx,dy,dz,tolerance:[tx,ty]};
  }
  if(!best)return{aligned:false,target:null,reason:'invalid'};
  const orientation=step.kind!=='place'||((rotation%360)+360)%360===0;
  const aligned=Math.abs(best.dx)<=best.tolerance[0]&&Math.abs(best.dy)<=best.tolerance[1]&&Math.abs(best.dz)<=.6&&orientation;
  return{...best,aligned,reason:!orientation?'orientation':Math.abs(best.dz)>.6?'height':'position',snap:aligned?[...best.target.position]:null};
}

export function placementHint(assessment){
  if(!assessment.target)return'Перенеси деталь в область сборки.';
  if(assessment.reason==='orientation')return'Поверни деталь: ключ и направление разъёма должны совпасть. R — поворот на 90°.';
  const {dx,dy,tolerance:[tx,ty]}=assessment;
  if(Math.abs(dx)/tx>Math.abs(dy)/ty)return dx>0?'Сдвинь деталь левее, к центру посадочного места.':'Сдвинь деталь правее, к центру посадочного места.';
  return dy>0?'Опусти деталь чуть ниже, к центру посадочного места.':'Подними деталь чуть выше, к центру посадочного места.';
}
