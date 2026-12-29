import * as T from './vendor/three.module.min.js'
import { props } from './layout.js'

// Café patrons face each other across the parasol tables. One batch for each
// primitive type keeps their conversations and reactions inexpensive.
export function buildCafes(scene){
  const skin=[0xc47b4d,0xf6b377,0x985140,0xf0a475,0xe29c5c]
  const shirts=[0x087d82,0xf85b38,0xffcb53,0x218b67,0x215882,0xff9473,0x9f4b34]
  const hair=[0x5a3628,0x2d2726,0xc77936,0x382019,0xefe1c9]
  const navy=0x123341,paper=0xfff0ce
  const people=[]
  for(const [i,p] of props.filter(p=>p.kind==='cafe').entries()){
    for(const side of [-1,1]){
      if((i*3+side)%5===0)continue
      const x=p.x+side
      people.push({id:people.length,x,z:p.z,y:p.y,dir:-side,jolt:0})
    }
  }
  const ellipsoid=new T.IcosahedronGeometry(1,1)
  const cylinder=new T.CylinderGeometry(1,1,1,9)
  const material=new T.MeshLambertMaterial()
  const shapes=[ellipsoid,cylinder].map(geo=>{
    const mesh=new T.InstancedMesh(geo,material,people.length*24)
    mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(mesh);return mesh
  })
  const colour=new T.Color(),local=new T.Object3D(),anchor=new T.Object3D()
  const a=new T.Vector3(),b=new T.Vector3(),up=new T.Vector3(0,1,0)
  function put(which,c){
    local.updateMatrix()
    const mesh=shapes[which],i=mesh.count++
    mesh.setMatrixAt(i,local.matrix.premultiply(anchor.matrix))
    mesh.setColorAt(i,colour.set(c))
  }
  function part(c,x,y,z,w,h,d,which=0){
    local.position.set(x,y,z);local.scale.set(w,h,d);local.rotation.set(0,0,0)
    put(which,c)
  }
  function limb(c,x,y,z,u,v,w,r){
    a.set(x,y,z);b.set(u,v,w)
    local.position.lerpVectors(a,b,.5)
    local.scale.set(r,a.distanceTo(b),r)
    local.quaternion.setFromUnitVectors(up,b.sub(a).normalize())
    put(1,c)
  }
  return (g,t,dt)=>{
    for(const m of shapes)m.count=0
    for(const person of people){
      const {id,x,z,y,dir}=person
      const d=Math.hypot(x-g.p.x,z-g.p.z)
      if(d>57)continue
      const alarm=d<7 && (g.drive.heat||Math.abs(g.p.speed)>9)
      person.jolt+=(Number(!!alarm)-person.jolt)*(1-Math.exp(-dt*9))
      const wave=person.jolt
      const h=skin[(3*id)%5],shirt=shirts[id%7],locks=hair[id%5]
      const dx=Math.cos(id*5.7+t*1.6)*.021-wave*.1
      anchor.position.set(x,y,z)
      anchor.rotation.y=dir*Math.PI/2+.1*Math.sin(id*8+t*.8)
      anchor.updateMatrix()
      part(shirt,0,.895,dx,.265,.402,.18)
      part(paper,0,1.21,dx,.165,.044,.16)
      part(h,0,1.25,dx,.094,.1,.09)
      if(id%3===2){
        for(const v of [.85,.98,1.11])part(paper,0,v,dx,.259-(v-.88)**2,.039,.18-(v-.88)**2,1)
      }
      const top=1.453+.021*Math.sin(id+t*3.1)
      part(h,0,top,dx,.205,.226,.199)
      part(h,0,top-.026,dx+.188,.037,.042,.044)
      part(locks,0,top+.138,dx-.038,.22,.134,.211)
      part(locks,0,top+.028,dx-.127,.2,.17,.111)
      if(id%4===0){
        part(0xf7cb74,0,top+.21,dx,.325,.025,.325,1)
        part(0xefb567,0,top+.287,dx,.201,.172,.191,1)
        part(0xdb5532,0,top+.255,dx,.207,.039,.199,1)
      }else if(id%4===1)part(locks,.03,top+.232,dx-.12,.121,.121,.128)
      for(const s of [-1,1]){
        part(navy,s*.088,top+.022,dx+.177,.075,.05,.024)
        limb(navy,s*.11,.61,0,s*.14,.55,.3,.091)
        limb(navy,s*.14,.55,.3,s*.15,.118,.24,.073)
        part(navy,s*.15,.096,.313,.089,.073,.162)
        const wrist=.9+(s>0?.05:.034)*Math.sin(t*2+id)+.61*wave
        limb(shirt,s*.192,1.126,dx,s*.265,.887+.31*wave,.104,.082)
        limb(h,s*.265,.887+.31*wave,.104,s*(.184+.15*wave),wrist,.373-wave*.165,.055)
        part(h,s*(.184+.15*wave),wrist,.373-wave*.165,.067,.072,.062)
      }
    }
    for(const m of shapes){
      m.instanceMatrix.needsUpdate=true
      if(m.instanceColor)m.instanceColor.needsUpdate=true
    }
  }
}
