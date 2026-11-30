import {createWorkshopTool} from './workshop-tools.js';
import './board.js';
import {MODELS,TOOLS} from './assembly-data.js';
import {hardwareMaterial,bevelGeometry,hardwareFan,smallPart,decorateCase,decorateComponent,installStudio,disposeHardware,hbox,hlabel} from './hardware.js';
const T=AFRAME.THREE;
const mats=new Map();
function mat(color,metal=.3,rough=.6){return hardwareMaterial(color,metal,rough);}
function box(g,w,h,d,x,y,z,color,metal=.3){const m=new T.Mesh(bevelGeometry(w,h,d),mat(color,metal));m.position.set(x,y,z);g.add(m);return m;}
function cyl(g,r,h,x,y,z,color){const m=new T.Mesh(new T.CylinderGeometry(r,r,h,24),mat(color,.6));m.rotation.x=Math.PI/2;m.position.set(x,y,z);g.add(m);return m;}
function group(parent){const g=new T.Group();parent.add(g);return g;}
function text(g,str,x,y,z,w=.8,color='#c4d8b5'){
  const c=document.createElement('canvas');c.width=512;c.height=96;const ctx=c.getContext('2d');ctx.font='500 38px Segoe UI, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(str,256,48);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  const mesh=new T.Mesh(new T.PlaneGeometry(w,w*96/512),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));mesh.position.set(x,y,z);g.add(mesh);return mesh;
}
function oakSurface(width,depth){
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=512;
  const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(canvas.width,canvas.height);
  let seed=7129;
  for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){
    const plank=Math.floor(y/64);
    const grain=y+.019*x+3.2*Math.sin(x*.008+plank)+1.6*Math.sin(x*.018+y*.025);
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const tone=9*Math.sin(grain*.76)+5*Math.sin(grain*.29)+3*Math.sin(grain*2.9)+
      5*Math.sin(plank*2.1)+(seed/4294967296-.5)*9-(y%64===0?25:0);
    const index=(y*canvas.width+x)*4;
    pixels.data.set([168+tone,111+tone*.80,67+tone*.58,255],index);
  }
  ctx.putImageData(pixels,0,0);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return new T.Mesh(new T.BoxGeometry(width,depth,.21),new T.MeshStandardMaterial({map,roughness:.68,metalness:0}));
}
function wire(g,points,color='#819363',radius=.025){const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));const m=new T.Mesh(new T.TubeGeometry(curve,20,radius,6,false),mat(color,.2));g.add(m);return m;}
function fan(parent,x,y,z,r=.44){
  return hardwareFan(parent,x,y,z,r);
}
function fastener(parent,p,color='#c1c8b6'){
  const g=group(parent);g.position.set(...p);cyl(g,.065,.045,0,0,0,color);box(g,.075,.014,.008,0,0,.028,'#263025');box(g,.014,.075,.008,0,0,.029,'#263025');return g;
}
function release(g){disposeHardware(g);}

