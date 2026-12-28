import * as THREE from '/vendor/three.module.js';
import { createArena } from './maps.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function standard(color,roughness=.68,metalness=.08){return new THREE.MeshStandardMaterial({color,roughness,metalness})}
function addMesh(parent,geometry,material,x,y,z){const m=new THREE.Mesh(geometry,material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m}
function makeHumanoid(team){
  const root=new THREE.Group(), rig=new THREE.Group();root.add(rig);
  const cloth=standard(team?0x842f2a:0x374b40,.72), armor=standard(team?0xc2523f:0x66765a,.45,.18), dark=standard(0x1b201d,.48,.25), trim=standard(team?0xe67b61:0xd3e0a0,.42,.3), skin=standard(0x987963,.85), visor=new THREE.MeshStandardMaterial({color:team?0xff6547:0xd6f45b,emissive:team?0x50130a:0x283900,emissiveIntensity:.65,metalness:.55,roughness:.25});
  // Layered tactical silhouette: armored torso, webbing, shoulder plates, helmet and utility rig.
  const body=addMesh(rig,new THREE.CapsuleGeometry(.34,.52,5,10),cloth,0,1.04,0);body.scale.set(1.05,1,0.68);
  addMesh(rig,new THREE.BoxGeometry(.61,.35,.19),armor,0,1.18,.025);
  const vest=addMesh(rig,new THREE.BoxGeometry(.52,.56,.31),armor,0,1.05,.13);vest.rotation.x=-.06;
  addMesh(rig,new THREE.BoxGeometry(.1,.45,.05),dark,-.12,1.06,.3);addMesh(rig,new THREE.BoxGeometry(.1,.45,.05),dark,.12,1.06,.3);
  for(let i=0;i<3;i++){addMesh(rig,new THREE.BoxGeometry(.11,.12,.08),trim,-.15+i*.15,.94,.33)}
  const neck=addMesh(rig,new THREE.CylinderGeometry(.13,.15,.13,10),skin,0,1.48,0);
  const head=addMesh(rig,new THREE.SphereGeometry(.22,16,12),skin,0,1.7,0);head.scale.set(.9,1.05,.85);
  const helmet=addMesh(rig,new THREE.SphereGeometry(.255,16,10,0,Math.PI*2,0,Math.PI*.61),dark,0,1.78,-.012);helmet.scale.set(1.08,.9,1.03);
  addMesh(rig,new THREE.BoxGeometry(.32,.08,.28),armor,0,1.75,.11);
  const visorPart=addMesh(rig,new THREE.BoxGeometry(.31,.09,.045),visor,0,1.68,.197);visorPart.rotation.x=-.08;
  addMesh(rig,new THREE.BoxGeometry(.23,.045,.06),trim,0,1.9,-.08);
  // Articulated arms with shoulder pads and visible gloves.
  const arms=[];
  for(const s of [-1,1]){
    const arm=new THREE.Group();arm.position.set(s*.39,1.32,.02);rig.add(arm);arms.push(arm);
    const upper=addMesh(arm,new THREE.CapsuleGeometry(.115,.35,4,8),cloth,s*.02,-.18,.03);upper.rotation.z=s*.16;
    const pad=addMesh(arm,new THREE.SphereGeometry(.19,12,8),armor,s*.03,-.04,.02);pad.scale.set(1,.72,1.1);
    const fore=addMesh(arm,new THREE.CapsuleGeometry(.095,.33,4,8),dark,s*.015,-.48,.13);fore.rotation.x=-.38;
    addMesh(arm,new THREE.SphereGeometry(.105,10,8),skin,s*.015,-.7,.18);
  }
  // Belt pouches and leg armor; capsule forms avoid blocky mannequin look.
  addMesh(rig,new THREE.CylinderGeometry(.31,.32,.13,12),dark,0,.7,0);
  for(let i=0;i<3;i++)addMesh(rig,new THREE.BoxGeometry(.12,.16,.12),armor,-.2+i*.2,.68,.1);
  const legs=[];
  for(const s of [-1,1]){
    const leg=new THREE.Group();leg.position.set(s*.18,.58,0);rig.add(leg);legs.push(leg);
    const thigh=addMesh(leg,new THREE.CapsuleGeometry(.145,.3,4,8),cloth,0,-.2,0);thigh.rotation.x=-.03;
    addMesh(leg,new THREE.BoxGeometry(.25,.23,.18),armor,0,-.24,.05);
    addMesh(leg,new THREE.CapsuleGeometry(.12,.25,4,8),dark,0,-.49,.02);
    addMesh(leg,new THREE.BoxGeometry(.28,.13,.42),dark,0,-.68,.12);
  }
  const weapon=new THREE.Group();weapon.position.set(.19,1.08,.35);rig.add(weapon);
  const gunBody=standard(0x252b28,.35,.62), gunEdge=standard(0x667064,.34,.7), gunWood=standard(team?0x63372a:0x6d4d33,.7,.08);
  const rifleBody=addMesh(weapon,new THREE.BoxGeometry(.14,.16,.58),gunBody,0,0,.12);
  addMesh(weapon,new THREE.BoxGeometry(.17,.08,.2),gunEdge,0,.11,.08);
  addMesh(weapon,new THREE.CylinderGeometry(.027,.035,.56,10),gunEdge,0,.035,.53).rotation.x=Math.PI/2;
  addMesh(weapon,new THREE.BoxGeometry(.08,.2,.11),gunWood,0,-.14,-.12).rotation.x=-.2;
  addMesh(weapon,new THREE.BoxGeometry(.065,.19,.09),gunBody,0,-.14,.18).rotation.x=-.18;
  addMesh(weapon,new THREE.BoxGeometry(.1,.08,.13),gunEdge,0,.13,.2);
  const muzzle=addMesh(weapon,new THREE.ConeGeometry(.11,.26,8),new THREE.MeshBasicMaterial({color:0xffe6a3,transparent:true,opacity:0}),0,.03,.91);muzzle.rotation.x=Math.PI/2;
  const flashLight=new THREE.PointLight(0xffb255,0,3,2);flashLight.position.set(0,.04,.79);weapon.add(flashLight);
  return {root,rig,arms,legs,weapon,body,muzzle,flashLight,head,team,walk:0,flashUntil:0,health:100};
}
export class ArenaGame{
  constructor(canvas){
    this.canvas=canvas;this.renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.18;this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    this.scene=new THREE.Scene();this.camera=new THREE.PerspectiveCamera(60,1,.1,120);this.clock=new THREE.Clock();this.actors=new Map();this.effects=[];this.localId=null;this.map='industrial';this.playing=false;this.quality='medium';this.input={yaw:0,pitch:-.05};this.shotCallback=null;
    this.scene.add(new THREE.HemisphereLight(0xc8d7ce,0x29302a,2.1));
    this.sun=new THREE.DirectionalLight(0xffe0b5,3.3);this.sun.position.set(-8,17,7);this.sun.castShadow=true;this.sun.shadow.mapSize.set(1024,1024);this.sun.shadow.camera.left=-22;this.sun.shadow.camera.right=22;this.sun.shadow.camera.top=20;this.sun.shadow.camera.bottom=-20;this.sun.shadow.bias=-.0002;this.scene.add(this.sun);this.scene.add(this.sun.target);
    this.fill=new THREE.DirectionalLight(0xb8c9d2,1.15);this.fill.position.set(8,7,-10);this.scene.add(this.fill);
    this.makeDust();this.resize();window.addEventListener('resize',()=>this.resize());this.animate();
  }
  makeDust(){const geo=new THREE.BufferGeometry(),positions=[];for(let i=0;i<180;i++)positions.push((Math.random()-.5)*35,Math.random()*5+.2,(Math.random()-.5)*26);geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));this.dust=new THREE.Points(geo,new THREE.PointsMaterial({color:0xe6d7b6,size:.035,transparent:true,opacity:.34,depthWrite:false}));this.scene.add(this.dust)}
  setQuality(level){this.quality=level;const mobile=matchMedia('(max-width:700px)').matches;this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,level==='low'?1:level==='medium'?(mobile?1.25:1.55):2));this.renderer.shadowMap.enabled=level!=='low';this.renderer.shadowMap.type=level==='high'?THREE.PCFSoftShadowMap:THREE.BasicShadowMap;this.sun.shadow.mapSize.setScalar(level==='high'?2048:level==='medium'?1024:512);this.sun.castShadow=level!=='low';this.fill.intensity=level==='high'?1.45:level==='medium'?1.15:.75;this.dust.visible=level!=='low';this.renderer.toneMappingExposure=level==='high'?1.22:1.13;this.resize()}
  resize(){const w=window.innerWidth,h=window.innerHeight;if(!w||!h)return;this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.renderer.setSize(w,h,false)}
  setMap(map){this.map=map;this.resetActors();for(const obj of [...this.scene.children])if(obj.userData.arenaObject)this.scene.remove(obj);const arena=new THREE.Group();arena.userData.arenaObject=true;this.scene.add(arena);const theme=createArena(arena,map);this.mapName=theme.name;this.scene.background=this.scene.background;}
  resetActors(){for(const actor of this.actors.values())this.scene.remove(actor.model.root);this.actors.clear();this.effects.forEach(e=>{this.scene.remove(e.object)});this.effects=[]}
  setLocal(id){this.localId=id}
  updatePlayers(players){
    for(const p of players){let a=this.actors.get(p.id);if(!a){a={model:makeHumanoid(p.id===this.localId?0:1),target:{...p},actual:{...p},name:p.name};this.actors.set(p.id,a);this.scene.add(a.model.root)}a.target={...p};a.name=p.name;a.model.health=p.health;a.model.root.visible=p.alive!==false}
    for(const [id,a]of this.actors)if(!players.some(p=>p.id===id)){this.scene.remove(a.model.root);this.actors.delete(id)}
  }
  setAim(yaw,pitch){this.input.yaw=yaw;this.input.pitch=pitch}
  muzzle(id){const a=this.actors.get(id);if(!a)return;a.model.flashUntil=performance.now()+70;a.model.muzzle.material.opacity=1;a.model.flashLight.intensity=5;this.addTracer(a)}
  addTracer(a){const start=new THREE.Vector3();a.model.weapon.getWorldPosition(start);const direction=new THREE.Vector3(Math.sin(a.target.yaw||0),-(a.target.pitch||0),Math.cos(a.target.yaw||0));const end=start.clone().add(direction.multiplyScalar(15));const geo=new THREE.BufferGeometry().setFromPoints([start,end]);const line=new THREE.Line(geo,new THREE.LineBasicMaterial({color:0xffd185,transparent:true,opacity:.9}));this.scene.add(line);this.effects.push({object:line,until:performance.now()+95})}
  impact(x,y,z,hit=false){const color=hit?0xff6a54:0xe5ca84;const spark=new THREE.Mesh(new THREE.SphereGeometry(hit?.16:.085,8,6),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.9}));spark.position.set(x,y,z);this.scene.add(spark);this.effects.push({object:spark,until:performance.now()+260});if(hit){const ring=new THREE.Mesh(new THREE.RingGeometry(.08,.22,14),new THREE.MeshBasicMaterial({color:0xff8670,side:THREE.DoubleSide,transparent:true,opacity:.85}));ring.position.set(x,y,z);this.scene.add(ring);this.effects.push({object:ring,until:performance.now()+200})}}
  setWeapon(id){for(const a of this.actors.values()){const w=a.model.weapon;w.userData.weapon=id;const body=w.children.find(c=>c.geometry?.type==='BoxGeometry');if(!body)continue;const styles={rifle:[.58,.91],smg:[.38,.67],shotgun:[.7,1.06],sniper:[.82,1.22],pistol:[.3,.52]};const [scale,muzzle]=styles[id]||styles.rifle;body.scale.z=scale/.58;w.children.forEach(c=>{if(c.geometry?.type==='CylinderGeometry')c.scale.y=scale/.56});a.model.muzzle.position.z=muzzle;}}
  animate(){requestAnimationFrame(()=>this.animate());const dt=Math.min(.05,this.clock.getDelta()),now=performance.now();
    const local=this.actors.get(this.localId);
    for(const [id,a]of this.actors){const m=a.model,t=a.target;const alpha=1-Math.pow(.002,dt);a.actual.x=THREE.MathUtils.lerp(a.actual.x,t.x,alpha);a.actual.z=THREE.MathUtils.lerp(a.actual.z,t.z,alpha);a.actual.y=THREE.MathUtils.lerp(a.actual.y,t.y,alpha);a.actual.yaw+=Math.atan2(Math.sin(t.yaw-a.actual.yaw),Math.cos(t.yaw-a.actual.yaw))*alpha;
      m.root.position.set(a.actual.x,a.actual.y,a.actual.z);m.root.rotation.y=a.actual.yaw;m.rig.position.y=Math.sin(now*.012+(id.length%4))*0.018;
      const speed=Math.hypot(t.vx||0,t.vz||0);m.walk+=dt*(speed?11:2);for(let i=0;i<m.legs.length;i++)m.legs[i].rotation.x=speed?Math.sin(m.walk+i*Math.PI)*.52:0;for(let i=0;i<m.arms.length;i++)m.arms[i].rotation.x=speed?-.12+Math.sin(m.walk+i*Math.PI)*.13:-.11;
      m.weapon.position.y=1.08+(speed?Math.sin(m.walk*2)*.018:0);if(now>m.flashUntil){m.muzzle.material.opacity=0;m.flashLight.intensity=0}
    }
    if(local){const p=local.actual,yaw=this.input.yaw;const behind=new THREE.Vector3(-Math.sin(yaw)*5.2,2.85,-Math.cos(yaw)*5.2);const shoulder=new THREE.Vector3(Math.cos(yaw)*.82,0,-Math.sin(yaw)*.82);const dest=new THREE.Vector3(p.x,p.y+1.25,p.z).add(behind).add(shoulder);this.camera.position.lerp(dest,1-Math.pow(.0005,dt));const look=new THREE.Vector3(p.x+Math.sin(yaw)*9*Math.cos(this.input.pitch),p.y+1.38-Math.sin(this.input.pitch)*9,p.z+Math.cos(yaw)*9*Math.cos(this.input.pitch));this.camera.lookAt(look);this.sun.position.set(p.x-8,17,p.z+7);this.sun.target.position.set(p.x,0,p.z)}else{this.camera.position.lerp(new THREE.Vector3(0,7,17),.015);this.camera.lookAt(0,0,0)}
    for(let i=this.effects.length-1;i>=0;i--)if(now>this.effects[i].until){this.scene.remove(this.effects[i].object);this.effects[i].object.geometry?.dispose();this.effects[i].object.material?.dispose();this.effects.splice(i,1)}
    if(this.dust)this.dust.rotation.y+=dt*.008;this.renderer.render(this.scene,this.camera)
  }
}
