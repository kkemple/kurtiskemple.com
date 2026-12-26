// @ts-nocheck
// Little bitmaps for the camera body and its controls.
const colours = {
  '#':'currentColor', K:'#13131f', k:'#27243c', d:'#41425a', m:'#76778d', a:'#b6b3c1', w:'#fff8e8', W:'#ffffff',
  y:'#ffd456', l:'#fff39c', o:'#ed8a34', r:'#e35346', R:'#9f3848',p:'#ed83ab',P:'#98508c',
  v:'#a999f2',V:'#6362ac',B:'#393c7b',b:'#5685db',s:'#92ceff',c:'#98f0ff',t:'#32b8d4',T:'#1668a2',
  G:'#216652',g:'#5cbe65',L:'#b2e770',h:'#427850',n:'#764455'
}
const maps={
camera:[
'        kkkkkkk         ',
'       kwwwwwwwk        ',
'  kkkk kwdddddwk  kkkk  ',
'  koorkwwwwwwwwwkkwaak  ',
' kllllllllllllllllllllk ',
' klyyyyyykkkkkkyyywwyyk ',
' klyyyykkwaaaawkkyaayyk ',
' klyyykwadkkkkdawkoyyyk ',
' kyyykmakksbbBkkamkyyyk ',
' kyyykadkWWsBVkkdakyyyk ',
' kyyykadkWsBBVkkdakyyyk ',
' kyyykadkbBBkVvkdakyyyk ',
' kyyykoakkVVvvkkamkyyyk ',
' koyyykmadkkkkdamkoyyok ',
' kooyyokkmmaaamkkoyyoOk '.replace('O','o'),
' koooooookkkkkkoooooook ',
'  kkkkkkkkkkkkkkkkkkkk  '],
street:[
'         K      ',
'  K    KKKKK    ',
' KKK   KVvvK    ',
' KbK   KVlwK    ',
' KbKKKKKVvvK    ',
' KbKsbbKVlwKKK  ',
' KbKbybKVvvKyrK ',
' KbKbwbKVlwKyrK ',
' KbKbbbKVvvKyrK ',
' KbKbybKVlwKyrK ',
' KbKKKKKKKKKKKK ',
' KKrlrlrlrlrlrK ',
'  KrrRrrRrrRrrK ',
'  KnwwKyyKwwwnK ',
'  KnccKnoKcccnK ',
' KKKKKKKKKKKKKK '],
nature:[
'        K       ',
'       KLK      ',
'       KgK      ',
'      KLggK     ',
'     KLLgghK    ',
'   KKKLggGhKKK  ',
'   KLggggGGGhK  ',
'    KLggggGhK K ',
' K KLLggggGhKKgK',
'KgKLLgggGGGGhKgK',
'KghKKLgggGKKKghK',
'KhKLLggggGGGhKhK',
' KKKKKKnnKKKKKK ',
'      KonK      ',
'  KKKKKnnKKKKK  ',
'  KhghghghghgK  '],
coast:[
'          KKK   ',
'        KKwwwK  ',
'       KwcccswK ',
'      KwwsttcwK ',
'     KwcstTtKcK ',
'    KwwstTTK K  ',
'    KwstTBK     ',
'   KwcstTTK     ',
'  KwwstTTTbK    ',
' KKcstttTTTbK K ',
'KwccctttttttKKwK',
' KwwwccwwwwccwK ',
' KtttccctttcccK ',
'  KTTtttTTTttK  ',
'   KKKKKKKKKK   '],
night:[
'        KK      ',
'      KKyK   w  ',
'    KKlyK   www ',
'   KlyyK     w  ',
'  KlyyyK        ',
'  KlyyyK        ',
' KlyyyyK  w     ',
' KlyyyyK www    ',
' KlyyyyoK w   KK',
' KlyyyyyoKKKKyyK',
'  KyyyyyyyyyyyK ',
'  KoyyyyyyyyyyK ',
'   KoyyyyyyyoK  ',
'    KKoooooKK   ',
'      KKKKK     '],
grid:['#############','#   #   #   #','#   #   #   #','#   #   #   #','#############','#   #   #   #','#   #   #   #','#   #   #   #','#############','#   #   #   #','#   #   #   #','#   #   #   #','#############'],
sound:['      ##     ','     ###  #  ','    ####   # ','   ##### # # ','########  # #','########  # #','########  # #','########  # #','########  # #','   ##### # # ','    ####   # ','     ###  #  ','      ##     '],
mute:['      ##     ','     ###     ','    ####     ','   ##### #  #','######## #  #','########  ## ','########  ## ','######## #  #','######## #  #','   #####     ','    ####     ','     ###     ','      ##     '],
help:['    #####    ','  ##     ##  ',' #         # ',' #   ###   # ','#   #   #   #','#       #   #','#      #    #','#     #     #','#           #',' #    #    # ',' #         # ','  ##     ##  ','    #####    '],
tokyo:[
'         p       ',
'         y       ',
'        oro      ',
'        oro      ',
' K     KyyyK     ',
'KpK    KrrrK   K ',
'KpK K KKwwwKK KtK',
'KvKKbK KrrrK  KcK',
'KpKKsKKyyKyyK KtK',
'KvKKbKKorKroKKKsK',
'KPKKcKoyKKKyokKbK',
'KpKKsKwwwwwwwKKcK',
'KPKKbKrKKKKKrKKtK',
'KKKKoyKKKKKKKyoKK',
'KBBKyrKBKvKBKryKK',
'KKKKKKKKKKKKKKKKK'],
expand:['#####    #####','#####    #####','##          ##','##          ##','##          ##','              ','              ','              ','              ','##          ##','##          ##','##          ##','#####    #####','#####    #####'],
shrink:['   ##    ##   ','   ##    ##   ','   ##    ##   ','#####    #####','#####    #####','              ','              ','              ','              ','#####    #####','#####    #####','   ##    ##   ','   ##    ##   ','   ##    ##   '],
focus:['####     ####','#           #','#           #','#           #','     ###     ','    #####    ','    #####    ','    #####    ','     ###     ','#           #','#           #','#           #','####     ####'],
down:['##     ##',' ##   ## ','  ## ##  ','   ###   ','    #    '],
up:['    #    ','   ###   ','  ## ##  ',' ##   ## ','##     ##'],
aperture:['    #####    ','  ###### ##  ',' ####### ##  ','  ##### #### ','##  ### #####','####     ####','#####   #####','####     ####','##### ###  ##',' #### #####  ','  ## ####### ','  ## ######  ','    #####    '],
shutter:['    #####    ','      #      ','    #####  ##','  ##     ### ',' #    #    # ',' #    #    # ','#     #     #','#     #     #','#      #    #',' #      #  # ',' #         # ','  ##     ##  ','    #####    '],
iso:['    #####    ','  #########  ',' #######  ## ',' #######  ## ','#######   ###','######    ###','#####     ###','####      ###','###       ###',' ##      ### ',' ##     #### ','  #########  ','    #####    '],
zoom:['    ####      ','  ##    ##    ',' #        #   ',' #        #   ','#          #  ','#          #  ','#          #  ','#          #  ',' #        #   ',' #        #   ','  ##    ####  ','    ####  ### ','           ###','            ##'],
minus:['#########','#########'],plus:['    #    ','    #    ','    #    ','    #    ','#########','    #    ','    #    ','    #    ','    #    '],
close:['##       ##',' ##     ## ','  ##   ##  ','   ## ##   ','    ###    ','     #     ','    ###    ','   ## ##   ','  ##   ##  ',' ##     ## ','##       ##'],
prints:['   aaaaaaaaaaaaaaa','   aaaaaaaaaaaaaaa','                  ','wwwwwwwwwwwwwwww  ','wBBBBVVvvvvvvvsw  ','wBBVvvvvppllpssw  ','wVvvvpppppllpppw  ','wvvvpppppppppppw  ','wpppppRpppppRppw  ','wpppRkkRpRkkkRRw  ','wRpRkkkkRkkkkkkw  ','wkkkdkkddkkkkkkw  ','wkkkdddddkkkdddw  ','wwwwwwwwwwwwwwww  ','wwwwwwwwwwwwwwww  ']
}
maps.shutterButton=Array.from({length:48},(_,y)=>Array.from({length:48},(_,x)=>{
  const r=Math.hypot(x-23.5,y-23.5), d=Math.hypot(x-23.5,y-21.5)
  return r>24?' ':r>22?(y<20?'W':y<36?'w':'a'):r>19?'K':r>18?'n':d>18?'o':d>16.5&&y<18?'l':y>35?'o':'y'
}).join(''))
export function bitmap(key){
  let rows=maps[key], width=Math.max(...rows.map(v=>v.length)),paths={}
  rows.forEach((row,y)=>[...row].forEach((c,x)=>{
    if(c===' ')return
    paths[c]=(paths[c]||'')+'M'+x+' '+y+'h1v1h-1z'
  }))
  return '<svg aria-hidden="true" viewBox="0 0 '+width+' '+rows.length+'" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg">'+Object.entries(paths).map(([c,p])=>'<path fill="'+colours[c]+'" d="'+p+'"/>').join('')+'</svg>'
}
export const icon=k=>'<i data-icon="'+k+'">'+bitmap(k)+'</i>'


