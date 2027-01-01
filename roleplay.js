/* Step into a role: short stories where the player is somebody, talks to people and lives with the choice.
   Everyone and every place in them is made up. Looking around first finds details that open better answers.
   Only endings are saved, never what was said. Loaded after journey.js and before backup.js.

   A scene:  who (an id in CAST, or '' for none), says, look (things to examine: id, icon, name, text), picks.
   A pick:   say, to (next scene or ending), t (habit it shows), why (what the debrief says about it),
             mood (how the other person feels about it), need (a detail to have found, or 'me:<strength>'),
             to can also be [[least mood, place], ..., place]: the first one the mood reaches.
   Ids of stories, endings, strengths and habits are saved: don't rename them. Run `node scripts/check-roleplay.js`. */
const ROLE_POINTS = { best:80, good:40, rough:20 }, MOOD_START = 2;
const HABITS = {
  careful:{ icon:'🔍', name:'Careful', line:'You check before you trust.' },
  kind:{ icon:'💛', name:'Kind', line:'You notice how people feel.' },
  calm:{ icon:'🌊', name:'Calm', line:'You slow things down when they speed up.' },
  bold:{ icon:'🔥', name:'Bold', line:'You step forward when it counts.' },
};
const CAST = {
  vale:{ icon:'📞', name:'“Dr. Vale”' }, rosa:{ icon:'👩‍💼', name:'Rosa, your manager' }, mina:{ icon:'👩‍⚕️', name:'Mina, who runs the clinic' }, theo:{ icon:'🧑‍💻', name:'Theo, part-time IT' },
  gus:{ icon:'💂', name:'Gus, the night guard' }, ada:{ icon:'👩‍🏫', name:'Ms. Adeyemi, school IT' }, finn:{ icon:'🧢', name:'Finn, your friend' }, june:{ icon:'🎟️', name:'June, at the badge desk' }, sol:{ icon:'🧑‍🔧', name:'Sol, sitting alone' }, pick:{ icon:'🔓', name:'Ray, at the lock table' },
};
const ROLES = [
  { id:'desk', icon:'🎧', name:'The 4:55 Call', part:'Help desk, Friday afternoon', line:'Five minutes to the weekend. Someone very important needs a password.', start:'ring', scenes:{
    ring:{ who:'vale', says:'Finally! This is Dr. Vale. I’m locked out, and I’m on stage in ten minutes. Reset my password and read it to me. Quickly, please.',
      look:[ { id:'number', icon:'☎️', name:'The caller ID', text:'The call comes from outside the company. Caller ID can be faked anyway, so a right number wouldn’t prove much either.' }, { id:'note', icon:'🗒️', name:'The sticky note on your screen', text:'“No reset without a call back. Use the number in the staff directory, NOT one they give you. Rosa”' } ],
      picks:[ { say:'“Of course. What should the new password be?”', to:'given', t:'kind', why:'Kind, but to whom? You hadn’t checked who was calling.' },
        { say:'“I can help. First I need to check that it’s you.”', to:'push', t:'careful', mood:1, why:'You offered help and a check in the same breath. That’s the whole job.' },
        { say:'“Sounds stressful. Let’s get you there. I’ll take it one step at a time.”', to:'push', t:'calm', mood:1, why:'Rushing is a tool. A calm voice takes it away.' } ] },
    given:{ who:'vale', says:'Sunshine1 will do. And turn off that code thing on my phone. I don’t have it with me.',
      picks:[ { say:'“Done and done. Good luck on stage!”', to:'breach', t:'kind', why:'The code on the phone was the last lock on the door.' },
        { say:'“Wait. I should have checked first. Let me call you back.”', to:'push', t:'bold', why:'Stopping halfway takes nerve. It’s never too late to check.' } ] },
    push:{ who:'vale', says:'Check? Do you know who I am? I’ll remember your name. Just text the code to this new number.',
      look:[ { id:'calendar', icon:'📅', name:'The shared calendar', text:'Dr. Vale: “Flight to Denver, 3:30 to 6:10.” It’s 4:56. Nobody’s on a stage. Dr. Vale is in the air.' } ],
      picks:[ { say:'“I’ll call you back on the number in our directory. It takes one minute.”', to:'callback', t:'careful', why:'You chose the number. A caller can’t fake that.' },
        { say:'“What’s the title of your talk? I’d love to hear about it.”', need:'calendar', to:'slip', t:'bold', mood:1, why:'You used what you knew. Still, a good liar can answer questions, so a call back is stronger.' },
        { say:'“Please don’t report me. Okay, here’s the code.”', to:'breach', t:'kind', why:'Fear made the choice. That’s what the threat was for.' },
        { say:'“I hear how worried you are. I’d do this for anyone, so that nobody can pretend to be you.”', need:'me:kind', to:'callback', t:'kind', mood:2, why:'You made the rule about protecting them. Real people usually relax.' } ] },
    slip:{ who:'vale', says:'The… title? It’s about… medicine. Look, forget it. Is there someone else there I can talk to?',
      picks:[ { say:'“Yes, my manager. I’ll connect you, and I’ll write down that you called.”', to:'callback', t:'calm', why:'Calm, polite, and on the record.' }, { say:'Hang up. That was fun.', to:'quiet', t:'bold', why:'You were right. But the next person on the desk doesn’t know yet.' } ] },
    callback:{ who:'rosa', says:'The line went dead? And the real Dr. Vale’s phone goes to voicemail. Hm. What do you want to do? It’s five o’clock.',
      picks:[ { say:'“Report it now, and warn the other desks before I go home.”', to:'hero', t:'careful', why:'They’ll try someone else next. Your warning gets there first.' },
        { say:'“Lock the account for the weekend, to be safe.”', to:'locked', t:'bold', why:'Safe, but Dr. Vale lands in an hour and can’t work. Ask before you lock.' },
        { say:'“Nothing happened, so I’ll tell people on Monday.”', to:'quiet', t:'calm', why:'Nothing happened to you. A failed try is still news.' } ] } },
    ends:{ hero:{ rank:'best', name:'The call that went nowhere', text:'Two other desks get the same call at 5:10. Both are ready. On Monday there’s a plant on your desk, with a card from the real Dr. Vale: “Thank you for not trusting me.”' },
      locked:{ rank:'good', name:'Safe, and a bit too safe', text:'The caller gets nothing. Neither does Dr. Vale, who spends Saturday locked out. You say sorry, and Rosa adds a line to the sticky note: “Ask first.”' },
      quiet:{ rank:'good', name:'Not on my watch', text:'You didn’t fall for it. The night shift did, at 7:20. Next time, you’ll tell them.' },
      breach:{ rank:'rough', name:'A very bad Monday', text:'The real Dr. Vale lands to 400 strange messages sent in their name. Rosa doesn’t shout. She sits down next to you and says, “This happens to good people. Let’s fix it together.”' } },
    learn:'Pressure, rank and a ticking clock are the three oldest tricks there are. Call back on a number you already have.', src:'https://www.cisa.gov/news-events/news/avoiding-social-engineering-and-phishing-attacks',
    real:{ say:'People who study tricks like this', topics:['socialengineering', 'osint', 'privacy'], cats:['con', 'meetup'] } },

  { id:'clinic', icon:'🐾', name:'Monday at the Clinic', part:'The one they call when computers break', line:'An animal clinic opens in an hour. Every screen shows the same red message.', start:'door', scenes:{
    door:{ who:'mina', says:'Thank goodness. They all say the same thing: pay, or lose everything. Theo wants to pull every plug. I have a dog coming in for surgery at nine. What do I do?',
      look:[ { id:'lights', icon:'💡', name:'The network box', text:'The lights are flickering like mad. Something is still moving between the computers, right now.' }, { id:'drive', icon:'💾', name:'The shelf behind the desk', text:'A backup drive, unplugged, with a label in neat handwriting: “Fridays. Unplug after!” It missed the whole thing.' } ],
      picks:[ { say:'“Unplug the network cables and turn off the Wi-Fi. Leave the computers on.”', to:'cut', t:'careful', mood:1, why:'This stops the spread and keeps the clues that live in memory.' },
        { say:'“Pull the plugs. All of them. Now.”', to:'dark', t:'bold', why:'It does stop the spread. It also wipes clues from memory. It’s the backup plan, for when you can’t disconnect.' },
        { say:'“First, breathe. Is every animal okay?”', to:'cut', t:'kind', mood:2, why:'People and animals first. Then you cut the network together, in half the time.' } ] },
    dark:{ who:'theo', says:'Okay, it’s all off. But now I can’t see what it was, or where it came from. Do I switch one on again?',
      picks:[ { say:'“Leave them off. Take a photo of the note, and write down what you remember.”', to:'money', t:'calm', why:'Good recovery. Memory fades fast, so write it down.' }, { say:'“Yes, start the main one. We’ll have a look.”', to:'spread', t:'bold', why:'It was still connected. It picked up where it left off.' } ] },
    cut:{ who:'theo', says:'Cables are out. The lights stopped. I, um… I opened an invoice on Friday. It looked funny. I didn’t tell anyone. Is this my fault?',
      picks:[ { say:'“Thank you for telling me. That helps more than you know. What did it look like?”', to:'money', t:'kind', mood:2, why:'Theo just saved you a day of searching. People only speak up where it’s safe to.' },
        { say:'“We’ll talk about that later.”', to:'money', t:'calm', why:'Fair, but Theo knows the one thing you need. Ask now, gently.' },
        { say:'“You should have said something on Friday!”', to:'money', t:'bold', mood:-2, why:'True, and it doesn’t help. Next time, Theo will hide it for longer.' } ] },
    money:{ who:'mina', says:'They want $4,000 by noon. That’s less than one day closed. Should I just pay?',
      picks:[ { say:'“Before anything else: the drive on that shelf was unplugged. We may not need them.”', need:'drive', to:'plan', t:'careful', mood:2, why:'You looked around first, so you had something better than an opinion.' },
        { say:'“Paying doesn’t promise you anything. Let’s report it, and look for a backup.”', to:'plan', t:'calm', mood:1, why:'Some who pay never get their files back. Reporting brings help, and sometimes a free fix.' },
        { say:'“It’s your clinic. Pay, and let’s move on.”', to:'paid', t:'kind', why:'It feels kind to end it quickly. But it ends nothing.' } ] },
    plan:{ who:'mina', says:'All right. But the dog is here. Biscuit. He’s nine, and he’s nervous. Can we even work like this?',
      picks:[ { say:'“Paper charts today. I’ll call it in, and we clean each computer before the files go back.”', to:[[4, 'biscuit'], 'slow'], t:'careful', why:'Clean first, then restore. The other way round, you lose the backup too.' },
        { say:'“Plug the backup into that computer. You’ll have your files in ten minutes.”', to:'spread', t:'bold', why:'The computer was still infected. Now the only good copy is, too.' },
        { say:'“What do you need for Biscuit? Just Biscuit. We’ll do the rest after.”', need:'me:calm', to:'biscuit', t:'calm', mood:1, why:'You made an enormous morning small enough to start.' } ] } },
    ends:{ biscuit:{ rank:'best', name:'Biscuit goes home', text:'Surgery by paper chart. By Wednesday every computer is clean and the files are back, minus one weekend. Theo now teaches everybody what a funny invoice looks like. Biscuit gets a cone, and hates it.' },
      slow:{ rank:'good', name:'Open again on Thursday', text:'It works, slowly. Nobody quite says what they saw on Friday, so the search takes two more days. The files come back. The trust takes a little longer.' },
      paid:{ rank:'rough', name:'Paid in full', text:'Half the files open. A week later there’s a new message, and a bigger number. Mina tapes a sign above the desk: “Ask for help first.”' },
      spread:{ rank:'rough', name:'One more red screen', text:'The last clean copy turns red while you watch. It’s a long month of typing from paper. Later you teach a class about it, and nobody in that room ever forgets.' } },
    learn:'Disconnect, don’t panic, report it, and clean before you restore. Keep one backup unplugged.', src:'https://www.cisa.gov/stopransomware/ransomware-guide',
    real:{ say:'People who do this for a living', topics:['blueteam', 'forensics', 'malware'], cats:['con', 'meetup'] } },

  { id:'guard', icon:'📋', name:'The Clipboard', part:'Hired to break in, with permission', line:'The company asked you to test its doors. Nobody told the guard.', start:'lobby', scenes:{
    lobby:{ who:'', says:'11:40 at night. You’re in the lobby with a clipboard and a borrowed vest. Your letter of permission is in your pocket. The side door is held open with a folded napkin.',
      look:[ { id:'letter', icon:'📄', name:'Your letter', text:'It names you, the address, tonight’s date and two people to call, day or night. One line is underlined: “Third floor is OFF LIMITS.”' }, { id:'napkin', icon:'🧻', name:'The napkin', text:'There’s a shoe print, and a coffee ring. Somebody does this every night, so they can come back from a break.' } ],
      picks:[ { say:'Photograph the napkin. Then walk in through the side door.', to:'hall', t:'careful', why:'Proof first. A finding without proof is just a story.' }, { say:'Go to the front desk and talk your way in.', to:'hall', t:'bold', why:'A brave test, and a useful one. The desk was empty.' }, { say:'Skip it. Find a window.', to:'alarm', t:'bold', why:'Nobody agreed to broken glass. Your letter has limits for a reason.' } ] },
    hall:{ who:'', says:'You’re in. The elevator has a button for three, and it’s lit up. The door up there is open. You can see it on the screen at the empty desk. It would look amazing in your report.',
      picks:[ { say:'Write down that it’s open. Stay on the second floor.', to:'caught', t:'careful', why:'The letter says no. Your word is the only thing you really sell.' }, { say:'Just a quick look. One photo.', to:'third', t:'bold', why:'One step past permission, and it isn’t a test any more.' } ] },
    third:{ who:'gus', says:'Stop right there! This floor is patient records. Who ARE you?',
      picks:[ { say:'“I’m a tester. I went too far, and I’m sorry. Please call the number on this letter.”', to:'over', t:'kind', why:'Honest at last. It’s the only thing that helps now.' }, { say:'Run.', to:'alarm', t:'bold', why:'Testers never run. Running turns a mistake into an emergency.' } ] },
    caught:{ who:'gus', says:'Hey! Evening. Nobody’s meant to be here. That vest isn’t ours. What’s on the clipboard?',
      picks:[ { say:'“Just the fire inspection. You can go back to your coffee.”', to:'doubt', t:'bold', why:'It’s part of the test, and it’s a fair one. Be ready to stop the moment he doubts you.' },
        { say:'“You got me. I’m here to test the building, and you just passed.”', to:'call', t:'kind', mood:2, why:'You let him win, because he did.' },
        { say:'Hold still, hands where he can see them. “My letter’s in my left pocket. May I?”', to:'call', t:'calm', mood:1, why:'Someone is startled and it’s midnight. Say what your hands are doing.' } ] },
    doubt:{ who:'gus', says:'At midnight? Hm. No. Stay there, please. I’m calling this in.',
      picks:[ { say:'“That’s exactly right. Here’s my letter. Please do call.”', to:'call', t:'kind', mood:2, why:'The test is over, and he’s the best part of the report.' }, { say:'“Do you want to lose your job over this?”', to:'alarm', t:'bold', why:'Threats don’t test a building. They only hurt the person in it.' } ] },
    call:{ who:'gus', says:'This letter has a phone number on it. But you could’ve printed that yourself, couldn’t you?',
      look:[ { id:'book', icon:'📒', name:'The binder on his desk', text:'“Emergency contacts.” The same security manager is in here, with the same number. He can check without trusting you at all.' } ],
      picks:[ { say:'“I could have. Is that person in your own binder? Use that number.”', need:'book', to:'gold', t:'careful', why:'You taught him to check you properly. That’s rarer than any lockpick.' },
        { say:'“It’s real, I promise.”', to:'fine', t:'calm', why:'It was real. But a fake tester would say the same four words.' },
        { say:'“Look, it’s late. Can’t you just let me go?”', to:'alarm', t:'bold', why:'Now you sound exactly like somebody who shouldn’t be here. Let the check happen.' },
        { say:'“Good question! Don’t take my word for it. Who would you normally call?”', need:'me:careful', to:'gold', t:'careful', why:'Your eye for detail made him the expert. He’ll remember it.' } ] } },
    ends:{ gold:{ rank:'best', name:'Employee of the month', text:'Gus checks, twice, and then shows you three more doors that don’t close. Page one of your report says his name. The napkin gets its own page. They buy a better door, and Gus gets the day off.' },
      fine:{ rank:'good', name:'It all checks out', text:'The manager answers, yawning, and it’s fine. The report is good. In the car you think: he called the number that I gave him. You add that to the report, too.' },
      over:{ rank:'rough', name:'Out of bounds', text:'You tell the client yourself, before anyone else can. They’re not happy, but they thank you for saying it. You read every letter twice now, out loud.' },
      alarm:{ rank:'rough', name:'Blue lights', text:'Two police cars, a long talk and a very tired lawyer. The letter keeps you out of a cell, but not out of trouble. The napkin never makes it into a report.' } },
    learn:'Permission in writing is what separates a tester from a burglar. Stay inside it, even when a door is open.', src:'https://csrc.nist.gov/pubs/sp/800/115/final',
    real:{ say:'Places to pick a lock, with permission', topics:['physical'], cats:['con', 'meetup', 'maker'] } },

  { id:'bug', icon:'🚪', name:'The Open Door', part:'A student who noticed something', line:'You changed one number in a web address. Now you’re looking at someone else’s grades.', start:'screen', scenes:{
    screen:{ who:'finn', says:'Whoa. Is that Maya’s report card? How did you DO that? Do mine! No, do the principal’s!',
      look:[ { id:'url', icon:'🔗', name:'The address bar', text:'It ends in “student=1042”. Yours is 1041. The site never asks whether you’re allowed to see 1042. That’s the whole problem, in one number.' }, { id:'policy', icon:'📃', name:'The bottom of the page', text:'A tiny link: “Found a problem? Write to the IT office.” There’s an address, and a promise to answer in three days.' } ],
      picks:[ { say:'Close the page. “That’s not ours to read.”', to:'after', t:'kind', why:'Maya never knew. You looked after her anyway.' }, { say:'“One more, just to be sure it’s real.”', to:'more', t:'bold', why:'One was enough to prove it. Every extra page is somebody’s private life.' }, { say:'Write down what you did, step by step. Then close it.', to:'after', t:'careful', why:'Steps, not secrets. That’s everything a report needs.' } ] },
    more:{ who:'finn', says:'It works for ALL of them! We could download the whole school. You’d be famous!',
      picks:[ { say:'“No. I’ve already seen more than I should. I’m going to report it.”', to:'after', t:'calm', why:'You stopped, and you’ll say what you saw. That’s how you put it right.' }, { say:'“Let’s post it. Then they’ll have to fix it.”', to:'posted', t:'bold', why:'Now everyone has the key, and the door is still open.' } ] },
    after:{ who:'finn', says:'But if you tell them, won’t you get in trouble? You could send it without your name. Or tell them they have to pay you!',
      picks:[ { say:'“I’ll use the address they ask people to use, and I’ll sign it.”', need:'policy', to:'reply', t:'careful', mood:2, why:'They told you where to knock. Using that door protects you, too.' },
        { say:'“I’ll ask a teacher I trust to come with me.”', to:'reply', t:'calm', mood:1, why:'Bringing an adult is smart, not weak. Professionals bring lawyers.' },
        { say:'“You’re right. They should pay, or I’ll tell everyone.”', to:'threat', t:'bold', why:'A reward is a gift they can offer. Asking with a threat is a crime.' } ] },
    threat:{ who:'ada', says:'I have a message here that says “pay me, or else.” I hope that isn’t what you meant. Is it?',
      picks:[ { say:'“No. I wrote it badly, and I’m sorry. I only want it fixed. Here are the steps.”', to:'reply', t:'kind', mood:-1, why:'A real apology, and then something useful. It doesn’t erase it, but it helps.' }, { say:'“Maybe it is.”', to:'posted', t:'bold', why:'From here on, nobody is talking about the bug.' } ] },
    reply:{ who:'ada', says:'I read your message. My stomach dropped. You could see all of them? Tell me exactly what you looked at. Please be honest.',
      picks:[ { say:'“Here’s what I saw, and I didn’t keep any of it. Change this number, and you’ll see it too.”', to:[[3, 'thanks'], 'fixed'], t:'careful', why:'Honest, exact and short. She can fix that before lunch.' },
        { say:'“Nothing, really. It was mostly Finn.”', to:'fixed', t:'calm', why:'Their logs show every page. The truth would have cost you less.' },
        { say:'“That must be an awful message to get. I can stay and show you, if that helps.”', need:'me:kind', to:'thanks', t:'kind', mood:1, why:'You remembered there was a person at the other end of the bug.' },
        { say:'“I’d like to help fix it. Could I learn how?”', need:'me:bold', to:'thanks', t:'bold', mood:1, why:'You asked for the thing you really wanted. It was a good thing to want.' } ] } },
    ends:{ thanks:{ rank:'best', name:'The door is closed', text:'It’s fixed by Thursday. Ms. Adeyemi asks if you’d like to help on Wednesdays. The first thing she teaches you is how the check should have worked. Maya never finds out, and that’s how you know it went well.' },
      fixed:{ rank:'good', name:'Fixed, with a talk', text:'The bug is gone in a week. You also get a long talk about what you looked at, and it’s fair. You go back later with one good question. She smiles at that.' },
      posted:{ rank:'rough', name:'Everybody knows', text:'By lunch, half the school has read the other half’s grades. Maya doesn’t come in the next day. You’d give anything to have those two minutes back. So you start with her, and you say sorry.' } },
    learn:'Found a hole? Stop early, keep nothing, and tell the people who can fix it. Only test what you’re allowed to test.', src:'https://www.cisa.gov/resources-tools/programs/coordinated-vulnerability-disclosure-cvd-program',
    real:{ say:'Places where breaking in is the game', topics:['ctf', 'redteam'], cats:['ctf', 'con', 'meetup'] } },

  { id:'badge', icon:'🎪', name:'First Badge', part:'Alone at your first con', line:'Everyone seems to know someone. You know where the door is.', start:'desk', scenes:{
    desk:{ who:'june', says:'Welcome! Here’s your badge. First time? There are about two thousand people in there, and every one of them had a first time.',
      look:[ { id:'sticker', icon:'🏷️', name:'The bowl of stickers', text:'Little green dots, with a sign: “Wear one if you’d like people to say hello.” About half the crowd is wearing one.' }, { id:'board', icon:'📌', name:'The board by the door', text:'“Lock table, all day, no experience needed. 2:00 talk: My first bug. Quiet room: 104.”' } ],
      picks:[ { say:'“Yes. And I’m a bit nervous.”', to:'hall', t:'kind', mood:2, why:'You said it out loud, and it got smaller. June’s first time was worse. She tripped on stage.' }, { say:'“What would you do first, if you were me?”', to:'hall', t:'careful', mood:1, why:'Volunteers know everything, and hardly anyone asks.' }, { say:'“Nope! Been to loads.”', to:'hall', t:'bold', why:'It got you through the door. It also closed a friendly one.' } ] },
    hall:{ who:'', says:'It’s loud. There’s a table covered in padlocks, and a crowd around it. On a bench by the wall, someone is sitting alone, turning a homemade badge over and over.',
      picks:[ { say:'Put on a green dot. Then walk over to the lock table.', need:'sticker', to:'locks', t:'bold', mood:1, why:'A tiny signal, and it did half the work for you.' }, { say:'Go to the lock table and watch.', to:'locks', t:'calm', why:'Watching is a fine way to start. Nobody minds.' }, { say:'Sit near the person on the bench. “Did you make that?”', to:'bench', t:'kind', mood:1, why:'You asked about the thing in their hands. It’s the easiest question in the building.' }, { say:'Find the quiet room for ten minutes first.', need:'board', to:'bench', t:'calm', mood:1, why:'You looked after yourself, and came back with room for other people.' } ] },
    locks:{ who:'pick', says:'Want a go? It’s easy, a baby could do it. Everybody gets the first one in a minute. …No? Huh. Most people have it by now.',
      picks:[ { say:'“It’s my first one. Could you show me what I should be feeling for?”', to:'click', t:'bold', mood:1, why:'You told him what you need. Most people are glad to know.' }, { say:'“I’m going to go slowly. I like slow.”', to:'click', t:'calm', mood:1, why:'You set your own clock. Locks like that, too.' }, { say:'Put it down and walk away.', to:'bench', t:'calm', why:'It’s fine to leave. His words were careless. They weren’t the truth about you.' } ] },
    click:{ who:'', says:'Click. It opens in your hand, and you make a noise you didn’t plan. Somebody laughs, the nice kind. Behind you, the person from the bench is watching, a few steps back.',
      picks:[ { say:'Hold out the lock. “Do you want to try? I’ll show you what he showed me.”', to:'sol', t:'kind', mood:2, why:'Five minutes ago that was you. Now you’re the one who makes room.' }, { say:'Ask for a harder one.', to:'solo', t:'bold', why:'Good for you! You’ll see the person on the bench again. Maybe next time.' } ] },
    bench:{ who:'sol', says:'Oh! Yeah. I made it. It’s not very good. One of the lights doesn’t work. I almost didn’t wear it.',
      picks:[ { say:'“You MADE that? How do the lights know when to blink?”', to:'sol', t:'kind', mood:2, why:'A real question. Watch what happens to their face.' }, { say:'“You should’ve used a better battery.”', to:'solo', t:'careful', why:'You may be right. It wasn’t the moment. Ask first, then offer.' }, { say:'“Want to see if someone here can help us find the bad light?”', need:'me:bold', to:'sol', t:'bold', mood:2, why:'Us. One small word.' } ] },
    sol:{ who:'sol', says:'I’m Sol. This is my first one of these. I was going to leave at lunch, honestly. Are you… going to the two o’clock talk?',
      picks:[ { say:'“I am now. Save me a seat?”', to:[[5, 'friends'], 'nice'], t:'kind', why:'That’s it. That’s how it happens.' }, { say:'“Maybe! See you around.”', to:'nice', t:'calm', why:'Friendly, and a little too easy to lose. Swap a way to say hello again.' } ] } },
    ends:{ friends:{ rank:'best', name:'Two seats, third row', text:'The talk is good. The hour in the hallway after it is better. Somebody helps you two fix the light. Next year you’re both at the badge desk, and a nervous person walks up. “First time?” you say.' },
      nice:{ rank:'good', name:'A good day', text:'You learned something, and you talked to people, and you stayed until the end. On the way home you think of three things you wish you’d asked. Write them down. There’s always a next one.' },
      solo:{ rank:'good', name:'Hands full', text:'You open four locks and collect eleven stickers. It was a fine day. You do wonder about that badge with the broken light.' } },
    learn:'Nearly everyone is hoping somebody else will say hello first. Read the code of conduct, and then go and be that somebody.', src:'https://defcon.org/html/links/dc-code-of-conduct.html',
    real:{ say:'Your real first badge', topics:[], cats:['con'], match:/bsides/i } },
];

