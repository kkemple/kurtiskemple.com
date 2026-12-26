// @ts-nocheck
import { W, H, clamp, sin, cos, round, pi, wrap, noiseAt } from "./math"
import { box, stroke, glow, path, disk } from "./draw"

export function atmosphere(g,index,t){
 if(index===4)return
 const span=[[182,280,64,52],[142,198,257,43],[10,178,247,67],[0,284,223,15]][index]
 for(let i=0;i<36;i++){
   let v=(Math.sin(i*419+t*(1.2+i%4*.7))*.5+.5)**6
   if(v<.035)continue
   const x=span[0]+(i*1777.13)%span[2],y=span[1]+(i*314.4)%span[3]
   box(g,'rgba(255,245,193,'+v*.85+')',x,y,Math.round(1+v*5))
   if(v>.86){box(g,'#fffee0b0',x+2,y-2,1,5)}
 }
 if(index===0){
  const intensity=.29+.08*Math.sin(t*3)+.03*Math.sin(t*7)
  g.save();g.globalAlpha=intensity
  for(const [x,y] of [[40,182],[428,104],[551,191],[69,219],[89,220]])glow(g,x,y,24,'255,159,38')
  g.restore()
 }
 if(index===3){
  for(let i=0;i<116;i++){
   const x=(i*92.4)%470,y=(i*213.9)%179
   if(x>320&&y<100)continue
   const a=Math.max(0,Math.sin(i*13+t*1.8))
   if(a>.8){box(g,'rgba(215,237,255,'+a*.78+')',x,y);if(a>.98){box(g,'#cadcff8a',x-1,y,3);box(g,'#cadcff8a',x,y-1,1,3)}}
  }
  if(t%3<.55)glow(g,107,210,6,'255,42,42')
 }
 const count=[8,19,0,17][index]
 for(let i=0;i<count;i++){
  const x=(i*109+t*6+Math.sin(t*.8+i)*7)%W,y=index===3?250+(17*i)%90+Math.sin(i+t)*7:((i*471-t*(2+i%4))%265+265)%265+95
  let a=Math.max(0,Math.cos(i*51+t*1.1))
  if(index===3&&a>.5)glow(g,x,y,4,'239,255,94')
  box(g,'rgba(255,239,132,'+a*.9+')',x,y,i%5?1:2,1)
 }
}
export function cloudBank(surface,index,seed){
 const c=surface();c.width=164;c.height=42
 const g=c.getContext('2d'),n=j=>noiseAt(seed*99+j)
 const tones=[
  ['#d76b9c','#f68491','#ffac89','#ffdf93'],
  ['#9ec5da','#c9dfec','#f4ede0','#fff5d1'],
  ['#7bafe2','#b5d1f3','#ffe9d8','#fffdf1'],
  ['#353678','#524485','#785699','#aa67a2'],
  ['#38295b','#553571','#6e4686','#a45697']
 ][index]
 for(let i=0;i<60;i++){
   const x=12+n(i)*140,amp=Math.max(0,1-Math.abs(86-x)/70)
   const size=2+amp*(3+14*n(i*31))
   const y=32-amp*n(i*11)*11
   const tint=round(n(i*5)*.7)
   disk(g,tones[tint],x,y,size*1.07,Math.min(38-y,size*.58))
   disk(g,tones[tint+1],x-1,y-size*.21,size*.92,size*.47)
   disk(g,tones[tint+2],x-2,y-size*.35,size*.72,size*.34)
 }
 for(let i=0;i<32;i++)box(g,tones[i%3],n(53+i)*140,33+n(74+i)*8,round(5+18*n(60+i)),1)
 return c
}
export const skyAreas=[
 [72,0,497,0,444,99,378,157,323,168,213,172,162,133,122,108],
 [97,0,636,0,636,72,536,53,469,40,425,20,373,55,279,72,184,88],
 [0,0,601,0,556,77,496,91,441,78,358,121,323,158,0,151],
 [0,0,325,0,328,94,381,125,319,187,0,196],
 [336,0,524,0,466,58,447,70,429,109,376,70,340,54]
]
export const waterAreas=[
 [121,329,200,271,279,272,255,327,173,333],
 [132,196,575,196,553,239,462,247,400,260,257,260,185,245,135,223],
 [0,173,330,173,323,191,274,189,267,202,341,205,329,217,389,227,453,238,304,263,174,291,75,301,0,302],
 [1,282,354,282,326,302,289,314,112,325,0,323]
]
// Every cloud has a different sunlit edge, drift speed and altitude.
// A single static stencil keeps wires, towers and trees in front of the sky.
export function prepareAir(surface,image,index){
 const c=surface();c.width=W;c.height=H
 const g=c.getContext('2d',{willReadFrequently:true})
 g.drawImage(image,0,0,W,H)
 const v=g.getImageData(0,0,W,H)
 const a=v.data
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   const j=4*(x+y*W),r=a[j],green=a[j+1],b=a[j+2]
   let alpha=0
   if(index===0&&b>93&&r+green+b>386&&green<r*1.16&&((x-242)**2+(y-149)**2>133))alpha=clamp((b-90)*.027,0,1)
   if(index===1&&b>155&&green>142)alpha=.92*clamp((255-r)/90,.09,1)
   if(index===2&&b>156&&green>112&&!(x>456&&x<506&&y>49))alpha=clamp((b-130)/88,0,1)*clamp((237-r)/133,.05,1)
   if(index===3&&b>59&&b>green*1.4)alpha=.86
   if(index===4&&b>68&&b>r*1.3&&r>38&&b>green*1.4)alpha=.5
   a[j+3]=round(alpha*255)
 }
 g.putImageData(v,0,0)
 return {mask:c,clouds:Array.from({length:4},(_,i)=>cloudBank(surface,index,17*i+index))}
}
export function air(g,index,t,model){
 const {mask,clouds}=model
 g.save()
 path(g,skyAreas[index]);g.clip()
 const bases=[[46,89,116,136],[18,36,49,57],[25,64,119,145],[73,126,160,186],[17,30,53,68]][index]
 for(let i=0;i<4;i++){
   const speed=[3.9,3.2,2.48,1.72][i],wide=[138,93,124,68][i]
   const height=round(wide*[.226,.192,.165,.12][i])
   const start=[163,264,125,238][i]
   const x=round(wrap(start+(index===2?-1:1)*speed*t,416))
   g.globalAlpha=([.7,.68,.75,.6,.56][index])*(1-i*.085)
   for(let k=-1;k<=1;k++)g.drawImage(clouds[i],x+416*k,bases[i]-height,wide,height)
 }
 g.restore()
 g.globalCompositeOperation='destination-in';g.drawImage(mask,0,0);g.globalCompositeOperation='source-over'
}
// Dispersive wave trains. Each row has its own current and crest velocity.
export function water(g,index,t){
 if(index===4)return
 const night=index===3,sea=index===2,street=index===0
 const [l,r,y0,y1]=[[132,276,269,330],[123,584,196,260],[0,457,173,300],[0,355,282,324]][index]
 const count=street?53:sea?395:215
 const foam=night?'#ffcc80':sea?'#f4ffff':street?'#ffe692':'#fff8d0'
 const shade=night?'#080e43':sea?'#1174b9':street?'#74365d':'#0b685c'
 g.save();path(g,waterAreas[index]);g.clip()
 for(let i=1;i<count;i++){
  const k=(i*49.41)%1,progress=wrap(t*(.34+.29*k)+i*.604,1)
  const depth=noiseAt(i*3),period=4+depth*10
  const x=l+wrap(noiseAt(i)*(r-l)+progress*period+(sea?2:1)*sin(t*1.4+i),r-l)
  const y=y0+depth*(y1-y0)+sin(t*2.8+i)*depth
  const size=1+round((sea?19:12)*(.33+depth*.67)*sin(pi*progress)*k)
  g.globalAlpha=(night?.26:street?.33:sea?.5:.37)*sin(pi*progress)
  box(g,i%3?foam:shade,x,y,size)
  if(i%4===0)box(g,shade,x+2,y+2,size-1)
 }
 if(night||index===1){
   for(const [x,c,max] of (night?[[107,'#ff705e',37],[53,'#f6a25e',28],[146,'#ffc058',26],[197,'#ffc056',29],[238,'#ffc36a',25]]:[[192,'#fffccc',40],[226,'#fff8d6',24],[550,'#eccd96',29]])){
    for(let j=0;j<max;j+=2){
     const phase=sin(t*3.2+x*.09+j*.38)
     g.globalAlpha=(.23+.19*phase)*(1-j/max)
     box(g,c,x+phase*4+2*cos(t*6+j)-3,y0+j,5+round(4*(phase+1)))
    }
   }
 }
 if(sea){
  // Breaking foam fans out, breaks apart and drains down the sand.
  for(let j=0;j<3;j++){
    const p=wrap(t*.185+j/3,1)
    for(let x=15;x<423;x+=2){
      const y=253+38*p-.00051*(x-132)**2+sin(x*.048+t*1.45)*2+sin(x*.24+t*2)*.94+1.2*sin(x*.103+j)+noiseAt(x+j)*1.2
      const crest=sin(pi*p)**2*clamp(.33+.37*sin(x*.075+t*1.7)+.18*sin(x*.43+t)+.15*sin(x*.22),0,.94)
      g.globalAlpha=crest;box(g,'#fafffc',x,y,3,1+round(2*crest))
      g.globalAlpha=crest*.62;box(g,'#d9fff9',x,y-2-noiseAt(x)*3,2)
      if((x+j)%3===0)box(g,'#fffdf4',x,y+2+noiseAt(x)*6,2)
    }
  }
 }
 g.restore()
}
export const boughs=[
 [[127,29,85,27,0],[196,2,47,29,0],[183,4,114,1,0],[158,126,35,14,0],[473,135,-33,28,0],[0,44,54,48,0]],
 [[88,83,80,48,1],[116,49,82,11,1],[169,3,79,35,1],[228,0,87,17,1],[75,177,58,41,1]],
 [[625,69,-68,-33,2],[591,36,-100,-19,2],[528,22,-72,4,2],[613,93,-62,-4,2]],
 [[535,103,-148,-21,3],[464,112,-91,44,3],[390,64,-64,-2,3],[474,40,-95,-21,3],[567,122,-90,19,3]],
 [[0,66,79,43,4],[24,5,77,17,4],[307,153,-35,14,4],[302,173,56,-16,4],[521,171,-25,18,4]]
]
export const leafColors=[
 ['#201831','#20213a','#30383c','#536333','#92a637','#ffc758'],
 ['#162f2e','#123332','#16443f','#2d6450','#78a238','#c5d556'],
 ['#193945','#19443b','#225345','#54762b','#adc137','#efdf74'],
 ['#060c2a','#070e30','#0b1942','#12315a','#214465','#818351'],
 ['#0f122e','#101837','#182746','#224044','#54734a','#ecaf48']
]
export function sway(g,index,t){
 for(const [x,y,dx,dy,k] of boughs[index]){
  const col=leafColors[k]
  const wind=sin(t*1.35+x*.03)*2.6+cos(t*2.4+y*.02)*1.3
  let sx=x,sy=y
  for(let j=1;j<=11;j++){
   const q=j/11
   const tx=x+dx*q+wind*q*q,ty=y+dy*q-5.7*sin(pi*q)+q*q*wind*.65
   stroke(g,col[0],sx,sy,tx,ty,j>6?1:2)
   sx=tx;sy=ty
   if(j%2&&j<11)continue
   const d=(index===3?1.4:index===4?.64:1)*Math.min(1,Math.abs(dx)/45)
   for(let i=0;i<38;i++){
     let a=i*2.4+j*11+x,D=Math.sqrt((i+1)/38)
     let X=tx+d*18*D*cos(a)+sin(t*2.1+j+i*.8)*.85
     let Y=ty+d*12*D*sin(a)+sin(t*3+a)*1.15
     let c=clamp(Math.floor(1.6+sin(a-.8)*1.35+noiseAt(j*9+i)*1.7),1,4)
     if(i>28&&noiseAt(i+x)>.64)c=5
     let size=Math.max(1,round((i>25?2:4)*d))
     box(g,col[c],X,Y,size+1,size)
     if(i%3===0)box(g,col[c],X+1,Y-1,size,2)
   }
  }
 }
}
export function grass(g,index,t,crop){
 if(![1,2,3].includes(index))return
 const sea=index===2,night=index===3
 const color=night?['#09152b','#10213a','#1b374d','#364763']:sea?['#223c39','#57762f','#97a62e','#ffe779']:['#184331','#37662e','#7e982b','#cfdc60']
 const xoff=(320-crop.x-crop.width/2)*.075
 for(let j=0;j<143;j++){
  const x=round(noiseAt(337+j)*700-30+xoff)
  if(sea&&x>425)continue
  const base=night?clamp(367-(x-115)*.125,305,366):359+noiseAt(j)*8
  const big=sea&&x<100
  const len=(big?42:16)+noiseAt(j*23)*(big?49:28)
  const lean=(sea?13:3)+sin(x*.033+t*1.75)*4+sin(.7*t+.014*x)*5+noiseAt(j+21)*9
  const tip=x+lean*len/44,mid=x+lean*len/180
  stroke(g,color[j%2],x,base,mid,base-len*.55,2)
  stroke(g,color[1+j%3],mid,base-len*.55,tip,base-len,1)
  if(sea&&j%3===0){
   stroke(g,'#db903e',tip,base-len,tip+7,base-len-6,2)
   stroke(g,'#fff1ab',tip,base-len-2,tip+7,base-len-7,2)
  }else if(j%6===1){
   const c=night?'#ae77ae':['#fff9cc','#ff8872','#ffbd34'][j%5%3]
   box(g,c,tip-3,base-len-1,7,3);box(g,c,tip-1,base-len-3,3,7)
   box(g,night?'#efa49c':'#d78a25',tip-1,base-len-1,3,2)
  }
 }
}

