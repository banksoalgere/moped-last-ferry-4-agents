import { createView } from './stage.js'
import { createGame, jobs, ferry, sprint, distance, money } from './game.js'
import { makeSound } from './sound.js'
import { navPath, waypoint, initMap } from './map.js'
import { roads, sites } from './layout.js'

const el=id=>document.getElementById(id)
const show=(id,text)=>{if(el(id).textContent!==text)el(id).textContent=text}
const game=createGame(),{p,drive,crew}=game
const sounds=makeSound(),draw=createView(el('view'))
const atlas=initMap(game,closeMenu)
const menu=el('menu')
const keys=new Set(),pads=new Map()
const buttons=[...document.querySelectorAll('[data-pad]')]
const touch=matchMedia('(pointer:coarse),(max-width:640px)')
let phase='title',frames=0,previous=0,mapTime=0,flash=0,queued=false,clearPending=false
let endingAge=0,acc=0,uiTime=0
function setPhase(value){
  document.body.dataset.phase=phase=value
  if(phase!=='playing')release()
  previous=0;acc=0
  sounds.mix(game,phase!=='paused' && phase!=='title')
}
function release(){
  keys.clear();pads.clear();queued=false
  for(const node of document.querySelectorAll('.pressed'))node.classList.remove('pressed')
}
function start(){
  if(phase!=='title'||menu.open)return
  document.activeElement?.blur()
  sounds.start()
  setPhase('playing')
  if(crew.enabled && crew.rides.length)notification(crew.rides.length+' riders back on the road')
}
function rewind(){
  if(phase==='title')return
  if(menu.open)closeMenu()
  release()
  document.activeElement?.blur()
  if(game.result)game.reset()
  else game.rewind()
  el('finish').hidden=true
  endingAge=0;mapTime=0;flash=0
  setPhase('playing')
  sounds.start()
  sounds.fx('reset')
  if(!game.events.length && crew.live.length)notification('Crew ready   ·   '+crew.live.length+' riding with you')
}
function audioButton(){
  const on=sounds.enabled
  el('audio').setAttribute('aria-label',on?'Mute sound':'Enable sound')
  el('audio').setAttribute('aria-pressed',String(on))
  el('audio').querySelector('use').setAttribute('href',on?'#volume':'#silent')
}
function toggleAudio(){
  sounds.toggle(phase!=='title')
  sounds.mix(game,phase!=='paused'&&phase!=='title')
  audioButton()
}
function crewButtons(){
  show('toggleCrew',(crew.enabled?'Crew on':'Crew off')+' · '+crew.rides.length)
  show('clearCrew',clearPending?'Confirm clear':'Clear crew')
  el('clearCrew').disabled=!crew.rides.length
}
function openMenu(map=false){
  if(game.result)return
  const title=phase==='title'
  if(!title)setPhase('paused')
  clearPending=false
  el('guide').hidden=map
  el('atlas').hidden=!map
  el('recover').hidden=el('showMap').hidden=title
  show('menuTitle',title?'How to play':'Ride paused')
  show('records','Best getaway '+money(crew.best)+'   ·   Side jobs '+money(crew.exploreBest)+'   ·   '+crew.stamps.size+'/6 postcards'+(crew.fastest?'   ·   Lemon Run '+crew.fastest.toFixed(2)+'s':''))
  show('resume',title?'Got it':'Resume')
  crewButtons()
  if(!menu.open)menu.showModal()
  if(map)atlas.open()
  menu.scrollTop=0
  if(!map)el('resume').focus({preventScroll:true})
}
function closeMenu(){
  if(!menu.open)return
  menu.close()
  if(phase==='paused'){
    setPhase('playing')
    sounds.start()
    mapTime=0
  }
  document.activeElement?.blur()
}
function showResult(){
  const win=game.result==='escaped'
  const loss=game.result==='busted'
  show('kicker',win?(game.best?'New personal best':'Porto Sole   /   Departed'):'Porto Sole   /   Ride '+game.attempt)
  show('ending',win?(game.taken.size>1?'Perfect heist!':'You made it!'):loss?'Busted!':'Ferry missed!')
  show('receipt',win?money(game.total)+' banked · '+money(game.bonus)+' bonus':money(game.loot)+' lost · Best '+money(crew.best))
  show('next',game.recorded?(crew.enabled?'Your ride joins the crew for the next escape.':'Ride saved. Turn on crew to bring it back.'):'Find a fresh route on the next ride.')
  el('finish').hidden=false
}
el('play').onclick=start
el('help').onclick=()=>openMenu()
el('pauseBtn').onclick=()=>openMenu()
el('mini').onclick=el('showMap').onclick=()=>openMenu(true)
el('audio').onclick=toggleAudio
el('again').onclick=el('retry').onclick=rewind
el('resume').onclick=el('closeBtn').onclick=closeMenu
el('recover').onclick=()=>{
  drive.recover()
  game.jump=null;game.air=0
  closeMenu()
  notification('Back on the road')
}
el('toggleCrew').onclick=()=>{crew.toggle();crew.play(game.time);crewButtons()}
el('clearCrew').onclick=()=>{
  if(clearPending){crew.clear();clearPending=false}
  else clearPending=true
  crewButtons()
}
menu.addEventListener('cancel',e=>{e.preventDefault();closeMenu()})
menu.addEventListener('click',e=>{
  if(e.target!==menu)return
  const b=menu.getBoundingClientRect()
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)closeMenu()
})
audioButton()
function pause(){
  release()
  if(phase==='playing')openMenu()
  if(document.hidden)sounds.mix(game,false)
}
window.addEventListener('blur',pause)
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
const rideKeys=['KeyW','KeyS','KeyA','KeyD','ArrowLeft','ArrowUp','ArrowDown','ArrowRight','Space','KeyE']
window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey)return
  const code=e.code
  if(code==='Tab')return
  if(code==='Enter'&&e.target instanceof HTMLButtonElement)return
  if(menu.open){
    if(['Escape','KeyP','KeyH','KeyM'].includes(code)){
      e.preventDefault()
      if(!e.repeat){
        if(code==='KeyM' && phase==='paused' && el('atlas').hidden)openMenu(true)
        else closeMenu()
      }
    }
    return
  }
  if(phase==='playing'&&rideKeys.includes(code)){
    e.preventDefault()
    if(!e.repeat && code==='KeyE')queued=true
    keys.add(code)
    return
  }
  if(e.repeat)return
  if(code==='KeyF')toggleAudio()
  if(code==='KeyH' && !game.result)openMenu()
  if(phase==='title' && (code==='Space'||code==='Enter')){
    e.preventDefault();start()
  }else if(phase==='playing' && ['KeyP','Escape','KeyM'].includes(code)){
    e.preventDefault();openMenu(code==='KeyM')
  }else if(phase!=='title' && (code==='KeyR'||(code==='Enter'&&game.result)))rewind()
})
window.addEventListener('keyup',e=>keys.delete(e.code))
function highlightPads(){
  const active=new Set(pads.values())
  for(const pad of buttons)pad.classList.toggle('pressed',active.has(pad.dataset.pad))
}
for(const btn of buttons){
  btn.addEventListener('pointerdown',e=>{
    if(phase!=='playing'||e.button!==0)return
    e.preventDefault()
    btn.setPointerCapture(e.pointerId)
    pads.set(e.pointerId,btn.dataset.pad)
    highlightPads()
    if(btn.dataset.pad==='action')queued=true
  })
  btn.addEventListener('pointermove',e=>{
    if(!pads.has(e.pointerId))return
    const pad=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-pad]')?.dataset.pad
    if(!pad||pad===pads.get(e.pointerId))return
    if(pad==='action')queued=true
    pads.set(e.pointerId,pad)
    highlightPads()
  })
  const up=e=>{
    pads.delete(e.pointerId)
    highlightPads()
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])btn.addEventListener(name,up)
}
document.addEventListener('contextmenu',e=>e.preventDefault())
function controls(){
  const active=new Set(pads.values())
  const down=(name,...codes)=>active.has(name)||codes.some(k=>keys.has(k))
  return {
    throttle:down('throttle','KeyW','ArrowUp'),brake:down('brake','KeyS','ArrowDown'),
    steer:Number(down('right','KeyD','ArrowRight'))-Number(down('left','KeyA','ArrowLeft')),
    drift:down('drift','Space'),action:queued||down('action','KeyE')
  }
}
function notification(text){
  show('message',text)
  flash=2.2
  el('message').style.opacity='1'
}
function tickEvents(){
  for(const {type,text} of game.events.splice(0)){
    if(type!=='reset')sounds.fx(type)
    if(text)notification(text)
  }
}
function district(){
  if(p.x<-159)return 'Villa Limone'
  if(p.z>39)return 'San Luca'
  if(p.x<-88)return 'Città Alta'
  if(p.x<-28)return p.z<-50?'Mercato':'Centro'
  return p.z<-79?'Porto':'Marina'
}
function hud(dt){
  flash-=dt
  if(flash<.2)el('message').style.opacity='0'
  const goal=game.headingTo
  const time=game.timeLeft??game.race?.left
  const task=game.loot?'Catch the ferry':game.race?'Lemon Run':'Free roam'
  show('district',district());show('task',task)
  show('timer',time==null?'':Math.floor(time/60)+':'+String(Math.floor(time%60)).padStart(2,'0'))
  el('timer').classList.toggle('critical',time!=null && time<10)
  show('score',money(game.total))
  show('crew',crew.enabled?'Crew '+crew.live.length:'Crew off')
  el('pressure').hidden=!drive.heat
  if(drive.heat){
    show('heat','◆'.repeat(drive.heat)+'◇'.repeat(5-drive.heat))
    const danger=drive.bust>.03
    const nearest=Math.min(...drive.cops.filter(c=>c.echoId==null).map(c=>distance(p,c)))
    const alert=nearest<25?'Patrol '+Math.ceil(nearest)+' m':'In pursuit'
    show('police',danger?'Arrest '+Math.round(drive.bust*100)+'%':drive.hiding&&!drive.seen?'Hiding':drive.seen?alert:'Searching')
    el('meter').style.background=danger?'#ff643e':'#55e4d3'
    el('meter').style.transform='scaleX('+(danger?drive.bust:drive.escape)+')'
  }
  show('speed',String(Math.round(Math.abs(p.speed)*3.6)))
  el('turbo').style.transform='scaleX('+Math.max(p.boost,p.charge)+')'
  el('way').hidden=!goal
  if(goal){
    const wp=waypoint(navPath(game),p)
    const a=Math.atan2(wp.x-p.x,p.z-wp.z)-p.heading
    el('pointer').style.transform='rotate('+a+'rad)'
    const title=goal.type==='job'?goal.item:goal.name
    show('target',title+' · '+Math.round(distance(p,goal))+' m')
  }
  const offer=jobs.find(j=>!game.done(j)&&distance(p,j)<29)
  const near=game.near
  let tip=game.tip
  if(!tip&&offer&&!game.loot)tip=offer.how+' · '+money(game.value(offer))
  if(!tip && goal?.type==='hide' && distance(p,goal)<13)tip='Slow below 14 km/h to hide'
  if(!tip && goal?.type==='stunt' && distance(p,goal)<28)tip='Ride east over the lip at speed'
  if(tip && (near || (!game.tip && offer)) && !game.gateAlert && !(near===sprint && game.loot)){
    const label=near===sprint?'Race':'Steal'
    tip=(touch.matches?label:'E')+'   ·   '+tip
  }
  show('prompt',tip||'')
  show('action',near===sprint?'Race':'Steal')
  el('hint').style.opacity=game.time<9&&!game.loot&&!tip?'1':'0'
  mapTime-=dt
  if(mapTime<=0){atlas.draw();mapTime=.082}
}

