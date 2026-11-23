import test from 'node:test';
import assert from 'node:assert/strict';
import {createAssembly} from '../dist/assembly-engine.js';
import {assessPlacement} from '../dist/placement.js';

test('clicking the right destination does not install the selected part',()=>{const a=createAssembly();a.select('board');assert.equal(a.use('board').type,'drag-required');assert.equal(a.index,0);assert.equal(a.errors,0);});
test('dropping in another part of the case is rejected, aligned release installs once',()=>{const a=createAssembly();a.select('board');assert.equal(a.drop([1,-1,.1]).type,'misaligned');assert.equal(a.index,0);assert.equal(a.errors,1);assert.equal(a.drop([-.45,.55,-.04]).type,'step-complete');assert.equal(a.index,1);assert.equal(a.drop([-.45,.55,0]).type,'wrong-operation');assert.equal(a.index,1);});
test('snap compares component centres, not the full footprint of a large board',()=>{const s=createAssembly().step;assert.equal(assessPlacement(s,[-.30,.65,-.12]).aligned,true);assert.equal(assessPlacement(s,[.30,.65,-.12]).aligned,false);});
test('all carried components have an orientation; cables use keyed destination instead',()=>{const s=createAssembly().step;assert.equal(assessPlacement(s,s.targets[0].position,90).reason,'orientation');assert.equal(assessPlacement(s,s.targets[0].position,360).aligned,true);});
test('invalid coordinates and a wrong depth cannot trigger snap',()=>{const s=createAssembly().step;for(const point of [null,[],[NaN,0,0],[0,Infinity,0],[0,0],[0,0,0,0]])assert.equal(assessPlacement(s,point).aligned,false);assert.equal(assessPlacement(s,[-.45,.55,3]).aligned,false);});
test('wrong dragged component is rejected even over the correct destination',()=>{const a=createAssembly();a.select('gpu');assert.equal(a.drop(a.step.targets[0].position).type,'wrong-item');assert.equal(a.index,0);});
test('installed component leaves the hands and cannot complete the next operation by another drop',()=>{const a=createAssembly();a.select('board');a.drop(a.step.targets[0].position);assert.equal(a.selected,null);assert.equal(a.drop([-.45,.55,0]).type,'wrong-operation');assert.equal(a.index,1);});
