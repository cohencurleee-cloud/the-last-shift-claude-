// All story text and data: conversations, documents, PC files, journal tasks, endings.
// Conversation node: { who, t, next | choices:[{t, next, set:{flag:val}, fx, need, not}] | end:true, fx }
export const PASSWORD = 'mercer71';
export const SAFE_CODE = '1971';

export const NAMES = { gary: 'Gary', walt: 'Walt', marissa: 'Marissa', raincoat: 'Man in the Raincoat', woman: 'Woman', danny: 'Danny', earl: 'Earl Mercer', sheriff: 'Dispatcher', player: 'You', radio: 'Radio', boy: 'Boy' };

export const CONV = {
  gary_intro: { start: 'a', nodes: {
    a: { who: 'gary', t: "There she is. Jamie, right? Welcome to Mile 41. Night shift, eleven to six. Quiet as a church out here.", next: 'b' },
    b: { who: 'gary', t: "Register's right there, coffee machine's behind you. I left the shift list on the counter. Clock in on the office computer, password's on a sticky note under the keyboard.", next: 'c' },
    c: { who: 'player', choices: [{ t: "Anything I should know about the night shift?", next: 'd' }, { t: "I've got it. See you in the morning.", next: 'e' }] },
    d: { who: 'gary', t: "Storm's coming in. Power flickers, that's all. And stay out of the cellar. Stairs are rotten. Not worth the lawsuit.", next: 'e' },
    e: { who: 'gary', t: "Phone's on the counter. I'll check in. Lock up if anybody gives you a bad feeling.", next: 'f' },
    f: { who: 'gary', t: "Oh, and kid? Anybody walks in tonight, you just sell 'em what they ask for. Don't argue. Easier that way.", end: true, fx: 'garyLeaves' },
  } },
  walt: { start: 'a', nodes: {
    a: { who: 'walt', t: "Evening. Hands are always cold in this rain. Pump two, twenty bucks, and a coffee if it's fresh.", next: 'b' },
    b: { who: 'player', choices: [{ t: "Coming right up. (ring him up)", end: true, fx: 'openPos' }, { t: "Rough night to be driving.", next: 'c' }] },
    c: { who: 'walt', t: "Been driving this road thirty years. Used to stop here when old Mercer ran the place. Good coffee. Better company.", next: 'd' },
    d: { who: 'walt', t: "You tell Gary I said hi. And don't let the quiet get to you, son.", end: true, fx: 'openPos' },
  } },
  walt_done: { start: 'a', nodes: { a: { who: 'walt', t: "Keep the change. Be seeing you.", end: true, fx: 'customerLeaves' } } },
  marissa: { start: 'a', nodes: {
    a: { who: 'marissa', t: "Hi. Sorry. My car died up the road and my phone has no signal. Could I use the restroom? And maybe the phone?", next: 'b' },
    b: { who: 'player', choices: [{ t: "Sure. Here's the restroom key.", next: 'c', fx: 'giveKey' }, { t: "The phone's for staff only. Restroom's yours.", next: 'c', fx: 'giveKey' }] },
    c: { who: 'marissa', t: "Thank you. It's... really cold in here. Is it always this cold?", end: true, fx: 'marissaGoes' },
  } },
  raincoat: { start: 'a', nodes: {
    a: { who: 'raincoat', t: "Good evening. I would like the usual.", next: 'b' },
    b: { who: 'player', choices: [{ t: "Sorry, sir, I'm new. What's the usual?", next: 'c' }, { t: "We don't have anything by that name.", next: 'd' }, { t: "...One usual. (ring it up)", next: 'e', set: { raincoat_served: true }, fx: 'openPos' }] },
    c: { who: 'raincoat', t: "Earl knows. Earl always keeps them under the counter. He is not here yet?", next: 'f', set: { asked_earl: true } },
    d: { who: 'raincoat', t: "Then I will wait. I am very good at waiting. I have been waiting since the storm of 'ninety-three.", next: 'f' },
    e: { who: 'raincoat', t: "Thank you. You are better than the last one.", end: true, fx: 'raincoatLeaves' },
    f: { who: 'player', choices: [{ t: "Who's Earl?", next: 'g' }, { t: "Please leave, sir.", next: 'h' }, { t: "...One usual. (ring it up)", next: 'e', set: { raincoat_served: true }, fx: 'openPos' }] },
    g: { who: 'raincoat', t: "The man who owns the floor under your feet. Do not go down to see him. He will see you instead.", end: true, fx: 'raincoatLeaves' },
    h: { who: 'raincoat', t: "Of course. I am always sent away. Eventually.", end: true, fx: 'raincoatLeaves' },
  } },
  woman: { start: 'a', nodes: {
    a: { who: 'woman', t: "...have you seen my son? He was right here. He was just in the back.", next: 'b' },
    b: { who: 'player', choices: [{ t: "I'll help you look.", next: 'c', set: { woman_helped: true } }, { t: "There's nobody here, ma'am. Please leave.", next: 'd' }, { t: "(say nothing)", next: 'd' }] },
    c: { who: 'woman', t: "Thank you. Timmy hates the dark. He always asks for a light. Please. Don't let him be down there alone.", end: true, fx: 'womanLeaves' },
    d: { who: 'woman', t: "It's so cold. He was just in the back. He was just...", end: true, fx: 'womanLeaves' },
  } },
  phone_gary1: { start: 'a', nodes: {
    a: { who: 'gary', t: "Jamie? It's Gary. Everything all right over there? Customers?", next: 'b' },
    b: { who: 'player', choices: [{ t: "One regular trucker. Walt? He says hi.", next: 'c' }, { t: "All quiet.", next: 'd' }] },
    c: { who: 'gary', t: "...Walt who? Never mind. Bad line. Listen, if the power goes out, the breaker box is in the stock room. Big red lever.", next: 'e', set: { gary_warned: true } },
    d: { who: 'gary', t: "Good. Keep it that way. If the power goes out, the breaker box is in the stock room. Big red lever.", next: 'e' },
    e: { who: 'gary', t: "And Jamie. Whatever you hear tonight. Do not go in the cellar.", end: true, fx: 'hangup' },
  } },
  phone_marissa: { start: 'a', nodes: {
    a: { who: 'marissa', t: "...hello? Is someone there? I'm still in the restroom. The door won't open. I've been knocking for hours.", next: 'b' },
    b: { who: 'marissa', t: "Please come get me. It's so cold in here. It's so very cold.", end: true, fx: 'marissaCall' },
  } },
  phone_danny: { start: 'a', nodes: {
    a: { who: 'danny', t: "[static] ...is... is someone on the line? Please. Don't hang up. I don't have long.", next: 'b' },
    b: { who: 'danny', t: "My name is Danny. I worked the night shift here. Before you. A long time before.", next: 'c' },
    c: { who: 'player', choices: [{ t: "Danny Pruitt? From the poster?", next: 'd' }, { t: "Is this a joke?", next: 'd' }] },
    d: { who: 'danny', t: "He keeps the cellar key in the office safe. The numbers are the year he opened. Please. I'm under the floor. Under the tank. They can't leave until someone finds me.", next: 'e', set: { danny_called: true } },
    e: { who: 'danny', t: "Don't trust the customers. Don't let him close the door. He's already coming up the stairs...", end: true, fx: 'dannyCall' },
  } },
  phone_gary2: { start: 'a', nodes: {
    a: { who: 'gary', t: "Jamie? Jamie, listen to me. Don't say anything. I was here. In 'eighty-nine. I was seventeen. Earl made me hold the flashlight.", next: 'b' },
    b: { who: 'gary', t: "I never told. I bought the place so no one would dig. And every year, I hire a kid so the night shift is covered and the dead stay quiet.", next: 'c' },
    c: { who: 'player', choices: [{ t: "You knew this would happen to me?", next: 'd' }, { t: "Where are you, Gary?", next: 'e' }] },
    d: { who: 'gary', t: "Nobody ever got hurt. They all just quit! ...Please. Don't dig.", end: true, fx: 'hangup', set: { gary_confessed: true } },
    e: { who: 'gary', t: "Home. In bed. Where it's safe. I'm sorry, kid.", end: true, fx: 'hangup', set: { gary_confessed: true } },
  } },
  phone_earl: { start: 'a', nodes: {
    a: { who: 'earl', t: "Evening, clerk. This is my station. You have worked a good shift. Almost the best I have seen.", next: 'b' },
    b: { who: 'earl', t: "There is a ledger by the safe. Sign your name and the night is yours forever. No one is ever hurt in my store.", next: 'c' },
    c: { who: 'player', choices: [{ t: "I'm not signing anything.", next: 'd', fx: 'earlHunt' }, { t: "...Fine. I'll sign it.", next: 'e', need: 'ledger_read' }, { t: "I'll serve whoever walks in. That's all.", next: 'f', need: 'served_two', set: { earl_pact: true } }] },
    d: { who: 'earl', t: "Then we will close early. I will come and find you.", end: true, fx: 'hangup' },
    e: { who: 'earl', t: "Good. Good clerk.", end: true, fx: 'endNextClerk' },
    f: { who: 'earl', t: "A faithful clerk. Very well. The customers will be satisfied. Open for business until dawn.", end: true, fx: 'hangup' },
  } },
  sheriff_early: { start: 'a', nodes: {
    a: { who: 'sheriff', t: "County dispatch. What's the nature of your emergency?", next: 'b' },
    b: { who: 'player', choices: [{ t: "Strange people keep coming into the gas station. I'm scared.", next: 'c' }, { t: "Never mind. Wrong number.", end: true, fx: 'hangup' }] },
    c: { who: 'sheriff', t: "Mile 41? Stay where you are. A unit is on the way. Don't open the door for anyone but the officer.", end: true, fx: 'earlyHelp' },
  } },
  sheriff_real: { start: 'a', nodes: {
    a: { who: 'sheriff', t: "County dispatch. What's your emergency?", next: 'b' },
    b: { who: 'player', t: "I found human remains under Mile 41 Gas and Go. In the cellar. There's a missing person from 1989.", next: 'c' },
    c: { who: 'sheriff', t: "Stay on the line. Units are on their way. Lock yourself somewhere safe. We'll be there as fast as we can.", end: true, fx: 'realHelp' },
  } },
  danny_hatch: { start: 'a', nodes: {
    a: { who: 'danny', t: "You found me. Thank you. Thank you. I thought nobody would ever come down.", next: 'b' },
    b: { who: 'danny', t: "He did it for the money in the register. I was nineteen. Then there were others. I couldn't stop them from coming back.", next: 'c' },
    c: { who: 'player', choices: [{ t: "(Give him the silver locket)", next: 'd', need: 'has_locket', fx: 'giveLocket' }, { t: "(Pour the gas and burn it all down)", next: 'e', need: 'has_burn' }, { t: "I'll get help. Hold on.", next: 'f' }] },
    d: { who: 'danny', t: "Mom's picture. I can go home now. Call them, Jamie. Tell them everything. And watch out. He's coming. Don't let him close the door.", end: true, fx: 'dannyFreed' },
    e: { who: 'danny', t: "Burn it. Burn all of it. Maybe then they'll finally rest.", end: true, fx: 'endFire' },
    f: { who: 'danny', t: "Hurry. He knows you're down here.", end: true, fx: 'earlHunt' },
  } },
};

