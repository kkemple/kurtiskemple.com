// @ts-nocheck
import { round } from "./math"

export const spriteInk={
 k:'#221b35',d:'#453047',b:'#845063',f:'#e88434',l:'#ffb54c',a:'#ffd993',w:'#fff6df',q:'#cee2e4',
 e:'#ffede0',s:'#82718b',r:'#dc4041',p:'#ff7a72',o:'#b0442b',m:'#4a2e3e',g:'#12644e',G:'#32a774',
 y:'#ffce3d',n:'#943433',h:'#75b2c9',v:'#334669',B:'#47619c',c:'#8fd8eb',A:'#ee8457'
}
export const sprites={
 lantern:[
 '   oooooo  ',
 '  offffffo ',
 ' offllflffo',
 ' ofllyylffo',
 ' oflyayylfo',
 ' oflywwylfo',
 ' oflywwylfo',
 '  olyyyllo ',
 '  offllffo ',
 '   onnnno  ',
 '    affa   '],

}
export function box(g,c,x,y,w=1,h=1){
 g.fillStyle=spriteInk[c]||c;g.fillRect(Math.round(x),Math.round(y),w,h)
}
export function sprite(g,key,x,y){
 sprites[key].forEach((s,j)=>{for(let i=0;i<s.length;i++)if(s[i]!==' ')box(g,s[i],x+i,y+j)})
}
export function stroke(g,c,x,y,xx,yy,size=1){
 const n=Math.max(1,Math.ceil(Math.hypot(xx-x,yy-y)))
 for(let j=0;j<=n;j++)box(g,c,x+(xx-x)*j/n,y+(yy-y)*j/n,size,size)
}
export function glow(g,x,y,size,rgb){
 const c=g.createRadialGradient(x,y,0,x,y,size);c.addColorStop(0,'rgba('+rgb+',.58)');c.addColorStop(1,'rgba('+rgb+',0)')
 g.fillStyle=c;g.fillRect(x-size,y-size,size*2,size*2)
}
export function wave(g,x,y,t,size){
 for(let i=0;i<10;i++){
  const k=i%2===0?1:-1,d=(t*6+i*3.7)%10
  box(g,'#efffffaf',x+k*(size+d),y+(i%4)-2,1+Math.floor(i%3))
 }
}
export function path(g,points){
 g.beginPath();g.moveTo(points[0],points[1])
 for(let i=2;i<points.length;i+=2)g.lineTo(points[i],points[i+1])
 g.closePath()
}
export function disk(g,color,x,y,rx,ry=rx){
 if(rx<.5||ry<.5)return
 g.fillStyle=color
 for(let j=-Math.floor(ry);j<=Math.floor(ry);j++){
   const edge=round(rx*Math.sqrt(1-j*j/(ry*ry)))
   g.fillRect(round(x)-edge,round(y)+j,2*edge+1,1)
 }
}
