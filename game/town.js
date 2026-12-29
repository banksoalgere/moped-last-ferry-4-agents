import * as T from './vendor/three.module.min.js'
import {buildings, props, colliders, segments, offset, ground, shoreX, near, terraces, stairs, roofHeight, stepHeight, shelters} from './layout.js'

const PI=Math.PI,TAU=PI*2, sin=Math.sin,cos=Math.cos
let seed
const rand=()=> (seed=seed*16807%2147483647)/2147483647
const pick=a=>a[Math.floor(rand()*a.length)]
const cream=0xffe6bc, ivory=0xfff6df, umber=0x77412e, ink=0x193e40, sea=0x16877a, coral=0xf35331, gold=0xffb636
const plaster=[0xffbb78,0xffd18a,0xffe0b0,0xffe6bd,0xef9574,0xf5c371,0xf79068,0xffdaa8,0xffc299,0xf4ac82,0xed8462,0xf7dfa9,0xa9d2bc]
const paint=[0x14776b,0x235f55,0x326b66,0x318e79,0x155565,0x528645]
const leaves=[0x275941,0x347046,0x49783b,0x7f993d,0x99ac42]
const colorCache=new Map()
function rgb(c){
  if(typeof c==='object')return c
  if(!colorCache.has(c))colorCache.set(c,new T.Color(c))
  return colorCache.get(c)
}
function tint(c,k){return rgb(c).clone().multiplyScalar(k)}

// Architectural illustrations share one atlas. Each cell has a small bleed
// guard so the warm plaster doesn't leak into the deep window reveals.
const labels=['GELATO','PIZZA','PESCE','BAR','PORTO','CORALLO','CAFFÈ','LIDO','VINO','MERCATO','PALAZZO','LIMONE','FORNO','PASTA','FIORI','OLIO']
function canvas(size,draw,repeat=false){
  if(typeof document==='undefined')return null
  const el=document.createElement('canvas')
  el.width=el.height=size
  draw(el.getContext('2d'))
  const map=new T.CanvasTexture(el)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  if(repeat)map.wrapS=map.wrapT=T.RepeatWrapping
  return map
}
function atlas(c){
  function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
  function arch(x,y,w,h,col){
    c.fillStyle=col;c.beginPath();c.arc(x+w/2,y+w/2,w/2,PI,TAU)
    c.lineTo(x+w,y+h);c.lineTo(x,y+h);c.fill()
  }
  for(let n=0;n<16;n++){
    c.setTransform(2,0,0,2,(n%4)*512,Math.floor(n/4)*512)
    rect(0,0,256,256,'#fff2dc')
    if(n<4){
      rect(0,0,256,256,'#734334')
      rect(1,1,254,241,'#fff0cf')
      rect(9,9,238,222,'#073640')
      for(let j=0;j<2;j++)for(let i=0;i<2;i++){
        const x=18+114*i,y=18+j*103
        const g=c.createLinearGradient(x,y,x+72,y+105)
        g.addColorStop(0,'#102b30');g.addColorStop(1,n===2?'#eea650':n===1?'#236063':'#45989b')
        rect(x,y,105,95,g)
        if(n===0||n===2){
          c.fillStyle='#ffddb8';c.beginPath()
          const k=i===0?1:-1,u=x+105*i
          c.moveTo(u,y);c.lineTo(u+39*k,y);c.lineTo(u+10*k,y+70);c.lineTo(u+28*k,y+95);c.lineTo(u,y+95);c.fill()
        }
      }
      rect(124,14,7,210,'#ffdea7');rect(14,113,228,5,'#ffdea7')
      rect(12,10,232,18,'#001d2955')
      rect(0,228,256,18,'#fff7dd')
    }else if(n===4){
      rect(0,0,256,256,'#ced4b8')
      rect(14,7,228,243,'#64726d')
      for(let y=10;y<247;y+=10){
        rect(20,y,216,7,'#cbd7c1')
        rect(18,y,219,2,'#f5f5dc')
      }
      rect(12,115,232,11,'#e1e9d8')
      rect(0,0,8,256,'#ffffff')
    }else if(n<8){
      if(n===5){rect(0,0,256,256,'#fff4d1');rect(13,10,230,246,'#642f24')
        for(let x=22;x<238;x+=21)rect(x,16,19,240,'#a95934')
        for(const y of [25,118,219])rect(20,y,216,13,'#c97a46')
        rect(119,16,16,240,'#703622');rect(93,143,16,7,'#ffb323')
      }else{
        rect(0,0,256,256,'#ffffff')
        arch(0,0,256,256,'#fff0c8');arch(12,12,232,256,'#805640');arch(19,22,218,256,'#102e34')
        for(let i=0;i<4;i++)rect(36+i*47,140,41,116,n===6?'#185562':'#1c3734')
        rect(21,130,214,6,'#ebac69');rect(125,130,6,126,'#ebac69')
      }
    }else{
      const k=(n-8)*2
      for(let i=0;i<2;i++){
        rect(0,i*128,256,128,'#ffffff')
        c.textBaseline='middle';c.textAlign='center';c.font='bold 51px Georgia, serif'
        c.fillStyle='#113c3c';c.fillText(labels[k+i],128,i*128+65,237)
        rect(9,i*128+18,238,3,'#da7c3e');rect(9,i*128+109,238,3,'#da7c3e')
      }
    }
  }
}
function paving(c){
  c.fillStyle='#98867b';c.fillRect(0,0,1024,1024)
  // Limestone setts in broken courses with chips, bevel and mineral flecks.
  for(let i=0;i<20;i++){
    let x=-Math.floor(rand()*87),y=i*51.2
    while(x<1024){
      const w=60+rand()*65,g=152+rand()*29
      for(const u of [x,x+1024]){
        if(u>=1024)continue
        for(let j=0;j<3;j++){
          c.fillStyle=j===0?'#796d6499':j===1?'#e7d8c2':'rgb('+g+','+(g-6)+','+(g-11)+')'
          c.beginPath()
          c.roundRect(u+1+j*.35,y+1+j*1.3,w-1.6-j*.75,50-j*1.8,3+rand()*3)
          c.fill()
        }
      }
      x+=w
    }
  }
  const pixels=c.getImageData(0,0,1024,1024)
  for(let i=0;i<pixels.data.length;i+=4){
    const g=(rand()-.5)*17
    for(let j=0;j<3;j++)pixels.data[i+j]+=g
  }
  c.putImageData(pixels,0,0)
}
function tiles(c){
  for(let y=0;y<512;y+=32)for(let x=0;x<512;x+=16){
    const g=c.createLinearGradient(x,y,x+16,y)
    g.addColorStop(0,'#8e3a23');g.addColorStop(.4,'#e47543');g.addColorStop(.7,'#ff9b60');g.addColorStop(1,'#c65c32')
    c.fillStyle=g;c.fillRect(x,y,16,32);c.fillStyle='rgba(92,23,0,'+rand()*.32+')';c.fillRect(x,y,16,32)
    c.fillStyle='#75301d';c.fillRect(x,y,16,2)
  }
}

