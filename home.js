// Plan 5G: pay and home. Each shift pays into the savings that 5E started.
// Every purchase is bought by explaining its concept (one card), so buying
// teaches. No purchase is needed to pass a case. The only perk is the home
// lab's extra starting focus. Pure logic, no DOM.

export const BASE_PAY=100,PAY={stopped:10,case:20,duty:10},LAB_FOCUS=1

// tier: what the item belongs to. needs: items that must come first.
export const items=[
 {id:'badge',tier:'Clothes',name:'Work clothes with a badge holder',price:50,card:'Access badge',
  note:'Visible badges make tailgaters stand out.'},
 {id:'manager',tier:'Home PC',name:'Password manager, one year',price:40,card:'Password managers',
  note:'Unique passwords for the whole family, the habit from the takeover call.'},
 {id:'key',tier:'Home PC',name:'Pair of security keys',price:60,card:'Security keys',
  note:'Phishing-resistant sign-in for your own email and bank.'},
 {id:'ups',tier:'Home PC',name:'Desk UPS',price:150,card:'Power: uninterruptible power supply (UPS)',
  note:'A clean shutdown instead of a corrupted disk when the power drops.'},
 {id:'offsite',tier:'Home PC',name:'Offsite backup plan',price:90,card:'Backups: onsite/offsite',
  note:'A copy that a house fire or ransomware at home can’t reach.'},
 {id:'lab',tier:'Home lab',name:'Home lab server',price:400,card:'Virtualization',needs:['ups'],
  note:'Practise in VMs before a shift. Start each shift with one more focus.'},
 {id:'vlan',tier:'Home lab',name:'Router with a separate IoT network',price:120,card:'IoT devices',needs:['lab'],
  note:'Smart devices go on their own segment, away from your laptop.'},
 {id:'smart',tier:'Smart home',name:'Smart home kit',price:300,card:'IoT',needs:['vlan'],
  note:'Lights, locks and cameras, on the IoT network where they belong.'},
 {id:'house',tier:'Housing',name:'Move from the apartment to a house',price:1500,card:'Wireless: site surveys',
  note:'A survey before placing the mesh points means no dead rooms and no signal in the street.'},
 {id:'lights',tier:'Housing',name:'Fence and motion lights',price:250,card:'Fencing',needs:['house'],
  note:'Deter and delay, the same layering you recommend for Brightwater’s pump station.'},
 {id:'generator',tier:'Housing',name:'Standby generator',price:700,card:'Power: generators',needs:['house','ups'],
  note:'The UPS bridges the gap, the generator runs the house through a long outage.'}
]
export const TOTAL=items.reduce((a,i)=>a+i.price,0)

// Pay for one night from the shift summary.
export function payFor(sum){
 return BASE_PAY+PAY.stopped*(sum.stopped||0)+(sum.caseDone==='right'?PAY.case:0)+(sum.duty?.grade==='right'?PAY.duty:0)
}
export const emptyHome=()=>({owned:[]})
export const canBuy=(home,savings,it)=>!home.owned.includes(it.id)&&(it.needs||[]).every(n=>home.owned.includes(n))&&savings>=it.price
export const focusBonus=home=>home?.owned.includes('lab')?LAB_FOCUS:0
export function validHome(h){
 const ids=new Set(items.map(i=>i.id))
 return !!(h&&Array.isArray(h.owned)&&h.owned.every(x=>ids.has(x))&&new Set(h.owned).size===h.owned.length)
}
