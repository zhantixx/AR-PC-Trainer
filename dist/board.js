import { PARTS } from './core.js';

const THREE = window.AFRAME.THREE;
const materials = new Map();
function material(color, metalness = 0.25, roughness = 0.65) {
  const key = `${color}/${metalness}/${roughness}`;
  if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({ color, metalness, roughness }));
  return materials.get(key);
}
function box(group, w, h, d, x, y, z, color, metal = .25) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material(color, metal));
  mesh.position.set(x, y, z); group.add(mesh); return mesh;
}
function cylinder(group, radius, height, x, y, z, color) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 16), material(color, .6));
  mesh.rotation.x = Math.PI / 2; mesh.position.set(x, y, z); group.add(mesh); return mesh;
}
function label(group, text, x, y, z, width, color = '#b5c1a4') {
  const c = document.createElement('canvas'); c.width = 512; c.height = 80;
  const ctx = c.getContext('2d'); ctx.fillStyle = color; ctx.font = '500 36px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';ctx.fillText(text, 256, 40);
  const texture = new THREE.CanvasTexture(c); texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, width * 80 / 512), new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }));
  mesh.position.set(x,y,z);group.add(mesh);return mesh;
}
function pcbTexture() {
  const c = document.createElement('canvas'); c.width = 1300; c.height = 1560;
  const ctx = c.getContext('2d'); ctx.fillStyle = '#253729'; ctx.fillRect(0,0,c.width,c.height);
  let seed = 17; const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i=0;i<140;i++) {
    const x=Math.floor(random()*125)*10+20, y=Math.floor(random()*152)*10+20;
    const dx=(random()-.5)*400, dy=(random()-.5)*400;
    ctx.strokeStyle = i%4===0 ? '#78865855' : '#60754d48';ctx.lineWidth=i%3===0?2:1;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+dx*.6,y);ctx.lineTo(x+dx,y+dy*.4);ctx.lineTo(x+dx,y+dy);ctx.stroke();
    ctx.fillStyle='#8f9d6159';ctx.beginPath();ctx.arc(x,y,3,0,Math.PI*2);ctx.fill();
  }
  ctx.strokeStyle='#8d9e703b';ctx.lineWidth=3;ctx.strokeRect(14,14,1272,1532);
  ctx.fillStyle='#bdc8a6';ctx.font='bold 63px monospace';ctx.fillText('PC / LAB',120,1410);ctx.font='18px monospace';ctx.fillStyle='#879a78';ctx.fillText('B660 • LEARNING EDITION',124,1450);
  const texture = new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;return texture;
}
function heatsink(group, x, y, w, h) {
  box(group,w,h,.15,x,y,.17,'#252d29',.75);
  for(let i=0;i<7;i++) box(group,w/13,h,.09,x-w/2+w*(i+.5)/7,y,.28,'#5a6158',.8);
}

