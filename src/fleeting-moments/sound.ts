// @ts-nocheck
let audioCtx=null,muted=false
export function setMuted(value){muted=!!value}
export function isMuted(){return muted}
export function sound(type){
 if(muted)return
 try{
  audioCtx??=new (window.AudioContext||window.webkitAudioContext)()
  const ctx=audioCtx
  if(ctx.state==='suspended')ctx.resume().catch(()=>{})
  const click=(delay,duration,hz,gain)=>{
   let noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*duration),ctx.sampleRate),ch=noise.getChannelData(0)
   for(let i=0;i<ch.length;i++)ch[i]=Math.random()*2-1
   const source=ctx.createBufferSource(),g=ctx.createGain(),filter=ctx.createBiquadFilter()
   source.buffer=noise;filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=.65
   source.connect(filter);filter.connect(g);g.connect(ctx.destination)
   const when=ctx.currentTime+delay
   g.gain.setValueAtTime(gain,when);g.gain.exponentialRampToValueAtTime(.001,when+duration)
   source.start(when)
  }
  if(type==='shot'){
   click(0,.17,650,.74);click(.006,.075,3600,.41);click(.066,.048,4800,.18);click(.115,.16,1050,.41);click(.121,.065,4400,.29)
  }else if(type==='focus'){click(0,.055,1500,.12);click(.055,.04,2100,.14)}
  else click(0,.055,2400,.17)
 }catch{}
}
