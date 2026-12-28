import * as THREE from '/vendor/three.module.js';

const layouts = {
  industrial: { name: 'IRONWORKS', sky: 0x48524d, ground: 0x343b37, accent: 0xb87a45, fog: 0x39413d, props: [[0,0,2.4,2.4,'crate'],[-4,1,1.8,2.8,'tank'],[4,-1,1.8,2.8,'tank'],[-7,-4,2.2,1.2,'crate'],[7,4,2.2,1.2,'crate'],[0,6,3,1.2,'barrier'],[0,-6,3,1.2,'barrier']], backdrop: 'industrial' },
  city: { name: 'NIGHTFALL', sky: 0x313947, ground: 0x32383d, accent: 0x51b5a2, fog: 0x343d49, props: [[0,0,2.8,2.6,'container'],[-5,2,2,3,'car'],[5,-2,2,3,'car'],[-9,-5,2.3,1.3,'container'],[9,5,2.3,1.3,'container'],[0,7,3.8,1.3,'barrier'],[0,-7,3.8,1.3,'barrier']], backdrop: 'city' },
  desert: { name: 'RED DUNE', sky: 0x8e7962, ground: 0x92704e, accent: 0xe7b65b, fog: 0x927b60, props: [[0,0,2.3,2.5,'rock'],[-4,2.6,2.1,2.4,'rock'],[4,-2.6,2.1,2.4,'rock'],[-8,-5,2.7,1.5,'wreck'],[8,5,2.7,1.5,'wreck'],[0,7,4,1.4,'sandbag'],[0,-7,4,1.4,'sandbag']], backdrop: 'desert' }
};
const mat = (color, roughness=.8, metalness=0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
function mesh(geometry, material, parent, x=0,y=0,z=0) { const m=new THREE.Mesh(geometry,material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m; }
function box(parent, material, x,y,z,w,h,d) { return mesh(new THREE.BoxGeometry(w,h,d),material,parent,x,y,z); }
function cylinder(parent, material,x,y,z,r1,r2,h,segments=12) { return mesh(new THREE.CylinderGeometry(r1,r2,h,segments),material,parent,x,y,z); }
function addProp(parent, type, x,z,w,d, accent) {
  const dark=mat(0x282e2a), steel=mat(0x555d57,.55,.42), rust=mat(accent,.75,.22), pale=mat(0x97988a), rubber=mat(0x202321,.95);
  if(type==='crate'||type==='container'){
    const h=type==='container'?1.5:1.2;box(parent,steel,x,h/2,z,w,h,d);
    for(let i=0;i<5;i++){const xx=x-w/2+.18+i*(w-.36)/4;box(parent,rust,xx,h/2,z-d/2-.012,.065,h*.9,.035)}
    box(parent,dark,x,h*.28,z+d/2+.02,w*.88,.09,.08);box(parent,dark,x,h*.73,z+d/2+.02,w*.88,.07,.08);
    if(type==='container'){for(let i=0;i<3;i++)box(parent,mat(0x747c72),x-w*.4+i*w*.4,h+.06,z,.07,.12,d*.94)}
  } else if(type==='tank'){
    cylinder(parent,steel,x,.8,z,.8,.8,1.6,18);cylinder(parent,dark,x,1.62,z,.83,.83,.12,18);cylinder(parent,steel,x,1.78,z,.12,.12,.24,10);
    for(let i=0;i<4;i++){const a=i*Math.PI/2;box(parent,rust,x+Math.cos(a)*.78,.78,z+Math.sin(a)*.78,.12,1.2,.12)}
  } else if(type==='barrier'||type==='sandbag'){
    const h=type==='sandbag'?.72:.85;box(parent,type==='sandbag'?mat(0x9b8060):mat(0x626963),x,h/2,z,w,h,d);
    for(let i=0;i<Math.floor(w/.52);i++){const xx=x-w/2+.3+i*.52;box(parent,type==='sandbag'?mat(0xb1946e):rust,xx,h*.83,z,.48,.12,d*1.04)}
  } else if(type==='rock'){
    const rock=mesh(new THREE.DodecahedronGeometry(1,1),mat(0x75624e),parent,x,.6,z);rock.scale.set(w*.68,.85,d*.65);rock.rotation.y=x*.3;
    const rock2=mesh(new THREE.DodecahedronGeometry(.65,0),mat(0x927655),parent,x+w*.35,.46,z+d*.25);rock2.scale.set(1,.75,.9);
  } else if(type==='car'||type==='wreck'){
    box(parent,mat(type==='wreck'?0x655844:0x3e5554),x,.65,z,w, .68,d);
    box(parent,mat(type==='wreck'?0x514638:0x82908b),x,.99,z-.05,w*.57,.53,d*.84);
    for(const s of [-1,1])for(const f of [-1,1]){cylinder(parent,rubber,x+s*w*.37,.34,z+f*d*.34,.25,.25,.16,12).rotation.x=Math.PI/2;cylinder(parent,steel,x+s*w*.37,.34,z+f*d*.34,.11,.11,.17,12).rotation.x=Math.PI/2}
    if(type==='wreck'){box(parent,rust,x,.38,z+d*.55,w*.55,.16,.12);box(parent,dark,x-w*.45,.67,z,.18,.6,.22)}
  }
}
function addScenery(scene, theme) {
  const distant=mat(theme.backdrop==='desert'?0x745a42:theme.backdrop==='city'?0x262f38:0x333b37);
  if(theme.backdrop==='industrial'){
    for(let i=0;i<8;i++){const x=-18+i*5.2,h=5+(i%3)*1.8;box(scene,distant,x,h/2,-14,4,h,2);box(scene,mat(0x59645b),x,h+.2,-14,4.2,.22,2.2);}
    for(let i=0;i<5;i++){const x=-12+i*6;cylinder(scene,mat(0x292f2b),x,5,-12,.12,.12,10,8);box(scene,mat(0x292f2b),x,9,-12,2,.14,.14)}
    box(scene,mat(0x464e48),-14,4,0,.4,8,32);box(scene,mat(0x464e48),14,4,0,.4,8,32);
  } else if(theme.backdrop==='city'){
    for(let i=0;i<12;i++){const x=-21+i*3.8,h=6+(i*7%5)*1.2;box(scene,distant,x,h/2,-17,3.3,h,3);for(let y=1;y<h-.5;y+=1.2)for(let s of [-1,1]){const win=mesh(new THREE.PlaneGeometry(.35,.48),mat(i%3===0?0x4fa293:0xc39c5c,.5,.1),scene,x+s*.65,y,-15.45);}}
    box(scene,mat(0x343d45),-15,4,0,.4,8,34);box(scene,mat(0x343d45),15,4,0,.4,8,34);
  } else {
    for(let i=0;i<13;i++){const x=-22+i*3.7;const dune=mesh(new THREE.SphereGeometry(1,14,9),mat(i%2?0xa58055:0x806344),scene,x,-.1,-15-Math.sin(i)*3);dune.scale.set(4,1.8,5)}
    for(let i=0;i<8;i++){const x=-18+i*5;const pole=cylinder(scene,mat(0x5e4936),x,2.2,-11,.12,.12,4,7);box(scene,mat(0x614d39),x,4.2,-11,2,.12,.12)}
  }
}
export function createArena(scene, mapId) {
  const theme=layouts[mapId]||layouts.industrial;
  scene.background=new THREE.Color(theme.sky);scene.fog=new THREE.Fog(theme.fog,23,56);
  const groundMat=mat(theme.ground,.94);
  const ground=mesh(new THREE.PlaneGeometry(34,26,1,1),groundMat,scene,0,-.08,0);ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;
  const grid=new THREE.GridHelper(34,34,theme.accent,0x59615a);grid.position.y=-.065;grid.material.transparent=true;grid.material.opacity=.12;scene.add(grid);
  const edgeMat=mat(theme.backdrop==='desert'?0x4b3b2c:0x252b28);
  box(scene,edgeMat,0,.7,-13.1,34,1.4,.4);box(scene,edgeMat,0,.7,13.1,34,1.4,.4);box(scene,edgeMat,-17,.7,0,.4,1.4,26);box(scene,edgeMat,17,.7,0,.4,1.4,26);
  for(const [x,z,w,d,type] of theme.props)addProp(scene,type,x,z,w,d,theme.accent);
  addScenery(scene,theme);
  // Mark the mirrored spawn pads and build plausible, readable set dressing.
  const padMat=new THREE.MeshStandardMaterial({color:theme.accent,roughness:.7,transparent:true,opacity:.37});
  for(const x of [-11,11]){const pad=mesh(new THREE.CylinderGeometry(1.05,1.05,.05,32),padMat,scene,x,.02,0);const ring=mesh(new THREE.TorusGeometry(1.2,.035,6,32),mat(theme.accent,.5,.15),scene,x,.07,0);ring.rotation.x=Math.PI/2;}
  if(theme.backdrop==='industrial'){
    for(let i=0;i<3;i++){const x=-8+i*8;cylinder(scene,mat(0x343b36),x,2.6,10,.17,.17,5,8);box(scene,mat(theme.accent),x,5.2,10,2.2,.14,.14)}
  }else if(theme.backdrop==='city'){
    for(let i=0;i<5;i++){const x=-12+i*6;box(scene,mat(0x59666a),x,.16,-10,.18,.05,3);for(let j=0;j<3;j++)box(scene,mat(j===1?0x68b4a1:0x858980),x,.3+j*.15,-10,.22,.07,2.7)}
  } else {
    for(let i=0;i<10;i++){const x=-13+i*2.9;const c=cylinder(scene,mat(0x594431),x,.34,11,.12,.12,.7,7);c.rotation.z=(i%2?.2:-.2);const skull=mesh(new THREE.SphereGeometry(.18,8,6),mat(0x9c835f),scene,x,.72,11)}
  }
  return {name:theme.name, accent:theme.accent};
}
export const MAPS=layouts;
