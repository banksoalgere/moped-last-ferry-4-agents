import * as T from './vendor/three.module.min.js';

const red = 0xff421b, scarlet = 0xe82f13, shadow = 0x9b221d, ivory = 0xfff0cc,
      ink = 0x092e38, sole = 0x071f2b, steel = 0x8db5b2, chrome = 0xc3e1d6,
      navy = 0x155265, gold = 0xffad39, tan = 0xdf9942, pi = Math.PI;
const v = (x,y,z) => new T.Vector3(x,y,z);
const both = [-1,1];
const lacquer = new T.MeshPhongMaterial({vertexColors:true, shininess:54, specular:0x696052});
const satin = new T.MeshPhongMaterial({vertexColors:true, shininess:17, specular:0x242522});
const lamp = new T.MeshBasicMaterial({vertexColors:true});
const parts = new Map();

// Batch the separate mouldings on each moving component. Store the finished
// geometry once so a whole crew uses the same wheel, fairing, helmet, etc.
function bake(items) {
  const pos=[], normal=[], col=[], ix=[];
  for(const [geo, tint, matrix] of items) {
    const start=pos.length/3, a=geo.attributes, p=v(), n=v(), c=new T.Color(tint);
    const nm=new T.Matrix3().getNormalMatrix(matrix);
    for(let i=0;i<a.position.count;i++) {
      p.fromBufferAttribute(a.position,i).applyMatrix4(matrix);
      n.fromBufferAttribute(a.normal,i).applyNormalMatrix(nm);
      pos.push(p.x,p.y,p.z);
      normal.push(n.x,n.y,n.z);
      if(a.color) c.fromBufferAttribute(a.color,i);
      const ao = a.color ? 1 : 0.88+0.12*n.y;
      col.push(c.r*ao,c.g*ao,c.b*ao);
    }
    const idx=geo.index;
    for(let i=0;i<(idx?idx.count:a.position.count);i++) ix.push(start+(idx?idx.getX(i):i));
  }
  const geo=new T.BufferGeometry();
  for(const [key,data] of Object.entries({position:pos, normal, color:col}))
    geo.setAttribute(key,new T.Float32BufferAttribute(data,3));
  geo.setIndex(ix);
  return geo;
}
function mould(name, draw) {
  if(parts.has(name)) return parts.get(name);
  const items=[];
  function shape(geo,c,x=0,y=0,z=0,rx=0,ry=0,rz=0) {
    const m=new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz));
    items.push([geo,c,m.setPosition(x,y,z)]);
  }
  function oval(c,x,y,z,w,h,d,rx=0,ry=0,rz=0,N=16) {
    shape(new T.SphereGeometry(1,N,Math.max(6,N/2)).scale(w,h,d),c,x,y,z,rx,ry,rz);
  }
  function box(c,x,y,z,w,h,d,rx=0,ry=0,rz=0) {
    shape(new T.BoxGeometry(w,h,d),c,x,y,z,rx,ry,rz);
  }
  function rod(c,a,b,r,r2=r,N=10) {
    const A=v(...a), B=v(...b), axis=B.clone().sub(A);
    const m=new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(v(0,1,0),axis.clone().normalize()));
    items.push([new T.CylinderGeometry(r2,r,axis.length(),N),c,m.setPosition(A.lerp(B,.5))]);
  }
  function line(c,r,...points) {
    const curve=new T.CatmullRomCurve3(points.map(p=>v(...p)));
    shape(new T.TubeGeometry(curve,(points.length-1)*4,r,6,false),c);
  }
  // Wrap a surface along u. Winding is d/du cross d/dv.
  function surface(c,nu,nv,point,flip=false,loop=false) {
    const geo=new T.BufferGeometry(), p=[], ix=[], w=loop?nu:nu+1;
    for(let j=0;j<=nv;j++) for(let i=0;i<w;i++){
      p.push(...point(i/nu,j/nv));
      if(j===nv||i===nu)continue;
      const a=i+j*w,b=(i+1)%w+j*w;
      if(flip) ix.push(a,a+w,b,b,a+w,b+w);
      else ix.push(a,b,a+w,b,b+w,a+w);
    }
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geo.setIndex(ix);
    geo.computeVertexNormals();
    shape(geo,c);
  }
  // Horizontal oval cross-sections [height, fore/aft, half width, half length].
  function loft(c,sections,exp=1,N=24) {
    const pow=x=>Math.sign(x)*Math.pow(Math.abs(x),exp);
    surface(c,N,sections.length-1,(u,t)=>{
      const [y,z,w,d]=sections[Math.round(t*(sections.length-1))], a=2*pi*u;
      return [w*pow(Math.sin(a)),y,z+d*pow(Math.cos(a))];
    },false,true);
  }
  draw({oval,rod,line,loft,surface,shape,box});
  const geo=bake(items);
  parts.set(name,geo);
  return geo;
}
function part(parent,name,draw,mat=lacquer,x=0,y=0,z=0){
  const mesh=new T.Mesh(mould(name,draw),mat);
  mesh.position.set(x,y,z);
  mesh.castShadow=mat!==lamp;
  parent.add(mesh);
  return mesh;
}
function pivot(parent,x=0,y=0,z=0) {
  const g=new T.Group();
  g.position.set(x,y,z);
  parent.add(g);
  return g;
}