export const DOCS = {
  note_gary: { title: "SHIFT LIST - Gary", hand: true, body: "JAMIE -\n\n[ ] Clock in (office PC)\n[ ] Brew fresh coffee\n[ ] Mop the spill in aisle 2\n[ ] Restock the chip rack (boxes in stock room)\n[ ] Take trash out back\n[ ] Check cameras every so often\n\nStay out of the cellar!!\n- G" },
  note_sticky: { title: "STICKY NOTE", hand: true, body: "PC PASSWORD:\nmercer71\n\n(Gary - stop leaving this under the keyboard)", clue: 'password' },
  news_1989: { title: "HARLOW COURIER - Nov 17, 1989", body: "LOCAL TEEN MISSING AFTER STORM\n\nDanny Pruitt, 19, night attendant at Mercer's Gas & Go on Route 9, has not been seen since his shift on Tuesday. The till was found empty. Owner Earl Mercer told deputies the boy 'ran off with the cash.'\n\nHis mother, Alice Pruitt, says Danny would never leave without his silver locket.", clue: 'danny_missing' },
  news_1993: { title: "HARLOW COURIER - Nov 1993", body: "TRUCKER VANISHES ON ROUTE 9\n\nWalter Briggs, 61, was last seen buying coffee at Mercer's Gas & Go during Sunday's storm. His pickup was never found.\n\nOwner Earl Mercer: 'He paid and he left. Nice fella.'\n\n[a photo of a bearded man in a green cap. It is the man who bought coffee at 11 PM tonight.]", clue: 'walt_dead' },
  missing: { title: "MISSING - Danny Pruitt", body: "MISSING\nDANNY PRUITT, age 19\nLast seen Nov 14, 1989\nMercer's Gas & Go, Route 9\n\nIf you have any information please call the Sheriff's Office.", clue: 'danny_missing' },
  calendar: { title: "NOVEMBER 1989 CALENDAR", hand: true, body: "The 14th is circled in red pen.\n\nIn the margin: 'D.P. - last shift.'\n\nToday is November 14th.", clue: 'anniversary' },
  ledger: { title: "EARL'S LEDGER", body: "Name / Date\n\nD. Pruitt .......... 11/14/89\nR. Lang .............. 10/02/91\nW. Briggs ........... 11/14/93\nT. Hale (age 7) ... 11/14/01\nR. Hale ............... 11/14/01\nM. Cole ............... 11/14/04\n\nThe last line is blank. Under it, a signature line, and in the margin in old pencil: 'THE NEXT CLERK.'", clue: 'ledger_read' },
  polaroid: { title: "POLAROID", hand: true, body: "Two men standing in front of the pumps in 1989. One is tall, in a long dark coat. The other is a skinny teenager holding a flashlight.\n\nOn the back: 'E. & G. - first night shift, Nov '89.'\n\nThe teenager looks exactly like a younger Gary.", clue: 'gary_polaroid' },
  tape: { title: "CASSETTE - 'D.P. LAST SHIFT'", hand: false, body: "(hiss) ...it's Danny. If anyone ever plays this. Earl's been strange all night. He keeps looking at the cellar door.\n\nI found the ledger in the safe. Names. Dates. He keeps them like receipts. Earl changed the combination after I saw. He uses the year he opened the station for everything. Nineteen seventy-one.\n\nHe's coming up the stairs. I'm putting the locket in the... (a heavy thud) (static)", clue: 'tape_heard' },
  board: { title: "THE WALL OF IDS", body: "Nine driver's licenses and name tags are pinned to the brick. Red string connects them to a hand-drawn map of the station.\n\nAt the center: a circle drawn around the floor of this cellar.\n\nThe string ends at a steel hatch marked TANK 3.", clue: 'board_read' },
  fusenote: { title: "BREAKER BOX", body: "MAIN - LIGHTS - PUMPS\n\nIf the lights go out, pull the red lever back up.\n\n(Someone has scratched into the paint: IT LIKES THE DARK)" },
};

