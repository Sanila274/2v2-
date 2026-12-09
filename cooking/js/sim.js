/* Moonpot Kitchens — shared simulation helpers (movement, collision). Runs on the host only. */
'use strict';
const Sim = (() => {
  const R = 0.32;
  function newPlayer(slot, team, ch) {
    return { slot, team, ch, x: 2, y: 2, vx: 0, vy: 0, fx: 0, fy: 1, held: null, act: null, stun: 0, mv: 0,
      inp: { u: 0, d: 0, l: 0, r: 0, g: 0, a: 0 }, eg: 0, ea: 0, eu: 0, ed: 0, dlg: null, tpLock: -1 };
  }
  // move a circle through a tile world. solid(tx,ty) -> bool
  function move(p, dx, dy, solid) {
    p.x += dx; resolve(p, solid, 'x');
    p.y += dy; resolve(p, solid, 'y');
  }
  function resolve(p, solid, axis) {
    const x0 = Math.floor(p.x - R), x1 = Math.floor(p.x + R), y0 = Math.floor(p.y - R), y1 = Math.floor(p.y + R);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      if (!solid(tx, ty)) continue;
      const cx = Math.max(tx, Math.min(p.x, tx + 1)), cy = Math.max(ty, Math.min(p.y, ty + 1));
      let ddx = p.x - cx, ddy = p.y - cy; const d = Math.hypot(ddx, ddy);
      if (d < R) {
        if (d === 0) { // center inside tile: push along axis
          if (axis === 'x') p.x = (p.vx > 0 ? tx - R : tx + 1 + R); else p.y = (p.vy > 0 ? ty - R : ty + 1 + R);
          continue;
        }
        const push = R - d; p.x += ddx / d * push; p.y += ddy / d * push;
        if (axis === 'x' && Math.abs(ddx) > Math.abs(ddy)) p.vx *= 0.2; if (axis === 'y' && Math.abs(ddy) > Math.abs(ddx)) p.vy *= 0.2;
      }
    }
  }
  function steer(p, dt, speed, accel) {
    let ix = (p.inp.r ? 1 : 0) - (p.inp.l ? 1 : 0), iy = (p.inp.d ? 1 : 0) - (p.inp.u ? 1 : 0);
    if (p.stun > 0 || p.dlg) { ix = 0; iy = 0; }
    const m = Math.hypot(ix, iy); if (m) { ix /= m; iy /= m; p.fx = ix; p.fy = iy; }
    const k = Math.min(1, accel * dt);
    p.vx += (ix * speed - p.vx) * k; p.vy += (iy * speed - p.vy) * k;
    p.mv = Math.hypot(p.vx, p.vy) > 0.4 ? 1 : 0;
  }
  function separate(players) {
    for (let i = 0; i < players.length; i++) for (let j = i + 1; j < players.length; j++) {
      const a = players[i], b = players[j]; if (a.world !== b.world) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d > 0 && d < 0.62) { const push = (0.62 - d) / 2; a.x -= dx / d * push; a.y -= dy / d * push; b.x += dx / d * push; b.y += dy / d * push; }
    }
  }
  // facing target tile (prefers the tile straight ahead)
  function target(p, ok) {
    const cand = [];
    const ax = Math.abs(p.fx) >= Math.abs(p.fy);
    cand.push([Math.floor(p.x + p.fx * 0.8), Math.floor(p.y + p.fy * 0.8)]);
    if (ax) cand.push([Math.floor(p.x + Math.sign(p.fx) * 0.8), Math.floor(p.y)]); else cand.push([Math.floor(p.x), Math.floor(p.y + Math.sign(p.fy) * 0.8)]);
    for (const [x, y] of cand) if (ok(x, y)) return [x, y];
    return null;
  }
  // seeded rng
  function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; }; }
  return { newPlayer, move, steer, separate, target, rng, R };
})();