/* Real entries that fit a story: the closest ones, or the next ones on the calendar when we don't know where you are. */
function realFor(s, from, max = 3){
  const fits = RESOURCES.filter(r => s.real.cats.includes(r.category) && (!s.real.topics.length || (r.topics || []).some(t => s.real.topics.includes(t))) && (!s.real.match || s.real.match.test(r.name)) && !isVague(r) && !isPast(r) && !looksInactive(r) && (r.category !== 'con' || r.next));
  const key = from ? r => milesTo(from, r) : r => r.next || '9999'; return fits.map(r => [key(r), r]).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0).slice(0, max).map(x => x[1]);
}
const roleSave = () => Q.field.role, endKey = (s, e) => s.id + '-' + e, endFound = (s, e) => !!roleSave().ends[endKey(s, e)];
const endsFound = s => Object.keys(s.ends).filter(e => endFound(s, e)).length, endsTotal = () => ROLES.reduce((n, s) => n + Object.keys(s.ends).length, 0);
const endsSeen = () => ROLES.reduce((n, s) => n + endsFound(s), 0), rolesPlayed = () => ROLES.filter(s => endsFound(s)).length;
const bestFound = s => Object.keys(s.ends).some(e => s.ends[e].rank === 'best' && endFound(s, e));
/* Each ending counts once, so playing again is for the story. */
const rolePoints = () => ROLES.reduce((n, s) => n + Object.keys(s.ends).filter(e => endFound(s, e)).reduce((m, e) => m + ROLE_POINTS[s.ends[e].rank], 0), 0);
const newPlay = s => ({ s, at:s.start, mood:MOOD_START, seen:{}, log:[] });
const pickOpen = (p, play, strength) => !p.need || (p.need.startsWith('me:') ? p.need.slice(3) === strength : !!play.seen[p.need]);
const landing = (to, mood) => Array.isArray(to) ? (to.find(x => !Array.isArray(x) || mood >= x[0]) || '') : to;
/* Make a choice. Returns the ending's id, or '' while the story goes on. */
function playPick(play, p){
  play.mood += p.mood || 0; play.log.push({ say:p.say, t:p.t, why:p.why });
  const hit = landing(p.to, play.mood); play.at = Array.isArray(hit) ? hit[1] : hit;
  return play.s.ends[play.at] ? play.at : '';
}
const MOODS = [[6, '😄', 'delighted'], [4, '🙂', 'warming to you'], [2, '😐', 'not sure about you'], [-99, '😟', 'upset']];
const moodOf = n => MOODS.find(m => n >= m[0]);
/* The habit shown most so far. None until a few stories are done, and none on a tie. */
function topHabit(){
  const h = Object.entries(roleSave().habits).sort((a, b) => b[1] - a[1]); return h.length && h[0][1] >= 8 && (!h[1] || h[0][1] > h[1][1]) ? h[0][0] : '';
}
FIELD_BADGES.push(
  { icon:'🎭', name:'In character', how:'Finish a roleplay story', ok:() => rolesPlayed() >= 1 },
  { icon:'🌟', name:'Well played', how:'Reach the best ending of 3 stories', ok:() => ROLES.filter(bestFound).length >= 3 },
  { icon:'🃏', name:'Every side of it', how:'Find every ending of one story', ok:() => ROLES.some(s => endsFound(s) === Object.keys(s.ends).length) },
  { icon:'🎬', name:'Full cast', how:'Play every part', ok:() => rolesPlayed() === ROLES.length });

