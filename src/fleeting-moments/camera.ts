// @ts-nocheck
import { W, H, clamp, rand, sin, cos, pi, wrap } from "./math"
import { places, settings, exposure } from "./places"
import { box, sprite, glow, wave, path } from "./draw"
import {
  position, groundRoutes, solo, groundRows, eaves,
  capeEdge, hillEdge,
} from "./habitat"
import { LivingWorld, atmosphere } from "./living"

export function frame(w,h,place,zoom,cx,cy){
  const scale=Math.max(w/W,h/H)*zoom*1.028
  const width=w/scale,height=h/scale
  return {x:clamp(cx-width/2,0,W-width),y:clamp(cy-height/2,0,H-height),width,height,scale}
}
export function paintEncounter(g,e,p){
 const {type,dir,r}=e,{x,y,alpha,size,t}=p
 g.save();g.globalAlpha*=alpha
 g.translate(Math.round(x),Math.round(y));g.scale(dir*size,size)
 if(type==='lantern'){
   glow(g,0,0,22,'255,103,20');sprite(g,type,-5,-5)
 }else if(type==='meteor'){
   g.scale(-1,1)
   glow(g,0,0,11,'130,213,255')
   for(let j=0;j<62;j++){
    const l=Math.round(j*.55)
    box(g,'rgba(197,239,255,'+(1-j/62)+')',j,-l,1,j<25?2:1)
    if(j%6===0)box(g,'#d2f6ffaf',j,-l+Math.sin(j+t*4)*3)
   }
   box(g,'#ffffff',-3,0,7,1);box(g,'#ffffff',0,-3,1,7);box(g,'#ffffff',-1,-1,3,3)
 }
 g.restore()
}
// The left sidewalk recedes another block beyond the red umbrella. Draw
// the extension and its smaller passerby into the same grid as the street.
export function farPavement(g){
 const bands=[
  // deep blue shopfront and lamp glow
  [385,201,16,7,'#19334f'],[386,201,8,3,'#15354a'],
  [388,201,1,14,'#19243c'],[389,201,1,10,'#233f5b'],
  [392,201,5,3,'#19394f'],[395,204,5,3,'#22365a'],
  [390,207,8,7,'#213859'],[390,210,3,2,'#223459'],
  [395,207,2,4,'#1f3956'],[393,209,1,2,'#66769c'],
  [395,210,3,1,'#3a6385'],[397,210,1,2,'#7ea8bf'],
  [390,211,8,3,'#283251'],[395,211,2,2,'#584265'],
  [390,213,8,1,'#986287'],[394,213,2,1,'#fcc097'],
  // curb, rail posts and interrupted strips of wet asphalt
  [389,214,9,7,'#36375d'],[395,214,1,5,'#282947'],
  [396,214,1,4,'#755575'],[390,214,2,6,'#1e2742'],
  [390,213,1,4,'#473859'],[389,219,4,1,'#926e8b'],
  [393,218,3,1,'#ab7998'],[396,217,2,1,'#ba7890'],
  [392,220,4,7,'#38365e'],[390,220,5,1,'#6c5174'],
  [395,219,3,1,'#6c4b71'],[392,221,6,1,'#8b7096'],
  [392,222,4,1,'#5e5794'],[391,224,4,1,'#373c71'],
  [391,226,5,1,'#7573a5'],[392,227,3,2,'#383a65'],
  [405,213,6,1,'#302951'],[406,214,3,2,'#4a3457'],
  [405,216,6,1,'#58345b']
 ]
 for(const [x,y,w,h,c] of bands)box(g,c,x,y,w,h)
 const coat=['...pp...','.plllpp.','plppppps','ssxxssss','...xx...','..jccj..','..jccj..','..jccj..','..jxxj..','...xx...','...x.x..','..x..x..']
 const palette={p:'#edb8cf',l:'#ffe4d8',s:'#aa88b3',x:'#151638',c:'#292854',j:'#202046'}
 coat.forEach((row,y)=>[...row].forEach((key,x)=>{
   if(palette[key])box(g,palette[key],403+x,201+y)
 }))
}