export function steampuffs(g,x,y,t,power){
 g.save()
 for(let j=0;j<14;j++){
  const a=wrap(t*.165+j/14,1)
  g.globalAlpha=power*sin(pi*a)*(1-a)
  disk(g,'#f8ece0',x+4*sin(a*6+t)+18*a*a,y-40*a,1.5+6*a,2+3*a)
 }
 g.restore()
}
export function avenue(g,t,city){
 const windows=city?[[357,96],[365,87],[349,72],[414,128],[386,154],[459,105],[359,101],[402,175],[414,161],[377,95],[358,143]]:[[318,210],[369,183],[314,243],[385,191],[296,222],[289,229],[276,194],[334,219],[334,202],[366,214],[249,211]]
 for(const [x,y] of windows){
   const alpha=clamp((sin(x*17.22+t*.52)+.25)*.7,0,.72)
   box(g,'rgba(255,215,127,'+alpha+')',x,y,city?3:2,city?2:1)
 }
 const light=(x,y,phase)=>{
   if(wrap(t+phase,2.5)>.55)return
   glow(g,x,y,5,'255,29,72');box(g,'#ffdbab',x,y,1,1)
 }
 if(city){
   light(439,25,0);light(478,62,.6);light(363,73,1.4)
   box(g,'#13152c',288,55,51,18)
   for(let j=0;j<3;j++){
    const x=[297,314,330][j],phase=wrap(t,24)
    const go=phase<12?2:phase<21?0:1
    const colors=['#4dffdf','#ffc844','#ff4d51']
    disk(g,'#13152c',x,64,8)
    disk(g,go===j?colors[j]:['#092c35','#402c30','#4c172b'][j],x,64,6)
    if(go===j){
     glow(g,x,64,14,['32,255,163','255,172,52','255,43,67'][j])
     box(g,'#fff9cb',x-3,60,4,1)
    }
   }
   for(const [x,y,a,b,rgb] of [[222,74,13,49,'255,30,61'],[269,129,9,30,'24,241,255'],[504,109,7,33,'255,58,190'],[158,183,9,12,'255,175,65']]){
     g.save();g.globalAlpha=.19+.14*sin(t*2+x)
     g.translate(x,y);g.scale(1,b/a);glow(g,0,0,a*2,rgb);g.restore()
   }
   steampuffs(g,117,213,t,.22)
   const beams=[[220,'#53d8ff'],[399,'#c6e5ff'],[443,'#ff5334'],[515,'#ff83bc'],[580,'#ffca72'],[310,'#f76d7b'],[363,'#ffd17d']]
   for(const [x,color] of beams){
    for(let i=0;i<24;i++){
     const a=sin(t*2+x+i*.54)
     g.globalAlpha=.10+.065*a;box(g,color,x+sin(i*12)*9+a*3,274+3*i,1+i%9,1)
    }
   }
   g.globalAlpha=1
 }else{
   light(395,146,.3)
   // Distant paired tail lights behind the houses.
   for(let i=0;i<3;i++){
    let x=271+wrap(34*i+t*(i===1?-3:4),73)
    box(g,i===1?'#ffc061':'#fff1a0',x,208+i*3,2)
   }
   steampuffs(g,102,214,t,.14)
 }
}
export function showers(g,t){
 // Short streaks and expanding rings share an impact point and clock.
 for(let i=0;i<117;i++){
   const speed=.35+noiseAt(i)*.41,phase=wrap(t*speed+noiseAt(i*11),1)
   const x=round(noiseAt(i+33)*640),y=272+round(87*noiseAt(2*i+4))
   const bright=i%9===0
   if(phase<.83){
    const now=round((y+16)*(phase/.83)-16),dx=round((y-now)/13)
    box(g,bright?'#d5f7ff70':'#c6def433',x+dx,now,1,bright?6:3)
    if(bright)box(g,'#dce1ff4c',x+dx-1,now+6,1,5)
   }else if(i%3===1){
    const a=(phase-.83)/.17,r=1+round(a*6)
    g.globalAlpha=.75*(1-a)
    box(g,'#ccf6ff',x-r,y,2);box(g,'#ccf6ff',x+r,y,2)
    box(g,'#fff3db',x-r*.6,y+1,1+r);box(g,'#fff3db',x-r*.6,y-1,1+r)
    g.globalAlpha=1
   }
 }
}
export function falling(g,t,index,crop){
 const xoffset=(320-crop.x-crop.width/2)*.14
 const palette=index===0?['#ffc161','#e5843f','#ffce75','#ff9554']:['#a9cc49','#ffce5a','#9dcc5c','#f7de8f']
 const total=index===0?8:6
 for(let j=0;j<total;j++){
   const time=t+3.3*j,depth=(j%3)/2
   const y=wrap(time*(9+depth*11)+34*j,404)-16
   let x=wrap(100+noiseAt(j)*423+sin(time*1.1)*17+y*.39+xoffset*depth,690)-23
   const angle=cos(t*2+j*2+depth),len=1+depth*2
   stroke(g,palette[j%4],x-len,y+angle*len,x+len,y-angle*len,1+round(depth))
   if(j%2)box(g,'#ffed92',x+1,y-1,2)
 }
}
export class LivingWorld{
 constructor(surface){
   this.surface=surface
   this.stage=surface();this.stage.width=W;this.stage.height=H
   this.g=this.stage.getContext('2d');this.g.imageSmoothingEnabled=false
   this.layers=[]
 }
 prepare(image,index){
  if(!this.layers[index])this.layers[index]=prepareAir(this.surface,image,index)
 }
 landscape(g,world,crop,values){
   const index=world.index,t=world.time,ctx=this.g
   const time=t+world.variation*.3
   ctx.clearRect(0,0,W,H)
   air(ctx,index,time,this.layers[index])
   water(ctx,index,time)
   if(index===0||index===4)avenue(ctx,t,index===4)
   if(index===0||index===1||index===2){
     // Short, soft intervals of cloud shadow move across the middle distance.
     const center=wrap(time*10+130,930)-155
     const shade=ctx.createLinearGradient(center-165,0,center+157,0)
     shade.addColorStop(0,'rgba(31,41,78,0)')
     shade.addColorStop(.5,index===0?'rgba(58,36,88,.074)':'rgba(28,52,94,.105)')
     shade.addColorStop(1,'rgba(31,41,78,0)')
     ctx.fillStyle=shade
     ctx.save()
     const y=index===1?195:index===2?172:238
     for(let j=y;j<H;j+=4){
       ctx.globalAlpha=Math.min(1,(j-y)/56)
       ctx.fillRect(0,j,W,4)
     }
     ctx.restore()
   }
   if(index===1){
     steampuffs(ctx,578,139,time,.28)
     // Thin wisps lifting off the far shore.
     ctx.save()
     for(let i=0;i<11;i++){
       const phase=wrap(time*.037+i*.475,1)
       const x=133+phase*300,y=188-i%4*2+sin(t*.48+i)*1.9
       ctx.globalAlpha=.065*sin(pi*phase)
       disk(ctx,'#edfffa',x,y,25+i%4*8,3+i%5)
     }
     ctx.restore()
     const intensity=.064+.037*sin(t*1.7)+.012*sin(t*3.6)
     ctx.save();ctx.fillStyle='rgba(255,248,173,'+intensity+')'
     for(let i=0;i<3;i++){
       const x=121+19*i+1.6*sin(time*.9+i)
       path(ctx,[x,52,x+10,52,x+130,198,x+96,198]);ctx.fill()
     }
     ctx.restore()
   }
   if(index===3){
     town(ctx,time)
     const x=wrap(time*3.65+85,480)-15,y=76+round(x*.156)
     if(x<311){box(ctx,'#fcdfb9',x,y,2);if(time%1.7<.38)box(ctx,'#fd7663',x-2,y)}
   }
   g.drawImage(this.stage,0,0)
   ctx.clearRect(0,0,W,H)
   sway(ctx,index,time)
 }
 middle(g){
   g.drawImage(this.stage,0,0)
 }
 foreground(g,world,crop,values){
   const ctx=this.g,index=world.index,t=world.time+world.variation*.42
   ctx.clearRect(0,0,W,H)
   if(index===0||index===1)falling(ctx,t,index,crop)
   if(index===3){
    for(let i=0;i<8;i++){
     const x=84+i*53+11*sin(t*.88+i*1.55),y=340-x*.1+11*sin(t*.8+i)
     const pulse=Math.max(0,sin(t*.94+3.45*i))
     if(pulse<.12)continue
     ctx.save();ctx.globalAlpha=pulse*.86
     glow(ctx,x,y,5,'192,248,58');box(ctx,'#f8ffa3',x,y,2,1)
     ctx.restore()
    }
   }
   if(index===4)showers(ctx,t)
   grass(ctx,index,t,crop)
   g.drawImage(this.stage,0,0)
 }
}

export function town(g,t){
 // Headlights wind around the far shore, dipping behind roofs.
 for(let i=0;i<3;i++){
  const x=round(wrap(41+i*128+(i===1?-1:1)*t*6,338))
  const y=round(276+2*sin(x*.032)+i)
  if(x%77>55)continue
  box(g,i===1?'#ff7c5b':'#fff0be',x,y,3)
  box(g,i===1?'#ff7c5b':'#fff0be',x+5,y,2)
  glow(g,x,y,4,i===1?'255,70,51':'255,192,90')
 }
 for(let i=0;i<68;i++){
  const x=round(345*noiseAt(i)),y=round(258+19*noiseAt(i*3))
  const a=clamp(sin(t*.44+noiseAt(i)*137)*3,.03,1)*.64
  box(g,'rgba(255,210,124,'+a+')',x,y,2,1)
 }
}

