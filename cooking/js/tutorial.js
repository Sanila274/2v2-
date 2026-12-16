/* Moonpot Kitchens — How to play pages, the first-time intro cards, and the guided in-game tutorial. */
'use strict';
const Tut = (() => {
  const $ = s => document.querySelector(s);
  const KEY = 'moonpot-tut';
  let seen = {}; try { seen = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch (e) {} };
  let H = null; // hooks from main.js: device(), net(), me(), pause(on)

  /* ---------- key names for the current device / mode ---------- */
  function keysNow() {
    if (H.device() === 'mobile') return { mv: t('kStick'), g: t('kGrabBtn'), u: t('kUseBtn') };
    if (H.net() === 'local') return { mv: 'WASD / ←↑→↓', g: 'F / K', u: 'G / L' };
    return { mv: '←↑→↓ / WASD', g: t('kSpace'), u: 'X' };
  }
  const L = () => I18N[Lang.cur].howPages || I18N.en.howPages;
  const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
  const fill = s => { const k = keysNow(); return esc(s).replace(/\{(mv|g|u)\}/g, (_, n) => '<kbd>' + esc(k[n]) + '</kbd>'); };

  /* ---------- one page of How to play ---------- */
  function pageHTML(i) {
    const P = L()[i]; let h = '<div class="hp-head"><span class="hp-ic">' + P.icon + '</span><h3>' + esc(P.title) + '</h3></div>';
    if (P.flow) h += '<div class="flow">' + P.flow.map(([ic, s]) => '<div><span>' + ic + '</span><small>' + esc(s) + '</small></div>').join('<b>→</b>') + '</div>';
    if (P.id === 'controls') {
      const rows = H.device() === 'mobile' ? P.mobile : (H.net() === 'local' ? P.local : P.pc);
      h += '<p class="hp-mode">' + esc(H.device() === 'mobile' ? t('mobileMode') : t('pcMode')) + '</p>';
      h += '<table class="ctl">' + rows.map(([a, b]) => '<tr><td>' + fill(a) + '</td><td>' + fill(b) + '</td></tr>').join('') + '</table>';
      h += '<p class="hp-note">' + esc(P.note) + '</p>';
    } else h += '<ul>' + P.items.map(s => '<li>' + fill(s) + '</li>').join('') + '</ul>';
    return h;
  }

  /* ---------- How to play screen (tabs) ---------- */
  let howI = 0;
  function renderHow() {
    $('#howTabs').innerHTML = L().map((P, i) => '<button class="tab' + (i === howI ? ' sel' : '') + '" data-i="' + i + '">' + P.icon + ' ' + esc(P.tab) + '</button>').join('');
    $('#howTabs').querySelectorAll('button').forEach(b => b.onclick = () => { howI = +b.dataset.i; renderHow(); });
    $('#howBody').innerHTML = pageHTML(howI);
  }

  /* ---------- intro cards (first time on the world map, or from the pause menu) ---------- */
  let deck = null; // { pages, i, onClose }
  const isOpen = () => !!deck;
  function openDeck(pages, onClose) {
    deck = { pages, i: 0, onClose }; H.pause(true); $('#tutDeck').classList.add('show'); renderDeck();
  }
  function renderDeck() {
    if (!deck) return;
    const last = deck.i === deck.pages.length - 1;
    $('#tutBody').innerHTML = pageHTML(deck.pages[deck.i]);
    $('#tutDots').innerHTML = deck.pages.map((_, i) => '<i class="' + (i === deck.i ? 'on' : '') + '"></i>').join('');
    $('#tutPrev').style.visibility = deck.i ? '' : 'hidden';
    $('#tutNext').textContent = last ? t('tutGo') : t('tutNext');
  }
  function step(d) { if (!deck) return; const n = deck.i + d; if (n >= deck.pages.length) return closeDeck(); deck.i = Math.max(0, n); renderDeck(); H.sfx('ui'); }
  function closeDeck() { if (!deck) return; const cb = deck.onClose; deck = null; $('#tutDeck').classList.remove('show'); H.pause(false); if (cb) cb(); }
  // keyboard while the cards are open; returns true when the key was used
  function key(code) {
    if (!deck) return false;
    if (['Space', 'Enter', 'ArrowRight', 'KeyD', 'KeyF', 'KeyK'].includes(code)) step(1);
    else if (['ArrowLeft', 'KeyA'].includes(code)) step(-1);
    else if (code === 'Escape') closeDeck();
    return true;
  }

  /* ---------- guided steps while playing ---------- */
  const near = (p, list) => { let b = null, bd = 1e9; list.forEach(([x, y]) => { const d = Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y); if (d < bd) { bd = d; b = [x, y]; } }); return b; };
  function tiles(W, test) { const out = []; W.grid.forEach((row, y) => [...row].forEach((c, x) => { if (test(c)) out.push([x, y]); })); return out; }
  const anyItem = (W, f) => Object.values(W.st).some(s => s.item && f(s.item));
  const KSTEPS = [
    { k: 'tMove', done: (W, ps, c) => ps.some(p => c.start[p.slot] && Math.hypot(p.x - c.start[p.slot][0], p.y - c.start[p.slot][1]) > 1.5) },
    { k: 'tTake', done: (W, ps) => ps.some(p => p.held && p.held.t === 'ing'), at: (W, p) => near(p, tiles(W, c => Kitchen.kdef(W.kid).crates[c])) },
    { k: 'tChop', done: (W, ps) => ps.some(p => p.held && p.held.t === 'ing' && p.held.ch >= 1) || anyItem(W, it => it.t === 'ing' && it.ch >= 1) || anyItem(W, it => it.c && it.c.length),
      at: (W, p) => near(p, tiles(W, c => c === 'C')) },
    { k: 'tPlate', done: (W, ps) => ps.some(p => p.held && p.held.t === 'plate' && p.held.c.length) || anyItem(W, it => it.t === 'plate' && it.c.length), at: (W, p) => near(p, tiles(W, c => c === 'P')) },
    { k: 'tServe', done: W => W.served > 0, at: (W, p) => near(p, tiles(W, c => c === 'D')) },
  ];
  const ESTEPS = [
    { k: 'tTalk', done: (E, ps, c) => ps.some(p => p.dlg) || E.npcs.filter(n => n.st === 'done').length > c.doneAtStart,
      at: (E, p) => near(p, Explore.adef(E.aid).npcs.filter((n, i) => E.npcs[i].st !== 'done').map(n => n.at)) },
    { k: 'tTrial', done: (E, ps, c) => E.npcs.filter(n => n.st === 'done').length > c.doneAtStart },
  ];
  let coach = null; // { kind, i, start, doneAtStart, endT }
  function begin(kind, world, ps) {
    if (seen[kind]) return;
    coach = { kind, i: 0, endT: 0, start: {}, doneAtStart: 0 };
    ps.forEach(p => coach.start[p.slot] = [p.x, p.y]);
    if (kind === 'e') coach.doneAtStart = world.npcs.filter(n => n.st === 'done').length;
  }
  function finish() { if (coach) { seen[coach.kind] = 1; save(); } coach = null; $('#coach').classList.remove('show'); }
  // called every frame while a scene is shown
  function update(scene, dt, world, ps) {
    if (!seen.intro && scene === 'map' && !deck) openDeck([0, 1, 2, 3], () => { seen.intro = 1; save(); });
    const kind = scene === 'kitchen' ? 'k' : scene === 'explore' ? 'e' : null;
    if (coach && coach.kind !== kind) { coach = null; $('#coach').classList.remove('show'); }
    if (!kind || !world || !ps.length || deck) { if (!coach) $('#coach').classList.remove('show'); return; }
    if (!coach) { if (kind === 'k' && App.countdown > 0) return; begin(kind, world, ps); if (!coach) return; }
    const S = kind === 'k' ? KSTEPS : ESTEPS;
    for (let j = S.length - 1; j >= coach.i; j--) if (S[j].done(world, ps, coach)) { coach.i = j + 1; H.sfx('right'); break; }
    let text;
    if (coach.i >= S.length) { coach.endT += dt; text = t(kind === 'k' ? 'tKDone' : 'tEDone'); if (coach.endT > 8) return finish(); }
    else text = t(S[coach.i].k);
    const el = $('#coach');
    const html = '<b>' + esc(t('tutTitle')) + ' ' + Math.min(coach.i + 1, S.length) + '/' + S.length + '</b><span>' + fill(text) + '</span>';
    if (el.dataset.h !== html) { $('#coachText').innerHTML = html; el.dataset.h = html; }
    el.classList.add('show');
  }
  // where to point the bouncing arrow (tile coords), or null
  function target(world, p) {
    if (!coach || deck || !p) return null;
    const S = coach.kind === 'k' ? KSTEPS : ESTEPS, s = S[coach.i];
    return s && s.at ? s.at(world, p) : null;
  }
  function skip() { finish(); H.sfx('ui'); }
  function reset() { seen = {}; save(); }
  function init(hooks) {
    H = hooks;
    $('#tutNext').onclick = () => step(1); $('#tutPrev').onclick = () => step(-1); $('#tutSkip').onclick = () => closeDeck();
    $('#coachSkip').onclick = skip;
  }
  return { init, renderHow, openDeck, isOpen, key, update, target, reset, active: () => !!coach };
})();
