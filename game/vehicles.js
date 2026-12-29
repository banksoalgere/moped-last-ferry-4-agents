import * as T from './vendor/three.module.min.js';

const navy=0x113d51, tire=0x14333b, glass=0x164759, trim=0xc4e4da, paper=0xfff0cc;
const paints=[0xe9a332,0x33bbaa,0xe47551,0x92c9dc,0xf5dea7,0x58a99f,0x185979];
const enamel=new T.MeshPhongMaterial({vertexColors:true,shininess:47,specular:0x555452});
const axes=new T.Vector3(0,1,0);
const vector=(...v)=>new T.Vector3(...v);

// The mouldings are baked together once per livery. Coordinates are in the
// car's frame, front towards -Z. Rings round off both the waist and the roof.
function coachwork(style) {
  const pos=[],rgb=[],normals=[],indices=[];
  const patrol=style===6, estate=style===1||style===4, holiday=style===0||style===3;
  const body=paints[style], roof=patrol?paper:estate?0xffefcc:body;
  function add(g,color,at,rotation) {
    const start=pos.length/3, a=g.attributes, n=vector(), c=new T.Color(color);
    const mat=new T.Matrix4().makeRotationFromQuaternion(rotation||new T.Quaternion());
    mat.setPosition(...at);
    for(let i=0;i<a.position.count;i++) {
      const p=vector().fromBufferAttribute(a.position,i).applyMatrix4(mat);
      n.fromBufferAttribute(a.normal,i).transformDirection(mat);
      const light=(.79+.21*Math.min(1,p.y))*(.94+.08*n.y);
      pos.push(p.x,p.y,p.z); normals.push(n.x,n.y,n.z);
      rgb.push(c.r*light,c.g*light,c.b*light);
    }
    const idx=g.index;
    for(let i=0;i<(idx?idx.count:a.position.count);i++)indices.push(start+(idx?idx.getX(i):i));
  }
  function box(color,x,y,z,w,h,d,angle=0) {
    add(new T.BoxGeometry(w,h,d),color,[x,y,z],
      new T.Quaternion().setFromAxisAngle(vector(1,0,0),angle));
  }
  function rod(color,a,b,r,N=8) {
    const start=vector(...a),end=vector(...b),dir=end.clone().sub(start);
    add(new T.CylinderGeometry(r,r,dir.length(),N),color,start.lerp(end,.5).toArray(),
      new T.Quaternion().setFromUnitVectors(axes,dir.normalize()));
  }
  function oval(color,x,y,z,w,h,d) {
    add(new T.SphereGeometry(1,10,6).scale(w,h,d),color,[x,y,z]);
  }
  function shell(color,rings) {
    const g=new T.BufferGeometry(),pts=[],idx=[];
    const N=20;
    // Each row is height, half-width, nose, tail, corner radius.
    for(const [y,w,nose,tail,r] of rings) {
      const base=pts.length/3;
      for(let j=0;j<N;j++) {
        const corner=Math.floor(j/5),a=corner*Math.PI/2+j%5*Math.PI/8;
        const x=(corner===0||corner===3?1:-1)*(w-r)+r*Math.cos(a);
        const z=(corner<2?tail-r:nose+r)+r*Math.sin(a);
        pts.push(x,y,z);
        if(base) {
          const i=base+j,k=base+(j+1)%N;
          idx.push(i-N,i,k,k,k-N,i-N);
        }
      }
    }
    const top=pts.length/3-N;
    for(let i=1;i<N-1;i++)idx.push(top,top+i+1,top+i);
    g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
    g.setIndex(idx);g.computeVertexNormals();
    add(g,color,[0,0,0]);
  }
  const front=patrol?-1.87:-1.72,back=estate?1.8:patrol?1.87:1.67;
  const sill=estate?.97:.91, top=estate?1.62:1.51;
  const tail=estate?1.66:1.26,upper=estate?1.5:.9;
  shell(body,[
    [.26,.72,front+.16,back-.16,.23],[.36,.826,front+.044,back-.042,.265],
    [.65,.866,front,back,.29],[sill-.13,.846,front+.027,back-.04,.27],
    [sill-.055,.79,front+.16,back-.19,.28],[sill,.746,-1.067,tail,.22]
  ]);
  shell(glass,[
    [sill-.008,.75,-1.07,tail,.21],[sill+.12,.73,-.986,tail-.06,.215],
    [top-.095,.657,-.655,upper,.215]
  ]);
  shell(roof,[
    [top-.106,.681,-.714,upper+.054,.243],[top-.047,.666,-.68,upper+.037,.24],
    [top,.536,-.518,upper-.106,.226],[top+.018,.38,-.4,upper-.24,.16]
  ]);
  // Raised bonnet spine, chrome grille and inset number plates.
  rod(trim,[0,sill-.118,front+.085],[0,sill,-1.03],.018);
  box(navy,0,.573,front-.01,.704,.259,.044);
  for(let i=0;i<4;i++)box(trim,0,.477+i*.061,front-.043,.681,.019,.027);
  oval(0xffba39,0,.612,front-.077,.074,.074,.026);
  for(const z of [front-.013,back+.013]) {
    const sign=Math.sign(z);
    rod(trim,[-.65,.405,z],[.65,.405,z],.072);
    box(navy,0,.366,z+sign*.076,.42,.141,.02);
    box(paper,0,.37,z+sign*.091,.326,.065,.016);
  }
  for(const s of [-1,1]) {
    for(const z of [front,back]) {
      rod(trim,[s*.635,.405,z],[s*.793,.404,z-Math.sign(z)*.13],.063);
      box(tire,s*.483,.414,z+Math.sign(z)*.048,.079,.177,.083);
    }
    // Frenched lamps with thick bezels, indicator pips and split tail lights.
    oval(trim,s*.582,.655,front+.035,.173,.173,.091);
    oval(0xffeb9b,s*.582,.655,front-.027,.136,.136,.069);
    oval(0xfffbe2,s*.555,.691,front-.076,.096,.089,.033);
    oval(0xff912e,s*.581,.855,front+.122,.066,.042,.062);
    oval(trim,s*.614,.653,back-.024,.124,.168,.069);
    oval(0xee4931,s*.614,.612,back+.018,.091,.096,.04);
    oval(0xffb03a,s*.614,.739,back+.018,.091,.058,.04);
    // Quarter glass, centre pillar, mirror and brightwork.
    rod(roof,[s*.689,sill,-1.01],[s*.602,top-.084,-.623],.044);
    rod(roof,[s*.705,sill,tail-.102],[s*.61,top-.09,upper-.062],.067);
    rod(body,[s*.754,sill,.023],[s*.665,top-.088,.08],.046);
    rod(trim,[s*.75,sill,-.84],[s*.75,sill,tail-.18],.019);
    rod(trim,[s*.675,top-.098,-.48],[s*.675,top-.098,upper-.136],.014);
    rod(trim,[s*.756,.907,-.786],[s*.935,1.012,-.724],.021);
    oval(body,s*.92,1.046,-.754,.089,.064,.071);
    oval(trim,s*.92,1.046,-.71,.077,.055,.036);
    rod(trim,[s*.858,.797,-.226],[s*.858,.797,-.048],.021);
    box(trim,s*.847,.47,0,.026,.032,1.63);
    for(const z of [-1.078,1.075]) {
      // Inset tyres, painted rims, chrome moon caps and coloured bosses.
      const hub=(c,r,x1,x2)=>rod(c,[s*x1,.324,z],[s*x2,.324,z],r,16);
      hub(tire,.323,.673,.89);
      hub(paper,.218,.89,.899);
      hub(trim,.168,.899,.918);
      hub(navy,.07,.918,.927);
    }
    if(patrol) {
      box(paper,s*.864,.698,0,.018,.137,2.95);
      box(0x74c9da,s*.868,.591,0,.02,.036,2.92);
      rod(navy,[s*.874,.687,-.405],[s*.896,.687,-.405],.179,12);
      rod(0xffcc61,[s*.897,.687,-.405],[s*.907,.687,-.405],.126,6);
      box(navy,s*.914,.687,-.405,.018,.153,.045);
      box(navy,s*.914,.687,-.405,.018,.045,.153);
    } else {
      rod(estate?paper:trim,[s*.864,.726,-1.4],[s*.864,.726,1.381],estate?.05:.019);
    }
  }
  if(patrol) {
    box(navy,0,top+.066,.18,1.1,.084,.257);
    for(const s of [-1,1]){
      const x=s*.375;
      rod(trim,[x,top+.081,.18],[x,top+.14,.18],.152,12);
      rod(s===1?0xff3f29:0x229bfd,[x,top+.135,.18],[x,top+.258,.18],.132,12);
      oval(s===1?0xff7143:0x49b6ff,x,top+.257,.18,.132,.066,.132);
    }
    rod(navy,[.46,top-.06,.81],[.522,top+.524,1.09],.011);
  } else if(holiday) {
    // A leather valise with two canvas straps on a tubular roof rack.
    for(const s of [-1,1]) {
      rod(trim,[s*.475,top+.053,-.446],[s*.475,top+.053,.747],.034);
      rod(navy,[-.508,top+.078,.144+s*.4],[.508,top+.078,.144+s*.4],.023);
    }
    box(0xb76736,0,top+.207,.216,.86,.221,.866);
    for(const s of [-1,1])box(paper,s*.25,top+.212,.216,.052,.23,.881);
    box(navy,0,top+.209,.665,.179,.038,.042);
  }
  const g=new T.BufferGeometry();
  for(const [name,array] of [['position',pos],['color',rgb],['normal',normals]])
    g.setAttribute(name,new T.Float32BufferAttribute(array,3));
  g.setIndex(indices);g.computeBoundingSphere();
  return g;
}

