// Original, locally synthesized cues. Each voice fades in and out at zero.
const motifs={
  tap:    [[392,0,.085,.045],[784,0,.045,.009]],
  open:   [[330,0,.14,.055],[494,.055,.16,.04]],
  turn:   [[587,0,.1,.035],[659,.045,.12,.033]],
  held:   [[294,0,.16,.05],[247,.08,.21,.04]],
  done:   [[392,0,.24,.06],[494,.08,.23,.05],[587,.16,.32,.045]],
  finish: [[330,0,.32,.05],[392,.09,.32,.05],[494,.18,.35,.05],[659,.27,.6,.045]]
}
let context,master,last=-Infinity
export function volume(enabled,amount){
  if(!master)return
  const value=enabled?Math.min(1,Math.max(0,amount/100)):0
  master.gain.setTargetAtTime(value,context.currentTime,.012)
}
export function play(name,enabled,amount=55){
  if(!enabled||!amount||!window.AudioContext)return
  try{
    if(!context){
      context=new AudioContext()
      master=context.createGain()
      master.gain.value=0
      master.connect(context.destination)
    }
    if(context.state==='suspended')context.resume().catch(()=>{})
    volume(enabled,amount)
    const now=context.currentTime
    if(name==='tap'&&now-last<.09)return
    last=now
    for(const [freq,delay,duration,level] of motifs[name]){
      const start=now+delay, end=start+duration
      const tone=context.createOscillator(),env=context.createGain()
      tone.type='sine'
      tone.frequency.value=freq
      env.gain.setValueAtTime(0,start)
      env.gain.linearRampToValueAtTime(level,start+.009)
      env.gain.exponentialRampToValueAtTime(.0001,end-.009)
      env.gain.linearRampToValueAtTime(0,end)
      tone.connect(env).connect(master)
      tone.start(start)
      tone.stop(end)
      tone.onended=()=>{tone.disconnect();env.disconnect()}
    }
  }catch{ /* Audio may be unavailable in embedded or restricted browsers. */ }
}