// Bake local frames, face normals, vertex light and indices once. Splitting
// into neighbourhoods lets Three frustum-cull the town on each camera pass.
let chunks, batch, frame
function at(x=0,z=0,a=0,y=0){
  frame={x,z,c:cos(a),s:sin(a),y}
  const key=Math.floor((x+22)/55)+10*Math.floor((z+22)/55)
  if(!chunks.has(key))chunks.set(key,[])
  batch=chunks.get(key)
}
function point(x,y,z){return [frame.x+frame.c*x+frame.s*z,frame.y+y,frame.z-frame.s*x+frame.c*z]}
const uvDefault=[0,0,1,0,1,1,0,1]
function face(p,q,r,t,color,mat=0,uv=uvDefault,low=1){
  const b=batch[mat]??={pos:[],col:[],n:[],uv:[],idx:[]}
  const start=b.pos.length/3, a=rgb(color)
  const ax=q[0]-p[0],ay=q[1]-p[1],az=q[2]-p[2],bx=r[0]-p[0],by=r[1]-p[1],bz=r[2]-p[2]
  let nx=ay*bz-az*by, ny=az*bx-ax*bz, nz=ax*by-ay*bx
  const scale=127/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1)
  nx=Math.round(nx*scale); ny=Math.round(ny*scale); nz=Math.round(nz*scale)
  for(let i=0;i<(t?4:3);i++){
    const v=i===0?p:i===1?q:i===2?r:t
    const vertex=Array.isArray(color)?color[i]:a
    const k=255*(i<2?low:1)
    b.pos.push(v[0],v[1],v[2]); b.n.push(nx,ny,nz)
    b.col.push(Math.min(255,vertex.r*k),Math.min(255,vertex.g*k),Math.min(255,vertex.b*k))
    if(mat)b.uv.push(uv[i*2],uv[i*2+1])
  }
  b.idx.push(start,start+1,start+2)
  if(t)b.idx.push(start,start+2,start+3)
}
function panel(x,y,z,w,h,color,cell=-1,low=1){
  let uv
  if(cell>=0){
    const sign=cell>=8
    const a=sign ? 8+Math.floor((cell-8)*.5):cell
    const u=a%4*.25+.003,v=1-Math.floor(a/4)*.25-.003-(sign?(cell%2)*.125:0)
    const b=u+.244,d=v-(sign?.119:.244)
    uv=[u,d,b,d,b,v,u,v]
  }
  face(point(x-w/2,y,z),point(x+w/2,y,z),point(x+w/2,y+h,z),point(x-w/2,y+h,z),color,cell>=0?1:0,uv,low)
}
function box(x,y,z,w,h,d,c,low=.88,bottom=false){
  const l=x-w/2,r=x+w/2,f=z+d/2,k=z-d/2,t=y+h
  const A=point(l,y,f),B=point(r,y,f),C=point(r,y,k),D=point(l,y,k)
  const E=point(l,t,f),F=point(r,t,f),G=point(r,t,k),H=point(l,t,k)
  face(A,B,F,E,c,0,undefined,low);face(B,C,G,F,c,0,undefined,low)
  face(C,D,H,G,c,0,undefined,low);face(D,A,E,H,c,0,undefined,low)
  face(E,F,G,H,c);if(bottom)face(D,C,B,A,c)
}
function tube(x,y,z,r,h,c,n=8,top=r,dx=0,dz=0){
  const mid=point(x+dx,y+h,z+dz)
  for(let i=0;i<n;i++){
    const a=i*TAU/n,b=(i+1)*TAU/n
    const p=point(x+r*sin(a),y,z+r*cos(a)),q=point(x+r*sin(b),y,z+r*cos(b))
    const u=point(x+dx+top*sin(b),y+h,z+dz+top*cos(b)),v=point(x+dx+top*sin(a),y+h,z+dz+top*cos(a))
    face(p,q,u,top?v:null,c,0,undefined,.7)
    if(top)face(mid,v,u,null,c)
  }
}
function crown(x,y,z,w,h,d,c,n=7){
  const m=point(x,y+h,z),l=point(x,y-h,z)
  let p=point(x,y,z+d),first=p
  const broad=w>.3
  let rim=point(x,y+h*.68,z+.72*d),start=rim
  for(let i=1;i<=n;i++){
    const a=i*TAU/n,k=.88+rand()*.23
    const q=i===n?first:point(x+sin(a)*w*k,y+(rand()-.5)*h*.5,z+cos(a)*d*k)
    if(broad){
      const next=i===n?start:point(x+sin(a)*w*k*.71,y+h*(.61+.15*sin(i*8)),z+cos(a)*d*k*.71)
      face(p,q,next,rim,c,0,undefined,.78)
      face(rim,next,m,null,c)
      rim=next
    }else face(p,q,m,null,c,0,undefined,.75)
    face(q,p,l,null,c,0,undefined,.72)
    p=q
  }
}
function bake(scene){
  const maps=[null,canvas(2048,atlas),canvas(1024,paving,true),canvas(512,tiles,true)]
  const materials=maps.map(map=>new T.MeshLambertMaterial({vertexColors:true,map}))
  for(const parts of chunks.values())parts.forEach((b,i)=>{
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(b.pos,3))
    g.setAttribute('normal',new T.Int8BufferAttribute(b.n,3,true))
    g.setAttribute('color',new T.Uint8BufferAttribute(b.col,3,true))
    if(i)g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2))
    g.setIndex(b.idx)
    const mesh=new T.Mesh(g,materials[i])
    mesh.receiveShadow=true;mesh.castShadow=i!==2
    mesh.matrixAutoUpdate=false
    scene.add(mesh)
    parts[i]=null
  })
  chunks=null; batch=null
}
function clearance(x,z,s){
  const u=x-s.x,v=z-s.z
  return Math.max(Math.abs(u*s.cos-v*s.sin)-s.w/2,Math.abs(u*s.sin+v*s.cos)-s.d/2)
}
function yard(x,z){
  const town=x>-155 || z>20
  let edge=4
  for(const s of near(x,z))edge=Math.min(edge,clearance(x,z,s))
  let lane=10
  for(const s of segments)lane=Math.min(lane,clearance(x,z,s))
  const garden=lane>3 && edge>1 && (x<-158||z<-146)
  const c=garden?0xb7c76d:lane<-.6?0xfff6e8:town?0xffe6c6:0xffe19d
  return tint(c,edge<.6?.66:edge<1.6?.89:lane<-.6?.86:1)
}
function terrain(){
  const p=(x,z)=>[x,ground(x,z),z]
  const hues=new Map()
  function shade(x,z){
    const id=x*1000+z
    if(!hues.has(id))hues.set(id,yard(x,z))
    return hues.get(id)
  }
  for(let z=-175;z<110;z+=2){
    const v=Math.min(110,z+2), a=shoreX(z), b=shoreX(v),max=Math.max(a,b)
    for(let x=-235;x<max;x+=2){
      at(x,z)
      const l=Math.min(x,b),r=Math.min(x+2,b),k=Math.min(x,a),f=Math.min(x+2,a)
      const uv=[l/6,v/6,r/6,v/6,f/6,z/6,k/6,z/6]
      const c=[shade(l,v),shade(r,v),shade(f,z),shade(k,z)]
      if(l===r)face(p(f,z),p(k,z),p(l,v),null,[c[2],c[3],c[0]],2,uv.slice(4).concat(uv.slice(0,2)))
      else face(p(l,v),p(r,v),p(f,z),k===f?null:p(k,z),c,2,uv)
    }
  }
  // Sunken gutters marked by a continuous double band of travertine.
  for(const s of segments){
    if(s.index===1)continue
    at(s.x,s.z,s.a)
    for(const side of [-1,1]){
      const z=side*(s.d/2-.72),n=Math.ceil(s.w/1.5)
      if(s.index===0&&s.x===0&&s.z>-16&&side>0)continue
      const pt=(u,v)=>{
        const [x,t]=offset(s,u,v)
        return [x,ground(x,t)+.046,t]
      }
      for(let j=0;j<n;j++){
        const a=s.w*(j/n-.5),b=a+s.w/n
        const [x,t]=offset(s,(a+b)*.5,z)
        if(segments.some(r=>r!==s && clearance(x,t,r)<-.5))continue
        const k=s.index<=8?.14:.09
        face(pt(a,z+k),pt(b,z+k),pt(b,z-k),pt(a,z-k),0xe8cda7)
        face(pt(a,z-k),pt(b,z-k),pt(b,z-k-.08),pt(a,z-k-.08),0x897b6b)
      }
    }
  }
  for(const s of colliders){
    if(s.kind!=='wall')continue
    at(s.x,s.z,s.a)
    const boundary=s.z===110||s.z===-175||s.x===-235
    const h=boundary?1.74:s.z>-7&&s.z<20?.27:.46
    const pt=(u,v,dy)=>{
      const [x,z]=offset(s,u,v)
      return [x,dy<=-3?-3:ground(x,z)+dy,z]
    }
    const w=s.w/2+.03
    for(const side of [-1,1]){
      const u=-w*side,v=w*side,z=.28*side
      face(pt(u,z,-3),pt(v,z,-3),pt(v,z,h-.1),pt(u,z,h-.1),0xd6ac87,0,undefined,.48)
      face(pt(u,z*1.17,h-.13),pt(v,z*1.17,h-.13),pt(v,z*1.17,h),pt(u,z*1.17,h),cream)
    }
    if(boundary)face(pt(-w,.33,h),pt(w,.33,h),pt(w,-.33,h),pt(-w,-.33,h),ivory)
    else for(let j=0;j<3;j++){
      const u=w*(j*2/3-1),v=u+w*2/3
      face(pt(u,.33,h),pt(v,.33,h),pt(v,-.33,h),pt(u,-.33,h),pick([0xffe6c6,0xffedcd,0xfff1d8]))
      face(pt(u,.33,h+.003),pt(u+.018,.33,h+.003),pt(u+.018,-.33,h+.003),pt(u,-.33,h+.003),0xaf8e75)
    }
    if(s.z>35 && s.x>-40){
      const y=ground(s.x,s.z)
      crown(rand()-.5,Math.min(y*.22-1.6,1.2),-1,2+rand(),1.5+y*.35,1.8+rand(),pick([0xe5ae75,0xc18965,0xe5ba91]))
      crown(rand()-.5,-1.34,-2.5,1.2+rand(),.5+rand(),1.5,pick([0x96674a,0xc18965,0xcd9262]))
      if(s.z>71&&rand()>.21){
        crown(0,y-.26,-.64,1.6,.68,.86,pick(leaves))
        for(let j=0;j<4;j++)crown(j*.56-.84,y+.13,-.94,.37,.31,.41,pick([coral,0xf53f52,0xff9f61,0x679847]))
      }
    }
  }
  at(16,-100)
  box(0,-2.8,0,16,2.77,12,0x966848)
  for(let i=0;i<40;i++)box(i*.4-7.8,-.08,0,.392,.08,12,pick([0xe5b681,0xd4a367,0xe9bd88]))
  for(const x of [-7,-2,3,7])for(const z of [-5.95,5.95]){
    tube(x,-2,z,.24,2.78,umber)
    tube(x,.56,z,.27,.15,cream)
  }
}
function flowerbox(x,y,z,length){
  box(x,y,z,length,.22,.33,0xbd5730)
  for(let i=0;i<4;i++){
    const u=x+length*(i/4-.375)
    crown(u,y+.28,z,.26,.23,.26,pick(leaves),5)
    crown(u+.04,y+.36,z+.13,.15,.13,.14,pick([coral,ivory,0xdf3660]),5)
  }
}
function awning(w,h,color){
  const n=Math.ceil(w*2.7)
  for(let i=0;i<n;i++){
    const x=w*(i/n-.5),u=x+w/n,c=i%2?ivory:color
    face(point(x,h-.63,1.55),point(u,h-.63,1.55),point(u,h,0),point(x,h,0),c)
    panel((x+u)/2,h-.86,1.55,u-x,.23,c)
    face(point(x,h-.63,1.545),point(x,h,.01),point(u,h,.01),point(u,h-.63,1.545),tint(c,.72))
  }
}
function balcony(x,y,w){
  box(x,y-.15,.42,w,.16,1.03,cream,.8,true)
  box(x,y+.86,.88,w,.065,.09,ink)
  for(let j=0;j<2;j++)box(x+(j-.5)*(w-.07),y+.86,.44,.07,.07,.9,ink)
  for(let j=0;j<=10;j++)panel(x+w*(j/10-.5),y,.88,.045,.88,ink)
  flowerbox(x,y+.56,1,w*.62)
}
function windowPair(x,y,w,green,k,detail=false){
  panel(x,y-.08,.018,w*1.88,1.99,0x886147)
  panel(x,y,.043,w,1.97,ivory,k)
  for(const a of [-1,1]){
    const u=x+w*.72*a
    panel(u,y,.09,w*.43,1.92,green,4)
    if(detail){
      const v=x+w*.935*a
      face(point(v,y,a>0?.09:0),point(v,y,a>0?0:.09),point(v,y+1.92,a>0?0:.09),point(v,y+1.92,a>0?.09:0),green)
      for(const h of [.31,1.65])panel(u,h+y,.094,w*.43,.048,ink)
    }
  }
  if(detail)box(x,y-.13,.09,w*1.22,.13,.42,ivory)
  panel(x,y-.08,.06,w*1.18,.15,ivory)
}
function facade(w,n,color,style,main){
  const shop=main&&style!=='house',green=pick(paint)
  const count=Math.max(2,Math.round(w/3.2))
  const cols=w/count
  for(let j=0;j<count;j++){
    const x=cols*(j+.5)-w*.5
    if(shop){
      panel(x,-.3,.028,cols*.85,3.32,color,6)
    }else if(j===0){
      panel(x,-.45,.035,1.74,3.1,cream,5)
      if(main)box(x,2.63,.19,1.95,.16,.51,cream)
    }else windowPair(x,.83,1.22,green,3)
    for(let k=0;k<n;k++){
      const y=4.03+k*3
      windowPair(x,y,Math.min(1.37,cols*.44),green,rand()<.16?2:rand()<.55?1:0,main)
      if(main&&k===0&&j===Math.floor(count*.5)&&rand()<.82)balcony(x,y,cols*.86)
      else if(main&&rand()<.14)flowerbox(x,y-.18,.23,1.38)
    }
  }
  if(shop){
    const label=style==='shop'?Math.floor(rand()*16):labels.indexOf(style)
    awning(w-.54,3.1,pick([coral,sea,0xf6a925,0xce4231]))
    panel(0,3.1,.13,Math.min(5,w-.7),.76,ivory,8+Math.max(0,label))
  }
}
function roof(w,d,h){
  w=w*.5+.35;d=d*.5+.35
  const p=point(-w,h,d),q=point(w,h,d),r=point(w,h,-d),s=point(-w,h,-d)
  const k=w*.51,v=h+Math.min(2.15,d*.39)
  const u=point(-k,v,0),t=point(k,v,0),c=pick([0xffc7aa,0xffedde,0xffffff,0xeda373])
  const uv=[0,0,w/4,0,(w+k)/8,d/9,(w-k)/8,d/9],end=[0,0,d/4,0,d/8,w/10]
  face(p,q,t,u,c,3,uv);face(r,s,u,t,c,3,uv)
  face(q,r,t,null,c,3,end);face(s,p,u,null,c,3,end)
  box(0,v-.01,0,k*2,.13,.25,0xcc6533)
  if(rand()<.68){
    box(-k*.64,v-.74,.6,.62,1.51,.59,0xffcd94)
    box(-k*.64,v+.77,.6,.8,.19,.78,0xb64c2a)
  }
}
function villa(b){
  const {x,z,w,d,a,n,style,y}=b
  const h=3.75+n*3,c=pick(plaster)
  at(x,z,a,y)
  box(0,-7,0,w,h+7,d,c,.63)
  box(0,-4,0,w+.12,4.4,d+.12,0xdbac83)
  box(0,3.34,0,w+.15,.23,d+.15,cream)
  box(0,h-.3,0,w+.48,.23,d+.48,cream,.73,true)
  box(0,h-.08,0,w+.64,.18,d+.64,umber,.8,true)
  roof(w,d,h+.1)
  for(let j=0;j<4;j++){
    const side=j%2,angle=a+j*PI/2,m=(side?w:d)/2
    at(x+m*sin(angle),z+m*cos(angle),angle,y)
    facade(side?d:w,n,c,style,j===0)
  }
}
function pine(h){
  const k=h/8
  tube(0,-.55,0,.26*k,h*.65,0x775338,8,.14*k,.23*k,.14*k)
  for(let i=0;i<7;i++){
    const a=TAU*i/7,r=(1.15+rand())*k,x=r*sin(a),z=r*cos(a),y=h*(.81+rand()*.1)
    tube(.23*k,h*.54,.14*k,.108*k,y-h*.54,0x694835,5,.05,x,z)
    crown(x,y,z,1.8*k,.93*k,1.66*k,pick(leaves.slice(0,3)),8)
    crown(x*.98,y+.49*k,z,1.44*k,.84*k,1.52*k,pick(leaves.slice(1,4)),8)
  }
  crown(0,h*.975,0,k*2.7,k*1.13,k*2.68,0x49783b,9)
}
function cypress(h){
  const k=h*.105
  tube(0,-.36,0,k*.22,1.85,umber,6)
  tube(0,.37,0,k*.46,h*.36,0x1e4d3b,8,k)
  tube(0,h*.35,0,k,h*.36,0x28603c,8,k*.69)
  tube(0,h*.7,0,k*.69,h*.3,0x477340,8,.04)
  crown(k*.51,h*.58,0,k*.49,h*.29,k*.51,0x598040,6)
}
function tower({x,z,a,y,w}){
  at(x,z,a,y)
  box(0,-4,0,w,25,w,0xffcb89)
  for(const u of [-1,1])for(const v of [-1,1])box(u*(w/2-.23),.1,v*(w/2-.23),.61,21,.61,cream)
  for(const h of [3.5,10,14.4,15.2,20.8,21.5])box(0,h,0,w+.57,.38,w+.57,ivory,.74,true)
  for(let i=0;i<4;i++){
    const b=a+i*PI/2
    at(x+w/2*sin(b),z+w/2*cos(b),b,y)
    panel(0,4,.03,1.36,4.62,0xffc78d,7)
    panel(0,15.6,.03,w*.64,4.65,0xffd692,7)
    tube(0,16.3,.34,.81,1.35,0xc4853f,10,.37)
    tube(0,16.2,.34,.91,.23,gold)
    tube(0,17.64,.34,.12,1.47,ink)
    const disk=(r,z,c)=>{
      for(let j=0;j<20;j++){
        const a=j*TAU/20,b=(j+1)*TAU/20
        face(point(0,12.41,z),point(cos(a)*r,12.41+sin(a)*r,z),point(cos(b)*r,12.41+sin(b)*r,z),null,c)
      }
    }
    disk(1.76,.04,umber);disk(1.58,.08,ivory)
    for(let j=0;j<12;j++)panel(sin(j*PI/6)*1.32,12.27+cos(j*PI/6)*1.32,.11,.11,.23,ink)
    panel(0,12.38,.13,.14,1.03,ink);panel(.45,12.39,.14,.95,.16,ink)
  }
  at(x,z,a,y)
  const r=w*.52
  tube(0,21.84,0,r,.76,0xc78642,16)
  for(let j=0;j<6;j++){
    const t=j*PI/12,u=t+PI/12
    tube(0,22.6+sin(t)*4.3,0,r*cos(t),(sin(u)-sin(t))*4.3,pick([0x288379,0x489c81]),16,r*cos(u))
    for(let k=0;k<8;k++){
      const a=k*PI/4
      tube(r*cos(t)*sin(a),22.6+sin(t)*4.3,r*cos(t)*cos(a),.079,(sin(u)-sin(t))*4.3,gold,5,.08,r*(cos(u)-cos(t))*sin(a),r*(cos(u)-cos(t))*cos(a))
    }
  }
  tube(0,26.8,0,.39,.61,gold)
  tube(0,27.25,0,.096,2.1,ink)
  box(0,28.59,0,1.25,.13,.13,ink)
}
function faro({x,y,z}){
  at(x,z,0,y)
  for(let i=0;i<4;i++)tube(0,i*3.4,0,3-i*.32,3.4,i%2?coral:cream,14,3-(i+1)*.32)
  tube(0,13.6,0,2.51,.49,ink,14)
  tube(0,14.05,0,1.61,2.4,0xffdd64,12)
  for(let j=0;j<8;j++)tube(1.6*sin(j*PI/4),14.05,1.6*cos(j*PI/4),.11,2.4,ink,5)
  tube(0,16.45,0,2.18,1.7,coral,12,.18)
  tube(0,18,0,.13,2,ink)
}
function headland(){
  // Stepped terraces behind the south promenade compose the bay skyline.
  for(const [x,z,y,w,n,a] of [
    [-34,118,13,12,3,.11],[-20,116,12,12,2,-.08],[-7,117,11,11,3,.05],
    [5,116,12,11,2,.03],[16,116,12,9,2,-.06],[29,116,11,11,1,-.04],
    [-24,129,24,12,2,.13],[-10,128,24,13,2,-.11],[4,128,22,12,3,.1],
    [28,128,20,10,2,-.11],[-18,140,33,12,2,-.16],[-4,140,31,11,1,.05]
  ]){
    at(x,z,PI+a,y)
    box(0,-y-2,0,w-.06,y+2,10,0xdcaa7f)
    villa({x,z,w,d:10,n,a:PI+a,y,style:'house'})
  }
  at(17,124,PI-.18,0)
  box(0,0,0,8,17,10,0xe29d70)
  tower({x:17,z:124,a:PI-.18,y:17,w:7.25})
  for(const [x,z,y] of [[-13,112,12],[23,113,11],[35,113,11],[-3,121,22],[10,122,22],[22,122,21],[33,121,21],[-31,123,23]]){
    at(x,z,0,y)
    cypress(12+rand()*5)
  }
  for(const [x,z,y] of [[-22,111,12],[-4,111,12],[11,112,11],[32,111,12],[30,122,20],[-12,124,24]]){
    at(x,z,0,y);pine(8+rand()*4)
  }
}
function cafe(){
  const stripe=pick([coral,coral,0xe94329,0xf5b632,0x188a82])
  tube(0,-.27,0,.28,.39,ink)
  tube(0,0,0,.062,2.91,umber)
  tube(0,.74,0,.78,.093,cream,12)
  tube(0,.83,0,.74,.018,ivory,12)
  for(let i=0;i<16;i++){
    const a=i*PI/8,b=(i+1)*PI/8,c=i%2?ivory:stripe
    const v=(t,r,y)=>point(sin(t)*r,y,cos(t)*r)
    const p=v(a,1.71,2.31),q=v(b,1.71,2.31),t=point(0,2.95,0)
    face(p,q,t,null,c);face(q,p,t,null,tint(c,.73))
    face(v(a,1.71,2.14),v(b,1.71,2.14),q,p,c)
    face(v((a+b)*.5,1.67,2.05),v(b,1.71,2.14),v(a,1.71,2.14),null,c)
  }
  tube(0,2.93,0,.072,.16,cream)
  for(const side of [-1,1]){
    box(side,0,0,.11,.48,.12,umber)
    box(side,.45,0,.45,.07,.45,stripe)
    box(side*1.2,.5,0,.075,.49,.42,stripe)
    tube(side*.42,.85,.1,.078,.16,ivory,7)
  }
}
function fountain(){
  tube(0,-1.2,0,1.98,1.52,0xc5926a,12)
  tube(0,.32,0,1.98,.2,cream,12)
  tube(0,.51,0,1.76,.035,0x3eccc7,16)
  tube(0,.5,0,.43,1,cream,10,.24)
  tube(0,1.38,0,.33,.41,0xe8c69a,12,1.01)
  tube(0,1.76,0,1.08,.14,cream,12)
  tube(0,1.9,0,.93,.025,0x53cfc6,12)
  tube(0,1.9,0,.25,.6,cream)
  crown(0,2.56,0,.28,.35,.28,gold)
  for(let i=0;i<8;i++){
    const a=i*PI/4
    tube(1.24*sin(a),.53,1.24*cos(a),.04,1.32,0x96ebe1,5,.073,-sin(a)*.21,-cos(a)*.21)
  }
}
function plant(){
  tube(0,-.2,0,.32,.94,0xcb6034,9,.56)
  tube(0,.65,0,.59,.16,0xef8753,9)
  for(let j=0;j<8;j++){
    const a=j*PI/4
    crown(.34*sin(a),.96,.34*cos(a),.37,.46,.39,pick(leaves))
    crown(.43*sin(a),1.25,.43*cos(a),.18,.15,.18,pick([0xf13b54,0xff7373,coral,ivory]),5)
  }
}
function lamp(){
  tube(0,0,0,.21,.53,ink,7,.13)
  tube(0,.52,0,.11,3.28,ink,7,.079)
  tube(0,3.8,0,.13,.17,ink,6,.29)
  tube(0,3.97,0,.23,.49,0xffe6a3,6,.3)
  tube(0,4.45,0,.4,.32,ink,6,.07)
  tube(0,4.76,0,.07,.16,gold,6)
}
function shortcut(t,stair){
  const {x,z,w}=t
  const d=stair?16:t.len
  const h=(u,v)=>stair?stepHeight(x,x+u,z+v):roofHeight(t,x+u,z+v)
  at(x,z)
  const n=stair?32:d
  for(let i=0;i<n;i++){
    const a=i*d/n,b=(i+1)*d/n
    const p=(u,v,dy=0)=>point(u,h(stair?(a+b)*.5:u,v)+dy,v)
    const l=w/2
    const tile=!stair&&a>=12&&a<d-3
    const c=stair?0xe8c094:tile?0xffe6d9:i%2?0xd89853:0xcf8947
    face(p(a,l),p(b,l),p(b,-l),p(a,-l),c,tile?3:0,[a/8,0,b/8,0,b/8,1,a/8,1])
    if(!stair&&!tile)for(let k=0;k<4;k++){
      const t=a+k*.25
      face(p(t,l,.012),p(t+.017,l,.012),p(t+.017,-l,.012),p(t,-l,.012),0x935438)
    }
    for(const side of [-1,1]){
      const u=side>0?a:b,v=side>0?b:a,k=side*l
      face(p(u,k,-6),p(v,k,-6),p(v,k),p(u,k),cream)
      const color=i%4<2?coral:ivory
      face(p(a,k+.17,.04),p(b,k+.17,.04),p(b,k-.17,.04),p(a,k-.17,.04),color)
    }
    if(stair){
      const u=i<16?b:a,sign=i<16?-1:1
      face(p(u,sign*l,-.38),p(u,-sign*l,-.38),p(u,-sign*l),p(u,sign*l),0xad7549)
    }
    if(i===n-1&&!stair)face(p(d,l,-15),p(d,-l,-15),p(d,-l),p(d,l),0xffb06c)
    if((i%4===0&&i<12)||(!stair&&i===d-3)){
      for(const sign of [-1,1]){
        const v=sign*1.65
        const mark=(u,k)=>point(u,h(u,k)+(stair?.21:.041),k)
        const m=mark(a+.25,v),o=mark(a+.8,v),r=mark(a+1.6,0),q=mark(a+2.15,0)
        if(sign>0)face(m,o,q,r,ivory)
        else face(r,q,o,m,ivory)
      }
    }
  }
  if(stair)return
  for(const s of [-1,1]){
    at(x+12+(d-12)/2,z+s*w*.5,s>0?0:PI,t.y)
    box(0,-15,-w*.25-.015,d-12,14.95,w*.5-.03,0xfbb176)
    box(0,-.4,0,d-12,.3,.34,cream)
    const count=Math.floor((d-12)/4)
    for(let i=0;i<count;i++){
      const u=(d-12)*((i+.5)/count-.5)
      panel(u,-4.41,.03,2.95,3.8,0xffc087,7)
      box(u+1.68,-7,.14,.41,6.65,.3,cream)
      if(i===0||i===count-1)flowerbox(u,-.28,.32,1.9)
    }
  }
}
function trellis(s){
  const y=ground(s.x,s.z)+5.8
  at(s.x,s.z,s.a,y)
  for(const side of [-1,1]){
    const u=side*s.w*.5
    const bottom=ground(...offset(s,u,0))-y-.5
    box(u,bottom,0,.49,-bottom,.49,0xe29d64)
    box(u,-.52,0,.76,.53,.76,cream)
    box(0,0,side*.48,s.w+.95,.32,.21,umber)
  }
  for(let u=-s.w/2;u<=s.w/2;u+=.8){
    box(u,.29,0,.13,.17,2,umber)
    crown(u,.42,.12,1.36,.74,1.18,pick(leaves))
    for(const side of [-1,1]){
      crown(u,.17,side*.86,.64,.48+rand()*.83,.6,pick(leaves))
      crown(u,.04,side*1.16,.41,.35,.42,pick([0xe53957,0xff5564,0xffb130]))
    }
  }
}
function festa(x,z,w,a,y){
  at(x,z,a,y)
  const n=Math.floor(w/.58)
  const top=u=>point(u,.038*u*u,0)
  for(let i=0;i<n;i++){
    const u=w*(i/n-.5),v=u+w/n
    const p=top(u),q=top(v),b=point((u+v)*.5,.038*u*u-.69,0)
    const c=pick([ivory,coral,sea,gold])
    face(p,b,q,null,c);face(q,b,p,null,c)
  }
}
export function buildTown(scene){
  seed=53597;chunks=new Map()
  terrain()
  for(const b of buildings){
    if(b.style==='tower')tower(b)
    else if(b.style==='faro')faro(b)
    else villa(b)
  }
  for(const p of props){
    at(p.x,p.z,p.a,p.y)
    switch(p.kind){
      case 'pine':pine(p.h);break
      case 'cypress':cypress(p.h);break
      case 'lamp':lamp();break
      case 'cafe':cafe();break
      case 'pot':plant();break
      case 'fountain':fountain();break
    }
  }
  headland()
  for(const t of terraces)shortcut(t,false)
  for(const t of stairs)shortcut(t,true)
  for(const s of shelters)trellis(s)
  for(const [x,z,w,a] of [[-13,-16,11,PI/2],[-61,-100,24,.21],[-56,-35,14,.32],[-115,14,15,0],[-180,16,24,0],[-70,56,15,0]]){
    festa(x,z,w,a,ground(x,z)+5.7)
  }
  bake(scene)
}
