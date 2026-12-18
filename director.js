// Plan 5I: a learning-aware director. It reads card mastery per objective
// and leans the night toward what the player knows least:
// - routine items: weaker objectives are up to four times as likely;
// - duties: after the first three nights, the duty whose objectives are
//   weakest comes up (the rotation still decides ties);
// - twins: well-known objectives get more look-alike variants, so a strong
//   player has to read more carefully. Weak ones get fewer.
// It never touches campaigns, so pressure limits stay as they are.
import {mastery} from './model.js'

export const BOOST=3,TWIN_MIN=.25,TWIN_SPAN=.3,DUTY_FREE_NIGHTS=3

// objective → weakness from 0 (mastered) to 1 (never seen).
export function weakness(cards,seen){
 const sum={},n={}
 cards.forEach((c,i)=>{const o=c[0];sum[o]=(sum[o]||0)+mastery(seen[i]);n[o]=(n[o]||0)+1})
 return Object.fromEntries(Object.keys(sum).map(o=>[o,1-sum[o]/n[o]/100]))
}
export const weight=w=>1+BOOST*(w??1)
export const twinShare=w=>TWIN_MIN+TWIN_SPAN*(1-(w??1))
// One uniform draw picks among weighted items, so the caller spends exactly
// one random number, as before.
export function pickWeighted(u,items,weights){
 const total=weights.reduce((a,b)=>a+b,0)
 let x=u*total
 for(let i=0;i<items.length;i++){x-=weights[i];if(x<0)return items[i]}
 return items.at(-1)
}
// Mean weakness of the objectives a duty grades.
export function dutyWeakness(objs,w){return objs.reduce((a,o)=>a+(w[o]??1),0)/objs.length}
