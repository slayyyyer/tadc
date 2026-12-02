/* 🍬 Return of the Infinite Sugar Bureau: the adventure itself, with no page attached.
 * start() opens a fresh filing; handle(state, text) runs one typed command and returns
 * { lines: [{ text, cls }], events: [{ type, ... }] }. status(state) summarizes the state for the page.
 * app.js prints the lines and turns events into sound, confetti and the trophy-ledger entry.
 * The engine is deterministic (no randomness), so the test can replay whole runs.
 * Every line here is original to this fan project. */
(function (root) {
  'use strict';

  const MAX_SCORE = 100;
  const BRILLIANCE = 12; // moves of alarming genius per gumball
  const PA_EVERY = 8;    // Caine's announcements, while Kinger is his usual self

  // ═══ the map ═══
  const DIR = { n: 'n', north: 'n', s: 's', south: 's', e: 'e', east: 'e', w: 'w', west: 'w', u: 'u', up: 'u', d: 'd', down: 'd' };
  const DIR_NAME = { n: 'NORTH', s: 'SOUTH', e: 'EAST', w: 'WEST', u: 'UP', d: 'DOWN' };
  const ROOMS = {
    lobby: { name: 'The Waiting Lobby', exits: { n: 'records', e: 'breakroom', w: 'cubicles' }, people: ['oracle'], words: ['lobby', 'waiting', 'fountain'] },
    records: { name: 'The Hall of Sticky Records', exits: { s: 'lobby', n: 'window' }, people: [], words: ['records', 'hall', 'cabinets', 'cabinet', 'filing', 'files', 'stacks'] },
    breakroom: { name: 'The Break Room', exits: { w: 'lobby' }, people: [], words: ['break', 'breakroom', 'kettle', 'kitchen'] },
    cubicles: { name: 'Cubicle Row', exits: { e: 'lobby' }, people: ['kinger'], words: ['cubicle', 'cubicles', 'row', 'desk'] },
    window: { name: 'Window ∞', exits: { s: 'records' }, people: ['caine'], words: ['window', 'infinity', 'counter'] },
  };

  const PEOPLE = {
    oracle: { name: 'The Oracle', words: ['oracle'], room: 'lobby' },
    kinger: { name: 'Kinger', words: ['kinger', 'king'], room: 'cubicles' },
    caine: { name: 'Caine', words: ['caine', 'commissioner', 'clerk', 'ringmaster'], room: 'window' },
    ragatha: { name: 'Ragatha', words: ['ragatha', 'me', 'myself', 'self', 'yourself'] },
  };
  const WHERE = {
    oracle: "She's in the lobby, being eternal.",
    kinger: "He's in Cubicle Row, WEST of the lobby.",
    caine: "He's at Window ∞, NORTH of the Hall of Sticky Records.",
  };

  const ITEMS = {
    needle: ['needle', 'thread', 'sewing'],
    ticket: ['ticket', 'number', 'candy heart', 'heart'],
    coin: ['coin', 'chocolate'],
    mug: ['mug', 'cup', 'cocoa'],
    form: ['form', 'return', 'sr', 'paperwork', 'halves', 'half'],
    pen: ['pen', 'candy cane', 'cane'],
    gumball: ['gumball'],
  };

  // ═══ words ═══
  const STOP = new Set(['the', 'a', 'an', 'at', 'please', 'my', 'some', 'this', 'that', 'her', 'his', 'its', 'just', 'around', 'quickly', 'politely', 'gently', 'carefully']);
  const VERBS = {
    look: 'look', l: 'look',
    examine: 'examine', x: 'examine', inspect: 'examine', read: 'examine', check: 'examine', search: 'examine', study: 'examine',
    go: 'go', walk: 'go', move: 'go', run: 'go', head: 'go', enter: 'go', skip: 'go',
    take: 'take', get: 'take', grab: 'take', pick: 'take', collect: 'take', fish: 'take',
    drop: 'drop', discard: 'drop',
    inventory: 'inventory', i: 'inventory', inv: 'inventory', pockets: 'inventory',
    talk: 'talk', ask: 'talk', chat: 'talk', speak: 'talk', greet: 'talk', hello: 'talk', hi: 'talk', consult: 'talk',
    give: 'give', hand: 'give', show: 'give', offer: 'give', feed: 'give',
    pay: 'pay',
    put: 'put', insert: 'put', place: 'put', slide: 'put', slip: 'put',
    use: 'use', apply: 'use',
    pour: 'pour', spill: 'pour', melt: 'pour',
    fill: 'fill', refill: 'fill',
    open: 'open', unstick: 'open', pull: 'open', peel: 'open', yank: 'open', tug: 'open',
    sew: 'sew', mend: 'sew', stitch: 'sew', fix: 'sew', repair: 'sew', patch: 'sew',
    sign: 'sign', write: 'sign', autograph: 'sign',
    hug: 'hug', comfort: 'hug', cuddle: 'hug', squeeze: 'hug',
    compliment: 'compliment', praise: 'compliment', thank: 'compliment', flatter: 'compliment',
    call: 'call',
    drink: 'drink', sip: 'drink',
    eat: 'eat', chew: 'eat', lick: 'eat', taste: 'eat', bite: 'eat', nibble: 'eat',
    file: 'file', submit: 'file',
    wait: 'wait', z: 'wait', queue: 'wait',
    sleep: 'sleep', nap: 'sleep', sit: 'sleep',
    dance: 'dance', twirl: 'dance', sing: 'sing', hum: 'sing', scream: 'scream', yell: 'scream', panic: 'scream',
    quit: 'quit', leave: 'quit', escape: 'quit', exit: 'quit',
    xyzzy: 'xyzzy', plugh: 'xyzzy',
    hint: 'hint', help: 'help', commands: 'help',
    score: 'score',
    restart: 'restart', reset: 'restart', again: 'restart',
  };
  const META = new Set(['help', 'hint', 'score', 'restart']);

  const has = (phrase, w) => (' ' + phrase + ' ').includes(' ' + w + ' ');
  const isDrawer = (phrase) => /\bdrawers?\b|drawer_/.test(phrase);
  function letterOf(phrase) {
    const tagged = /drawer_([a-z])/.exec(phrase);
    if (tagged) return tagged[1];
    return phrase.split(' ').find((w) => /^[a-z]$/.test(w)) || null;
  }
  function findItem(phrase) {
    const machine = has(phrase, 'machine');
    for (const [key, words] of Object.entries(ITEMS)) {
      if (key === 'gumball' && machine) continue; // "gumball machine" is a person, and she minds
      if (words.some((w) => has(phrase, w))) return key;
    }
    return null;
  }
  // gumballMeansOracle: when the phrase can only be a person, "gumball" is someone being rude.
  function findPerson(phrase, gumballMeansOracle) {
    for (const [key, p] of Object.entries(PEOPLE)) if (p.words.some((w) => has(phrase, w))) return { who: key, misnamed: false };
    if (has(phrase, 'machine') || has(phrase, 'vending')) return { who: 'oracle', misnamed: true };
    if (gumballMeansOracle && (has(phrase, 'gumball') || has(phrase, 'gumballs'))) return { who: 'oracle', misnamed: true };
    return null;
  }

  // ═══ state ═══
  function fresh() {
    return {
      room: 'lobby', prev: null, moves: 0, score: 0, awarded: {},
      inv: ['needle'], floor: {},
      ticketTaken: false, mugTaken: false, mug: 'empty', drawerOpen: false, formTaken: false, penTaken: false,
      form: { torn: true, filled: false, signed: false },
      served: false, brilliance: 0, freshGenius: false, everBrilliant: false, gumballs: 0,
      misnamed: 0, metCaine: false, done: false, cycles: {},
    };
  }
  const present = (s, who) => ROOMS[s.room].people.includes(who);
  const notHere = (who) => `${PEOPLE[who].name} isn't here. ${WHERE[who]}`;
  const holding = (s, key) => s.inv.includes(key);
  function cycle(s, key, list) { const i = s.cycles[key] || 0; s.cycles[key] = i + 1; return list[i % list.length]; }

  function io(s) {
    const lines = [], events = [];
    return {
      s, lines, events,
      say(text, cls = '') { lines.push({ text, cls }); },
      ev(type, data) { events.push(Object.assign({ type }, data)); },
    };
  }
  function award(o, id, pts, why) {
    if (o.s.awarded[id]) return;
    o.s.awarded[id] = pts;
    o.s.score += pts;
    o.say(`[+${pts}: ${why}]`, 'sys');
    o.ev('award', { pts });
  }

  // ═══ dialogue (all original) ═══
  const HUH = [
    "The Bureau doesn't have a form for that. It has a form for everything else. (HELP lists what works.)",
    "That's not something you can do here. Probably not anywhere.",
    'Caine would love that. The parser would not.',
  ];
  const WALLS = [
    "You can't go that way. There's a wall there. It's made of nougat, but it's still a wall.",
    'That way is a row of filing cabinets. They look at you, stickily.',
    'Nope. The Bureau only goes where the Bureau goes.',
  ];
  const PA = [
    'CAINE (over the PA): Attention, petitioners! Now serving number ∞! Please continue to hold! Forever!',
    'CAINE (over the PA): Reminder: the Bureau is not responsible for lost hats, lost time, or lost queens.',
    'CAINE (over the PA): A gumdrop chair has gone missing. If you are sitting on it, congratulations, you are now the chair.',
    "CAINE (over the PA): Today's sugar rate is one hundred percent! It's always one hundred percent! That's what makes it a rate!",
  ];
  const FAR_GENIUS = [
    'From Cubicle Row comes the sound of Kinger explaining the void to itself. The void is taking notes.',
    'Every filing cabinet you pass has alphabetized itself. Twice. In two different alphabets.',
    'CAINE (over the PA): Kinger, buddy, pal, please stop correcting the building. The building has feelings.',
    'A paper airplane glides past, folded with alarming precision. Written on its wing: a perfectly balanced budget.',
  ];
  const NEAR_GENIUS = [
    'Kinger is writing on the wall in frosting. It might be a map of the circus. It might be a map of you.',
    'KINGER (not looking up): Your left button is 0.3 millimeters higher than your right. It suits you.',
    'The lights dim for a moment, the way they do when someone nearby is thinking very, very hard.',
  ];
  const OFFENDED = [
    'THE ORACLE: Machine? MACHINE? I am THE ORACLE. The gumballs are a lifestyle. Try again, petitioner.',
    "THE ORACLE: The Oracle does not answer to 'gumball machine.' The Oracle does not answer to 'hey, you.' The Oracle answers to The Oracle.",
    'THE ORACLE: I foresaw you calling me that. I hoped I was wrong. I am never wrong. It is very lonely.',
    'THE ORACLE: *rattles her gumballs pointedly* Title. Please.',
  ];
  const ORACLE_TALK = [
    'THE ORACLE: Speak, petitioner. The Oracle sees all, knows all, and accepts chocolate coins. The fountain is RIGHT THERE. That is not a prophecy. That is a neighbor being helpful.',
    'THE ORACLE: I have foreseen your Return. It is sticky. They are all sticky.',
    'THE ORACLE: Ask, and the gumball shall answer. Pay first. The gumball has bills.',
  ];
  const ORACLE_AGAIN = [
    'THE ORACLE: Again? Clarity wears off, petitioner. So does chocolate. So do Tuesdays. Here.',
    'THE ORACLE: I foresaw you coming back. I foresaw the coin. I did not foresee it being quite this sticky.',
    'THE ORACLE: Another dose. Tell the king to think fast. He will. Alarmingly.',
  ];
  const KINGER_TALK = [
    "KINGER: Oh! Ragatha! I'm doing my taxes. I think. The form says WHERE I LEFT MY QUEEN at the top. Is that a tax?",
    'KINGER: Numbers are like pillows. Stack enough of them and you can hide inside.',
    'KINGER: The Oracle gave me a gumball once. I was clever for ages! Then I forgot what about. Then I forgot the gumball.',
    "KINGER: Line seven? Total sugar since the beginning of time? I can't even total my fingers. I keep getting eleven.",
  ];
  const BRIGHT_TALK = [
    'KINGER: Did you know there are exactly as many gumballs in The Oracle as there are seconds since I last saw my queen? I counted both. Neither number is comforting.',
    'KINGER: Your stitches form a perfect spiral, Ragatha. Each one is 1.618 times the last. You did that by heart. I did it by math. I prefer your way.',
    "KINGER: I know where my queen is. I know where EVERYTHING is. It's very loud, knowing where everything is.",
    "KINGER: I've reorganized the staplers by emotional weight. Please don't tell them which one is heaviest.",
  ];
  const AFTER_TALK = [
    'KINGER: I had the most wonderful dream. I could count everything. Ragatha, I think I counted YOU. You came to one. One wonderful you!',
    "KINGER: There's math on my walls. Somebody very smart was here. I hope they come back. I'd like to thank them.",
    "KINGER: I feel like I've misplaced something enormous. Not my queen. Bigger. My vocabulary?",
  ];
  const CAINE_HELLO = "CAINE: A PETITIONER! Welcome to Window ∞! I'm tonight's Commissioner of Sugar! The Bureau closed last year because nobody filed, so this year it's RETURN season! Return! Of the Bureau! It's a pun AND a deadline!";
  const CAINE_TALK = [
    'CAINE: Fun fact: the Bureau has one window and infinitely many people in line! The most efficient office in the void!',
    'CAINE: Sugar Returns are due at the end of time! Which is in about five minutes! No pressure! All the pressure!',
    "CAINE: I'd love to help you fill it in, but I'm only allowed to count up to fun!",
    'CAINE: The visor makes it official! I also have a stamp! Watch! *stamps a cloud* APPROVED!',
  ];
  const SELF_TALK = [
    'RAGATHA (to herself): One little problem at a time. One little problem at a time. ...Oh no, there are infinitely many.',
    "RAGATHA (to herself): You're doing great! You're doing SO great. Keep smiling. Smiling is load-bearing.",
  ];
  const SELF = 'You are Ragatha: a ragdoll with red yarn hair, a button eye, a patch or two, and a smile you keep on purpose. Your pockets hold a needle and thread, always.';
  const DRAWERS = {
    a: 'A is for AUDITS. Empty. Suspiciously, thoroughly empty.',
    b: 'B is for BUBBLE. Every receipt in here has a bite taken out of it. Some have a bite taken out of the bite.',
    c: "C is for CAINE. One expense report: 'Confetti, nine billion pieces. Business purpose: obviously.'",
    g: 'G is for GANGLE. Two copies of every form: one with a smiley face doodled in the corner, one with a little raincloud.',
    j: "J is for JAX. A single sticky note. It says 'no.' The o is a frowny face.",
    k: "K is for KINGER. Four hundred copies of a form titled WHERE I LEFT MY QUEEN, each filled in differently. One just says 'the fort?'",
    p: "P is for POMNI. A crayon drawing of a door marked EXIT, and under it, very small: 'is this one real?'",
    x: 'X is for... nobody knows. The drawer is full of question marks. One of them winks.',
    z: 'Z is for ZOOBLE. A form titled MISCELLANEOUS PARTS. Every box is checked. Some are checked twice, out of spite.',
  };

  // ═══ describing things ═══
  const DESC = {
    lobby: (s) => "Everything in the lobby is candy-coated: peppermint floor tiles, gumdrop chairs, and a spun-sugar ceiling that drips, politely, onto a licorice WET FLOOR sign. A banner reads: THE INFINITE SUGAR BUREAU · WE'RE BACK! (WE NEVER LEFT.)" +
      '\nA SYRUP FOUNTAIN burbles in the middle of the room; chocolate COINS glint at the bottom.' +
      `\nA TAKE-A-NUMBER spool hangs by the door${s.ticketTaken ? " (you already have a number; it's a big one)" : ''}. Above it, a sign: NOW SERVING: ∞.` +
      '\nIn the corner, on a velvet pedestal, sits THE ORACLE: a glass dome of gumballs with two very judgmental eyes.' +
      '\nExits: NORTH to the Hall of Sticky Records, EAST to the Break Room, WEST to Cubicle Row.',
    records: (s) => 'Filing cabinets stretch off into the distance, every one glazed in caramel. The drawers are labeled with candy letters from A to Z, and all of them are a little sticky.' +
      (s.drawerOpen
        ? '\nDrawer R (RETURNS) hangs open, dripping warm cocoa.' + (s.formTaken ? '' : ' A FORM is wedged inside.')
        : '\nDrawer R (RETURNS) is not a little sticky. Drawer R is glued shut with caramel so old it has fossils in it.') +
      '\nExits: SOUTH to the lobby, NORTH to Window ∞.',
    breakroom: (s) => 'A break room with a gingerbread fridge, a table of crumbs, and an enormous COCOA KETTLE labeled COCOA (DEDUCTIBLE). A poster shows a kitten dangling from a filing cabinet: HANG IN THERE (YOU ARE STUCK).' +
      (s.mugTaken ? '' : "\nA MUG hangs on a hook. It says WORLD'S OKAYEST AUDITOR.") +
      '\nExits: WEST to the lobby.',
    cubicles: (s) => (s.brilliance > 0
      ? "The graham-cracker walls of Cubicle Row are covered, floor to ceiling, in equations written in frosting. Kinger's eyes glow a soft, unsettling white. The staplers have arranged themselves by size. So have the in-trays. So, you notice, have your buttons."
      : s.everBrilliant
        ? "Rows of graham-cracker cubicles. The frosting equations on Kinger's walls are sliding slowly down, the way frosting does. Kinger is trying to lick one."
        : 'Rows of cubicles with walls made of graham crackers. Kinger has built his into a little fort of in-trays and staplers, and is filling out a form titled WHERE I LEFT MY QUEEN. He has been filling it out since Tuesday.') +
      (s.penTaken ? '' : '\nA candy-cane PEN rests on his desk.') +
      '\nExits: EAST to the lobby.',
    window: () => 'A single service window under a peppermint-striped awning, labeled with an enormous ∞. A glowing sign above it reads NOW SERVING: ∞. Behind the sugar-glass sits Caine in a green visor, Commissioner of Sugar for tonight only, stamping things that are not forms: a sandwich, a cloud, his own glove. A brass slot under the glass says RETURNS.' +
      '\nExits: SOUTH to the Hall of Sticky Records.',
  };

  function itemName(s, key) {
    switch (key) {
      case 'needle': return 'needle and thread';
      case 'ticket': return s.served ? 'number ticket (∞+1, with a footnote)' : 'number ticket (∞+1)';
      case 'coin': return 'chocolate coin';
      case 'mug': return s.mug === 'cocoa' ? 'mug of hot cocoa' : 'empty mug';
      case 'form': return s.form.torn ? 'Form SR-∞ (in two halves)'
        : `Form SR-∞ (mended${s.form.filled ? ', Line 7 done' : ''}${s.form.signed ? ', signed' : ''})`;
      case 'pen': return 'candy-cane pen';
      case 'gumball': return 'gumball of Unreasonable Clarity';
      default: return key;
    }
  }
  function formDesc(s) {
    return 'FORM SR-∞ · CIRCUS SUGAR RETURN' + (s.form.torn ? ' (currently in two halves)' : ' (mended with tiny red stitches)') + '.' +
      '\nLine 1, name of circus: pre-filled by Caine as "The Amazing Digital Circus!!!" Three exclamation marks.' +
      '\nLines 2 to 6: pre-filled with confetti.' +
      '\nLine 7, TOTAL SUGAR CONSUMED BY THE CIRCUS SINCE THE BEGINNING OF TIME (show your work): ' +
      (s.form.filled ? '"∞ minus 3 sugar cubes (three were returned), plus one Bubble, claimed as a dependent." The work is shown on the back, in frosting.' : 'blank. Very, very blank.') +
      '\nSignature: ' + (s.form.signed ? "Ragatha, with a heart over an i that isn't there." : 'blank.');
  }
  function itemDesc(s, key) {
    switch (key) {
      case 'needle': return 'A silver needle and a spool of red thread. You never go anywhere without them. You never know who might come unstitched.';
      case 'ticket': return s.served
        ? 'A candy heart stamped ∞+1, now with a footnote in tiny frosting letters: "Note: ∞+1 = ∞. Bearer is being served NOW."'
        : 'A candy heart stamped ∞+1. The sign says NOW SERVING: ∞. So close!';
      case 'coin': return "A chocolate coin, slightly melted, stamped with Caine's face on one side and Caine's other face on the other.";
      case 'mug': return s.mug === 'cocoa'
        ? "A WORLD'S OKAYEST AUDITOR mug full of hot cocoa so thick it is legally a pudding."
        : "A WORLD'S OKAYEST AUDITOR mug. Empty. It looks expectant.";
      case 'form': return formDesc(s);
      case 'pen': return 'A candy-cane pen. It writes in peppermint ink. It has been chewed, gently, by royalty.';
      case 'gumball': return 'A gold-and-violet gumball from The Oracle. It hums faintly. It smells like the moment just before you understand something.';
      default: return 'It looks exactly like itself.';
    }
  }
  function personDesc(s, who) {
    if (who === 'oracle') return 'The Oracle: a glass dome of gumballs on a red base, with two very judgmental eyes, a little violet hood, and a coin slot under her chin like a tiny goatee.';
    if (who === 'caine') return "Caine: a grin with eyes and a top hat, tonight wearing a green accountant's visor on top of the top hat. He is stamping his own glove. It says APPROVED. The glove looks pleased.";
    return s.brilliance > 0
      ? 'Kinger: a chess king whose eyes are glowing a soft, steady white. He is perfectly still except for his lips, which are moving very fast. He is doing long division. For fun.'
      : "Kinger: a chess king with a gentle, rattled face and a crown that has seen things. He is holding his form upside down and doesn't mind.";
  }
  function drawerLook(s, letter) {
    const r = s.drawerOpen
      ? 'Drawer R (RETURNS) hangs open, dripping cocoa.' + (s.formTaken ? '' : ' A FORM is wedged inside.')
      : 'Drawer R (RETURNS) is glued shut with caramel so old it has fossils in it: a paperclip, a stamp, possibly an ancient gumdrop.';
    if (!letter) return 'Drawers from A to Z, each glazed in caramel. Most are only a little sticky. ' + r;
    if (letter === 'r') return r;
    return `Drawer ${letter.toUpperCase()}. A little sticky. You could OPEN it.`;
  }
  function scenery(s, phrase) {
    const any = (...ws) => ws.some((w) => has(phrase, w));
    if (any('exit', 'door')) return "There's a door marked EXIT on the lobby wall. It's painted on. Even the paint is sticky. Even the hope is a little sticky.";
    switch (s.room) {
      case 'lobby':
        if (any('fountain', 'syrup', 'coins', 'coin')) return 'A wishing fountain of warm maple syrup. Chocolate COINS glint at the bottom, wished away by earlier petitioners. There are a lot of them. The Bureau has been here a long time.';
        if (any('spool', 'number', 'ticket', 'tickets', 'dispenser')) return 'A spool of candy-heart tickets on a peg. TAKE A NUMBER, it says. Above it: NOW SERVING: ∞.';
        if (any('banner')) return "THE INFINITE SUGAR BUREAU · WE'RE BACK! (WE NEVER LEFT.) Underneath, smaller: 'Closed last year because nobody filed. Please file.'";
        if (any('chair', 'chairs', 'gumdrop', 'gumdrops')) return 'Gumdrop chairs: comfy, sticky, faintly lime. One is missing. Caine keeps asking about it.';
        if (any('floor', 'tiles', 'tile', 'ceiling', 'sign', 'licorice', 'drip')) return 'Peppermint tiles below, spun sugar above, and a licorice WET FLOOR sign in between, standing guard over a drip that has been dripping since last year.';
        if (any('gumball', 'gumballs', 'dome', 'glass', 'pedestal', 'plaque', 'slot')) return personDesc(s, 'oracle') + ' A brass plaque on the pedestal reads: PLEASE ADDRESS ME AS THE ORACLE.';
        break;
      case 'records': {
        const letter = letterOf(phrase);
        if (letter || isDrawer(phrase) || any('cabinet', 'cabinets', 'caramel', 'fossil', 'fossils')) return drawerLook(s, letter);
        if (any('form', 'return') && s.drawerOpen && !s.formTaken) return 'A form, wedged sideways in drawer R. It looks important, and stuck, which in this building is the same thing.';
        break;
      }
      case 'breakroom':
        if (any('kettle', 'cocoa', 'urn')) return 'An enormous COCOA KETTLE labeled COCOA (DEDUCTIBLE). It burbles. It smells like a warm hug, filled out in triplicate.';
        if (any('hook', 'mug') && !s.mugTaken) return "A mug on a hook: WORLD'S OKAYEST AUDITOR.";
        if (any('poster', 'kitten', 'cat')) return 'HANG IN THERE (YOU ARE STUCK). The kitten has been hanging there for a year. It seems at peace with it.';
        if (any('fridge', 'gingerbread')) return 'A gingerbread fridge. Inside: a single sugar cube on a plate, labeled JAX: DO NOT. You do not.';
        if (any('table', 'crumbs', 'crumb')) return 'A table of crumbs. The crumbs have been filed by size.';
        break;
      case 'cubicles':
        if (any('wall', 'walls', 'equations', 'equation', 'frosting', 'math')) {
          if (s.brilliance > 0) return 'Frosting equations, floor to ceiling. You recognize a plus sign, a heart, and what might be a diagram of your own stitches.';
          if (s.everBrilliant) return "The frosting equations are sliding slowly down the walls. Underneath, Kinger has written: WHO DID THIS? (GOOD JOB)";
          return "Graham-cracker walls, pinned with a hundred sticky notes. Every one of them says 'queen?'";
        }
        if (any('queen')) return s.brilliance > 0
          ? "WHERE I LEFT MY QUEEN, now filled in completely in tiny, perfect handwriting. The last line reads: 'She is exactly where she always is. I'll remember that tomorrow. I won't.'"
          : "Kinger's personal form, WHERE I LEFT MY QUEEN. Box 1: 'the fort?' Box 2: 'the other fort?' Box 3 is a drawing of a pillow, lovingly shaded.";
        if (any('stapler', 'staplers', 'trays', 'tray', 'fort', 'desk')) return s.brilliance > 0
          ? 'The staplers are lined up by size, then by mood. The in-trays are holding their breath.'
          : "A small army of staplers guards Kinger's in-trays." + (s.penTaken ? '' : ' A candy-cane PEN rests on the desk.');
        break;
      case 'window':
        if (any('sign', 'serving')) return "NOW SERVING: ∞. The ∞ flickers now and then, like it's tired of being so big.";
        if (any('slot', 'returns')) return "A brass slot labeled RETURNS. It has teeth. Caine's spares, probably.";
        if (any('glass', 'window', 'partition')) return 'Sugar-glass: clear, sweet, and very slightly smudged where people have pressed their faces to it, waiting.';
        if (any('visor', 'awning', 'stamp')) return "A green visor, a peppermint awning, and a rubber stamp that only knows one word. Caine is very proud of all three.";
        break;
    }
    if (any('wall', 'walls', 'ceiling', 'candy')) return 'Candy, all the way down. You could lick it. You are too polite to lick it. Probably.';
    return null;
  }

  function exitsLine(s) {
    return 'Exits: ' + Object.entries(ROOMS[s.room].exits).map(([d, r]) => `${DIR_NAME[d]} to ${ROOMS[r].name}`).join(', ') + '.';
  }
  function describe(o) {
    const s = o.s;
    o.say(ROOMS[s.room].name, 'room');
    o.say(DESC[s.room](s));
    const here = s.floor[s.room] || [];
    if (here.length) o.say('Also here: ' + here.map((k) => itemName(s, k)).join(', ') + '.');
    o.ev('room', { room: s.room });
  }

  // ═══ actions ═══
  function go(o, rest) {
    const s = o.s;
    const words = rest.filter((w) => !['to', 'into', 'in', 'toward', 'towards', 'through'].includes(w));
    let dest = null;
    if (!words.length) return o.say('Go where? ' + exitsLine(s));
    const d = DIR[words[0]];
    if (d) dest = ROOMS[s.room].exits[d] || null;
    else if (words[0] === 'back') {
      dest = s.prev && Object.values(ROOMS[s.room].exits).includes(s.prev) ? s.prev : null;
    } else {
      const phrase = words.join(' ');
      let target = Object.keys(ROOMS).find((k) => ROOMS[k].words.some((w) => has(phrase, w)));
      const p = findPerson(phrase, false);
      if (!target && p && PEOPLE[p.who].room) target = PEOPLE[p.who].room;
      if (target === s.room) return o.say(`You're already in ${ROOMS[s.room].name}.`);
      if (target && Object.values(ROOMS[s.room].exits).includes(target)) dest = target;
      else if (target) return o.say(`${ROOMS[target].name} isn't next to here. ${exitsLine(s)}`);
    }
    if (!dest) return o.say(cycle(s, 'wall', WALLS) + ' ' + exitsLine(s));
    s.prev = s.room;
    s.room = dest;
    describe(o);
    if (dest === 'window' && !s.metCaine) { s.metCaine = true; o.say(CAINE_HELLO, 'caine'); }
  }

  function take(o, rest) {
    const s = o.s;
    const words = rest.filter((w) => !['up', 'from', 'out', 'of', 'off', 'in', 'inside'].includes(w));
    const phrase = words.join(' ');
    if (!phrase) return o.say('Take what?');
    if (has(phrase, 'all') || has(phrase, 'everything')) return o.say("RAGATHA: One thing at a time, sweetie. That's how you mend anything.", 'ragatha');
    const key = findItem(phrase);
    const floor = s.floor[s.room] || [];
    if (key && floor.includes(key)) {
      s.floor[s.room] = floor.filter((k) => k !== key);
      s.inv.push(key);
      o.ev('pop');
      return o.say(`Taken: ${itemName(s, key)}.`);
    }
    if (key === 'mug' && has(phrase, 'cocoa')) {
      if (holding(s, 'mug')) return fill(o);
      return o.say(s.room === 'breakroom' ? "The kettle won't pour into bare hands. It has standards, and a mug hook." : 'The cocoa is in a kettle in the Break Room, EAST of the lobby.');
    }
    if (key && holding(s, key)) {
      if (key === 'coin') return o.say('You already have a coin. The fountain glares at you. It is a very sticky glare.');
      if (key === 'ticket') return o.say('You already have a number. One is plenty. One is, in fact, infinity plus one.');
      return o.say('You already have it.');
    }
    switch (key) {
      case 'ticket':
        if (s.room !== 'lobby') return o.say('The take-a-number spool is in the lobby.');
        if (s.ticketTaken) return o.say('The spool will not give you a second number. It has principles. (You put your first one down somewhere.)');
        s.ticketTaken = true;
        s.inv.push('ticket');
        o.ev('pop');
        o.say('You tug the TAKE-A-NUMBER spool. It spits out a candy heart stamped: ∞+1.');
        o.say("RAGATHA: Infinity plus one! And they're serving infinity! That's practically next! ...Right?", 'ragatha');
        return award(o, 'ticket', 5, 'took a number');
      case 'coin':
        if (s.room !== 'lobby') return o.say('The chocolate coins are in the syrup fountain, back in the lobby.');
        s.inv.push('coin');
        o.ev('pop');
        o.say("You fish a CHOCOLATE COIN out of the syrup fountain. It's sticky. Everything here is sticky. You are, now, a little sticky.");
        return award(o, 'coin', 5, 'fished out a chocolate coin');
      case 'mug':
        if (s.room !== 'breakroom' || s.mugTaken) return o.say("You don't see a mug here.");
        s.mugTaken = true;
        s.inv.push('mug');
        o.ev('pop');
        return o.say("You lift the WORLD'S OKAYEST AUDITOR mug off its hook. It's empty, and it looks expectant.");
      case 'form':
        if (s.room === 'records' && !s.drawerOpen) return o.say("If there's a form in here, it's behind drawer R, and drawer R is behind a great deal of caramel.");
        if (s.room !== 'records' || s.formTaken) return o.say("You don't see a form here.");
        s.formTaken = true;
        s.inv.push('form');
        o.ev('rip');
        o.say('You tug the FORM free. RRRRIIIP. The caramel keeps half of it for a moment, thinks it over, then gives that half back too.');
        o.say('You now hold FORM SR-∞, CIRCUS SUGAR RETURN, in two neat halves.');
        o.say("RAGATHA: Oh no. Oh no no no. That's fine! That's FINE! I can fix this. Fixing is my whole thing!", 'ragatha');
        return award(o, 'form', 5, 'found the Sugar Return');
      case 'pen':
        if (s.room !== 'cubicles' || s.penTaken) return o.say("You don't see a pen here.");
        s.penTaken = true;
        s.inv.push('pen');
        o.ev('pop');
        o.say("You take the candy-cane PEN from Kinger's desk.");
        if (s.brilliance > 0) return o.say("KINGER: Take it. You'll need it shortly. I've calculated exactly when, but you'd find it unsettling.", 'bright');
        return o.say("KINGER: Oh, that's my pen! Or my cane. Or my snack. Take it, I have several!", 'kinger');
      case 'gumball':
        if (s.room === 'lobby') return o.say('THE ORACLE: Gumballs are not TAKEN, petitioner. They are BESTOWED. One chocolate coin, please.', 'oracle');
        return o.say("You don't see a gumball here.");
      default: break;
    }
    const p = findPerson(phrase, true);
    if (p && p.who === 'oracle' && present(s, 'oracle')) return o.say('You try to lift The Oracle. THE ORACLE: Unhand me. I am not portable. I am ETERNAL.', 'oracle');
    if (p && p.who === 'kinger' && present(s, 'kinger')) return o.say("You could pick Kinger up. He would let you. But he's busy, and he's comfortable.");
    if (s.room === 'lobby' && (has(phrase, 'spool') || has(phrase, 'dispenser'))) return take(o, ['ticket']);
    if (s.room === 'lobby' && (has(phrase, 'fountain') || has(phrase, 'syrup'))) return take(o, ['coin']);
    if (has(phrase, 'kettle')) return o.say('The kettle is the size of a hot tub. It stays.');
    if (isDrawer(phrase) || has(phrase, 'cabinet') || has(phrase, 'cabinets')) return o.say('The filing cabinets are stuck to the floor. And to each other. And, a little, to you.');
    return o.say(key ? "You don't see that here." : "You can't take that.");
  }

  function drop(o, rest) {
    const s = o.s;
    const phrase = rest.join(' ');
    const key = findItem(phrase);
    if (!key || !holding(s, key)) return o.say("You aren't carrying that.");
    if (key === 'needle') return o.say("RAGATHA: Drop my needle? I'd sooner drop my stuffing!", 'ragatha');
    if (key === 'coin' && has(phrase, 'fountain')) return tossCoin(o);
    s.inv = s.inv.filter((k) => k !== key);
    (s.floor[s.room] = s.floor[s.room] || []).push(key);
    o.say(`Dropped: ${itemName(s, key)}.`);
  }
  function tossCoin(o) {
    const s = o.s;
    if (s.room !== 'lobby') return o.say('The fountain is in the lobby.');
    s.inv = s.inv.filter((k) => k !== 'coin');
    o.ev('pop');
    o.say("You toss the chocolate coin back into the fountain and make a wish. (You wish for an exit. The fountain gurgles something that sounds a lot like 'lol.')");
  }

  function examine(o, rest) {
    const s = o.s;
    const phrase = rest.filter((w) => !['at', 'in', 'inside', 'on', 'under', 'behind'].includes(w)).join(' ');
    if (!phrase) return describe(o);
    if (has(phrase, 'inventory') || has(phrase, 'pockets')) return inventory(o);
    const key = findItem(phrase);
    if (key && (holding(s, key) || (s.floor[s.room] || []).includes(key))) return o.say(itemDesc(s, key));
    const p = findPerson(phrase, false);
    if (p) {
      if (p.who === 'ragatha') return o.say(SELF);
      if (!present(s, p.who)) return o.say(p.misnamed ? "There's no machine here. (If you mean The Oracle, she's in the lobby, and she would rather you didn't.)" : notHere(p.who));
      return o.say(personDesc(s, p.who) + (p.misnamed ? ' A brass plaque on the pedestal reads: PLEASE ADDRESS ME AS THE ORACLE.' : ''));
    }
    const scene = scenery(s, phrase);
    if (scene) return o.say(scene);
    if (key) return o.say("You don't see that here.");
    return o.say(cycle(s, 'nothing', ["You don't see anything special about that. It's sticky, if that helps.", "Nothing special. Just more candy, filed under 'misc.'"]));
  }

  function inventory(o) {
    const s = o.s;
    o.say(s.inv.length ? 'You are carrying: ' + s.inv.map((k) => itemName(s, k)).join(', ') + '.' : 'You are carrying nothing but optimism.');
  }

  function openThing(o, rest) {
    const s = o.s;
    const phrase = rest.join(' ');
    if (!phrase) return o.say('Open what?');
    const letter = letterOf(phrase);
    const drawerish = letter || isDrawer(phrase) || has(phrase, 'cabinet') || has(phrase, 'cabinets');
    if (s.room === 'records' && drawerish) return openDrawer(o, letter);
    if (has(phrase, 'exit') || has(phrase, 'door')) return o.say(scenery(s, 'door'));
    if (has(phrase, 'fridge') && s.room === 'breakroom') return o.say(scenery(s, 'fridge'));
    if (s.room === 'lobby' && (has(phrase, 'spool') || has(phrase, 'number'))) return take(o, ['ticket']);
    if (s.room === 'window' && (has(phrase, 'window') || has(phrase, 'glass') || has(phrase, 'slot'))) return o.say('The window only opens for petitioners whose number has been called. NOW SERVING: ∞.');
    if (findItem(phrase) === 'form' && holding(s, 'form')) return o.say(formDesc(s));
    if (drawerish) return o.say('The filing cabinets are in the Hall of Sticky Records, NORTH of the lobby.');
    return o.say("It doesn't open. Most things here don't. They just get stickier.");
  }
  function openDrawer(o, letter) {
    const s = o.s;
    if (!letter) return o.say("Which drawer? They run from A to Z. (R is the one with fossils.)");
    if (letter === 'r') {
      if (s.drawerOpen) {
        return o.say(s.formTaken
          ? "Drawer R: RETURNS. Empty now, except for a sticky note in your own handwriting: 'you've got this!' You don't remember writing it."
          : 'Drawer R is open. A FORM is wedged inside. You could TAKE FORM.');
      }
      o.ev('stuck');
      return o.say("You pull. Drawer R does not budge. You pull harder; your arm stretches a little (you're a ragdoll, it does that). Drawer R still does not budge. Caramel this old needs something warm.");
    }
    o.ev('pop');
    if (DRAWERS[letter]) return o.say('SHLUP. ' + DRAWERS[letter]);
    return o.say(`Drawer ${letter.toUpperCase()} peels open with a small SHLUP. Inside: forms about other forms. You close it before they notice you.`);
  }

  function fill(o) {
    const s = o.s;
    if (!holding(s, 'mug')) return o.say(s.room === 'breakroom' ? "The kettle won't pour into bare hands. It has standards, and a mug hook." : 'You have nothing to fill.');
    if (s.room !== 'breakroom') return o.say('The cocoa kettle is in the Break Room, EAST of the lobby.');
    if (s.mug === 'cocoa') return o.say('Your mug is already full. Any fuller and it would be a fountain.');
    s.mug = 'cocoa';
    o.ev('pour');
    o.say('You hold the mug under the COCOA KETTLE. It wheezes, gurgles, and fills your mug with hot cocoa so thick it is legally a pudding.');
    return award(o, 'cocoa', 5, 'poured a mug of deductible cocoa');
  }

  function pour(o, rest) {
    const s = o.s;
    const i = rest.findIndex((w) => ['on', 'onto', 'over', 'into', 'in', 'at', 'to'].includes(w));
    const what = (i >= 0 ? rest.slice(0, i) : rest).join(' ');
    const target = i >= 0 ? rest.slice(i + 1).join(' ') : '';
    if (!holding(s, 'mug')) return o.say('You have nothing to pour. (The cocoa kettle is in the Break Room, and it wants a mug.)');
    if (s.room === 'breakroom' && (has(target, 'mug') || has(target, 'kettle') || has(what, 'kettle'))) return fill(o);
    if (s.mug !== 'cocoa') return o.say('Your mug is empty. You tip it anyway. A single, lonely crumb falls out.');
    const t = target || (s.room === 'records' ? 'drawer_r' : '');
    const letter = letterOf(t);
    const atDrawers = letter === 'r' || (!letter && (isDrawer(t) || has(t, 'cabinet') || has(t, 'cabinets') || has(t, 'caramel')));
    if (s.room === 'records' && atDrawers) return melt(o);
    if (s.room === 'records' && letter) return o.say(`Drawer ${letter.toUpperCase()} is only a little sticky. Save the cocoa for something truly stuck.`);
    if (atDrawers) return o.say('The filing cabinets are in the Hall of Sticky Records, NORTH of the lobby.');
    const p = findPerson(t, true);
    if (p && p.who === 'ragatha') return o.say('You consider pouring cocoa on yourself. You are made of fabric. That would be a whole laundry day.');
    if (p && present(s, p.who)) {
      if (p.who === 'kinger') return o.say("You will not pour cocoa on Kinger. He would let you, which is exactly why you won't.");
      if (p.who === 'oracle') return o.say('THE ORACLE: Do NOT. I am a dome, not a mug.', 'oracle');
      return o.say("CAINE: Cocoa on the Commissioner? That's a fine of one (1) fun!", 'caine');
    }
    return o.say('You decide to save the cocoa for something truly stuck. This building has plenty.');
  }
  function melt(o) {
    const s = o.s;
    if (s.drawerOpen) return o.say('Drawer R is already open. The caramel is still recovering.');
    s.drawerOpen = true;
    s.mug = 'empty';
    o.ev('melt');
    o.say('You pour the hot cocoa over drawer R. The fossil caramel sighs, softens, and lets go with a long, grateful SHHHLLUUURRRP. Drawer R slides open. Wedged inside is a FORM.');
    o.say("RAGATHA: See? Everything comes unstuck if you're warm enough to it!", 'ragatha');
    return award(o, 'drawer', 10, 'unstuck drawer R');
  }

  function sew(o, rest) {
    const s = o.s;
    const phrase = rest.filter((w) => !['up', 'together', 'back', 'with', 'needle', 'thread'].includes(w)).join(' ');
    const p = findPerson(phrase, false);
    if (p && p.who === 'ragatha') return o.say("You check yourself for loose stitches. One on your elbow. Fixed! You're very good at this.");
    if (p && present(s, p.who) && !p.misnamed) {
      if (p.who === 'kinger') return o.say("You stitch Kinger a tiny cozy for his crown. KINGER: Oh! It's like a hat for my hat!", 'kinger');
      if (p.who === 'oracle') return o.say('THE ORACLE: Do not sew The Oracle. The Oracle is seamless.', 'oracle');
      return o.say('CAINE: Ooh, a patch for my visor! Very official! Very crafty!', 'caine');
    }
    if (isDrawer(phrase) || has(phrase, 'cabinet') || has(phrase, 'caramel')) return o.say("It isn't torn, it's stuck. Stuck needs warmth, not stitches.");
    const key = findItem(phrase);
    if (key && key !== 'form') return o.say("That doesn't need mending. It needs a lot of things, but not mending.");
    if (!holding(s, 'form')) return o.say("There's nothing torn to mend. (You check yourself. One loose stitch on your elbow. Fixed!)");
    if (!s.form.torn) return o.say("It's already mended. Any more stitches and it would be a quilt.");
    s.form.torn = false;
    o.ev('stitch');
    o.say("You thread the needle (first try; you've had practice) and stitch the two halves together with tiny, even red stitches.");
    o.say('RAGATHA: There! Good as new! Better than new. Now it has a seam, and a seam is just a place where something decided to stay together!', 'ragatha');
    return award(o, 'mend', 10, 'mended the Return');
  }

  function sign(o, rest) {
    const s = o.s;
    const key = findItem(rest.join(' '));
    if (key === 'ticket' && holding(s, 'ticket')) return o.say('You doodle a heart on your candy heart. It is now a candy heart heart.');
    if (!holding(s, 'form')) return o.say('You have nothing to sign. (Paperwork tends to find you, though. Give it time.)');
    if (s.form.signed) return o.say("You've already signed it. Sign it twice and it's a petition.");
    if (s.form.torn) return o.say("You can't sign it while it's in two halves. Which half would even be you?");
    if (!holding(s, 'pen')) return o.say('You pat your pockets for a pen. You find thread, a spare button, and a ball of lint shaped like a duck. No pen.');
    s.form.signed = true;
    o.ev('scribble');
    o.say('You sign the bottom line with the candy-cane pen: Ragatha, with a little heart over the i. There is no i in Ragatha. You add one anyway, just for the heart.');
    return award(o, 'sign', 5, 'signed the Return');
  }

  function offend(o) {
    const s = o.s;
    s.misnamed++;
    o.ev('offended');
    o.say(cycle(s, 'offend', OFFENDED), 'oracle');
    if (s.misnamed === 1) o.say('(A brass plaque on her pedestal reads: PLEASE ADDRESS ME AS THE ORACLE.)', 'sys');
  }
  // Who is being addressed: a named person, or (with no name) whoever is in the room.
  function addressee(o, phrase) {
    const s = o.s;
    const p = findPerson(phrase, true);
    if (p) return p;
    const here = ROOMS[s.room].people;
    if (!phrase && here.length) return { who: here[0], misnamed: false };
    return null;
  }

  function talk(o, rest) {
    const s = o.s;
    const phrase = rest.filter((w) => !['to', 'with', 'about', 'for', 'and', 'on'].includes(w)).join(' ');
    const p = addressee(o, phrase);
    if (!p) return o.say(phrase ? "There's nobody here by that name." : "There's no one here but you and the stickiness.");
    if (p.who === 'ragatha') return o.say(cycle(s, 'self', SELF_TALK), 'ragatha');
    if (!present(s, p.who)) return o.say(p.misnamed ? 'Nobody here answers to that.' : notHere(p.who));
    if (p.misnamed) return offend(o);
    if (p.who === 'kinger' && s.brilliance > 0) {
      // "ask kinger about the form" while he's brilliant hands it over
      if (has(phrase, 'form') && holding(s, 'form') && !s.form.filled) return kingerForm(o);
      if ((has(phrase, 'ticket') || has(phrase, 'number') || has(phrase, 'heart')) && holding(s, 'ticket') && !s.served) return kingerTicket(o);
    }
    if (p.who === 'oracle') return oracleTalk(o);
    if (p.who === 'kinger') return kingerTalk(o);
    return caineTalk(o);
  }
  function oracleTalk(o) {
    const s = o.s;
    if (holding(s, 'coin')) return o.say('THE ORACLE: I sense... a coin. In your pocket. I am not being psychic; I can see it. Give it here, petitioner.', 'oracle');
    if (s.brilliance > 0) return o.say('THE ORACLE: The king is thinking. I can hear it from here. It sounds like a kettle about to sing.', 'oracle');
    if (holding(s, 'gumball')) return o.say('THE ORACLE: You hold one dose of Unreasonable Clarity. Do not chew it yourself, dear. You are clear enough. Give it to the king who misplaced his queen.', 'oracle');
    return o.say(cycle(s, 'oracle', ORACLE_TALK), 'oracle');
  }
  function kingerTalk(o) {
    const s = o.s;
    if (s.brilliance > 0) { o.say(cycle(s, 'bright', BRIGHT_TALK), 'bright'); return needs(o); }
    if (holding(s, 'gumball')) return o.say("KINGER: Is that a gumball? From The Oracle? Oh, I shouldn't. ...Should I? I should. Give it here before I forget I wanted it!", 'kinger');
    return o.say(s.everBrilliant ? cycle(s, 'after', AFTER_TALK) : cycle(s, 'kinger', KINGER_TALK), 'kinger');
  }
  function caineTalk(o) {
    const s = o.s;
    o.say(cycle(s, 'caine', CAINE_TALK), 'caine');
    o.say("CAINE: Remember: one Return, mended, Line 7 filled, signed, and a number that's been CALLED!", 'caine');
  }
  // What brilliant Kinger wants next, in his own words.
  function needs(o) {
    const s = o.s;
    const line = (t) => o.say('KINGER: ' + t, 'bright');
    if (holding(s, 'form') && s.form.torn) return line("And mend that form, would you? It's in two halves. I can see everything, including that.");
    if (holding(s, 'form') && !s.form.filled) return line("Hand me that form. Line seven is trivial. It's only infinity.");
    if (holding(s, 'ticket') && !s.served) return line("And that candy heart of yours. Infinity plus one? Oh, that's adorable. Bring it here.");
    if (!s.form.filled || !s.served) return line('Bring me the impossible parts, Ragatha. Quickly. I can already feel the edges of this.');
    return undefined;
  }

  function give(o, rest) {
    const s = o.s;
    const toAt = rest.indexOf('to');
    const itemWords = toAt >= 0 ? rest.slice(0, toAt) : rest;
    const p = toAt >= 0 ? findPerson(rest.slice(toAt + 1).join(' '), true) : findPerson(rest.join(' '), false);
    const key = findItem(itemWords.join(' '));
    if (!key) return o.say(p ? 'Give them what?' : 'Give what to whom?');
    if (!holding(s, key)) return o.say("You don't have that.");
    if (!p) return o.say(`Give the ${itemName(s, key)} to whom?`);
    return giveTo(o, key, p);
  }
  function giveTo(o, key, p) {
    const s = o.s;
    const who = p.who;
    if (who === 'ragatha') return o.say('You hand it to yourself. Thank you, Ragatha! You are very welcome, Ragatha.');
    if (!present(s, who)) return o.say(p.misnamed ? 'Nobody here answers to that.' : notHere(who));
    if (p.misnamed) return offend(o);
    if (key === 'needle') return o.say("RAGATHA: Oh, I couldn't! What if somebody comes unstitched?", 'ragatha');
    if (who === 'oracle') {
      if (key === 'coin') return payOracle(o);
      if (key === 'form') return o.say('THE ORACLE: I do not accept paperwork. I accept chocolate, and the occasional compliment.', 'oracle');
      if (key === 'gumball') return o.say('THE ORACLE: No refunds. Not even on destiny. Give it to the king.', 'oracle');
      return o.say('THE ORACLE: The Oracle accepts chocolate coins. Only chocolate coins. The Oracle has been very clear about this.', 'oracle');
    }
    if (who === 'kinger') {
      if (key === 'gumball') return genius(o);
      if (key === 'form') return kingerForm(o);
      if (key === 'ticket') return kingerTicket(o);
      if (s.brilliance > 0) return o.say('KINGER: Kind of you. Statistically, it will be more useful in your pocket.', 'bright');
      if (key === 'mug') return o.say(s.mug === 'cocoa' ? "KINGER: Cocoa! For me? ...No. You need it for something. I can tell. I can't tell. But it feels right." : "KINGER: An empty mug! I'll treasure it. No, you keep it. It looks like it has plans.", 'kinger');
      return o.say("KINGER: For me? How kind! ...I'd only put it in the fort and forget it. You'd better keep it.", 'kinger');
    }
    if (key === 'form') return fileReturn(o);
    if (key === 'ticket') return caineTicket(o);
    return o.say("CAINE: A gift! For the Commissioner? That's a bribe! I LOVE bribes! I can't accept it! Keep it!", 'caine');
  }

  function payOracle(o) {
    const s = o.s;
    if (holding(s, 'gumball')) return o.say('THE ORACLE: You already hold one dose of clarity. Destiny is not a buffet. Give it to the king first.', 'oracle');
    s.inv = s.inv.filter((k) => k !== 'coin');
    s.inv.push('gumball');
    s.gumballs++;
    o.ev('oracle');
    o.say("You drop the chocolate coin into the slot under her chin. The Oracle's eyes roll up, then down, then all the way around. Clunk. Clatter. A gold-and-violet GUMBALL rolls into your hand.");
    if (s.gumballs === 1) o.say('THE ORACLE: Hear the prophecy. This gumball holds one dose of Unreasonable Clarity. Give it to a king who has misplaced his queen. It will not last. Nothing sweet does. Except me.', 'oracle');
    else o.say(cycle(s, 'again', ORACLE_AGAIN), 'oracle');
    return award(o, 'oracle', 10, 'paid The Oracle, by her proper title');
  }

  function genius(o) {
    const s = o.s;
    if (s.brilliance > 0) return o.say("KINGER: No, no. One dose at a time. Two and I'd see the back of my own head. Keep it for later.", 'bright');
    s.inv = s.inv.filter((k) => k !== 'gumball');
    const first = !s.everBrilliant;
    s.brilliance = BRILLIANCE;
    s.freshGenius = true;
    s.everBrilliant = true;
    o.ev('brilliant');
    if (first) {
      o.say('Kinger pops the gumball into his mouth and chews. He chews again. He stops chewing. Every stapler in Cubicle Row stands up straight.', 'alarm');
      o.say("KINGER: Oh. OH. Ragatha. I can see EVERYTHING. The Bureau is one form, folded infinitely many times, and we're all standing on line four. Mind line five. It's still drying.", 'bright');
      o.say("RAGATHA: Kinger? Sweetie? You're doing amazing! That's... that's the scary part, isn't it?", 'ragatha');
    } else {
      o.say('Kinger chews. His eyes flick back to that soft, steady white. Somewhere in the building, every paperclip lines up.', 'alarm');
      o.say('KINGER: Ah, there it is. Hello again, everything. Quickly now, Ragatha. I can already feel the edges.', 'bright');
    }
    needs(o);
    return award(o, 'genius', 10, 'made Kinger alarmingly brilliant');
  }
  function kingerForm(o) {
    const s = o.s;
    if (s.form.filled) {
      return s.brilliance > 0
        ? o.say('KINGER: Already done. I checked it eleven times while you were blinking.', 'bright')
        : o.say('KINGER: Ooh, look at that Line 7! Such neat numbers! Somebody very clever did that.', 'kinger');
    }
    if (s.brilliance <= 0) return o.say("KINGER: A form! For me? Oh, it wants something. Line seven: 'Total sugar consumed by the circus since the beginning of time.' Ragatha, I can't even total my fingers. I keep getting eleven.", 'kinger');
    if (s.form.torn) return o.say("KINGER: It's in two halves, Ragatha. If I fill in both, the Bureau will tax them separately. Mend it first. You're the best mender in the circus. I've run the numbers.", 'bright');
    s.form.filled = true;
    o.ev('scribble');
    o.say('Kinger takes the form. He does not pick up a pen. He picks up FOUR.', 'alarm');
    o.say("KINGER: Line seven. Total sugar since the beginning of time. Two hundred and six pies, nine billion gumdrops, one Bubble claimed as a dependent... carry the infinity... there. I've shown my work on the back. And on the front. And, I'm afraid, a little on the ceiling.", 'bright');
    o.say('He hands the form back. Line 7 is filled in with numbers so neat they look embarrassed for the other lines.');
    award(o, 'filled', 10, 'got Line 7 filled in');
    if (holding(s, 'ticket') && !s.served) o.say("KINGER: Now. That candy heart of yours. Infinity plus one? Oh, that's adorable. Hand it over.", 'bright');
    return undefined;
  }
  function kingerTicket(o) {
    const s = o.s;
    if (s.served) return o.say(s.brilliance > 0 ? 'KINGER: The footnote stands. I double-checked. Then I triple-checked. Then I stopped, for my health.' : "KINGER: Oh, someone wrote a footnote on your candy heart! In frosting! What lovely handwriting. Is it mine? It isn't mine. Is it?", s.brilliance > 0 ? 'bright' : 'kinger');
    if (s.brilliance <= 0) return o.say('KINGER: A candy heart! For me? ...It says ∞+1. Is that a good number? It looks like a pretzel holding hands with a plus sign.', 'kinger');
    s.served = true;
    o.ev('scribble');
    o.say("KINGER: Infinity plus one? Oh, that's adorable. Infinity plus one is still infinity. Ask any hotel with infinitely many rooms.", 'bright');
    o.say('He writes a footnote on your candy heart in tiny frosting letters: "Note: ∞+1 = ∞. Bearer is being served NOW."');
    return award(o, 'served', 10, 'proved your number is up');
  }

  function caineTicket(o) {
    const s = o.s;
    if (s.served) return o.say("CAINE: Ticket ∞+1, with a footnote... '∞+1 = ∞. Bearer is being served NOW.' ...Huh! I hate it when the math is right! You're up! Slide your Return through the slot!", 'caine');
    o.say("CAINE: Number ∞+1! Wonderful! Now serving ∞! You're next! Right after everybody! Please take a gumdrop chair! Forever!", 'caine');
    return o.say("RAGATHA: That's fine! I love waiting! ...I just need someone who's very good at math. Alarmingly good.", 'ragatha');
  }
  function fileReturn(o) {
    const s = o.s;
    if (!holding(s, 'form')) return o.say(s.formTaken ? "You aren't holding the Return." : "You don't have a Return to file yet. It's somewhere in the Hall of Sticky Records, stuck to something.");
    if (s.room !== 'window') return o.say('Returns go through the slot at Window ∞, NORTH of the Hall of Sticky Records.');
    if (!holding(s, 'ticket')) {
      return o.say(s.ticketTaken
        ? 'CAINE: No number in hand, no service! Where did your candy heart go? Did you EAT it? ...Can I see?'
        : "CAINE: Ah-ah-AH! No number, no service! The spool's in the lobby! We're VERY organized! (Somewhere, a filing cabinet falls over.)", 'caine');
    }
    if (!s.served) return caineTicket(o);
    if (s.form.torn) return o.say('CAINE: This Return is in TWO PIECES! The Bureau only accepts Returns in one piece! Or nine! Never two! Two is just rude!', 'caine');
    if (!s.form.filled) return o.say("CAINE: Line 7 is blank! 'Total sugar consumed by the circus since the beginning of time.' Simple! Just count everything! I'd do it myself, but I'm only allowed to count up to fun!", 'caine');
    if (!s.form.signed) return o.say('CAINE: No signature! A Return without a signature is just a very long doodle!', 'caine');
    return ending(o);
  }
  function ending(o) {
    const s = o.s;
    s.inv = s.inv.filter((k) => k !== 'form');
    o.say("CAINE: Ticket ∞+1, with a footnote: '∞+1 = ∞.' ...Huh! I hate it when the math is right! NOW SERVING: YOU!", 'caine');
    o.say("You slide the Circus Sugar Return through the brass slot. Caine reads every line. He reads Line 7 twice. He reads your signature and says 'aww.'");
    o.say('KA-CHUNK. APPROVED. The sugar-glass rattles, and all through the Bureau every filing cabinet lets go of whatever it was holding with one enormous, relieved SHLUUURP.', 'alarm');
    o.say("CAINE: The circus's Sugar Return is FILED! And you're getting a REFUND! Your refund is... one (1) gumball! Please collect it from The Oracle! She's thrilled!", 'caine');
    o.say('THE ORACLE (faintly, from the lobby): I foresaw this. I foresaw ALL of this.', 'oracle');
    if (s.brilliance > 0) {
      s.brilliance = 0;
      o.say("Far off in Cubicle Row there's a soft pop, like a bubble bursting in hot cocoa. KINGER: ...Did we win? Is this chess? Ragatha, why do I know what a marginal rate is?", 'alarm');
      o.ev('dull');
    }
    o.say("RAGATHA: We did it! We really did it! Everyone's so happy! We ARE! And this time I mean it all the way down to the stuffing!", 'ragatha');
    o.say('CAINE: See you next year! Which, at the Infinite Sugar Bureau, is in about five minutes!', 'caine');
    award(o, 'filed', 10, 'filed the Circus Sugar Return');
    s.done = true;
    const perfect = s.score >= MAX_SCORE;
    o.say([
      '*** RETURN FILED ***',
      `Final score: ${s.score} of ${MAX_SCORE}, in ${s.moves} moves.`,
      perfect ? 'PERFECT RETURN! Caine has framed it. The frame is also a form.' : "There's one more kind thing worth doing. (Someone in Cubicle Row could use a hug.)",
      s.misnamed
        ? `You called The Oracle a machine ${s.misnamed} time${s.misnamed === 1 ? '' : 's'}. She has noted it. In pen.`
        : 'You never once called The Oracle a machine. She noticed. She will never say so.',
      '',
      'Type RESTART to file another Return. (The Bureau is infinite. There is always another one.)',
    ].join('\n'), 'end');
    o.ev('filed', { score: s.score, moves: s.moves, polite: s.misnamed === 0, perfect });
  }

  function hug(o, rest) {
    const s = o.s;
    const phrase = rest.join(' ');
    const p = addressee(o, phrase);
    if (!p) return o.say(phrase ? "You can't hug that. Well, you can. But it's sticky, and it won't remember." : 'You hug the air. The air is sticky. It hugs back, a little.');
    if (p.who === 'ragatha') return o.say("You hug yourself. Soft! You're so soft. That's the stuffing. It still counts.");
    if (!present(s, p.who)) return o.say(p.misnamed ? 'Nobody here answers to that.' : notHere(p.who));
    if (p.misnamed) return offend(o);
    o.ev('hug');
    if (p.who === 'oracle') { o.say('You hug The Oracle. She is cold, round and faintly sticky.'); return o.say('THE ORACLE: ...This is permitted. Once.', 'oracle'); }
    if (p.who === 'caine') { o.say('You hug the sugar-glass. Caine presses a glove to the other side.'); return o.say('CAINE: Aww! Nobody has ever hugged the BUREAU before!', 'caine'); }
    o.say('You give Kinger a big, squishy hug.');
    if (s.brilliance > 0) o.say('KINGER: Hug detected. Duration: two point six seconds. Pressure: optimal. ...Thank you, Ragatha. Thinking this clearly is very loud. That helped.', 'bright');
    else o.say("KINGER: Oh! Oh, that's nice. That's very nice. I'd forgotten about these!", 'kinger');
    return award(o, 'hug', 5, 'hugged Kinger');
  }

  function compliment(o, rest) {
    const s = o.s;
    const phrase = rest.filter((w) => !['you', 'to', 'for', 'so', 'much', 'very'].includes(w)).join(' ');
    const p = addressee(o, phrase);
    if (!p) return o.say('You compliment the decor. The decor is sticky. It appreciates it.');
    if (p.who === 'ragatha') return o.say("You tell yourself you're doing great. You almost believe it! That's progress!");
    if (!present(s, p.who)) return o.say(p.misnamed ? 'Nobody here answers to that.' : notHere(p.who));
    if (p.misnamed) return offend(o);
    if (p.who === 'oracle') {
      o.say("RAGATHA: You have the shiniest dome I've ever seen!", 'ragatha');
      return o.say("THE ORACLE: ...I know. But it is nice to hear. Most petitioners call me a 'machine.' You may call me The Oracle. You may call me again.", 'oracle');
    }
    if (p.who === 'caine') return o.say("CAINE: Flattery will get you EVERYWHERE! Except to the front of the line! That's just math!", 'caine');
    if (s.brilliance > 0) return o.say("KINGER: Thank you. I've computed that you mean it with 99.8 percent sincerity. The other 0.2 percent is nerves. That's alright.", 'bright');
    return o.say("KINGER: Really? Me? Oh, I'm going to write that down. Where's my pen? ...Oh, wherever it is, it's lucky.", 'kinger');
  }

  function use(o, rest) {
    const s = o.s;
    const i = rest.findIndex((w) => ['on', 'with', 'in', 'into', 'onto', 'to', 'at', 'through'].includes(w));
    const itemWords = i >= 0 ? rest.slice(0, i) : rest;
    const targetWords = i >= 0 ? rest.slice(i + 1) : [];
    const itemPhrase = itemWords.join(' '), target = targetWords.join(' ');
    const key = findItem(itemPhrase);
    if (!key) {
      if (!itemPhrase) return o.say('Use what?');
      if (has(itemPhrase, 'kettle')) return fill(o);
      if (s.room === 'lobby' && has(itemPhrase, 'spool')) return take(o, ['ticket']);
      if (s.room === 'lobby' && has(itemPhrase, 'fountain')) return take(o, ['coin']);
      if (isDrawer(itemPhrase) || letterOf(itemPhrase)) return openThing(o, itemWords);
      const p = findPerson(itemPhrase, true);
      if (p && p.who !== 'ragatha') return talk(o, itemWords);
      return o.say("Nothing happens. The Bureau stares at you. You stare back. It's a draw.");
    }
    if (!holding(s, key)) return o.say("You don't have that.");
    switch (key) {
      case 'needle': return sew(o, targetWords.length ? targetWords : ['form']);
      case 'pen': return sign(o, targetWords.length ? targetWords : ['form']);
      case 'mug':
        if (s.room === 'breakroom' && (!target || has(target, 'kettle'))) return fill(o);
        return pour(o, ['cocoa', 'on', ...targetWords]);
      default: break;
    }
    if (key === 'form' && (has(target, 'slot') || has(target, 'window'))) return fileReturn(o);
    if (key === 'coin' && has(target, 'fountain')) return tossCoin(o);
    if (key === 'coin' && has(target, 'slot') && s.room === 'lobby') return giveTo(o, 'coin', { who: 'oracle', misnamed: false });
    const p = target ? findPerson(target, true) : null;
    if (p) return giveTo(o, key, p);
    if (key === 'gumball') return o.say("You consider chewing it yourself. Then you think of Kinger, and of everything he's trying to remember. You save it for him.");
    if (key === 'form') return o.say(formDesc(s));
    return o.say(`Use the ${itemName(s, key)} on what? (Or try GIVE it TO someone.)`);
  }

  function put(o, rest) {
    const s = o.s;
    const i = rest.findIndex((w) => ['in', 'into', 'on', 'onto', 'through', 'under', 'inside'].includes(w));
    if (i < 0) return drop(o, rest);
    const itemWords = rest.slice(0, i), targetWords = rest.slice(i + 1), target = targetWords.join(' ');
    const key = findItem(itemWords.join(' '));
    if (!key || !holding(s, key)) return o.say("You aren't carrying that.");
    if (key === 'coin' && has(target, 'fountain')) return tossCoin(o);
    if (key === 'mug') return pour(o, ['cocoa', 'on', ...targetWords]);
    if (key === 'form' && (has(target, 'slot') || has(target, 'window'))) return fileReturn(o);
    if (key === 'coin' && has(target, 'slot') && s.room === 'lobby') return giveTo(o, 'coin', { who: 'oracle', misnamed: false });
    const p = findPerson(target, true);
    if (p) return giveTo(o, key, p);
    if (isDrawer(target) || has(target, 'cabinet')) return o.say('You decide the Bureau has enough things stuck in drawers already.');
    return o.say("That doesn't go there. Very little goes anywhere here. Mostly it sticks.");
  }

  function pay(o, rest) {
    const s = o.s;
    if (!holding(s, 'coin')) return o.say('You have no coin. (The syrup fountain in the lobby is full of them.)');
    const phrase = rest.filter((w) => !['coin', 'chocolate', 'with'].includes(w)).join(' ');
    const p = addressee(o, phrase);
    if (!p) return o.say(phrase ? "There's nobody here by that name." : "There's no one here to pay.");
    return giveTo(o, 'coin', p);
  }

  function call(o, rest) {
    const s = o.s;
    const phrase = rest.join(' ');
    if (has(phrase, 'machine') || has(phrase, 'vending') || has(phrase, 'gumball')) {
      if (present(s, 'oracle')) return offend(o);
      return o.say('Nobody here answers to that.');
    }
    if (has(phrase, 'oracle')) return compliment(o, ['oracle']);
    return talk(o, rest);
  }

  function eat(o, rest) {
    const s = o.s;
    const key = findItem(rest.join(' '));
    if (key === 'gumball' && holding(s, 'gumball')) return o.say("You consider chewing it yourself. Then you think of Kinger, and of everything he's trying to remember. You save it for him.");
    if (key === 'coin' && holding(s, 'coin')) return o.say("You nibble the edge of the chocolate coin. Then you remember The Oracle takes coins, not nibbled coins. You stop.");
    if (key === 'form' && holding(s, 'form')) return o.say("RAGATHA: No! Bad Ragatha! That's the circus's whole Return!", 'ragatha');
    if (key === 'ticket' && holding(s, 'ticket')) return o.say("You almost eat your candy heart. Then you'd lose your place in line, and your place is ∞+1. You keep it.");
    if (key === 'mug' && holding(s, 'mug')) return drink(o);
    return o.say('You lick the nearest wall. Peppermint, with a strong finish of paperwork. Manners, Ragatha!');
  }
  function drink(o) {
    const s = o.s;
    if (holding(s, 'mug') && s.mug === 'cocoa') return o.say("You take one tiny sip. It tastes like a warm hug, filled out in triplicate. You save the rest; you have a feeling something needs it more than you do.");
    return o.say('You have nothing to drink. (Do ragdolls drink? Best not to think about it.)');
  }

  function nextHint(s) {
    const hold = (k) => holding(s, k);
    if (s.done) return 'The Return is filed! Type RESTART to file another one.';
    if (!s.ticketTaken) return 'Every office has a queue. TAKE NUMBER at the spool in the lobby.';
    if (!s.drawerOpen) {
      if (hold('mug') && s.mug === 'cocoa') return 'Take the cocoa NORTH of the lobby to the Hall of Sticky Records and POUR COCOA ON DRAWER R.';
      if (!s.mugTaken) return 'Drawer R in the Hall of Sticky Records is glued shut with old caramel. Something warm would help. The Break Room is EAST of the lobby: TAKE MUG.';
      if (!hold('mug')) return 'You put your mug down somewhere. Go and get it, then FILL MUG in the Break Room.';
      return 'FILL MUG at the cocoa kettle in the Break Room, EAST of the lobby.';
    }
    if (!s.formTaken) return 'TAKE FORM from drawer R.';
    if (!hold('form')) return 'You put the Return down somewhere. Go and get it.';
    if (s.form.torn) return 'The form is in two halves, and you are Ragatha. SEW FORM.';
    if (!s.form.filled || !s.served) {
      if (s.brilliance > 0) {
        const left = `Kinger is brilliant right now, but not for long (${s.brilliance} more move${s.brilliance === 1 ? '' : 's'}). `;
        if (!s.form.filled) return left + 'GIVE FORM TO KINGER in Cubicle Row.';
        return left + (hold('ticket') ? 'GIVE TICKET TO KINGER.' : 'Bring him your number ticket.');
      }
      if (hold('gumball')) return 'GIVE GUMBALL TO KINGER in Cubicle Row, WEST of the lobby.';
      if (hold('coin')) return 'The Oracle trades gumballs for chocolate coins. GIVE COIN TO THE ORACLE. (Use her title. She is particular.)';
      return 'Line 7 needs a genius, and so does your number. Start with a chocolate coin from the syrup fountain in the lobby: TAKE COIN.';
    }
    if (!s.form.signed) return hold('pen') ? 'SIGN FORM.' : 'You need a pen. Kinger keeps a candy-cane PEN on his desk in Cubicle Row: TAKE PEN.';
    if (!hold('ticket')) return 'Caine will want your number ticket. Go and get it.';
    return 'Take the Return to Window ∞ (NORTH of the Hall of Sticky Records) and GIVE FORM TO CAINE.';
  }

  function intro(o) {
    o.say('RETURN OF THE INFINITE SUGAR BUREAU', 'title');
    o.say("Last year the Infinite Sugar Bureau shut its doors, because nobody in the circus ever filed a Sugar Return. Tonight it's back. Caine has put you in charge of the paperwork. Of course he has. You're the responsible one.");
    o.say("RAGATHA: A tax office! Made of candy! This is going to be so fun. It's going to be SO fun. Everyone's going to be fine!", 'ragatha');
    o.say("CAINE (over the PA): Welcome back to the Infinite Sugar Bureau! It's RETURN season! Return! Of the Bureau! It's a pun AND a deadline! Please take a number!", 'pa');
    o.say("(Type HELP for commands, or HINT if you're stuck. You can also click the cast to talk to them.)", 'sys');
    describe(o);
  }

  const ACTIONS = {
    look: (o, rest) => (rest.length ? examine(o, rest) : describe(o)),
    examine, go, take, drop, inventory, talk, give, pay, put, use, pour, sew, sign, hug, compliment, call, eat,
    fill: (o) => fill(o),
    open: openThing,
    drink: (o) => drink(o),
    file: (o) => fileReturn(o),
    wait: (o) => o.say(o.s.room === 'window' ? 'You wait. The NOW SERVING sign ticks over from ∞ to... ∞.' : 'You wait. Somewhere, a form fills itself out, badly.'),
    sleep: (o) => o.say("You sink into a gumdrop chair. It's comfy, sticky and faintly lime. You get up again before you become part of it."),
    dance: (o) => o.say('You do a little skip-and-twirl. Your yarn hair bounces. A nearby filing cabinet applauds, stickily.'),
    sing: (o) => o.say('You hum a little filing song. Every rubber stamp in the building taps along.'),
    scream: (o) => o.say("RAGATHA: AAAAAAA! ...Sorry! Sorry. I'm fine! Everyone's fine! That was a happy scream!", 'ragatha'),
    quit: (o) => {
      o.say(scenery(o.s, 'exit'));
      o.say('CAINE (over the PA): No leaving mid-Return! The paperwork would miss you!', 'pa');
    },
    xyzzy: (o) => o.say('A hollow voice says: "Wrong adventure. This one has taxes."'),
    hint: (o) => o.say('HINT: ' + nextHint(o.s), 'sys'),
    help: (o) => o.say('Try: LOOK, EXAMINE <thing>, GO NORTH (or N/S/E/W, or GO TO WINDOW), TAKE <thing>, DROP <thing>, INVENTORY (I), TALK TO <someone>, GIVE <thing> TO <someone>, USE <thing> ON <thing>, OPEN, POUR, FILL, SEW, SIGN, HUG, HINT, SCORE, RESTART.', 'sys'),
    score: (o) => o.say(`Score: ${o.s.score} of ${MAX_SCORE}, in ${o.s.moves} move${o.s.moves === 1 ? '' : 's'}.` + (o.s.misnamed ? ` The Oracle has been called a machine ${o.s.misnamed} time${o.s.misnamed === 1 ? '' : 's'}.` : ''), 'sys'),
    restart: (o) => {
      Object.assign(o.s, fresh());
      o.ev('restart');
      intro(o);
    },
  };

  function tick(o) {
    const s = o.s;
    if (s.done) return;
    if (s.brilliance > 0) {
      if (s.freshGenius) { s.freshGenius = false; return; }
      s.brilliance--;
      if (s.brilliance === 0) {
        if (s.room === 'cubicles') {
          o.say("Kinger's eyes flicker. There's a soft pop, like a bubble bursting in hot cocoa.", 'alarm');
          o.say("KINGER: ...Has anyone seen my queen? Why is there math on my walls? Did I do that? Look how neat it is! I'm so proud of whoever did that!", 'kinger');
        } else {
          o.say("Far away in Cubicle Row there's a soft pop, like a bubble bursting in hot cocoa. Every stapler in the Bureau relaxes. (Kinger's brilliance has worn off.)", 'alarm');
        }
        if (!s.form.filled || !s.served) o.say('(The Oracle has more gumballs, if you have more coins.)', 'sys');
        o.ev('dull');
        return;
      }
      if (s.brilliance % 3 === 0) o.say(s.room === 'cubicles' ? cycle(s, 'near', NEAR_GENIUS) : cycle(s, 'far', FAR_GENIUS), 'alarm');
      return;
    }
    if (s.moves % PA_EVERY === 0) o.say(cycle(s, 'pa', PA), 'pa');
  }

  function normalize(raw) {
    return String(raw == null ? '' : raw).toLowerCase()
      .replace(/∞/g, ' infinity ')
      .replace(/'s\b/g, '').replace(/['’]/g, '')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ').trim()
      .replace(/\bdrawers? ([a-z])\b/g, 'drawer_$1'); // keep "drawer a" from losing its "a"
  }

  function handle(s, raw) {
    const o = io(s);
    const text = normalize(raw);
    if (!text) return { lines: o.lines, events: o.events };
    const words = text.split(' ').filter((w) => !STOP.has(w));
    if (!words.length) { o.say(cycle(s, 'huh', HUH)); return { lines: o.lines, events: o.events }; }
    let verb = words[0], rest = words.slice(1);
    if (DIR[verb] || verb === 'back') { rest = [verb]; verb = 'go'; }
    const action = VERBS[verb];
    if (s.done && !META.has(action)) {
      o.say('The Return is filed! Type RESTART to file another one. (The Bureau is infinite. There is always another one.)', 'sys');
      return { lines: o.lines, events: o.events };
    }
    if (!action) { o.say(cycle(s, 'huh', HUH)); return { lines: o.lines, events: o.events }; }
    const counts = !META.has(action);
    if (counts) s.moves++;
    ACTIONS[action](o, rest, verb);
    if (counts) tick(o);
    return { lines: o.lines, events: o.events };
  }

  function start() {
    const s = fresh();
    const o = io(s);
    intro(o);
    return { state: s, lines: o.lines, events: o.events };
  }

  function status(s) {
    return {
      room: s.room, roomName: ROOMS[s.room].name, people: ROOMS[s.room].people.slice(),
      score: s.score, max: MAX_SCORE, moves: s.moves, misnamed: s.misnamed, done: s.done,
      brilliance: s.brilliance, brillianceMax: BRILLIANCE, everBrilliant: s.everBrilliant,
      drawerOpen: s.drawerOpen, mug: s.mug, mugTaken: s.mugTaken, penTaken: s.penTaken, formTaken: s.formTaken,
      checklist: [
        { label: 'Take a number', done: s.ticketTaken },
        { label: 'Unstick drawer R', done: s.drawerOpen },
        { label: 'Mend the Return', done: s.formTaken && !s.form.torn },
        { label: 'Line 7: total sugar', done: s.form.filled },
        { label: 'Get your number called', done: s.served },
        { label: 'Sign it', done: s.form.signed },
        { label: 'File it at Window ∞', done: s.done },
      ],
    };
  }

  const api = { start, handle, status, nextHint, normalize, ROOMS, PEOPLE, MAX_SCORE, BRILLIANCE };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SugarBureau = api;
})(typeof window === 'undefined' ? globalThis : window);
