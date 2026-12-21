/* Moonpot Kitchens — drawing the kitchen, explore areas, world map, HUD and effects. */
'use strict';
const Render = (() => {
  const T = 48, VH = 720; let VW = 1280; // VW grows on wide (phone) screens so the game fills them
  const { el, rr, star, shade } = Art;
  const FONT = '"Fredoka", "ZCOOL KuaiLe", "PingFang SC", "Microsoft YaHei", sans-serif';
  const f = (sz, w) => `${w || 600} ${sz}px ${FONT}`;

  const THEMES = {
    cottage: { f1: '#f3e3c8', f2: '#ead6b4', top: '#d49a62', front: '#a2704a', wall: '#8a6a58', bg: '#4a3436', edge: '#b88355' },
    river: { f1: '#d9bc8c', f2: '#cfb07e', top: '#9a7352', front: '#6e4f38', wall: '#5a4030', bg: '#14304f', edge: '#7a5a3e' },
    ice: { f1: '#e2f0fb', f2: '#d5e8f6', top: '#a8cce0', front: '#7298b2', wall: '#5b7d98', bg: '#0f2036', edge: '#8fb8d0' },
    grove: { f1: '#4a6b4c', f2: '#436345', top: '#7a5f48', front: '#544030', wall: '#2a4030', bg: '#101c18', edge: '#6a5038' },
    sky: { f1: '#f6f2ff', f2: '#ece6fc', top: '#cdbdf7', front: '#9f8ad6', wall: '#8d7ac4', bg: '#8fc8f5', edge: '#b7a4ee' },
    den: { f1: '#62423a', f2: '#573a33', top: '#8a5444', front: '#5a3028', wall: '#3a2020', bg: '#2a0f0c', edge: '#7a4434' },
  };

  /* ---------------- effects ---------------- */
  const FX = { list: [], add(o) { o.age = 0; this.list.push(o); if (this.list.length > 300) this.list.shift(); },
    update(dt) { for (const p of this.list) { p.age += dt; if (p.vx != null) { p.x += p.vx * dt; p.y += p.vy * dt; if (p.g) p.vy += p.g * dt; } } this.list = this.list.filter(p => p.age < p.life); },
    draw(ctx, ox, oy, wid) {
      for (const p of this.list) {
        if (p.w != null && wid != null && p.w !== wid) continue;
        const k = p.age / p.life, x = ox + p.x * T, y = oy + p.y * T;
        ctx.save(); ctx.globalAlpha = Math.max(0, 1 - k);
        if (p.kind === 'text') { ctx.font = f(p.size || 22, 700); ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(40,20,40,.7)'; ctx.strokeText(p.text, x, y - k * 40); ctx.fillStyle = p.col || '#ffe27a'; ctx.fillText(p.text, x, y - k * 40); }
        else if (p.kind === 'star') star(ctx, x, y, (p.r || 5) * (1 - k * 0.5), p.col || '#ffe27a');
        else if (p.kind === 'ring') { ctx.strokeStyle = p.col || '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 6 + k * (p.r || 40), 0, Math.PI * 2); ctx.stroke(); }
        else el(ctx, x, y, (p.r || 5) * (1 + k), (p.r || 5) * (1 + k), p.col || 'rgba(255,255,255,.8)');
        ctx.restore();
      }
    },
    burst(x, y, col, n, w, kind) { for (let i = 0; i < (n || 10); i++) { const a = Math.random() * Math.PI * 2, s = 1 + Math.random() * 2.5; this.add({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, g: 3, life: 0.6 + Math.random() * 0.4, r: 3 + Math.random() * 3, col, w, kind: kind || 'dot' }); } },
  };

  /* ---------------- shared text helpers ---------------- */
  function wrap(ctx, text, maxW) {
    const out = []; const cjk = /[　-鿿＀-￯]/.test(text);
    const tokens = cjk ? [...text] : text.split(' ');
    let line = '';
    for (const tk of tokens) { const test = line ? (cjk ? line + tk : line + ' ' + tk) : tk; if (ctx.measureText(test).width > maxW && line) { out.push(line); line = tk; } else line = test; }
    if (line) out.push(line); return out;
  }
  function panel(ctx, x, y, w, h, fill, stroke) { rr(ctx, x, y, w, h, 16, fill || 'rgba(255,250,242,.95)', stroke || '#8a6a8f', 3); }
  function txt(ctx, s, x, y, sz, col, align, w) { ctx.font = f(sz, w); ctx.fillStyle = col || '#4a3450'; ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y); }
  function otxt(ctx, s, x, y, sz, col, align) { ctx.font = f(sz, 700); ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = sz / 4; ctx.strokeStyle = 'rgba(50,25,55,.85)'; ctx.strokeText(s, x, y); ctx.fillStyle = col || '#fff'; ctx.fillText(s, x, y); }

  /* ================= KITCHEN ================= */
  let darkCanvas = null;
  function kitchen(ctx, W, players, view) {
    const K = Kitchen.kdef(W.kid), th = THEMES[K.theme], t = view.t;
    const ox = Math.round((VW - W.w * T) / 2), oy = Math.round(100 + (VH - 100 - W.h * T) / 2);
    // background
    drawBackdrop(ctx, K.theme, t);
    // floor + void
    for (let y = 0; y < W.h; y++) for (let x = 0; x < W.w; x++) {
      const c = W.grid[y][x], X = ox + x * T, Y = oy + y * T;
      if (c === ' ') { voidTile(ctx, K.theme, X, Y, t, x, y); continue; }
      if (c === '~' || c === '=') { voidTile(ctx, K.theme, X, Y, t, x, y); const open = (c === '~') === (W.bridge === 0); const warn = open && W.bt > 7 && Math.sin(t * 20) > 0;
        if (open) { rr(ctx, X + 1, Y + 6, T - 2, T - 12, 4, warn ? '#e8b46a' : '#b88a5a', '#6e4f38', 2); for (let i = 1; i < 4; i++) { ctx.strokeStyle = '#8a6440'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(X + i * 12, Y + 8); ctx.lineTo(X + i * 12, Y + T - 8); ctx.stroke(); } }
        else { ctx.globalAlpha = 0.35; rr(ctx, X + 4, Y + 10, T - 8, T - 20, 4, '#b88a5a'); ctx.globalAlpha = 1; }
        continue; }
      ctx.fillStyle = (x + y) % 2 ? th.f1 : th.f2; ctx.fillRect(X, Y, T, T);
      if (c === 'i') { ctx.fillStyle = 'rgba(170,225,255,.75)'; ctx.fillRect(X, Y, T, T); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X + 8, Y + 30); ctx.lineTo(X + 20, Y + 18); ctx.moveTo(X + 26, Y + 40); ctx.lineTo(X + 40, Y + 26); ctx.stroke(); }
      if (c === 'v') { const vs = Kitchen.ventState(W, y * 26 + x); el(ctx, X + 24, Y + 24, 18, 14, '#2a1410', '#1a0a08', 2); el(ctx, X + 24, Y + 24, 12, 9, vs ? (vs === 2 ? '#ffb84a' : (Math.sin(t * 16) > 0 ? '#ff6a2a' : '#a8341a')) : '#5a2016');
        if (vs === 2) { for (let i = 0; i < 4; i++) el(ctx, X + 24 + Math.sin(t * 20 + i) * 8, Y + 20 - ((t * 3 + i * 0.25) % 1) * 40, 6, 6, `rgba(255,${150 + i * 20},60,.8)`); } }
      if (c === 'T') { const g = 0.5 + Math.sin(t * 3) * 0.2; el(ctx, X + 24, Y + 26, 19, 13, `rgba(140,255,210,${g})`, '#9fffe0', 2); el(ctx, X + 24, Y + 26, 11, 7, 'rgba(255,255,255,.5)'); }
    }
    // shadow line under walls
    // stations + players y-sorted by row
    const byRow = {}; players.forEach(p => { const r = Math.min(W.h - 1, Math.max(0, Math.floor(p.y - 0.15))); (byRow[r] = byRow[r] || []).push(p); });
    for (let y = 0; y < W.h; y++) {
      for (let x = 0; x < W.w; x++) { const c = W.grid[y][x]; if ('. ~=ivT1234'.includes(c)) continue; station(ctx, W, K, th, c, x, y, ox + x * T, oy + y * T, t); }
      (byRow[y] || []).sort((a, b) => a.y - b.y).forEach(p => drawPlayer(ctx, p, ox, oy, t, view));
    }
    // fires on top
    for (const k in W.st) { const s = W.st[k]; if (s.fire > 0) Art.fire(ctx, ox + (k % 26) * T + 24, oy + Math.floor(k / 26) * T + 14, 44, t, s.fire); }
    // spray
    players.forEach(p => { if (p.act === 'spray') { for (let i = 0; i < 6; i++) { const d = 0.5 + ((t * 4 + i / 6) % 1) * 2.2; el(ctx, ox + (p.x + p.fx * d + Math.sin(i * 7 + t * 9) * 0.15) * T, oy + (p.y - 0.4 + p.fy * d) * T, 6 + d * 3, 6 + d * 3, 'rgba(235,245,255,.7)'); } } });
    // wind streaks
    if (W.gust && (W.gust.on || W.gust.warn)) {
      ctx.save(); ctx.globalAlpha = W.gust.on ? 0.75 : 0.3 + 0.3 * Math.sin(t * 10);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (let i = 0; i < 26; i++) { const sx = ((i * 97 + t * 400 * (W.gust.dx || 0.001)) % W.w * T + W.w * T) % (W.w * T), sy = ((i * 53 + t * 400 * (W.gust.dy || 0.001)) % (W.h * T) + W.h * T) % (W.h * T);
        ctx.beginPath(); ctx.moveTo(ox + sx, oy + sy); ctx.lineTo(ox + sx - (W.gust.dx || 0) * 30, oy + sy - (W.gust.dy || 0) * 30); ctx.stroke(); }
      ctx.restore();
      if (W.gust.warn) { const a = Math.atan2(W.gust.dy, W.gust.dx); ctx.save(); ctx.translate(VW / 2, oy + W.h * T / 2); ctx.rotate(a); ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t * 12); Art.tri(ctx, [60, 0, -20, -40, -20, 40], 'rgba(255,255,255,.8)'); ctx.restore(); }
    }
    FX.draw(ctx, ox, oy, W.team);
    // darkness
    if (K.challenge === 'dark') {
      if (!darkCanvas) { darkCanvas = document.createElement('canvas'); darkCanvas.width = VW; darkCanvas.height = VH; }
      const d = darkCanvas.getContext('2d'); d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, VW, VH); d.fillStyle = 'rgba(8,10,30,.9)'; d.fillRect(0, 0, VW, VH);
      d.globalCompositeOperation = 'destination-out';
      const hole = (x, y, r) => { const g = d.createRadialGradient(x, y, r * 0.3, x, y, r); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); d.fillStyle = g; d.beginPath(); d.arc(x, y, r, 0, Math.PI * 2); d.fill(); };
      players.forEach(p => hole(ox + p.x * T, oy + (p.y - 0.4) * T, 170 + Math.sin(t * 3 + p.slot) * 6));
      for (const k in W.st) { const s = W.st[k], c = W.grid[Math.floor(k / 26)][k % 26]; if (s.fire > 0 || c === 'D' || (s.item && s.item.st === 'cooking')) hole(ox + (k % 26) * T + 24, oy + Math.floor(k / 26) * T + 24, 70); }
      W.tele.forEach(k => hole(ox + (k % 26) * T + 24, oy + Math.floor(k / 26) * T + 24, 60));
      // glowing mushrooms along walls
      ctx.drawImage(darkCanvas, 0, 0);
      for (let i = 0; i < 18; i++) { const x = (i * 211) % VW, y = 110 + (i * 137) % (VH - 120); el(ctx, x, y, 2, 2, `rgba(180,255,200,${0.4 + 0.4 * Math.sin(t * 2 + i)})`); }
    }
    hud(ctx, W, K, view);
  }
  function drawBackdrop(ctx, theme, t) {
    const th = THEMES[theme]; const g = ctx.createLinearGradient(0, 0, 0, VH);
    if (theme === 'sky') { g.addColorStop(0, '#7fb8f0'); g.addColorStop(1, '#ffd6ec'); }
    else if (theme === 'den') { g.addColorStop(0, '#1a0806'); g.addColorStop(1, '#4a140c'); }
    else if (theme === 'river') { g.addColorStop(0, '#0d1f3a'); g.addColorStop(1, '#1e3f66'); }
    else { g.addColorStop(0, shade(th.bg, -0.2)); g.addColorStop(1, th.bg); }
    ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    if (theme === 'sky') for (let i = 0; i < 8; i++) { const x = ((i * 190 + t * 12) % (VW + 200)) - 100, y = 140 + (i * 83) % 520; el(ctx, x, y, 60, 18, 'rgba(255,255,255,.6)'); el(ctx, x + 30, y - 10, 36, 18, 'rgba(255,255,255,.6)'); }
    if (theme === 'river' || theme === 'grove') for (let i = 0; i < 30; i++) el(ctx, (i * 173) % VW, (i * 97) % VH, 1.5, 1.5, `rgba(255,255,220,${0.3 + 0.3 * Math.sin(t + i)})`);
  }
  function voidTile(ctx, theme, X, Y, t, x, y) {
    if (theme === 'river') { ctx.fillStyle = '#1f4f7a'; ctx.fillRect(X, Y, T, T); ctx.strokeStyle = 'rgba(160,220,255,.35)'; ctx.lineWidth = 2; ctx.beginPath(); const o = Math.sin(t * 2 + x + y) * 4; ctx.moveTo(X + 6, Y + 18 + o); ctx.quadraticCurveTo(X + 24, Y + 12 + o, X + 42, Y + 18 + o); ctx.stroke();
      if ((x * 7 + y * 3) % 5 === 0) { el(ctx, X + 24, Y + 32 + Math.sin(t * 1.5 + x) * 3, 7, 7, 'rgba(255,190,90,.25)'); rr(ctx, X + 19, Y + 26 + Math.sin(t * 1.5 + x) * 3, 10, 12, 4, '#e8584f'); el(ctx, X + 24, Y + 32 + Math.sin(t * 1.5 + x) * 3, 3, 4, '#ffd27a'); } return; }
    if (theme === 'sky') { ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(X, Y, T, T); el(ctx, X + 24, Y + 30, 22, 8, 'rgba(255,255,255,.35)'); return; }
    if (theme === 'den') { ctx.fillStyle = '#7a1c0c'; ctx.fillRect(X, Y, T, T); el(ctx, X + 24, Y + 24, 16 + Math.sin(t * 3 + x) * 3, 10, '#ff7a2a'); return; }
  }
  function station(ctx, W, K, th, c, x, y, X, Y, t) {
    const s = W.st[y * 26 + x] || {};
    if (c === 'x') { // decorative wall
      rr(ctx, X, Y - 10, T, T + 10, 4, th.wall); if (K.theme === 'grove') { el(ctx, X + 24, Y - 4, 22, 16, '#2f5a3a'); el(ctx, X + 14, Y + 10, 6, 5, `rgba(120,255,190,${0.5 + 0.3 * Math.sin(t * 2 + x)})`); } return;
    }
    const lift = 10;
    // counter body
    ctx.fillStyle = th.front; ctx.fillRect(X, Y + T - lift, T, lift);
    rr(ctx, X, Y - lift, T, T, 3, th.top); ctx.strokeStyle = 'rgba(0,0,0,.12)'; ctx.lineWidth = 1; ctx.strokeRect(X + 0.5, Y - lift + 0.5, T - 1, T - 1);
    const cx = X + 24, cy = Y + 24 - lift;
    const crate = K.crates[c];
    if (crate) { rr(ctx, X + 4, Y - lift + 4, T - 8, T - 8, 5, '#c08a52', '#7a5232', 2); ctx.strokeStyle = '#94683e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X + 6, cy); ctx.lineTo(X + T - 6, cy); ctx.stroke(); Art.drawIng(ctx, crate, false, cx, cy, 13, t); return; }
    switch (c) {
      case 'C': rr(ctx, X + 6, Y - lift + 8, T - 12, T - 16, 5, '#f0d6a8', '#b8905a', 2); ctx.fillStyle = '#b8905a'; ctx.beginPath(); ctx.arc(X + T - 12, Y - lift + 14, 2, 0, 7); ctx.fill(); break;
      case 'S': case 'F': rr(ctx, X + 4, Y - lift + 4, T - 8, T - 8, 6, '#3a3a48'); { const hot = s.item && s.item.st === 'cooking'; ctx.strokeStyle = hot ? `rgba(255,${120 + 60 * Math.sin(t * 10)},60,1)` : '#555566'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, 13, 0, 7); ctx.stroke(); } break;
      case 'O': rr(ctx, X + 3, Y - lift + 2, T - 6, T - 4, 6, '#b5523a', '#7a3020', 2); rr(ctx, X + 9, Y - lift + 20, T - 18, 16, 4, s.item && s.item.st === 'cooking' ? `rgba(255,170,60,${0.7 + 0.3 * Math.sin(t * 8)})` : '#3a2020'); ctx.fillStyle = '#7a3020'; for (let i = 0; i < 3; i++) ctx.fillRect(X + 8 + i * 12, Y - lift + 6, 8, 3); break;
      case 'W': rr(ctx, X + 5, Y - lift + 6, T - 10, T - 12, 8, '#9fd8f0', '#5a9ab8', 2); el(ctx, cx, cy + 2, 12, 8, '#6cc0e8'); rr(ctx, cx - 2, Y - lift + 2, 4, 10, 2, '#b8c0cc');
        for (let i = 0; i < Math.min(s.n || 0, 4); i++) Art.drawPlate(ctx, [], cx, cy - i * 3, 12, t, true); if (s.n > 0) { if (s.p > 0) Art.bar(ctx, cx, Y - lift - 6, 36, s.p, '#8ed1fc'); Art.badge(ctx, X + T - 8, Y - lift + 6, s.n); } break;
      case 'P': for (let i = 0; i < Math.min(s.n || 0, 6); i++) Art.drawPlate(ctx, [], cx, cy + 6 - i * 3, 15, t); if (s.n > 1) Art.badge(ctx, X + T - 8, Y - lift + 6, s.n); break;
      case 'R': rr(ctx, X + 5, Y - lift + 5, T - 10, T - 10, 6, '#d8c8b0', '#a89070', 2); for (let i = 0; i < Math.min(s.n || 0, 5); i++) Art.drawPlate(ctx, [], cx, cy + 4 - i * 3, 14, t, true); if (s.n > 1) Art.badge(ctx, X + T - 8, Y - lift + 6, s.n); break;
      case 'D': { const g = 0.55 + 0.25 * Math.sin(t * 3); rr(ctx, X + 2, Y - lift + 2, T - 4, T - 4, 6, `rgba(255,220,120,${g})`, '#e0a030', 2);
        ctx.fillStyle = '#7a5232'; for (let i = 0; i < 3; i++) { const yy = Y - lift + 10 + ((t * 30 + i * 12) % 30); ctx.fillRect(X + 8, yy, T - 16, 2); }
        star(ctx, cx, cy, 9, '#fff6c0', '#e0a030'); break; }
      case 'B': el(ctx, cx, cy + 4, 15, 15, '#6b7a8a', '#3a4450', 2); el(ctx, cx, cy, 13, 6, '#2a3038'); ctx.fillStyle = '#9aa8b8'; ctx.fillRect(cx - 2, cy + 6, 4, 10); break;
    }
    if (s.item) Art.drawItem(ctx, s.item, cx, cy - (s.item.t === 'pot' || s.item.t === 'pan' || s.item.t === 'tin' ? 0 : 2), 16, t);
  }
  function drawPlayer(ctx, p, ox, oy, t, view) {
    const X = ox + p.x * T, Y = oy + p.y * T + 6;
    if (p.stun > 0) ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 30);
    Art.drawChar(ctx, p.ch, X, Y, 46, { fx: p.fx, fy: p.fy, t: t + p.slot, moving: p.mv, held: p.held });
    ctx.globalAlpha = 1;
    if (p.act === 'chop' || p.act === 'wash') { const a = Math.sin(t * 22); ctx.save(); ctx.translate(X + p.fx * 22, Y - 30 + p.fy * 10); ctx.rotate(a * 0.6); ctx.font = '18px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(p.act === 'chop' ? '🔪' : '🫧', 0, 0); ctx.restore(); }
    if (p.stun > 0) for (let i = 0; i < 3; i++) star(ctx, X + Math.cos(t * 6 + i * 2.1) * 14, Y - 58 + Math.sin(t * 6 + i * 2.1) * 4, 4, '#ffe27a');
    // name tag
    const nm = p.ch.name || (t_('p') + (p.slot + 1));
    ctx.font = f(13, 700); const w = ctx.measureText(nm).width + 14;
    const col = view.teamCols ? view.teamCols[p.team] : ['#e8584f', '#5b8ee6', '#7cc35a', '#f2a65a'][p.slot % 4];
    rr(ctx, X - w / 2, Y - 74, w, 18, 9, col); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(nm, X, Y - 65);
    if (view.me && view.me.includes(p.slot)) { Art.tri(ctx, [X - 5, Y - 54, X + 5, Y - 54, X, Y - 49], col); }
  }
  const t_ = k => t(k);

  function hud(ctx, W, K, view) {
    const t0 = view.t;
    // orders (drawn larger on phones)
    const Z = view.touch ? 1.45 : 1;
    ctx.save(); ctx.scale(Z, Z);
    let x = 12;
    W.orders.forEach((o, i) => {
      const R = RECIPES[o.r], w = 60 + R.c.reduce((n, c) => n + (c.includes(':') ? c.split(':')[1].split(',').length : 1), 0) * 26;
      const cw = Math.max(150, w), fr = o.t / o.max;
      const shake = fr < 0.2 ? Math.sin(t0 * 30) * 2 : 0;
      ctx.save(); ctx.translate(x + shake, 8);
      panel(ctx, 0, 0, cw, 84, 'rgba(255,250,242,.96)', fr < 0.2 ? '#e8584f' : '#8a6a8f');
      Art.drawPlate(ctx, R.c, 30, 32, 20, t0);
      txt(ctx, tr(R.n), 56, 17, 14, '#4a3450', 'left', 700);
      Art.drawRecipeHints(ctx, o.r, 56 + (cw - 66) / 2, 48, 24, t0);
      rr(ctx, 8, 70, cw - 16, 8, 4, '#e6dcef'); rr(ctx, 8, 70, (cw - 16) * fr, 8, 4, fr > 0.5 ? '#7cc35a' : fr > 0.2 ? '#f2b84a' : '#e8584f');
      ctx.restore();
      x += cw + 8;
    });
    ctx.restore();
    // timer & score
    const tm = Math.ceil(W.time), mm = Math.floor(tm / 60), ss = String(tm % 60).padStart(2, '0');
    ctx.save(); const RX0 = VW - (view.hudR || 0); ctx.translate(RX0, 0); ctx.scale(Z, Z); ctx.translate(-RX0, 0);
    const RX = RX0; // leaves room for the phone pause button
    panel(ctx, RX - 200, 8, 188, 84);
    txt(ctx, '⏱ ' + mm + ':' + ss, RX - 186, 32, 24, W.time < 30 && Math.sin(t0 * 8) > 0 ? '#e8584f' : '#4a3450', 'left', 700);
    txt(ctx, '★ ' + W.score, RX - 186, 66, 24, '#d08a10', 'left', 700);
    if (view.other != null) { txt(ctx, (view.otherName || '') + ' ' + view.other, RX - 24, 66, 16, '#8a6a8f', 'right', 700); }
    if (view.teamLabel) txt(ctx, view.teamLabel, RX - 24, 32, 15, view.teamColor || '#8a6a8f', 'right', 700);
    ctx.restore();
  }

  /* ================= EXPLORE ================= */
  const ET = {
    meadow: { g1: '#a9da8a', g2: '#a1d382', path: '#ecd7a4', water: '#7cc6e8', tree: '#5fae5a', tree2: '#4f9a4a', trunk: '#8a6040', tint: null },
    river: { g1: '#8fc79a', g2: '#87bf92', path: '#e4cf9c', water: '#2e7aa8', tree: '#3f8f6a', tree2: '#357a5a', trunk: '#6e4f38', tint: 'rgba(40,30,90,.28)' },
    cave: { g1: '#6a6788', g2: '#625f80', path: '#8682a6', water: '#4fd1e0', tree: '#6b5a9a', tree2: '#5a4a88', trunk: '#3a3050', tint: 'rgba(10,10,40,.35)' },
    woods: { g1: '#466e50', g2: '#41684b', path: '#9a8a66', water: '#3a8aa0', tree: '#2f5a3a', tree2: '#284f32', trunk: '#4a3628', tint: 'rgba(30,10,60,.32)' },
    cloud: { g1: '#fffaff', g2: '#f6eefc', path: '#ffd6ec', water: '#9fd3ff', tree: '#fff', tree2: '#f0e8ff', trunk: '#d8c8f0', tint: null },
  };
  function explore(ctx, E, players, view) {
    const A = Explore.adef(E.aid), th = ET[A.theme], t = view.t;
    // camera
    const me = players.filter(p => view.me.includes(p.slot)); const focus = me.length ? me : players;
    let cx = focus.reduce((s, p) => s + p.x, 0) / focus.length * T - VW / 2, cy = focus.reduce((s, p) => s + p.y, 0) / focus.length * T - VH / 2;
    cx = Math.max(0, Math.min(A.w * T - VW, cx)); cy = Math.max(0, Math.min(A.h * T - VH, cy));
    view.cam = view.cam || { x: cx, y: cy }; view.cam.x += (cx - view.cam.x) * 0.15; view.cam.y += (cy - view.cam.y) * 0.15;
    const ox = -Math.round(view.cam.x), oy = -Math.round(view.cam.y);
    // sky / backdrop
    if (A.theme === 'cloud') { const g = ctx.createLinearGradient(0, 0, 0, VH); g.addColorStop(0, '#6fa8e8'); g.addColorStop(1, '#ffc6e4'); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
      for (let i = 0; i < 40; i++) star(ctx, (i * 211 + ox * 0.3) % VW + (i * 211 + ox * 0.3 < 0 ? VW : 0), (i * 97) % VH, 2 + (i % 3), `rgba(255,255,255,${0.4 + 0.4 * Math.sin(t * 2 + i)})`); }
    else { ctx.fillStyle = '#20202a'; ctx.fillRect(0, 0, VW, VH); }
    const x0 = Math.max(0, Math.floor(-ox / T) - 1), x1 = Math.min(A.w - 1, Math.ceil((VW - ox) / T)), y0 = Math.max(0, Math.floor(-oy / T) - 1), y1 = Math.min(A.h - 1, Math.ceil((VH - oy) / T) + 1);
    // ground pass
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const c = E.grid[y][x], X = ox + x * T, Y = oy + y * T;
      if (c === ' ') continue;
      ctx.fillStyle = (x * 3 + y * 5) % 7 < 3 ? th.g1 : th.g2; ctx.fillRect(X, Y, T + 0.5, T + 0.5);
      if (A.theme === 'cloud' && c !== ' ') { /* cloud puffy edges */ const n = (dx, dy) => (E.grid[y + dy] || '')[x + dx] === ' ' || (E.grid[y + dy] || '')[x + dx] == null;
        if (n(0, 1)) { el(ctx, X + 12, Y + T - 2, 14, 9, th.g1); el(ctx, X + 36, Y + T, 14, 10, th.g1); ctx.fillStyle = 'rgba(200,180,240,.4)'; ctx.fillRect(X, Y + T + 4, T, 6); } }
      if (c === ',') { rr(ctx, X + 2, Y + 2, T - 4, T - 4, 12, th.path); }
      if (c === '~') { ctx.fillStyle = th.water; ctx.fillRect(X, Y, T + 0.5, T + 0.5); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2; ctx.beginPath(); const o = Math.sin(t * 2 + x * 0.7 + y) * 3; ctx.moveTo(X + 8, Y + 20 + o); ctx.quadraticCurveTo(X + 24, Y + 14 + o, X + 40, Y + 20 + o); ctx.stroke();
        if (A.theme === 'river' && (x * 5 + y * 3) % 11 === 0) { const b = Math.sin(t + x) * 3; el(ctx, X + 24, Y + 30 + b, 12, 12, 'rgba(255,190,90,.25)'); rr(ctx, X + 18, Y + 22 + b, 12, 14, 5, '#ffb84a'); } }
      if (c === '=') { if (A.theme === 'cloud') { const cols = ['#ff9fbf', '#ffd27a', '#a8f0c0', '#9fd8ff', '#c9b8ff']; cols.forEach((cl, i) => { ctx.fillStyle = cl; ctx.fillRect(X, Y + 6 + i * 7, T + 0.5, 7); }); }
        else { ctx.fillStyle = th.water; ctx.fillRect(X, Y, T + 0.5, T + 0.5); rr(ctx, X, Y + 4, T, T - 8, 3, '#c09060', '#7a5232', 2); for (let i = 1; i < 4; i++) { ctx.strokeStyle = '#8a6440'; ctx.beginPath(); ctx.moveTo(X + i * 12, Y + 6); ctx.lineTo(X + i * 12, Y + T - 6); ctx.stroke(); } } }
      if (c === 'f') { [[12, 14, '#ff8fb1'], [34, 30, '#ffe27a'], [20, 36, '#c9b8ff']].forEach(([a, b, cl]) => { for (let k = 0; k < 5; k++) el(ctx, X + a + Math.cos(k * 1.26) * 3, Y + b + Math.sin(k * 1.26) * 3, 2.4, 2.4, cl); el(ctx, X + a, Y + b, 1.6, 1.6, '#fff'); }); }
      if (c === '*') { ctx.strokeStyle = shade(th.g1, -0.25); ctx.lineWidth = 2; for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.moveTo(X + 8 + k * 8, Y + 40); ctx.quadraticCurveTo(X + 6 + k * 8 + Math.sin(t * 2 + k) * 3, Y + 26, X + 10 + k * 8, Y + 18); ctx.stroke(); } }
      if (c === 's') { star(ctx, X + 24, Y + 24, 5 + Math.sin(t * 3 + x) * 1.5, 'rgba(255,214,245,.9)'); }
      if (c === 'G') { // gate
        if (E.gate) { ctx.fillStyle = 'rgba(255,240,180,.25)'; ctx.fillRect(X, Y, T, T); }
      }
    }
    // plates & stones (flat)
    A.plates.forEach((pl, i) => { const X = ox + pl[0] * T + 24, Y = oy + pl[1] * T + 24, on = E.plates[i] > 0 || E.gate;
      el(ctx, X, Y, 20, 15, on ? '#ffe9a0' : '#a8a4b8', '#6a6680', 2); el(ctx, X, Y - 2, 14, 9, on ? '#fff6c0' : '#c4c0d4'); star(ctx, X, Y - 2, 6, on ? '#e0a030' : '#8a86a0');
      if (on && !E.gate) Art.bar(ctx, X, Y - 26, 36, E.plates[i] / (players.length === 1 ? 7 : 0.35), '#ffd27a'); });
    A.npcs.forEach((n, i) => { if (n.type !== 'simon') return; const S = E.npcs[i];
      const cols = ['#ff8fb1', '#ffd27a', '#7fe3a0', '#8ec5ff', '#c9b8ff', '#ff9f5a'];
      n.stones.forEach((s, k) => { const X = ox + s[0] * T + 24, Y = oy + s[1] * T + 24, lit = E.trial === i && E.lit === k;
        if (lit) el(ctx, X, Y, 30, 24, 'rgba(255,255,255,.5)');
        el(ctx, X, Y + 4, 20, 13, shade(cols[k], -0.35)); el(ctx, X, Y, 18, 12, lit ? '#ffffff' : cols[k], shade(cols[k], -0.4), 2);
        if (A.theme === 'meadow' || A.theme === 'woods') for (let p = 0; p < 5; p++) el(ctx, X + Math.cos(p * 1.26) * 7, Y - 2 + Math.sin(p * 1.26) * 4, 5, 3, lit ? cols[k] : shade(cols[k], 0.4));
        else star(ctx, X, Y - 2, 7, lit ? cols[k] : 'rgba(255,255,255,.7)');
        if (S.st === 'done') { /* calm */ } }); });
    // tall objects + characters y-sorted
    const ents = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const c = E.grid[y][x]; if ('Trclm#G'.includes(c)) ents.push({ y: y + 0.9, d: () => tall(ctx, c, ox + x * T, oy + y * T, th, A.theme, t, x, y, E) }); }
    A.npcs.forEach((n, i) => ents.push({ y: n.at[1] + 0.8, d: () => npc(ctx, E, A, n, i, ox, oy, t, players) }));
    A.npcs.forEach((n, i) => { if (n.type === 'chase') { const S = E.npcs[i]; if (S.st === 'done') return; ents.push({ y: S.cy, d: () => { const lk = Object.assign({ hat: 'none', face: 'none', back: 'none', eyes: 'dot', apron: 'none' }, n.critter.look);
      Art.drawChar(ctx, lk, ox + S.cx * T, oy + S.cy * T + 4, 34, { t: t * 1.5, moving: E.trial === i, fx: Math.cos(t), fy: 1 }); if (E.trial !== i) { txt(ctx, '?', ox + S.cx * T, oy + S.cy * T - 44, 18, '#fff', 'center', 700); } } }); } });
    // fetch item
    A.npcs.forEach((n, i) => { if (n.type !== 'fetch' || E.npcs[i].st === 'done' || E.item === 'got' && E.trial === i) return; ents.push({ y: n.item.at[1] + 0.5, d: () => fetchIcon(ctx, n.item.kind, ox + n.item.at[0] * T + 24, oy + n.item.at[1] * T + 20 + Math.sin(t * 3) * 3, t, E.trial === i) }); });
    // gather picks
    if (E.picks && E.trial != null) { const n = A.npcs[E.trial]; E.picks.forEach(pk => { if (pk[2]) return; ents.push({ y: pk[1], d: () => { const X = ox + pk[0] * T, Y = oy + pk[1] * T - 6 + Math.sin(t * 4 + pk[0]) * 4;
      el(ctx, X, Y, 18, 18, 'rgba(255,250,200,.3)'); if (n.item === 'firefly') { el(ctx, X, Y, 6, 6, '#e8ff9a'); el(ctx, X, Y, 12, 12, 'rgba(230,255,150,.35)'); el(ctx, X - 5, Y - 4, 4, 2.5, 'rgba(255,255,255,.7)'); el(ctx, X + 5, Y - 4, 4, 2.5, 'rgba(255,255,255,.7)'); } else Art.drawIng(ctx, n.item, false, X, Y, 12, t);
      star(ctx, X + 10, Y - 12, 3 + Math.sin(t * 6 + pk[1]) * 1.5, '#fff6c0'); } }); }); }
    // chest + exit
    ents.push({ y: A.chest[1] + 0.8, d: () => chest(ctx, ox + A.chest[0] * T + 24, oy + A.chest[1] * T + 30, E.chest, t) });
    ents.push({ y: A.exit[1] + 0.8, d: () => sign(ctx, ox + A.exit[0] * T + 24, oy + A.exit[1] * T + 40) });
    players.forEach(p => ents.push({ y: p.y, d: () => drawPlayer(ctx, p, ox, oy, t, view) }));
    ents.sort((a, b) => a.y - b.y).forEach(e => e.d());
    FX.draw(ctx, ox, oy);
    // atmosphere
    if (th.tint) { ctx.fillStyle = th.tint; ctx.fillRect(0, 0, VW, VH); }
    if (A.theme === 'woods' || A.theme === 'river') for (let i = 0; i < 24; i++) { const x = (i * 157 + Math.sin(t * 0.5 + i) * 40 + ox * 0.5) % VW, y = (i * 89 + Math.cos(t * 0.4 + i) * 30) % VH; el(ctx, (x + VW) % VW, (y + VH) % VH, 2.5, 2.5, `rgba(230,255,150,${0.4 + 0.5 * Math.sin(t * 3 + i)})`); }
    exploreHud(ctx, E, A, players, view);
  }
  function tall(ctx, c, X, Y, th, theme, t, x, y, E) {
    if (c === 'T') { if (theme === 'cloud') return; el(ctx, X + 24, Y + 42, 18, 6, 'rgba(0,0,0,.2)'); rr(ctx, X + 19, Y + 22, 10, 22, 3, th.trunk);
      const sw = Math.sin(t * 1.2 + x * 0.7) * 1.5; el(ctx, X + 24 + sw, Y + 8, 24, 22, th.tree2); el(ctx, X + 20 + sw, Y + 2, 18, 16, th.tree); el(ctx, X + 14 + sw, Y - 2, 6, 4, 'rgba(255,255,255,.2)');
      if ((x + y) % 5 === 0 && theme === 'meadow') { el(ctx, X + 14, Y + 10, 3, 3, '#e8584f'); el(ctx, X + 30, Y + 4, 3, 3, '#e8584f'); } }
    else if (c === 'r') { if (theme === 'cloud') { star(ctx, X + 24, Y + 22, 14, '#fff3a8', '#e0c050'); return; } el(ctx, X + 24, Y + 32, 20, 14, '#8a8698', '#5a5668', 2); el(ctx, X + 18, Y + 26, 6, 4, 'rgba(255,255,255,.3)'); }
    else if (c === 'c') { const cols = ['#b89cff', '#7fe3e0', '#ff9fd0']; const cl = cols[(x * 7 + y) % 3]; const g = 0.5 + 0.3 * Math.sin(t * 2 + x + y);
      el(ctx, X + 24, Y + 26, 26, 22, `rgba(${cl === '#7fe3e0' ? '127,227,224' : cl === '#b89cff' ? '184,156,255' : '255,159,208'},${g * 0.35})`);
      Art.tri(ctx, [X + 10, Y + 44, X + 20, Y + 44, X + 14, Y + 4], cl, shade(cl, -0.4)); Art.tri(ctx, [X + 18, Y + 44, X + 32, Y + 44, X + 24, Y - 8], shade(cl, 0.2), shade(cl, -0.4)); Art.tri(ctx, [X + 28, Y + 44, X + 40, Y + 44, X + 36, Y + 14], cl, shade(cl, -0.4)); }
    else if (c === 'l') { rr(ctx, X + 21, Y + 4, 6, 40, 2, '#5a4030'); const g = 0.6 + 0.25 * Math.sin(t * 3 + x); el(ctx, X + 24, Y + 4, 22 * g + 6, 22 * g + 6, 'rgba(255,200,90,.25)'); rr(ctx, X + 15, Y - 6, 18, 20, 7, '#e8584f', '#7a2a20', 1.5); rr(ctx, X + 19, Y - 3, 10, 14, 4, '#ffd27a'); }
    else if (c === 'm') { rr(ctx, X + 18, Y + 14, 12, 30, 5, '#efe2cc', '#b8a080', 1.5); const g = 0.5 + 0.3 * Math.sin(t * 2 + x * 1.3); el(ctx, X + 24, Y + 8, 28, 22, `rgba(120,255,200,${g * 0.3})`);
      ctx.beginPath(); ctx.ellipse(X + 24, Y + 16, 24, 20, 0, Math.PI, 0); ctx.fillStyle = (x + y) % 2 ? '#4fe0a0' : '#c070ff'; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 2; ctx.stroke();
      el(ctx, X + 14, Y + 6, 4, 3, 'rgba(255,255,255,.7)'); el(ctx, X + 30, Y + 2, 5, 3.5, 'rgba(255,255,255,.7)'); }
    else if (c === '#') { rr(ctx, X, Y + 20, T, 6, 2, '#c09060'); rr(ctx, X + 4, Y + 10, 6, 30, 2, '#a87848'); rr(ctx, X + 38, Y + 10, 6, 30, 2, '#a87848'); }
    else if (c === 'G') {
      if (E.gate) { ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(X + 24, Y + 24, 20, Math.PI, 0); ctx.stroke(); star(ctx, X + 24, Y + 4, 5, '#fff6c0'); return; }
      rr(ctx, X + 2, Y - 8, T - 4, T + 4, 6, '#7a5a8f', '#4a3058', 2); for (let i = 0; i < 3; i++) rr(ctx, X + 8 + i * 12, Y - 4, 6, T - 6, 2, '#9a78b0');
      const g = 0.5 + 0.4 * Math.sin(t * 3); el(ctx, X + 24, Y + 14, 9, 9, `rgba(255,220,120,${g})`, '#e0a030', 2); ctx.fillStyle = '#4a3058'; ctx.fillRect(X + 22, Y + 12, 4, 6);
    }
  }
  function npc(ctx, E, A, n, i, ox, oy, t, players) {
    const X = ox + n.at[0] * T + 24, Y = oy + n.at[1] * T + 42;
    let near = null, nd = 99; players.forEach(p => { const d = Math.hypot(p.x - n.at[0] - 0.5, p.y - n.at[1] - 0.5); if (d < nd) { nd = d; near = p; } });
    const fx = near && nd < 4 ? Math.sign(near.x - n.at[0] - 0.5) * (Math.abs(near.x - n.at[0] - 0.5) > Math.abs(near.y - n.at[1] - 0.5) ? 1 : 0.2) : 0;
    const look = Object.assign({ apron: 'none', hat: 'none', face: 'none', back: 'none', eyes: 'dot' }, n.look);
    Art.drawChar(ctx, look, X, Y, 50, { t: t + i * 1.7, fx, fy: fx ? 0 : 1 });
    const S = E.npcs[i];
    const by = Y - 82 + Math.sin(t * 3 + i) * 3;
    if (S.st === 'idle') { const ok = E.trial == null || n.type === 'riddle'; el(ctx, X, by, 13, 13, ok ? '#ffd27a' : '#cfc6d8', '#8a5a20', 2); txt(ctx, n.type === 'riddle' ? '?' : '!', X, by + 1, 17, '#6a3a10', 'center', 700); }
    else if (S.st === 'active') { el(ctx, X, by, 13, 13, '#8ed1fc', '#2a5a8a', 2); txt(ctx, '…', X, by, 16, '#1a3a5a', 'center', 700); }
    else { el(ctx, X, by, 11, 11, '#a8e8a0', '#3a8a3a', 2); txt(ctx, '✓', X, by + 1, 14, '#2a6a2a', 'center', 700); }
    if (nd < 3) { const nm = tr(n.n); ctx.font = f(14, 700); const w = ctx.measureText(nm).width + 16; rr(ctx, X - w / 2, Y - 112 + Math.sin(t * 3 + i) * 3 + 10, w, 20, 10, 'rgba(60,40,70,.85)'); txt(ctx, nm, X, Y - 92 + Math.sin(t * 3 + i) * 3, 14, '#fff', 'center', 700); }
  }
  function fetchIcon(ctx, kind, X, Y, t, active) {
    el(ctx, X, Y, 18 + Math.sin(t * 4) * 3, 18 + Math.sin(t * 4) * 3, active ? 'rgba(255,230,120,.45)' : 'rgba(255,230,120,.18)');
    if (kind === 'lure') { el(ctx, X, Y, 8, 10, '#ffcf3a', '#b8860b', 2); el(ctx, X, Y - 4, 3, 3, '#e8584f'); ctx.strokeStyle = '#666'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(X, Y + 13, 4, 0, Math.PI); ctx.stroke(); }
    else if (kind === 'pick') { ctx.save(); ctx.translate(X, Y); ctx.rotate(-0.6); rr(ctx, -2, -12, 4, 24, 2, '#8a6040'); ctx.beginPath(); ctx.moveTo(-12, -10); ctx.quadraticCurveTo(0, -18, 12, -10); ctx.lineTo(0, -12); ctx.closePath(); ctx.fillStyle = '#9fe8ff'; ctx.fill(); ctx.strokeStyle = '#3a8aa0'; ctx.stroke(); ctx.restore(); }
    else star(ctx, X, Y, 13, '#fff3a8', '#e0b030');
  }
  function chest(ctx, X, Y, open, t) {
    rr(ctx, X - 18, Y - 14, 36, 22, 4, '#a8683a', '#5a3018', 2);
    if (open) { rr(ctx, X - 18, Y - 30, 36, 12, 4, '#c07840', '#5a3018', 2); el(ctx, X, Y - 16, 14, 6, 'rgba(255,240,160,.8)'); for (let i = 0; i < 3; i++) star(ctx, X - 10 + i * 10, Y - 28 - ((t * 20 + i * 7) % 16), 3, '#fff6c0'); }
    else { ctx.beginPath(); ctx.ellipse(X, Y - 14, 18, 10, 0, Math.PI, 0); ctx.fillStyle = '#c07840'; ctx.fill(); ctx.strokeStyle = '#5a3018'; ctx.lineWidth = 2; ctx.stroke(); rr(ctx, X - 4, Y - 16, 8, 9, 2, '#ffcf3a', '#8a6010', 1.5); }
    ctx.fillStyle = '#ffcf3a'; ctx.fillRect(X - 18, Y - 4, 36, 3);
  }
  function sign(ctx, X, Y) { rr(ctx, X - 3, Y - 30, 6, 30, 2, '#8a6040'); rr(ctx, X - 20, Y - 42, 40, 18, 4, '#c09060', '#6e4f38', 2); txt(ctx, '⌂', X, Y - 33, 15, '#5a3a20', 'center', 700); }

  function exploreHud(ctx, E, A, players, view) {
    const t0 = view.t;
    panel(ctx, 12, 10, 330, 70);
    txt(ctx, tr(A.n), 28, 32, 20, '#4a3450', 'left', 700);
    const done = E.npcs.filter(s => s.st === 'done').length;
    txt(ctx, t('basket') + ' ' + done + ' / ' + E.npcs.length, 28, 60, 15, '#8a6a8f', 'left', 600);
    (E.basket || []).forEach((id, i) => Art.drawIng(ctx, id, false, 170 + i * 30, 60, 11, t0));
    if (E.trial != null) {
      const n = A.npcs[E.trial]; let s = '';
      if (n.type === 'gather') s = t('gatherHud', { n: E.got || 0, m: n.count }) + '  ⏱ ' + Math.ceil(Math.max(0, E.tt || 0));
      if (n.type === 'fetch') s = E.item === 'got' ? t('fetchGot', { i: tr(n.item.n) }) : t('fetchHud', { i: tr(n.item.n) });
      if (n.type === 'simon') s = E.sph === 'show' ? t('simonWatch') : t('simonGo', { n: E.step || 0, m: Array.isArray(E.seq) ? E.seq.length : E.seq });
      if (n.type === 'chase') s = t('chaseHud');
      ctx.font = f(20, 700); const w = ctx.measureText(s).width + 40;
      panel(ctx, VW / 2 - w / 2, 12, w, 44, 'rgba(255,246,214,.96)', '#e0a030'); txt(ctx, s, VW / 2, 34, 20, '#6a4010', 'center', 700);
    }
    // dialogs for local players
    const mine = players.filter(p => view.me.includes(p.slot) && p.dlg);
    dlgHits.length = 0; mine.forEach((p, k) => dialog(ctx, E, A, p, k, mine.length, view));
    if (!mine.length) { const near = players.some(p => view.me.includes(p.slot) && A.npcs.some(n => Math.hypot(p.x - n.at[0] - 0.5, p.y - n.at[1] - 0.5) < 1.7));
      if (near && !view.touch) { panel(ctx, VW / 2 - 70, VH - 54, 140, 40, 'rgba(60,40,70,.85)', '#fff'); txt(ctx, '💬 ' + (view.local2 ? 'F / K' : t('talk')), VW / 2, VH - 34, 17, '#fff', 'center', 700); } }
  }
  const dlgHits = []; // where the dialog boxes and their answers were drawn, for tapping
  function dialog(ctx, E, A, p, k, n, view) {
    const d = p.dlg, H = 170, Y = n > 1 && k === 0 || view.touch ? 92 : VH - H - 14;
    panel(ctx, 40, Y, VW - 80, H, 'rgba(255,250,242,.97)', '#8a6a8f');
    const hit = { slot: p.slot, box: [40, Y, VW - 80, H], ch: [] }; dlgHits.push(hit);
    let name = '', text = '', choices = null, look = null;
    if (d.k === 'exit') { text = tr(SECRET_DLG.exit); choices = [t('yes'), t('no')]; }
    else if (d.k === 'chest') { const all = [...HATS, ...FACES, ...BACKS]; const it = all.find(x => x.id === d.got); text = tr(SECRET_DLG.chest) + (it ? tr(it.n) : '') + ' ✨'; }
    else { const nn = A.npcs[d.n]; name = tr(nn.n); look = Object.assign({ apron: 'none', hat: 'none', face: 'none', back: 'none', eyes: 'dot' }, nn.look);
      if (d.ph === 'hi') text = tr(nn.hi[d.i]);
      else if (d.ph === 'ask') { text = tr(nn.hi[nn.hi.length - 1]); choices = [t('letsGo'), t('notYet')]; }
      else if (d.ph === 'q') { const R = RIDDLES[nn.riddles[d.q]]; text = (nn.riddles.length > 1 ? `(${d.q + 1}/${nn.riddles.length}) ` : '') + tr(R.q); choices = R.o.map(tr); }
      else if (d.ph === 'wait') text = t('waitTrial');
      else text = tr(nn[d.ph] || nn.done);
    }
    if (look) { rr(ctx, 56, Y + 16, 120, H - 32, 14, '#efe6f6'); pchar(ctx, look, 116, Y + H - 22, 104, { t: performance.now() / 1000, fy: 1, act: 'wave' }); }
    const tx = look ? 196 : 70;
    if (name) txt(ctx, name, tx, Y + 26, 19, '#8a4a8f', 'left', 700);
    ctx.font = f(20, 500); const lines = wrap(ctx, text, VW - 80 - tx - (choices ? 300 : 40));
    lines.slice(0, 4).forEach((l, i) => txt(ctx, l, tx, Y + (name ? 58 : 40) + i * 28, 20, '#3a2a40', 'left', 500));
    if (choices) choices.forEach((c, i) => { const cy = Y + 30 + i * 40, sel = d.sel === i, cx = VW - 340; hit.ch.push([cx, cy - 18, 280, 38]);
      rr(ctx, cx, cy - 16, 270, 34, 10, sel ? '#ffd27a' : '#f2ecf6', sel ? '#c08020' : '#c9b8d8', 2); txt(ctx, (sel ? '▶ ' : '   ') + c, cx + 14, cy + 1, 18, '#3a2a40', 'left', sel ? 700 : 500); });
    txt(ctx, view.touch ? (choices ? t('tapAnswer') : t('tapNext')) : choices ? '↑ ↓  ·  Space' : 'Space ▸', VW - 60, Y + H - 18, 13, '#a890b0', 'right', 600);
  }

  /* ================= WORLD MAP ================= */
  function worldMap(ctx, M, prog, players, view) {
    const t0 = view.t;
    const g = ctx.createLinearGradient(0, 0, 0, VH); g.addColorStop(0, '#bfe6ff'); g.addColorStop(0.5, '#e8f6e0'); g.addColorStop(1, '#cde8b0'); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    // hills
    [['#b8de9a', 560, 0.004, 60], ['#a6d488', 620, 0.006, 40], ['#94c878', 680, 0.005, 30]].forEach(([c, base, fq, amp], i) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, VH); for (let x = 0; x <= VW; x += 20) ctx.lineTo(x, base - Math.sin(x * fq + i * 2) * amp - 120); ctx.lineTo(VW, VH); ctx.fill(); });
    for (let i = 0; i < 6; i++) { const x = ((i * 260 + t0 * 10) % (VW + 200)) - 100; el(ctx, x, 70 + (i % 3) * 30, 50, 16, 'rgba(255,255,255,.8)'); el(ctx, x + 26, 60 + (i % 3) * 30, 30, 14, 'rgba(255,255,255,.8)'); }
    // themed landmarks
    if (!view.touch) otxt(ctx, t('worldMap'), VW / 2, 40, 34, '#fff6d0');
    const nodes = M.nodes;
    // path
    ctx.setLineDash([10, 10]); ctx.lineDashOffset = -t0 * 20; ctx.strokeStyle = '#a8865a'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath();
    nodes.forEach((id, i) => { const [x, y] = MAP_POS[id]; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke(); ctx.setLineDash([]);
    nodes.forEach((id, i) => {
      const [x, y] = MAP_POS[id], open = M.open.includes(id), sel = i === M.sel, isK = id[0] === 'k';
      const b = sel ? Math.sin(t0 * 4) * 4 - 6 : 0;
      if (sel) el(ctx, x, y + 4, 54, 22, 'rgba(255,240,160,.6)');
      el(ctx, x, y + 26, 40, 12, 'rgba(0,0,0,.15)');
      const K = isK ? Kitchen.kdef(id) : Explore.adef(id);
      const col = { cottage: '#f2a65a', river: '#5b8ee6', ice: '#8ed1fc', grove: '#4fb39a', sky: '#c9b8ff', den: '#e8584f', meadow: '#7cc46a', cave: '#8f6bf0', woods: '#3f8f6a', cloud: '#ffd6ec' }[K.theme];
      el(ctx, x, y + b, 36, 36, open ? col : '#b8b0c0', open ? shade(col, -0.4) : '#7a7088', 4);
      el(ctx, x, y + b - 4, 28, 26, open ? shade(col, 0.3) : '#ccc4d4');
      if (isK) { Art.drawItem(ctx, { t: 'pot', c: open ? ['tomato', 'carrot'] : [], st: open ? 'cooking' : 'empty', p: 0, b: 0 }, x, y + b - 2, 16, t0); }
      else { el(ctx, x, y + b - 12, 14, 12, open ? '#4f9a4a' : '#9a92a4'); el(ctx, x - 9, y + b - 4, 10, 9, open ? '#5fae5a' : '#a8a0b0'); el(ctx, x + 9, y + b - 4, 10, 9, open ? '#5fae5a' : '#a8a0b0'); rr(ctx, x - 3, y + b, 6, 12, 2, '#8a6040'); }
      if (!open) txt(ctx, '🔒', x, y + b + 2, 22, '#fff', 'center');
      if (isK && open) { const st = (prog.stars && prog.stars[id]) || 0; for (let s = 0; s < 3; s++) star(ctx, x - 22 + s * 22, y + b + 44, 9, s < st ? '#ffd23a' : 'rgba(255,255,255,.7)', '#a8862a'); }
      if (!isK && open && prog.areas && prog.areas[id] && prog.areas[id].done) txt(ctx, '✓', x + 30, y + b - 30, 22, '#3a8a3a', 'center', 700);
      otxt(ctx, tr(K.n), x, y + b - 56, 16, open ? '#fff' : '#ddd');
    });
    // players on selected node
    const [sx, sy] = MAP_POS[nodes[M.sel]];
    players.forEach((p, i) => Art.drawChar(ctx, p.ch, sx - 56 - i * 30, sy + 30 + Math.sin(t0 * 4 + i) * 3, 40, { t: t0 + i, fy: 1, moving: true }));
    // info panel
    const id = nodes[M.sel], isK = id[0] === 'k', K = isK ? Kitchen.kdef(id) : Explore.adef(id), open = M.open.includes(id);
    const top = !!view.touch, R = VW - (top ? (view.hudR || 0) : 0), Y = top ? 150 + 8 : VH; // Y = bottom edge of the panel
    panel(ctx, 40, Y - 150, R - 80, 136);
    txt(ctx, (isK ? '🍲 ' + t('kitchen') : '🌿 ' + t('area')) + ' · ' + tr(K.n), 64, Y - 122, 24, '#4a3450', 'left', 700);
    txt(ctx, tr(K.d), 64, Y - 88, 17, '#6a5070', 'left', 500);
    if (!open) txt(ctx, M.why || t('lockedNode'), 64, Y - 56, 17, '#b0506a', 'left', 700);
    else if (isK) { txt(ctx, '💡 ' + tr(K.tip), 64, Y - 56, 16, '#6a5070', 'left', 600); K.recipes.forEach((r, i) => Art.drawPlate(ctx, RECIPES[r].c, R - 340 + i * 72, Y - 92, 22, t0)); }
    else { txt(ctx, '✨ ' + t('gift', { i: tr(ING[K.gift].n) }), 64, Y - 56, 16, '#6a5070', 'left', 600); Art.drawIng(ctx, K.gift, false, 64 + ctx.measureText('✨ ' + t('gift', { i: tr(ING[K.gift].n) })).width + 22, Y - 56, 12, t0); A_trials(ctx, K, prog, R - 360, Y - 70, t0); }
    txt(ctx, top && view.host ? t('mapHelpTouch') : view.host ? t('mapHelp') : t('mapHelpClient'), R - 64, Y - 30, 14, '#a890b0', 'right', 600);
  }
  function A_trials(ctx, A, prog, x, y, t0) { const P = (prog.areas && prog.areas[A.id]) || {}; A.npcs.forEach((n, i) => { const look = Object.assign({ apron: 'none', hat: 'none', face: 'none', back: 'none', eyes: 'dot' }, n.look); pchar(ctx, look, x + i * 70, y + 24, 52, { t: t0 + i, fy: 1, still: 1 }); if (P[n.id]) txt(ctx, '✓', x + i * 70 + 20, y - 30, 20, '#3a8a3a', 'center', 700); }); }

  /* ================= RESULTS ================= */
  function results(ctx, R, view) {
    const t0 = view.t, three = G3.ok; if (!three) { const g = ctx.createLinearGradient(0, 0, 0, VH); g.addColorStop(0, '#2a1f4a'); g.addColorStop(1, '#5a3a6a'); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH); }
    if (!three) for (let i = 0; i < 50; i++) star(ctx, (i * 137) % VW, (i * 71) % VH, 2 + (i % 3), `rgba(255,255,220,${0.3 + 0.4 * Math.sin(t0 * 2 + i)})`);
    const K = Kitchen.kdef(R.kid);
    otxt(ctx, tr(K.n) + ' · ' + t('results'), VW / 2, 70, 38, '#ffe9a0');
    const teams = R.teams; const w = teams.length > 1 ? 520 : 640;
    teams.forEach((tm, i) => {
      const x = teams.length > 1 ? VW / 2 - 540 + i * 560 : VW / 2 - w / 2, y = 130;
      panel(ctx, x, y, w, three ? 290 : 440, three ? 'rgba(255,250,242,.9)' : 'rgba(255,250,242,.97)', R.winner === i ? '#e0a030' : '#8a6a8f');
      if (teams.length > 1) txt(ctx, (tm.lk ? t('teamB') : t('teamA')) + (R.winner === i ? ' 👑 ' + t('youWin') : ''), x + w / 2, y + 34, 24, tm.color, 'center', 700);
      for (let s = 0; s < 3; s++) { const on = s < tm.stars, sc = on ? 1 + 0.08 * Math.sin(t0 * 4 + s) : 1; star(ctx, x + w / 2 - 90 + s * 90, y + 110, 36 * sc, on ? '#ffd23a' : '#e0d8e8', '#a8862a'); }
      txt(ctx, t('score') + '  ' + tm.score, x + w / 2, y + 190, 34, '#4a3450', 'center', 700);
      txt(ctx, t('served') + ' ' + tm.served + '   ·   ' + t('missed') + ' ' + tm.missed, x + w / 2, y + 236, 19, '#6a5070', 'center', 600);
      const th = K.stars.map(s => Math.round(s * (tm.np === 1 ? 0.65 : 1)));
      txt(ctx, '★ ' + th[0] + '   ★★ ' + th[1] + '   ★★★ ' + th[2], x + w / 2, y + 270, 15, '#a890b0', 'center', 600);
      if (!three) tm.chars.forEach((c, k) => Art.drawChar(ctx, c, x + w / 2 - (tm.chars.length - 1) * 50 + k * 100, y + 400, 70, { t: t0 * (tm.stars ? 1.6 : 0.6) + k, moving: tm.stars >= 2, fy: 1 }));
    });
    if (R.unlock) otxt(ctx, R.unlock, VW / 2, 600, 22, '#a8ffb0');
    if (R.tie) otxt(ctx, t('tie'), VW / 2, 600, 26, '#fff');
    otxt(ctx, view.host ? t('continue') : t('hostContinue'), VW / 2, 670, 20, '#fff');
  }


  /* ================= 3D OVERLAYS (labels, bars and HUD drawn over the 3D view) ================= */
  // a character picture for HUD panels: 3D when available
  function pchar(ctx, ch, x, y, size, o) { if (G3.ok) Models.portrait(ctx, ch, x, y, size, o || {}); else Art.drawChar(ctx, ch, x, y, size, o || {}); }
  FX.draw3 = function (ctx, vi, wid) {
    for (const p of this.list) {
      if (p.w != null && wid != null && p.w !== wid) continue;
      if (p.x0 == null) { p.x0 = p.x; p.y0 = p.y; }
      const b = G3.project(p.x0, 1.0, p.y0, vi); if (!b) continue;
      const k = p.age / p.life, x = b.x + (p.x - p.x0) * 40, y = b.y + (p.y - p.y0) * 40;
      ctx.save(); ctx.globalAlpha = Math.max(0, 1 - k);
      if (p.kind === 'text') { ctx.font = f(p.size || 22, 700); ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(40,20,40,.7)'; ctx.strokeText(p.text, x, y - k * 40); ctx.fillStyle = p.col || '#ffe27a'; ctx.fillText(p.text, x, y - k * 40); }
      else if (p.kind === 'star') star(ctx, x, y, (p.r || 5) * (1 - k * 0.5), p.col || '#ffe27a');
      else if (p.kind === 'ring') { ctx.strokeStyle = p.col || '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 6 + k * (p.r || 40), 0, Math.PI * 2); ctx.stroke(); }
      else el(ctx, x, y, (p.r || 5) * (1 + k), (p.r || 5) * (1 + k), p.col || 'rgba(255,255,255,.8)');
      ctx.restore();
    }
  };
  function nameTag(ctx, p, view, vi, h) {
    const q = G3.project(p.x, h || 1.55, p.y, vi); if (!q) return;
    const nm = p.ch.name || (t_('p') + (p.slot + 1));
    ctx.font = f(13, 700); const w = ctx.measureText(nm).width + 14;
    const col = view.teamCols ? view.teamCols[p.team] : ['#e8584f', '#5b8ee6', '#7cc35a', '#f2a65a'][p.slot % 4];
    rr(ctx, q.x - w / 2, q.y - 18, w, 18, 9, col); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(nm, q.x, q.y - 9);
    if (view.roleIcon) { const ic = view.roleIcon(p); if (ic) { ctx.font = '16px sans-serif'; ctx.fillText(ic, q.x + w / 2 + 10, q.y - 9); } }
    if (view.me && view.me.includes(p.slot)) Art.tri(ctx, [q.x - 5, q.y + 2, q.x + 5, q.y + 2, q.x, q.y + 7], col);
    if (p.stun > 0) for (let i = 0; i < 3; i++) star(ctx, q.x + Math.cos(view.t * 6 + i * 2.1) * 16, q.y + 16 + Math.sin(view.t * 6 + i * 2.1) * 4, 4, '#ffe27a');
  }
  // ingredient icons in a rounded bubble (pots, pans and tins)
  function contents(ctx, ids, x, y, k, t0) {
    const n = Math.min(ids.length, 4), r = 11 * k, gap = r * 2.1, w = n * gap + 8 * k, h = r * 2 + 8 * k;
    rr(ctx, x - w / 2, y - h / 2, w, h, h / 2, 'rgba(255,250,242,.92)', '#8a6a8f', 2);
    ctx.fillStyle = 'rgba(255,250,242,.92)'; ctx.beginPath(); ctx.moveTo(x - 5 * k, y + h / 2 - 1); ctx.lineTo(x + 5 * k, y + h / 2 - 1); ctx.lineTo(x, y + h / 2 + 6 * k); ctx.fill();
    for (let i = 0; i < n; i++) Art.drawIng(ctx, ids[i], false, x - (n - 1) * gap / 2 + i * gap, y, r * 0.85, t0);
  }
  function kitchen3(ctx, W, players, view, vi, hudOn) {
    const K = Kitchen.kdef(W.kid), t0 = view.t, BIG = view.touch ? 1.4 : 1, BW = 40 * BIG;
    for (const k in W.st) {
      const s = W.st[k], x = k % 26 + 0.5, y = Math.floor(k / 26) + 0.5, it = s.item, c = W.grid[Math.floor(k / 26)][k % 26];
      const at = (h, fn) => { const q = G3.project(x, h, y, vi); if (q) fn(q); };
      if (it && (it.t === 'pot' || it.t === 'pan' || it.t === 'tin') && it.c.length) {
        // what is inside, in a little bubble, so you don't have to guess from the soup colour
        at(1.95, q => contents(ctx, it.c, q.x, q.y - (it.st === 'cooking' || it.st === 'done' ? 14 : 0), BIG, t0));
        if (it.st === 'cooking') at(1.55, q => Art.bar(ctx, q.x, q.y, BW, it.p, '#ffb84a'));
        else if (it.st === 'done' && it.b > 0.25) at(1.6, q => { Art.bar(ctx, q.x, q.y, BW, it.b, '#e8584f'); if (Math.sin(t0 * 14) > 0) otxt(ctx, '!', q.x, q.y - 16, 20 * BIG, '#ff6a5a'); });
        else if (it.st === 'done') at(1.6, q => otxt(ctx, '✓', q.x, q.y, 18 * BIG, '#a8ff9a'));
      }
      if (it && it.t === 'ing' && it.ch > 0 && it.ch < 1) at(1.3, q => Art.bar(ctx, q.x, q.y, BW, it.ch, '#7cc35a'));
      if (c === 'W' && s.n > 0) at(1.35, q => { if (s.p > 0) Art.bar(ctx, q.x, q.y, 40, s.p, '#8ed1fc'); Art.badge(ctx, q.x + 22, q.y - 12, s.n); });
      if ((c === 'P' || c === 'R') && s.n > 1) at(1.25, q => Art.badge(ctx, q.x + 18, q.y - 6, s.n));
      if (it && it.t === 'dplates' && it.n > 1) at(1.2, q => Art.badge(ctx, q.x + 18, q.y - 6, it.n));
      if (s.jam > 0) at(1.5, q => otxt(ctx, '🕸️', q.x, q.y, 22, '#fff'));
    }
    players.forEach(p => { if (p.held && p.held.t === 'dplates' && p.held.n > 1) { const q = G3.project(p.x, 1.0, p.y, vi); if (q) Art.badge(ctx, q.x + 16, q.y, p.held.n); } });
    players.forEach(p => nameTag(ctx, p, view, vi));
    FX.draw3(ctx, vi, W.team);
    if (W.gust && (W.gust.on || W.gust.warn) && hudOn !== false) {
      ctx.save(); ctx.globalAlpha = W.gust.on ? 0.7 : 0.3 + 0.3 * Math.sin(t0 * 10); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (let i = 0; i < 30; i++) { const sx = (((i * 97 + t0 * 500 * (W.gust.dx || 0.001)) % VW) + VW) % VW, sy = 100 + (((i * 53 + t0 * 500 * (W.gust.dy || 0.001)) % (VH - 100)) + VH - 100) % (VH - 100);
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - (W.gust.dx || 0) * 34, sy - (W.gust.dy || 0) * 34); ctx.stroke(); }
      ctx.restore();
      if (W.gust.warn) { const a = Math.atan2(W.gust.dy, W.gust.dx); ctx.save(); ctx.translate(VW / 2, VH / 2 + 40); ctx.rotate(a); ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t0 * 12); Art.tri(ctx, [60, 0, -20, -40, -20, 40], 'rgba(255,255,255,.8)'); ctx.restore(); }
    }
    if (hudOn !== false) hud(ctx, W, K, view);
  }
  function explore3(ctx, E, players, view) {
    const A = Explore.adef(E.aid), t = view.t;
    A.npcs.forEach((n, i) => {
      const q = G3.project(n.at[0] + 0.5, 1.95, n.at[1] + 0.5); if (!q) return; const S = E.npcs[i], by = q.y + Math.sin(t * 3 + i) * 3;
      if (S.st === 'idle') { const ok = E.trial == null || n.type === 'riddle'; el(ctx, q.x, by, 13, 13, ok ? '#ffd27a' : '#cfc6d8', '#8a5a20', 2); txt(ctx, n.type === 'riddle' ? '?' : '!', q.x, by + 1, 17, '#6a3a10', 'center', 700); }
      else if (S.st === 'active') { el(ctx, q.x, by, 13, 13, '#8ed1fc', '#2a5a8a', 2); txt(ctx, '…', q.x, by, 16, '#1a3a5a', 'center', 700); }
      else { el(ctx, q.x, by, 11, 11, '#a8e8a0', '#3a8a3a', 2); txt(ctx, '✓', q.x, by + 1, 14, '#2a6a2a', 'center', 700); }
      const nd = Math.min(...players.map(p => Math.hypot(p.x - n.at[0] - 0.5, p.y - n.at[1] - 0.5)));
      if (nd < 3) { const nm = tr(n.n); ctx.font = f(14, 700); const w = ctx.measureText(nm).width + 16; rr(ctx, q.x - w / 2, by - 40, w, 20, 10, 'rgba(60,40,70,.85)'); txt(ctx, nm, q.x, by - 30, 14, '#fff', 'center', 700); }
      if (n.type === 'chase' && S.st !== 'done' && E.trial !== i && S.cx != null) { const c = G3.project(S.cx, 1.1, S.cy); if (c) txt(ctx, '?', c.x, c.y, 18, '#fff', 'center', 700); }
    });
    A.plates.forEach((pl, i) => { const on = E.plates[i] > 0 && !E.gate; if (!on) return; const q = G3.project(pl[0] + 0.5, 0.6, pl[1] + 0.5); if (q) Art.bar(ctx, q.x, q.y, 40, E.plates[i] / (players.length === 1 ? 7 : 0.35), '#ffd27a'); });
    players.forEach(p => nameTag(ctx, p, view, 0));
    FX.draw3(ctx, 0);
    exploreHud(ctx, E, A, players, view);
  }
  function map3(ctx, M, prog, view) {
    const big = !!view.touch, fs = big ? 26 : 19;
    if (!big) otxt(ctx, t('worldMap'), VW / 2, 40, 34, '#fff6d0');
    const sel = M.nodes[M.sel];
    M.nodes.forEach((id, i) => {
      const [x, z] = Scenes.mapXZ(id), open = M.open.includes(id), isK = id[0] === 'k', K = isK ? Kitchen.kdef(id) : Explore.adef(id);
      const q = G3.project(x, 2.2, z); if (!q || q.x < -200 || q.x > VW + 200) return;
      const on = id === sel || id === view.mapHover;
      // name on a little sign, so it reads on top of the grass
      const nm = (open ? '' : '🔒 ') + tr(K.n); ctx.font = f(fs, 700); const w = ctx.measureText(nm).width + fs * 0.9, h = fs * 1.45, y = q.y - 6;
      rr(ctx, q.x - w / 2, y - h / 2, w, h, h / 2, open ? (on ? 'rgba(255,214,110,.96)' : 'rgba(255,250,242,.92)') : 'rgba(90,80,105,.82)', open ? (on ? '#c07a20' : '#8a6a8f') : '#4a3f58', 2.5);
      txt(ctx, nm, q.x, y + 1, fs, open ? '#4a3450' : '#eee6f4', 'center', 700);
      if (id === view.mapNext && open) { const by = y - h / 2 - 14 + Math.sin(view.t * 5) * 4; rr(ctx, q.x - 30, by - 13, 60, 26, 13, '#ff6f9e', '#fff', 2); txt(ctx, t('mapNew'), q.x, by + 1, 15, '#fff', 'center', 700); }
      const b = G3.project(x, 0, z + 1.25); if (!b) return;
      if (isK && open) { const st = (prog.stars && prog.stars[id]) || 0, r = big ? 12 : 9; for (let s = 0; s < 3; s++) star(ctx, b.x + (s - 1) * r * 2.3, b.y, r, s < st ? '#ffd23a' : 'rgba(255,255,255,.85)', '#a8862a'); }
      if (!isK && open && prog.areas && prog.areas[id] && prog.areas[id].done) otxt(ctx, '✓', b.x, b.y, big ? 30 : 22, '#7fe07f');
    });
    mapInfo(ctx, M, prog, view);
  }
  function mapInfo(ctx, M, prog, view) {
    const t0 = view.t, id = view.mapHover || M.nodes[M.sel], isK = id[0] === 'k', K = isK ? Kitchen.kdef(id) : Explore.adef(id), open = M.open.includes(id);
    const head = (isK ? '🍲 ' + t('kitchen') : '🌿 ' + t('area')) + ' · ' + tr(K.n);
    if (view.touch) { // phones: one slim strip along the bottom, the map gets the rest of the screen
      const R = VW - 30, H = 92, Y = VH - H - 14; panel(ctx, 30, Y, R - 30, H);
      txt(ctx, head, 54, Y + 30, 26, '#4a3450', 'left', 700);
      const sub = !open ? (M.why || t('lockedNode')) : view.host ? t('mapHelpTouch') : t('mapHelpClient');
      txt(ctx, sub, 54, Y + 66, 20, open ? '#8a6a98' : '#b0506a', 'left', 700);
      if (isK && open) K.recipes.forEach((r, i) => Art.drawPlate(ctx, RECIPES[r].c, R - 50 - (K.recipes.length - 1 - i) * 84, Y + H / 2, 30, t0));
      else if (open) Art.drawIng(ctx, K.gift, false, R - 56, Y + H / 2, 22, t0);
      return;
    }
    const R = VW, Y = VH; // Y = bottom edge of the panel
    panel(ctx, 40, Y - 150, R - 80, 136);
    txt(ctx, head, 64, Y - 122, 24, '#4a3450', 'left', 700);
    txt(ctx, tr(K.d), 64, Y - 88, 17, '#6a5070', 'left', 500);
    if (!open) txt(ctx, M.why || t('lockedNode'), 64, Y - 56, 17, '#b0506a', 'left', 700);
    else if (isK) { txt(ctx, '💡 ' + tr(K.tip), 64, Y - 56, 16, '#6a5070', 'left', 600); K.recipes.forEach((r, i) => Art.drawPlate(ctx, RECIPES[r].c, R - 340 + i * 72, Y - 92, 22, t0)); }
    else { txt(ctx, '✨ ' + t('gift', { i: tr(ING[K.gift].n) }), 64, Y - 56, 16, '#6a5070', 'left', 600); Art.drawIng(ctx, K.gift, false, 64 + ctx.measureText('✨ ' + t('gift', { i: tr(ING[K.gift].n) })).width + 22, Y - 56, 12, t0); A_trials(ctx, K, prog, R - 360, Y - 70, t0); }
    txt(ctx, view.host ? t('mapHelp') : t('mapHelpClient'), R - 64, Y - 30, 14, '#a890b0', 'right', 600);
  }

  return { kitchen, explore, worldMap, results, FX, T, dlgHits, get VW() { return VW; }, setVW: w => { VW = w; }, VH, otxt, txt, panel, wrap, f, kitchen3, explore3, map3, pchar, nameTag, hud };
})();
