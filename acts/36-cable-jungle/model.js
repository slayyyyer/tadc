/* 🔌 Cable Jungle: Gloriously Sticky Edition — the procedural model (act 36).
 * A jungle of extension cords grown from one seed. Pure and deterministic: no DOM, no canvas,
 * no storage, so jungle.test.cjs can grow the exact same tangle in Node.
 * app.js draws it, Ragatha complains about it, and the Duke of Doorknobs refuses to call any of it an exit.
 * All dialogue is original to this fan project. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CableJungle = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const TAU = Math.PI * 2;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const n = (v, fallback) => (Number.isFinite(Number(v)) ? Number(v) : fallback);
  const wrap = (a) => {
    let x = a;
    while (x > Math.PI) x -= TAU;
    while (x < -Math.PI) x += TAU;
    return x;
  };

  // Four jungles to grow in. Cords stay in the palette; sap and sticky strings get their own color.
  const PALETTES = [
    { id: 'kudzu', name: 'Kudzu', cord: ['#5fd38d', '#2f8f5b', '#9adf6a'], sap: '#d8ff9a', goo: '#ffe66b', outlet: '#8fe0b0' },
    { id: 'gum', name: 'Bubblegum', cord: ['#ff7eb6', '#c94f8e', '#ffb3d9'], sap: '#fff0a6', goo: '#ff9ecb', outlet: '#ffb3d9' },
    { id: 'volt', name: 'Voltage', cord: ['#6fb6ff', '#3f6fd8', '#9ad9ff'], sap: '#ffe66b', goo: '#7dffb0', outlet: '#9ad9ff' },
    { id: 'peat', name: 'Peat', cord: ['#a8853f', '#6f5626', '#d9b45f'], sap: '#ffd98a', goo: '#ffb648', outlet: '#d9b45f' },
  ];
  const paletteOf = (id) => PALETTES.find((p) => p.id === id) || PALETTES[0];

  // ── seeds ──
  function hashSeed(text) {
    const s = String(text == null ? '' : text);
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }
  function mulberry32(seed) {
    let a = Number(seed) >>> 0;
    return function random() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const seedLabel = (seed) => (Number(seed) >>> 0).toString(36).toUpperCase().padStart(6, '0').slice(-6);

  // ── one cord ──
  // Angles use screen space: +y is down. A cord grows from (x, y) along `angle`, wobbles by `wiggle`,
  // and is pulled toward straight down by `sag` — sticky cords hang more.
  function growCord(rng, opts) {
    const steps = Math.max(4, Math.round(n(opts.steps, 24)));
    const wiggle = n(opts.wiggle, 0.55);
    const sag = n(opts.sag, 0.02);
    const curl = (rng() * 2 - 1) * 0.9; // a steady bias, so each cord spirals one way
    let x = n(opts.x, 0.5), y = n(opts.y, 1), a = n(opts.angle, -Math.PI / 2);
    const pts = [{ x, y }];
    const angles = [a];
    for (let i = 0; i < steps; i++) {
      a = wrap(a + (rng() - 0.5) * wiggle + curl * 0.05 + (Math.PI / 2 - a) * sag);
      const step = (0.016 + rng() * 0.014) * (1 - i / (steps * 2.2));
      x = clamp(x + Math.cos(a) * step, -0.08, 1.08);
      y = clamp(y + Math.sin(a) * step, -0.08, 1.08);
      pts.push({ x: +x.toFixed(4), y: +y.toFixed(4) });
      angles.push(+a.toFixed(4));
    }
    return {
      pts, angles, angle: a,
      width: n(opts.width, 0.013),
      depth: n(opts.depth, 0),
      branch: n(opts.branch, 0),
    };
  }

  const reachable = (p) => p.x > 0.05 && p.x < 0.95 && p.y > 0.06 && p.y < 0.96;

  function addSap(jungle, cord, rng) {
    const { stickiness } = jungle;
    const count = cord.depth ? 1 + Math.round(stickiness * 4) : 2 + Math.round(stickiness * 8);
    for (let k = 0; k < count; k++) {
      const at = (k + 0.5) / count;
      const p = cord.pts[Math.min(cord.pts.length - 1, Math.floor(at * cord.pts.length))];
      jungle.sap.push({
        x: +(p.x + (rng() - 0.5) * 0.012).toFixed(4),
        y: +(p.y + (rng() - 0.5) * 0.012).toFixed(4),
        r: +(0.0045 + rng() * 0.0075).toFixed(4),
        phase: +(rng() * TAU).toFixed(3),
      });
    }
  }

  function addOutlet(jungle, cord, index, rng) {
    const tip = cord.pts[cord.pts.length - 1];
    const outlet = {
      id: jungle.outlets.length,
      x: +tip.x.toFixed(4),
      y: +tip.y.toFixed(4),
      angle: cord.angles[cord.angles.length - 1],
      cord: index,
      knob: false,
      taken: false,
    };
    // Only outlets you could actually reach become doorknobs; the rest keep their sockets.
    outlet.knob = reachable(outlet) && rng() < (cord.depth ? 0.42 : 0.62);
    jungle.outlets.push(outlet);
  }

  function makeJungle(config) {
    const cfg = config || {};
    const seed = (cfg.seed == null ? 1 : Math.floor(n(cfg.seed, 1))) >>> 0;
    const rng = mulberry32(seed);
    const wiggle = clamp(n(cfg.wiggle, 0.55), 0.05, 1.4);
    const stickiness = clamp(n(cfg.stickiness, 0.55), 0, 1);
    const tangle = Math.round(clamp(n(cfg.tangle, 4), 1, 7));
    const palette = paletteOf(cfg.palette);
    const jungle = {
      seed, seedLabel: seedLabel(seed),
      wiggle, stickiness, tangle, palette: palette.id,
      cords: [], outlets: [], sap: [], sprouts: 0,
    };
    const sag = 0.012 + stickiness * 0.042;
    const width = () => 0.0105 + rng() * 0.006;

    for (let i = 0; i < tangle; i++) {
      const fromSide = i % 4 === 3 && tangle > 3;
      const start = fromSide
        ? { x: rng() < 0.5 ? 0.015 : 0.985, y: 0.32 + rng() * 0.5, angle: rng() < 0.5 ? -0.25 - rng() * 0.3 : Math.PI + 0.25 + rng() * 0.3 }
        : { x: 0.09 + (i + 0.5) * (0.82 / tangle) + (rng() - 0.5) * 0.06, y: 1.03, angle: -Math.PI / 2 + (rng() - 0.5) * 0.7 };
      const steps = Math.round(24 + rng() * 18 + stickiness * 10);
      const trunk = growCord(rng, { x: start.x, y: start.y, angle: start.angle, steps, wiggle, sag, width: width(), depth: 0, branch: i });
      jungle.cords.push(trunk);

      // Every trunk forks once or twice, because a jungle of dead-straight cords is a cable.
      const forks = 1 + (rng() < 0.55 ? 1 : 0);
      for (let b = 0; b < forks; b++) {
        const pickAt = 2 + Math.floor(rng() * Math.max(1, trunk.pts.length - 6));
        const from = trunk.pts[Math.min(trunk.pts.length - 2, pickAt)];
        const angle = trunk.angles[Math.min(trunk.angles.length - 2, pickAt)] + (rng() < 0.5 ? -1 : 1) * (0.5 + rng() * 0.5);
        jungle.cords.push(growCord(rng, {
          x: from.x, y: from.y, angle,
          steps: Math.max(8, Math.round(steps * (0.35 + rng() * 0.3))),
          wiggle, sag: sag * 1.25, width: width() * 0.72, depth: 1, branch: i,
        }));
      }
    }

    jungle.cords.forEach((cord, index) => {
      addOutlet(jungle, cord, index, rng);
      addSap(jungle, cord, rng);
    });
    return jungle;
  }

  // ── a cord the visitor plants ──
  function sprout(jungle, at) {
    const x = clamp(n(at && at.x, 0.5), 0.02, 0.98);
    const y = clamp(n(at && at.y, 0.6), 0.05, 0.95);
    const angle = n(at && at.angle, -Math.PI / 2 + 0.35);
    const salt = (jungle.sprouts || 0) + 1;
    // A stable stream per planting spot, so a shared seed grows the same extra cords in the same order.
    const rng = mulberry32(hashSeed(`${jungle.seed}|${x.toFixed(3)}|${y.toFixed(3)}|${salt}`));
    const steps = Math.round(20 + rng() * 16 + jungle.stickiness * 8);
    const cord = growCord(rng, {
      x, y, angle, steps,
      wiggle: jungle.wiggle,
      sag: 0.012 + jungle.stickiness * 0.042,
      width: 0.011 + rng() * 0.005,
      depth: 0, branch: salt,
    });
    jungle.cords.push(cord);
    addOutlet(jungle, cord, jungle.cords.length - 1, rng);
    addSap(jungle, cord, rng);
    jungle.sprouts = salt;
    return cord;
  }

  // ── the sticky web ──
  // Outlets near each other get a strand of sap between them. Deterministic and duplicate-free.
  function goo(jungle) {
    const out = jungle.outlets || [];
    const links = [];
    const seen = new Set();
    for (let i = 0; i < out.length; i++) {
      const near = out
        .map((o, j) => ({ j, d: Math.hypot(o.x - out[i].x, o.y - out[i].y) }))
        .filter((m) => m.j !== i)
        .sort((a, b) => a.d - b.d || a.j - b.j)
        .slice(0, 2);
      for (const m of near) {
        if (m.d > 0.42) continue;
        const a = Math.min(i, m.j), b = Math.max(i, m.j);
        const key = `${a}-${b}`;
        if (seen.has(key)) continue;
        seen.add(key);
        links.push({ a, b, sag: +(0.04 + (0.42 - m.d) * 0.22).toFixed(4), phase: +((((i * 7 + b * 3) % 20) / 20) * TAU).toFixed(3) });
      }
    }
    return links;
  }

  function stats(jungle) {
    return {
      cords: jungle.cords.length,
      outlets: jungle.outlets.length,
      knobs: jungle.outlets.filter((o) => o.knob).length,
      sap: jungle.sap.length,
      sprouts: jungle.sprouts || 0,
    };
  }

  // ── the twist ──
  // Ragatha has to say one honest complaint out loud. The first attempts are all deflection.
  const RAGATHA_DEFLECTIONS = [
    "A complaint? About the jungle? It's LOVELY here. The cords are so cordial! Can I offer a compliment instead? You look wonderful in green.",
    "I do have one, but it's small, and I'm almost certainly the problem, so it doesn't count. Let me fold it into a nice little square and put it in my pocket.",
    "Okay. Okay! A real complaint. Just give me a second to remember how honesty works. The sap is LISTENING. Please be quiet, sap.",
  ];
  const RAGATHA_HONEST = "Fine. Here it is. Everything in this circus is sticky — the floor, the doors, the adventures, my HAIR — and every single time I say it's fine, someone hands me a broom. I don't want the broom. I want somebody else to notice. ...There. I said one. Out loud. I'm not sorry.";
  const RAGATHA_AFTER = "That's the only complaint I had. It's out now. It's out, and the sap is still sticky, and I feel... lighter. Weirdly lighter. Don't tell anyone.";

  function complaintStep(presses) {
    const step = Math.max(0, Math.floor(n(presses, 0)));
    if (step < RAGATHA_DEFLECTIONS.length) return { line: RAGATHA_DEFLECTIONS[step], honest: false, presses: step + 1 };
    if (step === RAGATHA_DEFLECTIONS.length) return { line: RAGATHA_HONEST, honest: true, presses: step + 1 };
    return { line: RAGATHA_AFTER, honest: true, presses: step + 1 };
  }

  // ── the guest, and the star ──
  const DUKE = {
    greet: 'The Duke of Doorknobs. I collect exits. I have none. The collection is, therefore, perfect.',
    knob: [
      'Mm. Brass. Pre-1987. It goes in cabinet B.',
      'A doorknob is a promise with no door. I keep my promises in cabinets.',
      'Lovely patina. It has never opened anything. Neither have I.',
      'Another one. My collection of exits remains magnificently empty.',
    ],
    complete: 'Every doorknob in this jungle. Zero exits. Do you see how rare that is? Do you see how COMPLETE it is?',
    exit: 'I have no exit. I keep the empty slot polished. It is my favorite thing I own.',
    waiting: 'Still no exit, I see. I am not disappointed. Disappointment would require a door to be standing in.',
    honest: 'Something in this jungle just told the truth. It is leaking gold. I have a cabinet for that. I do not have a cabinet for that.',
    full: 'The jungle is full. It is a good full. Please stop planting, before the Duke becomes emotional.',
  };

  const BUBBLE_LINES = [
    'I found a cord that tastes like a Sunday!',
    'The Duke says I am not allowed to eat the doorknobs. The Duke is wrong.',
    'Sticky! Gloriously sticky! I am PART of the jungle now!',
    'I bit an outlet and it giggled. It has a tiny mouth. Don\'t look.',
    'This is my favorite jungle. I have been in two jungles. This is both of them.',
    'Do not worry, I am supervising the cords. I am sitting on them.',
    'The sap is not glue. The sap is a HUG. That is why you cannot leave.',
    'If you plant one more cord, I will pop. I have been saying that for six cords.',
  ];

  return {
    PALETTES, paletteOf, hashSeed, mulberry32, seedLabel,
    makeJungle, sprout, goo, stats,
    complaintStep, RAGATHA_DEFLECTIONS, RAGATHA_HONEST, RAGATHA_AFTER,
    DUKE, BUBBLE_LINES,
  };
});
