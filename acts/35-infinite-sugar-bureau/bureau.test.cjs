// Runs from anywhere: node acts/35-infinite-sugar-bureau/bureau.test.cjs
// The Sugar Bureau engine is deterministic, so whole runs can be replayed and checked line by line.
const assert = require('node:assert/strict');
const path = require('node:path');
const Bureau = require(path.join(__dirname, 'model.js'));

const CLASSES = new Set(['', 'room', 'title', 'sys', 'end', 'pa', 'alarm', 'ragatha', 'kinger', 'bright', 'caine', 'oracle']);

function begin() { return Bureau.start().state; }
function run(state, commands) {
  const lines = [], events = [];
  for (const command of commands) {
    const out = Bureau.handle(state, command);
    for (const line of out.lines) {
      assert.equal(typeof line.text, 'string', `"${command}" printed a string`);
      assert.ok(line.text.trim(), `"${command}" printed no empty line`);
      assert.ok(!/undefined|NaN|\[object /.test(line.text), `"${command}" printed a broken line: ${line.text}`);
      assert.ok(CLASSES.has(line.cls), `"${command}" used a known line style (${line.cls})`);
    }
    lines.push(...out.lines);
    events.push(...out.events);
  }
  return { lines, events, text: lines.map((l) => l.text).join('\n') };
}

const WALKTHROUGH = [
  'take a number', 'take coin', 'e', 'take mug', 'fill mug', 'w', 'n', 'pour cocoa on drawer r', 'take form', 'sew form',
  's', 'give coin to the oracle', 'w', 'take pen', 'give gumball to kinger', 'give form to kinger', 'give ticket to kinger',
  'hug kinger', 'sign form', 'e', 'n', 'n', 'give form to caine',
];

// ── the opening ──
{
  const opening = Bureau.start();
  assert.equal(opening.state.room, 'lobby');
  assert.deepEqual(opening.state.inv, ['needle'], 'Ragatha starts with her needle and thread');
  assert.equal(opening.lines[0].text, 'RETURN OF THE INFINITE SUGAR BUREAU');
  assert.ok(opening.lines.some((l) => l.cls === 'ragatha'), 'Ragatha speaks first');
  assert.ok(opening.events.some((e) => e.type === 'room' && e.room === 'lobby'));
}

// ── the map is two-way and every exit lands somewhere ──
for (const [key, room] of Object.entries(Bureau.ROOMS)) {
  const back = { n: 's', s: 'n', e: 'w', w: 'e' };
  for (const [dir, dest] of Object.entries(room.exits)) {
    assert.ok(Bureau.ROOMS[dest], `${key} ${dir} leads to a real room`);
    assert.equal(Bureau.ROOMS[dest].exits[back[dir]], key, `${key} -> ${dest} has a way back`);
  }
}

// ── a perfect run ──
{
  const s = begin();
  const hints = new Set();
  const lines = [];
  const events = [];
  for (const command of WALKTHROUGH) {
    hints.add(Bureau.nextHint(s));
    const out = run(s, [command]);
    lines.push(...out.lines);
    events.push(...out.events);
  }
  assert.equal(s.done, true, 'the Return is filed');
  assert.equal(s.score, Bureau.MAX_SCORE, 'the walkthrough scores 100');
  assert.equal(s.moves, WALKTHROUGH.length, 'every walkthrough command is one move');
  const filed = events.filter((e) => e.type === 'filed');
  assert.equal(filed.length, 1, 'filing happens once');
  assert.deepEqual({ ...filed[0] }, { type: 'filed', score: 100, moves: WALKTHROUGH.length, polite: true, perfect: true });
  assert.equal(events.filter((e) => e.type === 'award').reduce((t, e) => t + e.pts, 0), 100, 'awards add up to the score');
  assert.ok(lines.some((l) => l.cls === 'bright'), 'Kinger got alarmingly brilliant');
  assert.ok(lines.some((l) => /PERFECT RETURN/.test(l.text)));
  assert.ok(hints.size >= 8, `the hint moves along with the player (${hints.size} distinct hints)`);
  assert.ok(Bureau.status(s).checklist.every((c) => c.done), 'every checklist box is ticked');

  // after the ending only restart (and the meta commands) do anything
  const after = run(s, ['n', 'take coin']);
  assert.ok(after.lines.every((l) => /RESTART/.test(l.text)));
  assert.equal(s.moves, WALKTHROUGH.length);
  const again = run(s, ['restart']);
  assert.ok(again.events.some((e) => e.type === 'restart'));
  assert.equal(s.done, false);
  assert.equal(s.score, 0);
  assert.equal(s.moves, 0);
  assert.deepEqual(s.inv, ['needle']);
  assert.equal(s.room, 'lobby');
}

// ── skipping the hug files a 95 and says what was missed ──
{
  const s = begin();
  const out = run(s, WALKTHROUGH.filter((c) => c !== 'hug kinger'));
  assert.equal(s.done, true);
  assert.equal(s.score, 95);
  assert.match(out.text, /could use a hug/);
}

// ── The Oracle will not be called a machine ──
{
  const s = begin();
  let out = run(s, ['take coin', 'give coin to the gumball machine']);
  assert.equal(s.misnamed, 1);
  assert.ok(s.inv.includes('coin') && !s.inv.includes('gumball'), 'a misnamed Oracle keeps her gumballs and you keep your coin');
  assert.ok(out.events.some((e) => e.type === 'offended'));
  assert.match(out.text, /PLEASE ADDRESS ME AS THE ORACLE/);
  run(s, ['talk to the machine', 'hug gumball machine', 'pay the vending machine', 'call the oracle a gumball machine']);
  assert.equal(s.misnamed, 5, 'talking, hugging, paying and name-calling all count');
  run(s, ['examine machine', 'look at the gumballs']);
  assert.equal(s.misnamed, 5, 'looking at her is not rude');
  out = run(s, ['give coin to the oracle']);
  assert.ok(s.inv.includes('gumball') && !s.inv.includes('coin'));
  assert.ok(out.events.some((e) => e.type === 'award' && e.pts === 10));

  // the impolite run still files, and the ledger hears about it
  const rest = WALKTHROUGH.slice(WALKTHROUGH.indexOf('give coin to the oracle') + 1);
  const s2 = begin();
  run(s2, ['talk to machine']);
  const final = run(s2, WALKTHROUGH.slice(0, WALKTHROUGH.indexOf('give coin to the oracle') + 1).concat(rest));
  const filed = final.events.find((e) => e.type === 'filed');
  assert.equal(filed.polite, false);
  assert.match(final.text, /called The Oracle a machine 1 time\./);
}

// ── other ways to pay ──
for (const pay of ['insert coin into oracle', 'put coin in slot', 'pay the oracle', 'use coin on oracle', 'feed oracle coin']) {
  const s = begin();
  run(s, ['take coin', pay]);
  assert.ok(s.inv.includes('gumball'), `"${pay}" buys a gumball`);
  assert.equal(s.misnamed, 0);
}
{
  const s = begin();
  run(s, ['take coin', 'give coin to oracle', 'take coin', 'give coin to oracle']);
  assert.equal(s.inv.filter((k) => k === 'gumball').length, 1, 'one dose of clarity at a time');
  assert.ok(s.inv.includes('coin'), 'the second coin is kept');
}

// ── Kinger is brilliant for a while, then not ──
{
  const s = begin();
  run(s, ['take coin', 'give coin to oracle', 'w']);
  let out = run(s, ['give gumball to kinger']);
  assert.ok(out.events.some((e) => e.type === 'brilliant'));
  assert.equal(Bureau.status(s).brilliance, Bureau.BRILLIANCE);
  for (let i = 1; i < Bureau.BRILLIANCE; i++) {
    out = run(s, ['wait']);
    assert.equal(s.brilliance, Bureau.BRILLIANCE - i, `still brilliant after ${i} moves`);
    assert.ok(!out.events.some((e) => e.type === 'dull'));
  }
  out = run(s, ['wait']);
  assert.equal(s.brilliance, 0, `the gumball lasts exactly ${Bureau.BRILLIANCE} moves`);
  assert.ok(out.events.some((e) => e.type === 'dull'), 'the fade is announced');
  assert.match(out.text, /Has anyone seen my queen/);
  assert.match(out.text, /more gumballs/);
  // a second gumball brings it back
  run(s, ['e', 'take coin', 'give coin to oracle', 'w', 'give gumball to kinger']);
  assert.equal(s.brilliance, Bureau.BRILLIANCE);
  assert.equal(s.score, 25, 'coin + Oracle + genius, and repeat gumballs are not worth points twice');
}

// ── what ordinary Kinger and brilliant Kinger can do with the paperwork ──
{
  const s = begin();
  run(s, ['take number', 'take coin', 'e', 'take mug', 'fill mug', 'w', 'n', 'pour cocoa', 'take form', 's', 'w']);
  assert.equal(s.form.torn, true);
  run(s, ['give form to kinger', 'give ticket to kinger']);
  assert.equal(s.form.filled, false, 'ordinary Kinger cannot total his fingers');
  assert.equal(s.served, false);
  run(s, ['e', 'give coin to oracle', 'w', 'give gumball to kinger']);
  const torn = run(s, ['give form to kinger']);
  assert.equal(s.form.filled, false, 'even brilliant Kinger will not fill a torn form');
  assert.match(torn.text, /Mend it first/);
  run(s, ['mend the return', 'ask kinger about the form', 'ask kinger about my number']);
  assert.equal(s.form.filled, true, '"ask about" works while he is brilliant');
  assert.equal(s.served, true);
}

// ── Caine's objections come in order ──
{
  const s = begin();
  run(s, ['e', 'take mug', 'fill mug', 'w', 'n', 'use mug on cabinet', 'take form', 'n']);
  const said = (cmd) => run(s, [cmd]).text;
  assert.match(said('give form to caine'), /No number, no service/);
  run(s, ['s', 's', 'take number', 'n', 'n']);
  assert.match(said('give form to caine'), /Right after everybody/);
  run(s, ['s', 's', 'take coin', 'give coin to oracle', 'w', 'give gumball to kinger', 'give ticket to kinger', 'e', 'n', 'n']);
  assert.match(said('file return'), /TWO PIECES/);
  run(s, ['sew form']);
  assert.match(said('put form in slot'), /Line 7 is blank/);
  run(s, ['s', 's', 'take coin', 'give coin to oracle', 'w', 'give gumball to kinger', 'give form to kinger', 'take pen', 'e', 'n', 'n']);
  assert.match(said('give form to caine'), /very long doodle/);
  run(s, ['sign form']);
  run(s, ['give form to caine']);
  assert.equal(s.done, true);
}

// ── the sticky drawers ──
{
  const s = begin();
  run(s, ['n']);
  const stuck = run(s, ['open drawer r']);
  assert.equal(s.drawerOpen, false);
  assert.match(stuck.text, /something warm/);
  assert.match(run(s, ['open drawer a']).text, /AUDITS/, '"drawer a" keeps its letter');
  assert.match(run(s, ['open drawer k']).text, /WHERE I LEFT MY QUEEN/);
  assert.match(run(s, ['open drawer q']).text, /forms about other forms/);
  assert.match(run(s, ['open cabinet']).text, /Which drawer/);
  run(s, ['s', 'e', 'take mug', 'fill mug', 'w', 'n']);
  const wrong = run(s, ['pour cocoa on drawer q']);
  assert.equal(s.drawerOpen, false);
  assert.equal(s.mug, 'cocoa', 'cocoa is kept for the drawer that needs it');
  assert.match(wrong.text, /only a little sticky/);
  run(s, ['pour cocoa on the r drawer']);
  assert.equal(s.drawerOpen, true);
  assert.equal(s.mug, 'empty');
}

// ── signing and mending need the right things in hand ──
{
  const s = begin();
  assert.match(run(s, ['sign']).text, /nothing to sign/);
  run(s, ['e', 'take mug', 'fill mug', 'w', 'n', 'pour cocoa', 'take form']);
  assert.match(run(s, ['sign form']).text, /two halves/);
  run(s, ['use needle on form']);
  assert.equal(s.form.torn, false);
  assert.match(run(s, ['sign form']).text, /No pen/);
  assert.match(run(s, ['sew form']).text, /quilt/);
  assert.match(run(s, ['drop needle']).text, /stuffing/);
  assert.ok(s.inv.includes('needle'));
}

// ── meta commands and nonsense cost nothing ──
{
  const s = begin();
  run(s, ['help', 'hint', 'score', 'frobnicate', 'the', '', '   ']);
  assert.equal(s.moves, 0);
  run(s, ['look', 'inventory', 'n']);
  assert.equal(s.moves, 3);
  assert.equal(s.room, 'records');
  run(s, ['go back']);
  assert.equal(s.room, 'lobby');
  run(s, ['go to the break room']);
  assert.equal(s.room, 'breakroom');
  const far = run(s, ['go to window']);
  assert.equal(s.room, 'breakroom');
  assert.match(far.text, /isn't next to here/);
  run(s, ['w', 'go to kinger']);
  assert.equal(s.room, 'cubicles');
}

// ── Caine's announcements arrive every eight ordinary moves ──
{
  const s = begin();
  const out = run(s, Array(16).fill('wait'));
  assert.equal(out.lines.filter((l) => l.cls === 'pa').length, 2);
}

// ── the state is plain data: it survives JSON and keeps playing ──
{
  let s = begin();
  run(s, WALKTHROUGH.slice(0, 15));
  s = JSON.parse(JSON.stringify(s));
  run(s, WALKTHROUGH.slice(15));
  assert.equal(s.done, true);
  assert.equal(s.score, 100);
}

// ── a seeded fuzz: random commands never throw or print junk ──
{
  const VOCAB = ['look', 'n', 's', 'e', 'w', 'up', 'take', 'take coin', 'take number', 'take mug', 'take pen', 'take form', 'take gumball',
    'drop coin', 'drop mug', 'drop form', 'drop ticket', 'take ticket', 'fill mug', 'pour cocoa', 'pour cocoa on kinger', 'open drawer r',
    'open drawer b', 'sew form', 'sign form', 'give coin to oracle', 'give coin to machine', 'give gumball to kinger', 'give form to kinger',
    'give ticket to kinger', 'give form to caine', 'give ticket to caine', 'talk', 'talk to kinger', 'talk to oracle', 'talk to caine',
    'hug', 'hug kinger', 'compliment oracle', 'thank you', 'examine form', 'x ticket', 'x me', 'examine walls', 'eat gumball', 'drink cocoa',
    'use pen', 'use needle', 'use kettle', 'use spool', 'put coin in fountain', 'pay', 'call oracle', 'i', 'wait', 'dance', 'quit', 'hint', 'score'];
  let seed = 35;
  const random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let game = 0; game < 40; game++) {
    const s = begin();
    for (let step = 0; step < 120; step++) {
      run(s, [VOCAB[Math.floor(random() * VOCAB.length)]]);
      assert.ok(s.score >= 0 && s.score <= Bureau.MAX_SCORE, 'score stays in range');
      assert.ok(s.brilliance >= 0 && s.brilliance <= Bureau.BRILLIANCE, 'brilliance stays in range');
      assert.ok(Bureau.ROOMS[s.room], 'always somewhere real');
      assert.ok(s.inv.includes('needle'), 'the needle never leaves Ragatha');
      assert.equal(new Set(s.inv).size, s.inv.length, 'no duplicate items');
      assert.equal(typeof Bureau.nextHint(s), 'string');
    }
  }
}

console.log(`bureau.test.cjs: ${WALKTHROUGH.length}-move perfect run, Oracle etiquette, ${Bureau.BRILLIANCE}-move brilliance, Caine's checks, drawers, parser and fuzz`);
