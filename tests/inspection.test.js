import test from 'node:test';
import assert from 'node:assert/strict';
import {createInspectionState,rotateInspection,rotatePoint,inspectionPose,panInspection,zoomInspection,wheelFactor,focusInspection,resetInspection,VIEW_LIMITS} from '../dist/inspection-state.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const worldPoint=(s,p)=>{const r=rotatePoint(p,s),t=inspectionPose(s);return r.map((v,i)=>v+t[i]);};
const project=(s,p)=>{const w=worldPoint(s,p);return[w[0]/(s.distance-w[2]),w[1]/(s.distance-w[2])];};

test('rotation covers the full horizontal turn and keeps the view away from the poles',()=>{
  const s=createInspectionState();const a=rotateInspection(s,1000,1000);assert.ok(a.yaw>=-180&&a.yaw<180);assert.equal(a.pitch,85);assert.equal(rotateInspection(s,0,-10000).pitch,-85);near(rotateInspection(s,360/.35,0).yaw,s.yaw);assert.equal(rotateInspection(s,NaN,0),s);
});
test('inspection rotation uses the same YXZ convention as A-Frame entities',()=>{
  let p=rotatePoint([1,0,0],{pitch:0,yaw:90,roll:0});near(p[0],0);near(p[2],-1);
  p=rotatePoint([0,1,0],{pitch:90,yaw:0,roll:0});near(p[1],0);near(p[2],1);
  p=rotatePoint([0,1,0],{pitch:90,yaw:90,roll:0});near(p[0],1);near(p[1],0);near(p[2],0);
});
test('the focused component stays in the same screen position while orbiting',()=>{
  let s=focusInspection(createInspectionState(),[-.6,1,.2],[.38,.38],1.1);const before=worldPoint(s,s.focus);s=rotateInspection(s,275,120);const after=worldPoint(s,s.focus);before.forEach((v,i)=>near(v,after[i]));
});
test('wheel zoom keeps the point under the mouse fixed in perspective',()=>{
  const s=rotateInspection(createInspectionState(),80,-50),point=[.6,.7,.15];const before=project(s,point),after=project(zoomInspection(s,.7,point),point);before.forEach((v,i)=>near(v,after[i]));
});
test('zoom is clamped and invalid input cannot make the pose non-finite',()=>{
  const s=createInspectionState();assert.equal(zoomInspection(s,1e-6).distance,VIEW_LIMITS.minDistance);assert.equal(zoomInspection(s,1e6).distance,VIEW_LIMITS.maxDistance);assert.equal(zoomInspection(s,NaN),s);assert.equal(zoomInspection(s,-1),s);assert.ok(inspectionPose(zoomInspection(s,.5,[Infinity,0,0])).every(Number.isFinite));
});
test('wheel pixels, line units and page units have consistent scale',()=>{
  near(wheelFactor(3,1),wheelFactor(48));near(wheelFactor(1,2,700),wheelFactor(700));assert.equal(wheelFactor(NaN),1);assert.ok(wheelFactor(-100)<1);assert.ok(wheelFactor(100)>1);
});
test('panning follows screen axes and scales with viewing distance',()=>{
  const s=createInspectionState(),a=panInspection(s,50,30,700),b=panInspection({...s,distance:s.distance*2},50,30,700);assert.ok(a.pan[0]>0&&a.pan[1]<0);near(b.pan[0],a.pan[0]*2);assert.equal(panInspection(s,50,30,0),s);assert.deepEqual(s.pan,[0,0]);
});
test('focus frames a board and enlarges a screw while clearing the mobile tool panel',()=>{
  const home=createInspectionState();const screw=focusInspection(home,[1,1,.2],[.38,.38],.6,true);assert.equal(screw.distance,1.6);assert.ok(screw.pan[0]>0&&screw.pan[1]>0);assert.equal(screw.focused,true);const board=focusInspection(home,[0,0,0],[2.18,2.6],.6,true);assert.ok(board.distance>screw.distance);assert.ok(board.distance<=18);
});
test('reset restores the correct per-model view after rotation, zoom, focus and pan',()=>{
  const home=createInspectionState({distance:12.2,pitch:-12,roll:-7,baseY:-.55});let s=focusInspection(home,[1,1,.4],[.4,.4],.6,true);s=rotateInspection(s,200,50);s=panInspection(s,50,-30,500);s=zoomInspection(s,.5);const restored=resetInspection(s);assert.equal(restored.distance,12.2);assert.equal(restored.pitch,-12);assert.equal(restored.yaw,-24);assert.equal(restored.roll,-7);inspectionPose(restored).forEach((n,i)=>near(n,[0,-.55,0][i]));assert.equal(restored.focused,false);
});