function wheel({shape,rod,oval}) {
  shape(new T.TorusGeometry(.188,.068,12,32),sole,0,0,0,0,pi/2);
  rod(steel,[-.061,0,0],[.061,0,0],.166,.166,28);
  for(const s of both){
    const ring=(r,t,c,x)=>shape(new T.TorusGeometry(r,t,6,32),c,s*x,0,0,0,pi/2);
    ring(.164,.024,ivory,.062);
    ring(.134,.006,ink,.063);
    ring(.204,.004,0x20404b,.066);
    for(let i=0;i<9;i++){
      const a=i*pi*2/9;
      oval(ink,s*.061,.104*Math.sin(a),.104*Math.cos(a),.005,.014,.023,-a,0,0,8);
    }
    rod(ivory,[s*.061,0,0],[s*.078,0,0],.06,.049,16);
    rod(ink,[s*.077,0,0],[s*.085,0,0],.019,.019,6);
  }
}
function frame({loft,oval,box,rod,line}) {
  // Deep drawn rear body and rolled underbody lip
  loft(red,[[.254,.39,.01,.03],[.265,.39,.155,.31],[.3,.416,.212,.43],
    [.425,.49,.263,.501],[.56,.5,.259,.53],[.64,.52,.248,.466],
    [.686,.503,.21,.391],[.703,.503,.09,.19]],.78);
  loft(scarlet,[[.208,-.111,.16,.29],[.223,-.11,.22,.346],[.251,-.11,.232,.36],
    [.282,-.11,.225,.343],[.289,-.11,.17,.291]],.53);
  box(ink,0,.291,-.087,.398,.018,.455);
  for(const s of both) {
    oval(red,s*.187,.464,.513,.122,.209,.455,-.06,0,0,24);
    line(ivory,.009,[s*.248,.535,.88],[s*.286,.571,.69],[s*.292,.583,.475],[s*.248,.596,.239]);
    for(let j=0;j<3;j++)
      line(shadow,.012,[s*.302,.533-j*.039,.596-j*.021],
        [s*.311,.533-j*.039,.503-j*.021],[s*.302,.533-j*.039,.413-j*.021]);
    line(chrome,.012,[s*.19,.261,.152],[s*.231,.256,-.09],[s*.224,.261,-.364],
      [s*.247,.409,-.462],[s*.272,.664,-.489],[s*.253,.849,-.458],
      [s*.226,.923,-.426],[s*.157,.948,-.421]);
    box(steel,s*.191,.304,-.096,.015,.006,.393);
    // Folding luggage rack, rear springs, kick strips, exhaust
    rod(steel,[s*.14,.658,.771],[s*.14,.727,.94],.013);
    line(chrome,.011,[s*.145,.732,.75],[s*.145,.732,.95],[s*.12,.732,1.008],[0,.732,1.012]);
    rod(ink,[s*.109,.256,.664],[s*.11,.39,.39],.044);
    oval(gold,s*.182,.581,.969,.054,.041,.046);
  }
  rod(ink,[.185,.222,.535],[.185,.222,1.038],.053,.046);
  rod(chrome,[.185,.222,.62],[.185,.222,1.01],.059,.054);
  oval(ink,.185,.222,1.042,.034,.034,.006);
  for(let i=0;i<3;i++) rod(chrome,[-.142,.732,.89+i*.037],[.142,.732,.89+i*.037],.009);
  // Sculpted leg shield, rib down the horn cover, lamps and grille
  loft(red,[[.247,-.36,.135,.058],[.28,-.401,.224,.068],[.415,-.485,.254,.067],
    [.648,-.506,.277,.056],[.841,-.475,.257,.049],[.91,-.45,.237,.047],
    [.938,-.439,.207,.04],[.957,-.434,.156,.036],[.96,-.434,.004,.003]],.73);
  oval(scarlet,0,.693,-.543,.08,.253,.051,.172);
  for(let i=0;i<4;i++) box(shadow,0,.656-i*.026,-.597,.086-i*.007,.013,.008);
  rod(chrome,[0,.8,-.564],[0,.8,-.582],.051,.049,6);
  rod(ink,[0,.8,-.582],[0,.8,-.586],.041,.04,6);
  for(const s of both) {
    oval(ivory,s*.012,.8,-.587,.005,.015,.004,0,0,-.17);
    oval(chrome,s*.206,.795,-.516,.035,.065,.019,.19);
    oval(gold,s*.206,.795,-.524,.027,.054,.02,.19);
  }
  rod(red,[0,.872,-.44],[0,1.051,-.419],.061,.055);
  oval(ink,0,.546,1.015,.15,.076,.044);
  box(ink,0,.366,1.015,.211,.152,.025,-.13);
  box(ivory,0,.366,1.032,.19,.132,.013,-.13);
  // Number plate "07"
  for(const y of [.404,.331]) box(ink,-.04,y,1.04-(y-.366)*.13,.052,.014,.008,-.13);
  for(const x of [-.062,-.018,.059]) box(ink,x,.366,1.041,.014,.084,.008,-.13,0,x>0?-.2:0);
  box(ink,.043,.404,1.036,.055,.014,.008,-.13);
}
function seat({loft,line}) {
  loft(ink,[[.668,.517,.01,.01],[.675,.517,.165,.365],[.696,.517,.219,.409],
    [.764,.525,.224,.419],[.793,.539,.199,.397],[.804,.533,.072,.237]],.65);
  for(const s of both)
    line(steel,.006,[s*.032,.732,.945],[s*.184,.732,.868],[s*.224,.732,.589],[s*.211,.732,.267],[s*.13,.732,.132]);
}
function handle({oval,rod,line}) {
  oval(red,0,0,-.015,.154,.109,.183,.058);
  rod(ink,[0,0,-.144],[0,0,-.182],.118,.117,28);
  rod(chrome,[0,0,-.167],[0,0,-.199],.122,.113,28);
  oval(ink,0,.062,.072,.085,.044,.078);
  oval(steel,0,.078,.073,.072,.034,.068);
  for(const s of both) {
    rod(red,[0,0,0],[s*.255,-.026,.036],.081,.04);
    rod(ink,[s*.216,-.021,.031],[s*.407,-.039,.061],.043,.036);
    rod(chrome,[s*.396,-.038,.06],[s*.412,-.04,.062],.038,.033);
    // Mirrors lean out for a readable silhouette in the chase view
    line(chrome,.011,[s*.193,0,.018],[s*.251,.037,.006],[s*.382,.191,.006]);
    oval(ink,s*.391,.201,0,.067,.078,.028,0,s*.27,-s*.29);
    oval(chrome,s*.396,.201,.011,.061,.071,.021,0,s*.27,-s*.29);
    oval(steel,s*.4,.201,.021,.054,.063,.017,0,s*.27,-s*.29);
    line(chrome,.008,[s*.213,-.014,-.012],[s*.269,-.034,-.062],[s*.395,-.054,-.02]);
    oval(ink,s*.313,-.011,.052,.073,.067,.08);
    oval(sole,s*.275,-.012,.081,.05,.043,.053);
  }
}
function mudguard({surface,line,rod}) {
  // Rolled arch over tyre
  function arch(u,t) {
    const a=-1.24+u*2.39,b=t*pi,r=.258+.069*Math.sin(b);
    return [.111*Math.cos(b),r*Math.cos(a)+.008,r*Math.sin(a)];
  }
  surface(red,28,12,arch,true);
  for(const s of both) {
    line(scarlet,.009,...Array.from({length:10},(_,i)=>arch(i/9,s===1?0:1)));
    line(ivory,.006,...Array.from({length:7},(_,i)=>arch(i/9+.12,s===1?.147:.853)));
    rod(steel,[s*.094,0,0],[s*.094,.198,.066],.027);
  }
}
function legs({rod,oval,box}) {
  oval(navy,0,.853,.342,.199,.124,.2);
  for(const s of both) {
    const x=s*.133;
    rod(navy,[x,.865,.354],[x,.79,-.063],.116,.107,14);
    oval(navy,x,.793,-.06,.107,.107,.11);
    rod(navy,[x,.796,-.061],[x,.491,-.044],.104,.094,16);
    rod(ink,[x,.57,-.048],[x,.49,-.043],.104,.102,14);
    rod(steel,[x,.544,-.046],[x,.533,-.045],.105,.105,14);
    oval(sole,x,.446,-.053,.091,.117,.093);
    oval(ink,x,.386,-.113,.098,.087,.164);
    oval(sole,x,.339,-.116,.1,.041,.168);
    box(ivory,x+s*.094,.368,-.141,.007,.012,.124);
  }
}
function coat({loft,rod,oval,line}) {
  loft(ivory,[[.876,.351,.109,.131],[.91,.355,.215,.199],[.956,.352,.225,.21],
    [1.028,.324,.209,.204],[1.139,.278,.218,.173],[1.207,.25,.189,.149],
    [1.235,.259,.095,.104]],.89);
  oval(ink,0,.909,.362,.224,.057,.206);
  oval(tan,0,.948,.362,.226,.025,.201);
  for (const s of both) {
    line(tan,.007,[s*.141,1.173,.362],[s*.165,1.093,.409],[s*.167,.976,.494]);
    rod(red,[s*.107,1.175,.399],[s*.164,1.172,.38],.013);
  }
  // Wrap scarf and knot
  oval(shadow,0,1.214,.254,.198,.095,.192);
  oval(scarlet,0,1.198,.25,.207,.062,.197,.09,0,-.055);
  oval(red,0,1.246,.258,.204,.063,.193,-.065);
  oval(red,-.083,1.208,.425,.087,.074,.109);
}

