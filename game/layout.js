// Metres, Y up. Routes share explicit junctions. Positive local Z faces out
// from a facade. Angles below use Three's Y rotation, including colliders.
export const spawn = {x:0,y:0,z:0,heading:0}
export const sites = {
  jobs: [[0,-42,'Caffè Corallo'],[-60,-100,'Mercato'],[-118,-35,'Palazzo'],[-180,16,'Villa Limone'],[-68,56,'San Luca']].map(place),
  hides: [[-25,-64,'Cortile'],[-81,-12,'Pergola'],[-157,-123,'La Serra'],[-198,54,'Vigneto'],[-94,81,'Giardino']].map(place),
  stunts: [[-103,-80,'Tetti del Mercato'],[-164,33,'Tetti di Ponente'],[-80,-122,'Tetti del Porto'],[-22,-16,'Scala Marina'],[-134,-35,'Scala Reale'],[-81,56,'Scala Santa']].map(place),
  discovery: [[23,102,'Belvedere'],[-42,-158,'Faro'],[-216,-72,'Passo Alto'],[-159,94,'Le Tre Palme'],[-129,-137,'Piazza del Sole'],[-13,3,'Fontana']].map(place),
  ferry: place([23,-100,'Porto'])
}
function place([x,z,name]) {return {x,z,name}}

export const roads = [
  [[23,102],[10,100],[-16,91],[-35,78],[-44,66],[-46,56],[-42,42],[-32,33],[-16,24],[-6,17],[0,9],[0,0],[0,-16],[0,-42],[0,-68],[0,-100],[0,-126],[-5,-140],[-18,-151],[-42,-158]],
  [[0,-100],[23,-100]],
  [[0,-100],[-29,-100],[-60,-100],[-97,-105],[-126,-102],[-156,-94],[-183,-94],[-206,-101],[-221,-96],[-227,-87],[-216,-72],[-202,-66],[-176,-64],[-149,-69],[-118,-67],[-77,-63],[-45,-68],[-29,-68],[0,-68]],
  [[0,-42],[-32,-42],[-56,-35],[-88,-33],[-118,-35],[-148,-35],[-181,-27],[-216,-28],[-225,-18],[-223,-3],[-211,9],[-180,16],[-148,11],[-115,14],[-93,14],[-68,10],[-40,4],[-27,0],[0,0]],
  [[-42,-158],[-74,-152],[-96,-155],[-126,-161],[-164,-159],[-192,-145],[-206,-126],[-206,-101]],
  [[-42,-158],[-60,-140],[-60,-100],[-63,-83],[-77,-63],[-56,-35],[-57,-16],[-68,10],[-70,29],[-68,56],[-73,79],[-89,94],[-121,100],[-159,94],[-189,100],[-215,90],[-224,75],[-220,61],[-208,50],[-180,45],[-158,55],[-123,56],[-97,56],[-68,56],[-46,56]],
  [[-126,-161],[-129,-137],[-126,-102],[-118,-67],[-118,-35],[-109,-10],[-115,14],[-114,33],[-123,56],[-122,80],[-121,100]],
  [[-192,-145],[-178,-124],[-183,-94],[-176,-64],[-181,-27],[-193,-4],[-180,16],[-180,45],[-190,74],[-189,100]],
  [[-35,78],[-54,92],[-73,79]],
  // Vicoli and cross-town lanes
  [[0,-16],[-39,-16],[-57,-16],[-81,-12],[-109,-10],[-137,-7],[-159,-10],[-193,-4]],
  [[-29,-100],[-29,-68],[-32,-42],[-39,-16],[-40,4],[-32,33]],
  [[0,-126],[-9,-140],[-32,-144],[-60,-140],[-92,-128],[-129,-137],[-157,-123],[-178,-124],[-206,-126]],
  [[-96,-155],[-92,-128],[-97,-105]],
  [[-156,-94],[-157,-123],[-164,-159]],
  [[-176,-64],[-203,-49],[-216,-28]],
  [[-45,-68],[-56,-35]],
  [[-88,-33],[-81,-12],[-93,14],[-92,34],[-97,56],[-94,81],[-89,94]],
  [[-32,33],[-70,29],[-92,34],[-114,33]],
  [[-148,-35],[-137,-7],[-148,11]],
  [[-149,-69],[-148,-35]],
  [[-202,-66],[-203,-49],[-181,-27]],
  [[-73,79],[-94,81],[-122,80],[-157,73],[-190,74],[-198,54],[-208,50]],
  [[-158,55],[-157,73],[-159,94]],
  [[-211,9],[-218,33],[-208,50]],
  [[-29,-68],[-25,-64],[-32,-42]],
  [[-54,92],[-28,99],[-16,91]]
]
export const coast = [[-235,-175],[-46,-175],[-24,-170],[-9,-159],[3,-146],[8,-126],[8,-4],[8,9],[2,18],[-12,28],[-28,37],[-35,44],[-38,56],[-36,64],[-28,73],[-11,83],[13,91],[29,93],[37,98],[38,110]]
// Northern cape wraps from the top of the map around to the straight harbour.
export function shoreX(z){
  for(let i=2;i<coast.length;i++){
    const [x1,z1]=coast[i]
    if(z<=z1){
      const [x0,z0]=coast[i-1]
      return x0+(x1-x0)*(z-z0)/(z1-z0)
    }
  }
  return 38
}
export function onLand(x,z){
  return x>=-235 && z>=-175 && z<=110 && (x<=shoreX(z) || Math.abs(z+100)<=6 && x<=24)
}
const blend=(t)=> t<=0 ? 0 : t>=1 ? 1 : t*t*(3-2*t)
export function ground(x,z){
  const u=-x
  return blend((u-15)/48)*(5+4*blend((z+46)/83)+4*blend((-z-80)/85))+
    blend((u-70)/57)*(7+2*Math.cos(z*.044))+
    blend((u-136)/55)*(9-4*Math.sin(z*.036))+
    blend((u-194)/39)*7+
    blend((z-76)/57)*17*blend((x+87)/57)+
    blend((-z-131)/50)*6
}

