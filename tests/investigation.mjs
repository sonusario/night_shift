// Plan 4C: the S03 investigation grades the substance, not the names.
import assert from 'node:assert/strict'
import {variant,answerOf,grade,keyLines,lineText,dawn,decisions,docs} from '../investigation.js'

const ids=v=>Object.values(v.lines).flat().map(l=>l.id)
const counts={}
for(let seed=1;seed<=400;seed++){
 const v=variant(seed),want=answerOf(v)
 counts[want]=(counts[want]||0)+1
 // Exactly three key lines, all in documents the player can open.
 const keys=keyLines(v);assert.equal(keys.length,3,'three key lines, seed '+seed)
 assert(new Set(ids(v)).size===ids(v).length,'line ids are unique')
 for(const k of keys)assert(docs.some(d=>v.lines[d.id].includes(k)))
 // Renaming: a different cosmetic seed with the same decisive facts keeps the call.
 const twin=variant(seed+1000,{custody:v.custody,malicious:v.malicious})
 assert.equal(answerOf(twin),want,'names alone never change the call')
 assert.notEqual(twin.label+twin.seal+twin.digest,v.label+v.seal+v.digest,'the twin really is renamed')
 // Changing decisive evidence changes the call.
 const flipped=v.custody==='broken'?variant(seed,{custody:'intact',malicious:v.malicious}):variant(seed,{custody:v.custody,malicious:!v.malicious})
 assert.notEqual(answerOf(flipped),want,'decisive evidence changes the call')
 // The same seed with the same facts is identical, so a follow-up shows the same evidence.
 assert.deepEqual(variant(seed,{custody:v.custody,malicious:v.malicious}),v)
 // Grading: right call plus two key lines passes; one line or a wrong call fails.
 const k=keys.map(l=>l.id)
 assert(grade(v,want,k).right);assert(grade(v,want,k.slice(0,2)).right)
 assert(!grade(v,want,k.slice(0,1)).right&&grade(v,want,k.slice(0,1)).rightCall)
 assert(!grade(v,'owner',k).right,'plugging it in is never right')
 for(const d of decisions)if(d.id!==want)assert(!grade(v,d.id,k).right)
 // Broken custody hides the lab results: the seal mismatch is the case.
 if(v.custody==='broken'){assert.notEqual(v.seal,v.bagSeal);assert(lineText(v,'s-hold'))}else assert.equal(v.seal,v.bagSeal)
 const g=grade(v,want,k);assert(dawn(v,g).text.length>20)
 assert(dawn(v,grade(v,'owner',[])).next.includes('follow-up'))
}
for(const a of ['escalate','benign','custody'])assert(counts[a]>30,'each outcome occurs, '+a+': '+counts[a])
console.log('PASS S03 investigation: 400 variants, renamed twins keep the call, decisive evidence flips it, grading needs the call and two key lines')