/* ---- Page half ---- */
const roleName = () => roleSave().name || Q.field.name || '';
const roleCard = (icon, name, text, cls = '') => { const d = document.createElement('div'); d.className = 'look ' + cls; d.innerHTML = `<span aria-hidden="true">${icon}</span><span><b>${esc(name)}</b> ${esc(text)}</span>`; questBody.appendChild(d); return d; };
function showRoles(){
  if (!roleSave().strength) return showCharacter();
  const me = HABITS[roleSave().strength], top = HABITS[topHabit()];
  screen('Step into a role', 'Be somebody else for three minutes. Look around, talk to people, and see what your choices do. There’s no wrong way to play, and you can always go again.');
  roleCard(me.icon, (roleName() || 'You') + '.', `Your strength: ${me.name.toLowerCase()}.${top ? ` How you really play: ${top.name.toLowerCase()}. ${top.line}` : ''}`);
  fieldHead('Choose a part');
  ROLES.forEach(s => questBody.appendChild(qButton('qopt', `<span class="qi" aria-hidden="true">${s.icon}</span><span><b>${esc(s.name)}</b><span>${esc(s.part)}. ${endsFound(s) ? `${endsFound(s)} of ${Object.keys(s.ends).length} endings found${bestFound(s) ? ' ★' : ''}.` : esc(s.line)}</span></span>`, () => startRole(s))));
  fieldNote('The people and places in these stories are made up. The advice is real.');
  row(miniButton('Change my character', showCharacter), miniButton('Back', openField));
}
function showCharacter(){
  const r = roleSave(); let strength = r.strength || '';
  screen('Who will you be?', 'Pick a name and one strength. Your strength gives you something to say that others can’t.');
  const name = field('Your character’s name (optional)', 24); name.value = roleName();
  fieldHead('Your strength');
  const buttons = Object.entries(HABITS).map(([id, h]) => { const b = qButton('qopt', `<span class="qi" aria-hidden="true">${h.icon}</span><span><b>${esc(h.name)}</b><span>${esc(h.line)}</span></span>`, () => { strength = id; mark(); }); b.dataset.id = id; questBody.appendChild(b); return b; });
  const mark = () => buttons.forEach(b => { const on = b.dataset.id === strength; b.setAttribute('aria-pressed', on); b.classList.toggle('chosen', on); }); mark();
  const msg = fieldNote(''); msg.setAttribute('role', 'status');
  row(primary(miniButton('That’s me', () => { if (!strength){ msg.className = 'fieldmsg'; msg.textContent = 'Pick a strength first.'; return; } r.name = name.value.trim(); r.strength = strength; saveQuest(); showRoles(); })), miniButton('Back', r.strength ? showRoles : openField));
}
function startRole(s){
  screen(s.name, s.line); roleCard(s.icon, 'Your part:', s.part + '.');
  const got = Object.keys(s.ends).filter(e => endFound(s, e)); if (got.length){ fieldHead('Endings you’ve found'); got.forEach(e => fieldNote((s.ends[e].rank === 'best' ? '★ ' : '') + s.ends[e].name)); }
  row(primary(miniButton(got.length ? 'Play it again' : 'Begin', () => showScene(newPlay(s)))), miniButton('Other parts', showRoles));
}
function showScene(play, note = ''){
  const s = play.s, c = s.scenes[play.at], who = CAST[c.who], mood = moodOf(play.mood), strength = roleSave().strength;
  screen(s.name, '');
  if (who){ const d = document.createElement('div'); d.className = 'rolewho'; d.innerHTML = `<span class="roleface" aria-hidden="true">${who.icon}</span><span><b>${esc(who.name)}</b><span><span aria-hidden="true">${mood[1]}</span> ${esc(mood[2])}</span></span>`; questBody.appendChild(d); }
  const says = document.createElement('p'); says.className = who ? 'rolesays' : 'rolescene'; says.textContent = c.says; questBody.appendChild(says);
  if (c.look){
    fieldHead('Look around');
    c.look.forEach(x => { if (play.seen[x.id]) roleCard(x.icon, x.name + '.', x.text); else questBody.appendChild(qButton('qopt rolelook', `<span class="qi" aria-hidden="true">${x.icon}</span><span><b>${esc(x.name)}</b></span>`, () => {
      const fresh = c.picks.some(p => p.need === x.id) || Object.values(s.scenes).some(z => z.picks.some(p => p.need === x.id)); play.seen[x.id] = 1; showScene(play, fresh ? 'That could come in handy.' : 'Good to know.'); })); });
  }
  const say = fieldNote(note); say.setAttribute('role', 'status');
  fieldHead('What do you do?');
  /* Same order every time you come back to a scene, but never best answer first by habit. */
  shuffled(c.picks, seeded('say ' + s.id + play.at)).filter(p => pickOpen(p, play, strength)).forEach(p => {
    const tag = !p.need ? '' : p.need.startsWith('me:') ? `${HABITS[strength].icon} Because you’re ${HABITS[strength].name.toLowerCase()}` : '🔎 Because you looked';
    questBody.appendChild(qButton('qopt casepick', `<span>${tag ? `<span class="roletag">${esc(tag)}</span>` : ''}${esc(p.say)}</span>`, () => { const end = playPick(play, p); if (end) finishRole(play, end); else showScene(play); }));
  });
  row(miniButton('Leave the story', showRoles));
}
function finishRole(play, id){
  const s = play.s, e = s.ends[id], isNew = !endFound(s, id);
  const badges = earn(() => { const r = roleSave(); if (isNew) r.ends[endKey(s, id)] = TODAY_YMD; play.log.forEach(x => { r.habits[x.t] = Math.min(99999, (r.habits[x.t] || 0) + 1); }); });
  screen(e.name, e.text);
  const tag = document.createElement('div'); tag.className = 'qtag'; tag.textContent = `${{ best:'★ Best ending', good:'Good ending', rough:'A rough ending' }[e.rank]}${isNew ? ` · +${ROLE_POINTS[e.rank]}` : ' · found before'} · ${endsFound(s)} of ${Object.keys(s.ends).length} found`; questBody.appendChild(tag);
  if (badges.length) showBadges(badges);
  fieldHead('How it went');
  play.log.forEach(x => roleCard(HABITS[x.t].icon, x.say, x.why, 'rolelog'));
  fieldHead('Take this with you'); fieldNote(s.learn);
  const a = document.createElement('a'); a.href = s.src; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Read more at ' + new URL(s.src).hostname.replace(/^www\./, ''); fieldNote('').appendChild(a);
  const real = realFor(s, suggestLoc); if (real.length){ fieldHead(s.real.say); real.forEach(r => questBody.appendChild(stopButton(r, [r.category === 'con' ? fmtDates(r) : '', r.city, suggestLoc ? fmtMiles(milesTo(suggestLoc, r)) : ''].filter(Boolean).join(' · ')))); }
  row(primary(miniButton('Play it again', () => showScene(newPlay(s)))), miniButton('Other parts', showRoles), miniButton('Back', openField));
}
