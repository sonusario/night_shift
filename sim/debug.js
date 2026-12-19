// Debug tools for the owner: jump anywhere in the story, set the clock and
// money, start or end a shift, own vehicles, teleport. One command,
// {t:'debug', op, ...}. Nothing here runs unless the front end sends it.
export function debug(g,{N,Q,sync,people,W,T}){
 const {reg}=g,s=g.s
 const ops={
  // Every main quest before `quest` counts as done, with its rewards, the
  // campaigns its act finales beat, and enough worked shifts to end the ramp.
  jump({quest}){
   const line=reg.line('quest','main'),at=line.indexOf(quest);if(at<0)return false
   if(s.shift){g.s.shift=null}
   g.stack.length=0
   for(const [i,id] of line.entries()){
    const q=reg.get('quest',id),done=i<at
    s.quests[id]=done?{step:q.steps.length,done:true,tries:0}:{step:0,done:false,tries:0}
    if(done){for(const f of q.reward?.flags||[])s.flags[f]=true;for(const st of q.steps){if(st.do==='grant')for(const f of st.flags)s.flags[f]=true;if(st.beat)s.flags['beat:'+st.beat]=true}}
   }
   s.night=Math.max(s.night,at+1)
   while(s.history.length<Math.max(3,at))s.history.push({night:s.history.length+1,fixed:0,weak:0,bad:0,missed:0,impacts:0,tags:0,tagsRight:0,duty:null,noise:0,pay:0,skipped:true})
   s.money=Math.max(s.money,40*at);s.clock.min=reg.rule('dayStart')
   Q.syncAct();sync(g);people.spawn();g.emit('debugJump',{quest})
   return true
  },
  time({min}){if(s.shift)return false;s.clock.min=Math.max(0,Math.min(reg.rule('shiftStart')-1,min));people.update(true);return true},
  money({add}){s.money=Math.max(0,s.money+add);return true},
  shift({start}){if(start&&!s.shift){s.clock.min=reg.rule('shiftStart');N.start();return true}if(!start&&s.shift){N.end();return true}return false},
  own({item}){if(!s.owned.includes(item)){s.owned.push(item);g.emit('bought',{id:'item:'+item})}return true},
  teleport({zone}){
   const z=W.zone(zone),p=g.ent('player'),door=reg.get('zone','city').portals.find(d=>d.to===zone),at=door?{x:door.tx,y:door.ty}:z.portals[0]?{x:z.portals[0].tx,y:z.portals[0].ty}:null
   if(!at)return false
   if(s.ride)W.park('player',p)
   if(zone==='city'){const pl=reg.get('place','lantern');p.pos={z:'city',x:pl.city.x+.5,y:pl.city.y+.5}}
   else p.pos={z:zone,x:at.x+.5,y:at.y+.5}
   delete p.path;delete p.goal;delete p.walk;g.emit('entered',{id:'player',zone:p.pos.z,from:'debug'});return true
  },
  call(){return !!g.field.offer()},
  trace(){for(const o of reg.all('origin'))s.traced[o.id]=s.night;return true}
 }
 g.handle('debug',cmd=>{const f=ops[cmd.op];if(!f)throw Error('Unknown debug op '+cmd.op);return f(cmd)})
 return ops
}