// Two types of shortcut. Uphill lip above a flight of stairs, or a climb
// onto a row of terraced workshops with a second kicker on its far edge.
export const terraces = [
  [-112,-80,41],[-173,33,45],[-89,-122,24]
].map(([x,z,len])=>({x,z,len,w:8,y:ground(x,z)+3.6}))
export const stairs = [[-30,-16],[-142,-35],[-89,56]].map(([x,z])=>({x,z,w:5.6}))
export const ramps = []
for(const {x,z,len,w} of terraces) ramps.push({x:x+len-2,z,w:4,d:w,a:0})
for(const {x,z,w} of stairs) ramps.push({x:x+6.5,z,w:4,d:w,a:0})
export function isRamp(x,z){
  return ramps.some(r=>Math.abs(x-r.x)<=r.w/2 && Math.abs(z-r.z)<=r.d/2)
}
export function roofHeight(t,x,z){
  const delta=x-t.x
  if(delta<12) return ground(x,z)+(t.y-ground(x,z))*delta/12
  return t.y+.32*Math.max(0,delta-t.len+3)
}
export function stepHeight(x0,x,z){
  const dx=x-x0
  return ground(x,z)+(dx<=8 ? dx/8 : (16-dx)/8)*2.65
}
export function heightAt(x,z){
  if(!onLand(x,z))return -10
  for(const t of terraces)if(Math.abs(z-t.z)<=t.w/2 && x>=t.x && x<=t.x+t.len)return roofHeight(t,x,z)
  for(const s of stairs)if(Math.abs(z-s.z)<=s.w/2 && x>=s.x && x<=s.x+16)return stepHeight(s.x,x,z)
  return ground(x,z)
}

