const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const rad=d=>d*Math.PI/180;
const wrap=d=>((d+180)%360+360)%360-180;
const validPoint=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
export const VIEW_LIMITS=Object.freeze({minDistance:1.15,maxDistance:20,maxPitch:85});
export function createInspectionState({distance=9.7,pitch=-9,yaw=-24,roll=-5,baseY=-.3}={}){
  const home={distance,pitch,yaw,roll,baseY};
  return{...home,focus:[0,0,0],pan:[0,0],focused:false,home};
}
export function resetInspection(state){return{...state,...state.home,focus:[0,0,0],pan:[0,0],focused:false};}
export function rotatePoint([x,y,z],state){
  const a=rad(state.pitch),b=rad(state.yaw),c=rad(state.roll);
  const x1=x*Math.cos(c)-y*Math.sin(c),y1=x*Math.sin(c)+y*Math.cos(c);
  // A-Frame entities use YXZ Euler order: apply roll, pitch, then yaw.
  const y2=y1*Math.cos(a)-z*Math.sin(a),z2=y1*Math.sin(a)+z*Math.cos(a);
  return[x1*Math.cos(b)+z2*Math.sin(b),y2,-x1*Math.sin(b)+z2*Math.cos(b)];
}
export function inspectionPose(state){const p=rotatePoint(state.focus,state);return[state.pan[0]-p[0],state.baseY+state.pan[1]-p[1],-p[2]];}
export function rotateInspection(state,dx,dy){
  if(!Number.isFinite(dx)||!Number.isFinite(dy))return state;
  return{...state,yaw:wrap(state.yaw+dx*.35),pitch:clamp(state.pitch+dy*.35,-VIEW_LIMITS.maxPitch,VIEW_LIMITS.maxPitch)};
}
export function panInspection(state,dx,dy,height,fov=40){
  if(![dx,dy,height].every(Number.isFinite)||height<=0)return state;
  const perPixel=2*state.distance*Math.tan(rad(fov/2))/height;
  return{...state,pan:[clamp(state.pan[0]+dx*perPixel,-25,25),clamp(state.pan[1]-dy*perPixel,-25,25)]};
}
export function zoomInspection(state,factor,anchor=null){
  if(!Number.isFinite(factor)||factor<=0)return state;
  const distance=clamp(state.distance*factor,VIEW_LIMITS.minDistance,VIEW_LIMITS.maxDistance);
  const next={...state,distance,pan:[...state.pan]};
  if(validPoint(anchor)&&anchor.every(n=>Math.abs(n)<12)){
    const r=rotatePoint(anchor,state),p=inspectionPose(state),world=r.map((n,i)=>n+p[i]);
    const oldDepth=state.distance-world[2],newDepth=distance-world[2];
    if(oldDepth>.25&&newDepth>.25){const ratio=newDepth/oldDepth;next.pan=[clamp(next.pan[0]+world[0]*(ratio-1),-25,25),clamp(next.pan[1]+world[1]*(ratio-1),-25,25)];}
  }
  return next;
}
export function wheelFactor(delta,mode=0,height=700){
  if(!Number.isFinite(delta))return 1;
  const pixels=delta*(mode===1?16:mode===2?height:1);
  return Math.exp(clamp(pixels,-1200,1200)*.0012);
}
export function focusInspection(state,point,size=[.38,.38],aspect=1,narrow=false){
  if(!validPoint(point))return state;
  const coverage=.62,tan=Math.tan(rad(20)),ratio=Math.max(.3,aspect);
  const distance=clamp(Math.max(1.6,size[0]/(2*tan*coverage*ratio),size[1]/(2*tan*coverage)),1.6,18);
  const u=narrow?.67:.58,v=narrow?.27:.42,half=distance*tan;
  return{...state,pitch:state.home.pitch,yaw:state.home.yaw,roll:state.home.roll,focus:[...point],distance,baseY:0,pan:[(u-.5)*2*half*ratio,(.5-v)*2*half],focused:true};
}
