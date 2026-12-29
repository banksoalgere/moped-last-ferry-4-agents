import * as T from './vendor/three.module.min.js'
import { locations, distance, gateX, ferry } from './game.js'
import { heightAt } from './layout.js'
import { icon, styles, navPath } from './map.js'
import { createRider } from './rider.js'

const {sin,cos,PI}=Math
function ground(x,z){return Math.max(0,heightAt(x,z))}
function badge(type){
  const c=document.createElement('canvas')
  c.width=c.height=128
  icon(c.getContext('2d'),type,64,64,60)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  return new T.SpriteMaterial({map,depthWrite:false,transparent:true})
}
function flat(colour,opacity=1){
  return new T.MeshBasicMaterial({color:colour,opacity,transparent:opacity<1,depthWrite:opacity===1,side:T.DoubleSide})
}
function signs(scene){
  const badges={},mats={}
  for(const type in styles){
    badges[type]=badge(type)
    mats[type]=flat(styles[type][0],.85)
  }
  const rings=new T.RingGeometry(1.86,2.1,42).rotateX(-PI/2)
  const points=[...locations,null].map(a=>{
    const sign=new T.Sprite(badges[a?.type||'race'])
    const ring=new T.Mesh(rings,mats[a?.type||'race'])
    scene.add(sign,ring)
    return {a,sign,ring}
  })
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute([
    -.62,0,.2, 0,0,-.24, 0,0,.03, 0,0,.03, -.62,0,.47, -.62,0,.2,
    .62,0,.2, 0,0,-.24, 0,0,.03, 0,0,.03, .62,0,.47, .62,0,.2
  ],3))
  const arrows=new T.InstancedMesh(geometry,flat(0xffeb93,.91),15)
  arrows.frustumCulled=false
  scene.add(arrows)
  const at=new T.Object3D()
  let prev=-1
  return (g,t)=>{
    const goal=g.headingTo
    for(const entry of points){
      const {sign,ring}=entry,a=entry.a||g.stage
      const d=a?distance(g.p,a):Infinity
      ring.visible=sign.visible=!!a && !g.done(a) && d<(goal===a?130:60)
      if(!sign.visible)continue
      const y=ground(a.x,a.z)
      const size=Math.max(1,Math.min(5,d*.069))
      sign.position.set(a.x,y+3.1+size*.5+.12*sin(3*t+a.x),a.z)
      sign.scale.setScalar(size)
      sign.visible=d>4.5
      ring.position.set(a.x,y+.09,a.z)
      ring.rotation.z=Math.atan((ground(a.x+.5,a.z)-ground(a.x-.5,a.z)))
      ring.rotation.x=Math.atan((ground(a.x,a.z-.5)-ground(a.x,a.z+.5)))
      ring.scale.setScalar((goal===a?1.35:1)+.09*sin(4*t))
    }
    if(t-prev<.085)return
    prev=t
    let n=0
    if(goal && (g.pin||g.loot||g.race)){
      const route=navPath(g)
      let atDist=3
      for(let j=1;j<route.length && n<15;j++){
        const a=route[j-1],b=route[j],len=distance(a,b)
        if(len<.01)continue
        const dx=(b.x-a.x)/len,dz=(b.z-a.z)/len
        for(;atDist<len && n<15;atDist+=4){
          const x=a.x+dx*atDist,z=a.z+dz*atDist
          at.position.set(x,ground(x,z)+.12,z)
          const pitch=Math.atan(ground(x+dx*.5,z+dz*.5)-ground(x-dx*.5,z-dz*.5))
          at.rotation.set(pitch,-Math.atan2(dx,-dz),0,'YXZ')
          at.updateMatrix();arrows.setMatrixAt(n++,at.matrix)
        }
        atDist-=len
      }
    }
    arrows.count=n;arrows.instanceMatrix.needsUpdate=true
  }
}
function barrier(scene){
  const cube=new T.BoxGeometry()
  const dark=flat(0x104255),white=flat(0xfff0cc),orange=flat(0xf54920),lamp=flat(0x38ffb2)
  function box(owner,mat,x,y,z,w,h,d){
    const mesh=new T.Mesh(cube,mat)
    mesh.position.set(x,y,z);mesh.scale.set(w,h,d);owner.add(mesh)
  }
  const pivot=new T.Group()
  scene.add(pivot)
  pivot.position.set(gateX,1.04,ferry.z-5.3)
  for(const s of [-1,1]){
    box(scene,dark,gateX,.83,ferry.z+s*5.3,.52,1.66,.52)
    box(scene,lamp,gateX,1.79,ferry.z+s*5.3,.4,.32,.4)
  }
  for(let i=0;i<17;i++)box(pivot,i%2?white:orange,0,0,(i+.5)*.62,.21,.23,.62)
  return g=>{
    pivot.rotation.x=-g.gate*PI*.48
    lamp.color.set(g.gateOpen?0x38ffb2:0xff2a18)
  }
}
function ribbon(scene,colour){
  const geo=new T.BufferGeometry()
  const pos=new T.BufferAttribute(new Float32Array(26*2*3),3)
  geo.setAttribute('position',pos)
  const indices=[]
  for(let k=0;k<50;k+=2)indices.push(k,k+1,k+3,k,k+3,k+2)
  geo.setIndex(indices)
  const mesh=new T.Mesh(geo,flat(colour,.59))
  mesh.frustumCulled=false
  scene.add(mesh)
  const history=[]
  let last=-1
  return (e,t)=>{
    if(e)mesh.material.color.set(e.colour)
    if(!e || last>e.time || (history.length && distance(history[0],e)>4))history.length=0
    if(!e){mesh.visible=false;return}
    last=e.time
    if(!history.length||distance(history[0],e)>.34)history.unshift({x:e.x,y:e.y+.14,z:e.z,h:e.heading,t})
    while(history.length>26 || history.at(-1)?.t<t-1.6)history.pop()
    mesh.visible=history.length>=2
    for(let i=0;i<history.length;i++){
      const p=history[i],r=.14*(1-i/history.length)
      for(let j=0;j<2;j++){
        const d=j?r:-r
        pos.setXYZ(2*i+j,p.x+cos(p.h)*d,p.y,p.z+sin(p.h)*d)
      }
    }
    geo.setDrawRange(0,Math.max(0,history.length-1)*6)
    pos.needsUpdate=true
  }
}
function replay(scene){
  const echoes=[]
  const flag=document.createElement('canvas')
  flag.width=128;flag.height=96
  const c=flag.getContext('2d')
  c.fillStyle='#fff'
  c.beginPath()
  c.moveTo(6,5);c.lineTo(64,29);c.lineTo(122,5);c.lineTo(64,85);c.closePath()
  c.lineWidth=7;c.strokeStyle='#082f39';c.stroke();c.fill()
  const tex=new T.CanvasTexture(flag)
  return (g,dt,t)=>{
    // A large crew can converge on exactly the same line at the start.
    // Draw one scooter per occupied spot and prioritize active decoys.
    const visible=[]
    const decoys=new Set(g.drive.cops.map(c=>c.echoId))
    for(const e of g.crew.live){
      e.range=distance(g.p,e)
      e.decoy=decoys.has(e.id)
    }
    const nearby=g.crew.live.filter(e=>e.range<105)
    nearby.sort((a,b)=>Number(b.decoy)-Number(a.decoy)||a.range-b.range)
    for(const e of nearby){
      if(!visible.some(v=>distance(v,e)<.36 && Math.abs(e.y-v.y)<1))visible.push(e)
      if(visible.length===16)break
    }
    for(let i=0;i<Math.max(echoes.length,visible.length);i++){
      const e=visible[i]
      if(!echoes[i]){
        const rider=createRider(e.colour)
        const halo=new T.Mesh(new T.RingGeometry(.73,.81,32).rotateX(-PI/2),flat(e.colour,.82))
        halo.position.y=.095
        const pointer=new T.Sprite(new T.SpriteMaterial({map:tex,depthWrite:false}))
        rider.group.add(halo,pointer)
        scene.add(rider.group)
        echoes.push({...rider,pointer,halo,trail:ribbon(scene,e.colour)})
      }
      const slot=echoes[i]
      const {group,update,trail,pointer,halo}=slot
      group.visible=!!e
      if(slot.id!==e?.id){
        trail(null,t)
        slot.id=e?.id
      }
      trail(e,t)
      if(!group.visible)continue
      const mat=group.children[0].material
      mat.color.set(e.colour);mat.emissive.copy(mat.color)
      mat.opacity=.19+Math.min(1,e.range/1.1)*.35
      mat.emissiveIntensity=e.decoy?.57:.25
      halo.material.color.copy(mat.color)
      pointer.material.color.copy(mat.color)
      pointer.position.y=2.23+.085*sin(t*5)
      pointer.visible=e.range>1.3 && (i<4||e.decoy)
      pointer.scale.setScalar(.54+e.range*.026)
      halo.scale.setScalar(e.decoy?1.18+.23*sin(t*8):1)
      group.position.set(e.x,e.y+.02,e.z)
      group.rotation.set(e.pitch||0,-e.heading,0,'YXZ')
      update(dt,e)
    }
  }
}
function roadFX(scene){
  const particles=[],n=100,temp=new T.Object3D()
  const dust=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),flat(0xffe6bc,.4),n)
  const marks=new T.InstancedMesh(new T.PlaneGeometry(.105,.57).rotateX(-PI/2),flat(0x162f35,.4),180)
  marks.frustumCulled=dust.frustumCulled=false
  marks.count=dust.count=0;scene.add(dust,marks)
  let k=0
  return (g,dt,reset)=>{
    if(reset){marks.count=k=particles.length=0}
    const p=g.p, x=p.x-.69*sin(p.heading),z=p.z+.69*cos(p.heading)
    const skid=p.skid>.26
    if(!p.airborne && (skid || p.boost || Math.random()<dt*.55*Math.abs(p.speed)) && particles.length<n){
      particles.push({x,y:p.y+.07,z,r:Math.random()*.05+.05,vx:(Math.random()-.5)*1.6,vz:(Math.random()-.5)*1.6,life:.5})
      if(skid){
        temp.position.set(x,ground(x,z)+.048,z)
        temp.rotation.set(p.pitch,-p.heading+p.slide,0,'YXZ')
        temp.scale.setScalar(1);temp.updateMatrix()
        marks.setMatrixAt(k++%180,temp.matrix);marks.count=Math.min(180,k);marks.instanceMatrix.needsUpdate=true
      }
    }
    for(let i=particles.length-1;i>=0;i--){
      const b=particles[i]
      b.life-=dt;b.x+=b.vx*dt;b.z+=b.vz*dt;b.y+=dt*.69
      if(b.life<=0)particles.splice(i,1)
    }
    particles.forEach((b,i)=>{
      temp.position.set(b.x,b.y,b.z)
      temp.scale.setScalar(b.r*sin(b.life*PI*2)*(skid?2:1))
      temp.updateMatrix();dust.setMatrixAt(i,temp.matrix)
    })
    dust.count=particles.length;dust.instanceMatrix.needsUpdate=true
  }
}
export function gameEffects(world){
  const scene=new T.Group()
  world.add(scene)
  const markers=signs(scene),boom=barrier(scene),ghosts=replay(scene),skid=roadFX(scene)
  let attempt=0
  return (g,dt,t,active)=>{
    scene.visible=active
    if(!active)return
    markers(g,t);boom(g);ghosts(g,dt,t);skid(g,dt,g.attempt!==attempt);attempt=g.attempt
  }
}
