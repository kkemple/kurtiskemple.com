// @ts-nocheck
import { bitmap, icon } from "./icons"
import { clamp } from "./math"
import { places, settings, valueAt, exposure } from "./places"
import { Habitat } from "./habitat"
import { Camera } from "./camera"
import { sceneArt, subjectsSrc } from "./assets"
import {
  read, write, album, MAX_PHOTOS, restore, persist,
  canSave, loadingAlbum, finishLoadingAlbum,
} from "./storage"
import { sound, setMuted } from "./sound"

export function startFleetingMoments(): void {
  'use strict'
  const $=id=>{
   const el=document.getElementById(id)
   if(!el)throw new Error('Missing #'+id)
   return el
  }
  const screenEl=$('screen'),surface=()=>document.createElement('canvas')
  const lens=new Camera(screenEl,surface)
  const world=places.map((p,i)=>new Habitat(i))
  const presets=places.map(p=>[...p.base])
  let muted=read('-muted',false),current=0,activeSetting=-1,view={},ready=false,dialogMode=''
  let panelOpener=null
  const reducedMotion=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches
  setMuted(muted)
  // Keep full photographs in browser storage without using the small settings quota.
  let previous=0,lastCapture=-Infinity,receiptTimer,noticeTimer,focusTimer
  const subjects=new Image()
  subjects.decoding='async'
  subjects.onload=()=>{
   lens.actors=subjects
   if(images[current].complete&&images[current].naturalWidth)showScene()
  }
  subjects.onerror=()=>{$('loading').textContent='The character artwork could not load.'}
  subjects.src=subjectsSrc
  if(subjects.decode)subjects.decode().catch(()=>{})
  const images=places.map((p,i)=>{
   const img=new Image()
   img.decoding='async'
   img.onload=()=>{if(current===i)showScene()}
   img.onerror=()=>{if(current===i){$('loading').textContent='This scene did not load. Choose another location.'}}
   img.src=sceneArt[p.art]
   if(img.decode)img.decode().catch(()=>{})
   return img
  })
  const place=()=>places[current],habitat=()=>world[current],values=()=>presets[current]
  const announce=s=>{$('announce').textContent=s}
  function notice(text){
   clearTimeout(noticeTimer);$('notice').textContent=text;$('notice').hidden=false
   noticeTimer=setTimeout(()=>$('notice').hidden=true,2400)
  }
  function soundButton(){
   $('soundToggle').innerHTML=icon(muted?'mute':'sound')
   $('soundToggle').setAttribute('aria-pressed',String(!muted))
  }
  function albumButton(){
   $('count').textContent=album.length?String(album.length):''
   $('prints').innerHTML=album.length?'<img alt="" src="'+album[0].src+'">':icon('prints')
   $('album').setAttribute('aria-label','Album, '+album.length+' photos')
  }
  function markFocus(lock=false){
   $('focus').style.left=(view.fx*100)+'%';$('focus').style.top=(view.fy*100)+'%'
   $('focus').classList.toggle('lock',lock&&!reducedMotion())
   clearTimeout(focusTimer)
   if(lock&&!reducedMotion())focusTimer=setTimeout(()=>$('focus').classList.remove('lock'),850)
  }
  function setZoom(z,px=.5,py=.5){
   const ratio=clamp(Math.round(z*10)/10,1,4)
   if(ready&&lens.crop){
     let c=lens.crop
     view.cx=c.x+c.width*(px+(.5-px)*view.zoom/ratio)
     view.cy=c.y+c.height*(py+(.5-py)*view.zoom/ratio)
   }
   view.zoom=ratio
   $('zoom').value=ratio*10;$('zoom').style.setProperty('--level',((ratio-1)*100/3)+'%')
   $('zoom').setAttribute('aria-valuetext',ratio.toFixed(1)+' times')
   $('magnification').textContent=ratio.toFixed(1)+'×'
   $('focal').textContent=Math.round(35*ratio)+'mm'
   $('out').disabled=ratio<=1;$('in').disabled=ratio>=4
   render()
  }
  function updateControls(){
   settings.forEach((_,i)=>{
     $('value'+i).textContent=valueAt(i,values()[i])
     $('setting'+i).setAttribute('aria-label',settings[i].name+' '+valueAt(i,values()[i]))
   })
   const ev=exposure(values(),place().base)
   $('needle').style.left=(50+clamp(ev,-3,3)*100/6)+'%'
   $('needle').style.background=Math.abs(ev)>2?'#ff846b':'var(--gold)'
   $('meter').setAttribute('aria-valuenow',clamp(ev,-3,3))
   $('meter').setAttribute('aria-valuetext',ev===0?'Balanced exposure':Math.abs(ev)+' stops '+(ev>0?'over':'under'))
   render()
  }
  function closePopup(returnFocus=false){
   if(activeSetting<0)return
   const opener=$('setting'+activeSetting)
   opener.setAttribute('aria-expanded','false')
   if(returnFocus)opener.focus({preventScroll:true})
   activeSetting=-1;$('popup').hidden=true
  }
  function showPopup(index,moveFocus=true){
   closePopup()
   activeSetting=index
   const setting=settings[index],currentValue=values()[index]
   $('setting'+index).setAttribute('aria-expanded','true')
   $('popup').innerHTML='<div class="popupIntro"><span>'+setting.name+'</span><button type="button" class="link" id="reset">Reset all</button></div><p>'+setting.hint+'</p><div class="options">'+setting.values.map((_,j)=>'<button type="button" class="option '+(j===currentValue?'chosen':'')+'" aria-pressed="'+(j===currentValue)+'">'+valueAt(index,j)+'</button>').join('')+'</div>'
   $('popup').hidden=false
   $('popup').querySelectorAll('.option').forEach((button,j)=>button.onclick=()=>{
     values()[index]=j;sound('dial');updateControls();showPopup(index)
   })
   $('reset').onclick=()=>{
     presets[current]=[...place().base];sound('dial');updateControls();closePopup(true);notice('Exposure reset')
   }
   if(moveFocus)$('popup').querySelector('.chosen').focus({preventScroll:true})
  }
  function render(){
   if(!ready||!lens.w)return
   const c=lens.render(images[current],habitat(),view,values())
   view.cx=c.x+c.width/2;view.cy=c.y+c.height/2
  }
  function resize(){
   const {width,height}=screenEl.getBoundingClientRect()
   if(width<1||height<1)return
   const scale=clamp(945/Math.max(width,height),.25,1.65)
   lens.resize(Math.round(width*scale),Math.round(height*scale))
   render()
  }
  function showScene(){
   if(!lens.actors)return
   ready=true
   $('loading').hidden=true;$('snap').disabled=false
   resize();previous=performance.now()
  }
  function selectScene(index){
   closePopup();$('receipt').hidden=true;$('notice').hidden=true
   current=index;ready=false
   const dest=place()
   const aspect=screenEl.clientWidth/Math.max(1,screenEl.clientHeight)
   // Open a tall frame with the first walker still in the narrow view.
   // Changing scenes later preserves the walk at the exact point it paused.
   const h=world[index],opening=h.tracks[h.active]
   if(!h.time&&opening.type==='sidewalk'&&aspect<.91){
     const progress=clamp((aspect-.5)*.38,0,.15)
     const inset=opening.side>0?clamp((.60-aspect)*.94,0,.1):0
     opening.age=opening.dur*(opening.toward?.115+progress:.73-progress+inset)
   }
   // Keep the beacon inside tall frames, or compose around the water on narrow phones.
   const coastCenter=aspect<.69?218:clamp(522-aspect*175,320,402)
   const center=aspect<1.25?[318,303,coastCenter,170,396][current]:dest.aim[0]
   const shift=aspect>2.45?clamp((aspect-2.45)*25,0,46):0
   const top=[201+shift,212+shift,175,177+shift*.6,194+shift][current]
   view={zoom:1,cx:center,cy:top,fx:.5,fy:.5}
   screenEl.setAttribute('aria-label',dest.description+' Use arrows to pan, plus or minus to zoom, and Space to take a photo.')
   $('scenes').querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',i===index))
   updateControls();markFocus();setZoom(1)
   $('snap').disabled=true
   $('loading').textContent='Loading scene…';$('loading').hidden=false
   if(images[index].complete&&images[index].naturalWidth)showScene()
   if(images[index].complete&&!images[index].naturalWidth)$('loading').textContent='Scene unavailable'
   announce(dest.name+'. '+dest.description)
  }
  function update(time){
   requestAnimationFrame(update)
   if(!ready||document.hidden||$('modal').open){previous=time;return}
   if(time-previous<1000/30-1)return
   const dt=Math.min(.12,Math.max(0,time-previous)/1000);previous=time
   habitat().step(dt)
   render()
  }
  function move(dx,dy){
   if(!ready)return
   const c=lens.crop
   view.cx=c.x+c.width*(.5+dx);view.cy=c.y+c.height*(.5+dy)
   render()
  }
  function toggleClean(){
   const hide=document.body.classList.toggle('clean')
   $('receipt').hidden=true
   if(hide)notice('Tap anywhere to shoot')
   $('expand').innerHTML=icon(hide?'shrink':'expand')
   $('expand').title=hide?'Show controls (H)':'Hide controls (H)'
   $('expand').setAttribute('aria-label',hide?'Show controls':'Hide controls')
   $('expand').setAttribute('aria-pressed',String(hide))
   resize()
  }
  function quality(ev){
   if(ev===0)return 'Balanced exposure'
   if(Math.abs(ev)<=2)return ev>0?'Bright exposure':'Low-key exposure'
   return ev>0?'Too bright. Try a faster shutter.':'Too dark. Try a slower shutter.'
  }
  function capture(){
   if(loadingAlbum){notice('Opening album…');return}
   if(!ready||performance.now()-lastCapture<380||$('modal').open)return
   lastCapture=performance.now()
   closePopup()
   sound('shot')
   
   const ev=exposure(values(),place().base),seen=habitat().visible(lens.crop)
   const subjects=place().sightings.filter((s,i)=>seen[i]&&Math.abs(ev)<=2)
   const title=subjects.map(s=>s[1]).join(' + ')||place().label
   let src=screenEl.toDataURL('image/webp',.95)
   if(src.startsWith('data:image/png'))src=screenEl.toDataURL('image/jpeg',.95)
   const photo={src,title,location:place().name,values:values().map((v,i)=>valueAt(i,v)),mm:Math.round(35*view.zoom),ev,date:Date.now()}
   if(album.length>=MAX_PHOTOS){
      pending=photo
   }else{
      album.unshift(photo)
      persist(notice)
   }
   albumButton()
   $('flash').classList.remove('shoot');void $('flash').offsetWidth;$('flash').classList.add('shoot')
   $('snap').classList.add('pressed');setTimeout(()=>$('snap').classList.remove('pressed'),180)
   if(pending){fullAlbum();return}
   const msg=quality(ev)
   $('receipt').innerHTML='<img alt="" src="'+photo.src+'"><span><strong>'+title+'</strong><small>'+msg+'</small></span>'
   $('receipt').onclick=()=>detail(0)
   $('receipt').hidden=document.body.classList.contains('clean')
   announce('Photo saved. '+title+'. '+msg)
   clearTimeout(receiptTimer)
   receiptTimer=setTimeout(()=>$('receipt').hidden=true,1900)
   if(!canSave)notice('Session only. Download favorites before closing.')
  }
  let pending=null
  function openPanel(title,html,mode,opener){
   closePopup();$('receipt').hidden=true
   if(!$('modal').open)panelOpener=opener||document.activeElement
   dialogMode=mode
   $('modal').className=mode;$('title').textContent=title;$('contents').innerHTML=html
   if(!$('modal').open)$('modal').showModal()
   $('modal').scrollTop=0;$('close').focus({preventScroll:true})
  }
  function closePanel(){
   $('modal').close()
   dialogMode='';pending=null;previous=performance.now()
   const back=panelOpener
   panelOpener=null
   if(back&&typeof back.focus==='function')back.focus({preventScroll:true})
  }
  function showHelp(){
   openPanel('Fleeting Moments','<div class="helpText"><p><strong>Find a moment</strong>Pick a location. Wait for a break in the clouds, a passing bicycle or a dolphin leaping out of the surf.</p><p><strong>Frame the photo</strong>Drag to pan and tap to focus. Zoom with the slider, mouse wheel or a pinch. Press the yellow shutter or Space. Each shot goes straight to your album.</p><p><strong>Play with light</strong>A wide aperture softens the background. A fast shutter freezes motion. Higher ISO adds brightness and grain. Aim for 0 on the meter. Choose Reset all inside a setting to restore the scene’s exposure.</p><p><strong>Shortcuts</strong>Arrow keys pan, + and − zoom, 1–5 switch locations, G toggles the grid, S toggles sound, H hides the controls for tap-to-shoot mode and A opens your album. Press Esc to go back.</p></div>','help',$('help'))
  }
  function showAlbum(){
   if(loadingAlbum){notice('Opening album…');return}
   const grid=album.map((p,i)=>'<button type="button" data-photo="'+i+'"><img src="'+p.src+'" alt="">'+p.title+'</button>').join('')
   const description=canSave?'Photos stay in this browser. Download the ones you want to keep.':'Photos are in memory only. Download favorites before closing.'
   openPanel('Album · '+album.length+' / '+MAX_PHOTOS,album.length?'<p class="description">'+description+'</p><div class="sheet">'+grid+'</div>':'<div class="empty">'+icon('prints')+'<p>Your album is empty.<br>Take a photo with the yellow shutter.</p><button type="button" id="return" class="primary">Back to camera</button></div>','album',$('album'))
   if(!album.length)$('return').onclick=closePanel
   $('contents').querySelectorAll('[data-photo]').forEach(el=>el.onclick=()=>detail(+el.dataset.photo))
  }
  function download(p){
   const img=new Image()
   img.onload=()=>{
     const c=surface()
     c.width=img.width*2;c.height=img.height*2
     const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.drawImage(img,0,0,c.width,c.height)
     const a=document.createElement('a');a.download='Fleeting-Moments-'+p.location+'-'+p.date+'.png';a.href=c.toDataURL('image/png')
     document.body.append(a);a.click();a.remove()
   }
   img.src=p.src
  }
  function detail(i){
   const p=album[i]
   openPanel(p.title,'<img class="preview" alt="'+p.title+' in '+p.location+'" src="'+p.src+'"><div class="metadata"><span>'+p.location+'</span><span>'+p.mm+'mm</span><span>'+p.values[0]+'</span><span>'+p.values[1]+'s</span><span>ISO '+p.values[2]+'</span></div><p class="description">'+quality(p.ev)+'</p><div class="actionRow"><button type="button" class="secondary" id="back">Album</button><button type="button" class="link danger" id="delete">Delete</button><button type="button" class="primary" id="save">Download</button></div>','detail')
   $('back').onclick=showAlbum
   $('save').onclick=()=>download(p)
   $('delete').onclick=()=>{
     openPanel('Delete this photo?','<p class="description">This removes the photo from your album.</p><div class="actionRow"><button type="button" class="secondary" id="cancel">Keep photo</button><button type="button" class="secondary danger" id="confirm">Delete photo</button></div>','confirm')
     $('cancel').onclick=()=>detail(i)
     $('confirm').onclick=()=>{
       album.splice(i,1);persist(notice);albumButton();showAlbum()
     }
   }
  }
  function fullAlbum(){
   const p=pending
   openPanel('Album full','<img class="preview" alt="'+p.title+'" src="'+p.src+'"><p class="description">This photo has not been saved. Replace your oldest photo, download this one, or close to discard it.</p><div class="actionRow"><button type="button" class="secondary" id="save">Download</button><button type="button" class="primary" id="replace">Replace oldest</button></div>','detail')
   $('save').onclick=()=>download(p)
   $('replace').onclick=()=>{
     album.pop();album.unshift(p);persist(notice);albumButton();closePanel();notice(canSave?'Photo saved':'Session only. Download favorites before closing.')
   }
  }

  function gestures(){
   const points=new Map()
   let start=null,dist=0,ratio=1,moved=false
   const distance=()=>{
    const [a,b]=points.values()
    return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))
   }
   screenEl.addEventListener('pointerdown',e=>{
     if(!ready||e.button!==0)return
     e.preventDefault()
     closePopup();screenEl.setPointerCapture(e.pointerId)
     const p={x:e.clientX,y:e.clientY}
     points.set(e.pointerId,p)
     if(points.size===1){start=p;moved=false}
     else if(points.size===2){moved=true;dist=distance();ratio=view.zoom}
   })
   screenEl.addEventListener('pointermove',e=>{
     if(!points.has(e.pointerId))return
     const p=points.get(e.pointerId),x=e.clientX,y=e.clientY
     points.set(e.pointerId,{x,y})
     if(points.size>1){
      setZoom(ratio*distance()/dist);return
     }
     if(!moved&&Math.hypot(x-start.x,y-start.y)>4)moved=true
     if(moved){
       screenEl.classList.add('drag');move((p.x-x)/screenEl.clientWidth,(p.y-y)/screenEl.clientHeight)
     }
   })
   function release(e){
     if(!points.has(e.pointerId))return
     points.delete(e.pointerId)
     if(points.size===0){
       screenEl.classList.remove('drag')
       if(!moved&&e.type==='pointerup'){
         if(document.body.classList.contains('clean')){capture();return}
         const b=screenEl.getBoundingClientRect()
         view.fx=clamp((e.clientX-b.left)/b.width,.055,.945)
         view.fy=clamp((e.clientY-b.top)/b.height,.085,.915)
         sound('focus');markFocus(true);render()
       }
     }
   }
   for(let event of ['pointerup','pointercancel','lostpointercapture'])screenEl.addEventListener(event,release)
   screenEl.addEventListener('wheel',e=>{
     if(!ready)return
     e.preventDefault()
     const b=screenEl.getBoundingClientRect()
     setZoom(view.zoom-Math.sign(e.deltaY)*.1,(e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height)
   },{passive:false})
  }
  function keys(e){
   if(e.ctrlKey||e.altKey||e.metaKey||$('modal').open)return
   const key=e.key.toLowerCase()
   if(e.target.tagName==='INPUT'&&key.startsWith('arrow'))return
   if(key==='escape'){
     if(activeSetting!==-1)closePopup(true)
     else if(document.body.classList.contains('clean'))toggleClean()
     else $('receipt').hidden=true
     return
   }
   if(key===' '){
     if(e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible')&&e.target.id!=='snap'&&e.target.dataset.keyFocus)return
     e.preventDefault()
     if(!e.repeat)capture()
     return
   }
   const pans={arrowleft:[-.05,0],arrowright:[.05,0],arrowup:[0,-.05],arrowdown:[0,.05]}
   if(pans[key]){
     e.preventDefault();move(...pans[key]);return
   }
   if(key==='+'||key==='='||key==='-'){
     e.preventDefault();setZoom(view.zoom+(key==='-'?-.1:.1));return
   }
   if(e.repeat)return
   if(['1','2','3','4','5'].includes(key))selectScene(+key-1)
   if(key==='a')showAlbum()
   if(key==='g')$('gridToggle').click()
   if(key==='s')$('soundToggle').click()
   if(key==='h'){closePopup();toggleClean()}
   if(key==='?')showHelp()
  }
  document.querySelectorAll('[data-icon]').forEach(i=>i.innerHTML=bitmap(i.dataset.icon))
  $('scenes').innerHTML=places.map(p=>'<button type="button">'+icon(p.art)+p.name+'</button>').join('')
  $('scenes').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{sound('dial');selectScene(i)})
  $('ticks').innerHTML='<b></b>'.repeat(25)
  $('settings').innerHTML=settings.map((s,i)=>'<button type="button" class="setting" id="setting'+i+'" aria-controls="popup" aria-expanded="false"><span class="legend">'+icon(s.glyph)+s.name.toUpperCase()+'</span><span class="reading"><span id="value'+i+'"></span>'+icon('up')+'</span></button>').join('')
  settings.forEach((s,i)=>{
   $('setting'+i).onclick=()=>{
    sound('dial')
    if(activeSetting===i)closePopup(true)
    else showPopup(i)
   }
  })
  $('gridToggle').onclick=()=>{
   $('grid').hidden=!$('grid').hidden
   $('gridToggle').setAttribute('aria-pressed',String(!$('grid').hidden));sound('dial')
  }
  $('soundToggle').onclick=()=>{
   muted=!muted;setMuted(muted);write('-muted',muted);soundButton();if(!muted)sound('focus')
  }
  $('expand').onclick=toggleClean
  $('close').onclick=closePanel
  $('modal').oncancel=e=>{e.preventDefault();closePanel()}
  $('modal').onclick=e=>{
   const b=$('modal').getBoundingClientRect()
   if(e.target===$('modal')&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))closePanel()
  }
  $('help').onclick=showHelp;$('album').onclick=showAlbum;$('snap').onclick=capture
  $('zoom').oninput=e=>setZoom(+e.target.value/10)
  $('out').onclick=()=>{sound('dial');setZoom(view.zoom-.2)}
  $('in').onclick=()=>{sound('dial');setZoom(view.zoom+.2)}
  let tabbing=false
  document.addEventListener('keydown',e=>{if(e.key==='Tab')tabbing=true;keys(e)})
  document.addEventListener('focusin',e=>{
   if(e.target.tagName==='BUTTON')e.target.dataset.keyFocus=tabbing?'1':''
  })
  document.addEventListener('pointerdown',e=>{
   tabbing=false
   if(e.target.closest('button'))e.target.closest('button').dataset.keyFocus=''
   if(!e.target.closest('#popup,#settings'))closePopup()
  })
  document.addEventListener('visibilitychange',()=>previous=performance.now())
  new ResizeObserver(resize).observe(screenEl)
  gestures();soundButton();albumButton();selectScene(0);requestAnimationFrame(update)
  restore().finally(()=>{finishLoadingAlbum();albumButton()})
}
