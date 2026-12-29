import { roads, spawn, sites, heightAt, near, isRamp } from './layout.js';

const { sin, cos, abs, atan2, hypot, min, max, PI } = Math;
const clamp = (x, lo, hi) => min(hi, max(lo, x));
const approach = (x, target, step) => x + clamp(target - x, -step, step);
const delta = a => atan2(sin(a), cos(a));
const dist = (a,b) => hypot(a.x-b.x, a.z-b.z);
const bearing = (a,b) => atan2(b.x-a.x, a.z-b.z);
const deck = (x,z) => x >= 23.9 && x <= 41 && abs(z+100) <= 4.5;
const ground = (x,z) => deck(x,z) ? 0 : heightAt(x,z);
const position = (x,z) => ({x,z,y:ground(x,z)});
const ahead = (a,d) => position(a.x+d*sin(a.heading), a.z-d*cos(a.heading));

// Split each street into short links, keeping the authored shared junctions.
// A route tree rooted at a destination serves every patrol heading there.
function streetGraph() {
  const vertices = [], byPoint = new Map(), trees = new Map();
  function vertex(x,z) {
    const key = x.toFixed(3)+','+z.toFixed(3);
    if (!byPoint.has(key)) {
      const v = {...position(x,z), i:vertices.length, links:[], lanes:[]};
      vertices.push(v);
      byPoint.set(key,v);
    }
    return byPoint.get(key);
  }
  roads.forEach((road,index) => {
    let a = vertex(...road[0]);
    for (let k=1; k<road.length; k++) {
      const [x,z] = road[k-1], [xx,zz] = road[k];
      const n = Math.ceil(hypot(xx-x,zz-z)/6);
      for (let j=1; j<=n; j++) {
        const b = vertex(x+(xx-x)*j/n, z+(zz-z)*j/n);
        if (a===b) continue;
        for (const [u,v] of [[a,b],[b,a]]) {
          if (!u.links.includes(v)) u.links.push(v);
          if (index<9 && index!==1 && !u.lanes.includes(v)) u.lanes.push(v);
        }
        a = b;
      }
    }
  });
  function nearest(p,accept,radius=Infinity) {
    let found, best=radius*radius;
    for (const v of vertices) {
      const d = (v.x-p.x)**2 + (v.z-p.z)**2;
      if (d<best && (!accept || accept(v))) { best=d; found=v; }
    }
    return found;
  }
  function tree(goal) {
    if (trees.has(goal)) return trees.get(goal);
    const cost = new Float64Array(vertices.length).fill(Infinity);
    const next = [], queue = [goal], queued = new Uint8Array(vertices.length);
    cost[goal.i] = 0;
    for (let j=0; j<queue.length; j++) {
      const u = queue[j];
      queued[u.i]=0;
      for (const v of u.links) {
        const d = cost[u.i]+dist(u,v);
        if (d>=cost[v.i]) continue;
        cost[v.i]=d;
        next[v.i]=u;
        if (!queued[v.i]) { queued[v.i]=1; queue.push(v); }
      }
    }
    if (trees.size>=24) trees.delete(trees.keys().next().value);
    trees.set(goal,next);
    return next;
  }
  function route(from,to) {
    let v=nearest(from);
    const next=tree(nearest(to)), path=[from];
    while (v) { path.push(v); v=next[v.i]; }
    path.push(to);
    return path.map(({x,z})=>({x,z}));
  }
  return {vertices, nearest, tree, route};
}

// Local axes of layout colliders use Three's positive Y rotation.
function overlaps(b,x,y,z,r,h) {
  if (y>=b.y+b.h || y+h<=b.y) return false;
  const dx=x-b.x,dz=z-b.z;
  return abs(dx*b.cos-dz*b.sin)<b.w/2+r && abs(dx*b.sin+dz*b.cos)<b.d/2+r;
}
function free(x,y,z,r,h) {
  for (const b of near(x,z)) if (overlaps(b,x,y,z,r,h)) return false;
  return true;
}
function cameraArm(from,to) {
  const dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z;
  const n=Math.ceil(hypot(dx,dy,dz)/.18);
  for (let i=1;i<=n;i++) {
    const t=i/n, x=from.x+dx*t, y=from.y+dy*t, z=from.z+dz*t;
    if (ground(x,z)>y-.2 || !free(x,y-.2,z,.24,.42)) return (i-1)/n;
  }
  return 1;
}