export const PC_FILES = {
  log: { name: 'SHIFT_LOG.TXT', body: "SHIFT LOG - MILE 41\n\n2019 Marcus: quit after 3 nights. said the bell rings by itself.\n2021 Priya: quit. walked off at 3:10 AM.\n2022 Dev: quit. would not say why.\n2023 Hannah: quit. left her coat.\n2024 Tyler: quit. note says: don't answer the phone at three.\n\n(each one is signed off by G. Dunmore with the same line: 'Resigned.')", clue: 'prev_clerks' },
  mail: { name: 'MAIL (1 new)', body: "FROM: G.Dunmore\nTO: night-shift\nSUBJ: rules\n\n1. Sell people what they ask for.\n2. Don't argue with the customers after 2 AM.\n3. Cellar is off limits. Always.\n4. If anyone asks for Earl, say he's not in.\n\nThanks - G" },
  cctv: { name: 'CCTV SETTINGS', body: "CAM 1 pumps ..... ONLINE\nCAM 2 aisles .... ONLINE\nCAM 3 stock ..... ONLINE\nCAM 4 road ...... ONLINE\nCAM 5 rear lot .. ONLINE\nCAM 6 cellar .... DISCONNECTED (1996)\n\n> reconnect CAM 6?", action: 'cam6' },
  inc: { name: 'INCIDENT_1989.SCN', body: "COUNTY SHERIFF - INCIDENT 89-114\nMissing: Daniel Pruitt, 19\nStatement of E. Mercer: 'ran off.'\nDeputy note: Mercer's assistant, G. Dunmore (17), refused to speak. Shaking. Asked to go home.\n\nCase closed 1990. No body.", clue: 'incident' },
};

