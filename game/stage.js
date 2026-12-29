import * as T from './vendor/three.module.min.js'
import { buildCafes } from './locals.js'
import { buildBay } from './bay.js'
import { buildTown } from './town.js'
import { createRider } from './rider.js'
import { buildVehicles } from './vehicles.js'
import { gameEffects } from './effects.js'

const {sin,cos,PI}=Math
const mix=(a,b,t)=>a+(b-a)*t
const clamp=x=>Math.min(1,Math.max(0,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
const vec=(...a)=>new T.Vector3(...a)
const angular=a=>Math.atan2(sin(a),cos(a))

export function stage(){
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(52,1,.065,680)
  scene.fog=new T.Fog(0xffe6cd,45,305)
  const sun=new T.DirectionalLight(0xffead1,2.1)
  sun.castShadow=true
  sun.shadow.mapSize.set(1536,1536)
  sun.shadow.bias=-.00032
  sun.shadow.normalBias=.018
  sun.shadow.camera.near=.1;sun.shadow.camera.far=126
  scene.add(new T.HemisphereLight(0xfff5e0,0x9cc4c7,1.94),sun,sun.target)
  const bay=buildBay(scene)
  buildTown(scene)
  const hero=createRider()
  scene.add(hero.group)
  const cars=new T.Group()
  scene.add(cars)
  const vehicles=buildVehicles(cars)
  const cafes=buildCafes(cars)
  const effects=gameEffects(scene)
  let clock=0,follow=0,arm=1,tilt=0,finish=0,zoom=0
  let sweep=0,attempt=0
  function pose(g,dt,phase,w,h){
    const p=g.p
    clock+=dt
    const title=phase==='title'
    if(attempt!==g.attempt){
      follow=p.heading;arm=1;tilt=zoom=0;attempt=g.attempt
    }
    const ratio=w/h,vertical=ratio<=1,phone=ratio<.75
    if(title)sweep=0
    else if(g.attempt!==1)sweep=1
    else sweep=clamp(sweep+dt/.98)
    const s=smooth(sweep)
    finish=g.result?finish+dt:0
    const sailed=g.result==='escaped'
    const ending=smooth(finish/(sailed?3.5:1.55))
    const departure=(sailed||g.result==='missed')?Math.min(105,finish*finish*.72+finish*g.castOff*.8):0
    g.depart=g.castOff+departure
    const move=sailed?departure:0
    const x=mix(5.15,p.x+move,s),z=p.z*s
    const y=p.y*s
    const yaw=mix(phone?.34:.42,p.heading,s)
    const actor=hero.group
    actor.position.set(x,y+.008,z)
    actor.rotation.set(p.pitch*s,-yaw,0,'YXZ')
    hero.update(dt,g.result?{}:p)
    bay.update(clock,g.depart)
    cars.visible=!title
    if(cars.visible)vehicles.update(dt,g.drive)
    if(cars.visible)cafes(g,clock,dt)
    effects(g,dt,clock,!title&&!g.result)

    // Orbit into a damped boom. Shorten immediately on contact, ease back out.
    if(!g.time || title)follow=0
    follow+=angular(p.heading-follow)*(1-Math.exp(-dt*9.4))
    const velocity=clamp(Math.abs(p.speed)/20.5)
    zoom=mix(zoom,velocity*6+(p.boost?5:0),1-Math.exp(-4.3*dt))
    tilt=mix(tilt,p.pitch*.27,1-Math.exp(-4.7*dt))
    const startAngle=(phone?.465:vertical?.37:.38)+.021*sin(clock*.29)
    const angle=mix(startAngle,PI-follow,s)
    const introDist=vertical?Math.max(phone?4.7:3.98,2.14/ratio):3.05
    const dist=mix(introDist+.048*cos(clock*.49),5.14+velocity*.98,s)
    const focus=vec(x,y+mix(.94,1.1,s),z)
    const ideal=vec(x-sin(angle)*dist,y+mix(vertical?1.52:1.22,2.66+velocity*.74-tilt*dist,s),z-cos(angle)*dist)
    if(s>0){
      const available=g.drive.cameraArm(focus,ideal)
      arm=Math.min(available,arm+dt*1.65)
      if(arm<.56){
        const lift=ideal.clone()
        lift.y+=3.8
        const alt=g.drive.cameraArm(focus,lift)
        if(alt>=arm){
          ideal.copy(lift);arm=alt
        }
      }
    }else arm=1
    camera.position.lerpVectors(focus,ideal,arm)
    // At a dead end even the high boom may hit masonry. Rise over the
    // scooter while retaining the last safe horizontal clearance.
    const overhead=smooth((.5-arm)/.38)
    if(overhead>0){
      const top=camera.position.clone()
      top.y=Math.max(top.y,y+4.7)
      const lift=g.drive.cameraArm(camera.position,top)
      camera.position.lerp(top,overhead*lift)
    }
    const aim=focus.clone()
    const lead=((2.8+velocity*1.65)*arm+overhead*1.6)*s
    aim.x+=sin(follow)*lead
    aim.z-=cos(follow)*lead
    aim.y+=s*(-.34+lead*tilt)
    if(arm<.45 && s===1)aim.y+=.36
    if(g.result){
      const offset=sailed?vec(-12,7.1,14):vec(-sin(follow+.82)*5,2.8,cos(follow+.82)*5)
      const alt=vec(x,y,z).add(offset)
      if(!sailed)alt.lerp(focus,1-g.drive.cameraArm(focus,alt))
      camera.position.lerp(alt,ending)
      aim.lerp(vec(x+(sailed?3:0),y+1,z),ending)
    }
    const shake=p.impact*.07
    camera.position.y+=shake*sin(57*clock)
    camera.position.x+=shake*sin(73*clock)
    camera.lookAt(aim)
    camera.rotateZ(-p.lean*.061*s)
    camera.fov=mix(vertical?54:52,(vertical?67:56)+zoom+(1-arm)*19,s)
    const dx=(vertical?.015:.215)*(1-s)+ending*(vertical?0:.19)
    const dy=(vertical?(phone?.085:.03):.022)*(1-s)-ending*(vertical?.15:0)
    camera.setViewOffset(w,h,-w*dx,-h*dy,w,h)
    camera.updateMatrixWorld()
    const r=mix(8,27,s)
    const sh=sun.shadow.camera
    sh.left=sh.bottom=-r;sh.right=sh.top=r
    sh.updateProjectionMatrix()
    sun.target.position.set(x,y,z)
    sun.position.set(x+31,y+47,z-22)
  }
  return {scene,hero,camera,pose}
}

export function createView(canvas){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  const {scene,camera,pose}=stage()
  let width=0,height=0,quality=1,slow=0
  return (g,dt,phase)=>{
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    if(phase==='playing'){
      slow=Math.max(0,slow+(dt>.033?1:-.5))
      if(slow>27&&quality>.7){quality*=.83;width=0;slow=0}
    }
    if(width!==w||height!==h){
      width=w;height=h
      const scale=Math.min(2,window.devicePixelRatio||1,Math.sqrt(2300000/(w*h)))*quality
      renderer.setSize(Math.round(w*scale),Math.round(h*scale),false)
    }
    pose(g,dt,phase,w,h)
    renderer.render(scene,camera)
  }
}
