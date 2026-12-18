import assert from 'node:assert/strict'
import {game,tick,text,press} from './canvas.mjs'
import {journey,stops} from '../travel.js'

export function finishDrive(){
 const sh=game.sh,time=sh.t,key=k=>{press(k);tick(2)}
 const trip=journey(stops.find(p=>p.id==='branch'),game.s.night,game.s.trips,true)
 assert(text.has('Start route'))
 if(trip.fast)key('f')
 else{
  key('Enter')
  const [,fork,end]=trip.lanes
  for(const lane of [fork[0],fork[0],end[0]])key(String(lane+1))
 }
 if(sh.place!=='site'){
  assert(text.has('On the way'))
  key('1');key('Enter')
 }
 assert.equal(sh.t,time)
 assert.equal(sh.place,'site')
}