// A visor and chin surround conform to the helmet, with radiused corners
// in angular coordinates. Phi is latitude and theta runs across the face.
function shell(theta,phi,bias=0) {
  const rad=Math.cos(phi);
  return [(.355+bias)*rad*Math.sin(theta),(.349+bias)*Math.sin(phi),-(.379+bias)*rad*Math.cos(theta)];
}
function helmet({surface,rod,oval,line}) {
  surface(red,48,26,(u,t)=>shell(2*pi*u,-1.23+t*(pi/2+1.23)),true,true);
  oval(scarlet,0,-.299,0,.193,.038,.202);
  function stripe(x0,x1,c) {
    surface(c,4,36,(u,t)=>{
      const x=x0+(x1-x0)*u,r=Math.sqrt(1-x*x/.355**2),a=.22+3.99*t;
      return [x,.351*r*Math.sin(a),-.381*r*Math.cos(a)];
    },true);
  }
  stripe(-.054,.054,ivory);
  for(const s of both) {
    stripe(s*.074-.005,s*.074+.005,ivory);
    rod(shadow,[s*.315,-.053,.049],[s*.355,-.053,.049],.113,.106,26);
    rod(ivory,[s*.353,-.053,.049],[s*.369,-.053,.049],.096,.089,26);
    rod(ink,[s*.369,-.053,.049],[s*.374,-.053,.049],.061,.061,22);
    rod(red,[s*.374,-.053,.049],[s*.377,-.053,.049],.05,.049,22);
    line(0xffc798,.008,shell(s*.95,.685,.003),shell(s*.849,.805,.003),shell(s*.688,.886,.003));
  }
  function window(c,w,h,r) {
    surface(c,36,16,(u,t)=>{
      const y=2*t-1,k=Math.max(0,(Math.abs(y)-.54)/.46);
      return shell((2*u-1)*(w-.31*(1-Math.sqrt(Math.max(0,1-k*k)))),-.196+h*y,r);
    },true);
  }
  window(shadow,1.307,.574,.004);
  window(ivory,1.281,.552,.009);
  window(ink,1.171,.425,.015);
  // Glossy red peak, dark piping, curved reflected glint
  surface(scarlet,38,5,(u,t)=>{
    const a=2*u-1;
    return shell(1.37*a,.286-.131*a*a+.152*t,.016+.039*(1-a*a)*Math.sin(pi*t));
  },true);
  line(shadow,.012,...Array.from({length:13},(_,i)=>shell(1.37*(i/6-1),.286-.131*(i/6-1)**2,.017)));
  line(0x356572,.009,...[.68,.78,.86,.92,.968].map((a,i)=>shell(-a,.14-.007*i*i,.017)));
  line(0x356572,.008,...[.72,.8,.88,.94].map((a,i)=>shell(a,.127-.008*i*i,.017)));
}
function eyes({oval}) {
  for(const s of both) oval(0xfff5d9,s*.126,0,-.371,.024,.062,.018,0,-s*.33,-.105,18);
}