// Sight rays clear low objects and pass over the tops of walls. Navigation
// probes instead stay on the street and require clearance for the whole car.
function clear(a,b,drive=false) {
  const n=Math.ceil(dist(a,b)/(drive?1.15:.8));
  let prev=a.y;
  for (let i=1;i<=n;i++) {
    const f=i/n, x=a.x+(b.x-a.x)*f,z=a.z+(b.z-a.z)*f;
    const g=heightAt(x,z);
    if (drive) {
      if (g < -4 || abs(prev-g)>.92 || !free(x,g+.25,z,.86,1.12)) return false;
      prev=g;
    } else {
      const y=a.y+(b.y-a.y)*f+1.24;
      if (g>y || !free(x,y,z,.1,.1)) return false;
    }
  }
  return true;
}

function fresh(p) {
  return {...p,speed:0,lean:0,pitch:0,steer:0,airborne:false,vy:0,
    brake:false,boost:0,drift:false,charge:0,skid:0,impact:0,
    slide:0,reverseDelay:0,airTime:0,wallTimer:0,travel:0};
}

export function createDrive() {
  const graph=streetGraph();
  const player=fresh(spawn), cops=[], traffic=[], events=[];
  const drive={player,cops,traffic,events,route:graph.route,cameraArm,step,crime,reset,recover};
  let seed, time, known, sinceSeen, dispatch, marker, nextBlock, decoyWait;
  function random() {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  function reset(value=1) {
    seed=value>>>0;
    time=sinceSeen=dispatch=marker=decoyWait=nextBlock=0;
    known=null;
    Object.assign(player,fresh(spawn));
    Object.assign(drive,{heat:0,seen:false,escape:0,bust:0,arrested:false,hiding:false});
    cops.length=traffic.length=events.length=0;
    makeTraffic();
  }
  function emit(type,extra) { events.push({type,...extra}); }
  function recover() {
    const node=graph.nearest(player,v=>v.y>-4 && free(v.x,v.y+.2,v.z,.7,1.4) &&
      !traffic.some(c=>dist(c,v)<3) && v.links.length);
    const target=node||spawn;
    const forward=target.links?.reduce((a,b)=>
      abs(delta(bearing(target,a)-player.heading)) < abs(delta(bearing(target,b)-player.heading)) ? a : b);
    Object.assign(player,fresh({x:target.x,z:target.z,y:target.y,heading:forward?bearing(target,forward):0}));
  }
  function impact(force) {
    if (force<.16) return;
    if (player.impact<.19) emit('impact',{force});
    player.impact=max(force,player.impact);
    player.boost=player.charge=0;
  }
  // Resolve a disc against oriented buildings in their own coordinate space.
  // Glancing collisions retain tangent speed so riders can skim a wall.
  function walls(p,r,isPlayer=false) {
    const oldX=p.x,oldZ=p.z;
    for (const b of near(p.x,p.z)) {
      if (!overlaps(b,p.x,p.y+.27,p.z,r,1.18)) continue;
      const dx=p.x-b.x,dz=p.z-b.z;
      const u=dx*b.cos-dz*b.sin,v=dx*b.sin+dz*b.cos;
      let nx=u-clamp(u,-b.w/2,b.w/2), nz=v-clamp(v,-b.d/2,b.d/2);
      let len=hypot(nx,nz),push=r-len;
      if (push<=0) continue;
      if (len===0) {
        if (abs(u)-b.w/2 > abs(v)-b.d/2) { nx=u>=0?1:-1; push+=b.w/2-abs(u); }
        else { nz=v>=0?1:-1; push+=b.d/2-abs(v); }
        len=1;
      }
      const x=(nx*b.cos+nz*b.sin)/len,z=(nz*b.cos-nx*b.sin)/len;
      p.x+=x*push; p.z+=z*push;
      const dot=sin(p.heading)*x-cos(p.heading)*z;
      if (p.speed*dot>=0) continue;
      if (isPlayer) {
        if (!p.wallTimer) {
          impact(min(1,abs(dot*p.speed)/16));
          p.speed*=1-.88*dot*dot;
          p.wallTimer=.2;
        }
        if (abs(dot)>.96 && abs(p.steer)<.1) p.speed=0;
      }
    }
    return abs(p.x-oldX)+abs(p.z-oldZ)>.001;
  }
  function ride(dt,input) {
    const p=player, gas=+input.throttle||0, brake=+input.brake||0;
    const steer=clamp(input.steer||0,-1,1);
    p.steer=approach(p.steer,steer,dt*(steer?9:13));
    p.brake=brake>0;
    p.wallTimer=max(0,p.wallTimer-dt);
    p.impact=max(0,p.impact-dt*2.35);
    p.boost=max(0,p.boost-dt);
    const drift=input.drift && p.speed>6 && !p.airborne;
    if (drift && abs(p.steer)>.35) p.charge=min(1,p.charge+dt*1.65);
    if (!input.drift && p.charge>0) {
      if (p.charge>=.92 && p.speed>5) { p.boost=.95; emit('boost'); }
      p.charge=0;
    }
    p.drift=!!drift;
    if (!p.airborne) {
      if (brake) {
        p.boost=0;
        if (p.speed>.01) {
          p.speed=max(0,p.speed-21*brake*dt);
          p.reverseDelay=.16;
        } else if (p.reverseDelay>0) p.reverseDelay-=dt;
        else p.speed=approach(p.speed,-5.5,9*brake*dt);
      } else {
        p.reverseDelay=0;
        const top=p.boost?26:drift?15.7:20.5;
        if (gas || p.boost) {
          const accel=p.boost?22:p.speed<0?19:p.speed>top?9:11.5-.23*p.speed;
          p.speed=approach(p.speed,top,dt*accel*(p.boost?1:gas));
        } else p.speed=approach(p.speed,0,dt*(drift?5:3.7));
      }
    }
    const speed=abs(p.speed);
    // Keep steering while stopped for tight alleys. Slip between the chassis
    // and tyre velocity gives a controllable outward swing on a drift.
    const yaw=p.airborne?.78:drift?2.74:2.66-.055*speed;
    p.heading+=p.steer*yaw*dt*(p.speed<-.4?-1:1);
    p.slide=approach(p.slide,p.steer*(drift?.43:.08)*min(1,speed/10),dt*2.7);
    p.skid=p.airborne?0:max(abs(p.slide)*2,brake*min(1,speed/12));
    p.lean=approach(p.lean,p.steer*min(1,speed/11)*(drift?.69:.51),dt*3.2);
    const direction=p.heading-p.slide;
    const x0=p.x,z0=p.z,y0=p.y;
    p.x+=sin(direction)*p.speed*dt; p.z-=cos(direction)*p.speed*dt;
    walls(p,.41,true);
    let floor=ground(p.x,p.z);
    const moved=hypot(p.x-x0,p.z-z0);
    if (floor>p.y+.39) {
      // Unscalable retaining wall or roof edge without a vertical collider.
      p.x=x0; p.z=z0; floor=ground(x0,z0);
      impact(min(1,speed/18)); p.speed=0;
    }
    if (floor < -4 && p.y<-.9) {
      recover(); emit('splash'); return;
    }
    p.travel+=moved;
    const slope=moved>.001?(floor-y0)/moved:0;
    const launch=!p.airborne && speed>6 && isRamp(x0,z0) && !isRamp(p.x,p.z)
      && p.x>x0 && p.x-x0>moved*.48;
    if (!p.airborne && (launch || floor<y0-.36)) {
      p.airborne=true; p.airTime=0;
      p.vy=launch?clamp(speed*.29,3.6,8):max(0,p.vy);
      emit('jump');
    }
    if (p.airborne) {
      p.airTime+=dt;
      p.vy-=20*dt;
      p.y+=p.vy*dt;
      if (p.y<=floor) {
        p.airborne=false;
        if (p.airTime>.13) emit('land',{duration:p.airTime,force:min(1,abs(p.vy)/14)});
        p.y=floor; p.vy=0;
      }
    } else {
      p.vy=clamp(slope*speed,-10,10);
      p.y=floor;
    }
    const pitch=atan2(p.vy*(p.speed<0?-1:1),max(speed,4));
    p.pitch=approach(p.pitch,clamp(pitch,-.48,.5),dt*2.7);
  }

  // Keep to the right, with a new weighted turn choice at each junction.
  // Choosing destinations on lane centre lines also keeps cars off the pier.
  const laneNodes=graph.vertices.filter(v=>v.lanes.length);
  function setLane(car,a,b) {
    car.from=a; car.to=b;
    const h=bearing(a,b);
    car.aim=position(b.x+cos(h)*1.62,b.z+sin(h)*1.62);
  }
  function makeTraffic() {
    for (let i=0;i<18;i++) {
      const a=i===0?graph.nearest({x:0,z:-83}):laneNodes[Math.floor(random()*laneNodes.length)];
      const b=a.lanes[Math.floor(random()*a.lanes.length)], heading=bearing(a,b);
      const car={...position(a.x+cos(heading)*1.62,a.z+sin(heading)*1.62),heading,
        id:i,kind:i%6,speed:5,cruise:5.2+random()*3.5,pitch:0};
      if (dist(car,spawn)<38 || traffic.some(t=>dist(t,car)<14)) continue;
      setLane(car,a,b);
      traffic.push(car);
    }
  }
  function cruise(c,dt) {
    if (dist(c,c.aim)<1.9) {
      const a=c.to;
      let best=-Infinity,choice=c.from;
      for (const b of a.lanes) {
        if (b===c.from) continue;
        const score=cos(bearing(a,b)-c.heading)+random()*1.7;
        if (score>best) { best=score; choice=b; }
      }
      setLane(c,a,choice);
    }
    const turn=delta(bearing(c,c.aim)-c.heading);
    c.heading+=clamp(turn,-dt*2.7,dt*2.7);
    function aheadOfCar(v) {
      const x=v.x-c.x,z=v.z-c.z, gap=x*sin(c.heading)-z*cos(c.heading);
      return gap>0 && gap<6 && abs(x*cos(c.heading)+z*sin(c.heading))<1.38 && abs(c.y-v.y)<2;
    }
    const blocked=aheadOfCar(player) || cops.some(aheadOfCar) ||
      traffic.some(t=>t!==c && aheadOfCar(t) && (t.id<c.id || cos(t.heading-c.heading)>.4));
    const target=blocked?0:c.cruise*max(0,cos(turn));
    c.speed=approach(c.speed,target,dt*(target<c.speed?12:4));
    if (abs(turn)>1.3) c.speed=0;
    motor(c,dt);
  }
  function motor(c,dt) {
    const x=c.x,z=c.z,y=c.y;
    c.x+=sin(c.heading)*c.speed*dt;
    c.z-=cos(c.heading)*c.speed*dt;
    const hit=walls(c,.91);
    const floor=heightAt(c.x,c.z);
    if (floor < -4 || abs(floor-y)>.62) {
      c.x=x; c.z=z; c.speed=0;
      return true;
    }
    c.y=floor;
    if (c.speed>.1) c.pitch=approach(c.pitch,clamp(atan2(c.y-y,c.speed*dt),-.45,.45),dt*2.8);
    const right=heightAt(c.x+cos(c.heading)*.72,c.z+sin(c.heading)*.72);
    const left=heightAt(c.x-cos(c.heading)*.72,c.z-sin(c.heading)*.72);
    c.roll=approach(c.roll||0,clamp(atan2(right-left,1.44),-.41,.41),dt*2.8);
    return hit;
  }

  // A tail car, a rolling blockade and a flank unit answer the first call.
  // Reinforcements arrive by road. Existing units never warp to the player.
  function crime(heat=1) {
    if (drive.arrested) return;
    drive.heat=min(5,drive.heat+heat);
    drive.seen=true; drive.escape=sinceSeen=0;
    known={...player};
    const count=2+drive.heat;
    while (cops.length<count) {
      const id=cops.length, side=id>=2 && random()<.5?1:-1;
      const direction=player.heading+(id===0?PI:id===1?0:side*(1.15+random()));
      const radius=id===0?26+random()*7:id===1?44+random()*6:44+random()*24;
      const at=graph.nearest(ahead({...player,heading:direction},radius),
        v=>v.x<=8 && dist(v,player)>(id===0?21:id===1?34:41) &&
          (id<2 || cos(bearing(player,v)-player.heading)<.8) &&
          free(v.x,v.y+.2,v.z,1.05,1.2) && !cops.some(c=>dist(c,v)<14) && !traffic.some(c=>dist(c,v)<4));
      if (!at) break;
      const c={id,x:at.x,y:at.y,z:at.z,heading:bearing(at,player),speed:id===0?16:9,pitch:0,
        mode:'chase',echoId:null,lure:0,rethink:0,stuck:0,contact:0,lock:0,visible:false,search:null};
      cops.push(c);
      if (id===1) setBlock(c);
    }
    dispatch=time+1.05;
  }
  function setBlock(c) {
    const site=graph.nearest(ahead(known,31+random()*6),v=>v.x<=8 && v.links.length &&
      free(v.x,v.y+.15,v.z,1.42,1.2) && dist(v,known)>23);
    if (!site || dist(site,c)>34 || cos(bearing(known,site)-known.heading)<.85) return;
    c.block=site;
    c.blockHeading=known.heading+(random()<.5?1:-1)*PI/2;
    c.lock=time+4.4;
    c.mode='block';
    c.rethink=0;
    nextBlock=time+6.5;
    emit('block',{x:site.x,z:site.z});
  }
  function assignDecoy(echoes) {
    if (time<decoyWait || !echoes.length) return;
    const busy=cops.filter(c=>c.lure>0);
    if (busy.length>=Math.ceil(cops.length/2)) return;
    // Patrolling units favour nearby moving riders over parked decoys.
    let best=Infinity,unit,echo;
    for (const e of echoes) {
      if (busy.some(c=>c.echoId===e.id)) continue;
      for (const c of cops) {
        if (c.lure || c.mode==='block' || (dist(c,player)<6 && dist(c,e)>6)) continue;
        const d=dist(e,c);
        if (d>39 || abs(c.y-e.y)>6 || !clear(c,e)) continue;
        const score=d+(abs(e.speed)<1?5:0);
        if (score<best) { best=score; unit=c; echo=e; }
      }
    }
    if (unit) {
      unit.lure=3.8+random()*1.2;
      unit.echoId=echo.id;
      unit.decoy={...echo};
      unit.rethink=0; decoyWait=time+2.6;
      emit('decoy',{id:echo.id});
    }
  }
  function observe(echoes) {
    assignDecoy(echoes);
    const hiding=sites.hides.some(h=>dist(h,player)<4) && abs(player.speed)<4;
    let seen=false;
    for (const c of cops) {
      const d=dist(c,player);
      c.visible=!c.lure && d<(hiding?3.5:44+drive.heat*3) &&
        (d<14 || cos(bearing(c,player)-c.heading)>-.56 || c.mode==='block') && clear(c,player);
      if (c.visible) seen=true;
    }
    drive.seen=seen;
    drive.hiding=hiding;
    if (seen) {
      known={...player}; sinceSeen=0;
      if (time>nextBlock && player.speed>11) {
        const unit=cops.find(c=>!c.lure && dist(c,player)>24 && cos(bearing(player,c)-player.heading)>.7);
        if (unit) setBlock(unit);
      }
    }
  }
  function target(c,echoes) {
    if (c.lure) {
      c.mode='decoy';
      const echo=echoes.find(e=>e.id===c.echoId);
      if (echo) c.decoy={...echo};
      return c.decoy;
    }
    if (c.lock>time && (drive.seen || sinceSeen<1.6) &&
      (dist(c.block,known)<9 || cos(bearing(known,c.block)-known.heading)>-.45)) {
      c.mode='block';
      return c.block;
    }
    c.lock=0;
    if (!drive.seen && (sinceSeen>.6 || drive.hiding)) {
      c.mode='search';
      if (!c.search || dist(c.search,c)<4) {
        const seek=ahead({...known,heading:known.heading+(random()-.5)*4},15+random()*22);
        c.search=graph.nearest(seek,v=>v.x<=8 && v.lanes.length>0);
      }
      return c.search;
    }
    c.search=null;
    const d=dist(c,known);
    const flank=c.id>=2 && d>12;
    c.mode=flank?'intercept':'chase';
    if (d<3.6 || abs(known.speed)<2) return known;
    const lead=clamp(d/30,.1,flank?1.6:.49);
    const p=ahead(known,known.speed*lead);
    if (!flank && !clear(known,p,true)) return known;
    return p;
  }
  function plan(c,goal) {
    if (dist(c,goal)<37 && clear(c,goal,true)) return goal;
    // A rider flush against masonry is a valid target even though the last
    // metre of the sight line doesn't have clearance for a whole car.
    if (c.visible && c.mode==='chase' && dist(c,known)<14) return known;
    const nearest=graph.nearest(c,v=>clear(c,v,true),14) || graph.nearest(c);
    const last=graph.nearest(goal);
    const tree=graph.tree(last);
    let next=nearest;
    for (let i=0;i<4;i++) {
      const n=tree[next.i];
      if (!n || dist(c,n)>14 || !clear(c,n,true)) break;
      next=n;
    }
    if (dist(c,next)<1.2 && tree[next.i]) return tree[next.i];
    return next;
  }
  function avoidTraffic(c) {
    const sx=sin(c.heading),sz=-cos(c.heading);
    for (const t of traffic) {
      const dx=t.x-c.x,dz=t.z-c.z;
      const forward=dx*sx+dz*sz,lateral=dz*sx-dx*sz;
      if (forward<0 || forward>11 || abs(lateral)>1.93 || abs(c.y-t.y)>3) continue;
      const side=lateral>0?-1:1;
      for (const sign of [side,-side]) {
        const lane=position(t.x-2.45*sign*sz,t.z+2.45*sign*sx);
        if (clear(c,lane,true)) return lane;
      }
    }
    return null;
  }
  function pursue(c,dt,echoes) {
    c.lure=max(0,c.lure-dt);
    if (!c.lure) c.echoId=null;
    c.rethink-=dt;
    if (c.rethink<=0 || dist(c,c.aim)<.85) {
      const goal=target(c,echoes);
      c.aim=(c.mode!=='block' && dist(c,goal)>7 && avoidTraffic(c)) || plan(c,goal);
      c.rethink=.105+random()*.06;
    }
    const block=c.mode==='block', range=block?dist(c,c.block):dist(c,player);
    const parking=block&&range<2.8;
    const turn=delta((parking?c.blockHeading:bearing(c,c.aim))-c.heading);
    const top=c.mode==='search'?13:22.3+drive.heat*.9;
    let desired=parking?0:top*clamp(1.13-abs(turn)*.7,0,1);
    if (block) desired=min(desired,range*1.7);
    if (c.mode==='chase' && range<4 && abs(player.speed)<3) desired=min(desired,4.2);
    if (abs(turn)>1.65) c.speed=min(c.speed,4);
    c.speed=approach(c.speed,desired,dt*(desired<c.speed?29:13));
    const yaw=dt*(4.8-c.speed*.095);
    c.heading+=clamp(turn,-yaw,yaw);
    const hit=motor(c,dt);
    c.stuck=hit?c.stuck+dt:0;
    if (c.stuck>.28) {
      c.speed=0;
      c.aim=graph.nearest(c,v=>dist(c,v)>3 && clear(c,v,true),13) || graph.nearest(c);
      c.rethink=.55; c.stuck=0;
    }
  }

  // Capsule-shaped cars have rounded corners, so a skim is survivable.
  // Sustained contact drags a rider down even with the throttle pinned.
  function contact(c,police,dt) {
    c.contact=max(0,(c.contact||0)-dt);
    const p=player;
    if (abs(c.y-p.y)>1.38 || dist(c,p)>5.5) {
      if (c.near) emit('near');
      c.near=false;
      return 0;
    }
    const sx=sin(c.heading),sz=-cos(c.heading);
    const along=clamp((p.x-c.x)*sx+(p.z-c.z)*sz,-.98,.98);
    const x=p.x-c.x-along*sx,z=p.z-c.z-along*sz;
    const d=hypot(x,z)||.001, nx=x/d,nz=z/d;
    const touch=police?1.31:1.23;
    if (d>=touch) {
      if (!c.contact && d<2.1 && p.speed>13) c.near=true;
      return 0;
    }
    c.near=false;
    const hostile=police && !c.lure;
    const approachSpeed=max(0,(sx*nx+sz*nz)*c.speed-(nx*sin(p.heading)-nz*cos(p.heading))*p.speed);
    p.x+=nx*(touch-d); p.z+=nz*(touch-d);
    walls(p,.41,true);
    if (!c.contact) {
      impact(min(1,(approachSpeed+3)/21));
      p.speed*=1-clamp(approachSpeed*.036,.18,.81);
      c.speed*=.46;
      if (hostile) drive.bust+=.115;
      c.contact=.58;
    }
    if (hostile) {
      p.speed=approach(p.speed,0,dt*17);
      return 1;
    }
    return 0;
  }
  function separate(a,b) {
    const dx=a.x-b.x,dz=a.z-b.z,d=hypot(dx,dz);
    if (d>=3.55 || d<.001 || abs(a.y-b.y)>1.5) return;
    const r=1.69+.96*(abs(dx*sin(a.heading)-dz*cos(a.heading))+abs(dx*sin(b.heading)-dz*cos(b.heading)))/d;
    if (d>=r) return;
    const push=(r-d)/d;
    a.x+=dx*push; a.z+=dz*push;
    a.speed*=.93;
    walls(a,.91);
  }
  function chase(dt,echoes) {
    if (time>=marker) {
      marker=time+.085;
      observe(echoes);
    }
    if (!drive.seen && time>dispatch) {
      sinceSeen+=dt;
      drive.escape+=dt*(drive.hiding?2.45:1)/(5.25+drive.heat*.85);
    } else drive.escape=max(0,drive.escape-dt*.72);
    let pressure=0;
    for (let i=0;i<cops.length;i++) {
      const c=cops[i];
      pursue(c,dt,echoes);
      for (let j=0;j<i;j++) separate(c,cops[j]);
      for (const t of traffic) separate(c,t);
      const hit=contact(c,true,dt);
      const d=dist(c,player);
      if (hit) pressure+=.91;
      else if (c.visible && !c.lure && d<4.6 && abs(c.y-player.y)<1.9)
        pressure+=clamp((4.6-d)*.27,0,.62)*(abs(player.speed)<8?1:.56);
    }
    drive.bust=clamp(drive.bust+dt*(pressure?min(1.05,pressure):-.4),0,1);
    if (drive.bust>=1) {
      drive.arrested=true;
      emit('arrest');
    } else if (drive.escape>=1) {
      drive.heat=0; drive.bust=0; drive.escape=1; drive.seen=false;
      cops.length=0;
      emit('lost');
    }
  }
  function step(dt,input={},echoes=[]) {
    const n=Math.ceil(dt*90);
    for (let i=0;i<n&&!drive.arrested;i++) {
      const tick=dt/n;
      time+=tick;
      ride(tick,input);
      for (const car of traffic) { cruise(car,tick); contact(car,false,tick); }
      if (drive.heat) chase(tick,echoes);
    }
  }
  reset();
  return drive;
}
