// Plan 5G: pay and home upgrades.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {items,TOTAL,BASE_PAY,PAY,payFor,emptyHome,canBuy,focusBonus,validHome,LAB_FOCUS} from '../home.js'
import {REWARD} from '../family.js'
import {validSave2} from '../model.js'
import {game,world,text,tick,press,pointer,send,canvas,storage} from './canvas.mjs'

const {cards}=JSON.parse(readFileSync(new URL('../content.json',import.meta.url)))
const ids=items.map(i=>i.id)
assert.equal(new Set(ids).size,items.length)
for(const it of items){
 assert(cards.some(c=>c[1]===it.card),it.id+' card '+it.card)
 assert(it.price>0&&it.note&&it.name&&it.tier)
 for(const n of it.needs||[])assert(ids.indexOf(n)<ids.indexOf(it.id),it.id+' comes after '+n)
}
// Pay: a base wage plus small bonuses for good work. Never negative.
assert.equal(payFor({}),BASE_PAY)
assert.equal(payFor({stopped:2,caseDone:'right',duty:{grade:'right'}}),BASE_PAY+2*PAY.stopped+PAY.case+PAY.duty)
assert.equal(payFor({stopped:0,caseDone:'wrong',duty:{grade:'wrong'}}),BASE_PAY)
// Economy over a 40-night run: everything is a long goal even with perfect play,
// and steady base pay alone still buys most of the list by the end.
{
 const family=REWARD.right*4
 const nightsFor=perNight=>Math.ceil((TOTAL-family)/perNight)
 assert(nightsFor(BASE_PAY+3*PAY.stopped+PAY.case+PAY.duty)>=15,'perfect play needs at least 15 nights')
 const base=BASE_PAY*40
 let left=base,bought=0
 for(const it of [...items].sort((a,b)=>a.price-b.price))if(left>=it.price){left-=it.price;bought++}
 assert(bought>=items.length*.7,'base pay buys most items: '+bought)
}
// Needs and savings gate a purchase. The lab is the only perk.
{
 const h=emptyHome(),lab=items.find(i=>i.id==='lab'),ups=items.find(i=>i.id==='ups')
 assert(!canBuy(h,9999,lab),'the lab needs the UPS')
 assert(!canBuy(h,ups.price-1,ups));assert(canBuy(h,ups.price,ups))
 h.owned.push('ups');assert(canBuy(h,9999,lab));assert(!canBuy(h,9999,ups),'bought once')
 assert.equal(focusBonus(h),0);h.owned.push('lab');assert.equal(focusBonus(h),LAB_FOCUS)
 assert(validHome(h));assert(!validHome({owned:['ups','ups']}));assert(!validHome({owned:['yacht']}))
}

// Through the game: a shift pays, Records lists the upgrades, a right answer buys.
const tap=prefix=>{
 const label=[...text.keys()].find(t=>t.startsWith(prefix))
 assert(label,'Missing '+prefix)
 let [x,y]=text.get(label)
 if(y<115||y>innerHeight-65){send(canvas,'wheel',{clientX:x,clientY:innerHeight/2,deltaY:y-innerHeight/2});tick(2);[x,y]=text.get(label)}
 pointer('down',x+3,y+3,'touch');pointer('up',x+3,y+3,'touch');tick(2)
}
const key=k=>{press(k);tick(2)}
assert.deepEqual(game.s.home,{owned:[]},'old saves get an empty home')
key('3');tick(120);key('Enter')
assert.equal(game.mode,'shift')
const before=game.s.family.savings
key('Escape');tap('End the shift now')
assert(game.s.family.savings>=before+BASE_PAY,'the shift paid')
assert([...text.keys()].some(t=>t.startsWith('+$')&&t.includes('pay')))
key('Enter')
game.s.family.savings=200
const caseState=JSON.stringify([game.s.story,game.s.followUp,game.s.trust])
world.walk(1);tick(240)
tap('Spend savings')
assert.equal(game.modals.at(-1).title,'Home upgrades')
tap('Password manager')
const it=items.find(i=>i.id==='manager'),cid=cards.findIndex(c=>c[1]===it.card)
const wrongFirst=[...text.keys()].filter(t=>/^\d\. /.test(t))
const pick=right=>wrongFirst.findIndex(t=>(t.slice(3)===cards[cid][4])===right)+1
key(String(pick(false)))
assert.equal(game.s.family.savings,200,'a wrong answer costs nothing')
assert(!game.s.home.owned.includes('manager'))
key('Enter')
tap('Password manager')
const opts=[...text.keys()].filter(t=>/^\d\. /.test(t))
key(String(opts.findIndex(t=>t.slice(3)===cards[cid][4])+1))
assert.equal(game.s.family.savings,200-it.price)
assert.deepEqual(game.s.home.owned,['manager'])
assert.equal(JSON.stringify([game.s.story,game.s.followUp,game.s.trust]),caseState,'buying never touches cases or trust')
const stored=JSON.parse(storage.get('lantern.v2'))
assert(validSave2(stored,cards.length),'the save stays valid')
assert.deepEqual(stored.home.owned,['manager']);assert.equal(stored.family.savings,200-it.price)
// The home lab adds focus to the next shift.
while(game.modals.length)key('Escape')
game.s.home.owned.push('ups','lab');game.s.focusBonus=0
key('3');tick(120);key('Enter')
assert.equal(game.mode,'shift');assert.equal(Math.floor(game.sh.focus),6+LAB_FOCUS,'lab focus')
console.log('PASS 5G home: items teach real cards in order, pay and economy, needs and lab focus, shift pays, Records shop, wrong answers free, purchase saved')