function scarf(parent) {
  const N=20, g=new T.BufferGeometry(), ix=[], color=[];
  const attr=new T.BufferAttribute(new Float32Array(2*(N+1)*3*3),3).setUsage(T.DynamicDrawUsage);
  for(let f=0;f<2;f++) for(let i=0;i<=N;i++) {
    for(let j=0;j<3;j++){
      const c=new T.Color((f?[shadow,scarlet,scarlet]:[scarlet,red,0xff6530])[j]);
      color.push(c.r,c.g,c.b);
      const k=(f*(N+1)+i)*3+j;
      if(j<2&&i<N)ix.push(k,k+1,k+3,k+3,k+1,k+4);
    }
  }
  g.setIndex(ix);
  g.setAttribute('position',attr);
  g.setAttribute('color',new T.Float32BufferAttribute(color,3));
  g.boundingSphere=new T.Sphere(v(-.1,1.25,1),1);
  const cloth=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  cloth.castShadow=true;
  parent.add(cloth);
  return function wave(t,rush,steer) {
    for(let f=0;f<2;f++)for(let i=0;i<=N;i++){
      const a=i/N, phase=a*8-t+f*.8, fold=Math.sin(phase);
      const x=-.078+a*(.135*Math.cos(phase*.73)+steer*.22-f*.18);
      const y=1.227+a*(.08-.17*f+.128*fold-.117*(1-rush)*a+.056*rush);
      const z=.426+a*(1-f*.29);
      for(let j=0;j<3;j++) {
        const d=j-1;
        attr.setXYZ((f*(N+1)+i)*3+j,x+d*.052*Math.sin(phase*.63)+.018*(1-d*d),
          y+d*(f?.039:.06),z-(i===N&&j===1 ? .061 : 0));
      }
    }
    attr.needsUpdate=true;
    g.computeVertexNormals();
  };
}

