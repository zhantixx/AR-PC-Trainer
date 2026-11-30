import {hardwareMaterial,hbox,hcyl} from './hardware.js';

const T=AFRAME.THREE;

// The contact point is at the origin. The shaft runs along positive Z.
function profile(group,points,color,metal){
  const geometry=new T.LatheGeometry(points.map(([height,radius])=>new T.Vector2(radius,height)),32);
  const mesh=new T.Mesh(geometry,hardwareMaterial(color,metal));
  mesh.rotation.x=Math.PI/2;
  group.add(mesh);
}
function screwdriver(group,precision){
  const r=precision?.079:.14,shaft=precision?.44:.57,accent=precision?'#41869e':'#db9442';
  const tip=precision?.021:.04;
  for(const angle of [0,Math.PI/2]){
    const blade=hbox(group,tip*1.5,tip*.38,.054,0,0,.031,'#8c96a0',.8);
    blade.rotation.z=angle;
  }
  profile(group,[[.043,tip*.70],[.09,tip],[shaft,tip],[shaft+.015,tip*1.6]],'#bdc5ce',.8);
  const shape=precision?[[0,.68],[.035,.94],[.11,.97],[.21,.77],[.46,.82],[.5,.95],[.52,.9]]:
    [[0,.62],[.04,.98],[.11,.84],[.23,.96],[.39,1.04],[.53,.86],[.57,.52]];
  profile(group,shape.map(([z,w])=>[shaft+z,w*r]),'#343c43',.12);
  hcyl(group,r*.96,.045,0,0,shaft+.045,accent,.24);
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    const ridge=hbox(group,r*.25,r*.15,.24,Math.sin(a)*r*.88,Math.cos(a)*r*.88,shaft+.31,precision?'#74848b':'#151b20',.12);
    ridge.rotation.z=-a;
  }
  hcyl(group,r*(precision?1.12:.82),precision?.085:.053,0,0,shaft+.54,accent,.24);
}
export function createWorkshopTool(id){
  const g=new T.Group();
  if(id==='ph0'||id==='ph2')screwdriver(g,id==='ph0');
  if(id==='paste'){
    profile(g,[[0,.009],[.14,.035],[.19,.07],[.22,.085],[.7,.085]],'#bdcbd2',.23);
    hcyl(g,.087,.29,0,0,.44,'#386c74',.12);
    for(let i=0;i<5;i++)hbox(g,.056,.012,.011,0,-.082,.34+.048*i,'#f1f2e7');
    hcyl(g,.14,.032,0,0,.7,'#e1e1dc',.1);
    hcyl(g,.046,.23,0,0,.815,'#d4dbde',.12);
    hcyl(g,.115,.036,0,0,.93,'#38474c',.12);
  }
  if(id==='pick'){
    const shape=new T.Shape();
    shape.moveTo(0,0);shape.quadraticCurveTo(-.29,.31,-.28,.50);
    shape.quadraticCurveTo(0,.66,.28,.50);shape.quadraticCurveTo(.28,.32,0,0);
    const pick=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:.028,bevelThickness:.009,bevelSize:.009,bevelSegments:2}),hardwareMaterial('#429bbc',.08));
    g.add(pick);
    for(let i=0;i<4;i++)hbox(g,.16+i*.026,.012,.009,0,.34+i*.041,.039,'#73bfd1',.06);
  }
  if(id==='wipe'){
    const sheet=new T.PlaneGeometry(.56,.44,14,12),pos=sheet.attributes.position;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i);
      pos.setXYZ(i,x,y+.18,.039*Math.sin(x*19+y*6)+.018*Math.sin(y*21));
    }
    sheet.computeVertexNormals();
    const cloth=new T.MeshStandardMaterial({color:'#cdded9',roughness:1,side:T.DoubleSide});
    const layer=new T.Mesh(sheet,cloth);g.add(layer);
    const fold=layer.clone();fold.rotation.z=.11;fold.position.z=-.028;g.add(fold);
  }
  return g;
}
