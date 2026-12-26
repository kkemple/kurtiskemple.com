// @ts-nocheck
import { clamp, rand, pick, sin, cos, pi } from "./math"
import { places } from "./places"

export function makeEncounter(type){
 let dir=pick([1,-1]),r=Math.random(),dur=rand(8,14),x=rand(190,422),y=rand(72,120)
 switch(type){
  case 'sidewalk':dur=rand(12.7,15.1);break
  case 'walker':dur=rand(13.8,16.2);y=rand(288,299);break
  case 'cat':dur=rand(20,25);y=rand(282,296);break
  case 'fox':dur=rand(9.5,12);break
  case 'duck':dur=rand(15,22);y=rand(208,227);break
  case 'butterfly':dur=rand(8,13);y=rand(219,265);break
  case 'taxi':dur=rand(7.2,10.4);break
  case 'ferry':dur=rand(36,48);break
  case 'cycle':dur=rand(7.7,11.3);break
  case 'balloon':dur=rand(12,17);x=dir>0?rand(226,228):rand(415,428);break
  case 'boat':dur=rand(21,28);y=rand(212,226);break
  case 'gull':dur=rand(6,11);break
  case 'dolphin':dur=rand(1.5,2.4);x=rand(118,240);y=rand(215,238);break
  case 'bat':dur=rand(4,7);y=rand(124,184);break
  case 'lantern':dur=rand(12,19);x=rand(120,310);break
  case 'meteor':dur=rand(1.5,2.6);x=rand(97,215);y=rand(53,102);dir=-1;break
  case 'swallow':dur=rand(5.8,8);y=rand(68,121);break
 }
 return {type,x,y,r,dir,dur,phase:rand(0,6.28),pause:rand(.29,.57),age:0}
}
// Measure in metres on the road or trail. The feet, wheels and paws use
// the same projection at a given contact point. Camera height and horizon
// are calibrated separately for the hillside, level crossing and lake path.
export const crossingPlane={horizon:201,eye:1.9}
// The grade changes where the hill levels into the foreground. Anchor
// the far end to the figures on the ridge and the near end to the
// shop doorway, parked bicycle wheels and vending machine. Both the
// crossing and sidewalk use these pixels per metre at ground contact.
export function streetUnit(y){
 const ramp=clamp(y-284,0,22)
 return 1.26*(y-251)-(.88/44)*ramp*ramp-.88*Math.max(0,y-306)
}
export const trailPlane={horizon:190,eye:2.6},lakePlane={horizon:184,eye:1.86}
export const groundRoutes=new WeakMap()
export function traceRoute(e){
 const {type,city,r,y}=e
 let left,right,feet,metres,plane
 const lane=r*2-1
 if(type==='fox'){
   plane=trailPlane;metres=.54;left=40;right=505
   // Follow the fork in the trail behind the flowers and the boulder.
   feet=x=>318.4-.00051*(x-221)**2+.0000005*(x-221)**3+lane*1.9
 }else if(type==='duck'){
   plane=lakePlane;metres=.335;left=149;right=529
   // Some swims stay near the far bank. Others arch out towards the reeds.
   const arc=r<.42?7:26
   feet=x=>207+(y-208)*.53+arc*(1-((x-333)/194)**2)+lane*(x-333)*.026
 }else if(city){
   plane=crossingPlane
   if(type==='walker'){
     // Step onto one of the two painted zebra crossings.
     const near=r>.80
     metres=2.03;left=near?-51:-28;right=640-left
     feet=x=>near?338+(y-293)*.64+.012*(x-320)*lane:
       261+4.4*Math.exp(-(((x-412)/110)**2))+1.1*lane+(x-320)*.002
   }else{
     const cab=type==='taxi'
     metres=cab?1.62:1.59
     left=cab?-152:-61;right=640-left
     const level=(e.dir===1?286:311)+(cab?0:4)+6*lane
     feet=x=>level+.018*lane*(x-320)
   }
 }else{
   const rider=type==='cycle',cat=type==='cat'
   metres=rider?1.57:cat?.418:1.69
   left=rider?-73:cat?-29:-48;right=640-left
   const level=(rider?292:cat?281:280)+(rider?7:14)*r
   const bend=22-10*r
   feet=x=>{
     const k=clamp((x-320)/320,-1,1)
     const edge=clamp((-k-.42)/.58,0,1)
     const shoulder=edge*edge*(3-2*edge)
     if(rider)return level+3+33*k*k-11*k+6*shoulder
     return level+bend*k*k-8*k+11*shoulder-6*(1-k*k)**2
   }
 }
 // Integrate projected distance at small intervals. This lets a near
 // subject cross more screen pixels per step while keeping a steady gait.
 const unit=plane?x=>(feet(x)-plane.horizon)/plane.eye:x=>streetUnit(feet(x))
 const segments=96,step=(right-left)/segments,dist=[0]
 let length=0
 for(let i=0;i<segments;i++){
   length+=step/unit(left+(i+.5)*step)
   dist.push(length)
 }
 return {left,step,feet,metres,unit,dist,length}
}
export function onGround(e,progress){
 let path=groundRoutes.get(e)
 if(!path){path=traceRoute(e);groundRoutes.set(e,path)}
 const {left,step,feet,unit,dist,length,metres}=path
 const d=(e.dir>0?progress:1-progress)*length
 let lo=0,hi=dist.length-1
 while(hi-lo>1){
   const mid=(lo+hi)>>1
   if(dist[mid]<d)lo=mid
   else hi=mid
 }
 const x=left+(lo+(d-dist[lo])/(dist[hi]-dist[lo]))*step
 return {x,y:feet(x),size:metres*unit(x),travel:length*progress/metres}
}