function shadowPad(parent) {
  const geo=new T.BufferGeometry(), pos=[],ix=[],colors=[];
  for(const [z,w,d,opacity] of [[0,.49,1.22,.31],[-.665,.176,.26,.54],[.665,.176,.26,.54]]) {
    const start=pos.length/3;
    pos.push(0,.016,z);
    colors.push(.002,.021,.027,opacity);
    for(let i=0;i<24;i++) {
      const a=2*pi*i/24;
      pos.push(w*Math.sin(a),.016,z+d*Math.cos(a));
      colors.push(.002,.021,.027,0);
      ix.push(start,start+i+1,start+(i+1)%24+1);
    }
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,4));
  geo.setIndex(ix);
  const pad=new T.Mesh(geo,new T.MeshBasicMaterial({transparent:true,vertexColors:true,depthWrite:false}));
  parent.add(pad);
  return pad;
}

// Collapse details below about five centimetres in the replay models.
// This only runs once, even when a long session fills the whole crew.
function simplifyReplay(source) {
  const cells=new Map(),vertices=[],colors=[],counts=[],refs=[],indices=[];
  const {position:p,color:c}=source.attributes;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const id=Math.round(21*x)+128*(Math.round(21*y)+128*Math.round(21*z));
    if(!cells.has(id)){
      cells.set(id,counts.length);
      vertices.push(0,0,0);
      counts.push(0);
      colors.push(0);
    }
    const j=cells.get(id);
    refs.push(j);
    counts[j]++;
    vertices[3*j]+=x;
    vertices[3*j+1]+=y;
    vertices[3*j+2]+=z;
    colors[j]+=.39*c.getX(i)+.51*c.getY(i)+.10*c.getZ(i);
  }
  const tint=[];
  counts.forEach((n,j)=>{
    for(let i=0;i<3;i++)vertices[3*j+i]/=n;
    const lum=.105+.94*colors[j]/n;
    tint.push(lum,lum,lum);
  });
  const ix=source.index.array;
  for(let i=0;i<ix.length;i+=3){
    const a=refs[ix[i]],b=refs[ix[i+1]],c=refs[ix[i+2]];
    if(a!==b&&b!==c&&c!==a)indices.push(a,b,c);
  }
  const result=new T.BufferGeometry();
  result.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  result.setAttribute('color',new T.Float32BufferAttribute(tint,3));
  result.setIndex(indices);
  result.computeVertexNormals();
  return result;
}

