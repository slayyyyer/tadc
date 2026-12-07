/* 🔌 Cable Jungle: the page. model.js grows the tangle; this file paints it on a canvas, hands doorknobs to
 * the Duke, gets one honest complaint out of Ragatha, and signs the trophy ledger. Every line of dialogue is
 * original to this fan project, and every sound is synthesized on the spot. */
(function () {
  'use strict';

  const T = window.TADC || {};
  const J = window.CableJungle;
  const CAST = T.CAST || {};
  const say = T.say || function () {};
  const sfx = T.sfx || function () {};
  const confetti = T.confetti || function () {};
  const records = T.records || { read() { return {}; }, count() {}, best() {} };
  const $ = (sel) => document.querySelector(sel);
  const TAU = Math.PI * 2;
  const LEDGER = 'tadc-cablejungle-v1';
  const MAX_SPROUTS = 12;
  const MAX_SAP = 320; // Bubble's splats are pruned, so a long session cannot outgrow the drawing loop
  const calm = () => !!(window.CircusCalm && window.CircusCalm.get());
  const pick = (list) => list[Math.floor(Math.random() * list.length)];

  const canvas = $('#jungle');
  const ctx = canvas.getContext('2d');
  const stage = $('#stage');
  const pointer = { x: 0.5, y: 0.5 };
  const view = { w: 1, h: 1 };

  const state = {
    seed: (Math.random() * 4294967296) >>> 0,
    wiggle: 0.55, stickiness: 0.55, tangle: 4, palette: 'kudzu',
    jungle: null, reveal: 0, revealedAt: 0,
    honest: false, presses: 0, collected: new Set(),
    drips: [], lastDrip: 0, dust: [], tallied: new Set(),
  };

  // A returning visitor keeps the sticky jungle they earned: the ledger remembers the complaint, and how far it
  // got, so asking again picks up after the honest line instead of replaying a deflection she already got past.
  const saved = records.read(LEDGER) || {};
  state.honest = Number(saved.honest) >= 1;
  state.presses = Math.max(Number(saved.asked) || 0, state.honest ? J.RAGATHA_DEFLECTIONS.length + 1 : 0);

  // ── the guest NPC ──
  const DUKE_SVG = `
<svg viewBox="0 0 120 190" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <defs>
    <radialGradient id="cjBrass" cx=".34" cy=".3">
      <stop offset="0" stop-color="#ffeeb4"/><stop offset=".55" stop-color="#d9a441"/><stop offset="1" stop-color="#7c5a1e"/>
    </radialGradient>
    <linearGradient id="cjCoat" x1="0" x2="1">
      <stop offset="0" stop-color="#2f3b57"/><stop offset=".5" stop-color="#4b5c82"/><stop offset="1" stop-color="#222a40"/>
    </linearGradient>
  </defs>
  <g stroke="#151024" stroke-width="2" fill="url(#cjBrass)">
    <circle cx="38" cy="26" r="6"/><circle cx="52" cy="17" r="6"/><circle cx="68" cy="17" r="6"/><circle cx="82" cy="26" r="6"/>
  </g>
  <circle cx="60" cy="58" r="30" fill="url(#cjBrass)" stroke="#151024" stroke-width="3"/>
  <circle cx="60" cy="58" r="21" fill="none" stroke="#8a6420" stroke-width="2" opacity=".55"/>
  <circle cx="50" cy="52" r="4" fill="#151024"/><circle cx="70" cy="52" r="4" fill="#151024"/>
  <circle cx="51" cy="50.5" r="1.4" fill="#fff7d6"/><circle cx="71" cy="50.5" r="1.4" fill="#fff7d6"/>
  <circle cx="70" cy="52" r="11" fill="none" stroke="#151024" stroke-width="2.5"/>
  <line x1="81" y1="55" x2="99" y2="70" stroke="#151024" stroke-width="2"/>
  <circle cx="60" cy="68" r="4" fill="#151024"/>
  <path d="M58 70 L62 70 L64 80 L56 80 Z" fill="#151024"/>
  <path d="M48 90 L60 96 L72 90 L72 102 L60 96 L48 102 Z" fill="#8a0c1a" stroke="#151024" stroke-width="2"/>
  <path d="M40 104 L80 104 L92 168 L66 160 L60 176 L54 160 L28 168 Z" fill="url(#cjCoat)" stroke="#151024" stroke-width="3"/>
  <path d="M52 104 L60 122 L68 104" fill="#fff7d6" stroke="#151024" stroke-width="2"/>
  <circle cx="60" cy="132" r="5" fill="url(#cjBrass)" stroke="#151024" stroke-width="2"/>
  <circle cx="60" cy="148" r="5" fill="url(#cjBrass)" stroke="#151024" stroke-width="2"/>
  <path d="M80 120 Q97 128 97 142" fill="none" stroke="#4b5c82" stroke-width="8" stroke-linecap="round"/>
  <circle cx="99" cy="146" r="9" fill="url(#cjBrass)" stroke="#151024" stroke-width="2.5"/>
  <rect x="36" y="170" width="17" height="8" rx="3" fill="#151024"/>
  <rect x="67" y="170" width="17" height="8" rx="3" fill="#151024"/>
</svg>`;

  $('#dukeArt').innerHTML = DUKE_SVG;
  $('#bubble').innerHTML = CAST.bubble || '';
  $('#ragathaPortrait').innerHTML = CAST.ragatha || '';

  // ── palettes ──
  const palettesBox = $('#palettes');
  for (const pal of J.PALETTES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'palette';
    b.setAttribute('aria-pressed', String(pal.id === state.palette));
    b.dataset.palette = pal.id;
    b.innerHTML = `<i style="background:linear-gradient(135deg,${pal.cord[0]},${pal.cord[1]})"></i>${pal.name}`;
    b.addEventListener('click', () => {
      state.palette = pal.id;
      for (const other of palettesBox.children) other.setAttribute('aria-pressed', String(other === b));
      regrow();
      sfx('ding');
    });
    palettesBox.appendChild(b);
  }

  // ── toasts and chips ──
  function setStatus(text) { $('#status').textContent = text; }

  function refreshChips() {
    const st = J.stats(state.jungle);
    $('#seedChip').textContent = `SEED ${state.jungle.seedLabel}`;
    const chip = $('#gooChip');
    chip.textContent = state.honest ? 'GLORIOUSLY STICKY' : 'NOT YET GLORIOUSLY STICKY';
    chip.classList.toggle('on', state.honest);
    $('#tangleStats').textContent = `${st.cords} cords · ${st.outlets} outlets · ${st.knobs} doorknobs · ${st.sap} beads of sap` +
      (st.sprouts ? ` · ${st.sprouts} planted by you` : '');
  }

  function paintLadder() {
    const done = state.honest ? 3 : Math.min(3, state.presses);
    $('#ladder').querySelector('.dots').innerHTML = [0, 1, 2]
      .map((i) => `<i class="${i < done ? 'on' : ''}"></i>`).join('');
    $('#ladder').querySelector('.ladder-text').textContent = state.honest
      ? 'Honest, out loud. The rest of the circus is still pretending.'
      : `${done} of 3 deflections · she is still being nice about it`;
  }

  function applyHonestLook() {
    if (!state.honest) return;
    const btn = $('#complain');
    btn.textContent = '😌 Ask her to say it again';
    btn.classList.add('done');
    $('#honestyNote').textContent = 'One complaint, out loud. The sap went gold. She is not sorry.';
  }

  function renderCabinet() {
    const knobs = state.jungle.outlets.filter((o) => o.knob);
    const box = $('#cabinet');
    box.replaceChildren();
    const add = (cls, label, title) => {
      const el = document.createElement('div');
      el.className = `slot ${cls}`.trim();
      el.setAttribute('role', 'listitem');
      el.setAttribute('aria-label', label);
      if (title) el.title = title;
      el.textContent = cls === 'exit' ? 'EXIT' : '';
      box.appendChild(el);
    };
    knobs.forEach((o, i) => add(o.taken ? 'filled' : '', o.taken ? `Doorknob ${i + 1}, collected` : `Doorknob ${i + 1}, still on the vine`, o.taken ? 'Collected. Not an exit.' : 'Click it in the jungle to hand it over.'));
    add('exit', 'Empty slot, labelled EXIT. It stays empty.', J.DUKE.exit);
    $('#dukeCount').textContent = `${state.collected.size} / ${knobs.length} knobs · 0 exits` +
      (knobs.length ? '' : ' · a bold tangle');
    // The painted knobs cannot take focus, so this button is the keyboard way to hand one over.
    const next = $('#knobNext');
    if (next) {
      const left = knobs.filter((o) => !o.taken).length;
      next.disabled = left === 0;
      next.textContent = left ? `🤝 Hand over a doorknob (${left} left)` : '🤝 The cabinet is full';
    }
  }

  function dukeTalk(line) {
    $('#dukeLine').textContent = `“${line}”`;
  }

  // ── grow / replant ──
  function regrow() {
    state.jungle = J.makeJungle({
      seed: state.seed, wiggle: state.wiggle, stickiness: state.stickiness,
      tangle: state.tangle, palette: state.palette,
    });
    state.revealedAt = performance.now();
    state.reveal = 0;
    state.collected = new Set();
    state.drips = [];
    makeDust();
    refreshChips();
    renderCabinet();
    if (!state.tallied.has(state.seed)) {
      state.tallied.add(state.seed);
      records.count(LEDGER, 'grown');
      records.best(LEDGER, 'best', J.stats(state.jungle).cords);
    }
    setStatus(state.honest
      ? 'A fresh tangle, still gloriously sticky. Ragatha has said her one complaint.'
      : 'A fresh tangle. Now get one honest complaint out of Ragatha — the sticky strings only come out for honesty.');
  }

  function makeDust() {
    const rng = J.mulberry32(J.hashSeed(`${state.jungle.seedLabel}-dust`));
    state.dust = Array.from({ length: 44 }, () => ({
      x: rng(), y: rng(), r: 0.4 + rng() * 1.5, ph: rng() * TAU, sp: 0.3 + rng() * 1.2,
    }));
  }

  // ── planting ──
  function plantAt(x, y, angle) {
    if (!state.jungle) return;
    if (state.jungle.sprouts >= MAX_SPROUTS) {
      dukeTalk(J.DUKE.full);
      setStatus('The jungle is full. Replant it for a fresh tangle.');
      return;
    }
    J.sprout(state.jungle, { x, y, angle: angle == null ? -Math.PI / 2 + 0.3 : angle });
    records.best(LEDGER, 'best', J.stats(state.jungle).cords);
    sfx('boing');
    refreshChips();
    renderCabinet();
    setStatus('Planted. It is already reaching for an outlet.');
  }

  function hitKnob(nx, ny) {
    const min = Math.min(view.w, view.h);
    let best = null, bestD = Infinity;
    for (const o of state.jungle.outlets) {
      if (!o.knob || o.taken) continue;
      const dx = (o.x - nx) * view.w, dy = (o.y - ny) * view.h;
      const d = Math.hypot(dx, dy);
      if (d < Math.max(18, min * 0.05) && d < bestD) { best = o; bestD = d; }
    }
    return best;
  }

  function collect(outlet) {
    outlet.taken = true;
    state.collected.add(outlet.id);
    const knobs = state.jungle.outlets.filter((o) => o.knob);
    records.best(LEDGER, 'knobs', state.collected.size);
    sfx('ding');
    const r = canvas.getBoundingClientRect();
    confetti(r.left + outlet.x * r.width, r.top + outlet.y * r.height, 22, 0.6);
    dukeTalk(state.collected.size >= knobs.length ? J.DUKE.complete : pick(J.DUKE.knob));
    refreshChips();
    renderCabinet();
    setStatus(state.collected.size >= knobs.length
      ? `The cabinet is full: ${knobs.length} knobs, 0 exits. The Duke is deeply satisfied.`
      : `Handed over. The Duke adds it to cabinet B. It is still not an exit.`);
  }

  // The keyboard equivalent of clicking a knob in the canvas.
  function collectNext() {
    const next = state.jungle.outlets.filter((o) => o.knob && !o.taken)[0];
    if (next) collect(next); else sfx('honk');
  }

  // ── the twist ──
  function complain() {
    const step = J.complaintStep(state.presses);
    state.presses = step.presses;
    records.best(LEDGER, 'asked', state.presses);
    $('#honestyLine').textContent = `“${step.line}”`;
    $('#honestyLine').classList.toggle('ok', step.honest);
    paintLadder();
    say($('#ragathaPortrait'), step.line, 8000, { voice: 'ragatha' });
    if (step.honest && !state.honest) {
      state.honest = true;
      records.count(LEDGER, 'honest');
      sfx('fanfare');
      const r = stage.getBoundingClientRect();
      confetti(r.left + r.width / 2, r.top + r.height * 0.38, 110, 1.1);
      dukeTalk(J.DUKE.honest);
      $('#honestyNote').textContent = 'One complaint, out loud. The sap went gold. She is not sorry.';
      const btn = $('#complain');
      btn.textContent = '😌 Ask her to say it again';
      btn.classList.add('done');
      setStatus('Ragatha said one honest complaint out loud. The jungle is gloriously sticky.');
      refreshChips();
    } else if (step.honest) {
      sfx('ding');
      setStatus('She has nothing left to complain about. That is somehow worse.');
    } else {
      sfx('honk');
      dukeTalk(J.DUKE.waiting);
      setStatus('That was not a complaint. That was a compliment in a cardigan.');
    }
  }

  // ── canvas sizing and painting ──
  function resizeCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || stage.clientWidth;
    const h = canvas.clientHeight || stage.clientHeight;
    if (!w || !h) return;
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    view.w = w; view.h = h;
  }

  function rounded(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function strokePoints(pts, dx, dy) {
    if (!pts.length) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x * view.w + dx, pts[0].y * view.h + dy);
    for (let i = 1; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      ctx.quadraticCurveTo(a.x * view.w + dx, a.y * view.h + dy, ((a.x + b.x) / 2) * view.w + dx, ((a.y + b.y) / 2) * view.h + dy);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last.x * view.w + dx, last.y * view.h + dy);
    ctx.stroke();
  }

  function drawBackground(t) {
    const w = view.w, h = view.h;
    const g = ctx.createLinearGradient(0, 0, 0, h);
    if (state.honest) {
      g.addColorStop(0, '#1d2d1b'); g.addColorStop(0.55, '#14231a'); g.addColorStop(1, '#0a120c');
    } else {
      g.addColorStop(0, '#111d2b'); g.addColorStop(0.55, '#0e1a1c'); g.addColorStop(1, '#080f0c');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    const glow = ctx.createRadialGradient(w * 0.78, h * 0.16, 0, w * 0.78, h * 0.16, Math.min(w, h) * 0.6);
    glow.addColorStop(0, state.honest ? 'rgba(255,211,77,.22)' : 'rgba(143,224,176,.12)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    const soil = ctx.createLinearGradient(0, h * 0.86, 0, h);
    soil.addColorStop(0, 'rgba(0,0,0,0)');
    soil.addColorStop(1, 'rgba(0,0,0,.55)');
    ctx.fillStyle = soil;
    ctx.fillRect(0, h * 0.84, w, h * 0.16);

    for (const m of state.dust) {
      const x = m.x * w + Math.sin(t / 2600 * m.sp + m.ph) * 9;
      const y = m.y * h + Math.cos(t / 3300 * m.sp + m.ph) * 7;
      ctx.beginPath();
      ctx.arc(x, y, m.r, 0, TAU);
      ctx.fillStyle = `rgba(255,247,214,${0.09 + 0.09 * Math.sin(t / 720 + m.ph)})`;
      ctx.fill();
    }
  }

  function drawGoo(t) {
    const min = Math.min(view.w, view.h);
    const links = J.goo(state.jungle);
    for (const link of links) {
      const a = state.jungle.outlets[link.a], b = state.jungle.outlets[link.b];
      if (!a || !b) continue;
      const x1 = a.x * view.w, y1 = a.y * view.h, x2 = b.x * view.w, y2 = b.y * view.h;
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 + link.sag * min;
      const wob = calm() ? 0 : Math.sin(t / 850 + link.phase) * min * 0.008;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(mx, my + wob, x2, y2);
      ctx.strokeStyle = 'rgba(255,211,77,.20)';
      ctx.lineWidth = Math.max(2, min * 0.013);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(mx, my + wob, x2, y2);
      ctx.strokeStyle = 'rgba(255,236,166,.9)';
      ctx.lineWidth = Math.max(1, min * 0.0035);
      ctx.stroke();
    }
  }

  function drawCords() {
    const pal = J.paletteOf(state.jungle.palette);
    const min = Math.min(view.w, view.h);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const cord of state.jungle.cords) {
      const count = Math.max(2, Math.round(cord.pts.length * state.reveal));
      const pts = cord.pts.slice(0, count);
      if (pts.length < 2) continue;
      const width = Math.max(2.2, cord.width * min * (cord.depth ? 0.78 : 1));
      ctx.globalAlpha = state.honest ? 1 : 0.92;
      ctx.strokeStyle = 'rgba(0,0,0,.45)';
      ctx.lineWidth = width + 2.5;
      strokePoints(pts, 2, 3);
      ctx.strokeStyle = pal.cord[cord.branch % pal.cord.length];
      ctx.lineWidth = width;
      strokePoints(pts, 0, 0);
      ctx.strokeStyle = 'rgba(255,255,255,.20)';
      ctx.lineWidth = Math.max(1, width * 0.3);
      strokePoints(pts, 0, -width * 0.26);
      // little sheath ticks, so the cords read as cable and not vines
      ctx.strokeStyle = 'rgba(8,15,12,.4)';
      ctx.lineWidth = Math.max(1, width * 0.16);
      for (let i = 4; i < pts.length - 2; i += 6) {
        const p = pts[i];
        const dx = Math.cos(cord.angles[i] + Math.PI / 2) * width * 0.55;
        const dy = Math.sin(cord.angles[i] + Math.PI / 2) * width * 0.55;
        ctx.beginPath();
        ctx.moveTo(p.x * view.w - dx, p.y * view.h - dy);
        ctx.lineTo(p.x * view.w + dx, p.y * view.h + dy);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawSap(t) {
    const pal = J.paletteOf(state.jungle.palette);
    const min = Math.min(view.w, view.h);
    for (const bead of state.jungle.sap) {
      const x = bead.x * view.w, y = bead.y * view.h;
      const pulse = calm() ? 1 : 1 + Math.sin(t / 640 + bead.phase) * 0.09;
      const r = Math.max(1.6, bead.r * min * pulse);
      const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.15, x, y, r);
      g.addColorStop(0, '#fffbe0');
      g.addColorStop(0.45, state.honest ? '#ffd34d' : pal.sap);
      g.addColorStop(1, state.honest ? 'rgba(196,132,20,.9)' : 'rgba(90,120,70,.9)');
      ctx.save();
      if (state.honest) { ctx.shadowColor = 'rgba(255,211,77,.8)'; ctx.shadowBlur = 12; }
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.restore();
      ctx.beginPath();
      ctx.arc(x - r * 0.32, y - r * 0.36, r * 0.24, 0, TAU);
      ctx.fillStyle = 'rgba(255,255,255,.8)';
      ctx.fill();
    }
  }

  function drawOutlets(t) {
    const min = Math.min(view.w, view.h);
    const s = Math.min(38, Math.max(20, min * 0.052));
    for (const o of state.jungle.outlets) {
      const x = o.x * view.w, y = o.y * view.h;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(o.angle + Math.PI / 2);
      ctx.fillStyle = 'rgba(0,0,0,.42)';
      rounded(-s * 0.5 + 2, -s * 0.62 + 3, s, s * 1.24, s * 0.24);
      ctx.fill();
      const g = ctx.createLinearGradient(-s * 0.5, 0, s * 0.5, 0);
      if (state.honest) { g.addColorStop(0, '#f8e6ae'); g.addColorStop(1, '#d9a441'); }
      else { g.addColorStop(0, '#d3cbb6'); g.addColorStop(1, '#948c79'); }
      ctx.fillStyle = g;
      rounded(-s * 0.5, -s * 0.62, s, s * 1.24, s * 0.24);
      ctx.fill();
      ctx.lineWidth = Math.max(1.5, s * 0.08);
      ctx.strokeStyle = '#151024';
      ctx.stroke();
      // two sockets, both suspicious
      ctx.fillStyle = '#2b2233';
      rounded(-s * 0.23, -s * 0.34, s * 0.14, s * 0.38, s * 0.05);
      ctx.fill();
      rounded(s * 0.09, -s * 0.34, s * 0.14, s * 0.38, s * 0.05);
      ctx.fill();
      // eyes above the plate, tracking the cursor (one outlet in five is asleep)
      const lookX = Math.max(-1.6, Math.min(1.6, (pointer.x * view.w - x) / min * 26));
      const lookY = Math.max(-1.3, Math.min(1.3, (pointer.y * view.h - y) / min * 26));
      const asleep = o.id % 5 === 0;
      for (const side of [-1, 1]) {
        const ex = side * s * 0.32, ey = -s * 0.8;
        if (asleep) {
          ctx.strokeStyle = '#151024';
          ctx.lineWidth = Math.max(1.2, s * 0.06);
          ctx.beginPath();
          ctx.moveTo(ex - s * 0.09, ey);
          ctx.lineTo(ex + s * 0.09, ey);
          ctx.stroke();
          continue;
        }
        ctx.beginPath();
        ctx.arc(ex, ey, s * 0.1, 0, TAU);
        ctx.fillStyle = '#fff7d6';
        ctx.fill();
        ctx.lineWidth = Math.max(1, s * 0.035);
        ctx.strokeStyle = '#151024';
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(ex + lookX, ey + lookY, s * 0.042, 0, TAU);
        ctx.fillStyle = '#151024';
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawKnobs(t) {
    const min = Math.min(view.w, view.h);
    for (const o of state.jungle.outlets) {
      if (!o.knob || o.taken) continue;
      const x = o.x * view.w, y = o.y * view.h;
      const R = Math.max(6, min * 0.026);
      const pulse = calm() ? 0.5 : 0.5 + 0.5 * Math.sin(t / 470 + o.id);
      if (state.reveal > 0.9) {
        ctx.beginPath();
        ctx.arc(x, y, R * (1.6 + pulse * 0.22), 0, TAU);
        ctx.strokeStyle = `rgba(255,211,77,${0.12 + pulse * 0.22})`;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.fillStyle = '#6f5019';
      ctx.fillRect(x - R * 0.18, y + R * 0.6, R * 0.36, R * 0.8);
      const g = ctx.createRadialGradient(x - R * 0.3, y - R * 0.35, R * 0.2, x, y, R);
      g.addColorStop(0, '#ffeeb4');
      g.addColorStop(0.55, '#d9a441');
      g.addColorStop(1, '#7c5a1e');
      ctx.beginPath();
      ctx.arc(x, y, R, 0, TAU);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = '#151024';
      ctx.lineWidth = Math.max(1.5, R * 0.14);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x - R * 0.3, y - R * 0.34, R * 0.22, 0, TAU);
      ctx.fillStyle = 'rgba(255,255,255,.78)';
      ctx.fill();
    }
  }

  function drawDrips() {
    const pal = J.paletteOf(state.jungle.palette);
    for (const d of state.drips) {
      const x = d.x * view.w, y = d.y * view.h, r = Math.max(1.6, d.r * Math.min(view.w, view.h));
      ctx.beginPath();
      ctx.ellipse(x, y, r * 0.8, r * 1.35, 0, 0, TAU);
      ctx.fillStyle = state.honest ? 'rgba(255,211,77,.85)' : pal.cord[0];
      ctx.globalAlpha = Math.max(0, 1 - d.life / 190);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  function draw(t) {
    drawBackground(t);
    if (state.honest) drawGoo(t);
    drawCords();
    drawSap(t);
    drawOutlets(t);
    drawKnobs(t);
    drawDrips();
  }

  function tickDrips(now) {
    if (now - state.lastDrip > 650) {
      state.lastDrip = now;
      const sap = state.jungle.sap;
      if (sap.length) {
        const from = sap[Math.floor(Math.random() * sap.length)];
        state.drips.push({ x: from.x, y: from.y, vy: 0.0005, r: from.r * 0.85, life: 0 });
      }
    }
    for (const d of state.drips) { d.vy += 0.000025; d.y += d.vy; d.life++; }
    state.drips = state.drips.filter((d) => d.life < 200 && d.y < 1.08);
  }

  // ── Bubble, who is the star ──
  const bubbleEl = $('#bubble');
  function driftBubble(t) {
    const w = stage.clientWidth, h = stage.clientHeight;
    let x, y;
    if (calm()) { x = w * 0.8; y = h * 0.32; }
    else {
      x = w * (0.5 + 0.3 * Math.cos(t / 5200 + 1.1));
      y = h * (0.36 + 0.26 * Math.sin(t / 4100));
    }
    bubbleEl.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
  }

  bubbleEl.addEventListener('click', (e) => {
    e.stopPropagation();
    sfx('pop');
    if (!calm()) {
      bubbleEl.classList.remove('pop');
      void bubbleEl.offsetWidth;
      bubbleEl.classList.add('pop');
    }
    say(bubbleEl, pick(J.BUBBLE_LINES), 3600, { voice: 'bubble' });
    const r = stage.getBoundingClientRect();
    const br = bubbleEl.getBoundingClientRect();
    confetti(br.left + br.width / 2, br.top + br.height / 2, 18, 0.5);
    // Bubble leaves a splat of sap wherever it has been, because of course it does
    state.jungle.sap.push({
      x: Math.max(0.02, Math.min(0.98, (br.left + br.width / 2 - r.left) / r.width)),
      y: Math.max(0.02, Math.min(0.98, (br.top + br.height / 2 - r.top) / r.height)),
      r: 0.024, phase: Math.random() * TAU,
    });
    if (state.jungle.sap.length > MAX_SAP) state.jungle.sap.splice(0, state.jungle.sap.length - MAX_SAP);
    refreshChips();
    setStatus('Bubble tasted the jungle and left some of itself behind. It is very proud.');
  });
  if (T.clickable) T.clickable(bubbleEl, 'Bubble');

  // ── interactions ──
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    pointer.x = (e.clientX - r.left) / r.width;
    pointer.y = (e.clientY - r.top) / r.height;
  });
  canvas.addEventListener('pointerleave', () => { pointer.x = 0.5; pointer.y = 0.5; });

  canvas.addEventListener('click', (e) => {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const nx = (e.clientX - r.left) / r.width, ny = (e.clientY - r.top) / r.height;
    const knob = hitKnob(nx, ny);
    if (knob) { collect(knob); return; }
    plantAt(nx, ny);
  });

  $('#plant').addEventListener('click', () => {
    plantAt(0.18 + Math.random() * 0.64, 0.42 + Math.random() * 0.4, -Math.PI / 2 + (Math.random() - 0.5) * 0.8);
  });
  $('#newTangle').addEventListener('click', () => {
    state.seed = (Math.random() * 4294967296) >>> 0;
    regrow();
    sfx('ding');
  });
  $('#replant').addEventListener('click', () => { regrow(); sfx('pop'); });
  $('#complain').addEventListener('click', complain);
  $('#knobNext').addEventListener('click', collectNext);

  const sliders = [['#wiggle', 'wiggle', 100], ['#stickiness', 'stickiness', 100], ['#tangle', 'tangle', 1]];
  for (const [sel, key, scale] of sliders) {
    $(sel).addEventListener('input', (e) => {
      state[key] = Number(e.target.value) / scale;
      regrow();
    });
  }

  $('#save').addEventListener('click', () => {
    if (!canvas.width || !canvas.height) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const out = document.createElement('canvas');
    out.width = canvas.width;
    out.height = canvas.height + Math.round(76 * dpr);
    const g = out.getContext('2d');
    g.fillStyle = '#080f0c';
    g.fillRect(0, 0, out.width, out.height);
    g.drawImage(canvas, 0, 0);
    const st = J.stats(state.jungle);
    g.fillStyle = '#fff7d6';
    g.font = `${Math.round(24 * dpr)}px Rye, Georgia, serif`;
    g.fillText('Cable Jungle', 26 * dpr, canvas.height + 32 * dpr);
    g.fillStyle = '#ffd34d';
    g.font = `${Math.round(14 * dpr)}px Fredoka, system-ui, sans-serif`;
    g.fillText(`seed ${state.jungle.seedLabel} · ${st.cords} cords · ${st.knobs} doorknobs · 0 exits · ${state.honest ? 'gloriously sticky' : 'not yet gloriously sticky'}`,
      26 * dpr, canvas.height + 58 * dpr);
    const a = document.createElement('a');
    a.download = `cable-jungle-${state.jungle.seedLabel}.png`;
    a.href = out.toDataURL('image/png');
    a.click();
    sfx('ding');
    setStatus(`Saved cable-jungle-${state.jungle.seedLabel}.png. The Duke has filed a copy in a cabinet.`);
  });

  // ── go ──
  resizeCanvas();
  addEventListener('resize', resizeCanvas);
  applyHonestLook();
  paintLadder();
  regrow();
  dukeTalk(J.DUKE.greet);

  function frame(now) {
    requestAnimationFrame(frame);
    if (canvas.clientWidth !== view.w || canvas.clientHeight !== view.h) resizeCanvas();
    const still = calm();
    const t = still ? 0 : now;
    state.reveal = still ? 1 : Math.min(1, (now - state.revealedAt) / 1500);
    draw(t);
    driftBubble(t);
    if (!still) tickDrips(now);
  }
  requestAnimationFrame(frame);

  // A quiet hello once the page has settled.
  setTimeout(() => {
    if (!state.honest) setStatus('Click the dark to plant a cord. When you are ready, let Ragatha complain.');
  }, 900);
})();
