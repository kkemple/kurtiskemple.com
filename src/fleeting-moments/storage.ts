// @ts-nocheck
export const storageKey='fleeting-moments-v1'
export const read=(key,otherwise)=>{
 try{return JSON.parse(localStorage.getItem(storageKey+key))??otherwise}catch{return otherwise}
}
export const write=(key,data)=>{
 try{localStorage.setItem(storageKey+key,JSON.stringify(data));return true}catch{return false}
}
export const safePhoto=p=>p&&/^data:image\/(webp|png|jpeg);base64,[a-zA-Z0-9+/]+=*$/.test(p.src)&&
 [p.location,p.title,...(Array.isArray(p.values)?p.values:[])].every(t=>typeof t==='string'&&!/[<>"&]/.test(t))&&Array.isArray(p.values)&&Number.isFinite(p.mm)&&Number.isFinite(p.date)
export const album=[]
export const MAX_PHOTOS=24
export let albumsDB=null,loadingAlbum=true,storageProblem=false,canSave=true
export function restore(){
 return new Promise(resolve=>{
   const fallback=()=>{
    const saved=read('-album',[])
    if(Array.isArray(saved))album.push(...saved.filter(safePhoto).slice(0,MAX_PHOTOS))
    resolve()
   }
   try{
     const request=indexedDB.open(storageKey,1)
     request.onupgradeneeded=()=>request.result.createObjectStore('photos')
     request.onerror=fallback
     request.onsuccess=()=>{
       try{
        albumsDB=request.result
        const query=albumsDB.transaction('photos').objectStore('photos').get('album')
        query.onsuccess=()=>{
          if(Array.isArray(query.result)){
            album.push(...query.result.filter(safePhoto).slice(0,MAX_PHOTOS))
            resolve()
          }else fallback()
        }
        query.onerror=fallback
       }catch{fallback()}
     }
   }catch{fallback()}
 })
}
export function persist(notice){
 const fallback=()=>{
  canSave=write('-album',album)
  if(!canSave)notice('Session only. Download favorites before closing.')
 }
 if(!albumsDB||storageProblem){fallback();return}
 try{
  const tx=albumsDB.transaction('photos','readwrite')
  tx.objectStore('photos').put(album,'album')
  tx.oncomplete=()=>{canSave=true}
  tx.onabort=()=>{storageProblem=true;canSave=false;notice('Session only. Download favorites before closing.')}
 }catch{canSave=false;notice('Session only. Download favorites before closing.')}
}
export function finishLoadingAlbum(){loadingAlbum=false}