// An offscreen backplate keeps depth of field independent of animated subjects.
export class Camera{
 constructor(output,surface){
   this.output=output
   this.g=output.getContext('2d',{alpha:false})
   this.plate=surface();this.plate.width=W;this.plate.height=H
   this.life=new LivingWorld(surface);this.stamp=surface();this.stamp.width=160;this.stamp.height=160
   this.back=surface();this.soft=surface();this.grain=surface()
   this.grain.width=233;this.grain.height=167
   const g=this.grain.getContext('2d'),noise=g.createImageData(233,167)
   for(let i=0;i<noise.data.length;i+=4){
     const value=Math.random()<.5?0:255
     noise.data[i]=noise.data[i+1]=noise.data[i+2]=value
     noise.data[i+3]=Math.floor(rand(20,250))
   }
   g.putImageData(noise,0,0)
 }
 resize(w,h){
   this.w=this.output.width=this.back.width=this.soft.width=w
   this.h=this.output.height=this.back.height=this.soft.height=h
   this.last=''
 }
 prepare(image,place,crop,values,focus,zoom){
   this.life.prepare(image,places.indexOf(place))
   const {w,h}=this, b=this.back.getContext('2d'),s=this.soft.getContext('2d')
   const id=[place.art,w,h,crop.x,crop.y,crop.scale,values[0],focus].join('|')
   if(id===this.last)return
   this.last=id
   // Keep the same scene pixels when the lens zooms in. Reuse this plate
   // while panning and let the aperture soften it only when requested.
   if(this.plateImage!==image){
     const pic=this.plate.getContext('2d')
     pic.imageSmoothingEnabled=true;pic.imageSmoothingQuality='high'
     pic.drawImage(image,0,0,this.plate.width,this.plate.height)
     if(place.art==='tokyo')farPavement(pic)
     this.plateImage=image
   }
   b.imageSmoothingEnabled=false
   b.drawImage(this.plate,crop.x,crop.y,crop.width,crop.height,0,0,w,h)
   // Depth is approximated along the foreground-to-horizon gradient.
   const amount=Math.max(0,4-values[0])
   if(!amount)return
   s.clearRect(0,0,w,h)
   const radius=(.35+amount*.47)*Math.sqrt(zoom)
   if('filter' in s){
     s.filter='blur('+radius+'px)';s.drawImage(this.back,0,0);s.filter='none'
   }else{
     const d=Math.ceil(radius)
     for(let i=0;i<12;i++){s.globalAlpha=1/(i+1);s.drawImage(this.back,d*Math.sin(i*2.1),d*Math.cos(i*2.1))}
     s.globalAlpha=1
   }
   const gradient=s.createLinearGradient(0,0,0,h)
   for(let j=0;j<=40;j++){
     const a=clamp((Math.abs(j/40-focus)-.085)*3.2,0,1)*Math.min(amount*.36,.97)
     gradient.addColorStop(j/40,'rgba(0,0,0,'+a+')')
   }
   s.globalCompositeOperation='destination-in';s.fillStyle=gradient;s.fillRect(0,0,w,h)
   s.globalCompositeOperation='source-over';b.drawImage(this.soft,0,0)
 }
 drawSubject(g,e,pos){
   if(e.depth)return depthActor(g,this.actors,e,pos)
   if(e.type==='boat'||e.type==='ferry')return vessel(g,this.actors,e,pos)
   if(e.type==='balloon')return lostBalloon(g,this.actors,e,pos)
   if(drawActor(g,this.actors,e,pos))return
   const stamp=this.stamp,brush=stamp.getContext('2d')
   brush.clearRect(0,0,160,160)
   paintEncounter(brush,e,{...pos,surfaceY:pos.y,x:80,y:80,size:1})
   const dim=160*pos.size
   g.drawImage(stamp,Math.round(pos.x)-dim/2,Math.round(pos.y)-dim/2,dim,dim)
 }
 render(image,habitat,view,values){
   const {g,w,h}=this,place=places[habitat.index],{zoom,cx,cy,fy}=view
   const crop=frame(w,h,place,zoom,cx,cy)
   this.crop=crop
   this.prepare(image,place,crop,values,fy,zoom)
   g.drawImage(this.back,0,0)
   g.save();g.imageSmoothingEnabled=false
   g.setTransform(crop.scale,0,0,crop.scale,-crop.x*crop.scale,-crop.y*crop.scale)
   this.life.landscape(g,habitat,crop,values)
   atmosphere(g,habitat.index,habitat.time)
   this.life.middle(g,habitat,crop)
   if(habitat.index===2)horizonSail(g,this.actors,habitat.time+habitat.variation*.3)
   const duration=1/settings[1].values[values[1]],copies=Math.min(10,Math.ceil(duration*50))
   const cast=habitat.tracks.map(e=>({e,pos:position(e)})).filter(o=>o.pos)
   for(const {e,pos} of cast.sort((a,b)=>a.pos.y-b.pos.y)){
     g.globalAlpha=1
     if(copies>1&&!pos.rest){
       for(let j=copies-1;j>=1;j--){
        const then=position(e,e.age-duration*j/(copies-1))
        if(then){
         g.globalAlpha=.8/copies
         this.drawSubject(g,e,then)
        }
       }
     }
     g.globalAlpha=pos.rest?1:1-(copies-1)/copies*.46
     this.drawSubject(g,e,pos)
   }
   g.globalAlpha=1
   this.life.foreground(g,habitat,crop,values)
   g.restore()
   const ev=exposure(values,place.base)
   if(ev<0){g.fillStyle='rgba(5,4,16,'+(1-Math.pow(.70,-ev))+')';g.fillRect(0,0,w,h)}
   if(ev>0){
     g.globalAlpha=Math.min(1,ev*.30);g.globalCompositeOperation='lighter'
     g.drawImage(this.output,0,0);g.globalCompositeOperation='source-over';g.globalAlpha=1
     g.fillStyle='rgba(255,252,231,'+(1-Math.pow(.81,Math.max(0,ev-2)))+')';g.fillRect(0,0,w,h)
   }
   if(values[2]>0){
     g.globalAlpha=[0,.016,.03,.055,.09,.16,.25][values[2]]
     const x=Math.floor(habitat.time*5)*53%233,y=Math.floor(habitat.time*5)*21%167
     for(let a=-x;a<w;a+=233)for(let b=-y;b<h;b+=167)g.drawImage(this.grain,a,b)
     g.globalAlpha=1
   }
   return crop
 }
}
// Each frame is native pixel art, at most 96 by 56. Transparent margins
// between cells protect the edge of a pose at fractional camera scales.
export const poseSizes=[[48,40],[48,40],[30,25],[42,35],[60,50],null,null,
 [96,35],[32,42],[32,42],[16,21],[40,42],[20,26]]
