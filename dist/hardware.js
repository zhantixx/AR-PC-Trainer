const T=AFRAME.THREE;
const palette={'#4b574c':'#333940','#27322c':'#24292f','#1c2822':'#171c21','#202927':'#151a20','#3c4840':'#2e343c','#111b18':'#090c10','#7e8b72':'#30363d','#c6d0b7':'#737b85','#9aba70':'#515c68','#25332c':'#1d232a','#9da98c':'#78818b','#222d27':'#191e24','#8e9b86':'#8e969e','#8b9985':'#aab0b8','#bec6ba':'#bdc2c9','#c8cdc2':'#dde0e5','#26363c':'#1b242a','#2e5d60':'#163b39','#aa8b5f':'#ae7249','#bb9053':'#ad7449','#17272d':'#11171b','#24373a':'#20272c','#15271a':'#10201a','#252d29':'#242a30','#5a6158':'#626d76','#9ea695':'#42494f','#697b67':'#737b80'};
const materials=new Map();
let brushed;
function brushTexture(){
  if(brushed)return brushed;
  const c=document.createElement('canvas');c.width=256;c.height=256;const ctx=c.getContext('2d');ctx.fillStyle='#888';ctx.fillRect(0,0,256,256);
  for(let y=0;y<256;y++){const a=(Math.sin(y*13.31)*.5+.5)*.16;ctx.fillStyle=`rgba(255,255,255,${a})`;ctx.fillRect(0,y,256,1);}
  brushed=new T.CanvasTexture(c);brushed.wrapS=brushed.wrapT=T.RepeatWrapping;brushed.repeat.set(3,3);return brushed;
}
export function hardwareMaterial(color,metal=.3,rough=.6){
  color=palette[color]??color;const key=color+'/'+metal+'/'+rough;
  if(!materials.has(key)){const m=new T.MeshStandardMaterial({color,metalness:metal,roughness:metal>.65?Math.min(rough,.38):rough,envMapIntensity:.85});if(metal>.65){m.roughnessMap=brushTexture();m.bumpMap=brushed;m.bumpScale=.0012;}m.userData.shared=true;materials.set(key,m);}
  return materials.get(key);
}
export function bevelGeometry(w,h,d){
  const r=Math.min(.028,w*.13,h*.13,d*.25);
  if(r<.007)return new T.BoxGeometry(w,h,d);
  const x=-w/2+r,y=-h/2+r,sw=w-2*r,sh=h-2*r,s=new T.Shape();
  s.moveTo(x,y);s.lineTo(x+sw,y);s.lineTo(x+sw,y+sh);s.lineTo(x,y+sh);s.closePath();
  const g=new T.ExtrudeGeometry(s,{depth:d-2*r,bevelEnabled:true,bevelThickness:r,bevelSize:r,bevelSegments:2,steps:1,curveSegments:2});g.translate(0,0,-d/2+r);g.computeVertexNormals();return g;
}
export function hbox(g,w,h,d,x,y,z,color,metal=.3){const m=new T.Mesh(bevelGeometry(w,h,d),hardwareMaterial(color,metal));m.position.set(x,y,z);g.add(m);return m;}
export function hcyl(g,r,d,x,y,z,color,metal=.6){const m=new T.Mesh(new T.CylinderGeometry(r,r,d,24),hardwareMaterial(color,metal));m.rotation.x=Math.PI/2;m.position.set(x,y,z);g.add(m);return m;}
export function hlabel(g,label,x,y,z,w=.7,color='#aeb8c0',small=''){
  const c=document.createElement('canvas');c.width=768;c.height=160;const ctx=c.getContext('2d');ctx.clearRect(0,0,768,160);ctx.fillStyle=color;ctx.textAlign='center';ctx.font='500 48px monospace';ctx.fillText(label,384,small?67:99);if(small){ctx.font='25px monospace';ctx.fillText(small,384,118);}
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;const m=new T.Mesh(new T.PlaneGeometry(w,w*160/768),new T.MeshStandardMaterial({map,transparent:true,depthWrite:false,roughness:.6,metalness:0}));m.position.set(x,y,z);g.add(m);return m;
}
export function hardwareFan(parent,x,y,z,r=.44){
  const g=new T.Group();parent.add(g);g.position.set(x,y,z);
  hbox(g,r*2.25,r*2.25,.11,0,0,0,'#15191e',.15);hcyl(g,r,.12,0,0,.07,'#080b0e',.05);
  const lip=new T.Mesh(new T.TorusGeometry(r,.017,6,48),hardwareMaterial('#59616b',.7));lip.position.z=.14;g.add(lip);
  const rotor=new T.Group();rotor.position.z=.15;g.add(rotor);
  const s=new T.Shape();s.moveTo(r*.15,0);s.quadraticCurveTo(r*.48,-r*.10,r*.86,r*.24);s.quadraticCurveTo(r*.93,r*.43,r*.75,r*.51);s.quadraticCurveTo(r*.5,r*.19,r*.13,r*.15);s.closePath();
  const blade=new T.ExtrudeGeometry(s,{depth:.016,bevelEnabled:true,bevelThickness:.004,bevelSize:.004,bevelSegments:1,steps:1,curveSegments:8});
  for(let i=0;i<9;i++){const b=new T.Mesh(blade,hardwareMaterial('#343b44',.08,.5));b.rotation.z=i*Math.PI*2/9;rotor.add(b);}
  hcyl(rotor,r*.24,.06,0,0,.015,'#20262d',.2);hcyl(rotor,r*.13,.012,0,0,.052,'#68717c',.65);
  for(const sx of [-1,1])for(const sy of [-1,1]){const px=sx*r*.98,py=sy*r*.98;hcyl(g,.025,.018,px,py,.075,'#8f969d',.8);hbox(g,.029,.006,.004,px,py,.087,'#11161b');}
  return{g,rotor};
}
export function smallPart(id){
  const g=new T.Group();
  if(id==='cpu'){
    hbox(g,.65,.65,.045,0,0,0,'#244834');hbox(g,.55,.55,.07,0,0,.052,'#b7bec3',.88);
    for(const x of [-.29,.29])for(let i=0;i<6;i++)hbox(g,.035,.023,.012,x,-.23+i*.09,-.02,'#bca455',.8);
    hlabel(g,'CORE / LAB',0,.07,.09,.40,'#505963','LGA · DESKTOP CPU');
    const shape=new T.Shape();shape.moveTo(-.23,-.23);shape.lineTo(-.16,-.23);shape.lineTo(-.23,-.16);shape.closePath();const tri=new T.Mesh(new T.ShapeGeometry(shape),hardwareMaterial('#bda24e',.7));tri.position.z=.091;g.add(tri);
  }else if(id==='ram'){
    hbox(g,.065,1.39,.26,0,0,.12,'#183c2d');
    for(let i=0;i<8;i++){hbox(g,.022,.12,.13,-.048,-.59+i*.17,.14,'#12171c',.05);hbox(g,.022,.12,.13,.048,-.59+i*.17,.14,'#12171c',.05);}
    hbox(g,.105,1.26,.055,0,0,.275,'#303943',.72);hbox(g,.07,1.19,.012,0,0,.31,'#777f89',.75);
    hlabel(g,'DDR4  /  8GB',0,0,.32,.71,'#d6dadd');
    for(let i=0;i<20;i++)hbox(g,.075,.032,.012,0,-.61+i*.064,-.01,'#bea95f',.8);
  }else if(id==='ssd'){
    hbox(g,1.08,.27,.028,0,0,0,'#183d33');
    for(const x of [-.35,-.08])hbox(g,.22,.22,.025,x,0,.024,'#151a1f',.1);
    hbox(g,.40,.23,.013,.24,0,.027,'#d8dad7');hlabel(g,'NVMe · 1 TB',.24,.02,.036,.37,'#2c343d','PCIe  /  M.2 2280');
    for(let i=0;i<8;i++)hbox(g,.045,.018,.006,.50,-.105+i*.03,.018,'#c1a45c',.8);
    hcyl(g,.035,.008,-.49,0,.018,'#aeb6bc',.8);hcyl(g,.016,.009,-.49,0,.025,'#1c262b',.1);
  }return g;
}
function perforationTexture(){const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,256,256);ctx.fillStyle='#000';for(let y=8;y<256;y+=16)for(let x=8;x<256;x+=16){ctx.beginPath();ctx.arc(x+(y%32?0:8),y,4.5,0,Math.PI*2);ctx.fill();}const map=new T.CanvasTexture(c);map.wrapS=map.wrapT=T.RepeatWrapping;return map;}
export function decorateCase(root,{compact=false,laptop=false}={}){
  if(laptop){
    for(const x of [-2.14,2.14])for(const y of [-1.35,1.36])hbox(root,.29,.13,.04,x,y,-.29,'#151a20',.05);
    for(let i=0;i<17;i++)hbox(root,.11,.018,.035,-1.9+i*.12,1.44,.11,'#0a1118',.1);
    for(const x of [-2.28,2.28])for(let j=0;j<3;j++)hbox(root,.045,.18,.07,x,.67-j*.3,.025,'#0c131a',.3);
    return;
  }
  for(const y of [.84,-.28,-1.38]){
    const slot=new T.Mesh(new T.TorusGeometry(.18,.055,6,24),hardwareMaterial('#10151a',.05));slot.scale.set(.70,1.5,1);slot.position.set(.91,y,-.49);root.add(slot);
  }
  for(const x of [-1.74,1.73])for(const y of [-2.24,2.24])hcyl(root,.035,.02,x,y,.63,'#9ca5ad',.8);
  for(let i=0;i<6;i++)hbox(root,.28,.025,.05,-1.65,-.72-i*.14,-.18,'#626c75',.8);
  const meshMaterial=new T.MeshStandardMaterial({color:compact?'#b4bac2':'#303740',metalness:.65,roughness:.52,alphaMap:perforationTexture(),alphaTest:.4,side:T.DoubleSide});
  const vent=new T.Mesh(new T.PlaneGeometry(.35,compact?4.30:4.65),meshMaterial);vent.position.set(1.63,0,.64);root.add(vent);
  hbox(root,.16,.16,.04,1.64,2.12,.69,'#10161c');hcyl(root,.045,.009,1.64,2.12,.716,'#a1c7ca',.7);
  for(let i=0;i<2;i++)hbox(root,.15,.047,.025,1.64,1.83-i*.16,.72,'#111923');
  hbox(root,1.6,.25,.038,-.55,-2.21,.027,'#343b41');
  for(const x of [-1.27,.17])hbox(root,.065,.26,.67,x,-2.21,-.29,'#343b41');
  hlabel(root,compact?'CORE / mATX':'FORGE / ATX',-.55,-2.21,.06,1.25,'#78848e','PRECISION ASSEMBLY / LAB SERIES');
}
export function decorateComponent(id,g,{laptop=false}={}){
  if(id==='psu'){
    hlabel(g,'MODULAR POWER',-.21,-1.47,.39,.64,'#bbc1c7',laptop?'':'ATX / DC OUTPUT');
    for(let i=0;i<7;i++)hbox(g,.34,.012,.015,.08,-1.65+i*.055,.39,'#0a1015');
    for(let i=0;i<3;i++){hbox(g,.18,.09,.035,.11,-1.63-i*.13,.39,'#1b222a');for(let j=0;j<3;j++)hbox(g,.026,.028,.009,.05+j*.05,-1.63-i*.13,.415,'#8d7e59',.7);}
  }else if(id==='gpu'){
    for(let i=0;i<10;i++)hbox(g,.12,.01,.025,-1.21+i*.17,-.35,.43,'#5a636e',.7);
    hbox(g,1.04,.085,.044,-.69,-.995,.20,'#16332b');for(let i=0;i<20;i++)hbox(g,.031,.055,.007,-1.16+i*.049,-1.016,.224,'#b9a15b',.8);
    hbox(g,.075,.69,.035,-1.49,-.66,.25,'#89939d',.85);hlabel(g,'PCIe GRAPHICS',.02,-.36,.46,.86,'#acb8c1');
  }else if(id==='cooler'){
    const cx=laptop?-.85:-.615,cy=laptop?.6:1.015;
    for(let i=0;i<3;i++){const curve=new T.CatmullRomCurve3([new T.Vector3(cx-.45,cy-.35+i*.11,.08),new T.Vector3(cx-.56,cy-.35+i*.11,.19),new T.Vector3(cx-.43,cy+.32,.40)]);g.add(new T.Mesh(new T.TubeGeometry(curve,14,.022,6,false),hardwareMaterial('#aa744b',.85)));}
  }else if(id==='battery')hlabel(g,'RECHARGEABLE Li-ION',0,-1.10,.30,1.6,'#a6adb3','54 Wh  /  SERVICE PACK  /  DO NOT PUNCTURE');
  else if(id==='wifi')for(const x of [1.08,1.37])hcyl(g,.025,.015,x,-.12,.27,'#bea45c',.8);
}
export function decorateBoard(root){
  const geometry=new T.BoxGeometry(.04,.025,.02),m=hardwareMaterial('#a5a296',.6),instances=new T.InstancedMesh(geometry,m,72),matrix=new T.Matrix4();
  for(let i=0;i<72;i++){const x=-1.08+(i%12)*.16,y=-.28-Math.floor(i/12)*.105;matrix.makeTranslation(x,y,.07);instances.setMatrixAt(i,matrix);}root.add(instances);
  for(const [x,y] of [[-.22,.62],[.94,-1.03]]){hbox(root,.61,.61,.012,x,y,.051,'#26382f');}
  hlabel(root,'B660 / REV. 2',-.24,-1.54,.075,.83,'#aab8aa');
}
export function installStudio(scene){
  const renderer=scene.renderer;if(!renderer)return null;
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
  const room=new T.Scene(),shell=new T.Mesh(new T.BoxGeometry(12,12,12),new T.MeshBasicMaterial({color:'#343941',side:T.BackSide}));room.add(shell);
  function panel(w,h,x,y,z,ry=0,rx=0){const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(3.5,3.5,3.5),side:T.DoubleSide}));m.position.set(x,y,z);m.rotation.set(rx,ry,0);room.add(m);}
  panel(3,8,-4,1,1,Math.PI/2);panel(3,7,4,1,1,-Math.PI/2);panel(5,3,0,4,0,0,Math.PI/2);panel(1,6,0,0,5);
  const gen=new T.PMREMGenerator(renderer),env=gen.fromScene(room,.04);scene.object3D.environment=env.texture;gen.dispose();room.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
  return{dispose(){env.dispose();}};
}
export function disposeHardware(g){g?.traverse(o=>{o.geometry?.dispose();if(o.material&&!o.material.userData?.shared){for(const key of ['map','alphaMap'])o.material[key]?.dispose();o.material.dispose();}});}
