// Plan 2E: a client question is something the contact is doing tonight,
// not a quiz. Each objective has a line in the contact's voice about the
// work that needs the card, and the prompt becomes their question.
// Card text, answers and indices are unchanged.
const leads={
 '1.1':c=>`I’m filling in ${c}’s control register for tonight’s change.`,
 '1.2':c=>`I’m explaining our security basics to ${c}’s new manager.`,
 '1.3':c=>`I’m writing up ${c}’s change request before the board meets.`,
 '1.4':c=>`I’m choosing how ${c} protects the files we send out.`,
 '2.1':c=>`I’m reading a threat bulletin that mentions businesses like ${c}.`,
 '2.2':c=>`I’m listing the ways someone could get into ${c}.`,
 '2.3':c=>`I’m sorting the findings from ${c}’s last scan.`,
 '2.4':c=>`I’m looking at something odd in ${c}’s logs.`,
 '2.5':c=>`I’m deciding how to lock down ${c}’s systems.`,
 '3.1':c=>`I’m comparing hosting options for ${c}.`,
 '3.2':c=>`I’m redrawing ${c}’s network diagram.`,
 '3.3':c=>`I’m deciding how ${c} should protect its records.`,
 '3.4':c=>`I’m updating ${c}’s recovery plan.`,
 '4.1':c=>`I’m hardening a new machine for ${c}.`,
 '4.2':c=>`I’m updating ${c}’s asset inventory.`,
 '4.3':c=>`I’m working through ${c}’s vulnerability backlog.`,
 '4.4':c=>`I’m tuning ${c}’s alerts so the real ones stand out.`,
 '4.5':c=>`I’m changing ${c}’s firewall and mail settings tonight.`,
 '4.6':c=>`I’m sorting out who can sign in to what at ${c}.`,
 '4.7':c=>`I’m automating part of ${c}’s routine work.`,
 '4.8':c=>`I’m going over ${c}’s incident runbook.`,
 '4.9':c=>`I’m pulling evidence together for an investigation at ${c}.`,
 '5.1':c=>`I’m drafting a policy for ${c}.`,
 '5.2':c=>`I’m filling in ${c}’s risk register.`,
 '5.3':c=>`I’m checking out a new vendor for ${c}.`,
 '5.4':c=>`I’m getting ${c}’s compliance report ready.`,
 '5.5':c=>`I’m preparing ${c} for an audit.`,
 '5.6':c=>`I’m planning ${c}’s next security training.`
}
// Lowercase the first letter unless it starts an acronym (IDS, TLS).
const soften=t=>(/^[A-Z][a-z]/.test(t)?t[0].toLowerCase()+t.slice(1):t).replace(/\.$/,'')
export function frame(card,client){
 const [o,,,prompt]=card
 const lead=(leads[o]||(c=>`I’m working on something for ${c}.`))(client.short)
 const p=prompt.trim()
 const ask=p.endsWith('?')||p.includes('___')?p:'What do we call this: '+soften(p)+'?'
 return {lead,ask}
}
export const framedObjectives=Object.keys(leads)

// Femi can ask about risks without implying the drive is malicious.
// These lines apply to both lab variants and keep the original answers.
const usb={
 'Integrity':['I’m writing up the chain of custody for Walt’s drive.','What property are we checking when we compare hashes to see if a file changed?'],
 'Hashing':['I need to explain the digest in the lab report.','What process turns a file into a fixed-length digest with a one-way function?'],
 'File-based':['I’m adding a second example to our warning about the drive.','A malicious macro inside a document is a ______-based attack vector.'],
 'Removable device':['Walt wants an example for his next safety briefing.','What do we call an attack where someone leaves infected drives for staff to find?'],
 'Trojan':['I’m drafting a warning about unfamiliar apps on USB drives.','What kind of malware pretends to be legitimate software?'],
 'Virus':['I’m helping Walt explain why opening files on a found drive can be risky.','Which type of malware attaches to a file and needs someone to run it?'],
 'Sandboxing':['I need to describe how the lab tests unfamiliar programs.','What do we call running code in an isolated environment?'],
 'Antivirus':['I’m listing the checks we use on incoming files.','Which software looks for known malware mainly by matching signatures?'],
 'Operating system security: Group Policy':['I want the same USB restrictions across our Windows computers.','What can we use to manage settings centrally for users and computers?'],
 'Removable media and cables':['I’m finishing a sign for the branch entrance.','Don’t plug in found USB drives or untrusted ______.']
}
export function frameCase(card,client,scene){
 const pair=scene==='S03'&&usb[card[1]]
 return pair?{lead:pair[0],ask:pair[1]}:frame(card,client)
}
