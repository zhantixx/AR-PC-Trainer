import test from 'node:test';
import assert from 'node:assert/strict';
import { createTraining } from '../dist/core.js';

test('wrong socket gives a hint without installing or advancing',()=>{
  const t=createTraining();assert.deepEqual(t.install('ram'),{type:'wrong',part:'cpu'});assert.equal(t.count,0);assert.equal(t.errors,1);assert.equal(t.selected,'cpu');
});
test('each part counts once; duplicate socket and installed selection cannot inflate progress',()=>{
  const t=createTraining();assert.equal(t.install('cpu').type,'installed');assert.equal(t.install('cpu').type,'duplicate');assert.equal(t.count,1);assert.equal(t.select('cpu'),false);assert.equal(t.selected,'ram');assert.equal(t.errors,0);
});
test('assembly can be completed in a different order and time freezes at completion',()=>{
  let now=1000;const t=createTraining(()=>now);t.select('ssd');t.install('ssd');t.select('ram');t.install('ram');assert.equal(t.selected,'cpu');now=62000;assert.equal(t.install('cpu').complete,true);assert.equal(t.count,3);now=200000;assert.equal(t.elapsed,61);assert.equal(t.complete,true);assert.equal(t.install('cpu').type,'duplicate');assert.equal(t.count,3);
});
test('reset clears progress, errors and elapsed time and protects state from callers',()=>{
  let now=1000;const t=createTraining(()=>now);t.install('ssd');t.install('cpu');const exposed=t.installed;exposed.add('ram');assert.equal(t.count,1);now=8000;t.reset();assert.equal(t.elapsed,0);assert.equal(t.count,0);assert.equal(t.errors,0);assert.equal(t.selected,'cpu');assert.equal(t.complete,false);
});
test('unknown component and socket IDs cannot modify state',()=>{
  const t=createTraining();assert.equal(t.select('not-a-part'),false);assert.equal(t.select('toString'),false);assert.equal(t.install('toString').type,'invalid');assert.equal(t.errors,0);assert.equal(t.count,0);
});