export function gaitProgress(e,u){
 const ramp=.024,delay=e.type==='cat'?.13:.10,hold=clamp(u-e.pause,0,delay)
 const ease=q=>.5*ramp*(1-clamp(q/ramp,0,1))**2
 const distance=u-hold-ease(e.pause-u)-.5*ramp+ease(u-e.pause-delay)
 return clamp(distance/(1-delay-ramp),0,1)
}
export function groundPosition(e,u,t){
 const {type}=e
 const paws=type==='fox'||type==='cat'
 const progress=paws?gaitProgress(e,u):u
 let {x,y,size,travel}=onGround(e,progress)
 const rest=paws&&u>=e.pause&&u<e.pause+(type==='cat'?.13:.10)
 if(paws)travel-=onGround(e,gaitProgress(e,e.pause)).travel
 let alpha=1,cy=y-size*.48
 if(type==='duck'){
   y+=.48*Math.sin(t*2.32)
   // The duck moves into view from the shaded edges of the lake.
   alpha=clamp(Math.min(u,1-u)*10,0,1)
   cy=y-size*.41;size/=15.1
 }else if(type==='fox'){
   alpha=clamp(Math.min(u,1-u)*28,0,1)
 }
 return {x,y,size,travel,rest,alpha,cy,t,u}
}


