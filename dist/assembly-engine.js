import {MODELS,ITEMS,TOOLS} from './assembly-data.js';
import {isDragStep,assessPlacement,placementHint} from './placement.js';

export function createAssembly(modelId='tower',now=()=>Date.now()){
  if(!Object.hasOwn(MODELS,modelId))throw new Error('Unknown model');
  const model=MODELS[modelId];let index=0,tool='hand',selected=null,rotation=0,errors=0,started=now(),finished=null,active=null;
  const completed=new Set(),doneTargets=new Set(),screwTurns=new Map();let queueIndex=0,totalTurns=0;
  const current=()=>model.steps[index]??null;
  const queue=()=>{const s=current();if(s?.kind!=='screw')return[];const order=s.order??s.targets.map((_,i)=>i);return Array.from({length:s.passes},()=>order.map(i=>s.targets[i].id)).flat();};
  function fail(type,message){errors++;return{type,message};}
  function advance(){
    const step=current();completed.add(step.id);index++;doneTargets.clear();screwTurns.clear();queueIndex=0;active=null;
    if(index===model.steps.length)finished=now();
    return{type:'step-complete',step:step.id,complete:index===model.steps.length};
  }
  function preflight(targetId){
    const s=current();if(!s)return{type:'finished',message:'Сборка уже завершена.'};
    if(!s.targets.some(t=>t.id===targetId))return fail('wrong-target','Это другое место. Следуй текущему этапу сборки.');
    if(tool!==s.tool)return fail('wrong-tool',`Сейчас нужен инструмент: ${TOOLS[s.tool].name}.`);
    if(s.item&&selected!==s.item)return fail('wrong-item',`Сначала выбери: ${ITEMS[s.item].name}. Порядок сборки важен.`);
    if(s.orientation&&rotation!==0)return fail('orientation','Ключи не совпадают. Поверни процессор: треугольник должен быть снизу слева.');
    return null;
  }
  function completeTarget(targetId){
    const s=current();
    if(doneTargets.has(targetId))return{type:'duplicate',message:'Эта точка уже подключена.'};
    doneTargets.add(targetId);if(doneTargets.size===s.targets.length){selected=null;return advance();}return{type:'target-complete',target:targetId};
  }
  return {
    model,
    get step(){return current();},get index(){return index;},get complete(){return index===model.steps.length;},
    get tool(){return tool;},get selected(){return selected;},get rotation(){return rotation;},get errors(){return errors;},
    get elapsed(){return Math.max(0,Math.floor(((finished??now())-started)/1000));},
    get completed(){return new Set(completed);},get doneTargets(){return new Set(doneTargets);},
    get activeScrew(){return active;},get screwProgress(){return active?(screwTurns.get(`${queueIndex}:${active}`)??0):0;},
    get expectedScrew(){return queue()[queueIndex]??null;},get fastenersDone(){return queueIndex;},get fastenersTotal(){return queue().length;},
    get pass(){return current()?.kind==='screw'?Math.floor(queueIndex/current().targets.length)+1:0;},
    get totalTurns(){return totalTurns;},
    select(id){if(!Object.hasOwn(ITEMS,id))return false;selected=id;tool='hand';rotation=0;active=null;return true;},
    setTool(id){if(!Object.hasOwn(TOOLS,id))return false;tool=id;active=null;return true;},
    rotatePart(){rotation=(rotation+90)%360;return rotation;},
    cancelScrew(){active=null;},
    use(targetId){
      const error=preflight(targetId);if(error)return error;
      const s=current();
      if(isDragStep(s))return{type:'drag-required',message:'Возьми деталь на столе и перетащи её в посадочное место. Нажатие само по себе её не устанавливает.'};
      if(s.kind==='screw'){
        if(targetId!==queue()[queueIndex])return fail('screw-order',`Сейчас следующий: ${s.targets.find(t=>t.id===queue()[queueIndex]).label}. ${s.order?'Соблюдай порядок крепления.':'Закрепляй отмеченные точки по очереди.'}`);
        active=targetId;return{type:'screw-ready',target:targetId};
      }
      return completeTarget(targetId);
    },
    drop(point){
      const s=current();if(!s)return{type:'finished',message:'Сборка уже завершена.'};
      if(!isDragStep(s))return{type:'wrong-operation',message:'На этом этапе работай с креплением или инструментом.'};
      const assessment=assessPlacement(s,point,rotation);
      if(!assessment.target)return fail('invalid-position','Перенеси деталь внутрь области сборки.');
      const error=preflight(assessment.target.id);if(error)return error;
      if(!assessment.aligned)return fail(assessment.reason==='orientation'?'orientation':'misaligned',placementHint(assessment));
      return completeTarget(assessment.target.id);
    },
    turn(degrees){
      if(!Number.isFinite(degrees)||degrees<=0)return{type:'no-turn',message:'Вращай по часовой стрелке.'};
      if(!active||current()?.kind!=='screw')return{type:'no-screw',message:'Сначала выбери винт на модели.'};
      if(tool!==current().tool)return fail('wrong-tool','Выбери подходящую отвёртку.');
      const s=current(),key=`${queueIndex}:${active}`,old=screwTurns.get(key)??0;
      const increment=Math.min(degrees,s.degrees-old);screwTurns.set(key,old+increment);totalTurns+=increment/360;
      if(old+increment<s.degrees)return{type:'turn',progress:old+increment};
      const target=active;queueIndex++;active=null;
      if(queueIndex===queue().length)return advance();
      return{type:'screw-complete',target};
    },
    reset(){index=0;tool='hand';selected=null;rotation=0;errors=0;started=now();finished=null;active=null;queueIndex=0;totalTurns=0;completed.clear();doneTargets.clear();screwTurns.clear();}
  };
}