AFRAME.registerComponent('pc-board', {
  schema:{assembly:{default:false}},
  init() {
    this.parts = {}; this.animations = []; this.hintUntil = 0;
    const g=new THREE.Group();this.el.setObject3D('board',g);this.group=g;
    box(g,2.9,3.5,.08,0,0,0,'#15271a');
    const face=new THREE.Mesh(new THREE.PlaneGeometry(2.88,3.48),new THREE.MeshStandardMaterial({map:pcbTexture(),roughness:.8,metalness:.18}));face.position.z=.042;g.add(face);
    for(const x of [-1.32,1.32])for(const y of [-1.61,1.59]){cylinder(g,.065,.015,x,y,.055,'#b5b59c');cylinder(g,.027,.018,x,y,.065,'#101a13');}
    // I/O stack, power delivery and passive cooling.
    for(const [y,h] of [[1.28,.34],[.84,.32],[.38,.32],[-.08,.32]]) {
      box(g,.32,h,.28,-1.37,y,.17,'#9da49b',.8);box(g,.025,h*.65,.15,-1.545,y,.17,'#263232');
    }
    box(g,.32,.52,.25,-1.35,-.62,.17,'#262e2c');
    for(let i=0;i<3;i++)cylinder(g,.045,.12,-1.38,-.47-i*.15,.35,['#7c9d77','#718c9b','#b8a180'][i]);
    heatsink(g,-.22,1.44,1.32,.32);heatsink(g,-.92,.63,.32,1.12);
    for(let i=0;i<7;i++){box(g,.105,.14,.08,-.72+i*.17,1.17,.1,'#464c43',.6);box(g,.08,.07,.05,-.74+i*.17,1.31,.1,'#171f1a');}
    for(let i=0;i<6;i++) cylinder(g,.045,.10,-.64+i*.17,1.02,.13,'#879183');
    // LGA socket, pins and retention frame.
    box(g,.87,.87,.06,-.22,.62,.09,'#a1a69a',.8);box(g,.71,.71,.03,-.22,.62,.13,'#323a2c');
    for(let i=0;i<11;i++)box(g,.018,.61,.008,-.52+i*.06,.62,.15,'#a39252',.7);
    box(g,.037,.82,.04,-.69,.62,.17,'#c5c9bb',.9);box(g,.17,.035,.04,-.63,.21,.17,'#c5c9bb',.9);
    label(g,'LGA 1700',-.22,.07,.062,.68);
    // DDR4 channels with end latches and contact strips.
    for(const x of [.94,1.18]) {
      box(g,.115,1.55,.10,x,.62,.1,'#111b16');box(g,.027,1.40,.012,x,.62,.16,'#b09c5c',.7);
      for(const y of [-.19,1.43])box(g,.14,.10,.15,x,y,.16,'#9ea695',.5);
    }
    label(g,'DDR4',.97,-.40,.06,.55);
    // ATX power connector.
    box(g,.13,.68,.16,1.35,.10,.15,'#202a22');
    for(let i=0;i<8;i++)box(g,.055,.036,.015,1.35,-.18+i*.08,.24,'#a0a794');
    // M.2 standoff and edge socket.
    box(g,.13,.36,.10,.45,-.44,.10,'#a69f7e',.6);box(g,.04,.29,.02,.38,-.44,.17,'#121c16');
    cylinder(g,.055,.05,-.74,-.44,.08,'#a99a61');cylinder(g,.02,.055,-.74,-.44,.09,'#182117');
    label(g,'M.2 / NVMe',-.18,-.76,.061,.78);
    for(const y of [-1.02,-1.40]) {
      box(g,1.45,.13,.10,-.30,y,.11,'#151e19');box(g,1.32,.028,.015,-.33,y,.17,'#a69c73',.6);box(g,.08,.19,.13,.45,y,.15,'#818c7c');
    }
    label(g,'PCIe x16',-.3,-1.19,.061,.60);
    heatsink(g,.95,-1.03,.48,.58);label(g,'B660',.95,-1.03,.345,.35);
    for(let i=0;i<4;i++)box(g,.17,.16,.16,.64+i*.20,-1.52,.13,'#414d40');
    cylinder(g,.19,.08,-1.01,-1.12,.11,'#9da898');cylinder(g,.16,.085,-1.01,-1.12,.12,'#697b67');label(g,'CR2032',-1.01,-1.12,.17,.29);
    // Small SMD components, headers and audio capacitors.
    for(let i=0;i<18;i++) {
      const x=-1.05+(i%6)*.21,y=-.14-Math.floor(i/6)*.11;
      box(g,.07,.04,.025,x,y,.07,i%3===0?'#a3a68b':'#111c17');
    }
    for(let i=0;i<7;i++)cylinder(g,.036,.09,-1.25,-.86-i*.105,.12,'#b8ac68');
    for(let i=0;i<12;i++){box(g,.036,.08,.05,-.91+i*.11,-1.63,.095,'#b4aa6f');}
    label(g,'CPU',-.22,1.09,.21,.28,'#d0e4b4');
    this.zones={};
    for(const [id,p] of Object.entries(PARTS)) {
      const zone=document.createElement('a-box');if(!this.data.assembly)zone.classList.add('socket');zone.dataset.socket=id;
      zone.setAttribute('position',p.position.join(' '));zone.setAttribute('width',p.size[0]);zone.setAttribute('height',p.size[1]);zone.setAttribute('depth',p.size[2]);
      zone.setAttribute('material','shader: flat; color: #bff477; opacity: 0.24; transparent: true; depthWrite: false');
      if(this.data.assembly)zone.setAttribute('visible',false);
      zone.addEventListener('click',()=>this.el.sceneEl.emit('socket-click',{id}));
      zone.addEventListener('mouseenter',()=>zone.setAttribute('material','opacity',.52));
      zone.addEventListener('mouseleave',()=>zone.setAttribute('material','opacity',.24));
      this.el.append(zone);this.zones[id]=zone;
    }
    this.el.sceneEl.emit('board-ready');
  },
  install(id, animate=true) {
    if(this.parts[id])return;
    const p=PARTS[id],g=new THREE.Group();g.position.set(p.position[0],p.position[1],.13);
    if(id==='cpu') {
      box(g,.64,.64,.055,0,0,.035,'#4c6451');box(g,.57,.57,.07,0,0,.09,'#c2c8b8',.85);
      label(g,'PC / LAB',0,.07,.128,.35,'#3d4b39');label(g,'CORE CPU',0,-.07,.128,.32,'#66715f');
      const tri=new THREE.Mesh(new THREE.ConeGeometry(.035,.065,3),material('#d7bd65'));tri.rotation.x=Math.PI/2;tri.rotation.z=.8;tri.position.set(-.23,-.23,.13);g.add(tri);
    } else if(id==='ram') {
      box(g,.07,1.39,.28,0,0,.17,'#375f40');
      for(let i=0;i<7;i++)box(g,.019,.135,.16,-.047,-.58+i*.19,.19,'#121b15');
      box(g,.035,1.18,.025,0,0,.33,'#89967a',.65);label(g,'DDR4',0,0,.345,.35,'#cfddbc');
    } else {
      box(g,1.08,.27,.035,0,0,.05,'#32624b');box(g,.26,.22,.035,-.31,0,.08,'#18281e');
      box(g,.41,.23,.012,.10,0,.08,'#c5ccba');label(g,'NVMe 512 GB',.10,0,.09,.37,'#354c38');
      for(let i=0;i<5;i++)box(g,.035,.025,.015,.49,-.09+i*.045,.08,'#d2bd6a');cylinder(g,.033,.05,-.49,0,.07,'#a7ae9b');
    }
    this.group.add(g);this.parts[id]=g;
    if(animate && !matchMedia('(prefers-reduced-motion: reduce)').matches){g.position.z=.9;this.animations.push({g,start:performance.now()});}
    this.zones[id].setAttribute('visible',false);this.zones[id].classList.remove('socket');
    if(this.el.sceneEl.components.raycaster?.initialized)this.el.sceneEl.components.raycaster.refreshObjects();
  },
  showHint(id) { this.hintId=id;this.hintUntil=performance.now()+6500; },
  resetParts() {
    this.animations=[];this.hintUntil=0;
    for(const g of Object.values(this.parts)){
      g.traverse(o=>{o.geometry?.dispose();if(o.material?.map){o.material.map.dispose();o.material.dispose();}});
      this.group.remove(g);
    }
    this.parts={};
    for(const zone of Object.values(this.zones)){if(!this.data.assembly)zone.classList.add('socket');zone.setAttribute('visible',!this.data.assembly);zone.setAttribute('material','opacity',.24);}
    if(this.el.sceneEl.components.raycaster?.initialized)this.el.sceneEl.components.raycaster.refreshObjects();
  },
  tick() {
    const now=performance.now();
    this.animations=this.animations.filter(a=>{const t=Math.min(1,(now-a.start)/650);a.g.position.z=.13+.77*Math.pow(1-t,3);return t<1;});
    for(const [id,zone] of Object.entries(this.zones)){
      if(this.parts[id])continue;
      const hint=id===this.hintId && now<this.hintUntil;
      const opacity=hint ? .38+Math.sin(now/160)*.23 : .20;
      if(hint || this.wasHint===id)zone.setAttribute('material','opacity',opacity);
      if(hint)this.wasHint=id;else if(this.wasHint===id)this.wasHint=null;
    }
  },
  remove() {
    this.group.traverse(o=>{o.geometry?.dispose();if(o.material?.map){o.material.map.dispose();o.material.dispose();}});
    this.el.removeObject3D('board');
  }
});
