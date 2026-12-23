// Voxel models: plain data, so adding or reshaping one never touches the renderer.
//
// A part is [x0,y0,z0, x1,y1,z1, colour, options]. Props use tile-local units
// (the tile spans 0..1 in x and z, y is up from the floor). People and vehicles
// use units around their own origin (feet / centre on the ground) facing +x.
// options: e (emissive 0..1, glows at night), mat (see MAT), swing (+1/-1 limb
// swings with the walk cycle around `pivot`), light (this part is a light source:
// [r,g,b, radius]).
//
// Add a model: PROPS.myThing=[[...],[...]]. A prop letter in a floor plan or a
// zone entity `look` with that name is drawn with it. Unknown names get a crate
// and tests/gl.mjs fails, so every look in content has a model.
export const MAT={plain:0,facade:1,wall:2,window:3,glass:4,screen:5,roof:6,leaf:7,metal:8}
const ink='#101729',snow='#f8f0ce',mint='#66f6ca',gold='#ffd170',red='#fa776f',sky='#76cbff',wood='#835440',dark='#1b2233'
const P=(x0,y0,z0,x1,y1,z1,c,o)=>o?[x0,y0,z0,x1,y1,z1,c,o]:[x0,y0,z0,x1,y1,z1,c]
const legs=(y,c=ink,i=.08)=>[P(i,0,i,i+.06,y,i+.06,c),P(1-i-.06,0,i,1-i,y,i+.06,c),P(i,0,1-i-.06,i+.06,y,1-i,c),P(1-i-.06,0,1-i-.06,1-i,y,1-i,c)]
const monitor=(x,col,e=.8)=>[P(x-.17,.5,.22,x+.17,.84,.28,dark),P(x-.14,.53,.28,x+.14,.81,.3,col,{e,mat:MAT.screen}),P(x-.03,.45,.23,x+.03,.52,.27,ink)]
const shelfRows=(cols,frame)=>{
 const out=[P(.05,0,.28,.95,1.62,.72,frame)]
 for(let j=0;j<4;j++){
  const y=.12+j*.38
  out.push(P(.09,y,.6,.91,y+.03,.74,'#ffffff30'))
  for(let i=0;i<5;i++)out.push(P(.11+i*.16,y+.03,.62,.11+i*.16+.13,y+.24+((i+j)%3)*.04,.75,cols[(i+j)%cols.length]))
 }
 return out
}
// an open boat hull from (x0,z0) to (x1,z1): floor, four low sides and a seat; `along`
// is true when the keel runs along x (otherwise along z)
function hullBox(x0,z0,x1,z1,color,along=false){
 const t=.05,h=.24,wood='#6b4a32'
 return [P(x0+t,-.04,z0+t,x1-t,.05,z1-t,wood),P(x0,-.04,z0,x1,h,z0+t,color),P(x0,-.04,z1-t,x1,h,z1,color),P(x0,-.04,z0,x0+t,h,z1,color),P(x1-t,-.04,z0,x1,h,z1,color),
  along?P((x0+x1)/2-.07,.1,z0,(x0+x1)/2+.07,.15,z1,'#d8c6ad'):P(x0,.1,(z0+z1)/2-.07,x1,.15,(z0+z1)/2+.07,'#d8c6ad')]
}
export const PROPS={
 desk:[...legs(.42,ink),P(.04,.42,.12,.96,.5,.88,wood),...monitor(.5,sky),P(.3,.5,.55,.7,.52,.72,'#b1baca')],
 console:[...legs(.42,ink),P(.02,.42,.1,.98,.5,.9,'#2a3550'),...monitor(.2,mint),...monitor(.5,mint),...monitor(.8,mint),P(.25,.5,.6,.75,.52,.78,'#b1baca')],
 laptop:[...legs(.42),P(.08,.42,.18,.92,.5,.82,wood),P(.3,.5,.4,.7,.52,.7,'#c9d2df'),P(.3,.52,.36,.7,.76,.4,'#c9d2df'),P(.33,.55,.4,.67,.73,.41,mint,{e:.7,mat:MAT.screen})],
 screen:[P(.04,0,.4,.12,1.1,.6,ink),P(.88,0,.4,.96,1.1,.6,ink),P(.02,.7,.38,.98,1.62,.6,dark),P(.06,.74,.6,.94,1.58,.62,mint,{e:.85,mat:MAT.screen})],
 rack:[P(.1,0,.12,.9,1.75,.88,'#26314a',{mat:MAT.metal}),...[.3,.6,.9,1.2,1.5].flatMap((y,i)=>[P(.15,y,.88,.85,y+.18,.9,'#151d30'),P(.2,y+.06,.9,.3,y+.1,.91,i%2?red:mint,{e:1}),P(.36,y+.06,.9,.46,y+.1,.91,mint,{e:1})])],
 books:shelfRows([sky,gold,red,mint,'#c8323c',snow],'#955c41'),
 shelf:shelfRows([red,gold,mint,sky],'#47475c'),
 plant:[P(.32,0,.32,.68,.32,.68,'#d06e4e'),P(.22,.3,.22,.78,.7,.78,'#278369',{mat:MAT.leaf}),P(.3,.65,.3,.7,.95,.7,'#4abb78',{mat:MAT.leaf})],
 tree:[P(.4,0,.4,.6,.8,.6,'#79463b'),P(.08,.7,.08,.92,1.45,.92,'#176358',{mat:MAT.leaf}),P(.16,1.4,.16,.84,2,.84,'#278369',{mat:MAT.leaf}),P(.28,1.95,.28,.72,2.35,.72,'#4abb78',{mat:MAT.leaf})],
 bed:[P(.06,0,.04,.94,.32,.96,'#5b4334'),P(.08,.32,.06,.92,.46,.94,snow),P(.14,.46,.08,.86,.56,.3,'#a2bcd2'),P(.08,.46,.34,.92,.52,.94,red),P(.06,0,.02,.94,.72,.08,'#5b4334')],
 med:[P(.1,0,.05,.9,.5,.95,'#9aa6ba',{mat:MAT.metal}),P(.08,.5,.04,.92,.62,.96,mint),P(.14,.62,.08,.86,.7,.32,snow)],
 sofa:[P(.04,0,.15,.96,.42,.85,'#9b4855'),P(.04,.42,.15,.96,.9,.34,'#9b4855'),P(.04,.42,.15,.16,.62,.85,'#9b4855'),P(.84,.42,.15,.96,.62,.85,'#9b4855'),P(.17,.42,.36,.83,.5,.84,'#e67e6b')],
 table:[...legs(.44),P(.04,.44,.04,.96,.52,.96,wood),P(.2,.52,.25,.45,.54,.5,snow),P(.6,.52,.4,.72,.64,.52,mint)],
 box:[P(.06,0,.06,.94,.5,.94,'#dc924e'),P(.44,0,.05,.56,.51,.95,gold),P(.18,.5,.18,.78,.9,.78,'#c47e3e'),P(.45,.5,.17,.51,.91,.79,gold)],
 generator:[P(.06,0,.12,.94,.95,.88,'#859054',{mat:MAT.metal}),P(.14,.55,.88,.62,.82,.9,ink),P(.18,.6,.9,.5,.74,.91,mint,{e:.8}),...[.15,.25,.35].map(y=>P(.14,y,.88,.86,y+.04,.9,ink)),P(.62,.95,.3,.82,1.25,.5,'#45516b')],
 ups:[P(.12,0,.14,.88,1.05,.86,'#344768',{mat:MAT.metal}),P(.2,.7,.86,.8,.92,.88,ink),P(.24,.74,.88,.6,.88,.89,mint,{e:.8}),P(.7,.8,.88,.76,.84,.89,gold,{e:1})],
 counter:[P(0,0,.1,1,.82,.9,'#485f79'),P(-.01,.82,.06,1.01,.9,.94,'#a8bdd1'),P(0,.1,.9,1,.16,.92,snow)],
 vault:[P(.06,0,.06,.94,1.3,.94,'#8bafbf',{mat:MAT.metal}),P(.18,.2,.94,.82,1.1,.96,'#25476b'),P(.46,.5,.96,.54,.8,.99,gold,{e:.3}),P(.38,.6,.96,.62,.68,.99,gold,{e:.3})],
 tank:[P(.12,0,.25,.88,1.3,.75,'#8bafbf',{mat:MAT.metal}),P(.25,0,.12,.75,1.3,.88,'#8bafbf',{mat:MAT.metal}),P(.3,1.3,.3,.7,1.42,.7,'#25476b'),P(.3,.5,.88,.7,.6,.9,sky,{e:.6})],
 // an open park fence: two posts and two rails, low enough to see over
 parkfence:[P(.0,0,.44,.1,.62,.56,'#5b4a3c'),P(.9,0,.44,1,.62,.56,'#5b4a3c'),P(0,.48,.46,1,.55,.54,'#7a6450'),P(0,.24,.46,1,.31,.54,'#7a6450')],
 // a yard's security fence: steel posts, a mesh panel and an anti-climb top rail
 meshfence:[P(.0,0,.44,.08,1.6,.56,'#7d8794',{mat:MAT.metal}),P(.92,0,.44,1,1.6,.56,'#7d8794',{mat:MAT.metal}),P(0,1.52,.46,1,1.6,.54,'#5b6470'),P(0,.05,.49,1,1.5,.51,'#9aa6b4',{mat:MAT.glass})],
 fence:[P(.0,0,.44,.08,1.3,.56,'#94aaba'),P(.92,0,.44,1,1.3,.56,'#94aaba'),P(0,1.22,.46,1,1.3,.54,'#345165'),P(0,.08,.47,1,1.22,.53,'#91b6bd',{mat:MAT.glass})],
 bollard:[P(.34,0,.34,.66,.85,.66,gold),P(.33,.25,.33,.67,.33,.67,ink),P(.33,.55,.33,.67,.63,.67,ink)],
 locker:[P(.04,0,.2,.49,1.7,.8,'#526b8c',{mat:MAT.metal}),P(.51,0,.2,.96,1.7,.8,'#526b8c',{mat:MAT.metal}),P(.36,.85,.8,.42,.98,.82,gold),P(.83,.85,.8,.89,.98,.82,gold),...[1.4,1.48,1.56].flatMap(y=>[P(.12,y,.8,.4,y+.03,.81,ink),P(.59,y,.8,.87,y+.03,.81,ink)])],
 board:[P(.1,0,.45,.16,1.5,.55,ink),P(.84,0,.45,.9,1.5,.55,ink),P(.04,.6,.42,.96,1.5,.5,'#8a5a3c'),P(.08,.64,.5,.92,1.46,.52,'#d8c39a'),P(.14,1.1,.52,.36,1.32,.53,snow),P(.5,1.0,.52,.72,1.22,.53,'#f5e07a'),P(.24,.74,.52,.46,.96,.53,'#a7d4f5'),P(.6,.7,.52,.84,.9,.53,'#f7b2a8')],
 tv:[P(.3,0,.35,.7,.45,.65,wood),P(.05,.45,.42,.95,1.15,.52,dark),P(.09,.49,.52,.91,1.11,.53,sky,{e:.9,mat:MAT.screen})],
 pc:[...legs(.42),P(.04,.42,.12,.96,.5,.88,'#6b5a4c'),...monitor(.42,'#15293f',.2),P(.72,.5,.25,.9,.92,.7,'#344260'),P(.75,.75,.7,.87,.78,.71,gold,{e:1})],
 pcLive:[...legs(.42),P(.04,.42,.12,.96,.5,.88,'#6b5a4c'),...monitor(.42,mint,1),P(.72,.5,.25,.9,.92,.7,'#344260'),P(.75,.75,.7,.87,.78,.71,red,{e:1})],
 treadmill:[P(.08,0,.1,.92,.18,.9,'#3b4256'),P(.12,.18,.14,.88,.2,.86,ink),P(.75,.18,.15,.82,1.05,.22,'#56607a'),P(.75,.18,.78,.82,1.05,.85,'#56607a'),P(.7,1,.15,.9,1.12,.85,'#56607a'),P(.78,1.12,.4,.86,1.2,.6,mint,{e:.8})],
 weights:[P(.1,.3,.45,.9,.36,.55,'#9aa4b5'),P(.06,.1,.36,.18,.56,.64,'#2c3142'),P(.82,.1,.36,.94,.56,.64,'#2c3142'),P(.3,0,.2,.7,.25,.8,'#5a6275')],
 camera:[P(.45,0,.45,.55,1.75,.55,'#7691a9'),P(.3,1.65,.35,.75,1.88,.65,snow),P(.72,1.7,.42,.8,1.82,.58,'#38507a'),P(.36,1.9,.42,.44,1.94,.5,red,{e:1})],
 reader:[P(.45,0,.45,.55,1.05,.55,ink),P(.32,.95,.42,.68,1.32,.58,'#344766'),P(.37,1.18,.58,.63,1.26,.6,sky,{e:1})],
 sensor:[P(.36,0,.36,.64,.5,.64,'#627994'),P(.32,.5,.32,.68,.8,.68,snow),P(.42,.62,.68,.58,.72,.7,red,{e:1})],
 clipboard:[P(.2,0,.3,.8,.85,.7,'#915e42'),P(.26,.85,.34,.74,.88,.66,snow),P(.32,.88,.4,.62,.9,.48,'#48557a'),P(.32,.88,.52,.56,.9,.56,red)],
 coffee:[P(.2,0,.25,.8,1.15,.75,'#3a3f52',{mat:MAT.metal}),P(.3,.75,.75,.7,.95,.77,red,{e:.5}),P(.38,.3,.75,.62,.55,.8,snow)],
 lamp:[P(.44,0,.44,.56,2.5,.56,'#2a3346'),P(.3,2.4,.3,.7,2.62,.7,'#2a3346'),P(.34,2.3,.34,.66,2.42,.66,gold,{e:1,light:[1,.86,.55,4.2]})],
 floorlamp:[P(.4,0,.4,.6,.06,.6,'#2a3346'),P(.47,0,.47,.53,1.3,.53,'#2a3346'),P(.33,1.25,.33,.67,1.5,.67,'#f3dca0',{e:1,light:[1,.86,.6,2.6]})],
 stop:[P(.1,0,.12,.18,1.9,.2,'#2a3346'),P(.82,0,.12,.9,1.9,.2,'#2a3346'),P(.05,1.9,.05,.95,2,.85,'#2a3346'),P(.12,.4,.14,.88,.48,.4,'#56607a'),P(.12,1.1,.12,.88,1.85,.14,'#cdecff',{mat:MAT.glass}),P(.92,1.2,.4,1.02,1.7,.7,sky,{e:.8})],
 bench:[P(.06,.3,.3,.94,.38,.7,'#8a5a3c'),P(.06,.38,.62,.94,.7,.7,'#6d4630'),P(.1,0,.34,.16,.3,.66,ink),P(.84,0,.34,.9,.3,.66,ink)],
 bikerack:[...[.15,.45,.75].flatMap(x=>[P(x,0,.3,x+.06,.5,.36,'#9aa4b5'),P(x,0,.64,x+.06,.5,.7,'#9aa4b5'),P(x,.46,.3,x+.06,.52,.7,'#c9d2df')])],
 forsale:[P(.45,0,.45,.55,1.1,.55,'#6b3f2c'),P(.1,.7,.48,.9,1.25,.52,snow),P(.18,.95,.52,.82,1.05,.53,red)],
 sold:[P(.45,0,.45,.55,1.1,.55,'#6b3f2c'),P(.1,.7,.48,.9,1.25,.52,mint),P(.18,.95,.52,.82,1.05,.53,ink)],
 cell:[...[.1,.35,.6,.85].map(x=>P(x,0,.45,x+.05,1.8,.55,'#94a6b6')),P(0,1.75,.44,1,1.85,.56,ink)],
 crate:[P(.1,0,.1,.9,.8,.9,'#8a6a50')],
 pumpkin:[P(.3,0,.3,.7,.32,.7,'#f08a2c'),P(.46,.32,.46,.54,.4,.54,'#3f7a3a')],
 wreath:[P(.3,.3,0,.7,.7,.06,'#2f8d5a'),P(.46,.55,.05,.54,.65,.08,red)],
 // a ladder up the back wall to the roof (Lantern Mesh hosts)
 // the rowing boats tied up at a jetty (the jetty tile is 0..1; the boats lie on the water east of it)
 boats:[P(.78,0,.08,.9,1.1,.2,'#5b4a3c'),P(.62,.82,.1,1.06,1.06,.14,'#f3ead8'),...hullBox(1.08,.06,1.52,1.02,'#c25b3c'),...hullBox(1.6,.12,2.04,1.08,'#3f7fb0')],
 hatch:[P(.22,0,.02,.28,2.1,.08,'#9aa4b5',{mat:MAT.metal}),P(.72,0,.02,.78,2.1,.08,'#9aa4b5',{mat:MAT.metal}),...[.3,.6,.9,1.2,1.5,1.8].map(y=>P(.28,y,.03,.72,y+.05,.07,'#c9d2df')),P(.2,2.05,0,.8,2.2,.3,'#3b4256'),P(.44,1.3,.08,.56,1.42,.1,mint,{e:.9})],
 // community events
 stall:[...[[.04,.04],[.9,.04],[.04,.9],[.9,.9]].map(([x,z])=>P(x,0,z,x+.06,1.5,z+.06,'#6d4630')),P(.02,.62,.02,.98,.72,.98,'#8a5a3c'),P(0,1.48,0,1,1.56,1,'#df5d4d'),P(.12,1.56,0,.24,1.6,1,snow),P(.36,1.56,0,.48,1.6,1,snow),P(.6,1.56,0,.72,1.6,1,snow),P(.84,1.56,0,.96,1.6,1,snow),P(.12,.72,.2,.3,.86,.4,gold),P(.4,.72,.5,.58,.82,.7,'#4abb78'),P(.66,.72,.25,.86,.9,.45,red)],
 banner:[P(.06,0,.46,.12,1.9,.54,'#2a3346'),P(.88,0,.46,.94,1.9,.54,'#2a3346'),P(.1,1.3,.47,.9,1.85,.53,gold,{e:.3}),P(.16,1.4,.46,.84,1.75,.47,ink),P(.22,1.5,.455,.78,1.65,.46,snow,{e:.4})],
 speaker:[P(.2,0,.25,.8,1.1,.75,'#1b2233'),P(.3,.15,.75,.7,.55,.77,'#3b4256'),P(.38,.7,.75,.62,.95,.77,'#3b4256'),P(.46,.3,.77,.54,.4,.78,mint,{e:.8})],
 arch:[P(0,0,.42,.14,2.2,.58,red),P(.86,0,.42,1,2.2,.58,red),P(0,2.05,.42,1,2.3,.58,red),P(.15,2.1,.41,.85,2.25,.42,snow,{e:.4})],
 kiosk:[P(.3,0,.4,.36,1.4,.46,'#2a3346'),P(.08,.9,.44,.92,1.45,.5,snow),P(.14,.98,.5,.86,1.38,.51,sky,{e:.5}),P(.4,1.05,.51,.6,1.3,.52,ink)],
 // a Lantern Mesh node on a roof: mast, router box, status light
 meshnode:[P(.45,0,.45,.55,1.1,.55,'#9aa4b5',{mat:MAT.metal}),P(.3,.5,.3,.7,.8,.7,snow),P(.36,.62,.7,.44,.68,.71,mint,{e:1}),P(.47,1.1,.47,.53,1.5,.53,'#c9d2df'),P(.42,1.45,.42,.58,1.52,.58,mint,{e:1,light:[.4,1,.8,1.6]})],
 meshnodeDown:[P(.45,0,.45,.55,1.1,.55,'#9aa4b5',{mat:MAT.metal}),P(.3,.5,.3,.7,.8,.7,snow),P(.36,.62,.7,.44,.68,.71,red,{e:1}),P(.47,1.1,.47,.53,1.5,.53,'#c9d2df'),P(.42,1.45,.42,.58,1.52,.58,red,{e:1})]
}
// Zone entity looks that are drawn as props (devices); other looks are people.
export const DEVICES=new Set(['camera','reader','sensor','lamp','clipboard','coffee','fence','bollard','ups','generator','locker','pc','tv','books','stop','hatch','stall','banner','speaker','arch','kiosk','table','box','board','boats'])

