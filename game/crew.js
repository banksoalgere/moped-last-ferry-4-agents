// Fixed-point, relative to the start of the ride. Older long recordings thin out
// progressively, so a long afternoon in free roam costs the same as a short race.
const MAX = 3600, SAVED = 6
const key = 'moped.portosole.3'
const fields = ['x','y','z','heading','speed','lean','steer','pitch']
const factors = [100,100,100,1000,10,1000,100,1000]
export const colours = ['#2cf3eb','#ffad36','#bc92ff','#ff7fb9','#8cff88','#5bb5ff','#ffda65','#ff8371']
const valid = t => t && Array.isArray(t.path) && t.path.length > 1 && t.path.length <= MAX &&
  t.path.every((p,i) => Array.isArray(p) && p.length === 10 && p.every(Number.isFinite) &&
    (!i || p[0] > t.path[i-1][0]))

export function createCrew() {
  let saved
  try { saved = JSON.parse(localStorage.getItem(key)) } catch {}
  const crew = {
    best: Math.max(Number(saved?.best)||0,0),
    exploreBest: Number(saved?.exploreBest)||0,
    fastest: Number(saved?.fastest)||0,
    stamps: new Set(Array.isArray(saved?.stamps) ? saved.stamps : []),
    enabled: saved?.enabled !== false,
    rides: Array.isArray(saved?.rides) ? saved.rides.filter(valid).slice(0,SAVED) : [],
    live: [], path: [], interval: 1/15, distance: 0,
    save() {
      const { best, exploreBest, fastest, enabled, stamps, rides } = crew
      for(let n=SAVED;n>=0;n-=2){
        try {
          localStorage.setItem(key,JSON.stringify({best,exploreBest,fastest,enabled,stamps:[...stamps],rides:rides.slice(0,n)}))
          return
        } catch { /* unavailable or full */ }
      }
    },
    clear(){ crew.rides=[]; crew.live=[]; crew.save() },
    toggle(){ crew.enabled=!crew.enabled; crew.save() },
    begin(p){
      crew.path=[]; crew.interval=1/15; crew.distance=0
      crew.record(0,p); crew.play(0)
    },
    record(t,p,force=false) {
      const path=crew.path, last=path.at(-1), ms=Math.round(t*1000)
      if(last && (ms<=last[0] || (!force && ms-last[0]<crew.interval*1000-1)))return
      if(last)crew.distance+=Math.hypot(p.x-last[1]/100,p.z-last[3]/100)
      if(path.length>=MAX){
        for(let i=0;i<MAX/2;i++)path[i]=path[i*2]
        path.length=MAX/2; crew.interval*=2
      }
      path.push([ms,...fields.map((f,i)=>Math.round((p[f]||0)*factors[i])),p.airborne?1:0])
    },
    finish(t,p) {
      crew.record(t,p,true)
      if(t<.25 || (crew.distance<.65 && t<2) || crew.path.length<2)return false
      crew.rides.unshift({path:crew.path})
      // Keep every session ally. Limit memory for older rides by halving
      // their sampling rate at successively wider age intervals.
      for(let age=16;age<crew.rides.length;age*=2){
        const ride=crew.rides[age]
        if(ride.path.length>200)ride.path=ride.path.filter((_,i,path)=>!(i%2)||i===path.length-1)
      }
      crew.save()
      return true
    },
    play(t){
      if(!crew.enabled){crew.live.length=0;return}
      crew.live.length=crew.rides.length
      for(let i=0;i<crew.rides.length;i++){
        const echo=crew.live[i]??={id:i+1}
        const path=crew.rides[i].path, end=path.at(-1)[0]
        const time=t*1000%(end+Math.min(1800,end*.35))
        let lo=0,hi=path.length-1
        while(hi-lo>1){
          const mid=(lo+hi)>>1
          if(path[mid][0]<=time)lo=mid
          else hi=mid
        }
        const a=path[lo],b=path[hi], f=Math.min(1,(time-a[0])/(b[0]-a[0]))
        const cut=Math.hypot(b[1]-a[1],b[3]-a[3])>4500*(b[0]-a[0])/1000+120
        for(let k=0;k<fields.length;k++){
          let delta=(b[k+1]-a[k+1])/factors[k]
          if(k===3)delta=Math.atan2(Math.sin(delta),Math.cos(delta))
          echo[fields[k]]=a[k+1]/factors[k]+delta*(cut?Math.floor(f):f)
        }
        echo.airborne=!!a[9]; echo.time=time/1000
        echo.colour=colours[i]||'hsl('+Math.floor(i*137.508%360)+',85%,67%)'
        if(time>end)echo.speed=0
      }
    }
  }
  return crew
}