const snapPose=a=>({x:a.x,y:a.y,z:a.z,heading:a.heading,speed:a.speed})
function snapshot(){
  return JSON.parse(JSON.stringify({
    phase,...snapPose(p),x:p.x+(game.result==='escaped'?game.depart-game.castOff:0),
    frames,time:game.time,timeLeft:game.timeLeft,hasLoot:!!game.loot,
    loot:game.loot,score:game.total,best:crew.best,attempt:game.attempt,recordedFrames:crew.path.length,
    heat:drive.heat,seen:drive.seen,escape:drive.escape,bust:drive.bust,hiding:drive.hiding,
    cops:drive.cops.map(c=>({...snapPose(c),mode:c.mode,echoId:c.echoId})),
    traffic:drive.traffic.map(snapPose),
    echoCount:crew.live.length,savedRides:crew.rides.length,crewEnabled:crew.enabled,diversions:game.diverted,
    echoes:crew.live.map(e=>({...snapPose(e),id:e.id,time:e.time})),
    airborne:p.airborne,drift:p.drift,boost:p.boost,currentJob:game.near,action:game.tip,
    objective:game.headingTo,route:navPath(game),jobs:jobs.map(j=>({...j,value:game.value(j),taken:game.done(j)})),
    race:game.race,sites,roads,stamps:[...crew.stamps],jumps:[...game.tricks],activities:game.active,
    exploreBest:crew.exploreBest,fastest:crew.fastest,
    ferry:{x:26+game.depart,z:ferry.z,gateOpen:game.gateOpen,crewGate:game.crewGate},
    sound:sounds.enabled
  }))
}
Object.defineProperty(window,'rideSnapshot',{value:snapshot})
function frame(now){
  const dt=previous?Math.min(.1,(now-previous)/1000):0
  previous=now
  if(phase==='playing'){
    acc+=dt
    const input=controls()
    while(acc>=1/60 && !game.result){
      game.step(1/60,input)
      acc-=1/60;queued=false
    }
    tickEvents()
    if(game.result)setPhase(game.result)
    else hud(dt)
  }else if(game.result){
    endingAge+=dt
    if(endingAge>(game.result==='escaped'?1.35:.46)&&el('finish').hidden)showResult()
  }
  if(phase!=='paused'&&!document.hidden){
    draw(game,dt,phase)
    frames++
    uiTime+=dt
    if(uiTime>.032){sounds.mix(game,phase!=='title');uiTime=0}
  }
  requestAnimationFrame(frame)
}
draw(game,0,'title')
el('play').disabled=false
requestAnimationFrame(frame)