// A merged, shared pose keeps each transparent replay to a single draw.
let crewMesh;
function echo(tint) {
  if(!crewMesh) {
    const pose=createRider();
    pose.group.updateMatrixWorld();
    const items=[];
    pose.group.traverse(m=>{
      if(m.isMesh && m.material.depthWrite) items.push([m.geometry,0xffffff,m.matrixWorld]);
    });
    crewMesh=simplifyReplay(bake(items));
  }
  const group=new T.Group();
  const mesh=new T.Mesh(crewMesh,new T.MeshLambertMaterial({
    color:tint,emissive:tint,emissiveIntensity:.24,vertexColors:true,transparent:true,opacity:.54
  }));
  group.add(mesh);
  return {group,update(dt,state){mesh.rotation.z=-(state.lean||0);}};
}

export function createRider(tint=null) {
  if(tint!==null) return echo(tint);
  const group=new T.Group(), bank=pivot(group), body=pivot(bank);
  const pad=shadowPad(group);
  part(body,'frame',frame);
  part(body,'seat',seat,satin);
  const brakeLight=part(body,'brake',({oval})=>oval(0xffffff,0,.546,1.041,.124,.057,.041),new T.MeshBasicMaterial());
  const back=part(bank,'wheel',wheel,satin,0,.256,.665);
  const fork=pivot(bank,0,0,-.475);
  const front=part(fork,'wheel',wheel,satin,0,.256,-.19);
  part(fork,'fender',mudguard,lacquer,0,.256,-.19);
  const steering=pivot(body,0,1.064,-.423);
  part(steering,'bars',handle);
  part(steering,'headlight',({oval})=>oval(0xfff1bc,0,0,-.196,.104,.104,.036,0,0,0,28),lamp);
  part(body,'legs',legs,satin);
  const torso=part(body,'coat',coat,satin);
  const head=part(torso,'helmet',helmet,lacquer,0,1.504,.185);
  const blink=part(head,'eyes',eyes,lamp,0,-.054,0);
  const wave=scarf(torso);
  const arms=both.map(s=>{
    const upper=part(body,'upper',({oval,rod})=>{
      rod(ivory,[0,0,0],[0,.27,0],.094,.082,14);
      oval(ivory,0,0,0,.094,.093,.094);
      oval(ivory,0,.27,0,.082,.08,.082);
    },satin);
    const lower=part(body,'lower',({rod})=>{
      rod(ivory,[0,0,0],[0,.184,0],.082,.071,16);
      rod(tan,[0,.134,0],[0,.145,0],.078,.078,16);
      rod(ink,[0,.177,0],[0,.213,0],.067,.06,14);
    },satin);
    const hand=v(), elbow=v(), axis=v(), up=v(0,1,0);
    function align(mesh,end,len) {
      axis.subVectors(end,mesh.position);
      mesh.scale.y=axis.length()/len;
      mesh.quaternion.setFromUnitVectors(up,axis.normalize());
    }
    return ()=>{
      hand.set(s*.313,-.011,.052).applyQuaternion(steering.quaternion).add(steering.position);
      upper.position.set(.194*s,1.134,.221).add(torso.position);
      elbow.lerpVectors(upper.position,hand,.54);
      elbow.x+=s*.064;
      elbow.y-=.107;
      lower.position.copy(elbow);
      align(upper,elbow,.27);
      align(lower,hand,.213);
    };
  });

  let elapsed=0, spin=0, flutter=0, stroke=0, velocity=0, pitch=0, airborne=false;
  function update(dt,state) {
    const speed=state.speed||0,rush=Math.min(1,Math.abs(speed)/22);
    const steer=state.steer||0,stop=state.brake?1:0;
    dt=Math.max(0,Math.min(.06,dt));
    elapsed+=dt;
    flutter+=dt*(4+rush*11);
    spin=(spin-speed*dt/.256)%(2*pi);
    if(airborne&&!state.airborne)velocity=-.96;
    airborne=!!state.airborne;
    const goal=airborne ? .034 : -stop*rush*.026;
    velocity+=(goal-stroke)*253*dt;
    velocity*=Math.exp(-14*dt);
    stroke+=velocity*dt;
    bank.rotation.z=-(state.lean||0);
    bank.position.y=.068*(1-Math.cos(bank.rotation.z));
    pad.visible=!airborne;
    pitch+=((airborne ? .084 : -.052*stop*rush+(state.boost ? .022 : 0))-pitch)*(1-Math.exp(-11*dt));
    body.rotation.x=pitch;
    body.position.y=stroke+.003*Math.sin(elapsed*19)+.007*rush*Math.sin(spin*.58);
    front.rotation.x=back.rotation.x=spin;
    steering.rotation.y=fork.rotation.y=-steer*(.43-.255*rush);
    torso.position.set(steer*.027,.009*Math.sin(elapsed*3)-.021*rush,-.078*rush);
    head.rotation.set(.025*Math.sin(elapsed*2.7)-.081*rush,
      .226*(1-rush)-.285*steer+.083*Math.sin(elapsed*1.41),.043*Math.sin(elapsed*2.1)-bank.rotation.z*.31);
    blink.scale.y=.075+.925*Math.min(1,Math.abs((elapsed+1.7)%4.7-2.35)*13);
    for(const arm of arms)arm();
    wave(flutter,rush,steer);
    brakeLight.material.color.set(stop?0xff4924:0xd11914);
  }
  update(0,{});
  return {group,update};
}
