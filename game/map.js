import { roads, coast, buildings, terraces, stairs } from './layout.js'
import { distance, money, ferry } from './game.js'

export const ink='#082f39',paper='#fff7e9',red='#f54920'
export const styles={
  job:['#ffce51','◆','Heist'], ferry:['#8de6ff','⚓','Ferry'],
  stunt:['#ff9472','»','Jump'], hide:['#71e7ac','+','Hideout'],
  stamp:['#fdb5da','✦','Postcard'],race:['#c6acff','⚑','Sprint'],
  relay:['#69efe8','ϟ','Boost']
}
export function navPath(g,goal=g.headingTo){
  if(!goal)return []
  const start=g.p
  if(goal.type==='stunt' && (start.x<goal.x-7 || Math.abs(start.z-goal.z)>5)){
    const entry={x:goal.x-14,z:goal.z}
    return g.drive.route(start,entry).concat(goal)
  }
  return g.drive.route(start,goal)
}
export function waypoint(path,p){
  for(const wp of path)if(distance(p,wp)>8)return wp
  return path.at(-1)
}
export function icon(ctx,type,x,y,r){
  const [col]=styles[type]
  ctx.save()
  ctx.translate(x,y)
  ctx.scale(r,r)
  ctx.fillStyle=col;ctx.lineWidth=.14;ctx.strokeStyle=ink
  ctx.beginPath();ctx.arc(0,0,.96,0,Math.PI*2);ctx.fill();ctx.stroke()
  ctx.lineWidth=.125;ctx.lineCap='round';ctx.lineJoin='round'
  ctx.fillStyle=ink
  const lines=paths=>{
    for(const p of paths){
      ctx.beginPath()
      for(let i=0;i<p.length;i+=2)ctx.lineTo(p[i]/10,p[i+1]/10)
      ctx.stroke()
    }
  }
  switch(type){
    case 'job':
      lines([[-6,-1,-3,-5,3,-5,6,-1,0,6,-6,-1,6,-1],[0,5,-2,-1,0,-5,2,-1,0,5]]);break
    case 'stunt':lines([[-5,4,0,-1,5,4],[-5,0,0,-5,5,0]]);break
    case 'relay':lines([[2,-6,-4,1,4,-1,-2,6]]);break
    case 'hide':lines([[-6,0,0,-5,6,0],[-4,-1,-4,5,4,5,4,-1],[0,5,0,2]]);break
    case 'ferry':
      lines([[-4,3,-6,-1,0,-3,6,-1,4,3],[-4,-2,-4,-5,4,-5,4,-2],[0,-5,0,-7],[0,-2,0,2],[-5,5,-2,4,0,5,2,4,5,5]]);break
    case 'stamp':
      ctx.beginPath()
      for(let i=0;i<8;i++){const a=i*Math.PI/4,d=i%2?.24:.68;ctx.lineTo(d*Math.cos(a),d*Math.sin(a))}
      ctx.fill();break
    case 'race':lines([[-4,6,-4,-6]]);ctx.fillRect(-.4,-.54,.9,.51);break
  }
  ctx.restore()
}

