/* Moonpot Kitchens — "Secret Spoiler" variant (3–4 players online).
   Everyone cooks together with a public job (Chef or Assistant). One player is secretly the Spoiler
   and plays quiet tricks. After each round everyone votes on who did it. 3 rounds, most points wins.
   The host runs everything; the Spoiler's identity is only sent to the Spoiler until the reveal. */
'use strict';
const Spoiler = (() => {
  const $ = s => document.querySelector(s);
  let H = null;
  const S = { round: 0, rounds: 3, scores: {}, roles: {}, traitor: -1, goal: 0, phase: '', votes: {}, timer: 0, result: null, last: null,
    myRole: null, amTraitor: false, cd: 0, myVote: null, pubSt: null };
  const ROLES = n => n >= 4 ? ['chef', 'chef', 'runner', 'runner'] : ['chef', 'runner', 'runner'];
  const ICON = { chef: '👨‍🍳', runner: '🧺' };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function init(hooks) { H = hooks; }
  function reset() { Object.assign(S, { round: 0, scores: {}, roles: {}, traitor: -1, phase: '', votes: {}, result: null, last: null, myRole: null, amTraitor: false, cd: 0, myVote: null, pubSt: null }); hideAll(); }
  const nameOf = slot => { const r = H.roster().find(r => r.slot === slot); return r ? (r.ch.name || t('p') + (slot + 1)) : '?'; };
  const P = () => H.isHost() ? pubState() : (S.pubSt || {});
  const keyName = () => H.device() === 'mobile' ? t('kSabBtn') : 'C';

  /* ---------- host ---------- */
  function startRound(W, players) {
    S.round++; S.phase = 'play'; S.votes = {}; S.result = null; S.myVote = null;
    const order = players.map(p => p.slot).sort(() => Math.random() - 0.5), roles = ROLES(players.length);
    S.roles = {}; order.forEach((s, i) => S.roles[s] = roles[i]);
    S.traitor = order[Math.floor(Math.random() * order.length)];
    players.forEach(p => { if (S.scores[p.slot] == null) S.scores[p.slot] = 0; });
    const K = Kitchen.kdef(W.kid); W.total = W.time = Math.min(W.total, 150);
    S.goal = Math.round(K.stars[0] * 0.85 * W.total / K.time / 5) * 5;
    Object.assign(W, { roles: S.roles, traitor: S.traitor, sabCd: 4, sabs: 0, goal: S.goal });
    players.forEach(p => { const m = { t: 'role', role: S.roles[p.slot], traitor: p.slot === S.traitor, round: S.round, rounds: S.rounds, goal: S.goal }; if (p.conn) H.sendTo(p.conn, m); else onRole(m); });
    pub();
  }
  function endRound(W) {
    S.phase = 'vote'; S.votes = {}; S.timer = 45; S.myVote = null;
    S.last = { score: W.score, goal: S.goal, sabs: W.sabs || 0, served: W.served };
    H.setScene('vote'); pub();
  }
  let pubT = 0;
  function hostTick(dt) {
    if (S.phase !== 'vote') return;
    S.timer -= dt; pubT += dt;
    if (S.timer <= 0) { reveal(); return; }
    if (pubT > 1) { pubT = 0; pub(); }
  }
  function onVote(slot, target) {
    if (S.phase !== 'vote' || S.votes[slot] != null) return;
    S.votes[slot] = Number.isInteger(target) && H.players().some(p => p.slot === target) ? target : -1;
    H.sfx('ui');
    if (Object.keys(S.votes).length >= H.players().length) reveal(); else pub();
  }
  function reveal() {
    const tally = {}; Object.values(S.votes).forEach(v => { if (v >= 0) tally[v] = (tally[v] || 0) + 1; });
    let top = -1, best = 0, tie = false; for (const k in tally) { if (tally[k] > best) { best = tally[k]; top = +k; tie = false; } else if (tally[k] === best) tie = true; }
    const out = tie || !best ? -1 : top, caught = out === S.traitor, goalMet = S.last.score >= S.goal, gain = {};
    H.players().forEach(p => {
      let g;
      if (p.slot === S.traitor) g = (caught ? 0 : 3) + (goalMet ? 0 : 1);
      else g = (caught ? 2 : 0) + (goalMet ? 1 : 0) + (S.votes[p.slot] === S.traitor ? 1 : 0);
      gain[p.slot] = g; S.scores[p.slot] = (S.scores[p.slot] || 0) + g;
    });
    S.result = { out, traitor: S.traitor, caught, goalMet, tally, votes: Object.assign({}, S.votes), gain };
    S.phase = 'reveal'; H.sfx(caught ? 'reward' : 'fail'); pub();
  }
  function next() {
    if (!H.isHost()) return;
    if (S.phase === 'reveal') { if (S.round >= S.rounds) { S.phase = 'final'; pub(); } else { S.phase = ''; pub(); H.gotoMap(); } }
    else if (S.phase === 'final') { S.round = 0; S.scores = {}; S.phase = ''; pub(); H.gotoMap(); }
  }
  function pubState() { return { round: S.round, rounds: S.rounds, scores: S.scores, roles: S.roles, phase: S.phase, voters: Object.keys(S.votes).map(Number), timer: Math.ceil(S.timer), last: S.last, result: S.result, goal: S.goal }; }
  function pub() { H.broadcast({ t: 'sp', st: pubState() }); render(); }
  // the Spoiler's trick went through (host tells only that player)
  function notifySab(slot) { const p = H.players().find(p => p.slot === slot); if (!p) return; if (p.conn) H.sendTo(p.conn, { t: 'sabok' }); else onSabOk(); }

  /* ---------- everyone ---------- */
  function onRole(m) { Object.assign(S, { myRole: m.role, amTraitor: !!m.traitor, round: m.round, rounds: m.rounds, goal: m.goal, cd: 10, myVote: null }); S.cd = 4; showIntro(); }
  function onSabOk() { S.cd = 16; H.sfx('ui'); H.banner(t('sabDone')); }
  function onState(st) { S.pubSt = st; if (st.goal) S.goal = st.goal; render(); }
  function vote(target) {
    const st = P(); if (st.phase !== 'vote' || S.myVote != null) return;
    S.myVote = target; if (H.isHost()) onVote(H.mySlot(), target); else H.send({ t: 'vote', s: target }); render();
  }
  function roleIcon(p) {
    if (H.game() !== 'spoiler') return '';
    const st = P(), roles = (st.roles && Object.keys(st.roles).length ? st.roles : S.roles) || {};
    if (H.me().includes(p.slot) && S.amTraitor) return '😈';
    return ICON[roles[p.slot]] || '';
  }
  // the role card that appears while the countdown runs
  let introT = 0;
  function showIntro() {
    const el = $('#spIntro'), job = t(S.myRole === 'chef' ? 'roleChef' : 'roleRunner');
    el.innerHTML = `<div class="sp-card ${S.amTraitor ? 'evil' : ''}">
      <small>${esc(t('roundN', { n: S.round, m: S.rounds }))}</small>
      ${S.amTraitor ? `<h2>😈 ${esc(t('youSpoiler'))}</h2><p>${esc(t('youSpoilerD', { r: job, k: keyName() }))}</p>`
        : `<h2>${ICON[S.myRole]} ${esc(t('youAre', { r: job }))}</h2><p>${esc(t(S.myRole === 'chef' ? 'roleChefD' : 'roleRunnerD'))}</p><p class="warn">${esc(t('crewD'))}</p>`}
      <p class="goal">${esc(t('teamGoal', { n: S.goal }))}</p></div>`;
    el.classList.add('show'); clearTimeout(introT); introT = setTimeout(() => el.classList.remove('show'), 7000);
  }
  function hud(ctx, W, view) {
    if (H.game() !== 'spoiler') return;
    S.cd = Math.max(0, S.cd - (view.dt || 0));
    const job = t(S.myRole === 'chef' ? 'roleChef' : 'roleRunner');
    const lines = [(S.amTraitor ? '😈 ' + t('youSpoilerShort', { r: job }) : ICON[S.myRole] + ' ' + job), '★ ' + W.score + ' / ' + (S.goal || W.goal || '?') + '  ·  ' + t('roundN', { n: S.round, m: S.rounds })];
    if (S.amTraitor) lines.push(S.cd > 0 ? '⏳ ' + t('sabWait', { n: Math.ceil(S.cd) }) : '✨ ' + t('sabReady', { k: keyName() }));
    const x = 12, y = 100, w = 300, h = 24 + lines.length * 24;
    Render.panel(ctx, x, y, w, h, S.amTraitor ? 'rgba(60,25,70,.92)' : 'rgba(255,250,242,.94)', S.amTraitor ? '#c070ff' : '#8a6a8f');
    lines.forEach((l, i) => Render.txt(ctx, l, x + 14, y + 24 + i * 24, i ? 15 : 17, S.amTraitor ? '#f6e6ff' : '#4a3450', 'left', i ? 600 : 700));
  }
  function canTrick(W, p) { return H.game() === 'spoiler' && S.amTraitor && S.cd <= 0 && W && p && !!Kitchen.sabTarget(W, p); }

  /* ---------- vote / reveal / final screen ---------- */
  function hideAll() { const v = $('#spVote'); if (v) v.classList.remove('show'); const i = $('#spIntro'); if (i) i.classList.remove('show'); }
  const pics = new Map();
  function pic(ch) {
    const k = JSON.stringify(ch); if (pics.has(k)) return pics.get(k);
    const c = document.createElement('canvas'); c.width = 180; c.height = 190; Render.pchar(c.getContext('2d'), ch, 90, 186, 170, { t: 0.4, still: 1 });
    const url = c.toDataURL(); pics.set(k, url); return url;
  }
  function render() {
    const el = $('#spVote'); if (!el) return;
    const st = P();
    if (H.scene() !== 'vote' || !['vote', 'reveal', 'final'].includes(st.phase)) { el.classList.remove('show'); return; }
    el.classList.add('show');
    const roster = H.roster(), me = H.mySlot(), L = st.last || {};
    let h = '';
    if (st.phase === 'vote') {
      h += `<small>${esc(t('roundN', { n: st.round, m: st.rounds }))}</small><h2>${esc(t('voteTitle'))}</h2>`;
      h += `<p class="sum">★ ${L.score} / ${st.goal} ${L.score >= st.goal ? '✅' : '❌'} · ${esc(t('sabCount', { n: L.sabs }))} · ⏱ ${st.timer}s</p>`;
      h += '<div class="sp-grid">' + roster.map(r => { const voted = (st.voters || []).includes(r.slot), mine = S.myVote === r.slot, self = r.slot === me;
        return `<button class="sp-p ${mine ? 'sel' : ''}" data-s="${r.slot}" ${self || S.myVote != null ? 'disabled' : ''}><img src="${pic(r.ch)}"><b>${esc(nameOf(r.slot))}${self ? ' (' + esc(t('you')) + ')' : ''}</b><span>${ICON[(st.roles || {})[r.slot]] || ''} ${esc(t((st.roles || {})[r.slot] === 'chef' ? 'roleChef' : 'roleRunner'))}</span>${voted ? `<i>✓ ${esc(t('voted'))}</i>` : ''}</button>`; }).join('') + '</div>';
      h += `<div class="row center"><button class="ghost" id="spSkip" ${S.myVote != null ? 'disabled' : ''}>${esc(t('skipVote'))}</button></div><p class="hint">${esc(t('votedN', { n: (st.voters || []).length, m: roster.length }))}</p>`;
    } else if (st.phase === 'reveal') {
      const R = st.result;
      h += `<small>${esc(t('roundN', { n: st.round, m: st.rounds }))}</small>`;
      h += `<h2>${R.caught ? '🎉 ' + esc(t('revealCaught', { n: nameOf(R.traitor) })) : '😈 ' + esc(t('revealEscaped', { n: nameOf(R.traitor) }))}</h2>`;
      h += `<p class="sum">${R.out < 0 ? esc(t('noOneOut')) : esc(t('votedOut', { n: nameOf(R.out) }))} · ${esc(t(R.goalMet ? 'goalMet' : 'goalMiss'))}</p>`;
      h += '<div class="sp-grid">' + roster.map(r => { const v = R.votes[r.slot];
        return `<div class="sp-p ${r.slot === R.traitor ? 'evil' : ''}"><img src="${pic(r.ch)}"><b>${r.slot === R.traitor ? '😈 ' : ''}${esc(nameOf(r.slot))}</b><span>${esc(t('votedFor', { n: v == null || v < 0 ? '—' : nameOf(v) }))}</span><i class="pts">+${R.gain[r.slot] || 0}</i></div>`; }).join('') + '</div>';
      h += `<p class="hint">${esc(t('pointsRule'))}</p>`;
      h += H.isHost() ? `<div class="row center"><button class="big" id="spNext">${esc(st.round >= st.rounds ? t('finalScores') : t('nextRound'))}</button></div>` : `<p class="hint">${esc(t('hostContinue'))}</p>`;
    } else {
      const order = roster.slice().sort((a, b) => (st.scores[b.slot] || 0) - (st.scores[a.slot] || 0)), top = st.scores[order[0].slot] || 0;
      h += `<h2>🏆 ${esc(t('finalScores'))}</h2>`;
      h += '<div class="sp-grid">' + order.map(r => `<div class="sp-p ${(st.scores[r.slot] || 0) === top ? 'win' : ''}"><img src="${pic(r.ch)}"><b>${(st.scores[r.slot] || 0) === top ? '👑 ' : ''}${esc(nameOf(r.slot))}</b><i class="pts">${st.scores[r.slot] || 0}</i></div>`).join('') + '</div>';
      h += H.isHost() ? `<div class="row center"><button class="big" id="spNext">${esc(t('playAgain'))}</button></div>` : `<p class="hint">${esc(t('hostContinue'))}</p>`;
    }
    el.querySelector('.card').innerHTML = h;
    el.querySelectorAll('.sp-grid button.sp-p').forEach(b => b.onclick = () => vote(+b.dataset.s));
    const sk = $('#spSkip'); if (sk) sk.onclick = () => vote(-1);
    const nx = $('#spNext'); if (nx) nx.onclick = () => next();
  }
  // keyboard on the vote screen: number keys vote, 0 skips, Space continues (host)
  function key(code) {
    const st = P(); if (H.scene() !== 'vote') return false;
    if (st.phase === 'vote') { const m = /^Digit(\d)$/.exec(code); if (m) { const n = +m[1]; if (n === 0) vote(-1); else { const r = H.roster()[n - 1]; if (r && r.slot !== H.mySlot()) vote(r.slot); } } return true; }
    if ((code === 'Space' || code === 'Enter') && H.isHost()) next();
    return true;
  }
  return { init, reset, startRound, endRound, hostTick, onVote, onRole, onState, onSabOk, notifySab, vote, next, roleIcon, hud, canTrick, render, key, get state() { return S; } };
})();