export const colliders=[], buildings=[], props=[], segments=[]
const sectors=new Map()
export function near(x,z){return sectors.get(Math.floor(x/16)*100+Math.floor(z/16))||empty}
const empty=[]
function shape(x,z,w,d,a=0){return {x,z,w,d,a,cos:Math.cos(a),sin:Math.sin(a)}}
function collider(s,y,h,kind){
  const obj={...s,y,h,kind}
  colliders.push(obj)
  const r=Math.hypot(s.w,s.d)*.5+8
  for(let i=Math.floor((s.x-r)/16);i<=Math.floor((s.x+r)/16);i++){
    for(let j=Math.floor((s.z-r)/16);j<=Math.floor((s.z+r)/16);j++){
      const k=i*100+j
      if(!sectors.has(k))sectors.set(k,[])
      sectors.get(k).push(obj)
    }
  }
}
function overlap(a,b,pad=0){
  const x=b.x-a.x,z=b.z-a.z
  const c=Math.abs(a.cos*b.cos+a.sin*b.sin), s=Math.abs(a.cos*b.sin-a.sin*b.cos)
  return Math.abs(x*a.cos-z*a.sin)*2<a.w+b.w*c+b.d*s+pad*2 &&
    Math.abs(x*a.sin+z*a.cos)*2<a.d+b.d*c+b.w*s+pad*2 &&
    Math.abs(x*b.cos-z*b.sin)*2<b.w+a.w*c+a.d*s+pad*2 &&
    Math.abs(x*b.sin+z*b.cos)*2<b.d+a.d*c+a.w*s+pad*2
}
for(const [index,path] of roads.entries()){
  for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1],[u,v]=path[i],w=Math.hypot(u-x,v-z)
    const s=shape((u+x)/2,(v+z)/2,w,index===0 ? 12 : index<=8 ? 9.5 : 6.4,Math.atan2(z-v,u-x))
    segments.push({...s,index})
  }
}
const reserved=[], obstructions=[]
for(const t of terraces){
  reserved.push(shape(t.x+t.len*.5+17,t.z,t.len+45,t.w+2))
  const s=shape(t.x+6+t.len*.5,t.z,t.len-12,t.w)
  collider(s,-2,t.y+2,'roof')
}
for(const t of stairs)reserved.push(shape(t.x+8,t.z,22,t.w+2))
reserved.push(shape(-9,2,33,26),shape(-9,-42,17,28),shape(-60,-100,33,30),shape(-118,-35,26,28),shape(-68,56,26,26),shape(-180,16,30,30))
for(const list of Object.values(sites))if(Array.isArray(list))for(const p of list)reserved.push(shape(p.x,p.z,5.5,5.5))
function edge(x,z,u,v,h=3){
  const count=Math.ceil(Math.hypot(u-x,v-z)/3)
  for(let i=0;i<count;i++){
    const a=shape(x+(u-x)*(i+.5)/count,z+(v-z)*(i+.5)/count,Math.hypot(u-x,v-z)/count+.03,.45,Math.atan2(z-v,u-x))
    const high=Math.max(ground(...offset(a,-a.w/2,0)),ground(...offset(a,a.w/2,0)))
    collider(a,-3,high+3+h,'wall')
  }
}
for(let i=1;i<coast.length;i++){
  const [x,z]=coast[i-1],[u,v]=coast[i]
  if(v===-4){
    edge(x,z,8,-106,.53);edge(8,-94,8,v,.53)
  } else edge(x,z,u,v,.53)
}
edge(-235,-175,-235,110)
edge(-235,110,38,110)
edge(8,-106,24,-106,.7)
edge(8,-94,24,-94,.7)

