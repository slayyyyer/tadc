// Runs from the repo root: node acts/36-cable-jungle/jungle.test.cjs
// The art toy's whole promise is that one seed grows one jungle, so most of this checks determinism,
// bounds and the twist. app.js is drawing and wiring; the model is what must hold still.
const assert = require('node:assert/strict');
const J = require('./model.js');

const same = (over) => Object.assign({ seed: 1234, wiggle: 0.6, stickiness: 0.5, tangle: 4, palette: 'kudzu' }, over || {});

// ── one seed, one jungle ──
const a = J.makeJungle(same());
const b = J.makeJungle(same());
assert.equal(JSON.stringify(a), JSON.stringify(b), 'the same seed and settings grow the same tangle');
assert.equal(a.seedLabel, J.seedLabel(1234), 'the seed label rides along');
assert.match(a.seedLabel, /^[0-9A-Z]{6}$/, 'seed labels are six base-36 characters');
assert.notEqual(JSON.stringify(J.makeJungle(same({ seed: 1235 }))), JSON.stringify(a), 'a new seed grows a different tangle');
assert.equal(J.makeJungle(same({ palette: 'nope' })).palette, 'kudzu', 'an unknown palette falls back to the first');
assert.equal(J.makeJungle(same({ tangle: 99 })).tangle, 7, 'roots clamp at seven');
assert.equal(J.makeJungle(same({ tangle: 0 })).tangle, 1, 'roots clamp at one');

// ── everything stays rangeful and countable ──
for (const cord of a.cords) {
  assert.ok(cord.pts.length >= 2, 'every cord has at least two points');
  assert.equal(cord.pts.length, cord.angles.length, 'each point carries its angle');
  for (const p of cord.pts) {
    assert.ok(p.x >= -0.08 && p.x <= 1.08, `x ${p.x} is inside the margins`);
    assert.ok(p.y >= -0.08 && p.y <= 1.08, `y ${p.y} is inside the margins`);
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y), 'points are finite numbers');
  }
}
const st = J.stats(a);
assert.equal(st.cords, a.cords.length);
assert.equal(st.outlets, a.outlets.length);
assert.equal(st.outlets, a.cords.length, 'every cord ends in exactly one outlet');
assert.equal(st.knobs, a.outlets.filter((o) => o.knob).length);
assert.equal(st.sap, a.sap.length);
assert.equal(st.sprouts, 0, 'a fresh jungle has nothing planted by hand');

// doorknobs only land where a visitor can click them
for (const o of a.outlets) {
  if (!o.knob) continue;
  assert.ok(o.x > 0.05 && o.x < 0.95 && o.y > 0.06 && o.y < 0.96, `knob ${o.id} is reachable on screen`);
}
assert.ok(a.outlets.some((o) => o.knob), 'at least one doorknob grew');
assert.equal(new Set(a.outlets.map((o) => o.id)).size, a.outlets.length, 'outlet ids are unique');

// ── the stickiness slider actually means something ──
const dry = J.makeJungle(same({ stickiness: 0 }));
const soaked = J.makeJungle(same({ stickiness: 1 }));
assert.ok(J.stats(soaked).sap > J.stats(dry).sap, 'stickier jungles hold more beads of sap');
assert.ok(soaked.cords.length >= dry.cords.length, 'the sticky jungle is not smaller');

// ── the sticky web ──
const web = J.goo(a);
const pairs = new Set();
for (const link of web) {
  assert.ok(Number.isInteger(link.a) && Number.isInteger(link.b), 'links point at outlet indices');
  assert.ok(link.a < link.b, 'each link is stored once, low index first');
  assert.ok(a.outlets[link.a] && a.outlets[link.b], 'the link endpoints exist');
  const d = Math.hypot(a.outlets[link.a].x - a.outlets[link.b].x, a.outlets[link.a].y - a.outlets[link.b].y);
  assert.ok(d <= 0.42, 'links only span outlets that are actually near each other');
  const key = `${link.a}-${link.b}`;
  assert.ok(!pairs.has(key), 'no duplicate strands');
  pairs.add(key);
}
assert.deepEqual(J.goo(a), web, 'the web is deterministic too');

// ── planting a cord ──
const one = J.makeJungle(same());
const two = J.makeJungle(same());
const before = J.stats(one);
const grown = J.sprout(one, { x: 0.44, y: 0.7, angle: -1.2 });
J.sprout(two, { x: 0.44, y: 0.7, angle: -1.2 });
assert.equal(JSON.stringify(one), JSON.stringify(two), 'the same planting spot grows the same cord');
assert.equal(J.stats(one).cords, before.cords + 1, 'planting adds one cord');
assert.equal(J.stats(one).outlets, before.outlets + 1, 'and one outlet');
assert.equal(one.sprouts, 1, 'the planting counter moves');
assert.ok(grown.pts.length > 2);
for (const p of grown.pts) assert.ok(p.x >= -0.08 && p.x <= 1.08 && p.y >= -0.08 && p.y <= 1.08, 'planted cords stay on the board');
J.sprout(one, { x: 0.2, y: 0.4 });
assert.equal(one.sprouts, 2, 'every planting counts');

// ── the twist: one honest complaint, out loud ──
assert.equal(J.RAGATHA_DEFLECTIONS.length, 3);
for (let i = 0; i < J.RAGATHA_DEFLECTIONS.length; i++) {
  const step = J.complaintStep(i);
  assert.equal(step.honest, false, `press ${i + 1} is still a deflection`);
  assert.equal(step.presses, i + 1);
  assert.equal(step.line, J.RAGATHA_DEFLECTIONS[i]);
  assert.ok(step.line.length > 20, 'every deflection is a real line');
}
const honest = J.complaintStep(3);
assert.equal(honest.honest, true, 'the fourth ask is finally honest');
assert.equal(honest.line, J.RAGATHA_HONEST);
assert.match(honest.line, /I don't want the broom/, 'the complaint is specific and hers');
const again = J.complaintStep(4);
assert.equal(again.honest, true, 'honesty does not un-happen');
assert.equal(again.line, J.RAGATHA_AFTER);
assert.equal(J.complaintStep(99).honest, true);

// ── the guest and the star have things to say ──
assert.ok(J.BUBBLE_LINES.length >= 6);
for (const line of J.BUBBLE_LINES) assert.ok(typeof line === 'string' && line.trim().length > 10, 'Bubble lines are real lines');
assert.ok(J.DUKE.knob.length >= 3, 'the Duke has a few ways to file a doorknob');
for (const key of ['greet', 'complete', 'exit', 'waiting', 'honest', 'full']) {
  assert.ok(typeof J.DUKE[key] === 'string' && J.DUKE[key].length > 10, `the Duke has a ${key} line`);
}

console.log(`jungle.test.cjs: seed determinism, ${a.cords.length} cords / ${J.stats(a).knobs} knobs, the sticky web, planting, and Ragatha's one honest complaint.`);