export const TASKS = [
  { id: 'clockin', t: 'Clock in at the office computer' }, { id: 'coffee', t: 'Brew a fresh pot of coffee' }, { id: 'mop', t: 'Mop the spill in aisle 2' },
  { id: 'restock', t: 'Restock the chip rack' }, { id: 'trash', t: 'Take the trash out back' }, { id: 'cams', t: 'Check the security cameras' },
];

export const CLUES = {
  password: 'The PC password is mercer71.', danny_missing: 'Danny Pruitt, 19, the night clerk, vanished on Nov 14, 1989.', walt_dead: 'Walt, the trucker who came in tonight, vanished in 1993. He was already dead.',
  anniversary: 'Today is the anniversary: Nov 14.', ledger_read: "Earl's ledger lists victims, one every few years, each on or near Nov 14.", gary_polaroid: 'Gary was there in 1989. He helped Earl.', tape_heard: "Danny's tape: the safe combination is the year the station opened, 1971.", prev_clerks: 'Five previous night clerks quit mysteriously.', incident: 'A deputy in 1989 noted Gary Dunmore, 17, was shaking and silent.', board_read: 'The wall of IDs points to TANK 3 under the hatch.', danny_called: 'Danny called from beyond. He is under the tank, under the floor.',
};

export const ENDINGS = {
  closing_time: { n: 1, title: 'CLOSING TIME', sub: 'True ending', sting: 'good', pages: ["The cruiser lights painted the rain red and blue. Two deputies went down into the cellar with a lantern and did not come up for a long time.", "They found Danny Pruitt under the steel hatch with a silver locket in his hands. Eight others were found in the old tank beside him.", "At dawn, the customers stood in a line outside the glass. Walt tipped his cap. The woman took a small hand in hers. One by one, they walked into the gray light and were gone.", "Mile 41 Gas & Go never opened again. You never worked another night shift. But on rainy nights, you still hear the bell, and it sounds like thank you."] },
  long_walk: { n: 2, title: 'THE LONG WALK', sub: 'You survived', sting: 'neutral', pages: ["You ran until the station was only a glow behind the trees.", "At dawn a pickup rolled up out of the fog. 'Rough night, kid?' Gary leaned out the window, smiling like nothing had happened.", "You never learned what was under the floor. You never told anyone. Some nights you still hear a bell ringing from a road you do not drive.", "The station opened again that evening. The night shift was already posted. Someone new was hired."], alt: ["The sun came up and the rain stopped as if it had never been.", "Gary's pickup crunched into the lot at six sharp. 'Quiet night?' he asked. You nodded. He did not look at you.", "He handed you tomorrow's schedule. Same hours. Same station.", "You took it. You do not remember why."] },
  next_clerk: { n: 3, title: 'THE NEXT CLERK', sub: 'Bad ending', sting: 'bad', pages: ["The pen was cold. The ink was warm.", "Your name went into the ledger under the others. The lights came up. The customers came in out of the rain, one after another, and you served them all.", "In the morning, a new teenager arrived early for their first shift. The counter was empty. The register drawer was open, and a note in your handwriting said: 'Sell people what they ask for.'", "On the wall behind the counter there was a new photograph. Everyone looked very happy. You were behind the register, smiling, and you have never been allowed to leave."] },
  trial_by_fire: { n: 4, title: 'TRIAL BY FIRE', sub: 'Alternate ending', sting: 'bad', pages: ["The gasoline caught with a sound like a great breath.", "You ran up the stairs with the heat on your back and the whole cellar roaring behind you. Earl's scream rose over the fire and then was gone.", "The Mile 41 station burned until sunrise. The fire department found nothing in the cellar but ash, and a steel tank full of bones.", "The sheriff had questions. So did the newspapers. The town stopped speaking of Mile 41, and so did you. But sometimes, when you smell gasoline, you hear someone say thank you."] },
  customer_service: { n: 5, title: 'CUSTOMER SERVICE', sub: 'Secret ending', sting: 'neutral', pages: ["You served everyone who came in. You gave each of them what they asked for, and none of them gave you any trouble at all.", "Earl approved. 'A faithful clerk,' he said, and the lights stayed on until dawn.", "At six, Gary arrived with a name tag already printed. 'Employee of the Month,' it read, though no month was named.", "You wear it still. The customers come. The rain falls. The night shift never seems to end."] },
  help_on_the_way: { n: 6, title: 'HELP IS ON THE WAY', sub: 'Bad ending', sting: 'bad', pages: ["The patrol car pulled in under the canopy without a siren. The lights were off. The rain did not touch it.", "The officer stepped out. His face was a pale shape beneath his hat. 'We've been looking for you for a very long time, Danny,' he said, and he opened the back door.", "You tried to explain that you were not Danny. The door closed gently and the cruiser backed out into the fog.", "County dispatch has no record of your call. The unit number belongs to a car that was retired in 1990."] },
};

export const ENDING_ORDER = ['closing_time', 'long_walk', 'next_clerk', 'trial_by_fire', 'customer_service', 'help_on_the_way'];
export const ENDING_HINTS = {
  closing_time: 'Find the truth. Free Danny. Call for help. Survive until help arrives.', long_walk: 'Run, or just survive the night.', next_clerk: 'Sign the ledger. Or get caught.', trial_by_fire: 'Some things are best burned.', customer_service: 'Give every strange customer exactly what they want.', help_on_the_way: 'Ask for help too soon.',
};
