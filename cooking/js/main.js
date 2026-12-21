/* Moonpot Kitchens — app flow: menus, character creator, lobby, input, game loop, networking glue. */
'use strict';
(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const canvas = $('#game'), ctx = canvas.getContext('2d');
  let VW = 1280; const VH = 720; // the view is 720 tall; on wide screens (phones) it gets wider instead of leaving black bars
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const ALL = /[?&]all\b/.test(location.search);

  /* ---------------- save data ---------------- */
  let prog = Object.assign({ stars: {}, areas: {}, cos: [] }, store.get('moonpot-prog', {}));
  const saveProg = () => store.set('moonpot-prog', prog);
  function mergeProg(p) {
    for (const k in p.stars || {}) prog.stars[k] = Math.max(prog.stars[k] || 0, p.stars[k]);
    for (const a in p.areas || {}) prog.areas[a] = Object.assign(prog.areas[a] || {}, p.areas[a]);
    (p.cos || []).forEach(c => { if (!prog.cos.includes(c)) prog.cos.push(c); });
    saveProg();
  }
  const chars = [Object.assign({}, DEFAULT_CHAR, store.get('moonpot-char', {})),
    Object.assign({}, DEFAULT_CHAR, { species: 'bunny', body: '#f5f0ea', acc: '#f7b6c8', apron: '#5b8ee6', hat: 'bow', eyes: 'happy' }, store.get('moonpot-char2', {}))];

  /* ---------------- screens ---------------- */
  function show(id) { $$('.screen').forEach(s => s.classList.toggle('show', s.id === id)); App.screen = id; document.body.classList.toggle('ingame', !id); document.body.dataset.screen = id || ''; if (App.unzoom) App.unzoom(); }
  function applyLang() {
    $$('[data-t]').forEach(e => e.textContent = t(e.dataset.t));
    $$('[data-ph]').forEach(e => e.placeholder = t(e.dataset.ph));
    $('#langBtn').textContent = Lang.cur === 'en' ? '中文' : 'English';
    document.title = t('title');
    if (App.applyDevice) App.applyDevice();
    if (App.screen === 'creator') buildCreator();
    if (App.screen === 'lobby') renderLobby();
    if (App.screen === 'howScreen') Tut.renderHow();
  }
  let toastT = 0;
  function toast(s, ms) { const e = $('#toast'); e.textContent = s; e.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('show'), ms || 2600); }

  /* ---------------- app state ---------------- */
  const App = {
    screen: 'title', net: 'none', game: 'coop', scene: null, players: [], me: [0], roster: [],
    worlds: [], E: null, M: null, R: null, banner: null, evq: [], paused: false, mySlot: 0,
  };
  window.App = App;
  // 3D drawing (falls back to the old 2D drawing when WebGL is missing, or with ?flat)
  G3.init(); document.body.classList.toggle('g3', G3.ok);

  /* ---------------- sound ---------------- */
  const Sfx = (() => {
    let ac = null;
    const ensure = () => { if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } if (ac && ac.state === 'suspended') ac.resume(); return ac; };
    function tone(freq, dur, type, vol, slide, delay) {
      const a = ensure(); if (!a) return; const t0 = a.currentTime + (delay || 0);
      const o = a.createOscillator(), g = a.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol || 0.12, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(a.destination); o.start(t0); o.stop(t0 + dur + 0.02);
    }
    const S = {
      pick: () => tone(660, 0.08, 'triangle', 0.08, 880), drop: () => tone(440, 0.08, 'triangle', 0.08, 330), plop: () => tone(300, 0.12, 'sine', 0.12, 160),
      chop: () => tone(900 + Math.random() * 200, 0.04, 'square', 0.03), chopped: () => tone(1200, 0.08, 'triangle', 0.07),
      serve: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.15, 'triangle', 0.1, null, i * 0.07)),
      wrong: () => tone(180, 0.25, 'sawtooth', 0.06, 120), order: () => { tone(1318, 0.18, 'sine', 0.07); tone(1760, 0.25, 'sine', 0.05, null, 0.08); },
      cooked: () => tone(1046, 0.2, 'sine', 0.08), fire: () => tone(120, 0.5, 'sawtooth', 0.08, 60), out: () => tone(500, 0.2, 'sine', 0.06, 900),
      miss: () => tone(300, 0.3, 'triangle', 0.08, 150), trash: () => tone(200, 0.12, 'square', 0.05, 90), washed: () => tone(1500, 0.08, 'sine', 0.05, 2000),
      reward: () => [659, 784, 988, 1318].forEach((f, i) => tone(f, 0.2, 'sine', 0.09, null, i * 0.09)), right: () => tone(880, 0.15, 'sine', 0.09, 1320),
      fail: () => [400, 300, 220].forEach((f, i) => tone(f, 0.18, 'triangle', 0.08, null, i * 0.1)), note: k => tone([523, 587, 659, 784, 880, 988][k % 6], 0.3, 'sine', 0.1),
      gate: () => [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.25, 'triangle', 0.08, null, i * 0.08)), tele: () => tone(400, 0.2, 'sine', 0.06, 1600),
      bonk: () => tone(150, 0.2, 'square', 0.07, 80), gust: () => tone(200, 0.6, 'sawtooth', 0.025, 500), bridge: () => tone(250, 0.15, 'triangle', 0.05),
      end: () => [784, 659, 523, 659, 784].forEach((f, i) => tone(f, 0.2, 'triangle', 0.08, null, i * 0.12)), pickup: () => tone(1046, 0.1, 'sine', 0.08, 1568),
      ui: () => tone(700, 0.05, 'triangle', 0.05),
    };
    return { play: (n, a) => { try { S[n] && S[n](a); } catch (e) {} }, ensure };
  })();

  /* ================= TITLE ART ================= */
  const titleCanvas = $('#titleArt'), tctx = titleCanvas.getContext('2d');
  function drawTitle(time) {
    const W = titleCanvas.width = titleCanvas.clientWidth * Math.min(2, devicePixelRatio || 1), H = titleCanvas.height = titleCanvas.clientHeight * Math.min(2, devicePixelRatio || 1);
    const s = Math.min(W / 1280, H / 720) * 1.0; tctx.setTransform(1, 0, 0, 1, 0, 0);
    const g = tctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2a1f5a'); g.addColorStop(0.6, '#7a4a8f'); g.addColorStop(1, '#ffb8c8'); tctx.fillStyle = g; tctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) Art.star(tctx, (i * 173) % W, (i * 97) % (H * 0.6), (1.5 + (i % 3)) * s, `rgba(255,255,230,${0.3 + 0.5 * Math.abs(Math.sin(time * 0.8 + i))})`);
    Art.el(tctx, W * 0.82, H * 0.18, 60 * s, 60 * s, '#fff6d0'); Art.el(tctx, W * 0.82 + 22 * s, H * 0.18 - 10 * s, 52 * s, 52 * s, '#5a3a7f');
    tctx.fillStyle = '#4a2f6a'; tctx.beginPath(); tctx.moveTo(0, H); for (let x = 0; x <= W; x += 20) tctx.lineTo(x, H * 0.78 - Math.sin(x * 0.004) * 50 * s); tctx.lineTo(W, H); tctx.fill();
    const row = [chars[0], chars[1], { species: 'fox', body: '#e8743b', acc: '#fff6ec', apron: '#7cc46a', hat: 'witch', face: 'none', back: 'scarf', eyes: 'sparkle' }, { species: 'panda', body: '#f8f8f4', acc: '#2f2f35', apron: '#ffd27a', hat: 'chef', face: 'blush', back: 'none', eyes: 'dot' }, { species: 'axolotl', body: '#f7b6d2', acc: '#e0507a', apron: '#8ed1fc', hat: 'flowercrown', face: 'none', back: 'fairywings', eyes: 'happy' }];
    row.forEach((c, i) => { const x = W * (0.12 + i * 0.19), y = H * 0.93; Art.drawChar(tctx, c, x, y + Math.sin(time * 3 + i) * 4 * s, 110 * s, { t: time + i, fy: 1, held: i === 1 ? { t: 'pot', c: ['tomato', 'tomato'], st: 'cooking', p: 0.5, b: 0 } : i === 3 ? { t: 'plate', c: [potC('tomato', 'tomato', 'tomato')] } : null }); });
  }

  /* ================= CHARACTER CREATOR ================= */
  let who = 0;
  const unlocked = it => !it.lock || prog.cos.includes(it.id) || ALL;
  function buildCreator() {
    const c = chars[who]; $('#charName').value = c.name || '';
    $('#whoRow').style.display = '';
    const box = $('#charOpts'); box.innerHTML = '';
    const sec = (title, html) => { const d = document.createElement('div'); d.innerHTML = `<h3>${title}</h3>` + html; box.appendChild(d); return d; };
    const chip = (key, list) => list.map(it => `<button class="chip ${c[key] === it.id ? 'sel' : ''} ${unlocked(it) ? '' : 'lock'}" data-k="${key}" data-v="${it.id}" title="${unlocked(it) ? '' : t('unlockHint')}">${unlocked(it) ? '' : '🔒 '}${tr(it.n)}</button>`).join('');
    const sw = key => COLORS.map(col => `<button class="sw ${c[key] === col ? 'sel' : ''}" style="background:${col}" data-k="${key}" data-v="${col}"></button>`).join('');
    sec(t('species'), `<div class="chips">${SPECIES.map(s => `<button class="chip ${c.species === s.id ? 'sel' : ''}" data-k="species" data-v="${s.id}">${tr(s.n)}</button>`).join('')}</div>`);
    sec(t('body'), `<div class="chips">${sw('body')}</div>`);
    sec(t('acc'), `<div class="chips">${sw('acc')}</div>`);
    sec(t('apron'), `<div class="chips"><button class="chip ${c.apron === 'none' ? 'sel' : ''}" data-k="apron" data-v="none">${t('no')}</button>${sw('apron')}</div>`);
    sec(t('hat'), `<div class="chips">${chip('hat', HATS)}</div>`);
    sec(t('face'), `<div class="chips">${chip('face', FACES)}</div>`);
    sec(t('backItem'), `<div class="chips">${chip('back', BACKS)}</div>`);
    sec(t('eyes'), `<div class="chips">${chip('eyes', EYES)}</div>`);
    $$('#whoRow .tab').forEach(b => b.classList.toggle('sel', +b.dataset.who === who));
  }
  $('#charOpts').addEventListener('click', e => {
    const b = e.target.closest('[data-k]'); if (!b) return; const k = b.dataset.k, v = b.dataset.v, c = chars[who];
    const lists = { hat: HATS, face: FACES, back: BACKS, eyes: EYES };
    if (lists[k]) { const it = lists[k].find(x => x.id === v); if (!unlocked(it)) { toast('🔒 ' + t('unlockHint')); return; } }
    c[k] = v; if (k === 'species') { const s = SPECIES.find(x => x.id === v); c.body = s.body; c.acc = s.acc; }
    Sfx.play('ui'); buildCreator();
  });
  $('#whoRow').addEventListener('click', e => { const b = e.target.closest('[data-who]'); if (!b) return; who = +b.dataset.who; buildCreator(); });
  $('#charName').addEventListener('input', e => { chars[who].name = e.target.value.slice(0, 12); });
  $('#btnRandom').onclick = () => {
    const pick = a => a[Math.floor(Math.random() * a.length)]; const c = chars[who]; const s = pick(SPECIES);
    Object.assign(c, { species: s.id, body: Math.random() < 0.6 ? s.body : pick(COLORS), acc: Math.random() < 0.6 ? s.acc : pick(COLORS), apron: pick(COLORS), hat: pick(HATS.filter(unlocked)).id, face: pick(FACES.filter(unlocked)).id, back: pick(BACKS.filter(unlocked)).id, eyes: pick(EYES).id });
    Sfx.play('reward'); buildCreator();
  };
  $('#btnCharDone').onclick = () => { store.set('moonpot-char', chars[0]); store.set('moonpot-char2', chars[1]); toast('✓ ' + t('save')); show('title'); };
  const cc = $('#charCanvas').getContext('2d');
  function drawCreator(time) {
    cc.clearRect(0, 0, 360, 420);
    if (G3.ok) { Art.el(cc, 180, 396, 110, 22, 'rgba(160,120,180,.18)'); Models.portrait(cc, chars[who], 180, 410, 370, { t: time, yaw: Math.sin(time * 0.5) * 1.1, act: Math.sin(time * 0.7) > 0.85 ? 'wave' : null }); return; }
    Art.el(cc, 180, 370, 110, 26, 'rgba(160,120,180,.18)');
    const ang = time * 0.6, fx = Math.round(Math.sin(ang) * 1.2) / 1.2, fy = Math.cos(ang) > -0.3 ? 1 : -1;
    Art.drawChar(cc, chars[who], 180, 370, 260, { t: time, fx: Math.abs(Math.sin(ang)) > 0.7 ? Math.sign(Math.sin(ang)) : 0, fy: Math.abs(Math.sin(ang)) > 0.7 ? 0 : fy, held: null });
  }

  /* ================= SETUP / LOBBY ================= */
  $('#btnPlay').onclick = () => { Sfx.ensure(); show('setup'); updateSetup(); };
  $('#btnChar').onclick = () => { who = 0; show('creator'); buildCreator(); };
  $('#btnHow').onclick = () => { show('howScreen'); Tut.renderHow(); };
  $('#btnReplayTut').onclick = () => { Tut.reset(); toast(t('tutReplayed')); };
  $$('[data-back]').forEach(b => b.onclick = () => show(b.dataset.back));
  $('#langBtn').onclick = () => { Lang.set(Lang.cur === 'en' ? 'zh' : 'en'); applyLang(); };
  $$('.mode').forEach(b => b.onclick = () => { App.game = b.dataset.mode; $$('.mode').forEach(x => x.classList.toggle('sel', x === b)); updateSetup(); });
  function updateSetup() { $('#optSolo').disabled = App.game !== 'coop'; $('#optLocal').disabled = App.game === 'spoiler'; $('#spHint').style.display = App.game === 'spoiler' ? '' : 'none'; }
  $('#optSolo').onclick = () => { App.net = 'solo'; startLocal([chars[0]]); };
  const EXTRA_CHARS = [{ species: 'frog', body: '#7cc46a', acc: '#e9f5c8', apron: '#ffd27a', hat: 'beanie', face: 'none', back: 'none', eyes: 'happy', name: 'P3' },
    { species: 'penguin', body: '#33405a', acc: '#f7f7f2', apron: '#8ed1fc', hat: 'cap', face: 'none', back: 'scarf', eyes: 'dot', name: 'P4' }];
  $('#optLocal').onclick = () => { App.net = 'local'; const n = Math.min(4, 2 + pads().length); startLocal([chars[0], chars[1], ...EXTRA_CHARS].slice(0, n).map(c => Object.assign({}, DEFAULT_CHAR, c))); };
  $('#optHost').onclick = () => hostOnline();
  $('#optJoin').onclick = () => { show('joinScreen'); $('#joinMsg').textContent = ''; setTimeout(() => $('#codeInput').focus(), 50); };
  $('#btnJoin').onclick = () => joinOnline($('#codeInput').value);
  $('#codeInput').addEventListener('keydown', e => { if (e.key === 'Enter') joinOnline($('#codeInput').value); e.stopPropagation(); });
  $('#charName').addEventListener('keydown', e => e.stopPropagation());
  $('#btnCopy').onclick = () => { try { navigator.clipboard.writeText($('#roomCode').textContent); toast(t('copied')); } catch (e) {} };
  $('#btnLeave').onclick = () => { Net.close(); App.net = 'none'; show('setup'); };
  $('#btnStart').onclick = () => { if (App.net === 'host') beginSession(); };

  function startLocal(chs) {
    App.players = chs.map((c, i) => Sim.newPlayer(i, App.game === 'versus' ? i % 2 : 0, c));
    App.me = chs.map((c, i) => i); App.roster = App.players.map(p => ({ slot: p.slot, ch: p.ch, team: p.team }));
    beginSession();
  }
  function hostOnline() {
    App.net = 'host'; App.players = [Sim.newPlayer(0, 0, chars[0])]; App.me = [0];
    App.roster = [{ slot: 0, ch: chars[0], team: 0 }];
    show('lobby'); $('#codeBox').style.display = ''; $('#roomCode').textContent = '·····'; $('#lobbyMsg').textContent = t('connecting'); $('#btnStart').style.display = '';
    renderLobby();
    Net.host({
      ready: code => { $('#roomCode').textContent = code; $('#lobbyMsg').textContent = t('shareCode'); },
      join: c => { if (App.scene) { Net.sendTo(c, { t: 'busy' }); setTimeout(() => c.close(), 300); } },
      msg: (c, m) => hostMsg(c, m),
      leave: c => { const p = App.players.find(p => p.conn === c); if (!p) return; App.players = App.players.filter(x => x !== p); App.roster = App.roster.filter(r => r.slot !== p.slot); if (App.worlds) App.worlds.forEach(W => {}); toast('👋 ' + (p.ch.name || t('p') + (p.slot + 1))); sendLobby(); renderLobby(); },
      error: e => { $('#lobbyMsg').textContent = t('netFail') + ' (' + e + ')'; },
    });
  }
  function hostMsg(c, m) {
    if (m.t === 'hello') {
      if (App.scene || App.players.length >= 4) { Net.sendTo(c, { t: 'busy' }); return; }
      const used = App.players.map(p => p.slot); let slot = 0; while (used.includes(slot)) slot++;
      const team = App.game === 'versus' ? (App.players.filter(p => p.team === 0).length <= App.players.filter(p => p.team === 1).length ? 0 : 1) : 0;
      const p = Sim.newPlayer(slot, team, sanitizeChar(m.ch)); p.conn = c; App.players.push(p); App.players.sort((a, b) => a.slot - b.slot);
      App.roster = App.players.map(p => ({ slot: p.slot, ch: p.ch, team: p.team }));
      Net.sendTo(c, { t: 'welcome', slot, game: App.game, prog });
      sendLobby(); renderLobby(); Sfx.play('pickup'); return;
    }
    const p = App.players.find(p => p.conn === c); if (!p) return;
    if (m.t === 'in') applyInput(p, m.k);
    if (m.t === 'vote') Spoiler.onVote(p.slot, m.s);
    if (m.t === 'team' && !App.scene && App.game === 'versus') { p.team = m.team ? 1 : 0; App.roster = App.players.map(p => ({ slot: p.slot, ch: p.ch, team: p.team })); sendLobby(); renderLobby(); }
  }
  function sanitizeChar(ch) { const c = Object.assign({}, DEFAULT_CHAR); if (ch && typeof ch === 'object') for (const k in DEFAULT_CHAR) if (typeof ch[k] === 'string') c[k] = ch[k].slice(0, 24); return c; }
  function sendLobby() { Net.broadcast({ t: 'lobby', roster: App.roster, game: App.game }); }
  function renderLobby() {
    $('#lobbyMode').textContent = (App.game === 'versus' ? t('versus') : App.game === 'spoiler' ? t('spoiler') : t('coop')) + ' · ' + t('online');
    const box = $('#lobbyPlayers'); box.innerHTML = '';
    App.roster.forEach(r => {
      const d = document.createElement('div'); d.className = 'lp' + (App.game === 'versus' ? ' t' + r.team : '');
      const cv = document.createElement('canvas'); cv.width = 240; cv.height = 260; d.appendChild(cv);
      Render.pchar(cv.getContext('2d'), r.ch, 120, 250, 220, { t: 1, fy: 1, still: 1 });
      const isMe = r.slot === App.mySlot && App.net === 'client' || r.slot === 0 && App.net === 'host';
      d.insertAdjacentHTML('beforeend', `<b>${escapeHtml(r.ch.name || t('p') + (r.slot + 1))}${isMe ? ' (' + t('you') + ')' : ''}</b>`);
      if (App.game === 'versus') {
        d.insertAdjacentHTML('beforeend', `<span class="team" style="background:${r.team ? '#6a6ae6' : '#e8843a'}">${r.team ? t('teamB') : t('teamA')}</span>`);
        if (isMe) { const b = document.createElement('button'); b.className = 'tbtn ghost small'; b.style.right = '6px'; b.textContent = '⇄'; b.onclick = () => switchTeam(); d.appendChild(b); }
      }
      box.appendChild(d);
    });
    $('#lobbyHint').textContent = (App.net === 'client' ? t('hostStarts') + (App.game === 'versus' ? '  ·  ' + t('switchTeam') : '') : (App.game === 'versus' ? t('switchTeam') : '')) + (App.game === 'spoiler' ? '  ·  ' + t('needThree') : '');
  }
  function switchTeam() {
    if (App.net === 'host') { const p = App.players[0]; p.team = 1 - p.team; App.roster = App.players.map(p => ({ slot: p.slot, ch: p.ch, team: p.team })); sendLobby(); renderLobby(); }
    else if (App.net === 'client') { const r = App.roster.find(r => r.slot === App.mySlot); if (r) Net.send({ t: 'team', team: 1 - r.team }); }
  }
  const escapeHtml = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function joinOnline(code) {
    code = (code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (code.length < 4) { $('#joinMsg').textContent = t('joinFail'); return; }
    App.net = 'client'; $('#joinMsg').textContent = t('connecting'); Sfx.ensure();
    Net.join(code, {
      open: () => Net.send({ t: 'hello', ch: chars[0] }),
      msg: m => clientMsg(m),
      close: () => { if (App.net === 'client') { toast(t('lost'), 4000); quitToTitle(); } },
      error: () => { $('#joinMsg').textContent = t('joinFail'); Net.close(); App.net = 'none'; },
    });
  }
  // client-side mirrors
  const C = { players: {}, snapAt: 0 };
  function clientMsg(m) {
    switch (m.t) {
      case 'busy': $('#joinMsg').textContent = '⛔ ' + t('joinFail'); Net.close(); App.net = 'none'; break;
      case 'welcome': App.mySlot = m.slot; App.me = [m.slot]; App.game = m.game; if (m.prog) mergeProg(m.prog); show('lobby'); $('#codeBox').style.display = 'none'; $('#btnStart').style.display = 'none'; $('#lobbyMsg').textContent = ''; break;
      case 'lobby': App.roster = m.roster; App.game = m.game; renderLobby(); break;
      case 'scene': clientScene(m); break;
      case 's': clientSnap(m); break;
      case 'prog': mergeProg(m.prog); break;
      case 'role': Spoiler.onRole(m); break;
      case 'sp': Spoiler.onState(m.st); break;
      case 'sabok': Spoiler.onSabOk(); break;
      case 'banner': banner(m.text && typeof m.text === 'object' ? tr(m.text) : m.key ? t(m.key, localizeParams(m.p)) : ''); break;
    }
  }
  function localizeParams(p) { const o = {}; for (const k in p || {}) o[k] = typeof p[k] === 'object' ? tr(p[k]) : p[k]; return o; }

  /* ================= SESSION (host / local) ================= */
  function beginSession() {
    if (App.game === 'spoiler' && App.players.length < 3) { toast('🕵️ ' + t('needThree'), 3500); return; }
    if (App.game === 'spoiler') Spoiler.reset();
    if (App.net === 'host') { App.roster = App.players.map(p => ({ slot: p.slot, ch: p.ch, team: p.team })); sendLobby(); }
    if (App.game === 'versus' && App.players.length > 1 && App.players.every(p => p.team === App.players[0].team)) { App.players.forEach((p, i) => p.team = i % 2); App.roster = App.players.map(p => ({ slot: p.slot, ch: p.ch, team: p.team })); sendLobby(); }
    gotoMap();
  }
  function openNodes() {
    if (App.game !== 'coop' || ALL) return App.game !== 'coop' ? KITCHENS.map(k => k.id) : PATH.slice();
    const open = [];
    PATH.forEach((id, i) => {
      if (i < 2) return open.push(id);
      if (id[0] === 'k') { const prevA = PATH[i - 1]; if (prog.areas[prevA] && prog.areas[prevA].done) open.push(id); }
      else { if ((prog.stars[PATH[i - 1]] || 0) >= 1) open.push(id); }
    });
    return open;
  }
  function whyLocked(id) {
    const i = PATH.indexOf(id); if (i < 1) return '';
    const prev = PATH[i - 1];
    return id[0] === 'k' ? t('needArea', { a: tr(Explore.adef(prev).n) }) : t('needStar', { k: tr(Kitchen.kdef(prev).n) });
  }
  // the first open place that isn't finished yet (a flag marks it on the map)
  function nextPlace() {
    if (!App.M) return null;
    return App.M.nodes.find(n => App.M.open.includes(n) && (n[0] === 'k' ? !(prog.stars[n] >= 1) : !(prog.areas[n] && prog.areas[n].done))) || null;
  }
  function gotoMap() {
    const nodes = App.game !== 'coop' ? KITCHENS.map(k => k.id) : PATH;
    const open = openNodes();
    let sel = App.M ? App.M.sel : 0; if (sel >= nodes.length) sel = 0;
    if (!App.M) { // start on the first open place that isn't finished yet
      const fresh = nodes.findIndex(n => open.includes(n) && (n[0] === 'k' ? !(prog.stars[n] >= 1) : !(prog.areas[n] && prog.areas[n].done)));
      sel = fresh >= 0 ? fresh : Math.max(0, nodes.map((n, i) => open.includes(n) ? i : -1).filter(i => i >= 0).pop()); }
    App.M = { nodes, open, sel, why: whyLocked(nodes[sel]) };
    setScene('map');
  }
  function setScene(sc, extra) {
    App.scene = sc; document.body.dataset.scene = sc; App.paused = false; $('#pause').classList.remove('show'); show(null); Render.FX.list = [];
    view.cam = null;
    if (App.net === 'host') Net.broadcast(Object.assign({ t: 'scene', sc, game: App.game, roster: App.roster }, extra || {}));
    Spoiler.render();
  }
  function enterNode(id) {
    if (!App.M.open.includes(id)) { Sfx.play('wrong'); return; }
    if (id[0] === 'k') startKitchen(id); else startArea(id);
  }
  function startKitchen(kid) {
    const teams = App.game === 'versus' ? [0, 1] : [0];
    App.players.forEach(p => { p.world = App.game === 'versus' ? p.team : 0; p.held = null; p.dlg = null; });
    App.worlds = teams.map(tm => { const ps = App.players.filter(p => p.world === tm); const W = Kitchen.create(kid, tm, Math.max(1, ps.length)); Kitchen.spawn(W, ps); return W; });
    App.countdown = 3.2;
    setScene('kitchen', { kid, teams: teams.length });
    if (App.game === 'spoiler') { App.countdown = 7; Spoiler.startRound(App.worlds[0], App.players); }
    else banner(tr(Kitchen.kdef(kid).tip));
  }
  function startArea(aid) {
    App.players.forEach(p => { p.world = 0; p.held = null; p.dlg = null; });
    const E = Explore.create(aid, App.players.length, prog.areas[aid]);
    const A = Explore.adef(aid); if (prog.cos.includes(A.secret)) { E.gate = true; E.chest = true; }
    if (prog.areas[aid] && prog.areas[aid].done) E.done = true;
    A.npcs.forEach((n, i) => { if (E.npcs[i].st === 'done') E.basket.push(n.reward); });
    Explore.spawn(E, App.players); App.E = E;
    setScene('explore', { aid });
  }
  function finishKitchen() {
    if (App.game === 'spoiler') { Spoiler.endRound(App.worlds[0]); return; }
    const K = Kitchen.kdef(App.worlds[0].kid);
    const teams = App.worlds.map(W => {
      const ps = App.players.filter(p => p.world === W.team);
      return { label: App.game === 'versus' ? (W.team ? t('teamB') : t('teamA')) : '', lk: W.team, color: W.team ? '#6a6ae6' : '#e8843a', score: W.score, served: W.served, missed: W.missed, stars: Kitchen.stars(W), np: W.np, chars: ps.map(p => p.ch) };
    });
    let unlock = null, unlockObj = null;
    if (App.game === 'coop') {
      const st = teams[0].stars, before = prog.stars[K.id] || 0;
      prog.stars[K.id] = Math.max(before, st);
      if (st >= 3 && K.reward && !prog.cos.includes(K.reward)) { prog.cos.push(K.reward); const it = [...HATS, ...FACES, ...BACKS].find(x => x.id === K.reward); unlockObj = it ? it.n : null; }
      if (st >= 1 && before < 1) { const nx = PATH[PATH.indexOf(K.id) + 1]; if (nx) unlock = { nx }; }
      saveProg(); if (App.net === 'host') Net.broadcast({ t: 'prog', prog });
    }
    let winner = -1, tie = false;
    if (teams.length > 1) { if (teams[0].score === teams[1].score) tie = true; else winner = teams[0].score > teams[1].score ? 0 : 1; }
    App.R = { kid: K.id, teams, winner, tie, unlockObj, unlockNx: unlock && unlock.nx };
    setScene('results');
  }
  function resultsUnlockText(R) {
    const parts = [];
    if (R.unlockNx) { const n = R.unlockNx[0] === 'k' ? Kitchen.kdef(R.unlockNx) : Explore.adef(R.unlockNx); parts.push('🔓 ' + tr(n.n)); }
    if (R.unlockObj) parts.push('🎁 ' + t('newItem', { i: tr(R.unlockObj) }));
    return parts.join('   ');
  }

  /* ================= INPUT ================= */
  const keys = new Set();
  const MAP_SINGLE = { u: ['ArrowUp', 'KeyW'], d: ['ArrowDown', 'KeyS'], l: ['ArrowLeft', 'KeyA'], r: ['ArrowRight', 'KeyD'], g: ['Space', 'KeyK', 'Enter', 'KeyF'], a: ['KeyX', 'KeyL', 'ShiftLeft', 'ShiftRight', 'KeyG', 'KeyJ'], s: ['KeyC', 'KeyQ'] };
  const MAP_P1 = { u: ['KeyW'], d: ['KeyS'], l: ['KeyA'], r: ['KeyD'], g: ['KeyF', 'Space'], a: ['KeyG', 'ShiftLeft'] };
  const MAP_P2 = { u: ['ArrowUp'], d: ['ArrowDown'], l: ['ArrowLeft'], r: ['ArrowRight'], g: ['KeyK', 'Enter', 'Period'], a: ['KeyL', 'ShiftRight', 'Slash'] };
  const tapped = new Set(); // keys pressed since the last poll, so very quick taps still count
  const readMap = m => { const o = {}; for (const k in m) o[k] = m[k].some(c => keys.has(c) || tapped.has(c)) ? 1 : 0; return o; };
  function applyInput(p, k) {
    if (!k) return; const o = p.inp;
    if (k.g && !o.g) p.eg = 1; if (k.a && !o.a) p.ea = 1; if (k.s && !o.s) p.es = 1; if (k.u && !o.u) p.eu = 1; if (k.d && !o.d) p.ed = 1; if (k.l && !o.l) p.el = 1; if (k.r && !o.r) p.er = 1;
    const cl = v => Math.max(-1, Math.min(1, +v || 0));
    p.inp = { u: k.u | 0, d: k.d | 0, l: k.l | 0, r: k.r | 0, g: k.g | 0, a: k.a | 0, s: k.s | 0, jx: cl(k.jx), jy: cl(k.jy) };
    if (k.pk > 0 && k.pk < 10) p.pick = k.pk | 0; // tapped a dialog answer
  }
  let lastSent = '';
  // gamepads (standard layout): stick or d-pad move, A grab, X/B use, Y trick, Start pause
  const pads = () => [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter(Boolean);
  const padStart = {};
  function readPad(gp) {
    const b = i => gp.buttons[i] && gp.buttons[i].pressed, ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
    const st = b(9); if (st && !padStart[gp.index] && App.scene) togglePause(); padStart[gp.index] = st;
    return { u: ay < -0.45 || b(12), d: ay > 0.45 || b(13), l: ax < -0.45 || b(14), r: ax > 0.45 || b(15), g: b(0), a: b(1) || b(2), s: b(3) };
  }
  const touchJ = { x: 0, y: 0, pk: 0 }; // phone joystick (any direction) and a tapped dialog answer
  const withTouch = k => { if (touchJ.x || touchJ.y) { k.jx = Math.round(touchJ.x * 100) / 100; k.jy = Math.round(touchJ.y * 100) / 100; } if (touchJ.pk) k.pk = touchJ.pk; return k; };
  const orKeys = (a, b) => { if (!b) return a; const o = {}; for (const k of ['u', 'd', 'l', 'r', 'g', 'a', 's']) o[k] = (a[k] || b[k]) ? 1 : 0; return o; };
  function pollInput() {
    const gps = pads();
    if (App.net === 'local') { const [p1, p2] = App.players; if (p1) applyInput(p1, readMap(MAP_P1)); if (p2) applyInput(p2, readMap(MAP_P2)); gps.forEach((gp, k) => { const p = App.players[2 + k]; if (p) applyInput(p, readPad(gp)); }); }
    else if (App.net === 'client') { const k = withTouch(orKeys(readMap(MAP_SINGLE), gps[0] && readPad(gps[0]))); const s = JSON.stringify(k); if (s !== lastSent || performance.now() - C.lastIn > 500) { Net.send({ t: 'in', k }); lastSent = s; C.lastIn = performance.now(); } C.localKeys = k; }
    else { const p = App.players[0]; if (p) applyInput(p, withTouch(orKeys(readMap(MAP_SINGLE), gps[0] && readPad(gps[0])))); }
    if (App.net === 'local' && App.players[0]) { const p = App.players[0]; p.inp.jx = touchJ.x; p.inp.jy = touchJ.y; if (touchJ.pk) p.pick = touchJ.pk; }
    tapped.clear(); touchJ.pk = 0;
  }
  window.addEventListener('keydown', e => {
    if (e.target && e.target.tagName === 'INPUT') return;
    if (Tut.isOpen()) { e.preventDefault(); if (!e.repeat) Tut.key(e.code); return; }
    if (App.scene === 'vote' && e.code !== 'Escape') { e.preventDefault(); if (!e.repeat) Spoiler.key(e.code); return; }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code) && App.scene) e.preventDefault();
    if (e.code === 'Escape' && App.scene) { togglePause(); return; }
    keys.add(e.code); if (!e.repeat) tapped.add(e.code);
    if (App.screen === 'lobby' && App.game === 'versus' && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) switchTeam();
  });
  window.addEventListener('keyup', e => keys.delete(e.code));

  /* ---------- touch controls (phones / tablets) ---------- */
  const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  // PC mode = keyboard, Mobile mode = on-screen joystick + action buttons. Auto-detected, switchable on the title screen.
  let device = store.get('moonpot-device', isTouch ? 'mobile' : 'pc');
  function applyDevice() { document.body.classList.toggle('touch', device === 'mobile'); if (App.resize) App.resize(); $('#btnDevice').textContent = device === 'mobile' ? t('mobileMode') : t('pcMode'); }
  $('#btnDevice').onclick = () => { device = device === 'mobile' ? 'pc' : 'mobile'; store.set('moonpot-device', device); applyDevice(); Sfx.play('ui'); };
  App.applyDevice = applyDevice; applyDevice();
  Tut.init({
    device: () => device, net: () => App.net, sfx: n => Sfx.play(n),
    // the cards pause the game on this device; leaving them from the pause menu keeps it paused
    pause: on => { if (App.net === 'client' || !App.scene) return; if (!on && $('#pause').classList.contains('show')) return; App.paused = on; },
  });
  Spoiler.init({
    roster: () => App.roster, players: () => App.players, isHost: () => App.net === 'host', mySlot: () => App.net === 'client' ? App.mySlot : 0,
    me: () => App.me, game: () => App.game, scene: () => App.scene, device: () => device,
    send: m => Net.send(m), broadcast: m => { if (App.net === 'host') Net.broadcast(m); }, sendTo: (c, m) => Net.sendTo(c, m),
    setScene: sc => setScene(sc), gotoMap: () => gotoMap(), sfx: n => Sfx.play(n), banner: s => banner(s),
  });
  const tcodes = () => App.net === 'local' ? { u: 'KeyW', d: 'KeyS', l: 'KeyA', r: 'KeyD', g: 'KeyF', a: 'KeyG', s: 'KeyC' } : { u: 'ArrowUp', d: 'ArrowDown', l: 'ArrowLeft', r: 'ArrowRight', g: 'Space', a: 'KeyX', s: 'KeyC' };
  // a tiny tap of vibration on phones that support it
  const buzz = ms => { if (device === 'mobile' && store.get('moonpot-buzz', true) && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) {} };
  const press = c => { if (!keys.has(c)) tapped.add(c); keys.add(c); }, release = c => keys.delete(c);
  (() => {
    // the joystick appears wherever your thumb lands on the left side of the screen
    const zone = $('#stickZone'), stick = $('#stick'), knob = $('#knob'); let pid = null, dirs = [], cx = 0, cy = 0;
    const setDirs = nd => { const C = tcodes(); dirs.filter(d => !nd.includes(d)).forEach(d => release(C[d])); nd.filter(d => !dirs.includes(d)).forEach(d => press(C[d])); dirs = nd; };
    const move = e => {
      const R = stick.offsetWidth / 2;
      let dx = e.clientX - cx, dy = e.clientY - cy; const m = Math.hypot(dx, dy); if (m > R) { dx = dx / m * R; dy = dy / m * R; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      const k = Math.min(1, m / R); touchJ.x = m > 0 ? dx / Math.max(m, 1e-6) * k : 0; touchJ.y = m > 0 ? dy / Math.max(m, 1e-6) * k : 0;
      const nd = []; if (m > R * 0.3) { const a = Math.atan2(dy, dx), s8 = Math.round(a / (Math.PI / 4)); // 8 directions for menus and the map
        if ([-1, 0, 1].includes(s8)) nd.push('r'); if ([3, 4, -4, -3].includes(s8)) nd.push('l'); if ([1, 2, 3].includes(s8)) nd.push('d'); if ([-1, -2, -3].includes(s8)) nd.push('u'); }
      setDirs(nd);
    };
    zone.addEventListener('pointerdown', e => {
      if (pid != null) return; pid = e.pointerId; zone.setPointerCapture(pid); Sfx.ensure();
      const R = stick.offsetWidth / 2, zr = zone.getBoundingClientRect();
      cx = Math.max(zr.left + R + 4, Math.min(zr.right - R, e.clientX)); cy = Math.max(zr.top + R, Math.min(zr.bottom - R - 4, e.clientY));
      stick.style.left = (cx - zr.left - R) + 'px'; stick.style.top = (cy - zr.top - R) + 'px'; stick.style.bottom = 'auto'; stick.classList.add('live');
      move(e); e.preventDefault();
    });
    zone.addEventListener('pointermove', e => { if (e.pointerId === pid) move(e); });
    const end = e => { if (e.pointerId !== pid) return; pid = null; knob.style.transform = ''; touchJ.x = touchJ.y = 0; setDirs([]); stick.classList.remove('live'); stick.style.left = stick.style.top = stick.style.bottom = ''; };
    zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
    $$('#tbtns .tb').forEach(b => {
      const k = () => tcodes()[b.dataset.act];
      b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); Sfx.ensure(); press(k()); b.classList.add('on'); buzz(10); e.preventDefault(); });
      const up = () => { release(k()); b.classList.remove('on'); };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    });
    $('#tPause').addEventListener('click', () => { if (App.scene) togglePause(); });
    $('#tFull').addEventListener('click', () => { const d = document.documentElement; try { if (document.fullscreenElement) document.exitFullscreen(); else (d.requestFullscreen || d.webkitRequestFullscreen).call(d); screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {}); } catch (e) {} });
    document.addEventListener('contextmenu', e => { if (e.target.closest('#touch')) e.preventDefault(); });
  })();

  /* ---------- never let the page zoom while playing ----------
     Holding the stick with one thumb and tapping Grab with the other looks like a pinch or a double tap to the browser,
     which zoomed the page in with no way back. Block those gestures, and if the page is zoomed anyway, snap it back. */
  (() => {
    const ingame = () => document.body.classList.contains('ingame');
    const block = e => { if (ingame() || e.target.closest && e.target.closest('#touch')) e.preventDefault(); };
    ['gesturestart', 'gesturechange', 'gestureend'].forEach(n => document.addEventListener(n, block, { passive: false }));
    document.addEventListener('touchmove', e => { if (e.touches.length > 1 || ingame()) e.preventDefault(); }, { passive: false });
    let lastEnd = 0; // double-tap zoom
    document.addEventListener('touchend', e => { const now = e.timeStamp; if (now - lastEnd < 350 && (ingame() || e.target.closest('#touch'))) e.preventDefault(); lastEnd = now; }, { passive: false });
    document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });
    const vp = document.querySelector('meta[name=viewport]'), base = vp.content;
    const unzoom = () => {
      const V = window.visualViewport; if (!V || Math.abs(V.scale - 1) < 0.01) return;
      vp.content = base.replace('maximum-scale=1', 'maximum-scale=1.01'); requestAnimationFrame(() => { vp.content = base; window.scrollTo(0, 0); });
    };
    if (window.visualViewport) window.visualViewport.addEventListener('resize', () => { if (ingame()) setTimeout(unzoom, 60); });
    window.addEventListener('orientationchange', () => setTimeout(() => { unzoom(); if (App.resize) App.resize(); }, 250));
    App.unzoom = unzoom;
  })();

  /* ---------- context actions: buttons only appear when there is something to do ---------- */
  const ingName = id => tr(ING[id].n);
  // the stations my chefs would use right now (they glow), only when there is something to do there
  function stationTargets(W) {
    if (App.countdown > 0) return [];
    const isSt = (x, y) => { const c = Kitchen.ch(W, x, y); return c !== ' ' && c !== 'x' && !'.~=ivT1234'.includes(c); };
    return App.players.filter(p => App.me.includes(p.slot) && (p.world || 0) === W.team).map(p => {
      const tg = Sim.target(p, isSt); if (!tg) return null; const o = kitchenActions(W, p); if (!o.g && !o.a && !o.s) return null;
      const K = Kitchen.kdef(W.kid), c = Kitchen.ch(W, tg[0], tg[1]);
      return [tg[0], tg[1], K.crates[c] ? 1.12 : c === 'O' ? 1.32 : 0.83];
    }).filter(Boolean);
  }
  function kitchenActions(W, p) {
    const out = { g: null, a: null, gi: '✋', ai: '🔪' };
    const isSt = (x, y) => { const c = Kitchen.ch(W, x, y); return c !== ' ' && c !== 'x' && !'.~=ivT1234'.includes(c); };
    const h = p.held;
    if (h && h.t === 'ext') { out.a = t('aSpray'); out.ai = '🧯'; }
    const tg = Sim.target(p, isSt); if (!tg) { if (h) { /* nothing to put it on */ } return out; }
    const [x, y] = tg, c = Kitchen.ch(W, x, y), s = W.st[y * 26 + x] || {}, K = Kitchen.kdef(W.kid), crate = K.crates[c];
    if (s.fire > 0) return out;
    const role = W.roles && W.roles[p.slot];
    if (Spoiler.canTrick(W, p)) { out.s = t('aSab'); }
    if (!h) {
      if (crate) { if (role !== 'chef' && !(s.jam > 0)) { out.g = t('aTake', { i: ingName(crate) }); out.gi = '🧺'; } }
      else if (c === 'P' && s.n > 0) { out.g = t('aPlate'); out.gi = '🍽️'; }
      else if (c === 'R' && s.n > 0) { out.g = t('aDirty'); out.gi = '🍽️'; }
      else if (c !== 'W' && s.item) { out.g = t('aPick'); }
      if (c === 'C' && s.item && s.item.t === 'ing' && ING[s.item.id].chop && s.item.ch < 1 && role !== 'runner') { out.a = t('aChop'); out.ai = '🔪'; }
      if (c === 'W' && s.n > 0 && !(s.jam > 0)) { out.a = t('aWash'); out.ai = '🫧'; }
    } else {
      if (c === 'B') { out.g = t('aBin'); out.gi = '🗑️'; }
      else if (c === 'D') { if (h.t === 'plate' && h.c.length && role !== 'runner') { out.g = t('aServe'); out.gi = '⭐'; } }
      else if (c === 'W') { if (h.t === 'dplates') { out.g = t('aSink'); out.gi = '🫧'; } }
      else if (c === 'P') { if (h.t === 'plate' && !h.c.length) out.g = t('aReturn'); }
      else if (crate) { if (h.t === 'plate') { out.g = t('aAdd'); } }
      else if (c !== 'R') {
        const cook = c === 'S' || c === 'F', oven = c === 'O';
        if (!s.item) { if ((!cook || h.t === 'pot' || h.t === 'pan') && (!oven || h.t === 'tin')) out.g = t('aPut'); }
        else out.g = t('aAdd');
      }
    }
    return out;
  }
  function exploreActions(E, p) {
    const out = { g: null, a: null, gi: '💬', ai: '' };
    if (p.dlg) { const d = p.dlg; const ch = d.ph === 'q' || d.ph === 'ask' || d.k === 'exit'; out.g = ch ? t('aPickAns') : t('aNext'); out.gi = ch ? '✔️' : '▶'; return out; }
    const A = Explore.adef(E.aid), ax = p.x + p.fx * 0.6, ay = p.y + p.fy * 0.6;
    if (A.npcs.some(n => Math.hypot(ax - n.at[0] - 0.5, ay - n.at[1] - 0.5) < 1.6)) { out.g = t('aTalk'); return out; }
    if (Math.hypot(p.x - A.chest[0] - 0.5, p.y - A.chest[1] - 0.5) < 1.6) { out.g = t('aOpen'); out.gi = '🎁'; return out; }
    if (Math.hypot(p.x - A.exit[0] - 0.5, p.y - A.exit[1] - 0.5) < 1.6) { out.g = t('aLeave'); out.gi = '🗺️'; return out; }
    return out;
  }
  let lastCtx = '';
  function updateTouchButtons() {
    if (device !== 'mobile' || !App.scene) return;
    let o = { g: null, a: null, gi: '✋', ai: '🔪' };
    const me = App.players.find(p => App.me.includes(p.slot));
    const host = App.net !== 'client';
    if (App.scene === 'map') { /* places are tapped directly on the map */ }
    else if (App.scene === 'results') { if (host) { o.g = t('aCont'); o.gi = '▶'; } }
    else if (App.scene === 'kitchen' && me && App.worlds.length && !(App.countdown > 0)) o = kitchenActions(App.worlds[me.world || 0], me);
    else if (App.scene === 'explore' && me && App.E) o = exploreActions(App.E, me);
    const key = JSON.stringify(o) + Lang.cur; if (key === lastCtx) return; lastCtx = key;
    { const b = $('.tb.sab'), on = !!o.s; if (on) b.querySelector('small').textContent = o.s; b.classList.toggle('hide', !on); if (!on && b.classList.contains('on')) { release(tcodes().s); b.classList.remove('on'); } }
    // the buttons stay in the same place: bright with a label when there is something to do, faded when not
    const work = App.scene === 'kitchen' || App.scene === 'explore';
    [['g', '.tb.grab', '✋', t('bGrab')], ['a', '.tb.use', '🔪', t('bUse')]].forEach(([k, sel, ic, nm]) => {
      const b = $(sel); const on = !!o[k];
      b.querySelector('span').textContent = on ? o[k + 'i'] : ic; b.querySelector('small').textContent = on ? o[k] : nm;
      b.classList.toggle('idle', !on);
      b.classList.toggle('hide', !on && !(work && (k === 'g' || App.scene === 'kitchen')));
      if (!on && !work && b.classList.contains('on')) { release(tcodes()[k]); b.classList.remove('on'); }
    });
  }
  App.updateTouchButtons = updateTouchButtons;

  /* ---------- tap / click places on the world map, tap to continue on results ---------- */
  canvas.addEventListener('pointerdown', e => {
    if (!App.scene || App.paused) return;
    const r = canvas.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * VW, y = (e.clientY - r.top) / r.height * VH;
    if (App.scene === 'explore') { // tap a dialog answer, or the box to read on
      const inR = ([bx, by, bw, bh]) => x >= bx && x <= bx + bw && y >= by && y <= by + bh;
      for (const h of Render.dlgHits) { if (!App.me.includes(h.slot) || !inR(h.box)) continue; const i = h.ch.findIndex(inR); touchJ.pk = i >= 0 ? i + 1 : h.ch.length ? 0 : 9; if (touchJ.pk) Sfx.ensure(); return; }
      return;
    }
    if (App.scene === 'map') { mapDown(e, x, y); return; }
    if (App.net === 'client') return;
    if (App.scene === 'results') gotoMap();
  });
  /* ---------- world map: tap a place to go there, drag to look around, hover (mouse) to read about it ---------- */
  const mapDrag = { id: null, x0: 0, last: 0, moved: false };
  const canvasXY = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * VW, (e.clientY - r.top) / r.height * VH]; };
  function mapNodeAt(x, y) {
    if (!App.M) return -1;
    const near = device === 'mobile', R = near ? 90 : 70;
    let i = -1, bd = R;
    App.M.nodes.forEach((id, k) => {
      const pts = G3.ok ? [[0.7], [2.35]].map(([h]) => { const [mx, mz] = Scenes.mapXZ(id), q = G3.project(mx, h, mz); return q ? [q.x, q.y] : [-999, -999]; }) : [MAP_POS[id]];
      pts.forEach(([px, py]) => { const d = Math.hypot(px - x, py - y); if (d < bd) { bd = d; i = k; } });
    });
    return i;
  }
  function mapDown(e, x, y) { if (mapDrag.id != null) return; mapDrag.id = e.pointerId; mapDrag.x0 = mapDrag.last = e.clientX; mapDrag.moved = false; try { canvas.setPointerCapture(e.pointerId); } catch (er) {} Sfx.ensure(); }
  canvas.addEventListener('pointermove', e => {
    if (App.scene !== 'map' || !App.M) return;
    const S = S3.map;
    if (e.pointerId === mapDrag.id) {
      if (Math.abs(e.clientX - mapDrag.x0) > 12) mapDrag.moved = true;
      if (mapDrag.moved && S) { const r = canvas.getBoundingClientRect(); S.pan -= (e.clientX - mapDrag.last) / r.width * VW * (S.unitsPerPx || 0.015); S.panT = 2.5; }
      mapDrag.last = e.clientX; return;
    }
    if (e.pointerType === 'mouse' && S) { const [x, y] = canvasXY(e), i = mapNodeAt(x, y); S.hover = i >= 0 ? App.M.nodes[i] : null; canvas.style.cursor = i >= 0 ? 'pointer' : 'grab'; }
  });
  const mapUp = e => {
    if (e.pointerId !== mapDrag.id) return; mapDrag.id = null;
    if (mapDrag.moved || App.scene !== 'map' || !App.M || App.paused || App.net === 'client') return;
    const [x, y] = canvasXY(e), i = mapNodeAt(x, y); if (i < 0) return;
    const id = App.M.nodes[i];
    App.M.sel = i; App.M.why = whyLocked(id);
    if (App.M.open.includes(id)) { Sfx.play('ui'); enterNode(id); } else { Sfx.play('wrong'); banner(App.M.why || t('lockedNode')); }
  };
  canvas.addEventListener('pointerup', mapUp); canvas.addEventListener('pointercancel', e => { if (e.pointerId === mapDrag.id) mapDrag.id = null; });
  canvas.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && S3.map) S3.map.hover = null; });
  window.addEventListener('blur', () => keys.clear());
  function togglePause() {
    const on = !$('#pause').classList.contains('show');
    $('#pause').classList.toggle('show', on); if (App.net !== 'client') App.paused = on;
    $('#btnToMap').style.display = App.net === 'client' ? 'none' : '';
    $('#pauseKeys').textContent = App.net === 'local' ? t('controlsLocal') : t('controlsSolo');
  }
  $('#btnResume').onclick = () => { App.paused = false; $('#pause').classList.remove('show'); };
  $('#btnToMap').onclick = () => { if (App.net !== 'client') gotoMap(); };
  $('#btnQuit').onclick = () => quitToTitle();
  $('#btnPauseHow').onclick = () => Tut.openDeck([0, 1, 2, 3, 4]);
  function quitToTitle() { Spoiler.reset(); Net.close(); App.net = 'none'; App.scene = null; App.M = null; App.paused = false; $('#pause').classList.remove('show'); show('title'); }

  /* ================= BANNERS & EVENTS ================= */
  function banner(text) { if (!text) return; App.banner = { text, t: 0 }; }
  function hostBanner(key, p) { banner(t(key, localizeParams(p))); if (App.net === 'host') Net.broadcast({ t: 'banner', key, p }); }
  function processEvents(evs) {
    for (const e of evs) {
      const w = e.w;
      switch (e.type) {
        case 'serve': Sfx.play('serve'); if (typeof buzz === 'function') buzz(30); Render.FX.add({ kind: 'text', text: '+' + e.pts, x: e.x, y: e.y - 0.5, life: 1.4, w, size: 26 }); Render.FX.burst(e.x, e.y, '#ffe27a', 14, w, 'star'); break;
        case 'wrong': Sfx.play('wrong'); Render.FX.add({ kind: 'text', text: '✗', x: e.x, y: e.y - 0.5, life: 0.8, w, col: '#ff8a8a' }); break;
        case 'pick': Sfx.play('pick'); break; case 'drop': Sfx.play('drop'); break; case 'plop': Sfx.play('plop'); Render.FX.burst(e.x, e.y - 0.3, 'rgba(255,255,255,.8)', 5, w); break;
        case 'chopped': Sfx.play('chopped'); Render.FX.burst(e.x, e.y - 0.3, '#b8f08a', 6, w); break;
        case 'cooked': Sfx.play('cooked'); Render.FX.add({ kind: 'ring', x: e.x, y: e.y - 0.3, life: 0.6, w, col: '#a8ff9a' }); break;
        case 'fire': Sfx.play('fire'); Render.FX.add({ kind: 'text', text: '🔥 ' + t('fire'), x: e.x, y: e.y - 0.6, life: 1.4, w, col: '#ffb84a' }); break;
        case 'out': Sfx.play('out'); Render.FX.burst(e.x, e.y, 'rgba(220,230,255,.9)', 10, w); break;
        case 'trash': Sfx.play('trash'); break; case 'washed': Sfx.play('washed'); Render.FX.burst(e.x, e.y - 0.3, '#bfe6ff', 6, w); break;
        case 'order': Sfx.play('order'); break; case 'miss': Sfx.play('miss'); break;
        case 'tele': Sfx.play('tele'); Render.FX.add({ kind: 'ring', x: e.x, y: e.y - 0.3, life: 0.5, w, col: '#9fffe0', r: 30 }); break;
        case 'bonk': Sfx.play('bonk'); Render.FX.burst(e.x, e.y - 0.3, '#ff9a4a', 10, w); break;
        case 'gust': Sfx.play('gust'); break; case 'bridge': Sfx.play('bridge'); break; case 'end': Sfx.play('end'); break;
        case 'pickup': Sfx.play('pickup'); Render.FX.burst(e.x, e.y - 0.3, '#fff6c0', e.big ? 16 : 8, null, 'star'); break;
        case 'note': Sfx.play('note', e.k); break;
        case 'right': Sfx.play('right'); break; case 'wrongans': Sfx.play('fail'); break;
        case 'start': Sfx.play('ui'); break;
        case 'fail': Sfx.play('fail'); banner(t('trialFail')); break;
        case 'plate': if (!e.quiet) Sfx.play('ui'); break;
        case 'reward': Sfx.play('reward'); banner(t('rewardGot', { i: tr(ING[e.item].n) })); break;
        case 'gate': Sfx.play('gate'); banner(t('gateOpen')); Render.FX.burst(e.x, e.y, '#ffe9a0', 20, null, 'star'); break;
        case 'chest': Sfx.play('reward'); Render.FX.burst(e.x, e.y, '#ffe9a0', 24, null, 'star'); { const it = [...HATS, ...FACES, ...BACKS].find(x => x.id === e.item); if (it) setTimeout(() => banner(t('newItem', { i: tr(it.n) })), 50); } break;
        case 'areadone': Sfx.play('gate'); break;
        case 'nope': if (App.me.includes(e.slot)) { Sfx.play('wrong'); banner(t('nope_' + e.why)); } break;
        case 'sab': Sfx.play('bonk'); Render.FX.burst(e.x, e.y - 0.3, '#b070ff', 16, w); Render.FX.add({ kind: 'text', text: '💨', x: e.x, y: e.y - 0.5, life: 1.2, w, size: 26 }); break;
      }
    }
  }
  // host-only progress bookkeeping for explore events
  function hostExploreProgress(evs) {
    const E = App.E, A = Explore.adef(E.aid);
    for (const e of evs) {
      if (e.type === 'reward' && App.game === 'coop') { prog.areas[A.id] = prog.areas[A.id] || {}; prog.areas[A.id][e.npc] = 1; }
      if (e.type === 'chest') { if (!prog.cos.includes(e.item)) prog.cos.push(e.item); }
      if (e.type === 'areadone') { prog.areas[A.id] = prog.areas[A.id] || {}; prog.areas[A.id].done = 1; const nx = PATH[PATH.indexOf(A.id) + 1];
        setTimeout(() => { const msg = nx ? t('areaDone', { k: tr(Kitchen.kdef(nx).n) }) : t('areaDoneLast'); banner(msg); if (App.net === 'host') Net.broadcast({ t: 'banner', key: nx ? 'areaDone' : 'areaDoneLast', p: nx ? { k: Kitchen.kdef(nx).n } : {} }); }, 1500); }
      if (['reward', 'chest', 'areadone'].includes(e.type)) { saveProg(); if (App.net === 'host') Net.broadcast({ t: 'prog', prog }); }
    }
  }

  /* ================= HOST TICK ================= */
  let netAcc = 0, pendingEv = [];
  // merged edges of the players this device controls (host/solo: P1, same keyboard: both)
  function navInput() {
    const ps = App.players.filter(p => App.me.includes(p.slot)); if (!ps.length) return null;
    const o = {}; ['eg', 'ea', 'eu', 'ed', 'el', 'er'].forEach(k => o[k] = ps.some(p => p[k]) ? 1 : 0); return o;
  }
  function hostTick(dt) {
    let evs = [];
    if (App.scene === 'map') {
      const hp = navInput(); const M = App.M;
      if (hp) { const n = M.nodes.length;
        if (hp.el || hp.eu) { M.sel = (M.sel + n - 1) % n; Sfx.play('ui'); }
        if (hp.er || hp.ed) { M.sel = (M.sel + 1) % n; Sfx.play('ui'); }
        M.why = whyLocked(M.nodes[M.sel]);
        if (hp.eg || hp.ea) { enterNode(M.nodes[M.sel]); } }
      // local P2 can also navigate
      App.players.forEach(p => { p.eg = p.ea = p.eu = p.ed = p.el = p.er = 0; });
    } else if (App.scene === 'kitchen') {
      if (App.countdown > 0) { App.countdown -= dt; App.players.forEach(p => { p.eg = p.ea = 0; }); }
      else {
        App.worlds.forEach(W => { const ps = App.players.filter(p => p.world === W.team); Kitchen.tick(W, ps, dt); W.ev.forEach(e => { e.w = W.team; evs.push(e); }); W.ev = []; if (W.sabNote != null) { Spoiler.notifySab(W.sabNote); W.sabNote = null; } });
        if (App.worlds.every(W => W.done)) { App.endT = (App.endT || 0) + dt; if (App.endT > 1.6) { App.endT = 0; finishKitchen(); } }
      }
      App.players.forEach(p => { p.eu = p.ed = p.el = p.er = 0; });
    } else if (App.scene === 'explore') {
      Explore.tick(App.E, App.players, dt); evs = App.E.ev; App.E.ev = [];
      hostExploreProgress(evs);
      App.players.forEach(p => { p.el = p.er = 0; });
      if (App.E.exit) { App.E.exit = false; gotoMap(); }
    } else if (App.scene === 'vote') {
      Spoiler.hostTick(dt); App.players.forEach(p => { p.eg = p.ea = p.es = p.eu = p.ed = p.el = p.er = 0; });
    } else if (App.scene === 'results') {
      const hp = navInput();
      if (hp && (hp.eg || hp.ea)) gotoMap();
      App.players.forEach(p => { p.eg = p.ea = p.eu = p.ed = p.el = p.er = 0; });
    }
    if (evs.length) { processEvents(evs); pendingEv.push(...evs); }
    if (App.net === 'host') {
      netAcc += dt;
      if (netAcc >= 0.05) { netAcc = 0; Net.broadcast(buildSnap(pendingEv)); pendingEv = []; }
    } else pendingEv = [];
  }
  function pSnap(p) { return { s: p.slot, tm: p.team, w: p.world, x: +p.x.toFixed(3), y: +p.y.toFixed(3), fx: p.fx, fy: p.fy, h: p.held, a: p.act, st: p.stun > 0 ? +p.stun.toFixed(2) : 0, mv: p.mv, d: p.dlg }; }
  function buildSnap(ev) {
    const m = { t: 's', sc: App.scene, p: App.players.map(pSnap), ev, cd: App.countdown };
    if (App.scene === 'kitchen') m.wd = App.worlds.map(Kitchen.snap);
    if (App.scene === 'explore') m.E = Explore.snap(App.E);
    if (App.scene === 'map') m.M = App.M;
    if (App.scene === 'results') m.R = App.R;
    return m;
  }

  /* ================= CLIENT MIRROR ================= */
  function clientScene(m) {
    App.scene = m.sc; document.body.dataset.scene = m.sc; App.game = m.game; if (m.roster) App.roster = m.roster; show(null); $('#pause').classList.remove('show'); Render.FX.list = []; view.cam = null; Spoiler.render();
    if (m.sc === 'kitchen') { App.worlds = Array.from({ length: m.teams }, (_, i) => Kitchen.create(m.kid, i, 2)); }
    if (m.sc === 'explore') { App.E = Explore.create(m.aid, 2, null); }
    C.players = {};
  }
  function clientSnap(m) {
    if (m.sc !== App.scene) return;
    if (m.sc === 'kitchen' && App.worlds.length) m.wd.forEach((s, i) => Object.assign(App.worlds[i], s));
    if (m.sc === 'explore' && App.E) Object.assign(App.E, m.E);
    if (m.sc === 'map') App.M = m.M;
    if (m.sc === 'results') App.R = m.R;
    App.countdown = m.cd;
    const seen = {};
    m.p.forEach(s => {
      let p = C.players[s.s]; const r = App.roster.find(r => r.slot === s.s);
      if (!p) { p = C.players[s.s] = Sim.newPlayer(s.s, s.tm, r ? r.ch : DEFAULT_CHAR); p.x = s.x; p.y = s.y; }
      p.tx = s.x; p.ty = s.y; p.fx = s.fx; p.fy = s.fy; p.held = s.h; p.act = s.a; p.stun = s.st; p.mv = s.mv; p.dlg = s.d; p.world = s.w; p.team = s.tm; if (r) p.ch = r.ch;
      seen[s.s] = 1;
    });
    for (const k in C.players) if (!seen[k]) delete C.players[k];
    App.players = Object.values(C.players).sort((a, b) => a.slot - b.slot);
    if (m.ev && m.ev.length) processEvents(m.ev);
  }
  function clientSmooth(dt) { const k = Math.min(1, dt * 14); App.players.forEach(p => { if (p.tx == null) return; if (Math.hypot(p.tx - p.x, p.ty - p.y) > 3) { p.x = p.tx; p.y = p.ty; } p.x += (p.tx - p.x) * k; p.y += (p.ty - p.y) * k; }); }

  /* ================= RENDER LOOP ================= */
  const view = { t: 0, me: [0], cam: null };
  function resize() {
    // the layout size, not window.innerWidth: that one shrinks when a phone browser is zoomed in
    const de = document.documentElement, sw = de.clientWidth || window.innerWidth, sh = de.clientHeight || window.innerHeight;
    VW = Math.round(Math.max(1280, Math.min(1720, VH * sw / sh))); Render.setVW(VW); G3.setVW(VW);
    const dpr = Math.min(G3.low ? 1.5 : 2, window.devicePixelRatio || 1);
    const s = Math.min(sw / VW, sh / VH), cw = Math.floor(VW * s), chh = Math.floor(VH * s);
    canvas.style.width = cw + 'px'; canvas.style.height = chh + 'px';
    canvas.width = Math.floor(VW * s * dpr); canvas.height = Math.floor(VH * s * dpr);
    view.scale = s * dpr;
    view.btnsW = Math.max(0, 100 - (sw - cw) / 2) / s; // the phone pause / full screen buttons sit in the top right corner
    G3.resize(cw, chh, dpr);
    // where the game sits on screen, so the phone buttons can line up with it
    const st = $('#stage').style; st.setProperty('--gl', ((sw - cw) / 2) + 'px'); st.setProperty('--gt', ((sh - chh) / 2) + 'px'); st.setProperty('--gs', s);
  }
  window.addEventListener('resize', resize); App.resize = resize; resize();

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; view.t += dt;
    if (App.screen === 'title') { if (G3.ok) { drawTitle3(dt); G3.tick(dt); } else drawTitle(view.t); }
    if (App.screen === 'creator') drawCreator(view.t);
    if (App.scene) {
      pollInput();
      if (App.net !== 'client' && !App.paused) {
        // fixed-step simulation
        App.acc = (App.acc || 0) + dt; let n = 0;
        while (App.acc >= 1 / 60 && n++ < 4) { hostTick(1 / 60); App.acc -= 1 / 60; }
      }
      if (App.net === 'client') clientSmooth(dt);
      Render.FX.update(dt);
      if (G3.ok) G3.tick(dt);
      draw(dt);
      updateTouchButtons();
      const mine = App.players.filter(p => App.me.includes(p.slot));
      const splitView = App.game === 'versus' && App.net === 'local';
      const tw = App.scene === 'kitchen' && !splitView && mine.length ? App.worlds[mine[0].world || 0] : App.scene === 'explore' ? App.E : null;
      Tut.update(App.scene, dt, tw, tw ? mine.filter(p => App.scene !== 'kitchen' || (p.world || 0) === (mine[0].world || 0)) : []);
    }
    requestAnimationFrame(frame);
  }
  /* ---------- 3D view ---------- */
  const S3 = { kind: '', obj: null, list: [], map: null, stage: null, title: null };
  const titleRow = () => [chars[0], chars[1], { species: 'fox', body: '#e8743b', acc: '#fff6ec', apron: '#7cc46a', hat: 'witch', face: 'none', back: 'scarf', eyes: 'sparkle' }, { species: 'panda', body: '#f8f8f4', acc: '#2f2f35', apron: '#ffd27a', hat: 'chef', face: 'blush', back: 'none', eyes: 'dot' }, { species: 'axolotl', body: '#f7b6d2', acc: '#e0507a', apron: '#8ed1fc', hat: 'flowercrown', face: 'none', back: 'fairywings', eyes: 'happy' }];
  function drawTitle3(dt) {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!S3.title) S3.title = Scenes.title(titleRow());
    Scenes.updateTitle(S3.title, titleRow(), view.t, dt);
    G3.render([{ scene: S3.title.scene, camera: S3.title.camera }]);
  }
  function draw3(dt) {
    const t = view.t;
    if (App.scene === 'map' && App.M) {
      if (!S3.map) S3.map = Scenes.worldMap();
      Scenes.updateMap(S3.map, App.M, App.players, t, dt, { near: device === 'mobile' || window.innerWidth < 900, vw: VW, next: nextPlace() });
      G3.render([{ scene: S3.map.scene, camera: S3.map.camera }]);
      view.mapHover = S3.map.hover; view.mapNext = nextPlace();
      Render.map3(ctx, App.M, prog, view);
    } else if (App.scene === 'kitchen' && App.worlds.length) {
      if (S3.kind !== 'kitchen' || S3.obj !== App.worlds[0]) { S3.kind = 'kitchen'; S3.obj = App.worlds[0]; S3.list = App.worlds.map(W => Scenes.kitchen(W)); Render.FX.list = []; }
      const myP = App.players.find(p => App.me.includes(p.slot));
      const split = App.game === 'versus' && App.net === 'local' && App.worlds.length > 1;
      const shown = split ? App.worlds.map((W, i) => i) : [App.game === 'versus' && myP ? (myP.world || 0) : 0];
      const views = shown.map((wi, k) => { const S = S3.list[wi], W = App.worlds[wi]; S.targets = stationTargets(W); S.near = device === 'mobile' && !split; Scenes.updateKitchen(S, W, App.players.filter(p => (p.world || 0) === W.team), t, dt); return { scene: S.scene, camera: S.camera, rect: split ? [k * VW / 2, VH / 4, VW / 2, VH / 2] : null }; });
      G3.render(views);
      shown.forEach((wi, k) => { const W = App.worlds[wi], O = App.worlds[1 - wi], ps = App.players.filter(p => (p.world || 0) === W.team);
        const v = Object.assign({}, view, App.game === 'versus' && O ? { other: split ? null : O.score, otherName: (W.team ? t_('teamA') : t_('teamB')) + ' ★', teamLabel: W.team ? t_('teamB') : t_('teamA'), teamColor: view.teamCols[W.team] } : {});
        Render.kitchen3(ctx, W, ps, v, k, !split); if (!split) Spoiler.hud(ctx, W, view);
        if (split) { ctx.save(); ctx.translate(k * VW / 2, VH / 4); ctx.scale(0.5, 0.5); Render.hud(ctx, W, Kitchen.kdef(W.kid), v); ctx.restore(); } });
      if (split) { ctx.fillStyle = '#fff'; ctx.fillRect(VW / 2 - 2, VH / 4, 4, VH / 2); }
      if (App.countdown > 0) { const n = Math.ceil(App.countdown - 0.2); Render.otxt(ctx, n > 0 ? String(n) : t_('go'), VW / 2, VH / 2, 110 + Math.sin(t * 10) * 4, '#ffe27a'); Render.otxt(ctx, tr(Kitchen.kdef(App.worlds[0].kid).n), VW / 2, VH / 2 - 100, 34, '#fff'); }
    } else if (App.scene === 'explore' && App.E) {
      if (S3.kind !== 'explore' || S3.obj !== App.E) { S3.kind = 'explore'; S3.obj = App.E; S3.list = [Scenes.explore(App.E)]; Render.FX.list = []; }
      const S = S3.list[0];
      Scenes.updateExplore(S, App.E, App.players, App.players.filter(p => App.me.includes(p.slot)), t, dt);
      G3.render([{ scene: S.scene, camera: S.camera }]);
      Render.explore3(ctx, App.E, App.players, view);
    } else if (App.scene === 'results' && App.R) {
      if (!S3.stage) S3.stage = Scenes.stage();
      const rows = []; const teams = App.R.teams;
      teams.forEach((tm, i) => tm.chars.forEach((c, k) => { const n = tm.chars.length, base = teams.length > 1 ? (i ? 2.6 : -2.6) : 0; rows.push({ slot: i * 10 + k, ch: c, x: base + (k - (n - 1) / 2) * 1.25, z: 1.2, happy: tm.stars >= 1 || App.R.winner === i, act: tm.stars >= 2 || App.R.winner === i ? 'cheer' : null, s: 1.3 }); }));
      Scenes.updateStage(S3.stage, rows, t, dt);
      G3.render([{ scene: S3.stage.scene, camera: S3.stage.camera }]);
      App.R.unlock = resultsUnlockText(App.R); Render.results(ctx, App.R, view);
    } else if (App.scene === 'vote') {
      if (!S3.stage) S3.stage = Scenes.stage();
      const n = App.roster.length, R = (Spoiler.state.pubSt || {}).result || (App.net === 'host' ? Spoiler.state.result : null);
      const rows = App.roster.map((r, k) => ({ slot: 100 + r.slot, ch: r.ch, x: (k - (n - 1) / 2) * 1.6, z: 1.4, happy: R ? (r.slot === R.traitor) !== R.caught : false, act: R && r.slot === R.traitor ? (R.caught ? null : 'cheer') : 'wave', s: 1.3 }));
      Scenes.updateStage(S3.stage, rows, t, dt);
      G3.render([{ scene: S3.stage.scene, camera: S3.stage.camera }]);
    }
  }
  const t_ = k => t(k);
  function draw(dt) {
    if (G3.ok) {
      ctx.setTransform(view.scale, 0, 0, view.scale, 0, 0); ctx.clearRect(0, 0, VW, VH);
      view.me = App.me; view.host = App.net !== 'client'; view.local2 = App.net === 'local'; view.touch = device === 'mobile'; view.hudR = view.touch ? view.btnsW || 0 : 0;
      view.teamCols = App.game === 'versus' ? ['#e8843a', '#6a6ae6'] : null;
      view.roleIcon = App.game === 'spoiler' ? Spoiler.roleIcon : null; view.dt = dt;
      draw3(dt);
      if (Tut.active()) drawTutArrow();
      drawBanner(dt);
      return;
    }
    ctx.setTransform(view.scale, 0, 0, view.scale, 0, 0);
    ctx.clearRect(0, 0, VW, VH);
    view.me = App.me; view.host = App.net !== 'client'; view.local2 = App.net === 'local'; view.touch = device === 'mobile'; view.hudR = view.touch ? view.btnsW || 0 : 0;
    view.teamCols = App.game === 'versus' ? ['#e8843a', '#6a6ae6'] : null;
    if (App.scene === 'map' && App.M) Render.worldMap(ctx, App.M, prog, App.players, view);
    else if (App.scene === 'kitchen' && App.worlds.length) {
      const myP = App.players.find(p => App.me.includes(p.slot));
      let wi = 0; if (App.game === 'versus' && myP) wi = myP.world || 0;
      // local versus: split screen
      if (App.game === 'versus' && App.net === 'local' && App.worlds.length > 1) {
        App.worlds.forEach((W, i) => { ctx.save(); ctx.beginPath(); ctx.rect(i * VW / 2, 0, VW / 2, VH); ctx.clip(); ctx.translate(i * VW / 2, VH / 4); ctx.scale(0.5, 0.5);
          Render.kitchen(ctx, W, App.players.filter(p => p.world === W.team), Object.assign({}, view, { other: null, teamLabel: W.team ? t('teamB') : t('teamA'), teamColor: view.teamCols[W.team] })); ctx.restore(); });
        ctx.fillStyle = '#fff'; ctx.fillRect(VW / 2 - 2, 0, 4, VH);
      } else {
        const W = App.worlds[wi]; const O = App.worlds[1 - wi];
        Render.kitchen(ctx, W, App.players.filter(p => (p.world || 0) === W.team), Object.assign({}, view, App.game === 'versus' && O ? { other: O.score, otherName: (W.team ? t('teamA') : t('teamB')) + ' ★', teamLabel: W.team ? t('teamB') : t('teamA'), teamColor: view.teamCols[W.team] } : {}));
      }
      if (App.countdown > 0) { const n = Math.ceil(App.countdown - 0.2); Render.otxt(ctx, n > 0 ? String(n) : t('go'), VW / 2, VH / 2, 110 + Math.sin(view.t * 10) * 4, '#ffe27a'); Render.otxt(ctx, tr(Kitchen.kdef(App.worlds[0].kid).n), VW / 2, VH / 2 - 100, 34, '#fff'); }
    }
    else if (App.scene === 'explore' && App.E) Render.explore(ctx, App.E, App.players, view);
    else if (App.scene === 'results' && App.R) { App.R.unlock = resultsUnlockText(App.R); Render.results(ctx, App.R, view); }
    else if (App.scene === 'vote') { ctx.fillStyle = '#2a1f4a'; ctx.fillRect(0, 0, VW, VH); }
    if (App.scene === 'kitchen' && App.worlds.length && App.game === 'spoiler') { view.dt = dt; Spoiler.hud(ctx, App.worlds[0], view); }
    // tutorial arrow above the next thing to use
    if ((App.scene === 'kitchen' || App.scene === 'explore') && Tut.active()) drawTutArrow();
    drawBanner(dt);
  }
  function drawBanner(dt) {
    if (App.banner) { const b = App.banner; b.t += dt; const a = Math.min(1, b.t * 4, (4 - b.t) * 2); if (b.t > 4) App.banner = null; else {
      ctx.save(); ctx.globalAlpha = Math.max(0, a); ctx.font = Render.f(22, 700); const lines = Render.wrap(ctx, b.text, 760); const w = Math.max(...lines.map(l => ctx.measureText(l).width)) + 48;
      const y = App.scene === 'explore' ? 120 : 112; Render.panel(ctx, VW / 2 - w / 2, y, w, 22 + lines.length * 30, 'rgba(60,40,80,.92)', '#ffd27a'); lines.forEach((l, i) => Render.txt(ctx, l, VW / 2, y + 26 + i * 30, 22, '#fff6d0', 'center', 700)); ctx.restore(); } }
    if (App.net === 'local' && App.scene && view.t < 9999 && App.scene !== 'results') Render.txt(ctx, t('controlsLocal'), VW / 2, VH - 8, 12, 'rgba(255,255,255,.6)', 'center', 600);
  }

  function drawTutArrow() {
    const mine = App.players.filter(p => App.me.includes(p.slot)); if (!mine.length) return;
    let ox, oy, world; const T = Render.T;
    if (App.scene === 'kitchen') {
      if (App.game === 'versus' && App.net === 'local') return;
      world = App.worlds[mine[0].world || 0]; if (!world) return;
      ox = Math.round((VW - world.w * T) / 2); oy = Math.round(100 + (VH - 100 - world.h * T) / 2);
    } else { world = App.E; if (!world || !view.cam && !G3.ok) return; ox = view.cam ? -Math.round(view.cam.x) : 0; oy = view.cam ? -Math.round(view.cam.y) : 0; }
    const tg = Tut.target(world, mine[0]); if (!tg) return;
    if (G3.ok) { const q = G3.project(tg[0] + 0.5, App.scene === 'explore' ? 2.5 : 1.45, tg[1] + 0.5); if (!q) return; ox = q.x - (tg[0] + 0.5) * T; oy = q.y - tg[1] * T + (App.scene === 'explore' ? 72 : 8); }
    const x = ox + (tg[0] + 0.5) * T, y = oy + tg[1] * T - (App.scene === 'explore' ? 72 : 8) - Math.abs(Math.sin(view.t * 5)) * 12;
    ctx.save(); ctx.lineWidth = 4; ctx.strokeStyle = '#7a3a6a'; ctx.fillStyle = '#ffe27a';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 16, y - 20); ctx.lineTo(x - 7, y - 20); ctx.lineTo(x - 7, y - 36); ctx.lineTo(x + 7, y - 36); ctx.lineTo(x + 7, y - 20); ctx.lineTo(x + 16, y - 20); ctx.closePath();
    ctx.stroke(); ctx.fill(); ctx.restore();
  }

  // first paint
  Lang.set(Lang.cur); applyLang(); updateSetup();
  requestAnimationFrame(frame);
})();
