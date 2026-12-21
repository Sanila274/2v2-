/* Moonpot Kitchens 3D — the kitchen, explore areas, world map, title and results as 3D scenes.
   Each scene is built once when it starts, then updated from the game state every frame. */
'use strict';
const Scenes = (() => {
  const { mesh, sphere, box, cyl, cone, torus, group, mat, canvasTex } = G3;
  const T3 = () => G3.T;
  const shade = (c, k) => Art.shade(c, k);
  const KTH = {
    cottage: { f1: '#f3e3c8', f2: '#ead6b4', top: '#d49a62', front: '#a2704a', wall: '#8a6a58', bg: '#4a3436', sky: '#2a1c22' },
    river: { f1: '#d9bc8c', f2: '#cfb07e', top: '#9a7352', front: '#6e4f38', wall: '#5a4030', bg: '#14304f', sky: '#0d1f3a' },
    ice: { f1: '#e2f0fb', f2: '#d5e8f6', top: '#a8cce0', front: '#7298b2', wall: '#5b7d98', bg: '#0f2036', sky: '#0b1828' },
    grove: { f1: '#4a6b4c', f2: '#436345', top: '#7a5f48', front: '#544030', wall: '#2a4030', bg: '#101c18', sky: '#08120e' },
    sky: { f1: '#f6f2ff', f2: '#ece6fc', top: '#cdbdf7', front: '#9f8ad6', wall: '#8d7ac4', bg: '#8fc8f5', sky: '#8fc8f5' },
    den: { f1: '#62423a', f2: '#573a33', top: '#8a5444', front: '#5a3028', wall: '#3a2020', bg: '#2a0f0c', sky: '#1a0806' },
  };
  const FLOOR = '.~=ivT1234';

  /* ---------- shared bits ---------- */
  function lights(scene, o) {
    const hemi = new (T3().HemisphereLight)(o.sky || 0xfff4e8, o.ground || 0x6a5a7a, o.hemi != null ? o.hemi : 1.25); scene.add(hemi);
    const sun = new (T3().DirectionalLight)(o.sun || 0xffffff, o.sunI != null ? o.sunI : 1.7);
    sun.position.set(o.sx || -6, 14, o.sz || 9); sun.castShadow = true;
    sun.shadow.mapSize.set(o.shadow || 1024, o.shadow || 1024);
    const s = sun.shadow.camera; s.left = -18; s.right = 18; s.top = 14; s.bottom = -14; s.near = 1; s.far = 50; sun.shadow.bias = -0.0015;
    scene.add(sun); scene.add(sun.target);
    return { hemi, sun };
  }
  // players: slot -> {model, key, held, heldKey}
  function syncPlayers(S, players, t, opts) {
    const seen = new Set();
    for (const p of players) {
      seen.add(p.slot);
      let e = S.pl.get(p.slot); const key = JSON.stringify(p.ch);
      if (!e || e.key !== key) { if (e) S.root.remove(e.g); e = { g: new (T3().Group)(), key, yaw: Math.atan2(p.fx || 0, p.fy || 1) }; e.model = Models.build(p.ch); e.model.scale.setScalar(opts && opts.scale || 1.2); e.g.add(e.model); S.root.add(e.g); S.pl.set(p.slot, e); }
      e.g.position.set(p.x, opts && opts.y || 0, p.y);
      const want = Math.atan2(p.fx || 0, p.fy == null ? 1 : p.fy);
      let d = want - e.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; e.yaw += d * Math.min(1, (opts && opts.dt || 0.016) * 14);
      e.g.rotation.y = e.yaw;
      const dt = opts && opts.dt || 0.016;
      e.reach = Math.max(0, (e.reach || 0) - dt * 4);
      Models.animate(e.model, { t: t + p.slot * 0.37, moving: p.mv, act: p.act, stun: p.stun, held: !!p.held, reach: e.reach });
      // a quick squash when picking up or putting down, and little dust puffs while running
      const base = opts && opts.scale || 1.2, sq = Math.sin(e.reach * Math.PI) * 0.12; e.model.scale.set(base * (1 + sq * 0.6), base * (1 - sq), base * (1 + sq * 0.6));
      if (S.puff && p.mv && !G3.low && Math.random() < dt * 6) S.puff(p.x - (p.fx || 0) * 0.25 + (Math.random() - 0.5) * 0.2, 0.06, p.y - (p.fy || 0) * 0.25, { col: '#f4ead8', vy: 0.25, life: 0.45, a: 0.45, s: 1.1, grow: 2 });
      const hk = Models.itemKey(p.held);
      if (hk !== e.heldKey && e.heldKey !== undefined) e.reach = 1;
      if (hk !== e.heldKey) { if (e.held) e.g.remove(e.held); e.held = p.held ? Models.item(p.held) : null; if (e.held) { e.held.position.set(0, 0.46, 0.4); e.held.scale.setScalar(1.05); e.held.userData.pop = 1; e.g.add(e.held); } e.heldKey = hk; }
      if (e.held) { e.held.position.y = 0.46 + (p.mv ? Math.abs(Math.sin((t + p.slot) * 11)) * 0.03 : 0); const u = e.held.userData; if (u.pop > 0) { u.pop = Math.max(0, u.pop - (opts && opts.dt || 0.016) * 5); e.held.scale.setScalar(1.05 * (1 + Math.sin(u.pop * Math.PI) * 0.35)); } }
      e.g.visible = true;
      if (e.light) e.light.position.set(p.x, 1.6, p.y);
    }
    for (const [slot, e] of S.pl) if (!seen.has(slot)) { S.root.remove(e.g); S.pl.delete(slot); }
  }
  // little particles (steam, smoke, spray, sparks)
  // meshes are reused from a pool so puffs of steam don't create garbage every frame
  function particles(S) {
    S.parts = []; S.partG = group(S.root); const pool = { basic: [], glow: [] }, cap = G3.low ? 70 : 160;
    S.puff = (x, y, z, o) => {
      if (S.parts.length > cap) return;
      const kind = o.glow ? 'glow' : 'basic';
      let m = pool[kind].pop();
      if (!m) { m = mesh(sphere(0.06), '#ffffff', 0, 0, 0, { shadow: false, kind, extra: { transparent: true, opacity: 0.7, depthWrite: false } }); m.material = m.material.clone(); m.userData.kind = kind; }
      m.material.color.set(o.col || '#ffffff'); if (kind === 'glow') m.material.emissive.set(o.col || '#ffffff');
      m.position.set(x, y, z); m.visible = true;
      Object.assign(m.userData, { vx: o.vx || 0, vy: o.vy != null ? o.vy : 0.6, vz: o.vz || 0, life: o.life || 1.2, age: 0, a: o.a || 0.7, grow: o.grow != null ? o.grow : 1.5, s: o.s || 1 });
      m.scale.setScalar(m.userData.s); m.material.opacity = m.userData.a; S.partG.add(m); S.parts.push(m);
    };
    S.stepParts = dt => {
      for (let i = S.parts.length - 1; i >= 0; i--) { const m = S.parts[i], u = m.userData; u.age += dt;
        if (u.age >= u.life) { S.partG.remove(m); pool[u.kind].push(m); S.parts[i] = S.parts[S.parts.length - 1]; S.parts.pop(); continue; }
        m.position.x += u.vx * dt; m.position.y += u.vy * dt; m.position.z += u.vz * dt; const k = u.age / u.life;
        m.scale.setScalar(u.s * (1 + k * u.grow)); m.material.opacity = u.a * (1 - k); }
    };
  }

  /* ================= KITCHEN ================= */
  function kitchen(W) {
    const THREE = T3(), K = Kitchen.kdef(W.kid), th = KTH[K.theme] || KTH.cottage, dark = K.challenge === 'dark';
    const scene = new THREE.Scene(); scene.background = new THREE.Color(th.sky);
    const root = group(scene);
    const S = { kind: 'kitchen', scene, root, W, pl: new Map(), st: {}, fires: {}, bridges: [], vents: [], teles: [], K };
    const L = lights(scene, dark ? { hemi: 0.18, sunI: 0.12, sky: 0x8090ff, ground: 0x202040 } : K.theme === 'den' ? { sun: 0xffd0b0, sky: 0xffc0a0, ground: 0x5a2010 } : K.theme === 'ice' ? { sky: 0xe8f6ff, ground: 0x7090b0 } : {});
    L.sun.position.set(W.w / 2 - 6, 14, W.h / 2 + 9); L.sun.target.position.set(W.w / 2, 0, W.h / 2);
    // floor (painted once)
    const tex = canvasTex(W.w * 32, W.h * 32, (c) => {
      for (let y = 0; y < W.h; y++) for (let x = 0; x < W.w; x++) {
        const ch = W.grid[y][x]; if (ch === ' ' || ch === '~' || ch === '=') continue;
        c.fillStyle = (x + y) % 2 ? th.f1 : th.f2; c.fillRect(x * 32, y * 32, 32, 32);
        if (ch === 'i') { c.fillStyle = 'rgba(170,225,255,.8)'; c.fillRect(x * 32, y * 32, 32, 32); c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x * 32 + 5, y * 32 + 20); c.lineTo(x * 32 + 14, y * 32 + 11); c.moveTo(x * 32 + 17, y * 32 + 27); c.lineTo(x * 32 + 27, y * 32 + 17); c.stroke(); }
      }
    });
    tex.magFilter = THREE.NearestFilter;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W.w, W.h), new THREE.MeshToonMaterial({ map: tex, transparent: true, alphaTest: 0.5 }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(W.w / 2, 0, W.h / 2); floor.receiveShadow = true; root.add(floor);
    // what lies beyond the floor
    if (K.theme === 'river') { const w = mesh(new THREE.PlaneGeometry(60, 40), '#1f4f7a', W.w / 2, -0.5, W.h / 2, { rx: -Math.PI / 2, shadow: false }); w.receiveShadow = true; root.add(w); S.water = w;
      for (let i = 0; i < 14; i++) { const l = group(root, (i * 7.3) % (W.w + 8) - 4, -0.4, i % 2 ? -2 - (i % 3) : W.h + 1 + (i % 3)); l.add(mesh(box(0.25, 0.3, 0.25), '#e8584f', 0, 0, 0)); l.add(mesh(sphere(0.08), '#ffd27a', 0, 0.05, 0, { kind: 'glow' })); (S.lanterns = S.lanterns || []).push(l); } }
    else if (K.theme === 'den') { root.add(mesh(new THREE.PlaneGeometry(60, 40), '#ff6a2a', W.w / 2, -0.6, W.h / 2, { rx: -Math.PI / 2, kind: 'glow', shadow: false })); }
    else if (K.theme === 'sky') { for (let i = 0; i < 22; i++) { const c = group(root, (i * 5.7) % (W.w + 10) - 5, -1.6 - (i % 3) * 0.5, (i * 3.1) % (W.h + 10) - 5); [0, 0.5, -0.5].forEach((dx, k) => c.add(mesh(sphere(0.7 - k * 0.15), '#ffffff', dx, 0, k * 0.2, { shadow: false }))); (S.clouds = S.clouds || []).push(c); } }
    else root.add(mesh(new THREE.PlaneGeometry(60, 40), shade(th.bg, -0.25), W.w / 2, -0.05, W.h / 2, { rx: -Math.PI / 2, shadow: false }));
    // tiles
    const statics = [];
    const facing = (x, y) => { const f = [[0, 1], [0, -1], [1, 0], [-1, 0]].find(([dx, dy]) => FLOOR.includes((W.grid[y + dy] || '')[x + dx] || '#')); return f ? Math.atan2(f[0], f[1]) : 0; };
    for (let y = 0; y < W.h; y++) for (let x = 0; x < W.w; x++) {
      const c = W.grid[y][x], X = x + 0.5, Z = y + 0.5;
      if (c === ' ' || c === '.' || '1234'.includes(c) || c === 'i') continue;
      if (c === '~' || c === '=') { const b = group(root, X, 0, Z); for (let i = 0; i < 4; i++) b.add(mesh(box(0.22, 0.1, 0.95), i % 2 ? '#b88a5a' : '#a87a4a', -0.36 + i * 0.24, -0.05, 0, { receive: true })); b.userData = { grp: c }; S.bridges.push(b); continue; }
      if (c === 'v') { const v = group(root, X, 0.01, Z); v.add(mesh(cyl(0.42, 0.42, 0.02, 18), '#2a1410', 0, 0, 0, { shadow: false })); const core = mesh(cyl(0.28, 0.28, 0.03, 18), '#5a2016', 0, 0.01, 0, { shadow: false }); core.material = core.material.clone(); v.add(core); v.userData = { idx: y * 26 + x, core }; S.vents.push(v); continue; }
      if (c === 'T') { const g = group(root, X, 0.02, Z); g.add(mesh(torus(0.36, 0.05), '#9fffe0', 0, 0.02, 0, { rx: Math.PI / 2, kind: 'glow' })); g.add(mesh(cyl(0.3, 0.3, 0.01, 20), '#8cffd2', 0, 0, 0, { kind: 'glow', extra: { transparent: true, opacity: 0.5 }, shadow: false })); S.teles.push(g); continue; }
      if (c === 'x') { const w = mesh(box(1, 1.3, 1), th.wall, X, 0.65, Z, { receive: true }); root.add(w); statics.push(w); if (K.theme === 'grove') { const b = mesh(sphere(0.5), '#2f5a3a', X, 1.35, Z, { sy: 0.6 }); root.add(b); statics.push(b); } continue; }
      // counter
      const top = mat(th.top), side = mat(th.front);
      const ctr = new THREE.Mesh(box(1, 0.8, 1), [side, side, top, side, side, side]); ctr.position.set(X, 0.4, Z); ctr.castShadow = true; ctr.receiveShadow = true; root.add(ctr); statics.push(ctr);
      const d = group(root, X, 0.8, Z); d.rotation.y = facing(x, y); statics.push(d);
      const crate = K.crates[c];
      const st = { decor: d, hold: group(root, X, 0.8, Z), c, key: '' };
      if (crate) { d.add(mesh(box(0.84, 0.3, 0.84), '#c08a52', 0, 0.15, 0)); d.add(mesh(box(0.86, 0.05, 0.05), '#94683e', 0, 0.2, 0.4)); d.add(mesh(box(0.05, 0.05, 0.86), '#94683e', 0.4, 0.2, 0));
        [[-0.2, -0.14, 1.05], [0.2, -0.1, 1.05], [0, 0.12, 1.5]].forEach(([a, b, k]) => { const g = Models.ing(crate, false); g.position.set(a, 0.3, b); g.scale.setScalar(k); d.add(g); }); st.hold.position.y = 1.1; }
      switch (c) {
        case 'C': d.add(mesh(box(0.72, 0.05, 0.56), '#f0d6a8', 0, 0.025, 0)); d.add(mesh(box(0.04, 0.012, 0.22), '#c8ccd8', 0.26, 0.06, -0.08, { ry: 0.3 })); st.hold.position.y = 0.85; break;
        case 'S': case 'F': d.add(mesh(box(0.86, 0.04, 0.86), '#3a3a48', 0, 0.02, 0)); { const r = mesh(torus(0.22, 0.03), '#555566', 0, 0.05, 0, { rx: Math.PI / 2 }); r.material = r.material.clone(); d.add(r); st.burner = r; } st.hold.position.y = 0.86; break;
        case 'O': d.add(mesh(box(0.92, 0.5, 0.86), '#b5523a', 0, 0.25, 0)); { const door = mesh(box(0.6, 0.26, 0.02), '#3a2020', 0, 0.22, 0.44, { kind: 'glow', extra: { emissiveIntensity: 0 } }); door.material = door.material.clone(); d.add(door); st.door = door; } st.hold.position.y = 1.32; break;
        case 'W': d.add(mesh(box(0.8, 0.06, 0.7), '#9fd8f0', 0, 0.01, 0)); d.add(mesh(box(0.6, 0.04, 0.5), '#5ab0dc', 0, 0.05, 0)); d.add(mesh(cyl(0.03, 0.03, 0.3), '#b8c0cc', 0, 0.15, -0.3)); d.add(mesh(cyl(0.025, 0.025, 0.16), '#b8c0cc', 0, 0.29, -0.22, { rx: Math.PI / 2 })); st.stack = group(root, X, 0.86, Z); break;
        case 'P': st.stack = group(root, X, 0.8, Z); break;
        case 'R': d.add(mesh(box(0.8, 0.06, 0.8), '#d8c8b0', 0, 0.03, 0)); st.stack = group(root, X, 0.86, Z); break;
        case 'D': { d.add(mesh(box(0.9, 0.04, 0.9), '#7a5232', 0, 0.02, 0)); const glow = mesh(box(0.8, 0.02, 0.8), '#ffd87a', 0, 0.05, 0, { kind: 'glow', extra: { emissiveIntensity: 0.6 } }); glow.material = glow.material.clone(); d.add(glow); st.glow = glow;
          d.add(mesh(box(0.08, 0.9, 0.08), '#e0a030', -0.42, 0.45, -0.42)); d.add(mesh(box(0.08, 0.9, 0.08), '#e0a030', 0.42, 0.45, -0.42)); d.add(mesh(box(0.92, 0.12, 0.1), '#e0a030', 0, 0.9, -0.42));
          const s = mesh(new THREE.OctahedronGeometry(0.12), '#fff6c0', 0, 0.62, -0.42, { kind: 'glow' }); d.add(s); s.userData.dyn = 1; st.star = s; break; }
        case 'B': d.add(mesh(cyl(0.3, 0.26, 0.42, 16), '#6b7a8a', 0, 0.21, 0)); d.add(mesh(cyl(0.31, 0.31, 0.04, 16), '#3a4450', 0, 0.44, 0)); st.hold.position.y = 1.3; break;
      }
      S.st[y * 26 + x] = st;
    }
    // a back wall with windows and shelves, so indoor kitchens feel like a room rather than a floating floor
    if (['cottage', 'ice', 'grove'].includes(K.theme)) {
      const wc = shade(th.wall, 0.12), win = K.theme === 'ice' ? '#bfe8ff' : K.theme === 'grove' ? '#b8ffcf' : '#ffe2a0';
      const wall = mesh(box(W.w + 0.6, 2.7, 0.35), wc, W.w / 2, 1.35, -0.18, { receive: true }); root.add(wall); statics.push(wall);
      const trim = mesh(box(W.w + 0.7, 0.16, 0.42), shade(th.wall, -0.2), W.w / 2, 2.72, -0.16); root.add(trim); statics.push(trim);
      for (let x = 2.5; x < W.w - 1.5; x += 5.2) {
        const fr = mesh(box(1.5, 1.0, 0.08), shade(th.wall, -0.3), x, 1.85, 0.0); root.add(fr); statics.push(fr);
        const gl = mesh(box(1.3, 0.82, 0.06), win, x, 1.85, 0.04, { kind: 'glow', extra: { emissiveIntensity: 0.55 }, shadow: false }); root.add(gl); statics.push(gl);
        const bar = mesh(box(0.06, 0.82, 0.1), shade(th.wall, -0.3), x, 1.85, 0.06); root.add(bar); statics.push(bar);
        // a shelf with jars between windows
        const sx = x + 2.6; if (sx < W.w - 1) { const sh = mesh(box(1.4, 0.08, 0.3), '#a2704a', sx, 1.75, 0.02); root.add(sh); statics.push(sh);
          ['#e8584f', '#7cc46a', '#ffd27a', '#8ed1fc'].forEach((c, i) => { const j = mesh(cyl(0.1, 0.1, 0.24, 10), c, sx - 0.5 + i * 0.33, 1.91, 0.04); root.add(j); statics.push(j); }); }
      }
      if (K.theme === 'grove') for (let x = 0.5; x < W.w; x += 1.6) { const v = mesh(sphere(0.32), '#3f8f6a', x, 2.75, -0.1, { sy: 0.7 }); root.add(v); statics.push(v); }
    }
    G3.bake(statics, root);
    // the outline on the station your chef will use
    S.hl = []; for (let i = 0; i < 4; i++) { const h = group(root); [[0, -0.47, 1], [0, 0.47, 1], [-0.47, 0, 0], [0.47, 0, 0]].forEach(([a, b, hz]) => { const m = mesh(box(hz ? 0.98 : 0.06, 0.05, hz ? 0.06 : 0.98), '#fff3a0', a, 0, b, { kind: 'glow', shadow: false }); m.userData.dyn = 1; h.add(m); }); h.visible = false; S.hl.push(h); }
    // dark kitchens: little lamps for each chef
    if (dark) { S.pLights = []; for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xffe0b0, 0, 6.5, 1.4); scene.add(l); S.pLights.push(l); }
      S.glows = []; for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xffa860, 0, 4, 1.6); scene.add(l); S.glows.push(l); } }
    particles(S);
    // camera: fit the whole kitchen under the order cards
    const cam = new THREE.PerspectiveCamera(30, 16 / 9, 0.1, 200);
    S.camTarget = new THREE.Vector3(); S.fit = fitCamera(cam, S.camTarget, W.w, W.h, 52, 105); S.cv = null;
    S.camera = cam;
    return S;
  }
  // find a distance and target so the box [0..w]x[0..h] (counters 0.8 high) fills the area below `topPx`
  function fitCamera(cam, target, w, h, tiltDeg, topPx) {
    const THREE = T3(), tilt = tiltDeg * Math.PI / 180, v = new THREE.Vector3();
    const pts = [[0, 0, -0.2], [w, 0, -0.2], [0, 1.3, -0.2], [w, 1.3, -0.2], [0, 0.8, h], [w, 0.8, h], [0, 0, h], [w, 0, h]];
    const top = 1 - 2 * topPx / 720, bot = -0.985, want = (top + bot) / 2;
    const place = (d, dz) => { target.set(w / 2, 0, h / 2 + dz); cam.position.set(w / 2, Math.sin(tilt) * d, h / 2 + dz + Math.cos(tilt) * d); cam.lookAt(target); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9; pts.forEach(([x, y, z]) => { v.set(x, y, z).project(cam); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }); return { x0, x1, y0, y1 }; };
    for (let d = 10; d < 90; d += 0.25) {
      let lo = -6, hi = 6, r;
      for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; r = place(d, m); if ((r.y0 + r.y1) / 2 > want) hi = m; else lo = m; }
      if (r.x0 >= -0.985 && r.x1 <= 0.985 && r.y1 <= top && r.y0 >= bot) return { d, tx: target.x, tz: target.z, tilt };
    }
    return { d: 60, tx: target.x, tz: target.z, tilt };
  }
  // zoom in on the chefs, zoom out as they spread apart (never past the whole-kitchen view)
  function followCam(S, W, players, dt) {
    const F = S.fit, cam = S.camera; if (!players.length) return;
    let x0 = 99, x1 = -99, z0 = 99, z1 = -99; players.forEach(p => { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.y); z1 = Math.max(z1, p.y); });
    const near = S.near ? 13.5 : 19, spread = Math.max(x1 - x0, (z1 - z0) * 1.9), wantW = Math.max(near, spread + (S.near ? 9 : 11)), dMin = near / 0.95;
    const d = Math.min(F.d, wantW / 0.95), k = F.d > dMin ? Math.max(0, Math.min(1, (d - dMin) / (F.d - dMin))) : 1;
    const half = d * 0.476, cx = Math.max(half - 0.6, Math.min(W.w - half + 0.6, (x0 + x1) / 2)), cz = (z0 + z1) / 2 + 0.4;
    const tx = cx + (F.tx - cx) * k, tz = cz + (F.tz - cz) * k;
    const c = S.cv || (S.cv = { d: F.d, tx: F.tx, tz: F.tz }), a = Math.min(1, dt * 2.5);
    c.d += (d - c.d) * a; c.tx += (tx - c.tx) * a; c.tz += (tz - c.tz) * a;
    cam.position.set(c.tx, Math.sin(F.tilt) * c.d, c.tz + Math.cos(F.tilt) * c.d); cam.lookAt(c.tx, 0, c.tz);
  }
  function updateKitchen(S, W, players, t, dt) {
    const K = S.K;
    // bridges
    S.bridges.forEach(b => { const open = (b.userData.grp === '~') === (W.bridge === 0); const ty = open ? 0 : -0.7; b.position.y += (ty - b.position.y) * Math.min(1, dt * 6);
      b.visible = b.position.y > -0.65; const warn = open && W.bt > 7 && Math.sin(t * 20) > 0; b.children.forEach(m => m.position.x += 0); b.rotation.z = warn ? Math.sin(t * 30) * 0.03 : 0; });
    S.vents.forEach(v => { const vs = Kitchen.ventState(W, v.userData.idx); const col = vs === 2 ? '#ffb84a' : vs === 1 ? (Math.sin(t * 16) > 0 ? '#ff6a2a' : '#a8341a') : '#5a2016';
      v.userData.core.material.color.set(col); if (vs === 2 && Math.random() < dt * 30) S.puff(v.position.x + (Math.random() - 0.5) * 0.4, 0.1, v.position.z + (Math.random() - 0.5) * 0.4, { col: '#ffa040', glow: 1, vy: 2.5, life: 0.6, a: 0.9, s: 1.4 }); });
    S.teles.forEach((g, i) => { g.rotation.y = t * 1.5 + i; g.children[0].scale.setScalar(1 + Math.sin(t * 3 + i) * 0.06); });
    if (S.water) S.water.position.y = -0.5 + Math.sin(t) * 0.03;
    (S.lanterns || []).forEach((l, i) => { l.position.y = -0.38 + Math.sin(t * 1.5 + i) * 0.06; });
    (S.clouds || []).forEach((c, i) => { c.position.x += dt * 0.3; if (c.position.x > W.w + 6) c.position.x = -6; });
    // stations
    let gi = 0;
    for (const k in S.st) {
      const st = S.st[k], s = W.st[k] || {}, it = s.item;
      const key = Models.itemKey(it);
      if (key !== st.key) { G3.clear(st.hold); const m = Models.item(it); if (m) { st.hold.add(m); if (st.key !== '' || S.ready) st.pop = 1; } st.key = key; }
      if (st.pop > 0) { st.pop = Math.max(0, st.pop - dt * 5); const k = 1 + Math.sin(st.pop * Math.PI) * 0.3; st.hold.scale.set(k, 1 + Math.sin(st.pop * Math.PI) * 0.45, k); }
      const cooking = it && (it.st === 'cooking' || it.st === 'done') && it.c && it.c.length;
      if (st.burner) { const hot = cooking && (st.c === 'S' || st.c === 'F'); st.burner.material.color.set(hot ? (Math.sin(t * 10) > 0 ? '#ff7a3a' : '#ffb04a') : '#555566'); }
      if (st.door) st.door.material.emissiveIntensity = cooking && st.c === 'O' ? 0.6 + 0.3 * Math.sin(t * 8) : 0;
      if (st.door && cooking && st.c === 'O') st.door.material.color.set('#ffaa40'); else if (st.door) st.door.material.color.set('#3a2020');
      if (cooking && Math.random() < dt * (it.st === 'done' ? 5 : 3)) S.puff(st.hold.position.x + (Math.random() - 0.5) * 0.2, st.hold.position.y + 0.25, st.hold.position.z, { col: '#ffffff', vy: 0.7, life: 1.3, a: 0.55 });
      if (it && it.st === 'burnt' && Math.random() < dt * 8) S.puff(st.hold.position.x, st.hold.position.y + 0.25, st.hold.position.z, { col: '#3a3030', vy: 0.9, life: 1.6, a: 0.7, s: 1.4 });
      if (st.glow) { st.glow.material.emissiveIntensity = 0.45 + 0.3 * Math.sin(t * 3); st.star.rotation.y = t * 2; st.star.position.y = 0.62 + Math.sin(t * 3) * 0.04; }
      if (st.stack) { const n = st.c === 'P' ? s.n || 0 : st.c === 'W' || st.c === 'R' ? s.n || 0 : 0; if (st.stack.userData.n !== n) { G3.clear(st.stack); for (let i = 0; i < Math.min(n, 6); i++) { const p = Models.plate([], st.c !== 'P'); p.position.y = i * 0.045; st.stack.add(p); } st.stack.userData.n = n; } }
      // fire
      let f = S.fires[k];
      if (s.fire > 0) {
        if (!f) { f = S.fires[k] = group(S.root, st.hold.position.x, 0.85, st.hold.position.z); [['#ff5a1a', 0.32, 0.7], ['#ffb03a', 0.22, 0.55], ['#fff0a0', 0.12, 0.35]].forEach(([c, r, h], i) => f.add(mesh(cone(r, h, 8), c, 0, h / 2, 0, { kind: 'glow', shadow: false, extra: { transparent: true, opacity: 0.9 } }))); }
        f.children.forEach((m, i) => { m.scale.set(1 + Math.sin(t * 13 + i) * 0.12, (0.6 + s.fire * 0.6) * (1 + Math.sin(t * 17 + i * 2) * 0.15), 1 + Math.cos(t * 11 + i) * 0.12); m.rotation.y = t * (i + 1); });
        if (Math.random() < dt * 10) S.puff(f.position.x + (Math.random() - 0.5) * 0.3, 1.4, f.position.z, { col: '#3a3030', vy: 1, life: 1.4, a: 0.6, s: 1.5 });
        if (S.glows && gi < S.glows.length) { S.glows[gi].position.set(f.position.x, 1.4, f.position.z); S.glows[gi].intensity = 3; gi++; }
      } else if (f) { S.root.remove(f); delete S.fires[k]; }
      if (S.glows && gi < S.glows.length && (st.c === 'D' || (cooking && it.st === 'cooking'))) { S.glows[gi].position.set(st.hold.position.x, 1.3, st.hold.position.z); S.glows[gi].intensity = st.c === 'D' ? 2 : 1.2; S.glows[gi].color.set(st.c === 'D' ? 0xffe08a : 0xff9a50); gi++; }
    }
    if (S.glows) for (; gi < S.glows.length; gi++) S.glows[gi].intensity = 0;
    syncPlayers(S, players, t, { dt });
    S.hl.forEach((h, i) => { const tg = S.targets && S.targets[i]; h.visible = !!tg; if (tg) { h.position.set(tg[0] + 0.5, tg[2] || 0.83, tg[1] + 0.5); h.scale.setScalar(1 + Math.sin(t * 6) * 0.025); } });
    followCam(S, W, players, dt); S.ready = true;
    if (S.pLights) S.pLights.forEach((l, i) => { const p = players[i]; l.intensity = p ? 7 : 0; if (p) l.position.set(p.x, 1.5, p.y); });
    // spray
    players.forEach(p => { if (p.act === 'spray' && Math.random() < dt * 40) S.puff(p.x + p.fx * 0.5, 0.55, p.y + p.fy * 0.5, { col: '#eef6ff', vx: p.fx * 3 + (Math.random() - 0.5), vz: p.fy * 3 + (Math.random() - 0.5), vy: 0.3, life: 0.6, a: 0.8, s: 1.6 });
      if (p.act === 'wash' && Math.random() < dt * 12) S.puff(p.x + p.fx * 0.6, 0.95, p.y + p.fy * 0.6, { col: '#bfe6ff', vy: 0.6, vx: (Math.random() - 0.5) * 0.5, life: 0.8, a: 0.8 });
      if (p.act === 'chop' && Math.random() < dt * 8) S.puff(p.x + p.fx * 0.7, 0.9, p.y + p.fy * 0.7, { col: '#b8f08a', vy: 1, vx: (Math.random() - 0.5) * 1.5, life: 0.4, a: 0.9, grow: 0 }); });
    S.stepParts(dt);
  }

  /* ================= EXPLORE ================= */
  const ETH = {
    meadow: { g1: '#a9da8a', g2: '#a1d382', path: '#ecd7a4', water: '#7cc6e8', tree: '#5fae5a', tree2: '#4f9a4a', trunk: '#8a6040', sky: '#bfe6ff', light: {} },
    river: { g1: '#8fc79a', g2: '#87bf92', path: '#e4cf9c', water: '#2e7aa8', tree: '#3f8f6a', tree2: '#357a5a', trunk: '#6e4f38', sky: '#2a3a6a', light: { hemi: 0.9, sunI: 1.0, sky: 0xc0c8ff } },
    cave: { g1: '#6a6788', g2: '#625f80', path: '#8682a6', water: '#4fd1e0', tree: '#6b5a9a', tree2: '#5a4a88', trunk: '#3a3050', sky: '#1a1830', light: { hemi: 0.7, sunI: 0.6, sky: 0x9a90ff } },
    woods: { g1: '#466e50', g2: '#41684b', path: '#9a8a66', water: '#3a8aa0', tree: '#2f5a3a', tree2: '#284f32', trunk: '#4a3628', sky: '#14201a', light: { hemi: 0.7, sunI: 0.7, sky: 0xb0a0ff } },
    cloud: { g1: '#fffaff', g2: '#f6eefc', path: '#ffd6ec', water: '#9fd3ff', tree: '#fff', tree2: '#f0e8ff', trunk: '#d8c8f0', sky: '#8fc0f0', light: { sky: 0xfff0ff } },
  };
  function explore(E) {
    const THREE = T3(), A = Explore.adef(E.aid), th = ETH[A.theme], grid = E.grid;
    const scene = new THREE.Scene(); scene.background = new THREE.Color(th.sky); scene.fog = new THREE.Fog(th.sky, 18, 42);
    const root = group(scene);
    const S = { kind: 'explore', scene, root, pl: new Map(), npcs: [], A };
    const L = lights(scene, Object.assign({ shadow: G3.low ? 1024 : 2048 }, th.light)); S.sun = L.sun;
    const walk = c => '.,f*=sk'.includes(c);
    // ground texture
    const tex = canvasTex(A.w * 32, A.h * 32, (c) => {
      for (let y = 0; y < A.h; y++) for (let x = 0; x < A.w; x++) {
        const ch = grid[y][x]; if (ch === ' ' || ch === '~') continue;
        c.fillStyle = (x * 3 + y * 5) % 7 < 3 ? th.g1 : th.g2; c.fillRect(x * 32, y * 32, 32, 32);
        if (ch === ',' || ch === '=' && A.theme !== 'cloud') { c.fillStyle = th.path; c.beginPath(); c.roundRect(x * 32 + 1, y * 32 + 1, 30, 30, 9); c.fill(); }
        if (ch === 's') Art.star(c, x * 32 + 16, y * 32 + 16, 5, 'rgba(255,214,245,.9)');
      }
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(A.w, A.h), new THREE.MeshToonMaterial({ map: tex, transparent: true, alphaTest: 0.5 }));
    ground.rotation.x = -Math.PI / 2; ground.position.set(A.w / 2, 0, A.h / 2); ground.receiveShadow = true; root.add(ground);
    if (A.theme === 'cloud') { for (let i = 0; i < 40; i++) { const c = group(root, (i * 7.7) % (A.w + 16) - 8, -1.5 - (i % 4) * 0.7, (i * 5.3) % (A.h + 16) - 8); [0, 0.8, -0.8].forEach((dx, k) => c.add(mesh(sphere(1 - k * 0.2), '#ffffff', dx, 0, k * 0.3, { shadow: false }))); } }
    else root.add(mesh(new THREE.PlaneGeometry(A.w + 40, A.h + 40), shade(th.tree2, -0.3), A.w / 2, -0.4, A.h / 2, { rx: -Math.PI / 2, shadow: false }));
    // instanced scenery
    const inst = (g, m, list, cb) => { if (!list.length) return null; const im = new THREE.InstancedMesh(g, typeof m === 'string' ? mat(m) : m, list.length); const o = new THREE.Object3D();
      list.forEach((p, i) => { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); cb(o, p, i); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.castShadow = true; im.receiveShadow = true; root.add(im); return im; };
    const by = {}; for (let y = 0; y < A.h; y++) for (let x = 0; x < A.w; x++) { const c = grid[y][x]; (by[c] = by[c] || []).push([x, y]); }
    const hsh = (x, y) => ((x * 73856093) ^ (y * 19349663)) >>> 0;
    const water = by['~'] || [];
    inst(box(1, 0.3, 1), new THREE.MeshToonMaterial({ color: th.water, transparent: true, opacity: 0.85 }), water, (o, [x, y]) => o.position.set(x + 0.5, -0.2, y + 0.5));
    if (water.length) S.waterIM = root.children[root.children.length - 1];
    const bridge = by['='] || [];
    if (A.theme === 'cloud') ['#ff9fbf', '#ffd27a', '#a8f0c0', '#9fd8ff', '#c9b8ff'].forEach((col, k) => inst(box(1, 0.08, 0.2), col, bridge, (o, [x, y]) => o.position.set(x + 0.5, 0.04, y + 0.1 + k * 0.2)));
    else inst(box(1, 0.12, 0.9), '#c09060', bridge, (o, [x, y]) => o.position.set(x + 0.5, 0.02, y + 0.5));
    const trees = A.theme === 'cloud' ? [] : by.T || [];
    inst(cyl(0.12, 0.16, 0.8, 8), th.trunk, trees, (o, [x, y]) => o.position.set(x + 0.5, 0.4, y + 0.5));
    inst(sphere(0.55), th.tree2, trees, (o, [x, y]) => { const s = 0.85 + (hsh(x, y) % 30) / 100; o.position.set(x + 0.5, 1.1 * s, y + 0.5); o.scale.set(s, s * 0.95, s); });
    inst(sphere(0.38), th.tree, trees, (o, [x, y]) => { o.position.set(x + 0.38, 1.55, y + 0.45); });
    if (A.theme === 'cloud' && by.T) inst(sphere(0.45), '#ffffff', by.T, (o, [x, y]) => { o.position.set(x + 0.5, 0.35, y + 0.5); o.scale.set(1.2, 0.7, 1.2); });
    const apples = A.theme === 'meadow' ? trees.filter(([x, y]) => (x + y) % 5 === 0) : [];
    inst(sphere(0.07), '#e8584f', apples, (o, [x, y]) => o.position.set(x + 0.2, 1.3, y + 0.85));
    if (A.theme === 'cloud') inst(new THREE.OctahedronGeometry(0.28), mat('#fff3a8', 'glow'), by.r || [], (o, [x, y]) => { o.position.set(x + 0.5, 0.5, y + 0.5); });
    else inst(new THREE.DodecahedronGeometry(0.36), mat('#8a8698'), by.r || [], (o, [x, y]) => { o.position.set(x + 0.5, 0.22, y + 0.5); o.rotation.set(hsh(x, y) % 3, hsh(y, x) % 5, 0); o.scale.set(1.1, 0.75, 1); });
    ['#b89cff', '#7fe3e0', '#ff9fd0'].forEach((col, k) => inst(cone(0.18, 1, 6), mat(col, 'glow', { emissiveIntensity: 0.45 }), (by.c || []).filter(([x, y]) => (x * 7 + y) % 3 === k), (o, [x, y]) => { o.position.set(x + 0.3 + (hsh(x, y) % 4) / 10, 0.45, y + 0.5); o.rotation.z = ((hsh(x, y) % 5) - 2) * 0.1; }));
    inst(cone(0.1, 0.6, 5), mat('#c9b8ff', 'glow', { emissiveIntensity: 0.4 }), by.c || [], (o, [x, y]) => { o.position.set(x + 0.7, 0.3, y + 0.35); });
    const lamps = by.l || []; inst(cyl(0.05, 0.06, 1.3, 6), '#5a4030', lamps, (o, [x, y]) => o.position.set(x + 0.5, 0.65, y + 0.5));
    inst(box(0.32, 0.36, 0.32), mat('#ffd27a', 'glow'), lamps, (o, [x, y]) => o.position.set(x + 0.5, 1.4, y + 0.5));
    const mush = by.m || []; inst(cyl(0.1, 0.13, 0.7, 8), '#efe2cc', mush, (o, [x, y]) => o.position.set(x + 0.5, 0.35, y + 0.5));
    [0, 1].forEach(k => inst(new THREE.SphereGeometry(0.5, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(k ? '#4fe0a0' : '#c070ff', 'glow', { emissiveIntensity: 0.35 }), mush.filter(([x, y]) => (x + y) % 2 === k), (o, [x, y]) => o.position.set(x + 0.5, 0.65, y + 0.5)));
    const fence = by['#'] || []; inst(box(0.1, 0.7, 0.1), '#a87848', fence, (o, [x, y]) => o.position.set(x + 0.15, 0.35, y + 0.5)); inst(box(0.1, 0.7, 0.1), '#a87848', fence, (o, [x, y]) => o.position.set(x + 0.85, 0.35, y + 0.5)); inst(box(1, 0.1, 0.08), '#c09060', fence, (o, [x, y]) => o.position.set(x + 0.5, 0.5, y + 0.5));
    const fl = by.f || []; ['#ff8fb1', '#ffe27a', '#c9b8ff'].forEach((col, k) => inst(sphere(0.07), col, fl, (o, [x, y]) => o.position.set(x + [0.25, 0.7, 0.42][k], 0.07, y + [0.3, 0.62, 0.78][k])));
    inst(cone(0.05, 0.4, 4), shade(th.g1, -0.3), by['*'] || [], (o, [x, y], i) => { o.position.set(x + 0.2 + (i % 3) * 0.3, 0.2, y + 0.3 + (i % 2) * 0.4); o.rotation.z = (i % 5 - 2) * 0.15; });
    inst(cone(0.05, 0.36, 4), shade(th.g1, -0.2), by['*'] || [], (o, [x, y], i) => { o.position.set(x + 0.55 + (i % 2) * 0.2, 0.18, y + 0.6); });
    // gate
    S.gate = group(root); (A.gate || []).forEach(([x, y]) => { const g = group(S.gate, x + 0.5, 0, y + 0.5); g.add(mesh(box(0.96, 1.4, 0.3), '#7a5a8f', 0, 0.7, 0)); for (let i = 0; i < 3; i++) g.add(mesh(box(0.12, 1.3, 0.34), '#9a78b0', -0.3 + i * 0.3, 0.7, 0)); g.add(mesh(sphere(0.12), '#ffdc78', 0, 0.9, 0.2, { kind: 'glow' })); });
    S.arch = group(root); (A.gate || []).forEach(([x, y]) => { const a = group(S.arch, x + 0.5, 0, y + 0.5); a.add(mesh(torus(0.5, 0.06, Math.PI), '#ffd27a', 0, 0.9, 0, { kind: 'glow' })); }); S.arch.visible = false;
    // pressure plates, simon stones, chest, exit sign
    S.plates = A.plates.map(([x, y]) => { const g = group(root, x + 0.5, 0.02, y + 0.5); g.add(mesh(cyl(0.42, 0.46, 0.06, 20), '#a8a4b8', 0, 0.03, 0)); const top = mesh(cyl(0.3, 0.3, 0.04, 20), '#c4c0d4', 0, 0.07, 0); top.material = top.material.clone(); g.add(top); g.userData.top = top; return g; });
    const scol = ['#ff8fb1', '#ffd27a', '#7fe3a0', '#8ec5ff', '#c9b8ff', '#ff9f5a'];
    S.stones = []; A.npcs.forEach((n, i) => { if (n.type !== 'simon') return; n.stones.forEach((s, k) => { const g = mesh(cyl(0.4, 0.44, 0.1, 18), scol[k], s[0] + 0.5, 0.05, s[1] + 0.5); g.material = g.material.clone(); g.userData = { npc: i, k, col: scol[k] }; root.add(g); S.stones.push(g); }); });
    S.chest = group(root, A.chest[0] + 0.5, 0, A.chest[1] + 0.5); S.chest.add(mesh(box(0.7, 0.4, 0.5), '#a8683a', 0, 0.2, 0)); S.chest.add(mesh(box(0.72, 0.05, 0.52), '#ffcf3a', 0, 0.3, 0));
    S.lid = group(S.chest, 0, 0.4, -0.25); S.lid.add(mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.7, 14, 1, false, 0, Math.PI), '#c07840', 0, 0, 0.25, { rz: Math.PI / 2 })); S.lid.add(mesh(box(0.1, 0.12, 0.05), '#ffcf3a', 0, 0.02, 0.5));
    { const s = group(root, A.exit[0] + 0.5, 0, A.exit[1] + 0.5); s.add(mesh(cyl(0.05, 0.05, 1.1, 6), '#8a6040', 0, 0.55, 0)); s.add(mesh(box(0.7, 0.32, 0.06), '#c09060', 0, 1, 0)); s.add(mesh(cone(0.12, 0.14, 4), '#5a3a20', 0, 1.02, 0.05, { rx: Math.PI / 2, ry: Math.PI / 4 })); }
    // npcs
    A.npcs.forEach((n, i) => { const look = Object.assign({ apron: 'none', hat: 'none', face: 'none', back: 'none', eyes: 'dot' }, n.look); const g = group(root, n.at[0] + 0.5, 0, n.at[1] + 0.5); const m = Models.build(look); m.scale.setScalar(1.08); g.add(m); S.npcs.push({ g, m, n, i }); });
    S.critters = []; A.npcs.forEach((n, i) => { if (n.type !== 'chase') return; const g = group(root); const m = Models.build(Object.assign({ hat: 'none', face: 'none', back: 'none', eyes: 'dot', apron: 'none' }, n.critter.look)); m.scale.setScalar(0.72); g.add(m); S.critters.push({ g, m, i }); });
    S.fetch = []; A.npcs.forEach((n, i) => { if (n.type !== 'fetch') return; const g = group(root, n.item.at[0] + 0.5, 0.5, n.item.at[1] + 0.5);
      if (n.item.kind === 'lure') { g.add(mesh(sphere(0.14), '#ffcf3a', 0, 0, 0, { sy: 1.2 })); g.add(mesh(sphere(0.05), '#e8584f', 0, 0.12, 0.06)); }
      else if (n.item.kind === 'pick') { g.add(mesh(cyl(0.03, 0.03, 0.5, 6), '#8a6040', 0, 0, 0, { rz: 0.6 })); g.add(mesh(box(0.4, 0.08, 0.06), '#9fe8ff', -0.12, 0.2, 0, { rz: 0.6 })); }
      else g.add(mesh(new THREE.OctahedronGeometry(0.22), mat('#fff3a8', 'glow'), 0, 0, 0));
      S.fetch.push({ g, i }); });
    S.picks = group(root); S.pickKey = '';
    particles(S);
    if (A.theme === 'woods' || A.theme === 'river' || A.theme === 'cave') { S.flies = []; for (let i = 0; i < 40; i++) { const f = mesh(sphere(0.04), '#e8ff9a', (i * 7.7) % A.w, 0.8 + (i % 5) * 0.3, (i * 3.9) % A.h, { kind: 'glow', shadow: false }); f.userData = { x: f.position.x, z: f.position.z, i }; root.add(f); S.flies.push(f); } }
    S.camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 200);
    S.cam = null;
    return S;
  }
  function updateExplore(S, E, players, me, t, dt) {
    const A = S.A;
    S.gate.visible = !E.gate; S.arch.visible = !!E.gate;
    S.plates.forEach((g, i) => { const on = E.plates[i] > 0 || E.gate; g.userData.top.material.color.set(on ? '#ffe9a0' : '#c4c0d4'); g.userData.top.position.y = on ? 0.05 : 0.07; });
    S.stones.forEach(s => { const lit = E.trial === s.userData.npc && E.lit === s.userData.k; s.material.color.set(lit ? '#ffffff' : s.userData.col); s.position.y = lit ? 0.12 : 0.05; });
    S.lid.rotation.x = E.chest ? -1.9 : 0;
    if (E.chest && Math.random() < dt * 6) S.puff(S.chest.position.x + (Math.random() - 0.5) * 0.4, 0.5, S.chest.position.z, { col: '#fff6c0', glow: 1, vy: 0.9, life: 1, a: 0.9, grow: 0 });
    // npcs face the nearest player
    S.npcs.forEach(({ g, m, n, i }) => { let near = null, nd = 99; players.forEach(p => { const d = Math.hypot(p.x - n.at[0] - 0.5, p.y - n.at[1] - 0.5); if (d < nd) { nd = d; near = p; } });
      const yaw = near && nd < 5 ? Math.atan2(near.x - g.position.x, near.y - g.position.z) : 0; g.rotation.y += (yaw - g.rotation.y) * Math.min(1, dt * 5);
      const S2 = E.npcs[i]; Models.animate(m, { t: t + i * 1.7, act: nd < 2.2 && S2.st === 'idle' ? 'wave' : S2.st === 'done' && nd < 3 ? 'cheer' : null }); });
    S.critters.forEach(c => { const st = E.npcs[c.i]; c.g.visible = st.st !== 'done'; if (st.cx == null) return; const ox = c.g.position.x, oz = c.g.position.z; c.g.position.set(st.cx, 0, st.cy);
      const mv = Math.hypot(st.cx - ox, st.cy - oz) > 0.001; if (mv) c.g.rotation.y = Math.atan2(st.cx - ox, st.cy - oz); Models.animate(c.m, { t: t * 1.5, moving: mv || E.trial === c.i }); });
    S.fetch.forEach(f => { const hide = E.npcs[f.i].st === 'done' || E.item === 'got' && E.trial === f.i; f.g.visible = !hide; f.g.position.y = 0.5 + Math.sin(t * 3) * 0.1; f.g.rotation.y = t * 1.5; });
    // gather picks
    const pk = E.picks && E.trial != null ? JSON.stringify(E.picks) + E.trial : '';
    if (pk !== S.pickKey) { G3.clear(S.picks); S.pickKey = pk; if (pk) { const n = A.npcs[E.trial]; E.picks.forEach(p => { if (p[2]) return; const g = group(S.picks, p[0], 0.4, p[1]);
      if (n.item === 'firefly') g.add(mesh(sphere(0.08), '#e8ff9a', 0, 0, 0, { kind: 'glow' })); else { const m = Models.ing(n.item, false); m.scale.setScalar(1.3); g.add(m); }
      g.add(mesh(new (T3().OctahedronGeometry)(0.05), '#fff6c0', 0.18, 0.25, 0, { kind: 'glow' })); }); } }
    S.picks.children.forEach((g, i) => { g.position.y = 0.35 + Math.sin(t * 4 + i) * 0.1; g.rotation.y = t * 2; });
    if (S.flies) S.flies.forEach(f => { const u = f.userData; f.position.x = u.x + Math.sin(t * 0.5 + u.i) * 1.5; f.position.z = u.z + Math.cos(t * 0.4 + u.i) * 1.2; f.material = f.material; f.visible = Math.sin(t * 3 + u.i) > -0.4; });
    syncPlayers(S, players, t, { dt });
    S.stepParts(dt);
    // camera follows my chef(s)
    const focus = me.length ? me : players; if (!focus.length) return;
    const fx = focus.reduce((s, p) => s + p.x, 0) / focus.length, fz = focus.reduce((s, p) => s + p.y, 0) / focus.length;
    if (!S.cam) S.cam = { x: fx, z: fz }; S.cam.x += (fx - S.cam.x) * Math.min(1, dt * 5); S.cam.z += (fz - S.cam.z) * Math.min(1, dt * 5);
    S.camera.position.set(S.cam.x, 8.2, S.cam.z + 8.6); S.camera.lookAt(S.cam.x, 0.4, S.cam.z + 0.3);
    S.sun.position.set(S.cam.x - 6, 14, S.cam.z + 9); S.sun.target.position.set(S.cam.x, 0, S.cam.z);
  }

  /* ================= WORLD MAP ================= */
  const MCOL = { cottage: '#f2a65a', river: '#5b8ee6', ice: '#8ed1fc', grove: '#4fb39a', sky: '#c9b8ff', den: '#e8584f', meadow: '#7cc46a', cave: '#8f6bf0', woods: '#3f8f6a', cloud: '#ffd6ec' };
  const mapXZ = id => { const [x, y] = MAP_POS[id]; return [(x / 1280 - 0.5) * 26, (y / 720 - 0.5) * 15.5]; };
  function worldMap() {
    const THREE = T3();
    const scene = new THREE.Scene(); scene.background = new THREE.Color('#bfe6ff'); scene.fog = new THREE.Fog('#bfe6ff', 30, 60);
    const root = group(scene);
    const S = { kind: 'map', scene, root, pl: new Map(), nodes: {}, key: '' };
    const L = lights(scene, { shadow: G3.low ? 1024 : 2048 }); L.sun.position.set(-8, 16, 10);
    root.add(mesh(new THREE.PlaneGeometry(120, 120), '#7cc6e8', 0, -0.3, 0, { rx: -Math.PI / 2, shadow: false }));
    const isl = mesh(cyl(16, 17, 0.6, 48), '#a6d488', 0, -0.25, 0, { sz: 0.62, receive: true }); isl.receiveShadow = true; root.add(isl);
    root.add(mesh(cyl(17.2, 17.6, 0.35, 48), '#ecd7a4', 0, -0.32, 0, { sz: 0.63, shadow: false }));
    [[-9, -4, 3, '#94c878'], [8, -5, 3.5, '#94c878'], [-2, -6, 2.5, '#b8de9a'], [11, 2, 2, '#b8de9a'], [-12, 3, 2, '#94c878']].forEach(([x, z, r, c]) => root.add(mesh(sphere(r), c, x, -0.6, z, { sy: 0.45 })));
    for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 9 + (i * 37 % 50) / 10; const x = Math.cos(a) * r * 1.4, z = Math.sin(a) * r * 0.55; if (Math.abs(z) > 9) continue; const t = group(root, x, 0, z); t.add(mesh(cyl(0.08, 0.1, 0.5, 6), '#8a6040', 0, 0.25, 0)); t.add(mesh(cone(0.38, 0.9, 7), i % 2 ? '#4f9a4a' : '#5fae5a', 0, 0.85, 0)); }
    S.clouds = []; for (let i = 0; i < 8; i++) { const c = group(root, -20 + i * 6, 5 + (i % 3), -8 - (i % 2) * 3); [0, 0.9, -0.9].forEach((dx, k) => c.add(mesh(sphere(0.9 - k * 0.15), '#ffffff', dx, 0, 0, { shadow: false }))); S.clouds.push(c); }
    // path stones along every place
    const pts = PATH.map(id => { const [x, z] = mapXZ(id); return new THREE.Vector3(x, 0.05, z); });
    const curve = new THREE.CatmullRomCurve3(pts); const n = 90;
    const im = new THREE.InstancedMesh(cyl(0.16, 0.18, 0.06, 10), mat('#c8a070'), n); const o = new THREE.Object3D();
    for (let i = 0; i < n; i++) { const p = curve.getPoint(i / (n - 1)); o.position.set(p.x, 0.04, p.z); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } im.receiveShadow = true; root.add(im);
    // places
    PATH.forEach(id => { const [x, z] = mapXZ(id), g = group(root, x, 0, z), isK = id[0] === 'k', D = isK ? Kitchen.kdef(id) : Explore.adef(id), col = MCOL[D.theme];
      const lit = group(g), grey = group(g);
      const build = (dst, c, roofC, glow) => {
        dst.add(mesh(cyl(0.95, 1.05, 0.18, 24), shade(c, 0.35), 0, 0.09, 0));
        if (isK) { dst.add(mesh(box(1.1, 0.8, 0.9), c, 0, 0.58, 0)); dst.add(mesh(cone(0.92, 0.7, 4), roofC, 0, 1.33, 0, { ry: Math.PI / 4 })); dst.add(mesh(box(0.18, 0.45, 0.18), '#8a6a58', 0.3, 1.5, -0.1)); dst.add(mesh(box(0.3, 0.44, 0.04), '#7a4a2a', 0, 0.4, 0.46)); dst.add(mesh(box(0.24, 0.2, 0.04), glow ? '#ffe9a0' : '#ccc', -0.34, 0.68, 0.46, { kind: glow ? 'glow' : undefined })); }
        else { const tc = D.theme === 'cave' ? '#8f6bf0' : D.theme === 'cloud' ? '#ffffff' : D.theme === 'woods' ? '#2f5a3a' : '#5fae5a';
          if (D.theme === 'cave') { dst.add(mesh(new THREE.DodecahedronGeometry(0.6), c === '#b8b0c0' ? c : '#8a8698', 0, 0.4, 0, { sy: 0.8 })); [[-0.3, 0.2], [0.35, -0.1], [0.05, 0.4]].forEach(([a, b]) => dst.add(mesh(cone(0.14, 0.7, 6), c === '#b8b0c0' ? c : '#b89cff', a, 0.5, b, { kind: glow ? 'glow' : undefined, extra: glow ? { emissiveIntensity: 0.5 } : undefined }))); }
          else if (D.theme === 'cloud') [[-0.3, 0], [0.3, 0], [0, 0.3]].forEach(([a, b]) => dst.add(mesh(sphere(0.42), c === '#b8b0c0' ? c : '#ffffff', a, 0.5, b)));
          else { [[-0.35, 0.1], [0.35, -0.1], [0, -0.35]].forEach(([a, b], k) => { dst.add(mesh(cyl(0.07, 0.09, 0.4, 6), '#8a6040', a, 0.38, b)); dst.add(mesh(sphere(0.38 - k * 0.04), c === '#b8b0c0' ? c : tc, a, 0.85, b)); }); if (D.theme === 'river') dst.add(mesh(cyl(0.4, 0.4, 0.05, 16), c === '#b8b0c0' ? c : '#5b8ee6', 0.2, 0.2, 0.45)); }
        }
      };
      build(lit, col, shade(col, -0.35), true); build(grey, '#b8b0c0', '#9a92a4', false);
      const ring = mesh(torus(1.15, 0.07), '#ffe27a', 0, 0.12, 0, { rx: Math.PI / 2, kind: 'glow', shadow: false }); g.add(ring);
      S.nodes[id] = { g, lit, grey, ring, isK };
    });
    // a little flag on the next place to play
    S.flag = group(root); S.flag.add(mesh(cyl(0.035, 0.035, 1.5, 6), '#8a6040', 0, 0.75, 0)); { const f = mesh(box(0.55, 0.34, 0.03), '#ff8fb1', 0.29, 1.3, 0, { shadow: false }); S.flag.add(f); S.flagCloth = f; }
    S.camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 200);
    // the camera follows the chefs along the path; drag to look around (S.pan), it drifts back when you pick a place
    S.cam = null; S.pan = 0; S.panT = 0; S.u = null; S.hover = null;
    const xs = PATH.map(id => mapXZ(id)[0]); S.minX = Math.min(...xs); S.maxX = Math.max(...xs);
    particles(S);
    return S;
  }
  // where along the path a place is (0..1)
  const pathU = id => PATH.indexOf(id) / (PATH.length - 1);
  function updateMap(S, M, players, t, dt, o) {
    o = o || {};
    const sel = M.nodes[M.sel], next = o.next;
    PATH.forEach(id => { const N = S.nodes[id]; if (!N) return; const shown = M.nodes.includes(id), open = M.open.includes(id), on = sel === id, hv = S.hover === id;
      N.g.visible = shown; N.lit.visible = open; N.grey.visible = !open; N.ring.visible = on || hv;
      N.g.position.y = on ? Math.abs(Math.sin(t * 4)) * 0.15 : 0; N.ring.scale.setScalar((hv && !on ? 1.08 : 1) + Math.sin(t * 4) * 0.05);
      const k = Math.min(1, dt * 10), want = hv ? 1.18 : on ? 1.1 : 1; N.lit.scale.setScalar(N.lit.scale.x + (want - N.lit.scale.x) * k); N.grey.scale.copy(N.lit.scale);
      if (N.isK && open && Math.random() < dt * 1.5) S.puff(N.g.position.x + 0.3, 1.8, N.g.position.z - 0.1, { col: '#ffffff', vy: 0.5, life: 2, a: 0.6, s: 1.6 }); });
    S.flag.visible = !!next && next !== sel; if (next) { const [fx, fz] = mapXZ(next); S.flag.position.set(fx + 0.75, 0, fz - 0.55); S.flagCloth.rotation.y = Math.sin(t * 3) * 0.25; S.flagCloth.position.y = 1.3 + Math.sin(t * 5) * 0.02; }
    S.clouds.forEach((c, i) => { c.position.x += dt * 0.5; if (c.position.x > 22) c.position.x = -22; });
    // the chefs walk along the stone path to the place you picked
    const curve = S.curve || (S.curve = new (T3().CatmullRomCurve3)(PATH.map(id => { const [x, z] = mapXZ(id); return new (T3().Vector3)(x, 0, z); })));
    const goal = pathU(sel); if (S.u == null) S.u = goal;
    const step = dt * 0.55, moving = Math.abs(goal - S.u) > 0.002; S.u += Math.max(-step, Math.min(step, goal - S.u));
    const dir = Math.sign(goal - S.u) || 1;
    const ps = players.map((p, i) => { const u = Math.max(0, Math.min(1, S.u - dir * i * 0.018)), q = curve.getPoint(u), tg = curve.getTangent(u);
      const side = moving ? 0 : (i % 2 ? 0.55 : -0.55) * (i < 2 ? 1 : 1.6);
      return { slot: p.slot, ch: p.ch, x: q.x - 1.0 + side * 0.3 + (moving ? 0 : -0.25), y: q.z + 1.05 + (moving ? 0 : Math.floor(i / 2) * 0.45), fx: moving ? tg.x * dir : 0, fy: moving ? tg.z * dir : 1, mv: moving ? 1 : 0, act: !moving && o.cheer ? 'cheer' : null }; });
    syncPlayers(S, ps, t, { dt, scale: 1.35 });
    // camera
    const cw = o.near ? 19 : 24; // how many tiles across the view should show
    const D = cw / (2 * Math.tan(17 * Math.PI / 180) * S.camera.aspect) / 1;
    const half = cw * 0.2, lo = S.minX + half, hi = S.maxX - half;
    const chefX = curve.getPoint(S.u).x;
    S.panT = Math.max(0, S.panT - dt); if (S.panT <= 0) S.pan *= Math.max(0, 1 - dt * 2.5);
    const clampX = x => lo > hi ? (S.minX + S.maxX) / 2 : Math.max(lo, Math.min(hi, x));
    const tx = clampX(chefX + S.pan); if (S.panT > 0) S.pan = tx - chefX; // don't drag past the ends
    if (!S.cam) S.cam = { x: tx }; S.cam.x += (tx - S.cam.x) * Math.min(1, dt * (S.panT > 0 ? 18 : 4));
    const tilt = 60 * Math.PI / 180, cz = o.near ? 1.9 : 0.8;
    S.camera.position.set(S.cam.x, Math.sin(tilt) * D, cz + Math.cos(tilt) * D); S.camera.lookAt(S.cam.x, 0, cz);
    S.unitsPerPx = cw / (o.vw || 1280);
    S.stepParts(dt);
  }

  /* ================= TITLE ================= */
  function title(chars) {
    const THREE = T3();
    const scene = new THREE.Scene(); scene.background = new THREE.Color('#241b3a'); scene.fog = new THREE.Fog('#241b3a', 14, 30);
    const root = group(scene);
    const S = { kind: 'title', scene, root, pl: new Map() };
    lights(scene, { sky: 0xffe6f2, ground: 0x4a3a6a, hemi: 1.1, sunI: 1.5 });
    const warm = new THREE.PointLight(0xffb060, 6, 8, 1.5); warm.position.set(0, 1.4, 0); scene.add(warm); S.warm = warm;
    root.add(mesh(cyl(4.2, 4.4, 0.3, 40), '#ead6b4', 0, -0.15, 0, { receive: true }));
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; root.add(mesh(box(0.5, 0.2, 0.5), i % 2 ? '#f3e3c8' : '#d49a62', Math.cos(a) * 3.9, 0.02, Math.sin(a) * 3.9, { ry: -a })); }
    // big moon pot
    root.add(mesh(cyl(0.95, 0.85, 1, 28), '#55586a', 0, 0.5, 0)); root.add(mesh(torus(0.95, 0.07), '#3a3c48', 0, 1, 0, { rx: Math.PI / 2 }));
    const soup = mesh(cyl(0.9, 0.9, 0.05, 28), '#ffb84a', 0, 0.95, 0, { kind: 'glow', extra: { emissiveIntensity: 0.35 } }); root.add(soup);
    root.add(mesh(new THREE.TorusGeometry(0.75, 0.12, 8, 24, Math.PI * 1.4), mat('#ffe27a', 'glow'), 0, 2.6, -1.2, { rz: -0.4 }));
    S.spoon = group(root, 0.3, 1, 0); S.spoon.add(mesh(cyl(0.04, 0.04, 1.4, 6), '#c08a52', 0, 0.5, 0, { rz: 0.3 }));
    // floating ingredients
    S.float = []; ['tomato', 'carrot', 'mushroom', 'moonberry', 'fish', 'cheese', 'lettuce', 'egg'].forEach((id, i) => { const g = Models.ing(id, false); g.scale.setScalar(1.6); root.add(g); S.float.push(g); });
    // stars
    const sg = new THREE.BufferGeometry(); const sp = []; for (let i = 0; i < 300; i++) sp.push((Math.random() - 0.5) * 60, 4 + Math.random() * 20, -10 - Math.random() * 20); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xfff6d0, size: 0.12 })));
    S.chars = chars; S.camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 200);
    particles(S);
    return S;
  }
  function updateTitle(S, chars, t, dt) {
    S.chars = chars;
    const ps = chars.map((ch, i) => { const a = t * 0.35 + i / chars.length * Math.PI * 2, r = 2.1; return { slot: i, ch, x: Math.cos(a) * r, y: Math.sin(a) * r, fx: -Math.sin(a), fy: Math.cos(a), mv: 1, act: null }; });
    syncPlayers(S, ps, t, { dt });
    S.float.forEach((g, i) => { const a = t * 0.6 + i * 0.8; g.position.set(Math.cos(a) * 1.2, 1.6 + Math.sin(t * 2 + i) * 0.5 + (i % 3) * 0.3, Math.sin(a) * 1.2); g.rotation.set(t + i, t * 0.7, 0); });
    S.spoon.rotation.y = t * 2; S.warm.intensity = 5 + Math.sin(t * 6) * 1;
    if (Math.random() < dt * 8) S.puff((Math.random() - 0.5) * 1.2, 1.05, (Math.random() - 0.5) * 1.2, { col: '#fff6e0', vy: 0.8, life: 1.8, a: 0.5, s: 2 });
    S.stepParts(dt);
    const a = t * 0.12; S.camera.position.set(Math.sin(a) * 7.5, 3.6, Math.cos(a) * 7.5); S.camera.lookAt(0, 1.2, 0);
  }

  /* ================= STAGE (results, votes) ================= */
  function stage() {
    const THREE = T3();
    const scene = new THREE.Scene(); scene.background = new THREE.Color('#2a1f4a');
    const root = group(scene);
    const S = { kind: 'stage', scene, root, pl: new Map() };
    lights(scene, { sky: 0xfff0ff, ground: 0x5a3a6a, hemi: 1.2, sunI: 1.4 });
    const spot = new THREE.SpotLight(0xffe8b0, 40, 20, 0.6, 0.5); spot.position.set(0, 8, 4); scene.add(spot); spot.target.position.set(0, 0, 0); scene.add(spot.target);
    root.add(mesh(cyl(5, 5.3, 0.4, 40), '#8a4a8f', 0, -0.2, 0, { receive: true })); root.add(mesh(torus(5, 0.08), '#ffd27a', 0, 0.01, 0, { rx: Math.PI / 2, kind: 'glow' }));
    const sg = new THREE.BufferGeometry(); const sp = []; for (let i = 0; i < 400; i++) sp.push((Math.random() - 0.5) * 50, (Math.random() - 0.1) * 25, -8 - Math.random() * 20); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xfff6d0, size: 0.1 })));
    S.camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.1, 200); S.camera.position.set(0, 3.6, 10); S.camera.lookAt(0, 2.5, 0);
    particles(S);
    return S;
  }
  // rows: [{slot, ch, x, happy, act}]
  function updateStage(S, rows, t, dt) {
    const ps = rows.map(r => ({ slot: r.slot, ch: r.ch, x: r.x, y: r.z || 0, fx: 0, fy: 1, mv: 0, act: r.act || null }));
    syncPlayers(S, ps, t, { dt });
    rows.forEach(r => { const e = S.pl.get(r.slot); if (!e) return; e.g.position.y = r.happy ? Math.abs(Math.sin(t * 5 + r.slot)) * 0.4 : 0; e.g.scale.setScalar(r.s || 1.6); });
    if (Math.random() < dt * 10) S.puff((Math.random() - 0.5) * 8, 4, (Math.random() - 0.5) * 2, { col: ['#ffd27a', '#ff8fb1', '#8ed1fc', '#a8f0c0'][Math.floor(Math.random() * 4)], glow: 1, vy: -1.2, vx: (Math.random() - 0.5), life: 3, a: 1, grow: 0 });
    S.stepParts(dt);
  }

  return { kitchen, updateKitchen, explore, updateExplore, worldMap, updateMap, title, updateTitle, stage, updateStage, mapXZ };
})();