AFRAME.registerComponent('assembly-view',{
  schema:{model:{default:'tower'},workshop:{default:false}},
  init(){
    this.model=MODELS[this.data.model];this.groups={};this.rotors=[];this.fasteners=new Map();this.hotspots=[];this.lastDone=new Set();this.animations=[];this.cutaway=false;this.driverAngle=0;
    this.root=new T.Group();this.el.setObject3D('unit',this.root);
    if(this.model.form==='laptop')this.buildLaptop();else this.buildDesktop();
    decorateCase(this.root,{compact:this.model.form==='compact',laptop:this.model.form==='laptop'});
    for(const [id,g] of Object.entries(this.groups))decorateComponent(id,g,{laptop:this.model.form==='laptop'});
    if(this.groups.gpu){
      // Rotate the whole card, including the heatsink decoration, onto its PCIe edge.
      const gpu=this.groups.gpu,card=new T.Group();card.add(...gpu.children.slice());gpu.add(card);
      card.rotation.x=Math.PI/2;card.position.set(0,-.30,.885);
      box(gpu,.13,.50,.78,-1.46,-.58,.20,'#8c969e',.8);
      box(gpu,.34,.50,.055,-1.60,-.58,.584,'#8c969e',.8);
      box(gpu,.19,.19,.18,.53,-.58,.55,'#20262d');
    }
    if(this.model.id==='service')this.buildBench();
    if(this.data.workshop)this.buildWorktable();
    this.buildDriver();
    this.el.sceneEl.emit('assembly-ready',{view:this});
  },
  studio(){this.studioEnvironment=installStudio(this.el.sceneEl);},
  part(id){const g=group(this.root);this.groups[id]=g;g.visible=false;return g;},
  buildDesktop(){
    const compact=this.model.form==='compact',h=compact?4.65:5,edge=compact?'#bec6ba':'#4b574c',front=compact?'#c8cdc2':'#27322c';
    const shell=group(this.root);
    box(shell,3.75,h,.09,0,0,-.66,'#1c2822');
    box(shell,.11,h,1.35,-1.85,0,0,edge,.65);box(shell,.11,h,1.35,1.85,0,0,edge,.65);
    box(shell,3.7,.12,1.35,0,h/2,0,edge,.7);box(shell,3.7,.12,1.35,0,-h/2,0,edge,.7);
    box(shell,.42,h-.18,.13,1.54,0,-.36,front,.6);
    for(let i=0;i<(compact?2:3);i++){const f=fan(shell,1.34,compact?.74-i*1.25:1.55-i*1.25,-.12,.39);this.rotors.push(f.rotor);}
    for(let i=0;i<14;i++)box(shell,.22,.025,.13,-1.7,-.9+i*.13,-.05,edge,.7);
    for(const x of [-1.45,1.45])box(shell,.4,.22,.9,x,-h/2-.13,-.1,'#111a15');
    box(shell,2.59,2.89,.045,-.47,.55,-.418,'#454d52',.75);
    for(const x of [-1.60,.67])box(shell,.08,2.85,.20,x,.55,-.52,edge);
    const mounts=this.model.steps.find(step=>step.id==='board-screws').targets;
    for(const {position:[x,y]} of mounts)cyl(shell,.049,.12,x,y,-.337,'#b19b65');
    // Folded front edges carry the side panel and its screw bosses.
    for(const x of [-1.80,1.80])box(shell,.16,h,.31,x,0,.80,edge,.7);
    for(const y of [-h/2,h/2])box(shell,3.64,.13,.31,0,y,.80,edge,.7);
    for(const {position:[x,y]} of this.model.steps.find(step=>step.id==='panel-screws').targets){
      box(shell,.29,.18,.25,x+Math.sign(x)*.085,y,.81,edge);
      cyl(shell,.076,.17,x,y,.94,edge);
    }
    const floor=-h/2+.06;
    for(const x of [-1.43,.18])box(shell,.19,-2.08-floor,.84,x,(floor-2.08)/2,-.10,edge);
    for(const y of [-.81,-.46])box(shell,.38,.12,.87,-1.64,y,.17,edge);
    for(const y of (compact?[.74,-.51]:[1.55,.30,-.95]))box(shell,.81,.12,.23,1.38,y,-.255,edge);
    box(shell,.18,.37,.60,1.30,.40,-.045,'#343b40');
    box(shell,.23,1.25,.47,.94,-1.50,-.125,'#30383b');
    const board=document.createElement('a-entity');board.setAttribute('pc-board','assembly: true');board.setAttribute('position','-.45 .55 -.25');board.setAttribute('scale','.75 .75 .75');
    board.addEventListener('componentinitialized',e=>{if(e.detail.name==='pc-board'&&this.training)this.sync(this.training);});this.el.append(board);this.board=board;
    const lever=this.part('lever');box(lever,.035,.53,.035,-.99,1.01,-.24,'#d0d3bf',.9);
    const film=this.part('film');box(film,.49,.49,.012,-.615,1.015,-.15,'#6cadd0');text(film,'PEEL',-.615,1.015,-.135,.35,'#122b3b');
    const paste=this.part('paste');cyl(paste,.10,.015,-.615,1.015,-.18,'#c4c7c0');
    const cooler=this.part('cooler');
    box(cooler,.46,.46,.104,-.615,1.015,-.050,'#ac7954',.83);
    for(const {position:[x,y]} of this.model.steps.find(step=>step.id==='cooler-screws').targets){
      cyl(cooler,.062,.77,x,y,.18,'#727980');
      box(cooler,.18,.12,.06,x+(x<-.6?.055:-.055),y,.05,'#8e9b86');
    }
    box(cooler,.92,.92,.12,-.615,1.015,.05,'#8e9b86',.8);
    for(let i=0;i<11;i++)box(cooler,.92,.028,.43,-.615,.59+i*.085,.26,'#8b9985',.8);
    const f=fan(cooler,-.615,1.015,.52,.39);this.rotors.push(f.rotor);
    const psu=this.part('psu');box(psu,1.98,.82,.94,-.62,-1.68,-.10,'#222d27',.7);const pf=fan(psu,-.85,-1.68,.42,.29);this.rotors.push(pf.rotor);text(psu,compact?'450 W':'650 W',-.15,-1.64,.44,.43);
    const gpu=this.part('gpu');box(gpu,2.1,.63,.36,-.38,-.66,.16,'#25332c',.7);box(gpu,2.1,.07,.41,-.38,-.31,.2,'#9da98c',.7);
    for(const x of [-.93,-.17]){const gf=fan(gpu,x,-.66,.41,.25);this.rotors.push(gf.rotor);}text(gpu,'GRAPHICS',.42,-.66,.44,.4);
    const panel=this.part('panel');
    this.panelMesh=box(panel,3.53,h-.23,.04,0,0,.96,compact?'#d1d5d4':'#39434c');
    this.panelMesh.material=this.coverMaterial(compact?'#d1d5d4':'#39434c');
    for(let i=0;i<12;i++)box(panel,.17,.025,.012,-1.08+(i%4)*.23,.74-Math.floor(i/4)*.085,.984,compact?'#626e73':'#20272d');
    for(const y of [-h/2+.15,h/2-.15])box(panel,3.53,.06,.06,0,y,.97,edge,.7);
    const ties=this.part('tidy');for(let i=0;i<3;i++)box(ties,.27,.05,.09,.94,-1.35-i*.25,.12,'#bfccaf');
    this.buildCables(false);
  },
  buildLaptop(){
    const base=group(this.root);box(base,4.8,3.3,.22,0,0,-.12,'#798a94',.75);box(base,4.75,3.20,.09,0,.02,-.267,'#a5b5bc',.7);box(base,4.63,3.13,.08,0,0,.035,'#26363c');
    for(const x of [-2.35,2.35])box(base,.08,3.2,.42,x,0,.17,'#becbd0',.8);
    for(const y of [-1.6,1.6])box(base,4.65,.07,.42,0,y,.17,'#becbd0',.8);
    for(const x of [-1.5,1.5]){const hinge=cyl(base,.10,.7,x,1.65,-.06,'#687e88');hinge.rotation.set(0,0,Math.PI/2);}
    text(base,this.model.id==='service'?'NITRO 5 / AN515-46':'NOVA 15 / SERVICE VIEW',0,-1.47,.08,1.7,'#9fb8c1');
    const board=this.part('board');box(board,2.65,1.65,.065,-.65,.46,.10,'#2e5d60');
    for(let i=0;i<20;i++)box(board,.11,.07,.025,-1.82+(i%8)*.28,.9-Math.floor(i/8)*.25,.15,i%3?'#1a3035':'#a4b0a4');
    box(board,.55,.55,.055,-.85,.6,.16,'#adb9ad',.7);text(board,'CPU / BGA',-.85,.6,.20,.43,'#334941');
    for(let i=0;i<3;i++)box(board,.19,.12,.12,-1.98,.82-i*.24,.15,'#a2b3b7',.75);
    text(board,'SYSTEM BOARD',-.6,-.12,.17,1.05);
    box(board,1.39,.79,.062,1.35,.05,.104,'#2e5d60');
    box(board,1.13,.092,.09,-.12,-.205,.17,'#293139');
    box(board,.13,.35,.076,.62,.25,.16,'#343438');
    cyl(board,.055,.036,1.64,.25,.148,'#aa936b');
    box(board,.11,.40,.095,.98,-.28,.16,'#30363b');
    cyl(board,.049,.039,1.47,-.28,.15,'#aa936b');
    for(const x of [-1.65,1.65])cyl(base,.32,.16,x,.95,.153,'#30363b');
    for(const x of [-1.4,1.4])box(base,.74,.59,.046,x,-.99,.093,'#272d32');
    const ram=this.part('ram1');box(ram,1.08,.45,.06,-.12,.02,.21,'#35664e');for(let i=0;i<4;i++)box(ram,.17,.28,.025,-.48+i*.24,.02,.255,'#162a24');box(ram,1.03,.045,.02,-.12,-.22,.24,'#baa969',.7);
    if(this.model.id==='service'){
      const shield=this.part('shield');
      box(shield,1.24,.56,.04,-.12,.02,.29,'#9fa8af',.85);
      for(let i=0;i<9;i++)box(shield,.035,.32,.009,-.56+i*.11,.02,.315,'#58636b');
    }
    const ssd=this.part('ssd');box(ssd,1.1,.3,.04,1.12,.25,.18,'#2f6662');box(ssd,.58,.24,.025,1.12,.25,.215,'#d3dad2');text(ssd,'NVMe / 1TB',1.12,.25,.233,.51,'#324b43');
    const film=this.part('film');box(film,.48,.48,.01,-.85,.6,.21,'#67afd4');text(film,'PEEL',-.85,.6,.22,.35,'#163247');
    const paste=this.part('paste');cyl(paste,.075,.015,-.85,.6,.21,'#c8c9c6');
    const cooler=this.part('cooler');box(cooler,.91,.83,.12,-.85,.6,.28,'#aa8b5f',.8);
    box(cooler,.46,.46,.04,-.85,.6,.204,'#b38c68',.8);
    const lf=fan(cooler,-1.66,.92,.29,.40),rf=fan(cooler,1.6,.98,.29,.40);this.rotors.push(lf.rotor,rf.rotor);
    for(let i=0;i<2;i++)wire(cooler,[[-1.65,.92,.3],[-.85,.6+i*.12,.37],[.38,1.08+i*.12,.36],[1.6,.98,.3]],'#bb9053',.045);
    const battery=this.part('battery');box(battery,3.85,.72,.15,0,-.99,.18,'#17272d');for(let i=0;i<3;i++)box(battery,1.16,.58,.02,-1.25+i*1.25,-.99,.27,'#24373a');text(battery,this.model.id==='service'?'Li-ion / NITRO':'Li-ion  /  54 Wh',0,-.99,.292,1.4,'#99b2b6');
    const wifi=this.part('wifi');box(wifi,.53,.39,.05,1.22,-.28,.19,'#476d67');box(wifi,.34,.3,.025,1.22,-.28,.23,'#aab7af');text(wifi,'Wi-Fi',1.22,-.28,.25,.28,'#344a42');
    const panel=this.part('panel');
    const coverColor=this.model.id==='service'?'#363b40':'#8797a7';
    this.panelMesh=box(panel,4.63,3.12,.05,0,0,.55,coverColor);
    this.panelMesh.material=this.coverMaterial(coverColor);
    // A removable skirt overlaps the chassis rim when the lid is fitted.
    for(const x of [-2.28,2.28])box(panel,.09,2.76,.21,x,0,.448,'#414951');
    for(const y of [-1.55,1.55])box(panel,4.28,.10,.21,0,y,.448,'#414951');
    for(const {position:[x,y]} of this.model.steps.find(step=>step.id==='panel-screws').targets){
      cyl(base,.075,.30,x,y,.215,'#424b51');
      cyl(panel,.068,.22,x,y,.450,'#424b51');
    }
    for(let i=0;i<15;i++)box(panel,.018,.26,.015,-1.9+i*.085,.85,.59,'#4f6770');
    if(this.model.id==='service'){
      const outline=new T.Shape();
      const corners=[[-2.28,-1.39],[-2.13,-1.56],[2.13,-1.56],[2.28,-1.39],[2.28,1.32],[2.05,1.56],[-2.05,1.56],[-2.28,1.32]];
      corners.forEach(([x,y],i)=>i?outline.lineTo(x,y):outline.moveTo(x,y));outline.closePath();
      this.panelMesh.geometry=new T.ExtrudeGeometry(outline,{depth:.04,bevelEnabled:true,bevelSegments:2,bevelSize:.035,bevelThickness:.015});
      this.panelMesh.geometry.translate(0,0,-.022);
      for(const x of [-1.65,1.65]){
        const foot=box(panel,.86,.13,.05,x,1.30,.61,'#252628');foot.rotation.z=Math.sign(x)*.15;
        box(panel,.66,.12,.04,x,-1.23,.61,'#24282b');
        const accent=box(base,.32,.07,.12,x*1.28,1.51,-.03,'#952a30');accent.rotation.z=-Math.sign(x)*.4;
        for(let j=0;j<13;j++)box(cooler,.038,.29,.15,x-.36+j*.06,1.36,.25,'#535252');
      }
      for(let col=0;col<10;col++)for(let row=0;row<9;row++){
        const vent=box(panel,.28,.022,.015,-1.8+.40*col,.25+row*.079,.589,'#202529');
        vent.rotation.z=(col<3?-.12:col>6?.12:0);
      }
      for(const x of [-.72,.47])box(board,.08,.21,.08,x,.02,.27,'#c2c5bf');
      for(const x of [-.73,.12]){
        box(board,.36,.105,.06,x,-.37,.23,'#d7cec1');
        box(board,.30,.045,.045,x,-.40,.27,'#242322');
      }
      box(cooler,.57,.42,.08,.37,.66,.26,'#a57c52');
      wire(cooler,[[-1.61,1.05,.34],[-.9,.7,.40],[.36,.72,.40],[1.59,1.12,.34]],'#bc8753',.048);
    }
    for(const id of ['fan-cable','display','speakers','battery-cable','keyboard','touchpad']){
      const [x,y,z]=this.model.steps.find(step=>step.id===id).targets[0].position;
      const bottom=y<-.36?.072:.126;
      box(board,.22,.15,z-.025-bottom,x,y,(z-.025+bottom)/2,'#383c3b');
    }
    this.buildCables(true);
  },
  buildWorktable(){
    const laptop=this.model.form==='laptop',service=this.model.id==='service';
    const table=group(this.root);
    if(laptop)table.position.z=-.312;
    else{table.rotation.x=-Math.PI/2;table.position.y=-(this.model.form==='compact'?2.325:2.5)-.24;}
    const rows=Math.ceil(this.model.steps.filter(step=>step.kind==='place').length/2);
    const width=service?8.0:10.6,depth=service?6.7:Math.max(5.8,rows*1.3+.3),center=service?-.55:0;
    const top=oakSurface(width,depth);top.position.set(0,center,-.105);table.add(top);
    for(const x of [-1,1])for(const y of [-1,1]){
      box(table,.22,.23,2.1,x*(width/2-.32),center+y*(depth/2-.36),-1.25,'#303839',.7);
    }
    box(table,width-.52,.15,.29,0,center+depth/2-.34,-.31,'#414847',.65);
    this.table=table;this.stock=new Map();
    const toolIds=Object.keys(TOOLS).filter(id=>id!=='hand'&&(!TOOLS[id].service||service));
    this.toolSlots=new Map();
    toolIds.forEach((id,i)=>{
      const slot=group(table),model=createWorkshopTool(id);
      if(service)slot.position.set(i<3?-3.13:3.13,.92-(i%3)*1.12,.01);
      else slot.position.set((i-(toolIds.length-1)/2)*1.30,laptop?-2.19:-1.76,.01);
      box(slot,1.26,.66,.036,0,0,.015,'#383d38',.06);
      if(['ph0','ph2','paste'].includes(id))model.rotation.y=Math.PI/2;
      model.updateMatrixWorld(true);
      const bounds=new T.Box3().setFromObject(model),middle=bounds.getCenter(new T.Vector3());
      model.position.set(-middle.x,.075-middle.y,.034-bounds.min.z);
      slot.add(model);
      text(slot,TOOLS[id].short,0,-.22,.038,1.04,'#ece5d8');
      this.toolSlots.set(id,{slot,model});
    });
    if(service){
      // Seat the existing parts organizer on the mat.
      this.benchTray.position.z=table.position.z+.047;
    }
  },
  syncStock(training){
    if(!this.table||this.model.id==='service')return;
    const steps=this.model.steps.filter(step=>step.kind==='place');
    steps.forEach((step,i)=>{
      let display=this.stock.get(step.id);
      if(!display){
        let raw;
        if(this.board && step.item==='board'){
          const board=this.board.components['pc-board']?.group;
          if(!board)return;
          raw=board.clone(true);
        }else if(this.board && ['ram','ssd','cpu'].includes(step.item))raw=smallPart(step.item);
        else raw=this.groups[step.id]?.clone(true);
        if(!raw)return;
        raw.visible=true;raw.position.set(0,0,0);
        if(step.item==='ram')raw.rotation.y=Math.PI/2;
        if(step.id==='panel'){
          raw.children[0].material=this.coverMaterial(this.panelMesh.material.color);
        }
        raw.updateMatrixWorld(true);
        const bounds=new T.Box3().setFromObject(raw),size=bounds.getSize(new T.Vector3());
        const scale=Math.min(1,2.22/size.x,1.12/size.y);
        raw.scale.setScalar(scale);
        const center=bounds.getCenter(new T.Vector3());
        raw.position.set(-center.x*scale,-center.y*scale,-bounds.min.z*scale);
        display=group(this.table);display.add(raw);
        display.position.set(i%2?3.75:-3.75,((Math.ceil(steps.length/2)-1)/2-Math.floor(i/2))*1.30,.004);
        this.stock.set(step.id,display);
      }
      display.visible=training.model.steps[0]?.removes?training.completed.has('remove-'+step.id)&&!training.completed.has(step.id):!training.completed.has(step.id);
    });
  },
  tableToolAt(x,y){
    if(!this.toolSlots)return null;
    const scene=this.el.sceneEl,r=scene.canvas.getBoundingClientRect(),ray=new T.Raycaster();
    scene.object3D.updateMatrixWorld(true);scene.camera.updateMatrixWorld(true);
    ray.setFromCamera(new T.Vector2((x-r.left)/r.width*2-1,1-(y-r.top)/r.height*2),scene.camera);
    let distance=Infinity,tool=null;
    for(const [id,{slot}] of this.toolSlots){
      const hit=ray.intersectObject(slot,true)[0];
      if(hit&&hit.distance<distance){distance=hit.distance;tool=id;}
    }
    if(!tool)return null;
    ray.far=distance-.005;
    const solids=[];
    this.root.traverseVisible(object=>{
      if(object.isMesh&&object.material?.opacity>.7)solids.push(object);
    });
    return ray.intersectObjects(solids,false).length?null:tool;
  },
  tableItemAt(x,y){
    if(!this.table)return null;
    const parts=this.model.id==='service'?this.bench.map(cell=>[cell.id,cell.copy]):[...this.stock];
    const scene=this.el.sceneEl,r=scene.canvas.getBoundingClientRect(),ray=new T.Raycaster();
    scene.object3D.updateMatrixWorld(true);scene.camera.updateMatrixWorld(true);
    ray.setFromCamera(new T.Vector2((x-r.left)/r.width*2-1,1-(y-r.top)/r.height*2),scene.camera);
    let nearest=null,distance=Infinity;
    for(const [id,mesh] of parts){
      if(!mesh.visible)continue;
      const hit=ray.intersectObject(mesh,true)[0],step=this.model.steps.find(s=>s.id===id);
      if(hit&&step?.item&&hit.distance<distance){nearest=step.item;distance=hit.distance;}
    }
    return nearest;
  },
  buildBench(){
    const table=group(this.root);
    this.benchTray=table;table.position.set(0,-2.46,-.16);
    box(table,4.8,1.48,.09,0,0,0,'#283031');
    this.bench=[];
    const slots=[
      ['panel','Крышка','panel-screws'],['battery','АКБ','battery-screws'],
      ['cooler','Радиатор','cooler-screws'],['board','Плата','board-screws'],
      ['ssd','SSD','ssd-screw'],['shield','Экран','shield-screw'],
      ['ram1','SO-DIMM'],['wifi','Wi-Fi','wifi-screw']
    ];
    slots.forEach(([id,label,fixing],i)=>{
      const cell=group(table);cell.position.set(-1.8+1.2*(i%4),i<4?.37:-.35,.06);
      box(cell,1.15,.67,.04,0,0,0,'#43534b');
      const copy=this.groups[id].clone(true);
      if(id==='panel'){
        const lid=copy.children[0];lid.material=lid.material.clone();
        lid.material.opacity=1;lid.material.transparent=false;lid.material.depthWrite=true;
      }
      copy.visible=true;copy.updateMatrixWorld(true);
      const bounds=new T.Box3().setFromObject(copy);
      const size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
      const scale=Math.min(.91/size.x,.31/size.y,1);
      copy.scale.multiplyScalar(scale);copy.position.sub(center.multiplyScalar(scale));
      copy.position.y+=.10;copy.position.z+=.021+size.z*scale/2;cell.add(copy);
      text(cell,label,0,-.24,.04,.97);
      const step=this.model.steps.find(s=>s.id===fixing);
      const screws=(step?.targets??[]).map((_,n)=>{
        const head=fastener(cell,[-.43+n*.086,-.12,.06]);head.scale.setScalar(.51);return head;
      });
      this.bench.push({id,fixing,step,copy,screws});
    });
  },
  updateBench(training){
    const done=training.completed,step=training.step;
    const assemblyOnly=!training.model.steps[0]?.removes;
    for(const cell of this.bench??[]){
      cell.copy.visible=(assemblyOnly||done.has('remove-'+cell.id))&&!done.has(cell.id);
      if(!cell.step)continue;
      const count=cell.screws.length;
      let removed=(assemblyOnly||done.has('remove-'+cell.fixing))&&!done.has(cell.fixing)?count:0;
      if(step?.removes===cell.fixing)removed=Math.max(0,training.fastenersDone-(cell.step.passes-1)*count);
      if(step?.id===cell.fixing)removed=count-Math.min(count,training.fastenersDone);
      cell.screws.forEach((mesh,i)=>mesh.visible=i<removed);
    }
  },
  buildCables(laptop){
    const ids=laptop?['fan-cable','display','keyboard','touchpad','speakers','antennas','battery-cable','ac']:['fan-cable','atx','eps','pcie','front','usb','audio','case-fan','ac'];
    for(const id of ids){
      const step=this.model.steps.find(s=>s.id===id);if(!step)continue;
      const g=this.part(id);
      for(const t of step.targets){
        const p=t.position;let start,mid;
        if(laptop){start=id==='battery-cable'?[.5,-.84,.24]:id==='ac'?[2.9,.91,.15]:id==='antennas'?[2.08,1.45,.15]:({'fan-cable':[-1.68,.67,.27],display:[-1.5,1.57,.16],speakers:[-2.13,-.60,.095],keyboard:[-.85,-.58,.073],touchpad:[.28,-.58,.073]}[id]??[p[0],p[1],.075]);mid=[p[0]+.15,p[1]-.20,.34];}
        else{start=id==='ac'?[-2.5,-1.73,-.1]:({'fan-cable':[-.28,1.18,.51],'case-fan':[1.34,.73,-.085],front:[1.62,2.08,.62],usb:[1.62,1.8,.62],audio:[1.62,1.66,.62]}[id]??[-.2,-1.65,.36]);mid=id==='fan-cable'?[-.2,1.2,.6]:[.86,p[1]-.30,.16];}
        wire(g,[start,mid,[...p]],id==='eps'||id==='pcie'?'#b49f70':laptop?'#93aab5':'#7e9270',id==='atx'?.055:.025);
        box(g,.14,.10,.06,p[0],p[1],p[2],'#d0d5bf');
      }
    }
  },
  buildDriver(){
    this.driver=group(this.root);
    this.toolModels={};
    for(const id of ['ph2','ph0','paste','pick','wipe']){
      const model=createWorkshopTool(id);
      model.visible=false;this.driver.add(model);this.toolModels[id]=model;
    }
    this.driver.visible=false;
  },
  touchTarget(x,y){
    const scene=this.el.sceneEl,rect=scene.canvas.getBoundingClientRect();
    scene.object3D.updateMatrixWorld(true);
    scene.camera.updateMatrixWorld(true);
    let closest=null,best=23;
    for(const el of this.hotspots){
      const p=el.object3D.getWorldPosition(new T.Vector3()).project(scene.camera);
      if(p.z < -1 || p.z > 1)continue;
      const distance=Math.hypot(rect.left+(p.x+1)*rect.width/2-x,rect.top+(1-p.y)*rect.height/2-y);
      if(distance<best){best=distance;closest=el.dataset.target;}
    }
    return closest;
  },
  pointerToLocal(clientX,clientY,z=0){
    const scene=this.el.sceneEl,canvas=scene.canvas;if(!canvas||!scene.camera)return null;
    const r=canvas.getBoundingClientRect();if(clientX<r.left||clientX>r.right||clientY<r.top||clientY>r.bottom)return null;
    scene.object3D.updateMatrixWorld(true);scene.camera.updateMatrixWorld(true);
    const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2((clientX-r.left)/r.width*2-1,-(clientY-r.top)/r.height*2+1),scene.camera);
    const inverse=new T.Matrix4().copy(this.el.object3D.matrixWorld).invert();const localRay=ray.ray.clone().applyMatrix4(inverse);
    const p=localRay.intersectPlane(new T.Plane(new T.Vector3(0,0,1),-z),new T.Vector3());return p?[p.x,p.y,p.z]:null;
  },
  beginPreview(itemId,step,rotation=0){
    this.endPreview();let raw,owned=false;
    if(this.model.form!=='laptop'&&['cpu','ram','ssd'].includes(itemId)){raw=smallPart(itemId);raw.scale.setScalar(.75);owned=true;}
    else if(itemId==='board'&&this.board)raw=this.board.object3D.clone(true);
    else if(step?.kind==='connect'){
      raw=new T.Group();owned=true;const width=itemId==='atx'?.38:itemId==='ac'?.23:.22;
      hbox(raw,width,.16,.13,0,0,0,'#202832',.2);
      for(let i=0;i<(itemId==='atx'?6:3);i++)hbox(raw,.025,.035,.02,-width*.38+i*width*.76/(itemId==='atx'?5:2),.07,.08,'#c0a568',.7);
      wire(raw,[[0,-.06,0],[.03,-.26,-.02],[.24,-.40,-.04]],'#303943',.025);
      hlabel(raw,itemId==='atx'?'24 PIN':itemId==='eps'?'EPS':itemId==='pcie'?'PCIe':'CABLE',0,0,.073,width*.85,'#b6bec7');
    }else{
      const source=this.model.steps.find(s=>s.item===itemId&&this.groups[s.id]);raw=source?this.groups[source.id].clone(true):null;
    }
    if(!raw)return false;
    raw.visible=true;raw.updateMatrixWorld(true);const center=new T.Box3().setFromObject(raw).getCenter(new T.Vector3());raw.position.sub(center);
    const object=new T.Group();object.add(raw);const records=[],clones=new Map();
    raw.traverse(o=>{if(!o.material)return;const originals=Array.isArray(o.material)?o.material:[o.material];const replacements=originals.map(m=>{
      if(!clones.has(m)){const copy=m.clone();copy.transparent=true;copy.opacity=m===this.panelMesh.material?1:Math.min(m.opacity,.94);copy.depthTest=false;copy.depthWrite=false;clones.set(m,copy);records.push({original:m,copy});}return clones.get(m);
    });o.material=Array.isArray(o.material)?replacements:replacements[0];o.renderOrder=20;});
    const stockId=(this.training?.step?.item===itemId?this.training.step:null)?.id??
      this.model.steps.find(s=>s.item===itemId&&!this.training.completed.has(s.id))?.id;
    const source=this.table&&(this.stock.get(stockId)??this.bench?.find(c=>c.id===stockId)?.copy);
    const restoreSource=source?.visible?source:null;if(restoreSource)restoreSource.visible=false;
    this.root.add(object);this.preview={object,raw,owned,records,restoreSource};object.rotation.z=-rotation*Math.PI/180;return true;
  },
  movePreview(point,assessment,rotation=0){
    if(!this.preview)return;this.preview.object.visible=!!point;if(!point)return;
    const p=!document.body.classList.contains('exam')&&assessment?.aligned&&assessment.ready!==false?assessment.snap:point;
    this.preview.object.position.set(p[0],p[1],p[2]+.13);this.preview.object.rotation.z=-rotation*Math.PI/180;
    if(document.body.classList.contains('exam'))return;
    for(const el of this.hotspots){const matched=assessment?.target?.id===el.dataset.target;el.setAttribute('material','color',matched&&assessment.aligned&&assessment.ready!==false?'#80edbe':'#c5d5b9');el.setAttribute('material','opacity',matched&&assessment.aligned&&assessment.ready!==false?.32:.09);}
  },
  endPreview(){
    const p=this.preview;if(!p)return;
    if(p.restoreSource)p.restoreSource.visible=true;
    this.root.remove(p.object);if(p.owned)p.raw.traverse(o=>o.geometry?.dispose());
    for(const {original,copy} of p.records){copy.dispose();if(p.owned&&!original.userData?.shared){original.map?.dispose();original.dispose();}}
    this.preview=null;
  },
  sync(training,animateId=null){
    this.training=training;const done=training.completed,s=training.step;
    if(s?.removes){
      for(const step of training.model.steps){
        if(step.removes && !done.has(step.id))done.add(step.removes);
      }
    }
    if(this.board){
      this.board.object3D.visible=done.has('board');const bc=this.board.components['pc-board'];
      if(bc?.parts){
        const installed=[['cpu','cpu'],['ram1','ram'],['ssd','ssd']];
        if(installed.some(([step,id])=>bc.parts[id]&&!done.has(step))){
          if(this.ram2){bc.group.remove(this.ram2);this.ram2=null;}
          bc.resetParts();
        }
        for(const [step,id] of installed)if(done.has(step))bc.install(id,step===animateId);
        if(done.has('ram2')&&bc.parts.ram&&!this.ram2){this.ram2=bc.parts.ram.clone();this.ram2.position.x=1.18;bc.group.add(this.ram2);}
        if(!done.has('ram2')&&this.ram2){bc.group.remove(this.ram2);this.ram2=null;}
      }
    }
    for(const [id,g] of Object.entries(this.groups))g.visible=done.has(id);
    if(this.groups.lever){this.groups.lever.visible=done.has('socket-open')&&!done.has('socket-close');}
    this.groups.film.visible=s?.id==='film';this.groups.paste.visible=done.has('paste')&&!done.has('cooler');
    if(animateId&&this.groups[animateId]&&!matchMedia('(prefers-reduced-motion: reduce)').matches){const g=this.groups[animateId];g.position.z=.65;this.animations.push({g,start:performance.now()});}
    for(const step of this.model.steps.filter(x=>x.kind==='screw'&&!x.removes)){
      for(let i=0;i<step.targets.length;i++){
        const t=step.targets[i],key=step.id+'/'+t.id;
        if(!this.fasteners.has(key))this.fasteners.set(key,fastener(this.root,t.position));
        const mesh=this.fasteners.get(key);mesh.visible=done.has(step.id)||s?.id===step.id;
        let fraction=done.has(step.id)?1:0;
        if(s?.id===step.id||s?.removes===step.id){
          const order=s.order??step.targets.map((_,i)=>i);
          const queue=Array.from({length:step.passes},()=>order.map(j=>step.targets[j].id)).flat();
          fraction=queue.slice(0,this.training.fastenersDone).filter(id=>id===t.id).length/step.passes;
          if(this.training.activeScrew===t.id)fraction+=this.training.screwProgress/step.degrees/step.passes;
        }
        if(s?.removes===step.id){fraction=1-fraction;mesh.visible=fraction>0;}
        if(s?.id===step.id)mesh.visible=fraction>0||training.activeScrew===t.id;
        mesh.position.z=t.position[2]+.02-.065*fraction;
      }
    }
    const tool=this.toolModels[training.tool];
    for(const model of Object.values(this.toolModels))model.visible=model===tool;
    this.driver.visible=!!tool&&!!s;
    if(this.driver.visible){
      const active=s.targets.find(t=>t.id===training.activeScrew);
      const contact=active??(!document.body.classList.contains('exam')&&s.tool===training.tool&&s.kind!=='screw'?s.targets[0]:null);
      this.driver.position.set(...(contact?.position??[1.38,-1.04,1.12]));
      this.driver.rotation.set(contact?-.33:-.98,contact?.15:.38,0);
      this.driver.position.z+=contact?.025:.05;
      tool.rotation.z=active?-this.driverAngle:0;
    }
    for(const [id,{model}] of this.toolSlots??[])model.visible=id!==training.tool||!s;
    this.syncStock(training);this.updateBench(training);this.renderHotspots();this.lastDone=done;

  },
  renderHotspots(){
    for(const el of this.hotspots){el.object3D.traverse(o=>{o.geometry?.dispose();if(o.material?.map){o.material.map.dispose();o.material.dispose();}});el.remove();}this.hotspots=[];
    const s=this.training.step;if(!s)return;
    for(let i=0;i<s.targets.length;i++){
      const t=s.targets[i];if(this.training.doneTargets.has(t.id))continue;
      const expected=s.kind!=='screw'||this.training.expectedScrew===t.id;
      const el=document.createElement('a-entity');el.classList.add('assembly-hit');el.dataset.target=t.id;
      el.setAttribute('position',t.position.join(' '));
      const isPoint=s.kind==='screw'||s.kind==='action'||s.kind==='connect'||s.kind==='power'||s.kind==='paste';
      el.setAttribute('geometry',isPoint?'primitive: sphere; radius: 0.15':`primitive: box; width: ${t.size[0]}; height: ${t.size[1]}; depth: .04`);
      el.setAttribute('material',`shader: flat; color: ${expected?'#c1f77f':'#8a9f88'}; opacity: ${isPoint?.32:.14}; transparent: true; depthWrite: false`);
      const marker=new T.Group();
      if(isPoint){const ring=new T.Mesh(new T.TorusGeometry(.17,.016,6,36),new T.MeshBasicMaterial({color:expected?'#c1f77f':'#80917b',depthTest:false,transparent:true,opacity:.9}));ring.position.z=.035;ring.renderOrder=10;marker.add(ring);if(s.kind==='screw')text(marker,String(i+1),0,0,.19,.22,expected?'#efffde':'#b0c0a5');}
      else{const line=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(t.size[0],t.size[1],.04)),new T.LineBasicMaterial({color:'#bce980',transparent:true,opacity:.85,depthTest:false}));line.renderOrder=10;marker.add(line);}
      if(document.body.classList.contains('exam')){marker.visible=false;el.setAttribute('material','opacity',0);}
      el.setObject3D('marker',marker);el.addEventListener('click',()=>this.el.sceneEl.emit('assembly-use',{id:t.id}));this.el.append(el);this.hotspots.push(el);
    }
    const ray=this.el.sceneEl.components.raycaster;if(ray?.initialized)ray.refreshObjects();
  },
  coverMaterial(color){
    return new T.MeshStandardMaterial({color,metalness:.36,roughness:.57});
  },
  setCutaway(value){
    this.cutaway=value;
    const material=this.panelMesh.material;
    material.transparent=value;material.opacity=value?.16:1;material.depthWrite=!value;
    material.needsUpdate=true;
  },
  turnVisual(degrees){
    this.driverAngle+=degrees*Math.PI/180;
    const tool=this.toolModels[this.training.tool];if(tool)tool.rotation.z=-this.driverAngle;
    const s=this.training?.step,id=this.training?.activeScrew;
    const head=this.fasteners.get((s?.removes??s?.id)+'/'+id);
    if(head){head.rotation.z-=degrees*Math.PI/180;head.position.z-=.065*degrees/(s.degrees*s.passes);}
  },
  hint(){this.hintUntil=performance.now()+5000;},
  tick(time,dt){
    if(this.training?.complete&&!this.training.model.steps.at(-1)?.removes)for(const rotor of this.rotors)rotor.rotation.z-=(dt||16)*.008;
    this.animations=this.animations.filter(a=>{const t=Math.min(1,(performance.now()-a.start)/600);a.g.position.z=.65*Math.pow(1-t,3);return t<1;});
    if(this.hintUntil&&performance.now()<this.hintUntil)for(const el of this.hotspots)el.setAttribute('material','opacity',.25+Math.sin(time/130)*.18);
  },
  remove(){this.endPreview();this.studioEnvironment?.dispose();release(this.root);for(const el of this.hotspots)el.remove();this.el.removeObject3D('unit');}
});