function texture(paint) {
  const n=96, data=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++) {
    const [color,alpha]=paint((x+.5)/n*2-1,(y+.5)/n*2-1);
    data.set([color>>16,(color>>8)&255,color&255,Math.round(alpha*255)],4*(x+y*n));
  }
  const map=new T.DataTexture(data,n,n);
  map.colorSpace=T.SRGBColorSpace;
  map.minFilter=map.magFilter=T.LinearFilter;
  map.needsUpdate=true;
  return map;
}

export function buildVehicles(scene) {
  const models=paints.map((_,i)=>coachwork(i));
  const gradient=texture((x,y)=>[0xffffff,Math.max(0,1-x*x-y*y)**3]);
  const shadowMat=new T.MeshBasicMaterial({transparent:true,opacity:.61,depthWrite:false,color:0x062b32,
    map:texture((x,y)=>[0xffffff,Math.min(1,Math.max(0,(1-x**4-y**4)*1.7))])});
  const shadow=new T.PlaneGeometry(2.42,4.52).rotateX(-Math.PI/2);
  const flash=[0x4aaeff,0xff4821,0x48ffda].map(color=>new T.SpriteMaterial({
    map:gradient,color,transparent:true,blending:T.AdditiveBlending,depthWrite:false
  }));
  function warning(crew) {
    return new T.SpriteMaterial({depthWrite:false,transparent:true,map:texture((x,y)=>{
      // Red diamond with a cut-out exclamation, aqua double chevron on diversion.
      const radius=Math.abs(x)+Math.abs(y);
      if(radius>.99)return [0,0];
      if(radius>.89)return [0xfff8d9,1];
      if(crew) {
        const s=y+Math.abs(x)*.76;
        return [Math.abs(x)<.414 && (Math.abs(s-.368)<.103 || Math.abs(s+.038)<.103)?navy:0x39ffdb,1];
      }
      return [Math.abs(x)<.096 && ((y<.49 && y>-.122)||Math.abs(y+.342)<.09)?paper:0xf43a18,1];
    })});
  }
  const alert=warning(false), ally=warning(true);
  const cars=[],units=[];
  let elapsed=0;
  function vehicle(police) {
    const mesh=new T.Mesh(models[0],enamel);
    const foot=new T.Mesh(shadow,shadowMat);
    foot.position.y=.044;
    mesh.add(foot);
    if(police){
      for(const s of [-1,1]){
        const lamp=new T.Sprite(flash[s>0?1:0]);
        lamp.position.set(s*.375,1.762,.18);
        mesh.add(lamp);
      }
      const sign=new T.Sprite(alert);
      mesh.add(sign);
    }
    scene.add(mesh);
    return mesh;
  }
  function display(list,pool,player,police) {
    for(let i=0;i<Math.max(list.length,pool.length);i++){
      const c=list[i], car=pool[i]??=vehicle(police);
      const d=c?Math.hypot(c.x-player.x,c.z-player.z):Infinity;
      car.visible=d<123;
      if(!car.visible)continue;
      car.geometry=models[police?6:c.kind];
      car.position.set(c.x,c.y+.015,c.z);
      car.rotation.set(c.pitch,-c.heading,c.roll||0,'YXZ');
      if(!police)continue;
      const [,left,right,sign]=car.children;
      const distracted=c.echoId!=null;
      const phase=(elapsed*3.1+i*.36)%1;
      const flashLeft=phase<.5;
      for(const light of [left,right]) {
        const on=(light===left)===flashLeft;
        light.material=flash[distracted?2:light===left?0:1];
        light.scale.setScalar(on?1.34+.42*Math.cos(phase*Math.PI*8):.46);
      }
      sign.visible=distracted || c.mode==='block' || (d<19 && c.visible && c.speed>13);
      sign.position.set(0,2.73+.091*Math.sin(elapsed*6+i),0);
      sign.scale.setScalar(Math.min(2.6,.91+.034*d));
      sign.material=distracted?ally:alert;
    }
  }
  return {update(dt,drive){
    elapsed+=dt;
    display(drive.traffic,cars,drive.player,false);
    display(drive.cops,units,drive.player,true);
  }};
}
