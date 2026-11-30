import test from 'node:test';
import assert from 'node:assert/strict';
import {MODELS,ITEMS,TOOLS} from '../dist/assembly-data.js';
import {createAssembly} from '../dist/assembly-engine.js';

function prepare(a){const s=a.step;if(s.item)a.select(s.item);a.setTool(s.tool);}
function perform(a,id){const s=a.step;return s.kind==='place'||s.kind==='connect'?a.drop(s.targets.find(t=>t.id===id).position):a.use(id);}
function finishStep(a){const s=a.step;prepare(a);if(s.kind==='screw'){while(a.step?.id===s.id){assert.equal(a.use(a.expectedScrew).type,'screw-ready');const r=a.turn(s.degrees);assert.ok(['screw-complete','step-complete'].includes(r.type));}}else for(const t of s.targets)perform(a,t.id);}
function reach(a,id){while(a.step&&a.step.id!==id)finishStep(a);assert.equal(a.step?.id,id);}

for(const [id,m] of Object.entries(MODELS)){
  test(`${id}: complete entire model without skipping an operation`,()=>{
    const a=createAssembly(id);let count=0;
    while(!a.complete){const index=a.index;finishStep(a);assert.equal(a.index,index+1);assert.ok(++count<=50);}
    assert.equal(a.index,m.steps.length);assert.equal(a.completed.size,m.steps.length);assert.equal(a.errors,0);assert.equal(a.use('boot').type,'finished');assert.equal(a.index,m.steps.length);
  });
  test(`${id}: recipe has distinct steps, valid items, tools, and screw patterns`,()=>{
    assert.equal(new Set(m.steps.map(s=>s.id)).size,m.steps.length);
    for(const s of m.steps){assert.ok(TOOLS[s.tool]);if(s.item)assert.ok(ITEMS[s.item]);assert.ok(s.targets.length);assert.equal(new Set(s.targets.map(t=>t.id)).size,s.targets.length);for(const t of s.targets)assert.ok(t.position.every(Number.isFinite));if(s.kind==='screw'){assert.ok(s.degrees>0);assert.ok(s.passes>0);if(s.order)assert.deepEqual([...s.order].sort((a,b)=>a-b),s.targets.map((_,i)=>i));}}
  });
}
test('future component, missing selection and wrong tool cannot place motherboard',()=>{
  const a=createAssembly();assert.equal(a.use('board').type,'wrong-item');a.select('gpu');assert.equal(a.use('board').type,'wrong-item');a.select('board');a.setTool('ph2');assert.equal(a.use('board').type,'wrong-tool');assert.equal(a.index,0);assert.equal(a.errors,3);a.setTool('hand');assert.equal(perform(a,'board').type,'step-complete');
});
test('a screw needs full rotation; wrong target, reverse, NaN and over-rotation cannot skip screws',()=>{
  const a=createAssembly();finishStep(a);prepare(a);assert.equal(a.turn(360).type,'no-screw');assert.equal(a.use('mb2').type,'screw-order');a.use('mb1');assert.equal(a.turn(-90).type,'no-turn');assert.equal(a.turn(NaN).type,'no-turn');a.turn(90);assert.equal(a.screwProgress,90);assert.equal(a.index,1);assert.equal(a.turn(5000).type,'screw-complete');assert.equal(a.fastenersDone,1);assert.equal(a.totalTurns,1);assert.equal(a.turn(360).type,'no-screw');assert.equal(a.fastenersDone,1);
});
test('cooler follows two crosswise passes, never advances after only one pass',()=>{
  const a=createAssembly();reach(a,'cooler-screws');prepare(a);const expected=['cool1','cool3','cool2','cool4','cool1','cool3','cool2','cool4'];
  assert.equal(a.use('cool2').type,'screw-order');
  for(let i=0;i<expected.length;i++){assert.equal(a.expectedScrew,expected[i]);a.use(expected[i]);a.turn(180);if(i===3){assert.equal(a.step.id,'cooler-screws');assert.equal(a.pass,2);}}
  assert.equal(a.step.id,'fan-cable');
});
test('processor orientation is checked before placement',()=>{
  const a=createAssembly();reach(a,'cpu');prepare(a);a.rotatePart();assert.equal(perform(a,'cpu').type,'orientation');for(let i=0;i<3;i++)a.rotatePart();assert.equal(perform(a,'cpu').type,'step-complete');
});
test('EPS and PCIe cable selection is distinct',()=>{
  const a=createAssembly();reach(a,'eps');a.select('pcie');assert.equal(perform(a,'eps').type,'wrong-item');assert.equal(a.step.id,'eps');a.select('eps');assert.equal(perform(a,'eps').type,'step-complete');
});
test('notebook has soldered CPU and connects battery only after internal ribbons',()=>{
  const steps=MODELS.laptop.steps;assert.equal(steps.some(s=>s.item==='cpu'),false);const battery=steps.findIndex(s=>s.id==='battery-cable');for(const id of ['display','keyboard','touchpad','speakers','antennas','battery-screws'])assert.ok(steps.findIndex(s=>s.id===id)<battery);assert.ok(steps.findIndex(s=>s.id==='ac')>battery);
});
test('each antenna needs its own dragged connection, repeating MAIN does not complete AUX',()=>{
  const a=createAssembly('laptop');reach(a,'antennas');prepare(a);const [main,aux]=a.step.targets;
  assert.equal(a.drop(main.position).type,'target-complete');assert.equal(a.selected,'antenna');assert.equal(a.drop(main.position).type,'duplicate');assert.equal(a.step.id,'antennas');assert.equal(a.drop(aux.position).type,'step-complete');assert.equal(a.selected,null);
});
test('partial screw progress survives tool changes; reset clears every model operation and timer',()=>{
  let now=1000;const a=createAssembly('laptop',()=>now);finishStep(a);prepare(a);a.use(a.expectedScrew);a.turn(90);a.setTool('hand');assert.equal(a.activeScrew,null);a.setTool('ph0');a.use(a.expectedScrew);assert.equal(a.screwProgress,90);const exposed=a.completed;exposed.add('boot');assert.equal(a.complete,false);now=10000;a.reset();assert.equal(a.elapsed,0);assert.equal(a.index,0);assert.equal(a.completed.size,0);assert.equal(a.totalTurns,0);assert.equal(a.errors,0);assert.equal(a.tool,'hand');
});
test('completion freezes elapsed time and models keep independent progress',()=>{
  let now=1000;const a=createAssembly('compact',()=>now),b=createAssembly('laptop',()=>now);now=61000;while(!a.complete)finishStep(a);now=200000;assert.equal(a.elapsed,60);assert.equal(b.index,0);assert.equal(b.complete,false);assert.equal(a.select('toString'),false);assert.equal(a.setTool('__proto__'),false);
});