// ---- vehicles (origin at the centre on the ground, facing +x) ----------------
// a rowing boat with its keel along +x (origin at the centre on the water)
export function rowboat(color='#c25b3c'){
 const out=hullBox(-.65,-.27,.65,.27,color,true)
 return out
}
export const CARS=['#ee785f','#4f8fc0','#e8d070','#6fb58a','#c9cdd6','#8b5fb0']
const wheel=(x,z,r=.13,w=.1)=>P(x-r,0,z-w/2,x+r,r*2,z+w/2,'#1a1d26')
export function car(color=0,lit=false){
 const body=typeof color==='string'?color:CARS[(color??0)%CARS.length]
 return [
  P(-.62,.12,-.34,.62,.42,.34,body),P(-.34,.42,-.3,.28,.66,.3,body),
  P(.27,.44,-.27,.3,.63,.27,'#649abe',{mat:MAT.glass}),P(-.37,.44,-.27,-.34,.63,.27,'#649abe',{mat:MAT.glass}),
  P(-.3,.44,-.31,.24,.62,-.3,'#649abe',{mat:MAT.glass}),P(-.3,.44,.3,.24,.62,.31,'#649abe',{mat:MAT.glass}),
  P(.62,.22,-.28,.64,.3,-.16,snow,{e:lit?1:.3}),P(.62,.22,.16,.64,.3,.28,snow,{e:lit?1:.3}),
  P(-.64,.22,-.28,-.62,.3,-.16,red,{e:.8}),P(-.64,.22,.16,-.62,.3,.28,red,{e:.8}),
  P(.64,.16,-.15,.66,.27,.15,ink),P(-.65,.17,-.1,-.64,.25,.1,gold),
  P(-.04,.42,-.32,.02,.65,.32,body),
  P(.18,.42,-.43,.28,.49,-.31,body),P(.18,.42,.31,.28,.49,.43,body),
  wheel(.38,-.33),wheel(.38,.33),wheel(-.38,-.33),wheel(-.38,.33)]
}
export function bus(lit=false){
 const body='#e3a23b'
 const out=[P(-1.3,.16,-.46,1.3,1.18,.46,body),P(-1.3,1.18,-.44,1.3,1.24,.44,'#c98b2c'),
  P(1.3,.62,-.4,1.32,1.08,.4,'#649abe',{mat:MAT.glass}),
  P(1.3,.26,-.38,1.32,.36,-.26,snow,{e:lit?1:.3}),P(1.3,.26,.26,1.32,.36,.38,snow,{e:lit?1:.3}),
  P(1.2,1.1,-.2,1.32,1.2,.2,ink),P(1.24,1.12,-.16,1.33,1.18,.16,gold,{e:1}),
  wheel(.85,-.44,.16,.1),wheel(.85,.44,.16,.1),wheel(-.85,-.44,.16,.1),wheel(-.85,.44,.16,.1)]
 for(let i=0;i<5;i++){const x=-1.15+i*.48;for(const z of [-.47,.46])out.push(P(x,.66,z,x+.38,1.06,z+.01,'#649abe',{mat:MAT.glass}))}
 return out
}
export function bike(color=mint){
 return [P(-.34,0,-.03,-.14,.32,.03,'#1a1d26'),P(.14,0,-.03,.34,.32,.03,'#1a1d26'),
  P(-.24,.16,-.025,.24,.2,.025,color),P(-.08,.18,-.025,-.04,.42,.025,color),P(.18,.18,-.025,.22,.44,.025,color),
  P(-.14,.4,-.05,.02,.44,.05,ink),P(.16,.44,-.12,.22,.47,.12,ink)]
}

