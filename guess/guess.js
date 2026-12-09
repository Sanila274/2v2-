/* Guess My Character — 1v1 guessing game. Online via PeerJS (shared Net helper) or vs Computer. */
'use strict';
(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];

  /* ---------------- language ---------------- */
  const S = {
    en: {
      home: '← Mini gameS', title: 'Guess My Character', vsCpu: 'Play vs Computer', host: 'Host online game', join: 'Join with code', joinBtn: 'Join', back: 'Back',
      intro: 'You and your friend each get a secret character from the same board of 24. Take turns asking yes/no questions, flip down everyone it can’t be, and guess first!',
      how: 'How to play',
      howText: 'On your turn, ask ONE question: tap a quick question (it’s answered automatically and truthfully) or type your own (your friend answers Yes or No). Then tap cards to flip down the characters that don’t match, and press End turn. When you think you know, press Make a guess and tap a card. Right = you win. Wrong = you lose!',
      roomCode: 'Room code', copy: 'Copy', copied: 'Copied!', shareCode: 'Share this code. Your friend opens Guess My Character and chooses “Join with code”.',
      connecting: 'Connecting…', joinFail: 'Could not connect. Check the code and try again.', netFail: 'Online play could not start on this network.', lost: 'Your friend left the game.',
      yourSecret: 'Your secret character', askTitle: 'Ask a question', ask: 'Ask', typeQ: 'Type your own question…', endTurn: 'End turn', guessBtn: 'Make a guess', stopGuess: 'Cancel guess',
      yourTurn: 'Your turn: ask a question', yourTurnFlip: 'Flip down who it can’t be, then end your turn', theirTurn: 'Your friend’s turn…', cpuTurn: 'Computer is thinking…',
      waitAns: 'Waiting for the answer…', pickGuess: 'Tap the character you think they have', oppLeft: 'They have {n} cards left standing', cpuLeft: 'Computer has {n} cards left standing',
      theyAsk: 'Your friend asks:', yes: 'Yes', no: 'No', unsure: 'Not sure', youAsked: 'You', they: 'Friend', cpu: 'Computer',
      guessQ: 'Guess {n}?', guessWarn: 'If you are wrong, you lose!', cancel: 'Cancel', guessIt: 'Guess!',
      youWin: 'You win! 🎉', youLose: 'You lose…', winText: 'You guessed right: it was {n}!', loseWrong: 'Oops, it wasn’t {n}.', loseThey: 'They guessed your character {n}!',
      theyWrong: 'They guessed {n}, but that was wrong!', yours: 'Yours', theirs: 'Theirs', menu: 'Menu', again: 'Play again', guessed: 'guessed', waitHost: 'Waiting for the host…',
      flipHint: 'Tip: tap cards to flip them down.', species: 'Is it a {s}?',
    },
    zh: {
      home: '← Mini gameS', title: '猜猜我是谁', vsCpu: '对战电脑', host: '创建联机房间', join: '输入房间码加入', joinBtn: '加入', back: '返回',
      intro: '你和朋友各自从同一组24个角色里抽到一个秘密角色。轮流问“是/不是”的问题，把不可能的角色翻下去，先猜中的人赢！',
      how: '玩法',
      howText: '轮到你时，只能问一个问题：点快捷问题（自动如实回答），或者自己输入问题（由朋友回答“是”或“不是”）。然后点卡片把不符合的角色翻下去，再按“结束回合”。觉得知道答案时，按“我要猜”，再点一张卡片。猜对就赢，猜错就输！',
      roomCode: '房间码', copy: '复制', copied: '已复制！', shareCode: '把房间码发给朋友，让他打开“猜猜我是谁”并选择“输入房间码加入”。',
      connecting: '连接中……', joinFail: '连接失败，请检查房间码后重试。', netFail: '当前网络无法开始联机。', lost: '朋友离开了游戏。',
      yourSecret: '你的秘密角色', askTitle: '提问', ask: '问', typeQ: '输入你自己的问题……', endTurn: '结束回合', guessBtn: '我要猜', stopGuess: '取消猜测',
      yourTurn: '轮到你：问一个问题', yourTurnFlip: '把不可能的角色翻下去，然后结束回合', theirTurn: '轮到朋友……', cpuTurn: '电脑正在思考……',
      waitAns: '等待回答……', pickGuess: '点一下你认为对方拥有的角色', oppLeft: '对方还剩 {n} 张卡站着', cpuLeft: '电脑还剩 {n} 张卡站着',
      theyAsk: '朋友问：', yes: '是', no: '不是', unsure: '不确定', youAsked: '你', they: '朋友', cpu: '电脑',
      guessQ: '猜「{n}」？', guessWarn: '猜错就输了哦！', cancel: '取消', guessIt: '就猜它！',
      youWin: '你赢了！🎉', youLose: '你输了……', winText: '猜对了：是「{n}」！', loseWrong: '哎呀，不是「{n}」。', loseThey: '对方猜中了你的角色「{n}」！',
      theyWrong: '对方猜了「{n}」，可是猜错了！', yours: '你的', theirs: '对方的', menu: '菜单', again: '再来一局', guessed: '猜了', waitHost: '等待房主……',
      flipHint: '提示：点卡片可以把它翻下去。', species: '它是{s}吗？',
    },
  };
  let lang = (() => { try { return localStorage.getItem('moonpot-lang') || 'en'; } catch (e) { return 'en'; } })();
  const t = (k, p) => { let s = S[lang][k] || S.en[k] || k; for (const x in p || {}) s = s.replace('{' + x + '}', p[x]); return s; };
  const tr = o => o ? (o[lang] || o.en) : '';
  function applyLang() {
    $$('[data-t]').forEach(e => e.textContent = t(e.dataset.t));
    $$('[data-ph]').forEach(e => e.placeholder = t(e.dataset.ph));
    $('#langBtn').textContent = lang === 'en' ? '中文' : 'English';
    document.title = t('title'); document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    if (G) { buildBoard(); buildAsk(); renderLog(); refresh(); }
  }
  $('#langBtn').onclick = () => { lang = lang === 'en' ? 'zh' : 'en'; try { localStorage.setItem('moonpot-lang', lang); } catch (e) {} applyLang(); };
  let toastT; const toast = (s, ms) => { const e = $('#toast'); e.textContent = s; e.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('show'), ms || 2600); };
  const show = id => $$('.screen').forEach(s => s.classList.toggle('show', s.id === id));
  const overlay = (id, on) => $('#' + id).classList.toggle('show', on);

  /* ---------------- characters ---------------- */
  const NAMES = [['Mochi', '麻糬'], ['Pip', '皮普'], ['Biscuit', '饼干'], ['Luna', '露娜'], ['Tofu', '豆腐'], ['Clover', '三叶草'], ['Maple', '枫糖'], ['Peanut', '花生'],
    ['Sunny', '阳阳'], ['Bubbles', '泡泡'], ['Cocoa', '可可'], ['Pickle', '小泡菜'], ['Hazel', '榛子'], ['Nori', '海苔'], ['Waffles', '华夫'], ['Juniper', '杜松'],
    ['Poppy', '小花'], ['Ziggy', '齐齐'], ['Basil', '罗勒'], ['Marble', '弹珠'], ['Taro', '芋头'], ['Dumpling', '饺子'], ['Olive', '橄榄'], ['Sprout', '豆芽'],
    ['Pudding', '布丁'], ['Button', '纽扣'], ['Comet', '彗星'], ['Kiwi', '奇异果'], ['Noodle', '面条'], ['Pebble', '石子']];
  const FAM = {
    pink: { n: { en: 'pink', zh: '粉色' }, c: ['#f7b6d2', '#ff9fc0'] }, purple: { n: { en: 'purple', zh: '紫色' }, c: ['#c9b8ff', '#9a7ae8'] },
    blue: { n: { en: 'blue', zh: '蓝色' }, c: ['#8ed1fc', '#5b8ee6'] }, green: { n: { en: 'green', zh: '绿色' }, c: ['#7cc46a', '#6fc3a8'] },
    yellow: { n: { en: 'orange or yellow', zh: '橙色或黄色' }, c: ['#f2a65a', '#ffd95a', '#e8743b'] }, brown: { n: { en: 'brown', zh: '棕色' }, c: ['#9b6a46', '#c98b5a'] },
    white: { n: { en: 'white or grey', zh: '白色或灰色' }, c: ['#f8f8f4', '#bdb6b0'] },
  };
  const MAGIC = ['dragon', 'sprite', 'slime', 'ghost'], GLASSES = ['glasses', 'shades', 'monocle', 'starglasses'], MARKS = ['freckles', 'mustache', 'bandaid', 'stars'],
    WINGS = ['bfwings', 'fairywings', 'dragonwings'], CAPES = ['scarf', 'cape', 'leafcape'], BAGS = ['backpack', 'balloon'];
  const APRONS = ['#e8584f', '#5b8ee6', '#7cc46a', '#ffd27a', '#c9b8ff', '#f7b6c8'];
  function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 1000003) / 1000003; }; }
  function makeBoard(seed) {
    const r = rng(seed), pick = a => a[Math.floor(r() * a.length)];
    const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const names = shuffle(NAMES), sp = shuffle(SPECIES).concat(shuffle(SPECIES)), fams = Object.keys(FAM);
    const hats = HATS.filter(h => h.id !== 'none').map(h => h.id);
    return Array.from({ length: 24 }, (_, i) => {
      const s = sp[i], fam = fams[(i + Math.floor(r() * 3)) % fams.length];
      const q = r(), b = r();
      return {
        id: i, name: { en: names[i][0], zh: names[i][1] }, fam,
        look: { species: s.id, body: pick(FAM[fam].c), acc: s.acc, apron: r() < 0.4 ? pick(APRONS) : 'none', hat: r() < 0.55 ? pick(hats) : 'none',
          face: q < 0.27 ? pick(GLASSES) : q < 0.5 ? pick(MARKS) : 'none', back: b < 0.22 ? pick(WINGS) : b < 0.38 ? pick(CAPES) : b < 0.5 ? pick(BAGS) : 'none', eyes: pick(EYES).id },
      };
    });
  }
  // quick questions: answered automatically from the real secret, so nobody can fib
  const QS = [
    { id: 'animal', q: { en: 'Is it an animal?', zh: '是动物吗？' }, f: c => !MAGIC.includes(c.look.species) && c.look.species !== 'human' },
    { id: 'magic', q: { en: 'Is it a magical creature?', zh: '是魔法生物吗？' }, f: c => MAGIC.includes(c.look.species) },
    { id: 'hat', q: { en: 'Wearing a hat?', zh: '戴着帽子吗？' }, f: c => c.look.hat !== 'none' },
    { id: 'glasses', q: { en: 'Wearing glasses?', zh: '戴着眼镜吗？' }, f: c => GLASSES.includes(c.look.face) },
    { id: 'marks', q: { en: 'Freckles, mustache, bandage or stars on its face?', zh: '脸上有雀斑、胡子、创可贴或星星吗？' }, f: c => MARKS.includes(c.look.face) },
    { id: 'wings', q: { en: 'Does it have wings?', zh: '有翅膀吗？' }, f: c => WINGS.includes(c.look.back) },
    { id: 'cape', q: { en: 'Wearing a scarf or cape?', zh: '戴着围巾或披风吗？' }, f: c => CAPES.includes(c.look.back) },
    { id: 'bag', q: { en: 'Carrying a backpack or balloon?', zh: '背着背包或拿着气球吗？' }, f: c => BAGS.includes(c.look.back) },
    { id: 'apron', q: { en: 'Wearing an apron?', zh: '穿着围裙吗？' }, f: c => c.look.apron !== 'none' },
    { id: 'eyes', q: { en: 'Are its eyes closed?', zh: '眼睛是闭着的吗？' }, f: c => ['happy', 'sleepy'].includes(c.look.eyes) },
    ...Object.keys(FAM).map(k => ({ id: 'col:' + k, q: { en: `Is it mostly ${FAM[k].n.en}?`, zh: `主要是${FAM[k].n.zh}的吗？` }, f: c => c.fam === k })),
  ];
  const spName = id => tr((SPECIES.find(s => s.id === id) || {}).n);
  function qText(q) {
    if (q.text) return q.text;
    if (q.id.startsWith('sp:')) return t('species', { s: spName(q.id.slice(3)) });
    return tr(QS.find(x => x.id === q.id).q);
  }
  function qAnswer(q, c) {
    if (q.id.startsWith('sp:')) return c.look.species === q.id.slice(3);
    return QS.find(x => x.id === q.id).f(c);
  }

  /* ---------------- drawing ---------------- */
  function cardCanvas(c, w, h) {
    const cv = document.createElement('canvas'); cv.width = w * 2; cv.height = h * 2;
    const x = cv.getContext('2d'); x.scale(2, 2);
    Art.drawChar(x, c.look, w / 2, h - 8, Math.min(w, h) * 0.82, { t: c.id * 1.3, fy: 1 });
    return cv;
  }
  function fillBig(el, c) { el.innerHTML = ''; if (!c) return; el.appendChild(cardCanvas(c, 110, 110)); const n = document.createElement('div'); n.textContent = tr(c.name); el.appendChild(n); }

  /* ---------------- game state ----------------
     G.turn: 'me' | 'them'.  G.stage: 'ask' (may ask), 'wait' (waiting for answer), 'flip' (asked, now flip/end), 'over'. */
  let G = null, mode = null;
  function newGame(seed, mine, theirs, meFirst) {
    G = { seed, board: makeBoard(seed), mine, theirs, down: new Set(), turn: meFirst ? 'me' : 'them', stage: 'ask', log: [], guessing: false, oppLeft: 24, cpuCands: null };
    if (mode === 'cpu') G.cpuCands = G.board.map(c => c.id);
    buildBoard(); buildAsk(); renderLog(); fillBig($('#mySecret'), G.board[mine]);
    overlay('over', false); overlay('answer', false); overlay('confirm', false);
    show('game'); addLog('sys', t('flipHint')); refresh();
    if (G.turn === 'them' && mode === 'cpu') setTimeout(cpuTurn, 900);
  }
  function buildBoard() {
    const b = $('#board'); b.innerHTML = '';
    G.board.forEach(c => {
      const d = document.createElement('div'); d.className = 'pc' + (G.down.has(c.id) ? ' down' : ''); d.dataset.id = c.id;
      d.appendChild(cardCanvas(c, 120, 110));
      const n = document.createElement('div'); n.className = 'nm'; n.textContent = tr(c.name); d.appendChild(n);
      const bk = document.createElement('div'); bk.className = 'back'; bk.textContent = '?'; d.appendChild(bk);
      d.onclick = () => cardTap(c.id, d);
      b.appendChild(d);
    });
  }
  function buildAsk() {
    $('#chips').innerHTML = QS.map(q => `<button data-q="${q.id}">${tr(q.q)}</button>`).join('');
    const species = [...new Set(G.board.map(c => c.look.species))];
    $('#spSel').innerHTML = species.map(s => `<option value="${s}">${t('species', { s: spName(s) })}</option>`).join('');
    $('#textRow').style.display = mode === 'cpu' ? 'none' : '';
  }
  function cardTap(id, d) {
    if (G.stage === 'over') return;
    if (G.guessing) { if (G.down.has(id)) return; $('#confirmQ').textContent = t('guessQ', { n: tr(G.board[id].name) }); fillBig($('#confirmCard'), G.board[id]); G.pending = id; overlay('confirm', true); return; }
    if (G.down.has(id)) G.down.delete(id); else G.down.add(id);
    d.classList.toggle('down', G.down.has(id));
    send({ t: 'left', n: 24 - G.down.size });
  }
  function refresh() {
    if (!G) return;
    const my = G.turn === 'me' && G.stage !== 'over';
    let st = '';
    if (G.stage === 'over') st = '';
    else if (G.guessing) st = t('pickGuess');
    else if (my) st = G.stage === 'ask' ? t('yourTurn') : G.stage === 'wait' ? t('waitAns') : t('yourTurnFlip');
    else st = mode === 'cpu' ? t('cpuTurn') : t('theirTurn');
    $('#status').textContent = st; $('#status').classList.toggle('mine', my);
    $('#askBox').classList.toggle('off', !(my && G.stage === 'ask' && !G.guessing));
    $('#btnEnd').disabled = !(my && G.stage === 'flip' && !G.guessing);
    $('#btnGuess').disabled = !(my && G.stage !== 'wait');
    $('#btnGuess').textContent = G.guessing ? t('stopGuess') : t('guessBtn');
    $('#board').classList.toggle('guessing', !!G.guessing);
    const left = mode === 'cpu' ? G.cpuCands.length : G.oppLeft;
    $('#oppLeft').textContent = t(mode === 'cpu' ? 'cpuLeft' : 'oppLeft', { n: left });
  }
  function addLog(who, html) { G.log.push({ who, html }); renderLog(); }
  function renderLog() { const l = $('#log'); l.innerHTML = G.log.map(e => `<div class="${e.who}">${e.html}</div>`).join(''); l.scrollTop = l.scrollHeight; }
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ansHtml = a => a === 'yes' ? `<b class="y">${t('yes')}</b>` : a === 'no' ? `<b class="n">${t('no')}</b>` : `<b>${t('unsure')}</b>`;
  const otherName = () => mode === 'cpu' ? t('cpu') : t('they');

  /* ---------------- my actions ---------------- */
  function ask(q) {
    if (!(G.turn === 'me' && G.stage === 'ask')) return;
    G.stage = 'wait'; G.lastQ = q; refresh();
    if (mode === 'cpu') setTimeout(() => gotAnswer(qAnswer(q, G.board[G.theirs]) ? 'yes' : 'no'), 500);
    else send({ t: 'ask', q });
  }
  function gotAnswer(a) {
    addLog('me', `${t('youAsked')}: ${esc(qText(G.lastQ))} → ${ansHtml(a)}`);
    G.stage = 'flip'; refresh();
  }
  $('#chips').addEventListener('click', e => { const b = e.target.closest('[data-q]'); if (b) ask({ id: b.dataset.q }); });
  $('#spAsk').onclick = () => ask({ id: 'sp:' + $('#spSel').value });
  const askText = () => { const v = $('#qText').value.trim(); if (!v) return; $('#qText').value = ''; ask({ text: v.slice(0, 80) }); };
  $('#textAsk').onclick = askText; $('#qText').addEventListener('keydown', e => { if (e.key === 'Enter') askText(); });
  $('#btnEnd').onclick = () => { if (G.turn !== 'me' || G.stage !== 'flip') return; G.turn = 'them'; G.stage = 'ask'; refresh(); if (mode === 'cpu') setTimeout(cpuTurn, 800); else send({ t: 'end' }); };
  $('#btnGuess').onclick = () => { G.guessing = !G.guessing; refresh(); };
  $('#confirmNo').onclick = () => { overlay('confirm', false); };
  $('#confirmYes').onclick = () => {
    overlay('confirm', false); G.guessing = false; const id = G.pending;
    addLog('me', `${t('youAsked')} ${t('guessed')} ${esc(tr(G.board[id].name))}`);
    if (mode === 'cpu') { const right = id === G.theirs; finish(right, right ? t('winText', { n: tr(G.board[id].name) }) : t('loseWrong', { n: tr(G.board[id].name) })); }
    else { G.stage = 'wait'; refresh(); send({ t: 'guess', id }); }
  };

  /* ---------------- answering typed questions ---------------- */
  $$('#answer [data-a]').forEach(b => b.onclick = () => {
    overlay('answer', false); const a = b.dataset.a;
    addLog('them', `${otherName()}: ${esc(G.theirQ.text)} → ${ansHtml(a)}`);
    send({ t: 'ans', a });
  });

  /* ---------------- end of game ---------------- */
  function finish(win, text, theirsId) {
    G.stage = 'over'; G.guessing = false; if (theirsId != null) G.theirs = theirsId; refresh();
    $('#overTitle').textContent = win ? t('youWin') : t('youLose'); $('#overText').textContent = text;
    fillBig($('#overMine'), G.board[G.mine]); fillBig($('#overTheirs'), G.theirs != null ? G.board[G.theirs] : null);
    $('#btnAgain').textContent = mode === 'client' ? t('waitHost') : t('again'); $('#btnAgain').disabled = mode === 'client';
    setTimeout(() => overlay('over', true), 500);
    if (win) confetti();
  }
  $('#btnAgain').onclick = () => { if (mode === 'cpu') startCpu(); else if (mode === 'host') startOnline(); };
  $('#btnMenu').onclick = () => { overlay('over', false); Net.close(); mode = null; G = null; show('menu'); };

  /* ---------------- computer opponent ---------------- */
  function cpuTurn() {
    if (!G || G.stage === 'over' || G.turn !== 'them') return;
    const cands = G.cpuCands.map(i => G.board[i]);
    if (cands.length === 1 || (cands.length === 2 && Math.random() < 0.5)) {
      const id = cands[Math.floor(Math.random() * cands.length)].id;
      addLog('them', `${t('cpu')} ${t('guessed')} ${esc(tr(G.board[id].name))}`);
      if (id === G.mine) finish(false, t('loseThey', { n: tr(G.board[id].name) }), G.theirs);
      else { G.cpuCands = G.cpuCands.filter(i => i !== id); addLog('sys', t('theyWrong', { n: tr(G.board[id].name) })); finish(true, t('theyWrong', { n: tr(G.board[id].name) }), G.theirs); }
      return;
    }
    // pick the question that splits the remaining cards most evenly (with a little randomness)
    const qs = QS.map(q => ({ id: q.id })).concat([...new Set(cands.map(c => c.look.species))].map(s => ({ id: 'sp:' + s })));
    let best = null, bs = 1e9;
    qs.forEach(q => { const y = cands.filter(c => qAnswer(q, c)).length; if (!y || y === cands.length) return; const sc = Math.max(y, cands.length - y) + Math.random() * 1.5; if (sc < bs) { bs = sc; best = q; } });
    const a = qAnswer(best, G.board[G.mine]);
    G.cpuCands = G.cpuCands.filter(i => qAnswer(best, G.board[i]) === a);
    addLog('them', `${t('cpu')}: ${esc(qText(best))} → ${ansHtml(a ? 'yes' : 'no')}`);
    setTimeout(() => { if (!G || G.stage === 'over') return; G.turn = 'me'; G.stage = 'ask'; refresh(); }, 700);
    refresh();
  }
  function startCpu() {
    mode = 'cpu'; const seed = (Math.random() * 1e9) | 0, r = rng(seed ^ 0x5bd1e995);
    const mine = Math.floor(r() * 24); let theirs = Math.floor(r() * 24); if (theirs === mine) theirs = (theirs + 7) % 24;
    newGame(seed, mine, theirs, Math.random() < 0.5);
  }
  $('#btnCpu').onclick = startCpu;

  /* ---------------- online ---------------- */
  function send(m) { if (mode === 'host') Net.broadcast(m); else if (mode === 'client') Net.send(m); }
  function startOnline() { // host only
    const seed = (Math.random() * 1e9) | 0, mine = Math.floor(Math.random() * 24); let theirs = Math.floor(Math.random() * 24); if (theirs === mine) theirs = (theirs + 5) % 24;
    const hostFirst = Math.random() < 0.5;
    send({ t: 'start', seed, sec: theirs, first: !hostFirst });
    newGame(seed, mine, null, hostFirst);
  }
  function onMsg(m) {
    if (!m || typeof m !== 'object') return;
    if (m.t === 'start') { mode = 'client'; newGame(m.seed | 0, (m.sec | 0) % 24, null, !!m.first); return; }
    if (!G) return;
    switch (m.t) {
      case 'ask': {
        const q = m.q || {}; if (G.turn !== 'them') return;
        if (q.text) { G.theirQ = { text: String(q.text).slice(0, 80) }; $('#ansQ').textContent = G.theirQ.text; fillBig($('#ansSecret'), G.board[G.mine]); overlay('answer', true); }
        else if (q.id && (q.id.startsWith('sp:') || QS.some(x => x.id === q.id))) { const a = qAnswer(q, G.board[G.mine]) ? 'yes' : 'no'; addLog('them', `${t('they')}: ${esc(qText(q))} → ${ansHtml(a)}`); send({ t: 'ans', a }); }
        break; }
      case 'ans': if (G.turn === 'me' && G.stage === 'wait') gotAnswer(['yes', 'no', 'unsure'].includes(m.a) ? m.a : 'unsure'); break;
      case 'end': if (G.turn === 'them') { G.turn = 'me'; G.stage = 'ask'; refresh(); toast(t('yourTurn')); } break;
      case 'left': G.oppLeft = m.n | 0; refresh(); break;
      case 'guess': {
        const id = m.id | 0, right = id === G.mine; addLog('them', `${t('they')} ${t('guessed')} ${esc(tr(G.board[id].name))}`);
        send({ t: 'result', right, mine: G.mine });
        finish(!right, right ? t('loseThey', { n: tr(G.board[id].name) }) : t('theyWrong', { n: tr(G.board[id].name) }), G.theirs);
        break; }
      case 'result': { const id = G.pending; finish(!!m.right, m.right ? t('winText', { n: tr(G.board[id].name) }) : t('loseWrong', { n: tr(G.board[id].name) }), m.mine | 0); break; }
    }
  }
  // after a guess, each side also tells the other its secret so both can see the reveal
  const _finish = finish;
  finish = function (win, text, theirsId) { _finish(win, text, theirsId); if (mode !== 'cpu') send({ t: 'reveal', mine: G.mine }); };
  const _onMsg = onMsg;
  function handle(m) { if (m && m.t === 'reveal' && G) { G.theirs = m.mine | 0; fillBig($('#overTheirs'), G.board[G.theirs]); return; } _onMsg(m); }

  $('#btnHost').onclick = () => {
    mode = 'host'; show('lobby'); $('#roomCode').textContent = '·····'; $('#lobbyMsg').textContent = t('connecting');
    Net.host({
      ready: code => { $('#roomCode').textContent = code; $('#lobbyMsg').textContent = t('shareCode'); },
      join: c => { if (Net.count > 1) { c.close(); return; } startOnline(); },
      msg: (c, m) => handle(m),
      leave: () => { if (G) { toast(t('lost'), 4000); } },
      error: e => { $('#lobbyMsg').textContent = t('netFail') + ' (' + e + ')'; },
    });
  };
  $('#btnLobbyBack').onclick = () => { Net.close(); mode = null; show('menu'); };
  $('#btnCopy').onclick = () => { try { navigator.clipboard.writeText($('#roomCode').textContent); toast(t('copied')); } catch (e) {} };
  $('#btnJoin').onclick = () => { show('joinScreen'); $('#joinMsg').textContent = ''; setTimeout(() => $('#codeInput').focus(), 50); };
  $$('[data-go]').forEach(b => b.onclick = () => show(b.dataset.go));
  function join() {
    const code = $('#codeInput').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (code.length < 4) { $('#joinMsg').textContent = t('joinFail'); return; }
    $('#joinMsg').textContent = t('connecting'); mode = 'client';
    Net.join(code, { open: () => { $('#joinMsg').textContent = t('waitHost'); }, msg: handle, close: () => { if (G) toast(t('lost'), 4000); },
      error: () => { $('#joinMsg').textContent = t('joinFail'); Net.close(); mode = null; } });
  }
  $('#btnJoinGo').onclick = join; $('#codeInput').addEventListener('keydown', e => { if (e.key === 'Enter') join(); });

  /* ---------------- confetti ---------------- */
  function confetti() {
    const cv = document.createElement('canvas'); cv.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:40'; cv.width = innerWidth; cv.height = innerHeight; document.body.appendChild(cv);
    const x = cv.getContext('2d'), P = Array.from({ length: 120 }, () => ({ x: Math.random() * cv.width, y: -20 - Math.random() * cv.height * 0.5, vy: 2 + Math.random() * 3, vx: -1 + Math.random() * 2, r: Math.random() * 6, c: ['#ffd27a', '#ff8fb1', '#8ed1fc', '#a8e8a0', '#c9b8ff'][Math.floor(Math.random() * 5)] }));
    let n = 0; (function f() { x.clearRect(0, 0, cv.width, cv.height); P.forEach(p => { p.x += p.vx; p.y += p.vy; p.r += 0.1; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.fillRect(-4, -2, 8, 4); x.restore(); }); if (n++ < 200) requestAnimationFrame(f); else cv.remove(); })();
  }

  window.GuessGame = { get G() { return G; }, get mode() { return mode; }, makeBoard, QS };
  applyLang();
})();
