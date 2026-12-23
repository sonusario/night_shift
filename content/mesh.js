// Lantern Mesh: a neighbourhood Wi-Fi co-op the player builds in the daytime.
// Policy only (sim/mesh.js runs it). Every public building and block of flats
// has a roof hatch; a host lets you put a node on its roof once your reputation
// is high enough. Each morning every home inside a working node's range pays a
// subscription, and some nodes develop a problem that needs a visit.
//
// Better kit is unlocked by what you know, not by money alone: a tier names an
// objective and the mastery it needs (study and night work raise it). Better kit
// reaches further and breaks less.
export const mesh={
 pay:2,          // $ per covered home per morning
 eventBonus:10,  // $ extra each morning a covered venue hosts an event
 tiers:[
  {id:'node',name:'Mesh node',price:40,range:6,fail:.3,card:'Wi-Fi',note:'A weatherproof router on a bracket. Reaches about six tiles.'},
  {id:'hardened',name:'Hardened node',price:90,range:9,fail:.14,card:'Wireless security settings: Wi-Fi Protected Access 3 (WPA3)',needs:{obj:'4.1',mastery:.15},note:'WPA3, signed firmware and a locked case. Reaches about nine tiles and rarely needs a visit.'},
  {id:'segmented',name:'Segmented node',price:160,range:12,fail:.07,card:'Logical segmentation',needs:{obj:'3.1',mastery:.2},pays:1.5,note:'Guest, home and business traffic on separate VLANs, so businesses pay more. Reaches about twelve tiles.'}
 ],
 // who will host, and the reputation they want first
 hosts:{flats:0,cafe:0,grocery:0,netcafe:1,gym:2,library:2,community:3,office:4,school:5,arena:6,police:8,warehouse:1,dealer:2},
 // problems, rolled each morning for each node (weight; cut = share of income lost until fixed)
 issues:[
  {id:'offline',title:'Node offline',weight:3,cut:1,cards:['Power: uninterruptible power supply (UPS)','Service restart','Availability'],text:'The node at {place} went dark overnight. The host says the power flickered.'},
  {id:'rogue',title:'Lookalike network',weight:2,cut:.5,cards:['Network: wireless','Unsecure networks: wireless'],text:'Someone near {place} is broadcasting LanternMesh-Free. Subscribers are joining it by mistake.'},
  {id:'firmware',title:'Firmware update',weight:2,cut:.3,cards:['Hardware: firmware','Patching'],text:'The vendor published a fix for the node at {place}. It needs installing on site.'},
  {id:'tamper',title:'Case forced open',weight:1,cut:.5,cards:['Physical: brute force','Video surveillance','Category: physical'],text:'The host at {place} found the node’s case open and a cable unplugged.'},
  {id:'password',title:'Admin page exposed',weight:1,cut:.3,cards:['Default credentials','Hardening: default password changes'],text:'A subscriber found the admin page of the node at {place} still asking for admin/admin.'}
 ]
}
