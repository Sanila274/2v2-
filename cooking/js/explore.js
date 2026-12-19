/* Moonpot Kitchens — exploration areas: painting, NPC trials, riddles (host-authoritative). */
'use strict';
const Explore = (() => {
  const adef = id => AREAS.find(a => a.id === id);
  const WALK = '.,f*=sk';
  const gridCache = {};

  /* ---------- painting (deterministic) ---------- */
  function paint(A) {
    if (gridCache[A.id]) return gridCache[A.id];
    const w = A.w, h = A.h, g = Array.from({ length: h }, () => Array(w).fill('.'));
    const rnd = Sim.rng(A.seed * 7919);
    const prot = new Set();
    const protect = (x, y, r) => { for (let yy = y - r; yy <= y + r; yy++) for (let xx = x - r; xx <= x + r; xx++) prot.add(xx + ',' + yy); };
    A.npcs.forEach(n => { protect(n.at[0], n.at[1], 1); if (n.stones) n.stones.forEach(s => protect(s[0], s[1], 1)); if (n.critter) protect(n.critter.at[0], n.critter.at[1], 2); if (n.type === 'fetch') protect(n.item.at[0], n.item.at[1], 1); });
    A.plates.forEach(p => protect(p[0], p[1], 1)); protect(A.chest[0], A.chest[1], 1); A.spawn.forEach(s => protect(s[0], s[1], 2)); protect(A.exit[0], A.exit[1], 1);
    A.gate.forEach(p => protect(p[0], p[1], 1));
    const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < w && y < h) g[y][x] = c; };
    for (const op of A.paint) {
      const [k] = op;
      if (k === 'fill') for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) g[y][x] = op[1];
      if (k === 'border') for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x < op[2] || y < op[2] || x >= w - op[2] || y >= h - op[2]) g[y][x] = op[1];
      if (k === 'rect' || k === 'wall') for (let y = op[2]; y < op[2] + op[4]; y++) for (let x = op[1]; x < op[1] + op[3]; x++) set(x, y, op[5]);
      if (k === 'ell') for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (((x - op[1]) / op[3]) ** 2 + ((y - op[2]) / op[4]) ** 2 <= 1) g[y][x] = op[5];
      if (k === 'path') { const pts = op[1]; for (let i = 0; i < pts.length - 1; i++) { let [x, y] = pts[i]; const [x2, y2] = pts[i + 1];
          const put = (x, y) => { const cur = g[y][x]; if (cur === '=' && op[2] === ',') return; set(x, y, (cur === '~' || cur === ' ') && op[2] === ',' ? '=' : op[2]); };
          while (x !== x2 || y !== y2) { put(x, y); if (x !== x2) x += Math.sign(x2 - x); else y += Math.sign(y2 - y); }
          put(x, y); } }
      if (k === 'scatter') { let n = op[2], tries = 0; while (n > 0 && tries++ < 5000) { const x = 1 + Math.floor(rnd() * (w - 2)), y = 1 + Math.floor(rnd() * (h - 2));
          const base = g[y][x]; if ((base === '.' || base === 'k') && !prot.has(x + ',' + y)) { if (base === 'k' && (op[1] === 'f' || op[1] === '*')) g[y][x] = 's'; else g[y][x] = op[1]; n--; } } }
    }
    // gates
    A.gate.forEach(([x, y]) => set(x, y, 'G'));
    // clear entity tiles
    const clear = (x, y) => { if (!WALK.includes(g[y][x]) && g[y][x] !== 'G') g[y][x] = A.theme === 'cloud' ? 'k' : '.'; };
    A.spawn.forEach(s => clear(s[0], s[1])); A.plates.forEach(p => clear(p[0], p[1])); clear(A.chest[0], A.chest[1]);
    A.npcs.forEach(n => { if (n.stones) n.stones.forEach(s => clear(s[0], s[1])); if (n.type === 'fetch') clear(n.item.at[0], n.item.at[1]); if (n.critter) clear(n.critter.at[0], n.critter.at[1]); });
    const out = g.map(r => r.join(''));
    gridCache[A.id] = out; return out;
  }
  // gather spots: deterministic walkable tiles spread around the map
  function gatherSpots(A, grid, n) {
    const rnd = Sim.rng(A.seed * 31 + n); const out = []; let tries = 0;
    while (out.length < n && tries++ < 4000) {
      const x = 2 + Math.floor(rnd() * (A.w - 4)), y = 2 + Math.floor(rnd() * (A.h - 4));
      if (!WALK.includes(grid[y][x])) continue;
      if (A.secretBox && x >= A.secretBox[0]) continue;
      if (out.some(o => Math.abs(o[0] - x) + Math.abs(o[1] - y) < 5)) continue;
      if (reach(A, grid).has(x + ',' + y)) out.push([x, y]);
    }
    return out;
  }
  const reachCache = {};
  function reach(A, grid) {
    if (reachCache[A.id]) return reachCache[A.id];
    const seen = new Set(); const q = [A.spawn[0].slice()]; seen.add(q[0] + '');
    while (q.length) { const [x, y] = q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; const c = (grid[ny] || '')[nx];
      if (c && WALK.includes(c) && !seen.has(nx + ',' + ny)) { seen.add(nx + ',' + ny); q.push([nx, ny]); } } }
    reachCache[A.id] = seen; return seen;
  }

  /* ---------- world ---------- */
  function create(aid, nPlayers, prog) {
    const A = adef(aid), grid = paint(A);
    const E = { kind: 'explore', aid, w: A.w, h: A.h, grid, gate: false, chest: false, plates: A.plates.map(() => 0),
      npcs: A.npcs.map(n => ({ st: (prog && prog[n.id]) ? 'done' : 'idle' })), trial: null, crit: null, item: null,
      basket: [], ev: [], np: nPlayers, banner: null, done: false, exit: false, time: 0 };
    A.npcs.forEach((n, i) => { if (n.type === 'chase') E.npcs[i].cx = n.critter.at[0] + 0.5, E.npcs[i].cy = n.critter.at[1] + 0.5; });
    return E;
  }
  const solidAt = (E, x, y) => {
    const c = (E.grid[y] || '')[x]; if (c == null) return true;
    if (c === 'G') return !E.gate;
    if (!WALK.includes(c)) return true;
    const A = adef(E.aid);
    if (A.npcs.some(n => n.at[0] === x && n.at[1] === y)) return true;
    if (A.chest[0] === x && A.chest[1] === y) return true;
    if (A.exit[0] === x && A.exit[1] === y) return true;
    return false;
  };
  function spawn(E, players) { const A = adef(E.aid); players.forEach((p, i) => { const s = A.spawn[i % A.spawn.length]; const dx = i >= 2 ? [1, -1, 2].find(d => !solidAt(E, s[0] + d, s[1])) || 0 : 0; p.x = s[0] + 0.5 + dx; p.y = s[1] + 0.5; p.vx = p.vy = 0; p.held = null; p.dlg = null; p.fx = 1; p.fy = 0; }); }

  /* ---------- dialog ----------
     dlg = {k:'npc'|'chest'|'exit', n:index, ph:'hi'|'q'|'ok'|'bad'|'busy'|'done'|'ask'|'info', i:line, q:riddle#, sel} */
  function talk(E, p, players) {
    const A = adef(E.aid);
    const near = (x, y, r) => Math.hypot(p.x - x - 0.5, p.y - y - 0.5) < r;
    const ax = p.x + p.fx * 0.6, ay = p.y + p.fy * 0.6;
    let best = -1, bd = 1.6;
    A.npcs.forEach((n, i) => { const d = Math.hypot(ax - n.at[0] - 0.5, ay - n.at[1] - 0.5); if (d < bd) { bd = d; best = i; } });
    if (best >= 0) return openNpc(E, p, best);
    if (near(A.chest[0], A.chest[1], 1.6)) {
      if (!E.chest) { E.chest = true; E.ev.push({ type: 'chest', x: A.chest[0] + 0.5, y: A.chest[1] + 0.5, item: A.secret }); }
      p.dlg = { k: 'chest', ph: E.chest && !p._fresh ? 'info' : 'info', i: 0, got: A.secret }; return;
    }
    if (near(A.exit[0], A.exit[1], 1.6)) { p.dlg = { k: 'exit', ph: 'ask', i: 0, sel: 0 }; return; }
  }
  function openNpc(E, p, i) {
    const n = adef(E.aid).npcs[i], s = E.npcs[i];
    p.fx = Math.sign(n.at[0] + 0.5 - p.x) * (Math.abs(n.at[0] + 0.5 - p.x) > Math.abs(n.at[1] + 0.5 - p.y) ? 1 : 0); p.fy = p.fx ? 0 : Math.sign(n.at[1] + 0.5 - p.y);
    if (s.st === 'done') { p.dlg = { k: 'npc', n: i, ph: 'done', i: 0 }; return; }
    if (s.st === 'active') {
      if (n.type === 'fetch' && E.item === 'got') { succeed(E, i); p.dlg = { k: 'npc', n: i, ph: 'ok', i: 0 }; return; }
      p.dlg = { k: 'npc', n: i, ph: 'busy', i: 0 }; return;
    }
    if (E.trial != null && n.type !== 'riddle') { p.dlg = { k: 'npc', n: i, ph: 'wait', i: 0 }; return; }
    p.dlg = { k: 'npc', n: i, ph: 'hi', i: 0, sel: 0, q: 0 };
  }
  function advance(E, p, players) {
    const d = p.dlg, A = adef(E.aid);
    if (d.k === 'exit') { if (d.sel === 0) { E.exit = true; } p.dlg = null; return; }
    if (d.k === 'chest') { p.dlg = null; return; }
    const n = A.npcs[d.n];
    if (d.ph === 'hi') {
      if (d.i < n.hi.length - 1) { d.i++; return; }
      if (n.type === 'riddle') { d.ph = 'q'; d.q = 0; d.sel = 0; return; }
      d.ph = 'ask'; d.sel = 0; return;
    }
    if (d.ph === 'ask') { if (d.sel === 0) startTrial(E, d.n, players); p.dlg = null; return; }
    if (d.ph === 'q') {
      const R = RIDDLES[n.riddles[d.q]];
      if (d.sel === R.a) { if (d.q < n.riddles.length - 1) { d.q++; d.sel = 0; E.ev.push({ type: 'right' }); return; } succeed(E, d.n); d.ph = 'ok'; return; }
      E.ev.push({ type: 'wrongans' }); d.ph = 'bad'; return;
    }
    p.dlg = null;
  }
  function startTrial(E, i, players) {
    const A = adef(E.aid), n = A.npcs[i];
    if (E.trial != null) return;
    E.npcs[i].st = 'active'; E.trial = i; E.ev.push({ type: 'start' });
    if (n.type === 'gather') { const spots = gatherSpots(A, E.grid, n.count); E.picks = spots.map(s => [s[0] + 0.5, s[1] + 0.5, 0]); E.tt = n.time; E.got = 0; }
    if (n.type === 'fetch') { E.item = 'out'; }
    if (n.type === 'simon') { E.seq = []; for (let k = 0; k < n.len; k++) E.seq.push(Math.floor(Math.random() * n.stones.length)); E.sph = 'show'; E.st = -0.6; E.step = 0; E.lit = -1; E.occ = n.stones.map(() => 0); }
    if (n.type === 'chase') { E.tt = 60; }
  }
  function succeed(E, i) {
    const A = adef(E.aid), n = A.npcs[i];
    E.npcs[i].st = 'done'; if (E.trial === i) E.trial = null;
    E.basket.push(n.reward); E.ev.push({ type: 'reward', item: n.reward, npc: n.id });
    E.picks = null; if (n.type === 'fetch') E.item = 'done';
    if (E.npcs.every(s => s.st === 'done') && !E.done) { E.done = true; E.ev.push({ type: 'areadone' }); }
  }
  function fail(E, i) {
    E.npcs[i].st = 'idle'; E.trial = null; E.picks = null; E.ev.push({ type: 'fail', npc: i });
    const n = adef(E.aid).npcs[i];
    if (n.type === 'chase') { E.npcs[i].cx = n.critter.at[0] + 0.5; E.npcs[i].cy = n.critter.at[1] + 0.5; }
  }

  /* ---------- tick ---------- */
  function tick(E, players, dt) {
    const A = adef(E.aid); E.time += dt;
    for (const p of players) {
      // dialog input
      if (p.dlg) {
        const d = p.dlg; const choices = d.ph === 'q' ? 3 : (d.ph === 'ask' || (d.k === 'exit')) ? 2 : 0;
        if (choices) { if (p.eu) d.sel = (d.sel + choices - 1) % choices; if (p.ed) d.sel = (d.sel + 1) % choices; }
        if (p.pick) { if (choices && p.pick <= choices) { d.sel = p.pick - 1; p.eg = 1; } else if (!choices) p.eg = 1; }
        if (p.eg || p.ea) advance(E, p, players);
      } else if (p.eg || p.ea) talk(E, p, players);
      p.eg = p.ea = p.eu = p.ed = 0; p.pick = 0;
      Sim.steer(p, dt, 5.2, 14);
      Sim.move(p, p.vx * dt, p.vy * dt, (x, y) => solidAt(E, x, y));
    }
    Sim.separate(players);
    // plates (co-op gate)
    if (!E.gate) {
      const hold = players.length === 1 ? 7 : 0.35;
      A.plates.forEach((pl, i) => {
        const on = players.some(p => Math.floor(p.x) === pl[0] && Math.floor(p.y) === pl[1]);
        if (on) { if (E.plates[i] < hold - 0.01) E.ev.push({ type: 'plate', x: pl[0] + 0.5, y: pl[1] + 0.5, quiet: E.plates[i] > 0 }); E.plates[i] = hold; } else E.plates[i] = Math.max(0, E.plates[i] - dt);
      });
      if (E.plates.every(v => v > 0)) { E.gate = true; E.ev.push({ type: 'gate', x: A.gate[0][0] + 0.5, y: A.gate[0][1] + 0.5 }); }
    }
    // active trial
    const i = E.trial; if (i == null) return;
    const n = A.npcs[i];
    if (n.type === 'gather') {
      E.tt -= dt;
      E.picks.forEach(pk => { if (!pk[2] && players.some(p => Math.hypot(p.x - pk[0], p.y - pk[1]) < 0.7)) { pk[2] = 1; E.got++; E.ev.push({ type: 'pickup', x: pk[0], y: pk[1] }); } });
      if (E.got >= n.count) succeed(E, i); else if (E.tt <= 0) fail(E, i);
    }
    if (n.type === 'fetch' && E.item === 'out') {
      if (players.some(p => Math.hypot(p.x - n.item.at[0] - 0.5, p.y - n.item.at[1] - 0.5) < 0.8)) { E.item = 'got'; E.ev.push({ type: 'pickup', x: n.item.at[0] + 0.5, y: n.item.at[1] + 0.5, big: 1 }); }
    }
    if (n.type === 'simon') {
      E.st += dt;
      if (E.sph === 'show') { const k = Math.floor(E.st / 0.75); E.lit = (E.st >= 0 && k < E.seq.length && (E.st % 0.75) < 0.55) ? E.seq[k] : -1; if (E.st >= 0 && (E.st % 0.75) < dt && k < E.seq.length) E.ev.push({ type: 'note', k: E.seq[k] }); if (k >= E.seq.length) { E.sph = 'input'; E.lit = -1; } }
      else {
        n.stones.forEach((s, si) => {
          const on = players.some(p => Math.floor(p.x) === s[0] && Math.floor(p.y) === s[1]);
          if (on && !E.occ[si]) {
            if (E.seq[E.step] === si) { E.step++; E.lit = si; E.st = 0; E.ev.push({ type: 'note', k: si }); if (E.step >= E.seq.length) succeed(E, i); }
            else { fail(E, i); }
          }
          E.occ[si] = on ? 1 : 0;
        });
        if (E.st > 0.4) E.lit = -1;
      }
    }
    if (n.type === 'chase') {
      const s = E.npcs[i];
      let near = null, nd = 99; players.forEach(p => { const d = Math.hypot(p.x - s.cx, p.y - s.cy); if (d < nd) { nd = d; near = p; } });
      if (nd < 0.75) { succeed(E, i); s.cx = n.at[0] + 1.5; s.cy = n.at[1] + 0.5; return; }
      let vx = 0, vy = 0;
      if (nd < 5) { vx = s.cx - near.x; vy = s.cy - near.y; const m = Math.hypot(vx, vy) || 1; vx /= m; vy /= m;
        // try to avoid walls: sample directions
        let best = [vx, vy], bs = -9;
        for (let a = -2; a <= 2; a++) { const ang = Math.atan2(vy, vx) + a * 0.5, dx = Math.cos(ang), dy = Math.sin(ang);
          if (solidAt(E, Math.floor(s.cx + dx * 0.9), Math.floor(s.cy + dy * 0.9))) continue;
          const sc = Math.cos(a * 0.5) - (solidAt(E, Math.floor(s.cx + dx * 2), Math.floor(s.cy + dy * 2)) ? 0.6 : 0); if (sc > bs) { bs = sc; best = [dx, dy]; } }
        vx = best[0] * 3.9; vy = best[1] * 3.9;
      } else { const a = E.time * 0.7 + i; vx = Math.cos(a) * 1.2; vy = Math.sin(a * 1.3) * 1.2; }
      const c = { x: s.cx, y: s.cy, vx, vy };
      Sim.move(c, vx * dt, vy * dt, (x, y) => solidAt(E, x, y) || (E.grid[y] || '')[x] === 'G');
      s.cx = c.x; s.cy = c.y;
    }
  }
  function snap(E) { return { gate: E.gate, chest: E.chest, plates: E.plates, npcs: E.npcs, trial: E.trial, picks: E.picks, tt: E.tt, got: E.got, item: E.item, seq: E.seq ? E.seq.length : 0, step: E.step, sph: E.sph, lit: E.lit, basket: E.basket, done: E.done }; }
  return { create, spawn, tick, snap, paint, adef, solidAt, WALK, reach, gatherSpots };
})();
