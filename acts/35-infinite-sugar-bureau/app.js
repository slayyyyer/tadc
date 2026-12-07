/* 🍬 Return of the Infinite Sugar Bureau: the page. model.js runs the adventure; this file prints it on the
 * adding-machine tape, dresses the stage for each room, gives the cast speech bubbles and voices, and signs the
 * trophy ledger when a Return is filed. All dialogue lives in model.js and is original to this fan project. */
(function () {
  'use strict';
  const T = window.TADC;
  const Bureau = window.SugarBureau;
  const { CAST, say, sfx, confetti } = T;
  const $ = (s) => document.querySelector(s);
  const LEDGER = 'tadc-sugarbureau-v1';

  // ═══ the cast ═══
  // The Oracle: the same gumball prophet who dealt hints at the Toaster Showdown (act 09).
  const ORACLE_SVG = `
<svg viewBox="0 0 130 202" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <defs>
    <radialGradient id="sbGlass" cx=".33" cy=".28"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset=".45" stop-color="#d7ecff" stop-opacity=".22"/><stop offset="1" stop-color="#8fb8e8" stop-opacity=".45"/></radialGradient>
    <clipPath id="sbClip"><circle cx="65" cy="74" r="44"/></clipPath>
  </defs>
  <circle cx="65" cy="74" r="46" fill="#2a2148"/>
  <g clip-path="url(#sbClip)" stroke="#1b1b2f" stroke-width="1.5">
    <circle cx="30" cy="104" r="9" fill="#e3243b"/><circle cx="48" cy="110" r="9" fill="#ffd34d"/><circle cx="66" cy="112" r="9" fill="#2f5bd8"/>
    <circle cx="84" cy="110" r="9" fill="#5fd38d"/><circle cx="101" cy="104" r="9" fill="#ff7eb6"/><circle cx="38" cy="90" r="9" fill="#b07cff"/>
    <circle cx="56" cy="95" r="9" fill="#e3243b"/><circle cx="75" cy="95" r="9" fill="#ffd34d"/><circle cx="93" cy="90" r="9" fill="#2f5bd8"/>
    <circle cx="25" cy="85" r="9" fill="#5fd38d"/><circle cx="106" cy="86" r="9" fill="#e3243b"/><circle cx="47" cy="79" r="8" fill="#ff7eb6"/>
    <circle cx="84" cy="80" r="8" fill="#b07cff"/><circle cx="66" cy="81" r="8" fill="#5fd38d"/>
  </g>
  <ellipse cx="50" cy="58" rx="11" ry="12" fill="#fff" stroke="#1b1b2f" stroke-width="3"/>
  <ellipse cx="80" cy="58" rx="11" ry="12" fill="#fff" stroke="#1b1b2f" stroke-width="3"/>
  <circle cx="50" cy="61" r="4.5" fill="#5c3a99"/>
  <circle cx="80" cy="61" r="4.5" fill="#5c3a99"/>
  <path d="M38 57 Q50 42 62 57 Z" fill="#b07cff" stroke="#1b1b2f" stroke-width="2.5" stroke-linejoin="round"/>
  <path d="M68 57 Q80 42 92 57 Z" fill="#b07cff" stroke="#1b1b2f" stroke-width="2.5" stroke-linejoin="round"/>
  <circle cx="65" cy="74" r="46" fill="url(#sbGlass)" stroke="#1b1b2f" stroke-width="5"/>
  <ellipse cx="44" cy="46" rx="10" ry="5" fill="#fff" opacity=".8" transform="rotate(-35 44 46)"/>
  <path d="M38 33 Q65 -2 92 33 Q65 24 38 33 Z" fill="#7a3fd1" stroke="#1b1b2f" stroke-width="4" stroke-linejoin="round"/>
  <path d="M65 4 l3 6 l7 1 l-5 5 l1 7 l-6 -3 l-6 3 l1 -7 l-5 -5 l7 -1 Z" fill="#ffd34d" stroke="#1b1b2f" stroke-width="2" stroke-linejoin="round"/>
  <rect x="43" y="117" width="44" height="12" rx="3" fill="#ffd34d" stroke="#1b1b2f" stroke-width="4"/>
  <path d="M30 128 H100 L110 194 H20 Z" fill="#e3243b" stroke="#1b1b2f" stroke-width="5" stroke-linejoin="round"/>
  <rect x="35" y="136" width="60" height="16" rx="4" fill="#fff7d6" stroke="#1b1b2f" stroke-width="2.5"/>
  <text x="65" y="148" font-size="10" text-anchor="middle" font-family="Rye, serif" fill="#1b1b2f">THE ORACLE</text>
  <circle cx="65" cy="168" r="9" fill="#ccd5e4" stroke="#1b1b2f" stroke-width="3"/>
  <path d="M65 168 L78 162" stroke="#1b1b2f" stroke-width="4" stroke-linecap="round"/>
  <circle cx="79" cy="161" r="3.5" fill="#ffd34d" stroke="#1b1b2f" stroke-width="2"/>
  <rect x="48" y="181" width="34" height="9" rx="2" fill="#1b1b2f"/>
</svg>`;

  const actors = { ragatha: $('#ragatha'), oracle: $('#oracle'), kinger: $('#kinger'), caine: $('#caine') };
  actors.ragatha.innerHTML = CAST.ragatha;
  actors.kinger.innerHTML = CAST.kinger;
  actors.caine.innerHTML = CAST.caine;
  actors.oracle.innerHTML = ORACLE_SVG;
  // Clicking someone runs the command a player would type, so it shows up on the tape too.
  const CLICK = { ragatha: 'examine me', oracle: 'talk to the oracle', kinger: 'talk to kinger', caine: 'talk to caine' };
  const LABEL = { ragatha: 'Ragatha (you): look at yourself', oracle: 'Talk to The Oracle', kinger: 'Talk to Kinger', caine: 'Talk to Caine' };
  for (const [who, el] of Object.entries(actors)) {
    T.clickable(el, LABEL[who]);
    el.addEventListener('click', () => command(CLICK[who], { fromClick: true }));
  }

  // ═══ the sets ═══
  const cab = (letters) => `<div class="cab">${letters.map((l) => `<div class="drawer${l === 'R' ? ' r' : ''}">${l}${l === 'R' ? '<span class="sheet"></span>' : ''}</div>`).join('')}</div>`;
  $('#props').innerHTML = `
    <div data-room="lobby" class="banner">THE INFINITE SUGAR BUREAU · WE'RE BACK!</div>
    <div data-room="lobby" class="serving">NOW SERVING<b>∞</b></div>
    <div data-room="lobby" class="spool"></div>
    <div data-room="lobby" class="exitpaint">EXIT</div>
    <div data-room="lobby" class="wetfloor">WET FLOOR</div>
    <div data-room="lobby" class="fountain"><div class="jet"></div><div class="bowl"><i></i><i></i><i></i></div></div>
    <div data-room="lobby" class="pedestal"></div>
    <div data-room="records" class="cabinets">${cab(['A', 'B', 'C', 'G'])}${cab(['J', 'K', 'P', 'R'])}${cab(['T', 'W', 'X', 'Z'])}</div>
    <div data-room="breakroom" class="poster">HANG IN THERE<br><small>(YOU ARE STUCK)</small></div>
    <div data-room="breakroom" class="hook"><span class="mug"></span></div>
    <div data-room="breakroom" class="fridge"></div>
    <div data-room="breakroom" class="kettle"><span>COCOA<br><small>(DEDUCTIBLE)</small></span><i class="steam"></i></div>
    <div data-room="cubicles" class="cubewall l"></div>
    <div data-room="cubicles" class="cubewall r"></div>
    <div data-room="cubicles" class="notes"><span>queen?</span><span>queen?</span><span>the fort??</span></div>
    <div data-room="cubicles" class="equations">∑ sugar = ∞ − 3 &nbsp; ∞+1 = ∞ &nbsp; π·r² of pie &nbsp; √queen?</div>
    <div data-room="cubicles" class="desk"><span class="pen"></span><span class="stapler"></span><span class="stapler"></span></div>
    <div data-room="window" class="awning"></div>
    <div data-room="window" class="servwin"><div class="glass"></div><div class="nowserving">NOW SERVING <b>∞</b></div><div class="slot">RETURNS</div></div>`;

  // ═══ sound: the shared effects, plus two tiny synths for genius arriving and leaving ═══
  let ac = null;
  function audio() {
    const ua = navigator.userActivation;
    if (ua && !ua.hasBeenActive) return null; // no audio before the first click or key
    try {
      if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)(); // cast.js routes this through Quiet Mode
      if (ac.state !== 'running') ac.resume().catch(() => {});
      return ac;
    } catch (e) { return null; }
  }
  function chime(notes, step, type, vol) {
    const ctx = audio();
    if (!ctx) return;
    const t0 = ctx.currentTime + 0.02;
    notes.forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = t0 + i * step;
      o.type = type; o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + step * 2.4);
      o.connect(g); g.connect(ctx.destination);
      o.start(t); o.stop(t + step * 2.6);
    });
  }
  const SOUNDS = {
    award: () => sfx('ding'),
    pop: () => sfx('pop'),
    rip: () => sfx('glitch'),
    melt: () => sfx('boing'),
    pour: () => sfx('boing'),
    stuck: () => sfx('honk'),
    offended: () => sfx('honk'),
    hug: () => sfx('pop'),
    oracle: () => { sfx('tick'); setTimeout(() => sfx('pop'), 180); },
    stitch: () => [0, 110, 220, 330].forEach((ms) => setTimeout(() => sfx('tick'), ms)),
    scribble: () => [0, 70, 140, 210, 280].forEach((ms) => setTimeout(() => sfx('tick'), ms)),
    brilliant: () => chime([523, 659, 784, 988, 1175, 1568], 0.07, 'sine', 0.09),
    dull: () => chime([784, 622, 494, 392], 0.09, 'triangle', 0.08),
    filed: () => sfx('fanfare'),
  };

  // ═══ the tape ═══
  const log = $('#log');
  const cmd = $('#cmd');
  const form = $('#inputRow');
  function print(text, cls) {
    const p = document.createElement('p');
    if (cls) p.className = cls;
    p.textContent = text;
    log.appendChild(p);
  }
  function onScreen(el) {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.top >= 0 && r.bottom <= innerHeight;
  }
  const escapeHtml = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  // A line like "KINGER: ..." or "CAINE (over the PA): ..." becomes a bubble on whoever said it.
  const SPEAKER = { ragatha: 'ragatha', kinger: 'kinger', bright: 'kinger', caine: 'caine', oracle: 'oracle', pa: 'caine' };
  function bubble(line, status) {
    const who = SPEAKER[line.cls];
    if (!who) return;
    const m = /^([A-Z][A-Z ]+?)(?: \([^)]*\))?: (.+)$/s.exec(line.text);
    if (!m) return;
    const words = m[2];
    const ms = Math.max(2600, Math.min(6500, words.length * 45));
    const present = who === 'ragatha' || status.people.includes(who);
    // A bubble only helps if its speaker is on screen; on a phone the stage scrolls away while you type,
    // and a bubble clamped to the viewport would just cover the tape. Off screen, the voice is enough.
    if (!present || !onScreen(actors[who])) {
      const voice = who === 'oracle' ? null : (line.cls === 'pa' ? 'caine' : who);
      if (voice && T.babble) { try { T.babble(voice, words, ms); } catch (e) { /* voice is optional */ } }
      return;
    }
    const opts = {};
    if (who === 'oracle') { opts.className = 'oracle'; opts.voice = false; }
    else if (line.cls === 'bright') opts.className = 'bright';
    else if (who === 'caine') opts.className = 'caine';
    say(actors[who], escapeHtml(words), ms, opts);
  }

  // ═══ the stage, the form card and the meters ═══
  const stage = $('#stage');
  const checklist = $('#checklist');
  function paint(status) {
    stage.dataset.room = status.room;
    $('#roomName').textContent = status.roomName;
    for (const who of ['oracle', 'kinger', 'caine']) {
      const gone = !status.people.includes(who);
      // someone who just left the stage takes their speech bubble with them (cast.js removes it when its timer ends)
      if (gone && !actors[who].hidden && actors[who]._speech) actors[who]._speech.classList.remove('show');
      actors[who].hidden = gone;
    }
    const genius = status.brilliance > 0;
    stage.classList.toggle('genius', genius);
    stage.classList.toggle('was-genius', status.everBrilliant);
    stage.classList.toggle('drawer-open', status.drawerOpen);
    stage.classList.toggle('form-taken', status.formTaken);
    stage.classList.toggle('mug-taken', status.mugTaken);
    stage.classList.toggle('pen-taken', status.penTaken);
    actors.kinger.classList.toggle('brilliant', genius);
    actors.kinger.dataset.voice = 'kinger';
    actors.kinger.title = genius ? 'Kinger, alarmingly brilliant' : 'Kinger';

    checklist.innerHTML = '';
    status.checklist.forEach((item) => {
      const li = document.createElement('li');
      li.textContent = item.label;
      if (item.done) li.className = 'done';
      li.setAttribute('aria-label', `${item.label}: ${item.done ? 'done' : 'not yet'}`);
      checklist.appendChild(li);
    });
    $('.formcard').classList.toggle('approved', status.done);

    $('#score').textContent = status.score;
    $('#moves').textContent = status.moves;
    $('#grievances').textContent = status.misnamed;
    $('#brainBar').style.width = (genius ? Math.round((status.brilliance / status.brillianceMax) * 100) : 0) + '%';
    $('#brain').textContent = genius
      ? `ALARMINGLY BRILLIANT · ${status.brilliance} move${status.brilliance === 1 ? '' : 's'} left`
      : status.everBrilliant ? 'back to normal (mostly)' : 'his usual self';
    $('#brainPill').classList.toggle('on', genius);

    const exits = Bureau.ROOMS[status.room].exits;
    chips.querySelectorAll('.chip.dir').forEach((b) => { b.disabled = !exits[b.dataset.dir]; });
  }
  function pop(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }

  // ═══ running a command ═══
  let state = null;
  const fine = window.matchMedia ? matchMedia('(pointer: fine)').matches : true;
  function show(out) {
    const status = Bureau.status(state);
    paint(status);
    for (const e of out.events) if (e.type === 'restart') log.innerHTML = '';
    for (const line of out.lines) print(line.text, line.cls);
    // only the last line from each speaker gets a bubble, so a long reply doesn't flicker
    const last = new Map();
    for (const line of out.lines) if (SPEAKER[line.cls]) last.set(SPEAKER[line.cls] + (line.cls === 'pa' ? ':pa' : ''), line);
    for (const line of last.values()) bubble(line, status);
    for (const e of out.events) react(e);
    log.scrollTop = log.scrollHeight;
  }
  function react(e) {
    if (SOUNDS[e.type]) { try { SOUNDS[e.type](); } catch (err) { /* sound is a garnish */ } }
    if (e.type === 'offended') pop(actors.oracle, 'shake');
    if (e.type === 'brilliant' || e.type === 'hug') pop(actors.kinger, 'hop');
    if (e.type === 'melt' || e.type === 'stuck') pop(stage, 'thump');
    if (e.type === 'filed') {
      try {
        T.records.count(LEDGER, 'filed');
        T.records.best(LEDGER, 'best', e.moves, 'min');
        T.records.best(LEDGER, 'top', e.score, 'max');
        if (e.polite) T.records.count(LEDGER, 'polite');
      } catch (err) { /* storage blocked: the Return still counts in spirit */ }
      const r = stage.getBoundingClientRect();
      confetti(r.left + r.width / 2, r.top + r.height * 0.3, 160, 1.3);
    }
  }
  function command(text, opts = {}) {
    if (!text.trim()) return;
    print('> ' + text.trim(), 'cmd');
    show(Bureau.handle(state, text));
    if (!opts.fromClick && fine) cmd.focus();
  }

  // input with a little history (up/down), like any good adding machine
  const history = [];
  let hIdx = 0;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = cmd.value;
    if (v.trim()) { history.push(v); hIdx = history.length; }
    cmd.value = '';
    command(v);
  });
  cmd.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp' && hIdx > 0) { cmd.value = history[--hIdx]; e.preventDefault(); }
    else if (e.key === 'ArrowDown') {
      if (hIdx < history.length - 1) cmd.value = history[++hIdx];
      else { hIdx = history.length; cmd.value = ''; }
      e.preventDefault();
    }
  });
  log.addEventListener('click', () => { if (fine && !getSelection().toString()) cmd.focus(); });

  const chips = $('#chips');
  [['LOOK', 'look'], ['INVENTORY', 'inventory'], ['NORTH', 'north', 'n'], ['SOUTH', 'south', 's'], ['EAST', 'east', 'e'], ['WEST', 'west', 'w'],
    ['HINT', 'hint'], ['HELP', 'help']].forEach(([label, text, dir]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip' + (dir ? ' dir' : '');
    b.textContent = label;
    if (dir) b.dataset.dir = dir;
    b.addEventListener('click', () => command(text, { fromClick: !fine }));
    chips.appendChild(b);
  });

  // ═══ open the Bureau ═══
  const opening = Bureau.start();
  state = opening.state;
  show(opening);
  if (fine) cmd.focus({ preventScroll: true });
})();
