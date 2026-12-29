import { distance } from './game.js'

// Small continuous engine and tyre synth, with separate envelopes for impacts.
export function makeSound(){
  let ac,master,motor,exhaust,road,siren,hiss,rumble,enabled=true
  try { enabled=localStorage.getItem('moped.audio')!=='off' } catch {}
  function voice(node,filter){
    const gain=ac.createGain()
    gain.gain.value=0
    if(filter){node.connect(filter);filter.connect(gain)}
    else node.connect(gain)
    gain.connect(master);node.start()
    return {gain:gain.gain,freq:node.frequency}
  }
  function oscillator(type,f){
    const node=ac.createOscillator()
    node.type=type;node.frequency.value=f
    return node
  }
  function noise(freq,q){
    const n=ac.createBufferSource(),bp=ac.createBiquadFilter()
    n.buffer=rumble;n.loop=true
    bp.type='bandpass';bp.frequency.value=freq;bp.Q.value=q
    return voice(n,bp)
  }
  function start(){
    if(!enabled)return
    if(ac){ac.resume().catch(()=>{});return}
    try{
      ac=new (window.AudioContext||window.webkitAudioContext)()
      master=ac.createGain();master.gain.value=0;master.connect(ac.destination)
      rumble=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate)
      const data=rumble.getChannelData(0)
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
      const filter=ac.createBiquadFilter()
      filter.frequency.value=445
      motor=voice(oscillator('sawtooth',55),filter)
      exhaust=voice(oscillator('triangle',110))
      siren=voice(oscillator('sine',510))
      hiss=noise(1370,4)
      road=noise(440,.62)
      ac.resume().catch(()=>{})
    }catch{ ac=null }
  }
  function chirp(f,to,duration,level,type='sine',delay=0){
    const t=ac.currentTime+delay, gain=ac.createGain()
    let node
    if(type==='noise'){node=ac.createBufferSource();node.buffer=rumble}
    else{
      node=oscillator(type,f)
      node.frequency.setValueAtTime(f,t)
      node.frequency.exponentialRampToValueAtTime(to,t+duration)
    }
    node.connect(gain);gain.connect(master)
    gain.gain.setValueAtTime(.0001,t)
    gain.gain.linearRampToValueAtTime(level,t+.016)
    gain.gain.exponentialRampToValueAtTime(.0001,t+duration)
    node.start(t);node.stop(t+duration+.01)
  }
  function fx(event){
    if(!ac||!enabled)return
    switch(event){
      case 'near':case 'boost':chirp(0,0,.4,.06,'noise');chirp(220,70,.36,.15);break
      case 'impact':case 'splash':case 'land':
        chirp(170,34,.24,.28,'triangle');chirp(0,0,.19,.11,'noise');break
      case 'reset':chirp(740,97,.37,.11,'triangle');break
      case 'block':chirp(245,233,.3,.11,'triangle');break
      case 'busted':case 'missed':chirp(252,56,1.25,.25,'triangle');break
      case 'loot':case 'win':case 'coin':case 'go':
        chirp(850,1900,.24,.09);chirp(1730,1740,.36,.058,'sine',.085);break
      case 'lost':case 'decoy':chirp(540,1250,.4,.11,'triangle');break
      case 'horn':case 'escaped':
        for(const f of [108,144,216])chirp(f*.91,f,2.4,.15,'triangle',.1)
    }
  }
  function mix(g,running){
    if(!ac)return
    const t=ac.currentTime
    const set=(param,value,s=.065)=>param.setTargetAtTime(value,t,s)
    set(master.gain,running&&enabled?.72:0,.04)
    if(!running||!enabled)return
    const moving=!g.result, v=moving?Math.abs(g.p.speed):0, rev=47+v*4.3+Math.sin(39*t)*2.1
    set(motor.freq,rev);set(exhaust.freq,rev*2.013)
    set(motor.gain,moving?.09+.002*v:0)
    set(exhaust.gain,moving?.043+.001*v:0)
    set(hiss.gain,moving?g.p.skid*.39:0)
    set(road.gain,.04+v*.008)
    const d=Math.min(80,...g.drive.cops.map(c=>distance(g.p,c)))
    set(siren.gain,moving&&g.drive.heat?.074*(1-d/80)**2:0)
    set(siren.freq,700+205*Math.sin(6.7*t)+63*Math.sin(t*2.3),.015)
  }
  return {start,mix,fx,get enabled(){return enabled},toggle(run){
    enabled=!enabled
    try {localStorage.setItem('moped.audio',enabled?'on':'off')}catch{}
    if(run&&enabled)start()
  }}
}