test('partial screw survives reload, including after putting down the driver',()=>{
  const first=createAssembly('service');reach(first,'remove-panel-screws');prepare(first);
  first.use(first.expectedScrew);first.turn(137);first.cancelScrew();
  const resumed=createAssembly('service');
  assert.ok(resumed.restore(JSON.parse(JSON.stringify(first.snapshot()))));
  assert.equal(resumed.activeScrew,null);
  resumed.use(resumed.expectedScrew);
  assert.equal(resumed.screwProgress,137);
  assert.equal(resumed.turn(223).type,'screw-complete');
});

test('restore keeps a connected antenna and rejects an incompatible save without mutation',()=>{
  const first=createAssembly('laptop');reach(first,'antennas');prepare(first);
  first.drop(first.step.targets[0].position);
  const resumed=createAssembly('laptop');
  assert.ok(resumed.restore(first.snapshot()));
  assert.equal(resumed.drop(resumed.step.targets[0].position).type,'duplicate');
  const prior=resumed.index;
  assert.equal(resumed.restore({...first.snapshot(),route:'old-route'}),false);
  assert.equal(resumed.index,prior);
  assert.equal(resumed.drop(resumed.step.targets[1].position).type,'step-complete');
});

test('stepping back clears partial fasteners and survives reload at the previous operation',()=>{
  const a=createAssembly('service');assert.equal(a.previousStep(),false);
  reach(a,'remove-panel-screws');prepare(a);a.use(a.expectedScrew);a.turn(90);
  assert.equal(a.previousStep(),true);assert.equal(a.step.id,'remove-ac');
  assert.equal(a.totalTurns,0);assert.equal(a.activeScrew,null);
  const restored=createAssembly('service');assert.ok(restored.restore(a.snapshot()));
  finishStep(restored);assert.equal(restored.step.id,'remove-panel-screws');assert.equal(restored.fastenersDone,0);
});

test('a completed scenario can replay its final operation',()=>{
  const a=createAssembly('compact');while(!a.complete)finishStep(a);
  assert.ok(a.previousStep());assert.equal(a.complete,false);assert.equal(a.step.id,'boot');
  finishStep(a);assert.equal(a.complete,true);
});

test('mistakes keep the stage and frequency across reload, including legacy saves',()=>{
  const training=createAssembly('service');
  training.setTool('ph2');
  for(let i=0;i<2;i++)training.use(training.step.targets[0].id);
  const snapshot=training.snapshot();
  assert.equal(snapshot.errors,2);
  assert.equal(snapshot.mistakes.length,1);
  const [message,count]=snapshot.mistakes[0];
  assert.ok(message.includes(training.step.title));
  assert.equal(count,2);
  const restored=createAssembly('service');
  assert.ok(restored.restore(snapshot));
  assert.deepEqual(restored.snapshot().mistakes,snapshot.mistakes);
  delete snapshot.mistakes;
  assert.ok(restored.restore(snapshot));
  assert.equal(restored.errors,2);
  assert.deepEqual(restored.snapshot().mistakes,[]);
  restored.reset();
  assert.equal(restored.errors,0);
});
