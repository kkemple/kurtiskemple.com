export type SceneArt = "street" | "nature" | "coast" | "night" | "tokyo"

export type Place = {
  name: string
  art: SceneArt
  base: number[]
  aim: number[]
  label: string
  description: string
  sightings: string[][]
}
export type Setting = {
  name: string
  glyph: string
  values: number[]
  format: (x: number) => string
  hint: string
}
export const places: Place[]=[
  {name:'Street',art:'street',base:[4,6,1],aim:[320,199],label:'Sunset district',
   description:'A hillside shopping street at sunset. An orange sun hangs above an avenue of small shops, power lines and glowing lanterns.',
   sightings:[
    ['cat','Street cat'],['walker','Evening stroll'],
    ['swallow','Swallow'],
    ['balloon','Lost balloon'],['cycle','Evening ride'],['sidewalk','Walking home']
   ]},
  {name:'Nature',art:'nature',base:[5,6,0],aim:[330,186],label:'Alpine lake',
   description:'A mountain lake edged by evergreens, a small cabin, wildflowers and a woodland path.',
   sightings:[
    ['fox','Red fox'],
    ['duck','Mallard'],
    ['butterfly','Butterfly']
   ]},
  {name:'Coast',art:'coast',base:[5,7,0],aim:[300,179],label:'Beacon cove',
   description:'A white lighthouse on a headland above a turquoise bay. A bright beach curves around the water.',
   sightings:[
    ['boat','Sailboat'],
    ['gull','Seagull'],
    ['dolphin','Dolphin']
   ]},
  {name:'Night',art:'night',base:[2,2,4],aim:[260,153],label:'Moonrise hill',
   description:'The Milky Way and a crescent moon over a lakeside town. A large tree stands on the hillside.',
   sightings:[
    ['meteor','Shooting star'],
    ['lantern','Sky lantern'],
    ['bat','Bat'],['ferry','Last ferry']
   ]},
  {name:'Tokyo',art:'tokyo',base:[3,4,3],aim:[383,174],label:'Tokyo after rain',
   description:'Tokyo Tower glows above a wet crossing. Pedestrians follow the sidewalks and cross the neon reflections under umbrellas.',
   sightings:[['walker','Red umbrella'],['taxi','Tokyo taxi'],['cycle','Midnight ride'],['sidewalk','After the rain']]
   }
]
export const settings: Setting[]=[
 {name:'Aperture',glyph:'aperture',values:[1.4,2,2.8,4,5.6,8,11,16,22],format:x=>'f/'+x,
  hint:'A lower f-number lets in more light and softens details away from your focus point. Tap in the scene to focus.'},
 {name:'Shutter',glyph:'shutter',values:[4,8,15,30,60,125,250,500,1000,2000,4000],format:x=>'1/'+x,
  hint:'A fast shutter freezes moving subjects. A slower shutter lets in more light and leaves a trail of motion.'},
 {name:'ISO',glyph:'iso',values:[100,200,400,800,1600,3200,6400],format:x=>''+x,
  hint:'Higher ISO brightens a dark scene and adds grain. Keep it low in bright light for a cleaner photo.'}
]
export const valueAt=(n: number,i: number)=>settings[n].format(settings[n].values[i])
export const exposure=(a: number[],b: number[])=>b[0]-a[0]+b[1]-a[1]+a[2]-b[2]