// ---- people --------------------------------------------------------------------
// [skin, hair, coat] per story person; citizens carry 'p:skin,hair,coat' looks.
export const CAST={
 dana:['#83462f','#211f2e','#456292'],nurse:['#a96844','#493136','#7dd0e7'],teller:['#e1a271','#7d442e','#9860ae'],
 player:['#bd734a','#27233a','#27bfa9'],priya:['#a35640','#301e39','#db5b48'],walt:['#dfa278','#9fadb3','#ca8b33'],
 rosa:['#c97952','#4d2634','#55c8be'],femi:['#824536','#19182a','#618acb'],hank:['#df9967','#995235','#f39736'],
 mei:['#e4a077','#2b233c','#c771c8'],gloria:['#915340','#b2acb0','#8b80e0'],proctor:['#efb27a','#884c32','#7298aa'],
 detective:['#c58a62','#2a2230','#5b5348']
}
export const colours=look=>typeof look==='string'&&look.startsWith('p:')?look.slice(2).split(','):CAST[look]||['#c58a62','#3a2a2a','#6a7a9a']
// Feet at the origin, facing +x. Height ~1.16 tiles (walls are 2.2, doors 1.7).
export function person(look,role=''){
 const [skin,hair,coat]=colours(look),pants='#232a3f',shoe='#11141c'
 const parts=[
  // legs swing from the hip
  P(-.06,0,-.13,.06,.4,-.02,pants,{swing:1,pivot:[0,.4,0]}),P(-.06,0,.02,.06,.4,.13,pants,{swing:-1,pivot:[0,.4,0]}),
  P(-.06,0,-.13,.1,.06,-.02,shoe,{swing:1,pivot:[0,.4,0]}),P(-.06,0,.02,.1,.06,.13,shoe,{swing:-1,pivot:[0,.4,0]}),
  P(-.1,.38,-.17,.1,.8,.17,coat),
  P(-.05,.4,-.25,.05,.78,-.17,coat,{swing:-1,pivot:[0,.76,0]}),P(-.05,.4,.17,.05,.78,.25,coat,{swing:1,pivot:[0,.76,0]}),
  P(-.05,.4,-.25,.05,.47,-.17,skin,{swing:-1,pivot:[0,.76,0]}),P(-.05,.4,.17,.05,.47,.25,skin,{swing:1,pivot:[0,.76,0]}),
  P(-.04,.8,-.05,.04,.84,.05,skin),
  P(-.15,.84,-.15,.15,1.12,.15,skin),
  P(-.16,1.04,-.16,.12,1.16,.16,hair),P(-.16,.86,-.16,-.06,1.1,.16,hair),
  P(.15,.95,-.09,.16,.99,-.04,ink),P(.15,.95,.04,.16,.99,.09,ink)
 ]
 // Generated citizens keep their silhouette across trips and camera turns.
 if(look?.startsWith('p:')){
  const seed=parseInt(coat.slice(1),16)^parseInt(hair.slice(1),16)
  switch(seed&3){
   case 0:parts.push(P(-.24,.97,-.09,-.14,1.23,.09,hair));break
   case 1:parts.push(P(-.17,1.13,-.17,.13,1.23,.17,hair),P(.05,1.04,-.17,.17,1.17,-.03,hair));break
   case 2:parts.push(P(-.19,.7,-.16,-.11,1.07,.16,hair));break
  }
  const width=.9+((seed>>>6)%4)*.08,height=.92+((seed>>>10)%5)*.04
  for(const q of parts){
   q[1]*=height;q[4]*=height;q[2]*=width;q[5]*=width
   if(q[7]?.pivot)q[7].pivot[1]*=height
  }
 }
 const hat=(c,brim=c)=>parts.push(P(-.17,1.12,-.17,.14,1.22,.17,c),P(.1,1.12,-.15,.24,1.15,.15,brim))
 if(['priya','mei','rosa'].includes(look))parts.push(P(-.2,.72,-.12,-.12,1.06,.12,hair))
 if(look==='walt'||look==='hank')hat(gold,'#e58837')
 if(look==='dana'||look==='detective'||/officer|sergeant/.test(role))hat('#244679',ink)
 if(look==='nurse')parts.push(P(-.13,1.12,-.13,.13,1.18,.13,snow),P(.0,1.18,-.02,.06,1.22,.02,red))
 if(/loader|forklift|stocker/.test(role)){hat(gold,ink);parts.push(P(-.11,.5,-.18,.11,.78,.18,'#eb8037'))}
 else if(/barista|cashier|attendant/.test(role))parts.push(P(.06,.42,-.12,.11,.72,.12,'#26564d'))
 else if(/salesperson|manager|clerk|teller/i.test(role))parts.push(P(.1,.55,-.03,.11,.76,.03,red))
 if(/librarian|analyst|accountant|student/i.test(role)||look==='gloria'||look==='proctor')parts.push(P(.15,.96,-.12,.17,1.0,.12,ink))
 // the player: a mint visor band and headset, the CyberKnight's mark
 if(look==='player')parts.push(P(.14,.95,-.14,.17,1.0,.14,mint,{e:.9}),P(-.05,.9,-.17,.05,1.06,-.15,mint,{e:.6}),P(-.05,.9,.15,.05,1.06,.17,mint,{e:.6}),P(-.09,.6,-.17,.09,.62,.17,mint,{e:.5}))
 return parts
}