// Street roof silhouettes in world pixels, measured at the sunlit edges.
// The shutter, the balloon and its string all use the same roofline.
export const eaves=[
 {x:398,top:[201,200,199,199,198,198,197,197,196,196,195,195,194,194,193,193,192,192,191,191,190,188,188,188,187,187,186,186,185,185,184,184,183,183,183,182,182,181,181,181,180,180,179,179,178,178,177,177,177,176]},
 {x:215,top:[205,206,206,207,208,208,208,209,209,210,210,211,212,212,213,213,217,217,218,218,219,219,219,220,220]}
]
export function roofAt(e,x){
 const {x:base,top}=eaves[+(e.dir>0)]
 return top[clamp(Math.floor(x)-base,0,top.length-1)]
}
export function position(e,age=e.age){
 const {type,dur,x,y,dir,r,phase}=e,u=age/dur,t=age+phase
 if(u<=0||u>=1)return null
 if(e.depth)return depthRoute(e,u,t)
 if(type==='boat'||type==='ferry')return sailPosition(e,u,t)
 if(type in groundRows||type==='taxi'||type==='duck')return groundPosition(e,u,t)
 const move=(a,b,v=u)=>a+(b-a)*(dir===1?v:1-v)
 let X=x,Y=y,height=0,size=1,alpha=Math.min(1,u*12,(1-u)*12)
 switch(type){
  case 'balloon':{
    const start=roofAt(e,x)+20
    // The first part of the rise is sheltered by the roofs. Catch
    // the crosswind gradually once the balloon clears the tiles.
    const q=clamp((u-.13)/.22,0,1),wind=q*q*(3-2*q)
    const drift=dir*((u-.13)*(105+44*r)+7*sin(u*pi*3+phase))
    X=x+wind*drift+(1.2+3.8*wind)*sin(t*1.18)
    Y=start-(start+66)*u+2*sin(t*1.45)
    size=(.87+.26*sin(phase)**2)*(1+.19*sin(u*pi))
    alpha=1;break
  }
  case 'lantern':
    X=x+sin(t*.82)*10+dir*u*46;Y=248-u*276;size=.92;break
  case 'dolphin':
   // The jump, water spray and the dolphin share the same distance.
   size=(y-170)*.0112
   X=x+dir*(u-.5)*99*size;Y=y+(15-Math.sin(u*Math.PI)*46)*size;break
  case 'butterfly':
   X=move(-12,652)+Math.cos(t*1.5)*11
   Y=263+(y-242)*.39+Math.sin(t*1.7)*9+3*Math.sin(t*4)
   size=.43+.18*r+.19*Math.sin(u*Math.PI);height=2;break
  case 'gull':case 'bat':case 'swallow':{
   // A shallow approach and bank, independent of the wing stroke.
   const gull=type==='gull',swallow=type==='swallow'
   const approach=sin(phase)>0?u:1-u
   const near=r<.46?approach**1.5*1.62:.5-.5*cos(u*2*pi+.64*(r-.5))
   size=(gull?.56:swallow?.39:.48)+r*.15+near*(gull?.47:swallow?.34:.41)
   const drift=r<.46?(sin(phase)>0?u/(1.78-.78*u):1.78*u/(1+.78*u)):u-.22*sin(2*pi*u)/(2*pi)
   X=move(-32,672,drift)
   Y=y+(gull?14*sin(t*.85)+3*sin(t*2.1):14*sin(t*1.55)+5*sin(t*3))*size
   break
  }
  case 'meteor':X=x+90-u*170;Y=y+u*93;break
 }
 return {x:X,y:Y,cy:Y-height*size,size,alpha,t,u}
}
// Street has independent sidewalk and road traffic. In other scenes
// people, vehicles and animals still take turns.
export const pauseFactor=.90
export const interval=(start,end)=>pauseFactor*rand(start,end)
export const solo=new Set(['sidewalk','walker','cycle','cat','fox','duck','butterfly','swallow','gull','dolphin','bat','taxi'])
// Let the same subject take different routes on successive visits.
export function chooseRoute(event,index,journeys){
 const type=event.type
 event.city=index===4
 if(type!=='sidewalk'&&type!=='cat'&&type!=='fox')return event
 const count=journeys[type]||0
 journeys[type]=count+1
 event.depth=type==='sidewalk'||count%2===0
 if(type==='fox'){
   // A short visit can start at either end of the path or in the meadow.
   // Alternate routes and keep the side entrances balanced in a session.
   if(!count){
     journeys.sideFirst=Math.random()<.5
     journeys.foxDir=pick([-1,1])
   }
   if(journeys.sideFirst)event.depth=!event.depth
   if(!event.depth){
     event.dir=journeys.foxDir
     journeys.foxDir*=-1
   }
 }
 if(event.depth){
   const pass=type==='sidewalk'?count:Math.floor(count/2)
   const inbound=type==='sidewalk'?index===0:type==='fox'
   event.toward=pass%2===0?inbound:!inbound
   event.side=type==='fox'?1:pick([-1,1])
   if(type==='sidewalk'&&event.city)event.dur*=1.07
   if(type==='cat')event.dur=rand(13.2,16.3)
   if(type==='fox'){
     event.dur=rand(9.8,11.5)
     event.pause=rand(.40,.48)
   }
 }
 return event
}
// Reserve space along overlapping street routes before the next arrival.
// Only a pending subject can change direction or wait offscreen.
export function streetConflict(a,b){
 if(a.type==='swallow'||b.type==='swallow')return false
 const halfWidth=(e,p)=>p.size*(e.type==='cycle'?.55:e.type==='cat'?(e.depth?.34:.82):e.depth?.19:.31)
 const end=Math.min(a.dur-a.age,b.dur-b.age)
 for(let t=Math.max(-a.age,-b.age,0);t<end;t+=.1){
   const p=position(a,a.age+t),q=position(b,b.age+t)
   if(!p||!q||p.alpha<.1||q.alpha<.1)continue
   if(Math.abs(p.x-q.x)<halfWidth(a,p)+halfWidth(b,q)+6)return true
 }
 return false
}
export function streetArrival(event,other){
 const key=event.depth?'side':'dir'
 const alternate={...event,[key]:-event[key]}
 while(streetConflict(event,other)){
   alternate.age=event.age
   if(!streetConflict(alternate,other))return alternate
   event.age-=.8
 }
 return event
}
export class Habitat{
 constructor(index){
   this.index=index;this.time=0;this.variation=rand(0,50)
   const first=['sidewalk','fox','gull','bat','sidewalk'][index]
   this.journeys={}
   this.tracks=places[index].sightings.map(([type],i)=>{
     // A waiting slot is replaced at dispatch. Count only routes actually taken.
     const event=chooseRoute(makeEncounter(type),index,type===first?this.journeys:{})
     if(solo.has(type))event.age=-Infinity
     else if(type==='boat')event.age=event.dur*(event.dir>0?rand(.30,.44):rand(.56,.70))
     else if(type==='meteor')event.age=event.dur*rand(.1,.35)
     else if(type==='ferry')event.age=event.dur*rand(.34,.53)
     else event.age=-interval(2,6)*i
     return event
   })
   this.roster=this.tracks.map((e,i)=>solo.has(e.type)?i:-1).filter(i=>i>=0)
   this.active=this.tracks.findIndex(e=>e.type===first)
   this.queue=this.roster.filter(i=>i!==this.active)
   const e=this.tracks[this.active]
   e.age=index===2||index===3?-interval(6,13):e.dur*(index===0?rand(.315,.41):index===4?rand(.44,.50):rand(.382,.403))
   if(index===1&&!e.depth)e.age=e.dur*.04
   if(index===0){
     this.crossing=this.tracks.findIndex(t=>t.type==='walker')
     this.road=this.crossing
     this.queue=this.queue.filter(i=>i!==this.crossing)
     const walker=this.tracks[this.crossing]
     walker.dir=e.side
     walker.age=-rand(1.8,3.6)
   }
 }
 streetStep(dt){
   const pavement=this.tracks[this.active],road=this.tracks[this.road]
   pavement.age+=dt
   road.age+=dt
   if(pavement.age>=pavement.dur){
     const e=chooseRoute(makeEncounter('sidewalk'),0,this.journeys)
     e.age=-rand(2.6,6.7)
     this.tracks[this.active]=streetArrival(e,road)
   }
   if(road.age>=road.dur){
     road.age=-Infinity
     let next=this.crossing
     if(this.road===this.crossing){
       // A different passing subject between crossings keeps the quieter
       // encounters in rotation without holding up the next sidewalk walk.
       if(!this.queue.length)this.queue=this.roster.filter(i=>i!==this.active&&i!==this.crossing)
       next=pick(this.queue)
       this.queue.splice(this.queue.indexOf(next),1)
     }
     const e=chooseRoute(makeEncounter(this.tracks[next].type),0,this.journeys)
     e.age=-rand(1.8,5.3)
     this.tracks[next]=streetArrival(e,this.tracks[this.active])
     this.road=next
   }
 }
 step(dt){
   this.time+=dt
   if(this.index===0)this.streetStep(dt)
   const active=this.active
   for(const [i,e] of this.tracks.entries()){
     if(solo.has(e.type)&&(this.index===0||i!==active))continue
     e.age+=dt
     if(e.age<e.dur)continue
     if(i!==active){
       this.tracks[i]={...makeEncounter(e.type),city:this.index===4,age:-interval(3,i===0?9:15)}
       continue
     }
     e.age=-Infinity
     if(!this.queue.length)this.queue=this.roster.slice()
     let next
     if(this.index===1&&this.journeys.fox===1&&this.queue.length===1){
       // Show the second fox route after one lake encounter. The other
       // animal keeps its place in the queue for the next turn.
       next=this.tracks.findIndex(t=>t.type==='fox')
     }else{
       next=pick(this.queue)
       if(next===i&&this.queue.length>1)next=pick(this.queue.filter(j=>j!==i))
       this.queue.splice(this.queue.indexOf(next),1)
     }
     this.active=next
     const event=chooseRoute(makeEncounter(this.tracks[next].type),this.index,this.journeys)
     // A pass on the near zebra crossing covers less ground.
     if(event.city&&event.type==='walker'&&event.r>.8)event.dur*=.65
     event.age=-interval(5.5,12)
     this.tracks[next]=event
   }
 }
 visible(crop){
   return this.tracks.map((e,i)=>{
     let p=position(e)
     if(!p||p.alpha<.35)return false
     if(e.type==='balloon'&&p.y>=roofAt(e,p.x))return false
     if(e.type==='fox'&&(e.depth?p.x<144:p.x<73||p.x>466))return false
     if((e.type==='boat'||e.type==='ferry')&&!clearOfLand(e.type,p))return false
     const x=(p.x-crop.x)/crop.width,y=(p.cy-crop.y)/crop.height
     return x>.025&&x<.975&&y>.035&&y<.965
   })
 }
}
export const groundRows={walker:0,cat:2,fox:3,cycle:4}
// Coordinates are surveyed at the feet. The first point of each path is
// at the far end of the sidewalk. The last takes the figure past the lens.
export const pavements=[
 [
  [[261,260],[220,264],[186,269],[151,277],[112,287],[78,302],[49,310],[12,321],[-54,340]],
  [[352,260],[387,263],[435,270],[475,276],[513,282],[548,288],[601,295],[648,301],[696,309]]
 ],
 [
  [[374,220],[355,225],[330,235],[308,246],[287,258],[258,270],[203,287],[120,316],[-75,383]],
  [[457,216],[475,223],[498,232],[523,244],[551,255],[579,268],[605,280],[654,303],[717,335]]
 ]
]
export function alongPoints(points,v){
 const first=points[0][0],last=points.at(-1)[0]
 const x=first+(last-first)*v
 for(let i=1;i<points.length;i++){
   const [x1,y1]=points[i], [x0,y0]=points[i-1]
   if((x-x1)*(last-first)<=0){
     const f=clamp((x-x0)/(x1-x0),0,1)
     return {x,y:y0+f*(y1-y0)}
   }
 }
 return {x:last,y:points.at(-1)[1]}
}
export function depthRoute(e,u,t){
 const {type,city,toward,side}=e
 const fox=type==='fox',cat=type==='cat',animal=fox||cat
 const pathTime=animal?gaitProgress(e,u):u
 const q=toward?pathTime:1-pathTime
 const rest=animal&&u>=e.pause&&u<e.pause+(cat?.13:.1)
 // The same step covers more pixels close to the camera.
 let x,y,size
 if(fox){
   // Round the sunlit edge of the tree root, pause in the illuminated
   // meadow, then turn down the slope and cross the near trail.
   x=86+(262+27*e.r)*(1-(1-q)**1.52)
   y=249+48*q+44*q*q+84*q**5
   size=(y-trailPlane.horizon)*.62/2.29
 }else{
   const ratio=city?(side<0?3.65:3.2):2.8
   const a=q/(ratio*(1-q)+q)
   const point=alongPoints(pavements[+city][side<0?0:1],a)
   x=point.x
   y=point.y+(e.r-.5)*2
   size=city?(y-crossingPlane.horizon)*2.015/crossingPlane.eye:streetUnit(y)*(cat?.418:1.72)
 }
 const stride=cat?.66:fox?1.04:city?1.27:1.39
 const length=cat?11.2:fox?6.8:city?17.5:15.6
 const travel=(pathTime-(animal?gaitProgress(e,e.pause):0))*length/stride
 return {x,y,cy:y-size*.48,size,rest,travel,t,u,alpha:fox?1:clamp(q*16,0,1)}
}
// The two boats on the coast sail behind the same headland. This contour
// follows the crest of the rocks, not the edge of a rectangular water area.
export const capeEdge=[
 [0,293],[228,266],[263,245],[264,203],[265,201],[269,199.7],[273,199.7],[277,203.5],[280,203.5],
 [283,198.5],[286,194],[289,194],[290,191.5],[296,189.5],[300,189.5],[302,191],
 [305,191.4],[309,199],[312,199],[315,194],[319,188],[325,185.6],[330,187.4],
 [332,185.5],[335,178],[340,174.6],[342,174.6],[346,170],[349,170],[349,168],
 [346,167],[347,163],[351,159.3],[356,158.1],[360,160],[364,159],[362,154],
 [366,149],[372,145],[379,143.3],[387,145.7],[393,141],[404,139],[442,139]
]
export const hillEdge=[
 [0,358],[117,342],[183,329],[239,323],[287,318],[314,313],[320,310],
 [329,311],[348,306],[362,308],[381,302],[403,298],[413,295],[431,292],
 [443,291],[458,288],[472,284],[492,280],[514,275],[533,270],[563,266]
]
export function clearOfLand(type,p){
 const night=type==='ferry',edge=night?hillEdge:capeEdge
 if(night&&[361,409,463,524].some(x=>Math.abs(p.x-x)<5))return false
 for(let i=1;i<edge.length;i++){
   const [x,y]=edge[i],prev=edge[i-1]
   if(p.x<=x){
     const a=clamp((p.x-prev[0])/(x-prev[0]),0,1)
     return p.cy<prev[1]+(y-prev[1])*a
   }
 }
 return false
}
export function sailPosition(e,u,t){
 // The keel moves offshore in depth as the boat rounds the point.
 const v=e.dir===1?u:1-u
 if(e.type==='ferry'){
   const x=-54+612*v
   const size=1.1-.12*v
   const y=296-5*v+.42*sin(t*2.1)
   return {x,y,size,cy:y-6*size,alpha:1,t,u}
 }
 const next=1.84*v/(1+.84*v),x=-60+462*next
 const line=(1-next)*(e.y+6)+next*(178+4*e.r)
 const size=(line-170)/48
 const y=line+.71*sin(t*2.07)*size
 return {x,y,cy:y-19*size,size,alpha:1,t,u}
}
