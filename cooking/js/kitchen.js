/* Moonpot Kitchens — kitchen simulation (host-authoritative). */
'use strict';
const Kitchen = (() => {
  const STATION = '#CSFOWPRDBEx';
  const kdef = id => KITCHENS.find(k => k.id === id);

  function create(kid, team, nPlayers) {
    const K = kdef(kid);
    const grid = K.map.map(r => r.padEnd(26, ' '));
    const W = { kind: 'kitchen', kid, team, w: 26, h: grid.length, grid, st: {}, orders: [], score: 0, served: 0, missed: 0,
      time: K.time, total: K.time, bridge: 0, bt: 0, gust: { on: 0, dx: 0, dy: 0, t: 0, warn: 0 }, vt: 0, nextOrder: 1.5, oid: 1,
      pending: [], ev: [], done: false, tele: [], np: nPlayers };
    grid.forEach((row, y) => [...row].forEach((c, x) => {
      const i = y * 26 + x;
      if (c === 'T') W.tele.push(i);
      if ('.~=ivT1234 x'.includes(c)) return;
      const s = {};
      if (c === 'S') s.item = vessel('pot'); else if (c === 'F') s.item = vessel('pan'); else if (c === 'O') s.item = vessel('tin');
      else if (c === 'E') s.item = { t: 'ext' }; else if (c === 'P') s.n = nPlayers > 2 ? 6 : 5; else if (c === 'W') { s.n = 0; s.p = 0; } else if (c === 'R') s.n = 0;
      W.st[i] = s;
    }));
    return W;
  }
  const vessel = t => ({ t, c: [], st: 'empty', p: 0, b: 0 });
  const ch = (W, x, y) => (x < 0 || y < 0 || x >= W.w || y >= W.h) ? ' ' : W.grid[y][x];
  function solid(W, x, y) {
    const c = ch(W, x, y);
    if (c === '~') return W.bridge !== 0; if (c === '=') return W.bridge !== 1;
    return !'.ivT1234'.includes(c);
  }
  const isStation = (W, x, y) => { const c = ch(W, x, y); return c !== ' ' && c !== 'x' && !'.~=ivT1234'.includes(c); };
  function spawn(W, players) {
    const spots = [];
    W.grid.forEach((row, y) => [...row].forEach((c, x) => { if ('1234'.includes(c)) spots[+c - 1] = [x + 0.5, y + 0.5]; }));
    // players 3 and 4 start on the nearest free floor next to the first two
    const taken = new Set(spots.filter(Boolean).map(([x, y]) => Math.floor(x) + ',' + Math.floor(y)));
    for (let i = 0; i < players.length; i++) if (!spots[i]) {
      const st = spots[i % 2] || spots[0], q = [[Math.floor(st[0]), Math.floor(st[1])]], seen = new Set([q[0] + '']);
      while (q.length) { const [x, y] = q.shift(); if (!taken.has(x + ',' + y) && '.1234'.includes(ch(W, x, y))) { spots[i] = [x + 0.5, y + 0.5]; taken.add(x + ',' + y); break; }
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (x + dx) + ',' + (y + dy); if (!seen.has(k) && !solid(W, x + dx, y + dy)) { seen.add(k); q.push([x + dx, y + dy]); } } }
    }
    players.forEach((p, i) => { const s = spots[i] || [spots[0][0], spots[0][1]]; p.x = s[0]; p.y = s[1]; p.vx = p.vy = 0; p.held = null; p.fx = 0; p.fy = 1; p.stun = 0; p.dlg = null; });
  }

  /* ---------- components ---------- */
  const prepared = it => it.t === 'ing' && (!ING[it.id].chop || it.ch >= 1);
  const ingComp = it => ING[it.id].chop ? it.id + '~c' : it.id;
  const vesComp = v => v.t + ':' + v.c.slice().sort().join(',');
  function vesAccept(v, it) {
    if (v.st === 'burnt' || !prepared(it)) return false;
    const I = ING[it.id];
    if (v.t === 'pot') return I.pot && v.c.length < 3;
    if (v.t === 'pan') return I.pan && v.c.length < 1;
    if (v.t === 'tin') return I.bake && v.c.length < 3;
  }
  function vesAdd(v, it) { v.c.push(it.id); if (v.st === 'done' || v.st === 'cooking') { v.p *= (v.c.length - 1) / v.c.length; v.b = 0; } v.st = 'cooking'; }
  function plateAccept(pl, it) {
    if (pl.c.length >= 4) return false;
    if (it.t === 'ing') return prepared(it) && ING[it.id].plate;
    if (it.t === 'pot' || it.t === 'pan' || it.t === 'tin') return it.st === 'done' && it.c.length > 0;
    return false;
  }
  function plateAdd(pl, it) { pl.c.push(it.t === 'ing' ? ingComp(it) : vesComp(it)); }
  const vesEmpty = v => { v.c = []; v.st = 'empty'; v.p = 0; v.b = 0; };

  /* ---------- interactions ---------- */
  function grab(W, p) {
    const tg = Sim.target(p, (x, y) => isStation(W, x, y)); if (!tg) return;
    const [x, y] = tg, i = y * 26 + x, c = ch(W, x, y), s = W.st[i]; if (!s) return;
    if (s.fire > 0) return;
    const h = p.held;
    const crate = KITCHENS.find(k => k.id === W.kid).crates[c];
    const ev = (type, extra) => W.ev.push(Object.assign({ type, x: x + 0.5, y: y + 0.5 }, extra));
    const role = W.roles && W.roles[p.slot];
    if (!h) {
      if (crate) { if (s.jam > 0) { ev('nope', { slot: p.slot, why: 'jammed' }); return; } if (role === 'chef') { ev('nope', { slot: p.slot, why: 'noCrate' }); return; } p.held = { t: 'ing', id: crate, ch: 0 }; ev('pick'); return; }
      if (c === 'P') { if (s.n > 0) { s.n--; p.held = { t: 'plate', c: [] }; ev('pick'); } return; }
      if (c === 'R') { if (s.n > 0) { p.held = { t: 'dplates', n: s.n }; s.n = 0; ev('pick'); } return; }
      if (c === 'W') return;
      if (s.item) { p.held = s.item; s.item = null; ev('pick'); }
      return;
    }
    // holding something
    if (c === 'B') {
      if (h.t === 'ing') p.held = null; else if (h.t === 'plate') h.c = []; else if (h.t === 'pot' || h.t === 'pan' || h.t === 'tin') vesEmpty(h); else return;
      ev('trash'); return;
    }
    if (c === 'D') { if (h.t === 'plate' && h.c.length) { if (role === 'runner') { ev('nope', { slot: p.slot, why: 'noServe' }); return; } serve(W, p, x, y); } return; }
    if (c === 'W') { if (h.t === 'dplates') { s.n += h.n; p.held = null; ev('drop'); } return; }
    if (c === 'P') { if (h.t === 'plate' && !h.c.length) { s.n++; p.held = null; ev('drop'); } return; }
    if (c === 'R' || crate) {
      if (crate && h.t === 'plate' && h.c.length < 4) { const it = { t: 'ing', id: crate, ch: 0 }; if (plateAccept(h, it)) { plateAdd(h, it); ev('drop'); } }
      return;
    }
    const isCook = c === 'S' || c === 'F', isOven = c === 'O';
    if (!s.item) {
      if (isCook && !(h.t === 'pot' || h.t === 'pan')) return;
      if (isOven && h.t !== 'tin') return;
      if (!isCook && !isOven && h.t === 'dplates') { s.item = h; p.held = null; ev('drop'); return; }
      s.item = h; p.held = null; ev('drop'); return;
    }
    const it = s.item;
    // combine
    if (h.t === 'ing' && (it.t === 'pot' || it.t === 'pan' || it.t === 'tin')) { if (vesAccept(it, h)) { vesAdd(it, h); p.held = null; ev('plop'); } return; }
    if (h.t === 'ing' && it.t === 'plate') { if (plateAccept(it, h)) { plateAdd(it, h); p.held = null; ev('drop'); } return; }
    if (h.t === 'plate' && (it.t === 'pot' || it.t === 'pan' || it.t === 'tin')) { if (plateAccept(h, it)) { plateAdd(h, it); vesEmpty(it); ev('plop'); } return; }
    if ((h.t === 'pot' || h.t === 'pan' || h.t === 'tin') && it.t === 'plate') { if (plateAccept(it, h)) { plateAdd(it, h); vesEmpty(h); ev('plop'); } return; }
    if (h.t === 'plate' && it.t === 'ing') { if (plateAccept(h, it)) { plateAdd(h, it); s.item = null; ev('drop'); } return; }
    if ((h.t === 'pot' || h.t === 'pan' || h.t === 'tin') && it.t === 'ing') { if (vesAccept(h, it)) { vesAdd(h, it); h.st = h.st === 'cooking' ? 'cooking' : h.st; s.item = null; ev('plop'); } return; }
    if (h.t === 'dplates' && it.t === 'dplates') { it.n += h.n; p.held = null; return; }
    // vessel to vessel transfer (pour into empty)
    if (['pot', 'pan', 'tin'].includes(h.t) && h.t === it.t && h.c.length && !it.c.length && h.st !== 'burnt') { Object.assign(it, JSON.parse(JSON.stringify(h))); vesEmpty(h); ev('plop'); }
  }
  function serve(W, p, x, y) {
    const key = p.held.c.slice().sort().join('|');
    let best = -1;
    W.orders.forEach((o, i) => { if (best < 0 && RECIPES[o.r].c.slice().sort().join('|') === key) best = i; });
    if (best < 0) { W.ev.push({ type: 'wrong', x: x + 0.5, y: y + 0.5 }); return; }
    const o = W.orders[best], R = RECIPES[o.r];
    const tip = Math.round(10 * o.t / o.max);
    W.score += R.pts + tip; W.served++;
    W.orders.splice(best, 1);
    p.held = null; W.pending.push(5);
    W.ev.push({ type: 'serve', x: x + 0.5, y: y + 0.5, pts: R.pts + tip, r: o.r });
    if (W.orders.length < 2) W.nextOrder = Math.min(W.nextOrder, 2);
  }
  function use(W, p, dt) {
    p.act = null;
    if (p.held && p.held.t === 'ext') {
      p.act = 'spray';
      for (let d = 0.6; d <= 2.6; d += 0.5) {
        const tx = Math.floor(p.x + p.fx * d), ty = Math.floor(p.y + p.fy * d);
        for (const [ox, oy] of [[0, 0], [Math.round(-p.fy), Math.round(p.fx)], [Math.round(p.fy), Math.round(-p.fx)]]) {
          const s = W.st[(ty + oy) * 26 + tx + ox]; if (s && s.fire > 0 && d < 1.6 || s && s.fire > 0 && ox === 0 && oy === 0) { s.fire -= dt * 1.4; if (s.fire <= 0) { delete s.fire; delete s.fsp; W.ev.push({ type: 'out', x: tx + ox + 0.5, y: ty + oy + 0.5 }); } }
        }
      }
      return;
    }
    if (p.held) return;
    const tg = Sim.target(p, (x, y) => isStation(W, x, y)); if (!tg) return;
    const [x, y] = tg, i = y * 26 + x, c = ch(W, x, y), s = W.st[i];
    if (!s || s.fire > 0) return;
    if (c === 'C' && s.item && s.item.t === 'ing' && ING[s.item.id].chop && s.item.ch < 1) {
      if (W.roles && W.roles[p.slot] === 'runner') { if (p.ea) W.ev.push({ type: 'nope', slot: p.slot, why: 'noChop', x: x + 0.5, y: y + 0.5 }); return; }
      p.act = 'chop'; s.item.ch = Math.min(1, s.item.ch + dt / 1.5);
      if (s.item.ch >= 1) W.ev.push({ type: 'chopped', x: x + 0.5, y: y + 0.5 });
    } else if (c === 'W' && s.n > 0) {
      if (s.jam > 0) { if (p.ea) W.ev.push({ type: 'nope', slot: p.slot, why: 'jammed', x: x + 0.5, y: y + 0.5 }); return; }
      p.act = 'wash'; s.p += dt / 1.7;
      if (s.p >= 1) { s.p = 0; s.n--; const pi = Object.keys(W.st).find(k => ch(W, k % 26, Math.floor(k / 26)) === 'P'); if (pi) W.st[pi].n++; W.ev.push({ type: 'washed', x: x + 0.5, y: y + 0.5 }); }
    }
  }

  /* ---------- secret spoiler tricks ---------- */
  // what the spoiler could do to the station in front of them (also used for the phone button)
  function sabTarget(W, p) {
    const tg = Sim.target(p, (x, y) => isStation(W, x, y)); if (!tg) return null;
    const [x, y] = tg, i = y * 26 + x, c = ch(W, x, y), s = W.st[i]; if (!s || s.fire > 0) return null;
    const crate = KITCHENS.find(k => k.id === W.kid).crates[c], it = s.item;
    if (it && (it.t === 'pot' || it.t === 'pan' || it.t === 'tin') && it.c.length && it.st !== 'burnt') return { i, kind: 'heat' };
    if (crate) return s.jam > 0 ? null : { i, kind: 'jam' };
    if (c === 'P' && s.n > 0) return { i, kind: 'plate' };
    if (c === 'W') return s.jam > 0 ? null : { i, kind: 'clog' };
    if (it && it.t === 'ing') return { i, kind: 'spoil' };
    return null;
  }
  function sabotage(W, p) {
    if (W.sabCd > 0) return;
    const tg = sabTarget(W, p); if (!tg) return;
    W.sabQ = W.sabQ || []; W.sabQ.push({ t: 1.6, i: tg.i, kind: tg.kind }); W.sabCd = 16; W.sabs = (W.sabs || 0) + 1;
    W.sabNote = p.slot; // told privately to the spoiler, never broadcast
  }
  function applySab(W, q) {
    const s = W.st[q.i]; if (!s) return; const it = s.item, x = q.i % 26 + 0.5, y = Math.floor(q.i / 26) + 0.5;
    if (q.kind === 'heat' && it && it.c && it.c.length && it.st !== 'burnt') { it.p = 1; it.st = 'done'; it.b = Math.max(it.b || 0, 0.82); }
    else if (q.kind === 'jam') s.jam = 12;
    else if (q.kind === 'clog') s.jam = 10;
    else if (q.kind === 'plate' && s.n > 0) { s.n--; const ri = Object.keys(W.st).find(k => ch(W, k % 26, Math.floor(k / 26)) === 'R'); if (ri) W.st[ri].n++; }
    else if (q.kind === 'spoil' && it && it.t === 'ing') s.item = null;
    else return;
    W.ev.push({ type: 'sab', x, y, kind: q.kind });
  }

  /* ---------- tick ---------- */
  function tick(W, players, dt) {
    if (W.done) return;
    const K = kdef(W.kid);
    W.time -= dt;
    if (W.time <= 0) { W.time = 0; W.done = true; W.ev.push({ type: 'end' }); return; }
    // orders
    W.nextOrder -= dt;
    const maxO = W.np > 2 ? 5 : 4;
    if (W.nextOrder <= 0 && W.orders.length < maxO) {
      const r = K.recipes[Math.floor(Math.random() * K.recipes.length)];
      const max = RECIPES[r].tl * (W.np === 1 ? 1.25 : 1);
      W.orders.push({ id: W.oid++, r, t: max, max }); W.ev.push({ type: 'order' });
      W.nextOrder = W.orders.length < 2 ? 4 : (W.np === 1 ? 24 : 18) - Math.min(6, (W.total - W.time) / 30);
    }
    for (let i = W.orders.length - 1; i >= 0; i--) { const o = W.orders[i]; o.t -= dt; if (o.t <= 0) { W.orders.splice(i, 1); W.score = Math.max(0, W.score - 10); W.missed++; W.ev.push({ type: 'miss' }); } }
    // dirty plates returning
    for (let i = W.pending.length - 1; i >= 0; i--) { W.pending[i] -= dt; if (W.pending[i] <= 0) { W.pending.splice(i, 1); const ri = Object.keys(W.st).find(k => ch(W, k % 26, Math.floor(k / 26)) === 'R'); if (ri) W.st[ri].n++; } }
    // challenges
    if (K.challenge === 'bridges') {
      W.bt += dt;
      if (W.bt >= 9) {
        const closing = W.bridge === 0 ? '~' : '=';
        const blocked = players.some(p => ch(W, Math.floor(p.x), Math.floor(p.y)) === closing);
        if (!blocked) { W.bridge = 1 - W.bridge; W.bt = 0; W.ev.push({ type: 'bridge' }); }
      }
    }
    if (K.challenge === 'wind') {
      const g = W.gust; g.t += dt;
      if (!g.on && g.t > 12) { g.warn = 1; if (!g.dx && !g.dy) { const d = [[1, 0], [-1, 0], [0, 1], [0, -1]][Math.floor(Math.random() * 4)]; g.dx = d[0]; g.dy = d[1]; } }
      if (!g.on && g.t > 14) { g.on = 1; g.warn = 0; g.t = 0; W.ev.push({ type: 'gust' }); }
      if (g.on && g.t > 4) { g.on = 0; g.t = 0; g.dx = 0; g.dy = 0; }
    }
    if (K.challenge === 'vents') W.vt += dt;
    // secret spoiler: delayed tricks, jams wearing off
    if (W.roles) {
      if (W.sabCd > 0) W.sabCd -= dt;
      for (let i = (W.sabQ || []).length - 1; i >= 0; i--) { const q = W.sabQ[i]; q.t -= dt; if (q.t <= 0) { W.sabQ.splice(i, 1); applySab(W, q); } }
      for (const k in W.st) if (W.st[k].jam > 0) { W.st[k].jam -= dt; if (W.st[k].jam <= 0) delete W.st[k].jam; }
    }
    // stations: cooking, fire
    for (const k in W.st) {
      const s = W.st[k], idx = +k, x = idx % 26, y = Math.floor(idx / 26), c = W.grid[y][x];
      const it = s.item;
      if (it && (it.t === 'pot' || it.t === 'pan' || it.t === 'tin') && it.c.length && !(s.fire > 0) && it.st !== 'burnt') {
        const onHeat = (c === 'S' || c === 'F') && (it.t === 'pot' || it.t === 'pan') || c === 'O' && it.t === 'tin';
        if (onHeat) {
          const total = it.t === 'pot' ? 4 + 2 * it.c.length : it.t === 'pan' ? 5 : 9;
          if (it.st === 'cooking') { it.p += dt / total; if (it.p >= 1) { it.p = 1; it.st = 'done'; it.b = 0; W.ev.push({ type: 'cooked', x: x + 0.5, y: y + 0.5 }); } }
          else if (it.st === 'done') { it.b += dt / 9; if (it.b >= 1) { it.st = 'burnt'; s.fire = 1; s.fsp = 0; W.ev.push({ type: 'fire', x: x + 0.5, y: y + 0.5 }); } }
        }
      }
      if (s.fire > 0) {
        s.fire = Math.min(1, s.fire + dt * 0.05);
        s.fsp = (s.fsp || 0) + dt;
        if (s.fsp > 7) {
          s.fsp = 0;
          const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => (y + dy) * 26 + x + dx).filter(j => W.st[j] && !(W.st[j].fire > 0) && 'D' !== W.grid[Math.floor(j / 26)][j % 26]);
          if (nb.length) { const j = nb[Math.floor(Math.random() * nb.length)]; W.st[j].fire = 0.6; W.st[j].fsp = 0; const jt = W.st[j].item; if (jt && jt.t === 'ing') W.st[j].item = null; W.ev.push({ type: 'fire', x: j % 26 + 0.5, y: Math.floor(j / 26) + 0.5 }); }
        }
      }
    }
    // players
    for (const p of players) {
      if (p.stun > 0) p.stun -= dt;
      const onIce = ch(W, Math.floor(p.x), Math.floor(p.y)) === 'i';
      Sim.steer(p, dt, 4.6, onIce ? 1.6 : 16);
      let dx = p.vx * dt, dy = p.vy * dt;
      if (W.gust.on) { dx += W.gust.dx * 2.4 * dt; dy += W.gust.dy * 2.4 * dt; }
      Sim.move(p, dx, dy, (x, y) => solid(W, x, y));
      // teleporters
      const ti = Math.floor(p.y) * 26 + Math.floor(p.x);
      if (W.tele.includes(ti) && p.tpLock !== ti) { const o = W.tele.find(j => j !== ti); if (o != null) { W.ev.push({ type: 'tele', x: p.x, y: p.y }); p.x = o % 26 + 0.5; p.y = Math.floor(o / 26) + 0.5; p.tpLock = o; W.ev.push({ type: 'tele', x: p.x, y: p.y }); } }
      else if (!W.tele.includes(ti)) p.tpLock = -1;
      // vents
      if (K.challenge === 'vents' && ch(W, Math.floor(p.x), Math.floor(p.y)) === 'v' && p.stun <= 0 && ventState(W, ti) === 2) {
        p.stun = 1.1; const a = Math.random() * Math.PI * 2; p.vx = Math.cos(a) * 7; p.vy = Math.sin(a) * 7; W.ev.push({ type: 'bonk', x: p.x, y: p.y });
      }
      if (p.stun > 0) { Sim.move(p, p.vx * dt * 0.6, p.vy * dt * 0.6, (x, y) => solid(W, x, y)); p.vx *= 0.9; p.vy *= 0.9; }
      // actions
      if (p.stun <= 0) {
        if (p.eg) { grab(W, p); }
        if (p.inp.a) use(W, p, dt); else p.act = null;
        if (p.es && W.roles && W.traitor === p.slot) sabotage(W, p);
      }
      p.eg = 0; p.ea = 0; p.es = 0;
    }
    Sim.separate(players);
  }
  // 0 idle, 1 warning, 2 erupting
  function ventState(W, idx) {
    const ph = ((W.vt + (idx * 1.37) % 7) % 7);
    return ph > 6 ? 2 : ph > 4.6 ? 1 : 0;
  }
  function stars(W) { const K = kdef(W.kid); const sc = W.np === 1 ? 0.65 : 1; return K.stars.filter(s => W.score >= Math.round(s * sc)).length; }
  function snap(W) { return { roles: W.roles, sabs: W.sabs, st: W.st, orders: W.orders, score: W.score, served: W.served, missed: W.missed, time: W.time, bridge: W.bridge, bt: W.bt, gust: W.gust, vt: W.vt, done: W.done }; }

  return { create, spawn, tick, solid, ch, ventState, stars, snap, kdef, vessel, sabTarget };
})();
