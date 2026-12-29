import * as T from './vendor/three.module.min.js';
import {ground} from './layout.js';

const pi=Math.PI, {sin,cos}=Math;
const seaLevel=-1.2;
const cream=0xffefcf, white=0xfff9e9, teal=0x104858, navy=0x093647,
      red=0xf54b25, ochre=0xffac37, glass=0x287583, mint=0x8bc4af;
const atmosphere=`
  varying vec3 p;
  uniform sampler2D grain;
  uniform float t;
  const vec2 sun=vec2(.58864,.80812);
  float sampleGrain(vec2 uv) { return texture2D(grain,uv/128.).r; }
`;
const sky=`
  varying vec3 p;
  void main() {
    p=position;
    vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*p,1.);
    gl_Position=clip.xyww;
  }
`;
const skyColour=atmosphere+`
  void main() {
    vec3 d=normalize(p);
    float h=max(.0,d.y);
    vec3 col=mix(vec3(1.,.758,.575),vec3(1.,.933,.801),smoothstep(.0,.165,h));
    col=mix(col,vec3(.39,.788,.84),smoothstep(.105,.57,h));
    col=mix(col,vec3(.109,.499,.705),smoothstep(.53,1.,h));
    vec2 uv=vec2(dot(d.xz,vec2(-sun.y,sun.x)),h);
    float thread=sampleGrain(uv*vec2(23.,396.)+vec2(.09*t,1.3));
    float streak=sampleGrain(uv*vec2(7.,97.)+vec2(.04*t,.7))*.7+.3*thread;
    float cloud=smoothstep(.71,.81,streak)*smoothstep(.035,.09,h)*(1.-smoothstep(.28,.65,h));
    col=mix(col,mix(vec3(1.,.769,.61),vec3(1.,.98,.879),smoothstep(.08,.27,h)),cloud*.61);
    float r=distance(d,normalize(vec3(sun.x,.10,sun.y)));
    col=mix(col,vec3(1.,.882,.614),.24*(1.-smoothstep(.061,.21,r)));
    col=mix(col,mix(vec3(1.,.478,.129),vec3(1.,.294,.096),smoothstep(.022,.151,h)),1.-smoothstep(.060,.0617,r));
    gl_FragColor=vec4(pow(col,vec3(2.2)),1.);
    #include <colorspace_fragment>
  }
`;
const waves=atmosphere+`
  void main() {
    vec3 delta=p-cameraPosition;
    float d=length(delta);
    vec2 view=delta.xz/max(length(delta.xz),.001);
    float az=dot(sun,view);
    vec2 uv=vec2(dot(p.xz,vec2(-sun.y,sun.x)),dot(p.xz,sun));

    float n=sampleGrain(uv*vec2(1.93,9.3)+vec2(.16*t,t*1.14));
    float m=sampleGrain(uv*vec2(1.24,5.7)-vec2(.25*t,1.52*t));
    float r=sampleGrain(uv*vec2(.49,1.65)+vec2(.19*t,-.35*t));
    float ripple=.37*n+.32*m+.31*r;
    float shallows=1.-smoothstep(3.,41.,p.x+r*6.);
    vec3 sea=mix(vec3(.016,.477,.595),vec3(.04,.71,.712),shallows);
    sea=mix(sea,vec3(.0,.41,.475),smoothstep(24.,130.,d)*.65);
    sea+=vec3(.134,.195,.176)*(smoothstep(.38,.57,ripple)-.58);
    float fleck=smoothstep(.687,.73,ripple);
    float shine=smoothstep(.934,1.,az)*.068+smoothstep(.991,1.,az)*.099;
    float glitter=smoothstep(.728-shine,.793-shine,ripple);
    sea=mix(sea,vec3(.69,.944,.85),fleck*.55);
    sea=mix(sea,vec3(1.,.966,.771),glitter);
    sea+=vec3(.12,.068,.025)*shine*4.;
    sea=mix(sea,vec3(.448,.766,.773),smoothstep(92.,314.,d));
    gl_FragColor=vec4(pow(max(sea,vec3(.0)),vec3(2.2)),1.);
    #include <colorspace_fragment>
  }
`;
function waterAndSky(scene,random) {
  const data=new Uint8Array(128*128);
  for(let i=0;i<data.length;i++)data[i]=random()*256;
  const tex=new T.DataTexture(data,128,128,T.RedFormat);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.magFilter=tex.minFilter=T.LinearFilter;
  tex.needsUpdate=true;
  const uniforms={grain:{value:tex},t:{value:0}};
  const dome=new T.Mesh(new T.BoxGeometry(2,2,2),new T.ShaderMaterial({
    uniforms,side:T.BackSide,depthWrite:false,vertexShader:sky,fragmentShader:skyColour
  }));
  dome.frustumCulled=false;
  dome.renderOrder=10;
  const sea=new T.Mesh(new T.PlaneGeometry(2000,2000).rotateX(-pi/2),new T.ShaderMaterial({
    uniforms,vertexShader:`varying vec3 p;
      void main(){
        p=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,fragmentShader:waves
  }));
  sea.position.y=seaLevel;
  scene.add(dome,sea);
  return uniforms.t;
}

// Flat colour facets grouped by object, including both the sun-facing and
// shadow sides of the cliffs. Coordinates are [east, elevation, south].
const paint=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
const enamel=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
function batch(){
  const p=[],col=[],tone=new T.Color();
  function tri(c,a,b,d,shade=1) {
    p.push(...a,...b,...d);
    tone.set(c).multiplyScalar(shade);
    for(let i=0;i<3;i++)col.push(tone.r,tone.g,tone.b);
  }
  function quad(c,a,b,d,e,shade=1) {
    tri(c,a,b,d,shade);
    tri(c,a,d,e,shade);
  }
  function box(c,x,y,z,w,h,d){
    const l=x-w/2,r=x+w/2,a=y-h/2,b=y+h/2,u=z-d/2,v=z+d/2;
    quad(c,[l,a,u],[l,b,u],[r,b,u],[r,a,u]);
    quad(c,[l,a,v],[r,a,v],[r,b,v],[l,b,v]);
    quad(c,[l,b,u],[l,b,v],[r,b,v],[r,b,u]);
    quad(c,[l,a,u],[r,a,u],[r,a,v],[l,a,v]);
    quad(c,[l,a,v],[l,b,v],[l,b,u],[l,a,u]);
    quad(c,[r,a,u],[r,b,u],[r,b,v],[r,a,v]);
  }
  function pole(c,x,y,z,h,r,r2=r,n=10) {
    const pt=(i,Y,R)=>[x+R*sin(i*2*pi/n),Y,z+R*cos(i*2*pi/n)];
    for(let i=0;i<n;i++) {
      const a=pt(i,y,r),b=pt(i+1,y,r),d=pt(i+1,y+h,r2),e=pt(i,y+h,r2);
      quad(c,a,b,d,e);
      tri(c,[x,y+h,z],e,d);
    }
  }
  function mesh(mat=paint) {
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(col,3));
    if(mat!==paint)geo.computeVertexNormals();
    return new T.Mesh(geo,mat);
  }
  return {tri,quad,box,pole,mesh};
}

function landscape(scene,random) {
  // Distant blue silhouettes across the bay are independent of town fog.
  const background=batch();
  for(let layer=0;layer<2;layer++) {
    let last;
    for(let i=0;i<=200;i++) {
      const a=-1.45+i*.019, radius=layer?228:322;
      const gap=Math.min(1,Math.max(0,Math.abs(a-.64)*2.64-.24+layer*.09));
      const height=radius*gap*(.126+.037*sin(a*7+layer*7)+.018*sin(a*21)+.018*random());
      const x=radius*sin(a),z=radius*cos(a),tip=[x,height-1.6,z],foot=[x,-10,z];
      if(last) {
        background.quad(layer?0x84b0b4:0xadbfbe,last.foot,last.tip,tip,foot);
        if(layer && random()>.68)
          background.tri(0xedc398,last.foot,foot,[x*.999,height*(.18+random()*.5),z*.999]);
      }
      last={foot,tip};
    }
  }
  const ridge=background.mesh(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false}));
  scene.add(ridge);
  const shore=batch();
  function cliff(x,z,rx,rz,h,green,rock) {
    const n=15;
    let first,prev;
    for(let i=0;i<=n;i++) {
      const a=i*2*pi/n, r=.85+random()*.22, y=h*(.85+.17*random());
      const dx=rx*cos(a)*r,dz=rz*sin(a)*r;
      const col=[ [x+dx*1.17,-2,z+dz*1.15], [x+dx,.23*y,z+dz],
        [x+dx*.79,y*.83,z+dz*.83],[x+dx*.719,y,z+dz*.726] ];
      if(i===n)col.splice(0,4,...first);
      if(!i)first=col;
      if(prev) {
        const facing=cos(a-.21)*.78-sin(a-.21)*.62+random()*.34;
        const tint=facing<-.48?0x456f77:facing<.13?0xa38d76:rock;
        const shade=.83+.24*random();
        shore.quad(0x46656b,prev[0],prev[1],col[1],col[0],shade);
        shore.quad(tint,prev[1],prev[2],col[2],col[1],shade);
        if(random()>.31)shore.tri(tint,prev[1],col[0],col[1],shade*.8);
        shore.quad(green,prev[2],prev[3],col[3],col[2],shade);
        shore.tri(0x608352,[x,h*1.065,z],prev[3],col[3],shade);
      }
      prev=col;
    }
  }
  // Folded mountain curtain along the three inland edges, rising from
  // precisely the terrain elevations at the limits of the playable area.
  function hills(x,z,X,Z,n) {
    const dx=X-x,dz=Z-z,len=Math.hypot(dx,dz);
    let last;
    for(let i=0;i<=n;i++) {
      const a=i/n,u=x+dx*a,w=z+dz*a,y=ground(u,w);
      const heightScale=z===110 ? .25+.75*T.MathUtils.smoothstep(15-u,0,50) : 1;
      const h=heightScale*(46+14*sin(i*.27)+19*sin(i*.139)+random()*9);
      const q=(d,l)=>[u-d*dz/len,y+l,w+d*dx/len];
      const next=[q(0,-6),q(0,0),q(17+random()*11,h*.58),q(39,h),q(85,h+heightScale*(35+18*cos(i*.49))),q(127,0)];
      if(last) {
        for(let j=0;j<5;j++) {
          const base=[0x426e69,0x557756,0x41665a,0x325967,0x335158][j];
          const c=j===2&&random()>.71?0xc7ab85:base;
          shore.tri(c,last[j],next[j],last[j+1],.86+random()*.35);
          shore.tri(base,last[j+1],next[j],next[j+1],.82+random()*.38);
        }
      }
      last=next;
    }
  }
  hills(-235,110,38,110,53);
  hills(-46,-175,-235,-175,44);
  hills(-235,-175,-235,110,60);
  for(const [x,z,r,d,h] of [
    [-268,135,39,44,74],[-268,-205,48,38,91],
    [4,175,63,38,54],[38,151,17,26,34],[49,139,11,14,23],[63,141,7,9,13],
    [-46,-220,56,31,59],[-13,-202,24,17,31],[10,-200,12,16,19],[38,-227,44,30,31],
    [188,-96,35,54,30],[162,-70,15,12,17],[168,-48,13,9,9],
    [130,77,32,19,21],[114,64,13,12,26],[104,60,8,7,14],[97,61,4,6,6]
  ]) cliff(x,z,r,d,h,0x326658,0xffcf96);
  scene.add(shore.mesh());
}

// Sections describe the outline at the gunwale. Follow that outline with
// progressively narrower strakes to give the hull a flared bow.
function hull(b,outline,rings,deck) {
  function pt(i,j,s){
    const [x,z]=outline[i], [y,k]=rings[j];
    return [x,y,z*k*s];
  }
  for(const s of [-1,1]) {
    for(let i=1;i<outline.length;i++) {
      for(let j=1;j<rings.length;j++)
        b.quad(rings[j][2],pt(i-1,j-1,s),pt(i,j-1,s),pt(i,j,s),pt(i-1,j,s));
      const j=rings.length-1;
      b.quad(deck,pt(i-1,j,s),pt(i,j,s),pt(i,j,0),pt(i-1,j,0));
    }
  }
  for(let j=1;j<rings.length;j++)
    b.quad(rings[j][2],pt(0,j-1,1),pt(0,j-1,-1),pt(0,j,-1),pt(0,j,1));
}
function yacht(scene,x,z,yaw,scale,accent,fishing=false) {
  const b=batch(), {tri,quad,box,pole}=b;
  hull(b,[[-2.8,.63],[-1.2,.89],[.72,.94],[2.12,.54],[3.16,0]],
    [[-.42,.41],[.18,.92,navy],[.3,.96,accent],[.49,1,white],[.555,1.02,ochre]],cream);
  box(cream,-.39,.715,0,1.95,.36,1.24);
  for(const s of [-1,1])for(let i=0;i<3;i++)box(glass,-1+.59*i,.723,.624*s,.39,.151,.02);
  if(!fishing) {
    pole(cream,.42,.49,0,6.83,.045,.02,6);
    box(ochre,-.924,1.17,0,2.7,.053,.065);
    // Two billowing sails; seam and a dyed foot on the mainsail.
    for(const s of [-1,1]) {
      function point(u,v){
        const half=s<0?2.74:2.33;
        return [.42+s*(.082+u*half*(1-v)),(s<0?1.23:.82)+v*(s<0?5.83:5.48),
          (1-v)*(.44*sin(u*pi)+.23*u)];
      }
      const levels=s<0?[0,.065,.09,.126,1]:[0,.039,1];
      for(let j=1;j<levels.length;j++)for(let i=0;i<5;i++){
        const a=i/5,w=(i+1)/5,v=levels[j-1],t=levels[j];
        const c=j===1||(j===3&&s<0)?accent:s<0?white:cream;
        quad(c,point(a,v),point(w,v),point(w,t),point(a,t));
      }
    }
    tri(red,[.4,7.3,0],[.4,6.94,0],[-.38,7.18,.17]);
  } else {
    box(cream,-.37,1.16,0,1.53,.81,1.2);
    box(glass,-.39,1.325,0,1.57,.412,1.235);
    box(accent,-.39,1.59,0,2.02,.16,1.65);
    pole(navy,.13,1.55,0,.998,.038);
    for(const s of [-1,1])for(const x of [-1,-.38,.22])box(cream,x,1.35,s*.628,.098,.45,.03);
  }
  const boat=b.mesh(enamel);
  boat.position.set(x,seaLevel,z);
  boat.scale.setScalar(scale);
  scene.add(boat);
  return t=>{
    const f=t+z;
    boat.rotation.set(.047*sin(f*1.1),yaw+.08*sin(.26*f),.034*cos(.84*f),'YXZ');
    boat.position.y=seaLevel+.084*scale*sin(f*1.46);
  };
}

function carFerry(scene) {
  const b=batch(),{box,pole,quad}=b;
  hull(b,[[0,5.25],[15.4,5.25],[18,5.1],[20.6,4.35],[22.4,2.97],[23.97,0]],
    [[-2.1,.827],[-.83,.978,navy],[-.64,1,red],[-.16,1,cream],[0,1,teal]],0x557c7e);
  // Rubberised vehicle lane, its rolled edges and boarding marks.
  box(0x77938e,8.489,.004,0,16.98,.012,8.99);
  for(const s of [-1,1]){
    box(cream,8.48,.016,s*3.89,16.96,.008,.109);
    for(let i=0;i<3;i++){
      const x=2.3+i*3.8,z=1.36*s;
      quad(ochre,[x,.025,0],[x-.78,.025,z],[x-1.22,.025,z],[x-.44,.025,0]);
    }
    box(cream,8.72,.579,s*4.984,17.41,1.167,.854);
    box(red,8.72,.751,s*5.42,17.44,.207,.04);
    box(teal,8.72,1.19,s*4.985,17.43,.107,.991);
    box(white,8.68,1.853,s*5.12,17.3,.075,.075);
    for(let i=0;i<13;i++)pole(cream,.08+i*1.433,1.19,s*5.12,.671,.032,.032,5);
    // Docking fenders, striped lifebuoys and stern guide lights
    for(let i=0;i<4;i++){
      const x=1.26+4.4*i;
      pole(navy,x,-.801,s*5.49,1.414,.239);
      pole(white,x,.038,s*5.49,.14,.245);
      const pt=(j,r)=>[x+r*cos(j*pi/8),1.566+r*sin(j*pi/8),s*5.242];
      for(let j=0;j<16;j++)quad(j%4===0?white:red,pt(j,.241),pt(j+1,.241),pt(j+1,.399),pt(j,.399));
    }
    box(teal,.333,1.57,s*4.891,.529,1.54,.675);
    pole(cream,.324,2.31,s*4.89,.165,.22);
    pole(0x72ffc8,.324,2.47,s*4.89,.334,.16);
    for(let i=0;i<8;i++)box(i%2?navy:ochre,.061,.14+.144*i,s*4.89,.194,.143,.722);
    // Supports for the passenger lounge over the forward deck
    box(white,14.23,1.975,s*4.921,6.96,3.931,.826);
    box(red,14.23,2.733,s*4.921,6.975,.182,.843);
    for(let i=0;i<4;i++)box(teal,11.76+i*1.5,2,s*5.341,1.241,.889,.022);
  }
  box(cream,18.127,1.92,0,2.211,3.84,8.97);
  box(teal,16.99,1.416,0,.128,2.82,2.044);
  box(mint,16.89,1.92,0,.147,.91,1.62);
  box(cream,14.791,3.849,0,9.76,.49,11.026);
  box(red,14.81,4.145,0,9.84,.216,11.088);
  box(cream,15.542,4.862,0,8.451,1.378,9.082);
  box(glass,15.542,5.419,0,8.498,1.019,9.14);
  box(navy,15.381,6.028,0,9.67,.253,9.842);
  box(white,15.381,6.211,0,9.695,.151,9.874);
  for(const s of [-1,1]){
    for(let i=0;i<8;i++)box(cream,11.36+i*1.169,5.405,s*4.57,.124,1.036,.135);
    for(let i=0;i<9;i++)box(cream,15.54+s*4.252,5.405,(i-4)*1.122,.129,1.034,.1);
    pole(red,13.711,6.255,s*2.347,2.203,1.072,.933,18);
    pole(white,13.711,7.61,s*2.347,.442,1.011,.984,18);
    pole(navy,13.711,8.456,s*2.347,.374,.991,.991,18);
    pole(white,17.44,6.25,s*3.57,1.347,.089);
    pole(s>0?red:mint,17.44,7.59,s*3.57,.349,.144);
  }
  pole(cream,17.6,6.164,0,4.132,.119,.039);
  box(cream,17.604,8.841,0,.119,.139,3.801);
  box(ochre,17.604,9.121,0,.264,.316,.993);
  for(let i=0;i<3;i++){
    const x=17.593-.59*i;
    quad([0x128363,white,red][i],[x,10.25,.04],[x,9.276,.04],[x-.604,9.118,.289],[x-.604,10.18,.289]);
  }
  const ferry=b.mesh(enamel);
  const ramp=batch();
  ramp.box(0x637b7b,-1.26,.012,0,2.65,.054,8.94);
  for(let i=0;i<13;i++)ramp.box(0x99b2a7,-i*.2,.04,0,.063,.021,8.9);
  for(let s of [-1,1])for(let i=0;i<7;i++)
    ramp.box(i%2?navy:ochre,-.19-.37*i,.057,s*4.27,.37,.025,.32);
  const flap=ramp.mesh(enamel);
  ferry.add(flap);
  ferry.position.set(24,0,-100);
  ferry.castShadow=true;
  ferry.receiveShadow=true;
  scene.add(ferry);
  const trail=batch();
  for(let i=0;i<52;i++){
    const x=-i*.29,z=(4.86+.265*-x+.34*sin(i*.88))*(i%2?1:-1);
    trail.tri(i%5?0x87ddd3:white,[x,.026,z],[x-1.8,.03,z*1.026],[x-.944,.028,z*.934]);
  }
  const foam=trail.mesh();
  scene.add(foam);
  return (time,offset)=>{
    const moving=Math.min(offset*.3,1);
    ferry.position.x=24+offset;
    flap.rotation.z=-Math.min(1,Math.max(0,(offset-1.72)/2))*1.47;
    ferry.rotation.x=.007*moving*sin(time*1.78);
    ferry.position.y=.045*moving*sin(time*1.6);
    foam.position.set(ferry.position.x,seaLevel,-100);
    foam.visible=offset>.02;
    foam.scale.set(Math.min(1,offset/17),1,.98+.03*sin(time*5));
  };
}

function flock(scene) {
  // The birds glide in loose formation, with a folded wing on the upstroke.
  const g=new T.BufferGeometry(),ix=[],c=[];
  const data=new T.BufferAttribute(new Float32Array(24*6*3),3).setUsage(T.DynamicDrawUsage);
  for(let i=0;i<24;i++){
    const k=6*i;
    ix.push(k,k+1,k+3,k+3,k+1,k+2,k+1,k+4,k+2,k+4,k+5,k+2);
    for(let j=0;j<6;j++){
      const color=new T.Color(j===5?navy:i<10?teal:cream);
      c.push(color.r,color.g,color.b);
    }
  }
  g.setIndex(ix);
  g.setAttribute('position',data);
  g.setAttribute('color',new T.Float32BufferAttribute(c,3));
  const birds=new T.Mesh(g,paint);
  birds.frustumCulled=false;
  scene.add(birds);
  return t=>{
    for(let i=0;i<12;i++){
      const a=i*.182+t*.062;
      const x=i<5?22+13*sin(a)+i*2.68:25+23*cos(a+i);
      const z=i<5?24+6*cos(a)-i*1.37:-118+i*3.88+15*sin(a+i);
      const y=5.39+1.35*sin(.54*t+i)+i*.733;
      const rise=.141+.354*Math.max(0,cos(t*.986+i))*sin(t*5.7+i);
      const heading=i<5?.31+.563*sin(a):a+i;
      const dx=sin(heading),dz=cos(heading);
      for(let j=0;j<2;j++) {
        const s=j?1:-1,k=(2*i+j)*6;
        const pt=(n,u,v,w)=>data.setXYZ(k+n,x+u*s*dx+w*dz,y+v,z+u*s*dz-w*dx);
        pt(0,0,0,.212);pt(1,.41,rise,.13);pt(2,.37,rise,-.049);
        pt(3,0,0,-.146);pt(4,.691,rise*.873,-.027);pt(5,.963,rise*.63-.129,-.183);
      }
    }
    data.needsUpdate=true;
  };
}

export function buildBay(scene) {
  let seed=34172;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  const clock=waterAndSky(scene,random);
  landscape(scene,random);
  const ships=[
    [25,16,-.54,.89,red],[37,62,-.09,.84,ochre],[75,55,.41,1.09,glass],
    [79,118,-.72,1.17,red],[16,49,-.69,.75,red,true],[5,56,.41,.8,teal,true],
    [24,-32,.63,.94,red],[28,-68,.63,.877,teal,true],[49,-49,.95,1.37,ochre],
    [94,-12,.14,.83,white],[39,-136,-.77,1.31,red],[11,-157,-.56,.91,glass,true],
    [74,-166,-.23,1.03,cream],[-12,-188,.42,.8,red]
  ].map(spec=>yacht(scene,...spec));
  const birds=flock(scene), depart=carFerry(scene);
  function update(time,ferryOffset=0) {
    clock.value=time;
    birds(time);
    depart(time,ferryOffset);
    for(const sway of ships)sway(time);
  }
  update(0);
  return {update};
}
