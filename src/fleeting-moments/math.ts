// The world is measured in 640 × 360 scene pixels. Positions in the album
// are resolved against the exact crop and instant displayed by the camera.
export const W=640,H=360
export const clamp=(x: number,a: number,b: number)=>Math.max(a,Math.min(x,b))
export const rand=(a: number,b: number)=>a+(b-a)*Math.random()
export const pick=<T,>(arr: T[]): T=>arr[Math.floor(Math.random()*arr.length)]
export const sin=Math.sin,cos=Math.cos,round=Math.round,pi=Math.PI
export const wrap=(n: number,a: number)=>(n%a+a)%a
export const noiseAt=(i: number)=>wrap(Math.sin(i*78.233+43.18)*43758.5453,1)