const mapSize=316, cx=-96,cz=-32
function chart(canvas,g,detail,selected){
  const ctx=canvas.getContext('2d')
  const s=canvas.width, k=s/(detail?mapSize:154)
  const p=g.p
  ctx.setTransform(k,0,0,k,s*.5,s*.5)
  ctx.fillStyle='#319ca5';ctx.fillRect(-180,-180,360,360)
  const heading=detail?0:p.heading
  ctx.rotate(-heading)
  ctx.translate(detail?-cx:-p.x,detail?-cz:-p.z)
  function path(points){
    ctx.beginPath()
    for(const [x,z] of points)ctx.lineTo(x,z)
  }
  path(coast);ctx.lineTo(-235,110);ctx.closePath()
  ctx.fillStyle='#e7c696';ctx.strokeStyle='#ffedc5';ctx.lineWidth=2;ctx.stroke();ctx.fill()
  ctx.fillRect(6,-106,18,12);ctx.fillStyle=paper;ctx.fillRect(24,-104,17,8)
  ctx.fillStyle='#cb956d'
  for(const b of buildings){
    if(!detail && distance(p,b)>125)continue
    ctx.save();ctx.translate(b.x,b.z);ctx.rotate(-b.a)
    ctx.fillRect(-b.w*.5,-b.d*.5,b.w,b.d);ctx.restore()
  }
  ctx.lineJoin='round';ctx.lineCap='round'
  roads.forEach((road,i)=>{
    path(road);ctx.strokeStyle=i>8?'#fff0d6':paper;ctx.lineWidth=i>8?3.4:5.7;ctx.stroke()
  })
  ctx.fillStyle='#e28059'
  for(const t of [...terraces,...stairs])ctx.fillRect(t.x,t.z-t.w*.5,t.len||16,t.w)
  const goal=selected||g.headingTo
  path(navPath(g,goal).map(({x,z})=>[x,z]))
  ctx.strokeStyle='#085261';ctx.lineWidth=detail?3:4;ctx.stroke()
  ctx.strokeStyle='#79f9e3';ctx.lineWidth=detail?1.8:2.5;ctx.stroke()
  const dot=(x,z,r,col)=>{
    ctx.beginPath();ctx.fillStyle=col;ctx.arc(x,z,r,0,Math.PI*2);ctx.fill()
  }
  const points=g.active
  for(const a of points){
    if(!detail && distance(p,a)>89)continue
    const radius=detail?6:8
    if(a===goal)dot(a.x,a.z,radius+2.6,red)
    ctx.save();ctx.translate(a.x,a.z);ctx.rotate(heading);icon(ctx,a.type,0,0,radius);ctx.restore()
  }
  for(const e of g.crew.live){
    dot(e.x,e.z,3.8,ink);dot(e.x,e.z,2.7,e.colour)
  }
  for(const c of g.drive.cops){
    dot(c.x,c.z,4.7,paper);dot(c.x,c.z,4,c.echoId?'#049c9a':'#d11a39')
    if(c.mode==='block'){ctx.fillStyle=ink;ctx.fillRect(c.x-4,c.z-.9,8,1.8)}
  }
  ctx.translate(p.x,p.z);ctx.rotate(p.heading)
  if(detail)ctx.scale(.8,.8)
  path([[0,-10],[7,7],[0,4],[-7,7]]);ctx.closePath()
  ctx.strokeStyle=paper;ctx.lineWidth=4;ctx.stroke();ctx.fillStyle=red;ctx.fill()
}
export function initMap(g,close){
  const el=id=>document.getElementById(id)
  const mini=el('minimap'),canvas=el('map'),list=el('places')
  mini.width=mini.height=400
  canvas.width=canvas.height=1024
  let selected
  function select(a,scroll=true){
    selected=a
    for(const btn of list.children){
      btn.classList.toggle('selected',btn.place===a)
      if(btn.place===a && scroll)list.scrollTop=btn.offsetTop-list.firstElementChild.offsetTop-list.clientHeight*.35
    }
    const desc={
      job:a.how+' · Heat +'+a.heat,
      ferry:g.loot?'Ride east across the pier on green.':'Steal something first, then board here.',
      hide:'Break sight and slow below 14 km/h to hide.',
      race:g.race?'Ride through the next gate.':'Start at the flag. Six gates, 36 seconds.',
      relay:'Speed through to boost. Moves in '+Math.ceil(25-g.time%25)+'s.',
      stunt:'Enter from the west. Jump east at speed.',
      stamp:'Ride through to collect this postcard.'
    }
    el('selection').textContent=a.name+' · '+Math.round(distance(g.p,a))+' m. '+desc[a.type]
    el('route').textContent=a===g.pin?'Clear route':'Set route'
    chart(canvas,g,true,a)
  }
  canvas.addEventListener('click',e=>{
    const b=canvas.getBoundingClientRect()
    const m={x:cx+((e.clientX-b.left)/b.width-.5)*mapSize,z:cz+((e.clientY-b.top)/b.height-.5)*mapSize}
    select(g.active.sort((a,b)=>distance(m,a)-distance(m,b))[0])
  })
  el('route').onclick=()=>{g.navigate(g.pin===selected?null:selected);close()}
  el('atlas').addEventListener('keydown',e=>{
    if(!['ArrowUp','ArrowDown'].includes(e.code))return
    e.preventDefault()
    const active=g.active
    const next=active.indexOf(selected)+(e.code==='ArrowUp'?-1:1)
    select(active[(next+active.length)%active.length])
    el('route').focus({preventScroll:true})
  })
  return {
    draw(){chart(mini,g,false)},
    open(){
      list.replaceChildren()
      for(const a of g.active){
        const [colour,glyph,type]=styles[a.type]
        const btn=document.createElement('button')
        btn.place=a
        const title=a.type==='job'?a.item:a.name
        const badge=a.type==='job'?(a.i===g.featured?'Hot · ':'')+money(g.value(a)):a.type==='stamp'&&g.crew.stamps.has(a.i)?'Collected':type
        btn.innerHTML='<b style="background:'+colour+'">'+glyph+'</b>'+title+'<small>'+badge+'</small>'
        btn.onclick=()=>select(a,false)
        list.append(btn)
      }
      select(g.headingTo||ferry)
      el('route').focus({preventScroll:true})
    }
  }
}
