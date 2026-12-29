import { sites } from './layout.js'
import { createDrive } from './drive.js'
import { createCrew } from './crew.js'

export const distance = (a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export const money = n=>'€'+Math.round(n).toLocaleString('en-US')
export const jobs = [
  ['Tip jar',450,1,'Grab at any speed'],
  ['Gold watch',1100,2,'Ride through at 40 km/h'],
  ['Crown jewels',1800,3,'Stop and hold for 1.5s'],
  ['Oil painting',1550,2,'Slow below 18 km/h'],
  ['Silver chalice',1250,2,'Skid through with drift']
].map(([item,value,heat,how],i)=>({...sites.jobs[i],i,item,value,heat,how,type:'job'}))

const places = (list,type)=>list.map((s,i)=>({...s,i,type}))
export const hides=places(sites.hides,'hide')
export const stunts=places(sites.stunts,'stunt')
export const stamps=places(sites.discovery,'stamp')
export const ferry={...sites.ferry,name:'Last ferry',type:'ferry'}
export const sprint={x:0,z:-126,type:'race',name:'Lemon Run'}
// A pair of express lanes changes every 25s. Side streets, never the main quay.
export const relays=[[-32,-42],[-92,-128],[-115,14],[-29,-100],[-176,-64],[-46,56]]
  .map(([x,z],i)=>({x,z,i,type:'relay',name:'Express lane'}))
export const locations=[...jobs,ferry,sprint,...relays,...stunts,...hides,...stamps]
const gates=[[-42,-158],[-60,-100],[-118,-67],[-118,-35],[-56,-35],[0,-42]]
  .map(([x,z],i)=>({x,z,type:'race',i,name:'Gate '+(i+1)+' / 6'}))
export const gateX=14
export function createGame(){
  const drive=createDrive(), crew=createCrew()
  const p=drive.player
  const g={
    drive,crew,p,attempt:0,events:[], time:0,
    emit(type,text){g.events.push({type,text})},
    reset(){
      drive.reset(++g.attempt)
      crew.begin(p)
      Object.assign(g,{
        time:0,loot:0,timeLeft:null,depart:0,castOff:0,result:null,pin:null,score:0,bonus:0,
        taken:new Set(),found:new Set(),tricks:new Set(),race:null,arm:0,lock:0,
        wasAir:false,air:0,jump:null,driftTime:0,diverted:0,crewGate:false,gate:1,
        gateOpen:true,gateAlert:false,tip:null,near:null,headingTo:null,best:false,
        relayUses:new Set(),recorded:false
      })
      g.events.length=0
      g.updateTarget()
    },
    rewind(){
      const added=!g.result && crew.finish(g.time,p)
      g.reset()
      g.emit('reset',added ? crew.enabled ? 'Rider joined   ·   Crew can open the pier' : 'Ride saved   ·   Crew is off' : 'Back at the marina')
    },
    value(j){return Math.round(j.value*(j.i===g.featured ? 1.5:1))},
    get featured(){return (g.attempt+Math.floor(g.time/35))%jobs.length},
    get shift(){return Math.floor(g.time/25)},
    get stage(){return g.race ? gates[g.race.order[g.race.index]]:null},
    get total(){return g.loot+g.score+g.bonus},
    get active(){
      return locations.filter(a=>!g.done(a)).concat(g.stage?[g.stage]:[])
    },
    done(a){
      switch(a.type){
        case 'stamp':return g.found.has(a.i)
        case 'stunt':return g.tricks.has(a.i)
        case 'race':return a===sprint ? !!g.race : a!==g.stage
        case 'relay':return (a.i+g.shift+g.attempt-1)%3!==0 || g.relayUses.has(a.i)
        case 'job':return g.taken.has(a.i)
        default:return false
      }
    },
    navigate(a){g.pin=a;g.updateTarget()},
    updateTarget(){
      if(g.pin && g.done(g.pin))g.pin=null
      g.near=null
      let nearest=null,d=Infinity
      for(const a of jobs){
        if(g.taken.has(a.i))continue
        const dist=distance(p,a)
        if(dist<d){nearest=a;d=dist}
      }
      if(d<8.5)g.near=nearest
      else if(!g.race && distance(p,sprint)<8)g.near=sprint
      g.headingTo=g.pin||g.stage||(g.loot?ferry:nearest)
    },
    end(reason){
      if(g.result)return
      g.result=reason
      g.recorded=crew.finish(g.time,p)
      if(reason==='escaped'){
        g.bonus=Math.ceil(g.timeLeft)*5+(!drive.heat?350:0)+Math.max(0,g.taken.size-1)*500
        if(g.total>crew.best){crew.best=g.total;g.best=true;crew.save()}
      }
      g.emit(reason)
    },
    steal(j){
      const amount=g.value(j)
      g.loot+=amount
      g.taken.add(j.i)
      g.arm=0;g.pin=null;g.lock=0
      if(!g.timeLeft){
        g.timeLeft=68-(g.attempt%3)*5
        g.race=null
      } else g.timeLeft+=12
      g.castOff=0
      drive.crime(j.heat)
      g.emit('loot',j.item+'   +'+money(amount)+(g.taken.size>1?'   ·   +12s':'   ·   Head for the ferry'))
    },
    startRace(){
      g.arm=0;g.pin=null
      g.race={index:0,order:g.attempt%2?[0,1,2,3,4,5]:[0,1,4,3,2,5],left:36}
      g.emit('go','Lemon Run   ·   Six gates in 36s')
    },
    activity(dt,input){
      g.arm=input.action?1.15:Math.max(0,g.arm-dt)
      g.driftTime=input.drift && Math.abs(p.speed)>5 && Math.abs(p.steer)>.18 ? .65:Math.max(0,g.driftTime-dt)
      const j=g.near
      const speed=Math.abs(p.speed)*3.6
      g.tip=null
      if(!j || j.i!==2 || speed>6 || !input.action)g.lock=0
      if(j===sprint){
        g.tip=g.loot?'Race closes during a heist':'Start Lemon Run   ·   36s'
        if(!g.loot && g.arm)g.startRace()
      }else if(j){
        if(j.i===2 && speed<=6 && input.action)g.lock+=dt
        const can=[true,speed>=40,g.lock>=1.5,speed<18,g.driftTime>0][j.i]
        g.tip=can ? 'Steal '+j.item.toLowerCase()+'   '+money(g.value(j)) : j.how+(g.lock?'   '+Math.floor(g.lock/1.5*100)+'%':'')
        if(g.arm>0 && can && !p.airborne){g.steal(j);g.tip=null}
      }
      if(g.race){
        g.race.left-=dt
        if(g.race.left<=0){
          g.race=null;g.emit('miss','Time up   ·   Try again at the lighthouse road')
        }else if(distance(p,g.stage)<7){
          g.race.index++
          if(g.race.index===gates.length){
            const elapsed=36-g.race.left
            if(!crew.fastest||elapsed<crew.fastest){crew.fastest=elapsed;crew.save()}
            g.score+=1000;g.race=null;g.emit('win','Lemon Run   ·   '+elapsed.toFixed(2)+'s   +€1,000')
          } else g.emit('coin','Gate '+g.race.index+' of 6')
        }
      }
      for(const a of relays)if(!g.done(a)&&distance(p,a)<3.6 && p.speed>5){
        p.boost=1.35
        g.relayUses.add(a.i)
        g.score+=100
        g.emit('boost','Express lane   ·   Boost   +€100')
      }
      for(const a of stamps)if(!g.done(a)&&distance(p,a)<4.4){
        g.found.add(a.i);crew.stamps.add(a.i);crew.save();g.score+=150
        g.emit('coin',a.name+'   ·   Postcard '+crew.stamps.size+'/'+stamps.length+'   +€150')
        if(g.pin===a)g.pin=null
      }
      // Remember the roof entry until takeoff, then reward the landing.
      if(!g.wasAir){
        for(const a of stunts)if(!g.done(a)&&distance(p,a)<5.4)g.jump=a
        if(g.jump && distance(p,g.jump)>44)g.jump=null
      }
      if(p.airborne)g.air+=dt
      else if(g.wasAir){
        if(g.air>.27 && p.y>=-1 && g.jump && distance(p,g.jump)<74){
          g.tricks.add(g.jump.i);g.score+=350
          g.emit('win',g.jump.name+'   ·   '+g.air.toFixed(1)+'s air   +€350')
          g.jump=null
        }else if(g.air>.45 && p.y>=-1){
          g.score+=50;g.emit('coin',g.air.toFixed(1)+'s air   +€50')
        }
        g.air=0
      }
      g.wasAir=p.airborne
      if(!g.tip && g.pin && distance(p,g.pin)<5 && g.pin.type==='hide')g.pin=null
    },
    boarding(dt,oldX){
      const approach=Math.abs(p.z-ferry.z)<13 && p.x>-14
      if(!g.loot){
        if(approach && p.x>6)g.tip='Take a job before boarding'
        return
      }
      const previous=g.timeLeft
      g.timeLeft=Math.max(0,g.timeLeft-dt)
      if(previous>10 && g.timeLeft<=10)g.emit('horn','Last call   ·   Ferry leaves in 10s')
      if(previous>4 && g.timeLeft<=4)g.emit('horn','All aboard!')
      // The ferry takes up slack on the last line as the steel ramp extends.
      g.castOff=1.65*Math.max(0,1-g.timeLeft/5)**2
      if(!g.timeLeft){g.end('missed');return}
      const diversion=drive.cops.some(c=>c.echoId!=null)
      if(crew.live.length && approach && !g.crewGate && drive.heat){
        g.crewGate=true
        g.emit('decoy','Crew cut the lock   ·   Pier open')
      }
      const cycle=(g.time+g.attempt*2)%7
      const target=!drive.heat||!drive.seen||diversion||g.crewGate||cycle>3.8
      g.gate=Math.min(1,Math.max(0,g.gate+(target?1:-1)*dt*2.7))
      g.gateOpen=g.gate>.55
      g.gateAlert=approach && !g.gateOpen && p.x<gateX
      if(g.gateAlert)g.tip='Pier closed   ·   Opens in '+(Math.max(0,3.8-cycle)+.2).toFixed(1)+'s'
      if(!g.gateOpen && oldX<=gateX-.85 && p.x>gateX-.85 && Math.abs(p.z-ferry.z)<=6){
        p.x=gateX-.86
        if(p.speed>5)g.emit('impact','Barrier   ·   Wait for green')
        p.speed=Math.min(0,p.speed)
      }
      if(p.x>=26+g.castOff && Math.abs(p.z-ferry.z)<4.6 && p.y>=-.2)g.end('escaped')
    },
    step(dt,input){
      if(g.result)return
      const shift=g.shift
      g.time+=dt
      if(g.shift!==shift){
        g.relayUses.clear()
        if(g.pin?.type==='relay')g.emit('go','Express lanes moved   ·   Check the map')
      }
      const oldX=p.x
      crew.play(g.time)
      drive.step(dt,input,crew.live)
      for(const e of drive.events.splice(0)){
        let text
        switch(e.type){
          case 'decoy':g.diverted++;text='Rider '+e.id+' drew a patrol away';break
          case 'block':text='Roadblock ahead';break
          case 'lost':text='Police lost   ·   Pier clear';break
          case 'near':text='Close shave   +€25';g.score+=25;break
          case 'splash':text='Back on dry land';g.air=0;g.jump=null;break
        }
        g.emit(e.type,text)
      }
      if(drive.arrested){g.end('busted');return}
      g.updateTarget()
      g.activity(dt,input)
      if(g.score>crew.exploreBest){crew.exploreBest=g.score;crew.save()}
      g.boarding(dt,oldX)
      g.updateTarget()
      if(!g.result)crew.record(g.time,p)
    }
  }
  g.reset()
  return g
}