export const waterAndWings=[[28,24],[32,26],[30,24],[22,18]]
export function pixelFrame(g,atlas,row,col,x,y,width,height){
 let [w,h]=row===5?waterAndWings[col>>1]:row===6?(col<4?[22,18]:[18,15]):
   row===10&&col>=8?[16,20]:row===11&&col===3?[44,18]:poseSizes[row]
 const u=col*96+((96-w)>>1),v=row*56+((56-h)>>1)
 g.imageSmoothingEnabled=false
 g.drawImage(atlas,u,v,w,h,x,y,width,height)
}
export const wingAnchors=[241,241,123,123,189,111,166,119]
// Aperture between the near flowers and the big rock on the lakeside path.
export function trailEdge(g){
 path(g,[59,242,522,242,522,248,502,253,495,260,487,263,479,271,
  475,278,469,282,466,289,464,293,462,298,460,302,459,326,
  88,326,88,303,85,301,87,296,82,294,75,297,73,293,68,286,67,270,59,266])
 g.clip()
}
export function drawActor(g,atlas,e,p){
 const {type,city}=e
 if(!solo.has(type))return false
 if(!atlas)return true
 const {t,u,travel,size}=p
 g.save()
 if(type==='fox')trailEdge(g)
 g.translate(p.x,p.y);g.scale(e.dir,1);g.globalAlpha*=p.alpha
 if(!(type in groundRows)&&type!=='taxi')g.scale(size,size)
 g.imageSmoothingEnabled=false
 const cel=(row,n,scale,anchor=242)=>{
   pixelFrame(g,atlas,row,n,-150*scale,-anchor*scale,300*scale,248*scale)
 }
 const mirror=(draw,alpha,compression)=>{
   g.save();g.globalAlpha*=alpha;g.scale(1,-compression);draw();g.restore()
 }
 const shade=(width,depth,color)=>{
   g.fillStyle=color;g.beginPath();g.ellipse(0,.35,width,depth,0,0,Math.PI*2);g.fill()
 }
 if(type in groundRows){
   const row=type==='walker'&&city?1:groundRows[type]
   const scale=size/[236,235,165,115,230][row]
   // Advance the gait by distance, including when slowing down for a pause.
   const phase=travel/[.93,.80,1.45,1.93,1.72][row]+((row===2||row===3) ? .30 : 0)
   const beat=wrap(phase,1)
   const frame=row<2?Math.floor(beat*7.45):Math.floor(beat*8)
   const draw=()=>cel(row,frame,scale)
   const span=size*[.30,.27,.62,.82,.52][row]
   if(type==='cycle'&&!city){
     const path=groundRoutes.get(e)
     const slope=(path.feet(p.x+12)-path.feet(p.x-12))/24
     g.rotate(e.dir*.41*Math.atan(slope))
   }
   if(type!=='fox'){
     const wet=city||p.x>110&&p.x<295
     mirror(draw,city?.23:wet?.145:.072,city?.46:wet?.32:.21)
   }
   const contact=clamp(size*.021,.75,2.7)
   shade(span,contact*1.21,'rgba(26,15,40,.19)')
   shade(span*.79,contact*.66,'rgba(21,14,37,.28)')
   if(type==='cycle'&&city)glow(g,size*.36,-size*.43,5,'253,219,135')
   draw()
 }else if(type==='taxi'){
   // Same road plane as the rider, with the tires on the projected baseline.
   const paint=e.r<.48?0:e.r<.7?1:2
   const s=size/250
   const draw=()=>pixelFrame(g,atlas,7,paint,-400*s,-270*s,800*s,288*s)
   mirror(draw,.26,.53)
   shade(326*s,10*s,'rgba(22,12,39,.47)')
   draw()
   g.save();g.scale(s,s)
   for(const x of [-171,221]){
     const angle=travel*5.42
     g.fillStyle='#d1edff9c'
     for(let j=0;j<4;j++){
       const a=angle+j*pi/2
       g.fillRect(x+26*cos(a)-2,-48+26*sin(a)-2,5,4)
     }
   }
   glow(g,326,-103,40,'255,232,157');glow(g,-325,-103,34,'255,57,88')
   g.restore()
 }else if(type==='duck'){
   const feeding=sin(t*1.25)>.87
   const draw=()=>cel(5,+feeding,.108,241)
   mirror(draw,.31,.51)
   shade(13,1.22,'rgba(19,67,81,.68)')
   for(let j=0;j<5;j++){
     g.fillStyle=j%2?'#b1ecec86':'#fff6cba6'
     g.fillRect(-18-j*1.3+sin(t*2+j)*2,j*.86,13-j*1.35,.64)
   }
   draw();wave(g,0,0,t,12)
 }else if(type==='dolphin'){
   const water=(e.y-p.y)/size
   g.save();g.beginPath();g.rect(-50,-80,100,80+water);g.clip()
   const crest=u>.51
   g.rotate(Math.atan2(-46*Math.PI*cos(u*pi),99)+(crest?-.14:.21))
   cel(5,crest?3:2,crest?.161:.146,123)
   g.restore()
   if(u<.32||u>.68){
     const power=1-Math.min(u,1-u)/.32
     g.globalAlpha*=Math.min(1,power*2)
     wave(g,0,water,t,9)
     for(let j=0;j<15;j++)box(g,'#e3fcff',sin(j)*j,water-Math.abs(cos(t*6+j))*j*.52,1+(j%2))
   }
 }else if(type==='gull'||type==='bat'){
   const gull=type==='gull'
   const flap=gull?(sin(t*2.3)>.06&&cos(t*10.8)<-.09):cos(t*24)<0
   const key=(gull?4:6)+Number(flap)
   g.rotate(gull?.085*cos(t*.85):.24*cos(t*1.55))
   cel(5,key,gull?.119:.092,wingAnchors[key])
 }else if(type==='swallow'||type==='butterfly'){
   const swallow=type==='swallow'
   const beat=wrap(t*(swallow?18.2:14.5)+.5*sin(3*t),6)
   const key=(swallow?[0,1,3,2,3,1]:[4,5,6,7,6,5])[Math.floor(beat)]
   g.rotate(swallow?.2*cos(t*1.55):.24*sin(t*3))
   cel(6,key,swallow?.082:.068,[196,196,82,82,175,175,141,141][key])
 }
 g.restore()
 return true
}
export function depthActor(g,atlas,e,p){
 if(!atlas)return
 const {type,side,toward,city}=e
 const cat=type==='cat',fox=type==='fox',animal=fox||cat
 const {size,x,y,travel}=p
 const phase=wrap(travel+e.phase/(2*pi),1)
 const count=animal?4:6
 const frame=Math.floor(phase*count)
 const col=frame+(animal?(toward?0:4):(city?6:0))
 const row=fox?12:cat?10:toward?8:9
 const scale=size/248
 const dir=toward?side:-side
 const shadow=size*(fox?.33:cat?.265:.16)
 const contact=size*(animal?.076:.027)
 g.save()
 if(fox){
   // The sloping root in the foreground screens the far end of the run.
   path(g,[79,185,650,185,650,438,0,438,0,281,168,270,159,265,154,264,
     150,257,142,256,138,250,125,248,117,242,109,240,101,235,98,228,
     92,224,89,217,84,213,84,205,79,203])
   g.clip()
 }
 g.globalAlpha*=p.alpha
 g.imageSmoothingEnabled=false
 g.translate(x,y)
 g.fillStyle=fox?'#2d160954':'#1b112a62'
 g.beginPath();g.ellipse(0,.22,shadow,contact,0,0,pi*2);g.fill()
 const bob=animal?.004:.009
 const lift=-size*bob*(1-cos(phase*4*pi))
 const draw=()=>pixelFrame(g,atlas,row,col,-100*scale,-255*scale+lift,200*scale,264*scale)
 g.scale(dir,1)
 g.translate(size*(animal?.01:.006)*sin(phase*2*pi),0)
 if(!fox){
   g.save();g.scale(1,city?-.48:-.23);g.globalAlpha*=city?.25:.085;draw();g.restore()
 }
 draw()
 g.restore()
}
const fenceParts=[
 [351,276,528,242,529,249,351,285],[352,300,525,259,525,267,352,308],
 [355,267,367,267,367,316,355,316],[404,256,415,256,415,305,404,305],
 [458,246,469,246,469,294,458,294],[518,232,530,232,530,280,518,280]
]
export function screenWater(g,night){
 const edge=night?hillEdge:capeEdge
 g.beginPath();g.moveTo(-80,0);g.lineTo(edge.at(-1)[0],0)
 for(let i=edge.length-1;i>=0;i--)g.lineTo(...edge[i])
 g.lineTo(-80,edge[0][1]);g.closePath();g.clip()
 if(night)for(const points of fenceParts){
   // Clip each rail separately so overlap with posts also stays opaque.
   g.beginPath();g.rect(-80,180,800,220)
   g.moveTo(points[0],points[1])
   for(let i=2;i<points.length;i+=2)g.lineTo(points[i],points[i+1])
   g.closePath();g.clip('evenodd')
 }
}
export function vessel(g,atlas,e,p){
 if(!atlas)return
 const night=e.type==='ferry',far=e.type==='horizon'
 const n=night?3:far?2:e.r<.54?0:1
 const w=night?43:46,h=night?17.6:48
 const draw=()=>pixelFrame(g,atlas,11,n,-w/2,-h,w,h)
 const radius=night?21:far?20:22
 g.save()
 screenWater(g,night)
 g.translate(p.x,p.y);g.scale(e.dir*p.size,p.size)
 g.imageSmoothingEnabled=false
 const t=p.t
 g.save();g.scale(1,night?-.78:-.38);g.globalAlpha*=night?.34:.23;draw();g.restore()
 // The wake, cabin reflection and mast all share the same shoreline mask.
 if(!far){
   for(let i=0;i<7;i++){
     g.fillStyle=night?'#7cd6fc79':'#ebffffad'
     const d=wrap(t*(night?5:8)+i*5.4,20)
     g.fillRect(-radius-d+3,1+.6*(i%4),3+d*.28,.58)
     if(night){
       g.fillStyle=i%2?'#ffc77a95':'#ff954965'
       g.fillRect(-13+2.4*sin(t*3+i),1+i*1.53,12+3*sin(t*2+i),.72)
     }
   }
 }
 g.translate(.44*sin(t*1.9),0)
 draw()
 g.fillStyle=night?'#9cdfeaaf':'#fbffffd8'
 g.fillRect(-radius+3,.3,radius*1.7,.72)
 if(night)glow(g,6,-15,2.4,'93,226,248')
 g.restore()
}
export function horizonSail(g,atlas,time){
 const x=449-wrap(time*2.2+119,488)
 vessel(g,atlas,{type:'horizon',dir:-1},{x,y:181+sin(time*1.4)*.34,t:time,size:.356})
}
export function lostBalloon(g,atlas,e,p){
 if(!atlas)return
 const {t,size}=p
 const n=e.r<.48?0:e.r<.8?1:2
 const lean=.105*sin(1.67*t)-.07*e.dir
 g.save()
 const {x,top}=eaves[+(e.dir>0)]
 if(p.y+38*size>=Math.min(...top)){
   g.beginPath();g.moveTo(0,0);g.lineTo(0,top[0])
   for(let i=0;i<top.length;i++){
     g.lineTo(x+i,top[i]);g.lineTo(x+i+1,top[i])
   }
   g.lineTo(W,top.at(-1));g.lineTo(W,0);g.closePath();g.clip()
 }
 g.translate(p.x,p.y);g.scale(size,size)
 g.globalAlpha*=p.alpha
 g.imageSmoothingEnabled=false
 let prev=0
 for(let j=0;j<29;j++){
   const a=j/28
   const sway=sin(t*2.3-a*4)*3.7+sin(t*3.3-a*7)*1.1
   const x=Math.round(a*(sway-e.dir*4+lean*j*.65))
   box(g,'#481d42',Math.min(prev,x),9+j,1+Math.abs(prev-x))
   prev=x
 }
 pixelFrame(g,atlas,10,8+n,-8,-10,16,20)
 g.restore()
}