let seed=160
const random=()=> (seed=seed*16807%2147483647)/2147483647
export function offset(s,x,z){return [s.x+x*s.cos+z*s.sin,s.z-x*s.sin+z*s.cos]}
function feasible(s,pad=.5){
  for(const u of [-1,1])for(const v of [-1,1]){
    const [x,z]=offset(s,u*(s.w/2+pad),v*(s.d/2+pad))
    if(x<-234 || z<-174 || z>109 || x>shoreX(z)-.7)return false
  }
  return !reserved.some(t=>overlap(s,t,pad)) && !segments.some(t=>overlap(s,t,pad)) && !obstructions.some(t=>overlap(s,t,pad))
}
function build(x,z,w,d,a,n,style){
  const s=shape(x,z,w,d,a)
  const [u,v]=offset(s,0,d*.5)
  const y=ground(u,v)
  const top=y+3.75+n*3
  const b={...s,n,y,top,style}
  buildings.push(b)
  obstructions.push(b)
  collider(b,-3,(style==='tower'?y+22:style==='faro'?y+17:top)+3,'house')
}
function prop(x,z,kind,r,h,a=0){
  const s=shape(x,z,2*r,2*r,a),y=ground(x,z)
  props.push({...s,kind,y,h})
  obstructions.push(s)
  collider(s,y-1,h+1,kind)
}
// Hand-placed waterfront shops and loggias. Tables form traversable gates.
for(const [x,z,n,style] of [[-12.5,-23,3,'GELATO'],[-13,-58,2,'PIZZA'],[-12,-79,3,'PESCE'],[-12,-89,2,'BAR'],[-13,-109,2,'PORTO']]){
  build(x,z,10,10,Math.PI/2,n,style)
}
build(-20,-34,9,10,Math.PI/2,2,'CORALLO')
build(-24,9,10,11,Math.PI/2,2,'CAFFÈ')
build(-23,-8,8,11,Math.PI/2,3,'LIDO')
build(-49,17,8,11,Math.PI/2,2,'VINO')
build(-58,42,6,6,.22,6,'tower')
build(-69,-112,11,10,0,3,'MERCATO')
build(-129,-45,10,9,.12,3,'PALAZZO')
build(-193,27,13,10,Math.PI,2,'LIMONE')
build(-50,-166,5,5,0,4,'faro')
for(const [x,z] of [[-10,-50],[-6,-46],[-11,-39],[-6,-34],[-10,-30],[-12,9],[-6,8],[-15,-6],[-10,-8],[-67,-94],[-52,-95],[-53,-106],[-126,-27],[-110,-41],[-76,63],[-59,62],[-181,8],[-174,24]])prop(x,z,'cafe',.86,2.4)
for(const [x,z] of [[-16,5.5],[-67,-105],[-108,-27],[-188,19],[-61,49]])prop(x,z,'fountain',1.8,2.6)
for(const [x,z] of [[5.6,-14],[5.7,-53],[5.5,-83],[-9,15],[-9,-4],[-14,-31],[-42,12],[-59,36],[-53,47],[-58,-91],[13,104],[29,101],[-163,89],[-190,9]])prop(x,z,'pine',.46,7+random()*3)
for(const z of [-8,-27,-46,-65,-84,-110,-123])prop(7,z,'lamp',.23,4.6)
for(const [x,z] of [[-6,-30],[-6,-51],[-7,12],[-9,11],[-16,-3],[-13,-45],[-6,-86],[6,-96],[6,-104],[-58,46],[-121,-44]])prop(x,z,'pot',.54,1.4)

// Fill blocks from the front street inwards. Oriented footprint tests
// preserve the slalom lanes, junctions and approach to each jump.
for(const pass of [0,1]){
  for(const s of segments){
    for(const side of [-1,1]){
      const d=pass ? 7 : 10+random()*3
      const w=pass ? 7 : 10+random()*3
      const count=Math.max(1,Math.floor(s.w/w))
      for(let j=0;j<count;j++){
        const [x,z]=offset(s,s.w*((j+.5)/count-.5),side*(s.d/2+d/2+1.15))
        const a=s.a+(side>0 ? Math.PI : 0)
        if(!feasible(shape(x,z,w,d,a),.42))continue
        const n=1+Math.floor(random()*(x<-160?1.9:3))
        build(x,z,w,d,a,n,random()<.37 ? 'shop' : 'house')
      }
    }
  }
}
// Seaward arcades below the campanile. Their front steps sit above the
// switchback so the low roofs remain visible from the opposite quay.
for(const [x,z,w,a,style] of [
  [-25,106,9,0,'OLIO'],[-5,105,9,-.13,'FIORI'],
  [5,106,9,0,'PASTA'],[19,108,8,0,'BAR']
])build(x,z,w,4,Math.PI+a,1,style)

// Courtyard gardens, groves above the pass, and pencil cypresses.
for(let i=0;i<3200;i++){
  const x=random()*265-234,z=random()*282-174
  const pine=random()<(x<-170?.57:.25)
  const s=shape(x,z,pine?3.7:1.75,pine?3.7:1.75)
  if(feasible(s,1.1)){
    prop(x,z,pine?'pine':'cypress',.36,5+random()*5)
    obstructions.push(s)
  }
}

// Vine-covered lintels identify shelters even when the map is closed.
export const shelters=sites.hides.map(({x,z},i)=>{
  const [radius,direction]=[[8.5,8],[5,13],[5.5,5],[5,1],[5,4]][i]
  const s=shape(x,z,2*radius,2,direction*Math.PI/16)
  for(const side of [-1,1])prop(...offset(s,radius*side,0),'post',.27,7,s.a)
  return s
})
for(const [x,z,h] of [[-30,73,9],[-18,81,8],[-15,82,6],[-5,87,7],[8.5,91.2,6],[24.8,94.1,8],[33.2,97.5,10]]){
  prop(x,z,'pine',.42,h)
}
for(const [x,z] of [[-25,76],[-10,85],[.5,88.5],[14,93],[17,93],[20,94],[27,95],[31,96]])prop(x,z,'pot',.54,1.4)
