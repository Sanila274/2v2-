/* Moonpot Kitchens 3D — characters (all species, hats, faces, back items) and kitchen items. */
'use strict';
const Models = (() => {
  const { mesh, sphere, box, cyl, cone, torus, group, mat, canvasTex } = G3;
  const shade = (c, k) => Art.shade(c, k);
  const lum = c => { const n = parseInt(c.slice(1), 16); return (0.299 * (n >> 16 & 255) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255; };

  /* ================= FACE (painted texture on the front of the head) ================= */
  const faceCache = new Map();
  function faceTexture(ch, headCol) {
    const sp = ch.species, key = [sp, ch.eyes, ch.face, headCol, ch.acc].join('|');
    if (faceCache.has(key)) return faceCache.get(key);
    const tx = canvasTex(256, 256, (c) => {
      const cx = 128, ey = 112, dx = 44, dark = lum(headCol) < 0.38;
      let eyeCol = dark ? '#ffffff' : '#2b2233';
      const ell = (x, y, rx, ry, col, rot) => { c.beginPath(); c.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2); c.fillStyle = col; c.fill(); };
      if (sp === 'panda') { ell(cx - dx, ey + 2, 26, 32, '#2f2f35', 0.5); ell(cx + dx, ey + 2, 26, 32, '#2f2f35', -0.5); eyeCol = '#ffffff'; }
      if (sp === 'raccoon') { c.fillStyle = ch.acc; c.beginPath(); c.roundRect(cx - 86, ey - 22, 172, 44, 22); c.fill(); eyeCol = '#ffffff'; }
      if (sp === 'owl') { ell(cx - dx, ey, 30, 30, ch.acc); ell(cx + dx, ey, 30, 30, ch.acc); eyeCol = '#2b2233'; }
      c.strokeStyle = eyeCol; c.fillStyle = eyeCol; c.lineCap = 'round'; c.lineWidth = 9;
      const dot = (x, big) => { ell(x, ey, big ? 19 : 15, big ? 21 : 17, eyeCol); if (eyeCol !== '#ffffff') { ell(x - 5, ey - 7, big ? 7 : 5, big ? 7 : 5, '#ffffff'); if (big) ell(x + 6, ey + 6, 3.5, 3.5, '#ffffff'); } };
      const happy = x => { c.beginPath(); c.arc(x, ey + 8, 15, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); };
      const sleepy = x => { c.beginPath(); c.arc(x, ey - 6, 15, Math.PI * 0.15, Math.PI * 0.85); c.stroke(); };
      if (sp !== 'frog') {
        const e = ch.eyes || 'dot';
        if (e === 'happy') { happy(cx - dx); happy(cx + dx); }
        else if (e === 'sleepy') { sleepy(cx - dx); sleepy(cx + dx); }
        else if (e === 'wink') { dot(cx - dx); happy(cx + dx); }
        else if (e === 'sparkle') { dot(cx - dx, 1); dot(cx + dx, 1); }
        else { dot(cx - dx); dot(cx + dx); }
      }
      // mouth (beaks and muzzles are 3D)
      const muzzle = ['dog', 'bear', 'otter', 'deer', 'mouse', 'fox'].includes(sp), beak = ['duck', 'penguin', 'owl'].includes(sp);
      c.strokeStyle = dark ? '#ffffff' : '#5a2a3a'; c.lineWidth = 6;
      if (!muzzle && !beak) {
        if (['cat', 'bunny', 'raccoon', 'panda'].includes(sp)) { c.beginPath(); c.arc(cx - 10, 160, 10, 0.1, Math.PI - 0.3); c.moveTo(cx + 20, 160); c.arc(cx + 10, 160, 10, 0.3, Math.PI - 0.1); c.stroke(); }
        else { c.beginPath(); c.arc(cx, 146, 22, Math.PI * 0.2, Math.PI * 0.8); c.stroke(); }
      }
      if (sp === 'cat') { c.strokeStyle = 'rgba(70,40,40,.55)'; c.lineWidth = 3; [[-1, -6], [-1, 4], [1, -6], [1, 4]].forEach(([s, o]) => { c.beginPath(); c.moveTo(cx + s * 34, 156 + o); c.lineTo(cx + s * 78, 150 + o * 1.6); c.stroke(); }); }
      const f = ch.face;
      if (f === 'blush' || f === 'stars' || sp === 'axolotl' || sp === 'sprite') { ell(cx - 74, 150, 20, 12, 'rgba(255,110,140,.5)'); ell(cx + 74, 150, 20, 12, 'rgba(255,110,140,.5)'); }
      if (f === 'freckles') { c.fillStyle = 'rgba(140,80,50,.75)'; [[-70, 142], [-58, 152], [-80, 156], [70, 142], [58, 152], [80, 156]].forEach(([x, y]) => { c.beginPath(); c.arc(cx + x, y, 4, 0, 7); c.fill(); }); }
      if (f === 'mustache') { c.fillStyle = '#5a3a2a'; c.beginPath(); c.ellipse(cx - 20, 150, 24, 10, 0.3, 0, 7); c.ellipse(cx + 20, 150, 24, 10, -0.3, 0, 7); c.fill(); }
      if (f === 'bandaid') { c.save(); c.translate(cx + 70, 82); c.rotate(-0.6); c.fillStyle = '#f2c79a'; c.fillRect(-28, -10, 56, 20); c.fillStyle = '#e0a878'; c.fillRect(-8, -10, 16, 20); c.restore(); }
      if (f === 'stars') { [[-74, 120], [76, 124]].forEach(([x, y]) => Art.star(c, cx + x, y, 12, '#ffd23a')); }
    });
    faceCache.set(key, tx); return tx;
  }

  /* ================= HATS / FACE ITEMS / BACK ITEMS ================= */
  function hat(g, id, r, t) {
    const y = r * 0.92;
    switch (id) {
      case 'chef': g.add(mesh(cyl(0.16, 0.15, 0.14), '#ffffff', 0, y + 0.05, -0.01)); [[-0.08, 0], [0.08, 0], [0, 0.05], [0, -0.06]].forEach(([x, z]) => g.add(mesh(sphere(0.1), '#ffffff', x, y + 0.19, z - 0.01))); break;
      case 'beanie': g.add(mesh(sphere(0.285), '#e46b6b', 0, y - 0.13, -0.01, { sy: 0.75 })); g.add(mesh(torus(0.25, 0.045), '#c94f55', 0, y - 0.1, 0, { rx: Math.PI / 2 })); g.add(mesh(sphere(0.07), '#ffffff', 0, y + 0.1, 0)); break;
      case 'bow': g.add(mesh(cone(0.08, 0.16, 10), '#ff6f9c', -0.09, y + 0.02, 0.06, { rz: Math.PI / 2 })); g.add(mesh(cone(0.08, 0.16, 10), '#ff6f9c', 0.09, y + 0.02, 0.06, { rz: -Math.PI / 2 })); g.add(mesh(sphere(0.045), '#ff9fbf', 0, y + 0.02, 0.06)); break;
      case 'witch': g.add(mesh(cyl(0.34, 0.34, 0.02, 24), '#3b2a5c', 0, y - 0.02, 0)); { const c = mesh(cone(0.18, 0.42), '#4a3570', 0, y + 0.2, -0.02, { rx: -0.15 }); g.add(c); } g.add(mesh(cyl(0.19, 0.19, 0.05), '#ffd84a', 0, y + 0.02, 0)); break;
      case 'tophat': g.add(mesh(cyl(0.27, 0.27, 0.02, 24), '#2a2230', 0, y - 0.02, 0)); g.add(mesh(cyl(0.16, 0.16, 0.28), '#2a2230', 0, y + 0.12, 0)); g.add(mesh(cyl(0.165, 0.165, 0.05), '#c94f55', 0, y + 0.02, 0)); break;
      case 'beret': g.add(mesh(sphere(0.23), '#3b4a8a', 0.03, y + 0.02, 0, { sy: 0.32, rz: -0.2 })); g.add(mesh(cyl(0.015, 0.015, 0.06), '#3b4a8a', 0.03, y + 0.1, 0)); break;
      case 'cap': g.add(mesh(sphere(0.282), '#5b8ee6', 0, y - 0.15, 0, { sy: 0.7 })); g.add(mesh(box(0.3, 0.02, 0.16), '#4a76c6', 0, y - 0.07, 0.26)); break;
      case 'party': g.add(mesh(cone(0.11, 0.32), '#ff8fb1', 0.03, y + 0.13, 0, { rz: -0.15 })); g.add(mesh(sphere(0.045), '#ffe27a', 0.06, y + 0.3, 0)); g.add(mesh(torus(0.08, 0.018), '#7fd3ff', 0.02, y + 0.07, 0, { rx: Math.PI / 2 })); break;
      case 'mushcap': g.add(mesh(sphere(0.33), '#e8584f', 0, y - 0.1, 0, { sy: 0.55 })); [[0, 0.1, 0.12], [-0.15, 0.04, 0.12], [0.15, 0.04, 0.1], [0.05, 0.12, -0.12]].forEach(([x, yy, z]) => g.add(mesh(sphere(0.045), '#ffffff', x, y + yy, z, { sy: 0.5 }))); break;
      case 'sprout': g.add(mesh(cyl(0.012, 0.012, 0.12), '#5aa04a', 0, y + 0.05, 0)); g.add(mesh(sphere(0.07), '#7cc46a', -0.06, y + 0.13, 0, { sx: 1.4, sy: 0.45, rz: 0.4 })); g.add(mesh(sphere(0.07), '#7cc46a', 0.06, y + 0.15, 0, { sx: 1.4, sy: 0.45, rz: -0.4 })); break;
      case 'strawhat': g.add(mesh(cyl(0.4, 0.4, 0.02, 24), '#e8c878', 0, y - 0.03, 0)); g.add(mesh(sphere(0.2), '#e8c878', 0, y, 0, { sy: 0.6 })); g.add(mesh(cyl(0.2, 0.2, 0.04), '#e8584f', 0, y, 0)); break;
      case 'horns': g.add(mesh(cone(0.05, 0.14), '#f6e7c1', -0.12, y + 0.02, 0.02, { rz: 0.4 })); g.add(mesh(cone(0.05, 0.14), '#f6e7c1', 0.12, y + 0.02, 0.02, { rz: -0.4 })); break;
      case 'flowercrown': g.add(mesh(torus(0.21, 0.025), '#5aa04a', 0, y - 0.03, 0, { rx: Math.PI / 2 })); ['#ff8fb1', '#ffe27a', '#c9b8ff', '#ff8fb1', '#ffffff', '#ffe27a'].forEach((cl, i) => { const a = i / 6 * Math.PI * 2; g.add(mesh(sphere(0.045), cl, Math.cos(a) * 0.21, y - 0.01, Math.sin(a) * 0.21)); }); break;
      case 'lantern': g.add(mesh(cyl(0.1, 0.1, 0.18), '#e8584f', 0, y + 0.08, 0)); g.add(mesh(cyl(0.07, 0.07, 0.14), '#ffd27a', 0, y + 0.08, 0.04, { kind: 'glow' })); g.add(mesh(cyl(0.06, 0.11, 0.05), '#7a2a20', 0, y + 0.19, 0)); break;
      case 'icecrown': for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.add(mesh(cone(0.04, 0.16 + (i % 2) * 0.06), '#9fe8ff', Math.cos(a) * 0.17, y + 0.06, Math.sin(a) * 0.17, { kind: 'glow', extra: { transparent: true, opacity: 0.85 } })); } break;
      case 'halo': { const h = mesh(torus(0.16, 0.022), '#ffe27a', 0, y + 0.2, 0, { rx: Math.PI / 2, kind: 'glow' }); h.userData.spin = 1; g.add(h); } break;
      case 'crown': g.add(mesh(new G3.T.CylinderGeometry(0.17, 0.17, 0.12, 20, 1, true), '#ffcf3a', 0, y + 0.03, 0, { extra: { side: G3.T.DoubleSide } })); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; g.add(mesh(cone(0.04, 0.08), '#ffcf3a', Math.cos(a) * 0.17, y + 0.12, Math.sin(a) * 0.17)); } g.add(mesh(sphere(0.03), '#e8584f', 0, y + 0.04, 0.17)); break;
      case 'captain': g.add(mesh(cyl(0.22, 0.2, 0.12), '#ffffff', 0, y + 0.02, 0)); g.add(mesh(cyl(0.205, 0.205, 0.04), '#2a3a6a', 0, y - 0.03, 0)); g.add(mesh(box(0.26, 0.02, 0.12), '#2a3a6a', 0, y - 0.05, 0.22)); g.add(mesh(sphere(0.03), '#ffcf3a', 0, y + 0.02, 0.21)); break;
      case 'earmuffs': g.add(mesh(torus(0.28, 0.02, Math.PI), '#d8d8e8', 0, 0.02, 0)); g.add(mesh(sphere(0.09), '#ff9fbf', -0.28, 0, 0)); g.add(mesh(sphere(0.09), '#ff9fbf', 0.28, 0, 0)); break;
    }
  }
  function faceItem(g, id, r) {
    const z = r * 0.96, ex = 0.088, ey = 0.02;
    if (id === 'glasses' || id === 'starglasses') { const col = id === 'glasses' ? '#3a3040' : '#ff6fb1'; [-ex, ex].forEach(x => g.add(mesh(torus(0.055, 0.012), col, x, ey, z, { kind: id === 'starglasses' ? 'glow' : undefined }))); g.add(mesh(box(0.06, 0.012, 0.012), col, 0, ey + 0.01, z + 0.005)); }
    if (id === 'shades') { [-ex, ex].forEach(x => g.add(mesh(sphere(0.06), '#1a1a22', x, ey, z, { sz: 0.25, sy: 0.75 }))); g.add(mesh(box(0.08, 0.014, 0.014), '#1a1a22', 0, ey + 0.02, z + 0.01)); }
    if (id === 'monocle') { g.add(mesh(torus(0.06, 0.012), '#ffcf3a', ex, ey, z)); g.add(mesh(cyl(0.004, 0.004, 0.16, 4), '#ffcf3a', ex + 0.05, ey - 0.1, z - 0.02, { rz: 0.3 })); }
  }
  function backItem(g, id) {
    const parts = [];
    switch (id) {
      case 'scarf': g.add(mesh(torus(0.17, 0.05), '#e8584f', 0, 0.5, 0, { rx: Math.PI / 2 })); g.add(mesh(box(0.08, 0.2, 0.04), '#e8584f', 0.1, 0.4, 0.15, { rz: 0.2 })); break;
      case 'backpack': g.add(mesh(box(0.3, 0.32, 0.14), '#c0703a', 0, 0.36, -0.25)); g.add(mesh(box(0.24, 0.1, 0.04), '#a05a2a', 0, 0.3, -0.33)); break;
      case 'bfwings': [[-1, '#ff9fd0'], [1, '#9fd8ff']].forEach(([s, cl]) => { const w = group(g, s * 0.08, 0.42, -0.24); w.userData.flap = s; w.add(mesh(sphere(0.16), cl, s * 0.14, 0.06, 0, { sz: 0.12, sy: 1.1, kind: 'glow', extra: { transparent: true, opacity: 0.85 } })); w.add(mesh(sphere(0.1), shade(cl, -0.1), s * 0.12, -0.14, 0, { sz: 0.12 })); parts.push(w); }); break;
      case 'leafcape': { const c = mesh(new G3.T.CylinderGeometry(0.27, 0.36, 0.48, 16, 1, true, Math.PI * 0.6, Math.PI * 0.8), '#5aa04a', 0, 0.3, -0.02, { extra: { side: G3.T.DoubleSide } }); g.add(c); } break;
      case 'balloon': g.add(mesh(cyl(0.004, 0.004, 0.75, 4), '#ffffff', 0.25, 0.78, -0.12, { rz: -0.1 })); { const b = mesh(sphere(0.15), '#e8584f', 0.3, 1.2, -0.12, { sy: 1.15 }); b.userData.float = 1; g.add(b); } break;
      case 'fairywings': [-1, 1].forEach(s => { const w = group(g, s * 0.06, 0.44, -0.24); w.userData.flap = s; w.add(mesh(sphere(0.2), '#c9f0ff', s * 0.18, 0.08, 0, { sz: 0.06, sy: 0.7, rz: s * -0.6, kind: 'glow', extra: { transparent: true, opacity: 0.55 } })); parts.push(w); }); break;
      case 'cape': g.add(mesh(new G3.T.CylinderGeometry(0.22, 0.36, 0.55, 18, 1, true, Math.PI * 0.55, Math.PI * 0.9), '#b0303f', 0, 0.3, -0.03, { extra: { side: G3.T.DoubleSide } })); g.add(mesh(torus(0.15, 0.03), '#ffcf3a', 0, 0.54, 0, { rx: Math.PI / 2 })); break;
      case 'dragonwings': [-1, 1].forEach(s => { const w = group(g, s * 0.1, 0.42, -0.22); w.userData.flap = s; w.add(mesh(cone(0.14, 0.42, 3), '#4fb39a', s * 0.2, 0.06, 0, { rz: s * -1.2, sz: 0.25 })); parts.push(w); }); break;
    }
    return parts;
  }

  /* ================= CHARACTER ================= */
  function build(chIn) {
    const ch = Object.assign({ species: 'cat', body: '#f2a65a', acc: '#fff3e0', apron: 'none', hat: 'none', face: 'none', back: 'none', eyes: 'dot' }, chIn);
    const sp = ch.species, B = ch.body, A = ch.acc;
    const root = new G3.T.Group(); root.userData.kind = 'char';
    const rig = group(root); // bounces and leans
    const P = { root, rig, sp, wings: [], extras: [] };
    const noLegs = sp === 'ghost' || sp === 'slime';
    // feet
    if (!noLegs) { const fc = sp === 'panda' ? A : (sp === 'duck' || sp === 'penguin' ? '#f2a33a' : shade(B, -0.15));
      P.footL = mesh(sphere(0.085), fc, -0.11, 0.06, 0.02, { sy: 0.7, sz: 1.3 }); P.footR = mesh(sphere(0.085), fc, 0.11, 0.06, 0.02, { sy: 0.7, sz: 1.3 }); root.add(P.footL, P.footR); }
    // body
    let headY = 0.7, headR = 0.27, headCol = B;
    if (sp === 'slime') {
      rig.add(mesh(sphere(0.36), B, 0, 0.27, 0, { sy: 0.78, extra: { transparent: true, opacity: 0.9 } }));
      headY = 0.33; headR = 0.3;
    } else if (sp === 'ghost') {
      rig.add(mesh(cyl(0.27, 0.33, 0.42, 20), B, 0, 0.3, 0)); [-0.2, 0, 0.2].forEach(x => rig.add(mesh(sphere(0.1), B, x, 0.1, 0, { sy: 0.6 })));
      headY = 0.66; headR = 0.29;
    } else {
      rig.add(mesh(sphere(0.25), B, 0, 0.32, 0, { sy: 1.08, sz: 0.92 }));
      if (['penguin', 'owl', 'fox', 'otter', 'deer', 'bear', 'dog', 'cat', 'duck', 'mouse', 'raccoon'].includes(sp)) rig.add(mesh(sphere(0.19), sp === 'bear' || sp === 'raccoon' || sp === 'duck' || sp === 'mouse' ? shade(B, 0.35) : A, 0, 0.3, 0.09, { sy: 1.15, sz: 0.6 }));
      if (sp === 'tortoise') { rig.add(mesh(sphere(0.26), A, 0, 0.36, -0.12, { sy: 0.85, sz: 0.72 })); [[-0.1, 0.46], [0.1, 0.46], [0, 0.3]].forEach(([x, y]) => rig.add(mesh(sphere(0.06), shade(A, 0.2), x, y, -0.3, { sz: 0.4 }))); }
    }
    // apron
    if (ch.apron && ch.apron !== 'none' && sp !== 'slime') {
      rig.add(mesh(new G3.T.CylinderGeometry(0.262, 0.275, 0.26, 20, 1, true, -0.95, 1.9), ch.apron, 0, sp === 'ghost' ? 0.3 : 0.26, 0, { extra: { side: G3.T.DoubleSide } }));
      rig.add(mesh(box(0.13, 0.06, 0.02), shade(ch.apron, 0.25), 0, sp === 'ghost' ? 0.28 : 0.24, 0.27));
    }
    // arms
    if (sp !== 'slime') {
      const ac = sp === 'panda' ? A : (sp === 'penguin' || sp === 'duck' || sp === 'owl' ? shade(B, -0.1) : B);
      [['armL', -1], ['armR', 1]].forEach(([k, s]) => { const pv = group(rig, s * 0.22, 0.45, 0); pv.add(mesh(sphere(0.075), ac, s * 0.05, -0.11, 0.02, { sy: sp === 'penguin' || sp === 'duck' || sp === 'owl' ? 1.7 : 1.3, sx: 0.9 })); P[k] = pv; });
    }
    // head
    const head = group(rig, 0, headY, 0); P.head = head;
    if (sp === 'sheep') headCol = A;
    if (sp !== 'slime') head.add(mesh(sphere(headR), headCol, 0, 0, 0, { sx: 1.08 }));
    // face decal
    const T3 = G3.T;
    const fg = new T3.SphereGeometry(headR * 1.012, 28, 18, Math.PI / 2 - 0.9, 1.8, Math.PI / 2 - 0.78, 1.56);
    const fm = new T3.MeshToonMaterial({ map: faceTexture(ch, sp === 'slime' ? B : headCol), transparent: true, gradientMap: null, depthWrite: false });
    const face = new T3.Mesh(fg, fm); face.scale.set(sp === 'slime' ? 1.05 * 1.2 : 1.08, sp === 'slime' ? 0.78 * 1.2 : 1, sp === 'slime' ? 1.2 : 1);
    if (sp === 'slime') face.position.y = -0.06;
    face.renderOrder = 2; head.add(face);
    ears(head, sp, B, A, headR);
    snout(head, sp, B, A, headR);
    if (ch.hat && ch.hat !== 'none') { const hg = group(head, 0, sp === 'slime' ? -0.02 : 0, 0); hat(hg, ch.hat, headR); P.hat = hg; }
    if (ch.face && ch.face !== 'none') faceItem(head, ch.face, headR);
    // tail and back
    const tail = tailOf(rig, sp, B, A); if (tail) P.tail = tail;
    if (ch.back && ch.back !== 'none') P.wings = backItem(rig, ch.back);
    root.traverse(o => { if (o.userData.spin || o.userData.float) P.extras.push(o); });
    root.userData.P = P;
    return root;
  }
  function ears(h, sp, B, A, r) {
    const add = m => h.add(m);
    switch (sp) {
      case 'cat': case 'fox': case 'raccoon': { const big = sp === 'fox' ? 1.25 : sp === 'raccoon' ? 0.85 : 1; [-1, 1].forEach(s => { add(mesh(cone(0.09 * big, 0.17 * big, 4), B, s * 0.15, r * 0.82, 0, { rz: -s * 0.35, ry: Math.PI / 4 })); add(mesh(cone(0.05 * big, 0.1 * big, 4), A, s * 0.15, r * 0.82, 0.03, { rz: -s * 0.35, ry: Math.PI / 4 })); }); break; }
      case 'owl': [-1, 1].forEach(s => add(mesh(cone(0.06, 0.14, 6), B, s * 0.17, r * 0.8, 0.02, { rz: -s * 0.6 }))); break;
      case 'bunny': [-1, 1].forEach(s => { add(mesh(sphere(0.075), B, s * 0.09, r + 0.12, -0.02, { sy: 3, sz: 0.6, rz: -s * 0.15 })); add(mesh(sphere(0.045), A, s * 0.092, r + 0.12, 0.02, { sy: 2.7, sz: 0.4, rz: -s * 0.15 })); }); break;
      case 'bear': case 'panda': [-1, 1].forEach(s => add(mesh(sphere(0.085), sp === 'panda' ? A : B, s * 0.19, r * 0.75, 0))); break;
      case 'mouse': [-1, 1].forEach(s => { add(mesh(sphere(0.12), B, s * 0.2, r * 0.72, -0.02, { sz: 0.4 })); add(mesh(sphere(0.075), A, s * 0.2, r * 0.72, 0.02, { sz: 0.3 })); }); break;
      case 'otter': [-1, 1].forEach(s => add(mesh(sphere(0.05), shade(B, -0.1), s * 0.21, r * 0.48, 0))); break;
      case 'deer': [-1, 1].forEach(s => { add(mesh(sphere(0.06), B, s * 0.25, r * 0.45, 0, { sx: 1.8, sz: 0.5 })); const a = group(h, s * 0.1, r * 0.85, -0.02); a.add(mesh(cyl(0.018, 0.022, 0.2, 6), '#8a6040', 0, 0.1, 0, { rz: -s * 0.25 })); a.add(mesh(cyl(0.015, 0.015, 0.1, 6), '#8a6040', s * 0.05, 0.13, 0, { rz: -s * 0.9 })); }); break;
      case 'dog': [-1, 1].forEach(s => add(mesh(sphere(0.085), shade(B, -0.2), s * 0.26, 0.02, -0.01, { sx: 0.7, sy: 1.7, sz: 0.5, rz: s * 0.3 }))); break;
      case 'dragon': [-1, 1].forEach(s => add(mesh(cone(0.04, 0.16, 8), '#f6e7a1', s * 0.11, r * 0.9, -0.04, { rx: -0.35, rz: -s * 0.2 }))); break;
      case 'axolotl': [-1, 1].forEach(s => { for (let i = 0; i < 3; i++) add(mesh(sphere(0.07), A, s * 0.29, 0.1 - i * 0.07, -0.03, { sx: 1.2, sy: 0.32, sz: 0.5, rz: s * (0.6 - i * 0.45) })); }); break;
      case 'sprite': add(mesh(sphere(0.07), '#6fcf7f', 0.05, r + 0.06, 0, { sx: 0.6, sy: 1.6, sz: 0.25, rz: -0.4 })); break;
      case 'sheep': for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; add(mesh(sphere(0.11), B, Math.cos(a) * 0.22, 0.14 + Math.sin(a) * 0.08, -0.04 + Math.sin(a * 2) * 0.04)); } add(mesh(sphere(0.13), B, 0, 0.24, -0.02)); break;
      case 'frog': [-1, 1].forEach(s => { add(mesh(sphere(0.1), B, s * 0.11, r * 0.78, 0.06)); add(mesh(sphere(0.07), '#ffffff', s * 0.11, r * 0.82, 0.12)); add(mesh(sphere(0.038), '#2b2233', s * 0.11, r * 0.83, 0.18)); }); break;
      case 'human': h.add(mesh(new G3.T.SphereGeometry(r * 1.04, 20, 14, 0, Math.PI * 2, 0, 1.25), A, 0, 0, -0.02, { sx: 1.1 })); h.add(mesh(sphere(r * 0.98), A, 0, -0.02, -0.05, { sx: 1.08, sz: 0.85 })); break;
    }
  }
  function snout(h, sp, B, A, r) {
    if (sp === 'duck') h.add(mesh(sphere(0.12), A, 0, -0.06, r * 0.92, { sy: 0.32, sz: 0.75 }));
    else if (sp === 'penguin' || sp === 'owl') h.add(mesh(cone(0.04, 0.09, 8), '#f2a33a', 0, -0.04, r * 0.98, { rx: Math.PI / 2 }));
    else if (['dog', 'bear', 'otter', 'deer', 'mouse', 'fox'].includes(sp)) {
      h.add(mesh(sphere(0.1), sp === 'fox' ? '#ffffff' : shade(B, 0.35), 0, -0.07, r * 0.8, { sx: 1.2, sy: 0.8, sz: 0.75 }));
      h.add(mesh(sphere(0.032), '#2b2233', 0, -0.035, r * 1.06));
    } else if (['cat', 'bunny', 'raccoon', 'panda'].includes(sp)) h.add(mesh(sphere(0.026), '#e88aa0', 0, -0.03, r * 1.0));
  }
  function tailOf(g, sp, B, A) {
    const t = group(g, 0, 0.24, -0.22);
    switch (sp) {
      case 'cat': t.add(mesh(new G3.T.TubeGeometry(new G3.T.CatmullRomCurve3([new G3.T.Vector3(0, 0, 0), new G3.T.Vector3(0.05, 0.1, -0.12), new G3.T.Vector3(0.02, 0.3, -0.16), new G3.T.Vector3(-0.04, 0.38, -0.1)]), 12, 0.035, 6), B)); break;
      case 'fox': t.add(mesh(sphere(0.12), B, 0.02, 0.08, -0.12, { sy: 1.7, rx: -0.8 })); t.add(mesh(sphere(0.06), '#ffffff', 0.02, 0.22, -0.24)); break;
      case 'raccoon': for (let i = 0; i < 4; i++) t.add(mesh(sphere(0.07), i % 2 ? A : B, 0, 0.03 + i * 0.07, -0.06 - i * 0.05)); break;
      case 'dog': t.add(mesh(cyl(0.025, 0.035, 0.18, 6), B, 0, 0.08, -0.06, { rx: -0.7 })); break;
      case 'bunny': case 'sheep': t.add(mesh(sphere(0.07), '#ffffff', 0, 0, -0.02)); break;
      case 'dragon': t.add(mesh(cone(0.08, 0.3, 8), B, 0, -0.08, -0.14, { rx: -1.9 })); t.add(mesh(cone(0.04, 0.08, 4), A, 0, -0.04, -0.28, { rx: -1.9 })); break;
      case 'axolotl': t.add(mesh(sphere(0.1), B, 0, -0.08, -0.1, { sx: 0.4, sz: 1.8 })); break;
      case 'mouse': t.add(mesh(new G3.T.TubeGeometry(new G3.T.CatmullRomCurve3([new G3.T.Vector3(0, -0.1, 0), new G3.T.Vector3(0, -0.15, -0.15), new G3.T.Vector3(0.06, -0.05, -0.3), new G3.T.Vector3(0.1, 0.1, -0.32)]), 12, 0.015, 5), A)); break;
      case 'otter': t.add(mesh(sphere(0.1), shade(B, -0.1), 0, -0.12, -0.1, { sx: 0.6, sy: 0.4, sz: 1.8 })); break;
      case 'duck': case 'penguin': t.add(mesh(cone(0.06, 0.1, 6), B, 0, -0.03, -0.02, { rx: -1.9 })); break;
      default: return null;
    }
    return t;
  }

  // st: {t, moving, act, stun, held, fx, fy}
  function animate(root, st) {
    const P = root.userData.P; if (!P) return;
    const t = st.t || 0, ph = t * 11;
    const mv = st.moving ? 1 : 0;
    P.rig.position.y = mv ? Math.abs(Math.sin(ph)) * 0.05 : Math.sin(t * 2.2) * 0.008;
    P.rig.rotation.z = mv ? Math.sin(ph) * 0.06 : 0;
    P.rig.rotation.x = mv ? 0.08 : 0;
    if (P.sp === 'ghost') P.rig.position.y += 0.08 + Math.sin(t * 3) * 0.04;
    if (P.sp === 'slime') { const s = 1 + (mv ? Math.sin(ph) * 0.08 : Math.sin(t * 3) * 0.03); P.rig.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s)); }
    if (P.footL) { P.footL.position.y = 0.06 + (mv ? Math.max(0, Math.sin(ph)) * 0.07 : 0); P.footL.position.z = 0.02 + (mv ? Math.cos(ph) * 0.07 : 0);
      P.footR.position.y = 0.06 + (mv ? Math.max(0, -Math.sin(ph)) * 0.07 : 0); P.footR.position.z = 0.02 - (mv ? Math.cos(ph) * 0.07 : 0); }
    if (P.armL) {
      let lx = mv ? Math.sin(ph) * 0.5 : 0, rx = -lx, lz = 0, rz = 0;
      if (st.held) { lx = rx = -1.25; lz = -0.25; rz = 0.25; }
      if (st.reach > 0) { const r = Math.sin(st.reach * Math.PI); lx = lx + (-1.5 - lx) * r; rx = rx + (-1.5 - rx) * r; }
      if (st.act === 'chop') { rx = -1.6 + Math.sin(t * 22) * 0.7; lx = -0.9; }
      else if (st.act === 'wash') { lx = -1.1 + Math.sin(t * 16) * 0.35; rx = -1.1 - Math.sin(t * 16) * 0.35; }
      else if (st.act === 'spray') { lx = rx = -1.35 + Math.sin(t * 40) * 0.05; }
      else if (st.act === 'wave') { rx = -2.6; rz = 0.4 + Math.sin(t * 10) * 0.4; }
      else if (st.act === 'cheer') { lx = rx = -2.7; lz = -0.3 + Math.sin(t * 9) * 0.2; rz = 0.3 - Math.sin(t * 9) * 0.2; }
      P.armL.rotation.set(lx, 0, lz); P.armR.rotation.set(rx, 0, rz);
    }
    if (P.tail) P.tail.rotation.y = Math.sin(t * (mv ? 9 : 4)) * 0.35;
    P.head.rotation.z = Math.sin(t * 1.7) * 0.05; P.head.rotation.x = st.act === 'chop' || st.act === 'wash' ? 0.25 : 0;
    P.wings.forEach(w => { w.rotation.y = w.userData.flap * (0.3 + Math.sin(t * 8) * 0.35); });
    P.extras.forEach(o => { if (o.userData.spin) o.rotation.z = t * 2; if (o.userData.float) o.position.y = 1.2 + Math.sin(t * 2) * 0.05; });
    root.rotation.z = 0;
    if (st.stun > 0) P.rig.rotation.y = t * 14; else P.rig.rotation.y = 0;
  }

  /* ================= INGREDIENTS & ITEMS ================= */
  const ICO = () => G3.geo('ico', () => new G3.T.IcosahedronGeometry(0.12, 0));
  const wedge = () => G3.geo('wedge', () => new G3.T.CylinderGeometry(0.13, 0.13, 0.1, 3));
  function ing(id, chopped) {
    const g = new G3.T.Group(), I = ING[id] || { col: '#ccc' }, c = I.col;
    const glow = I.magic ? 'glow' : undefined;
    if (chopped) {
      const leafy = ['lettuce', 'frostmint', 'seaweed'].includes(id);
      [[-0.07, 0, 0.03], [0.07, 0, 0.02], [0, 0.02, -0.06], [0.01, 0.06, 0.01]].forEach(([x, y, z], i) => {
        if (leafy) g.add(mesh(sphere(0.07), i % 2 ? c : shade(c, 0.2), x, y + 0.03, z, { sy: 0.25, rz: i, kind: glow }));
        else if (id === 'cheese' || id === 'potato') g.add(mesh(box(0.08, 0.08, 0.08), c, x, y + 0.04, z, { ry: i, kind: glow }));
        else g.add(mesh(sphere(0.06), i % 2 ? c : shade(c, 0.15), x, y + 0.03, z, { sy: 0.55, kind: glow }));
      });
      return g;
    }
    switch (id) {
      case 'tomato': g.add(mesh(sphere(0.11), c, 0, 0.1, 0, { sy: 0.85 })); g.add(mesh(cone(0.05, 0.04, 5), '#4f9a4a', 0, 0.2, 0)); break;
      case 'lettuce': g.add(mesh(ICO(), c, 0, 0.11, 0)); g.add(mesh(ICO(), shade(c, 0.25), 0.02, 0.14, 0.03, { s: 0.7 })); break;
      case 'carrot': g.add(mesh(cone(0.06, 0.26, 10), c, 0, 0.07, 0, { rz: Math.PI / 2 })); g.add(mesh(cone(0.04, 0.1, 5), '#5aa04a', 0.16, 0.08, 0, { rz: -Math.PI / 2 })); break;
      case 'onion': g.add(mesh(sphere(0.1), c, 0, 0.1, 0, { sy: 1.05 })); g.add(mesh(cone(0.03, 0.08, 6), shade(c, -0.2), 0, 0.21, 0)); break;
      case 'mushroom': case 'glowshroom': g.add(mesh(cyl(0.035, 0.045, 0.1), '#f4ecd8', 0, 0.05, 0)); g.add(mesh(new G3.T.SphereGeometry(0.11, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), c, 0, 0.09, 0, { kind: id === 'glowshroom' ? 'glow' : undefined })); break;
      case 'potato': g.add(mesh(sphere(0.1), c, 0, 0.08, 0, { sx: 1.3, sy: 0.8 })); break;
      case 'fish': g.add(mesh(sphere(0.09), c, 0, 0.08, 0, { sx: 1.8, sy: 0.8, sz: 0.6 })); g.add(mesh(cone(0.07, 0.09, 4), shade(c, -0.15), -0.19, 0.08, 0, { rz: Math.PI / 2 })); g.add(mesh(sphere(0.018), '#2b2233', 0.11, 0.1, 0.05)); break;
      case 'rice': case 'flour': g.add(mesh(sphere(0.11), id === 'rice' ? '#f4f1e6' : '#e6dcc4', 0, 0.1, 0, { sy: 1.1 })); g.add(mesh(torus(0.04, 0.012), '#b88a5a', 0, 0.2, 0, { rx: Math.PI / 2 })); g.add(mesh(sphere(0.04), id === 'rice' ? '#f4f1e6' : '#e6dcc4', 0, 0.23, 0)); break;
      case 'seaweed': g.add(mesh(box(0.22, 0.02, 0.16), c, 0, 0.02, 0)); g.add(mesh(box(0.2, 0.02, 0.14), shade(c, 0.15), 0.01, 0.04, 0.01, { ry: 0.3 })); break;
      case 'egg': g.add(mesh(sphere(0.08), c, 0, 0.09, 0, { sx: 0.85, sy: 1.12, sz: 0.85 })); break;
      case 'berry': case 'moonberry': [[-0.05, 0], [0.05, 0], [0, 0.05]].forEach(([x, z]) => g.add(mesh(sphere(0.055), c, x, 0.06, z, { kind: glow }))); g.add(mesh(sphere(0.05), c, 0, 0.12, 0.01, { kind: glow })); break;
      case 'milk': g.add(mesh(cyl(0.06, 0.07, 0.2), '#fbfbff', 0, 0.1, 0)); g.add(mesh(cyl(0.035, 0.035, 0.05), '#5b8ee6', 0, 0.22, 0)); break;
      case 'cocoa': g.add(mesh(box(0.15, 0.18, 0.1), c, 0, 0.09, 0)); g.add(mesh(box(0.152, 0.06, 0.102), '#f2d8b0', 0, 0.1, 0)); break;
      case 'cheese': g.add(mesh(wedge(), c, 0, 0.05, 0)); break;
      case 'bun': g.add(mesh(new G3.T.SphereGeometry(0.12, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), c, 0, 0.02, 0)); g.add(mesh(cyl(0.12, 0.12, 0.03), shade(c, 0.2), 0, 0.02, 0)); break;
      case 'pepper': g.add(mesh(cone(0.05, 0.22, 8), c, 0, 0.06, 0, { rz: Math.PI / 2 + 0.3 })); g.add(mesh(cyl(0.015, 0.015, 0.05), '#4f9a4a', 0.12, 0.1, 0, { rz: 0.5 })); break;
      case 'lotus': g.add(mesh(cyl(0.07, 0.07, 0.22, 10), c, 0, 0.07, 0, { rz: Math.PI / 2 })); break;
      case 'frostmint': [-0.5, 0.4, 1.2].forEach((r, i) => g.add(mesh(sphere(0.08), c, Math.cos(r) * 0.05, 0.05 + i * 0.02, Math.sin(r) * 0.05, { sx: 0.5, sy: 0.2, sz: 1.2, ry: r, kind: 'glow' }))); break;
      case 'cloudcream': [[-0.05, 0.06], [0.05, 0.06], [0, 0.11]].forEach(([x, y]) => g.add(mesh(sphere(0.07), c, x, y, 0, { kind: 'glow' }))); break;
      default: g.add(mesh(sphere(0.1), c, 0, 0.1, 0));
    }
    return g;
  }
  const mix = ids => { if (!ids.length) return '#c8b8a0'; let r = 0, gg = 0, b = 0; ids.forEach(id => { const n = parseInt(((ING[id] || {}).col || '#cccccc').slice(1), 16); r += n >> 16 & 255; gg += n >> 8 & 255; b += n & 255; }); const k = ids.length; return '#' + [r, gg, b].map(v => Math.round(v / k).toString(16).padStart(2, '0')).join(''); };
  function vessel(it) {
    const g = new G3.T.Group(), burnt = it.st === 'burnt', fill = burnt ? '#2a2020' : mix(it.c);
    if (it.t === 'pot') {
      g.add(mesh(cyl(0.24, 0.21, 0.24, 20), '#55586a', 0, 0.12, 0)); [-1, 1].forEach(s => g.add(mesh(torus(0.05, 0.015), '#3a3c48', s * 0.25, 0.18, 0, { ry: Math.PI / 2 })));
      if (it.c.length) g.add(mesh(cyl(0.215, 0.215, 0.02, 20), fill, 0, 0.2 + Math.min(it.c.length, 3) * 0.008, 0, { kind: it.st === 'done' ? 'glow' : undefined, extra: it.st === 'done' ? { emissiveIntensity: 0.25 } : undefined }));
      else g.add(mesh(cyl(0.215, 0.215, 0.01, 20), '#2a2c36', 0, 0.2, 0));
    } else if (it.t === 'pan') {
      g.add(mesh(cyl(0.24, 0.2, 0.06, 20), '#3a3c48', 0, 0.04, 0)); g.add(mesh(box(0.28, 0.03, 0.05), '#6a4a3a', 0.36, 0.06, 0));
      if (it.c.length) { const piece = ing(it.c[0], true); piece.position.y = 0.06; piece.traverse(o => { if (o.isMesh) o.material = G3.mat(burnt ? '#2a2020' : shade((ING[it.c[0]] || {}).col || '#ccc', it.st === 'done' ? -0.2 : 0)); }); g.add(piece); }
    } else {
      g.add(mesh(box(0.46, 0.06, 0.34), '#9aa0b0', 0, 0.03, 0));
      if (it.c.length) g.add(mesh(box(0.4, 0.05 + (it.st === 'done' ? 0.04 : 0), 0.28), it.st === 'done' ? '#e2a85e' : burnt ? '#2a2020' : '#efe6d2', 0, 0.08, 0));
      if (it.c.length && it.st === 'done') { const top = it.c.find(c => c !== 'flour') || 'berry'; g.add(mesh(box(0.3, 0.02, 0.18), (ING[top] || {}).col || '#d23f6b', 0, 0.13, 0)); }
    }
    return g;
  }
  function plate(comps, dirty) {
    const g = new G3.T.Group();
    g.add(mesh(cyl(0.25, 0.2, 0.04, 24), dirty ? '#c8c0b0' : '#ffffff', 0, 0.02, 0)); g.add(mesh(torus(0.22, 0.02), dirty ? '#b0a890' : '#eef2ff', 0, 0.04, 0, { rx: Math.PI / 2 }));
    if (dirty) g.add(mesh(sphere(0.06), '#8a7050', 0.06, 0.04, 0.03, { sy: 0.2 }));
    (comps || []).forEach((cmp, i, a) => {
      const n = a.length, ang = i / Math.max(1, n) * Math.PI * 2, rr = n > 1 ? 0.1 : 0, x = Math.cos(ang) * rr, z = Math.sin(ang) * rr;
      let m;
      if (cmp.startsWith('pot:')) { m = new G3.T.Group(); m.add(mesh(cyl(0.1, 0.07, 0.07, 14), '#f4e8d8', 0, 0.04, 0)); m.add(mesh(cyl(0.09, 0.09, 0.01, 14), mix(cmp.slice(4).split(',')), 0, 0.075, 0)); }
      else if (cmp.startsWith('pan:')) { const id = cmp.slice(4); m = ing(id, true); m.traverse(o => { if (o.isMesh) o.material = G3.mat(shade((ING[id] || {}).col || '#ccc', -0.2)); }); }
      else if (cmp.startsWith('tin:')) { const ids = cmp.slice(4).split(','), top = ids.find(c => c !== 'flour') || 'berry'; m = new G3.T.Group(); m.add(mesh(cyl(0.12, 0.12, 0.06, 3), '#e2a85e', 0, 0.04, 0)); m.add(mesh(cyl(0.1, 0.1, 0.015, 3), (ING[top] || {}).col || '#d23f6b', 0, 0.075, 0)); }
      else { const chopped = cmp.endsWith('~c'); m = ing(cmp.replace('~c', ''), chopped); m.scale.setScalar(chopped ? 1.05 : 0.95); }
      m.position.set(x, 0.03, z); g.add(m);
    });
    return g;
  }
  function item(it) {
    if (!it) return null;
    // ingredients are drawn larger than life so they read on a phone screen
    if (it.t === 'ing') { const g = new G3.T.Group(), m = ing(it.id, ING[it.id] && ING[it.id].chop && it.ch >= 1); m.scale.setScalar(1.55); g.add(m); return g; }
    if (it.t === 'pot' || it.t === 'pan' || it.t === 'tin') return vessel(it);
    if (it.t === 'plate') return plate(it.c);
    if (it.t === 'dplates') { const g = new G3.T.Group(); for (let i = 0; i < Math.min(it.n, 5); i++) { const p = plate([], true); p.position.y = i * 0.045; g.add(p); } return g; }
    if (it.t === 'ext') { const g = new G3.T.Group(); g.add(mesh(cyl(0.08, 0.08, 0.32, 12), '#e8302a', 0, 0.16, 0)); g.add(mesh(cyl(0.03, 0.03, 0.06), '#2a2a30', 0, 0.35, 0)); g.add(mesh(box(0.12, 0.02, 0.03), '#2a2a30', 0.05, 0.37, 0)); return g; }
    return null;
  }
  const itemKey = it => it ? JSON.stringify([it.t, it.id, it.t === 'ing' ? (it.ch >= 1 ? 1 : 0) : 0, it.c, it.st === 'burnt' ? 'b' : it.st === 'done' ? 'd' : it.c && it.c.length ? 'c' : '', it.n]) : '';


  /* portraits for 2D panels (creator, lobby, dialogs, votes) */
  const pcache = new Map(), still = new Map();
  function portrait(ctx, ch, x, by, size, o) {
    o = o || {};
    const key = JSON.stringify(ch);
    if (o.still) { const sk = key + size; let img = still.get(sk);
      if (!img) { img = document.createElement('canvas'); img.width = Math.round(size * 1.2); img.height = Math.round(size * 1.2); const m = build(ch); animate(m, { t: 0 }); G3.drawModel(img.getContext('2d'), m, img.width / 2, img.height, size, o.yaw || 0); still.set(sk, img); if (still.size > 120) still.delete(still.keys().next().value); }
      ctx.drawImage(img, x - img.width / 2, by - img.height); return; }
    let m = pcache.get(key); if (!m) { m = build(ch); pcache.set(key, m); if (pcache.size > 40) pcache.delete(pcache.keys().next().value); }
    animate(m, { t: o.t || 0, moving: o.moving, act: o.act, held: false });
    G3.drawModel(ctx, m, x, by, size, o.yaw || 0);
  }

  return { build, animate, item, itemKey, ing, plate, mix, portrait };
})();
