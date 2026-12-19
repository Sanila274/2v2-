/* Moonpot Kitchens 3D — renderer, cameras, shared materials and helpers.
   The game logic is unchanged; these files only draw it in 3D. One world tile = 1 unit,
   grid x → world X, grid y → world Z, up is Y. If WebGL is missing the old 2D drawing is used. */
'use strict';
const G3 = (() => {
  let VW = 1280; const VH = 720; // VW follows the screen shape (main.js sets it)
  let THREE = null, renderer = null, canvas = null, ok = false, pixel = 1;
  let mini = null; // small offscreen renderer for portraits (creator, lobby, dialogs, votes)
  const mats = new Map();
  let toonRamp = null;

  // phones and tablets start on a lighter setting; the quality then adjusts itself to the frame rate
  const LOW = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 600;
  const LEVELS = [{ pr: 2, sh: 1 }, { pr: 1.5, sh: 1 }, { pr: 1.25, sh: 2 }, { pr: 1, sh: 2 }, { pr: 0.8, sh: 0 }];
  let level = LOW ? 2 : 0, topLevel = LOW ? 1 : 0, raises = 0, lastSize = null, frameN = 0, slowT = 0, fastT = 0, avg = 1 / 60, shadowGen = 0;
  function init() {
    THREE = window.THREE;
    if (!THREE || /[?&]flat\b/.test(location.search)) return false;
    try {
      canvas = document.getElementById('game3d');
      renderer = new THREE.WebGLRenderer({ canvas, antialias: !LOW, powerPreference: 'high-performance' });
      renderer.shadowMap.enabled = true; renderer.shadowMap.type = LOW ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      // 3-step ramp gives the soft cartoon shading
      const d = new Uint8Array([90, 90, 90, 255, 180, 180, 180, 255, 255, 255, 255, 255]);
      toonRamp = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat); toonRamp.minFilter = toonRamp.magFilter = THREE.NearestFilter; toonRamp.needsUpdate = true;
      ok = true;
    } catch (e) { console.warn('3D off:', e); ok = false; }
    return ok;
  }
  // the second, small renderer for portraits is only made when a portrait is first needed
  function miniR() {
    if (!mini) { mini = new THREE.WebGLRenderer({ canvas: document.createElement('canvas'), antialias: true, alpha: true, preserveDrawingBuffer: true }); mini.outputColorSpace = THREE.SRGBColorSpace; }
    return mini;
  }
  function resize(cssW, cssH, dpr) {
    if (!ok) return;
    lastSize = [cssW, cssH, dpr];
    pixel = Math.min(LEVELS[level].pr, dpr || 1);
    renderer.setPixelRatio(pixel); renderer.setSize(cssW, cssH, false);
    canvas.style.width = cssW + 'px'; canvas.style.height = cssH + 'px';
  }
  function setLevel(l) {
    l = Math.max(topLevel, Math.min(LEVELS.length - 1, l)); if (l === level) return;
    const wasSh = LEVELS[level].sh; level = l; slowT = fastT = 0;
    if ((wasSh === 0) !== (LEVELS[l].sh === 0)) { renderer.shadowMap.enabled = LEVELS[l].sh !== 0; shadowGen++; }
    if (lastSize) resize(...lastSize);
  }
  // called once per frame while a 3D scene is drawn: drop quality if frames are slow, raise it again if there is room
  function tick(dt) {
    if (!ok || !(dt > 0)) return;
    avg += (Math.min(dt, 0.1) - avg) * 0.05;
    if (avg > 1 / 38) { slowT += dt; fastT = 0; } else if (avg < 1 / 55) { fastT += dt; slowT = 0; } else { slowT = Math.max(0, slowT - dt); fastT = 0; }
    if (slowT > 1.5) setLevel(level + 1);
    else if (fastT > 5 && raises < 2 && level > topLevel) { raises++; setLevel(level - 1); }
  }

  /* ---------- materials ---------- */
  // kind: toon (default) | basic | glow (emissive) | glass
  function mat(color, kind, extra) {
    const key = color + '|' + (kind || 't') + '|' + (extra ? JSON.stringify(extra) : '');
    let m = mats.get(key); if (m) return m;
    const c = new THREE.Color(color);
    if (kind === 'basic') m = new THREE.MeshBasicMaterial(Object.assign({ color: c }, extra));
    else if (kind === 'glow') m = new THREE.MeshToonMaterial(Object.assign({ color: c, emissive: c, emissiveIntensity: 0.9, gradientMap: toonRamp }, extra));
    else m = new THREE.MeshToonMaterial(Object.assign({ color: c, gradientMap: toonRamp }, extra));
    mats.set(key, m); return m;
  }
  const geos = new Map();
  function geo(key, make) { let g = geos.get(key); if (!g) { g = make(); geos.set(key, g); } return g; }
  const sphere = r => geo('s' + r, () => new THREE.SphereGeometry(r, 18, 14));
  const box = (w, h, d) => geo('b' + w + ',' + h + ',' + d, () => new THREE.BoxGeometry(w, h, d));
  const cyl = (rt, rb, h, n) => geo('c' + rt + ',' + rb + ',' + h + ',' + (n || 16), () => new THREE.CylinderGeometry(rt, rb, h, n || 16));
  const cone = (r, h, n) => geo('k' + r + ',' + h + ',' + (n || 12), () => new THREE.ConeGeometry(r, h, n || 12));
  const torus = (r, t, a) => geo('t' + r + ',' + t + ',' + (a || 6.2832), () => new THREE.TorusGeometry(r, t, 10, 24, a || Math.PI * 2));

  // mesh(geometry, color|material, x, y, z, opts{sx,sy,sz,rx,ry,rz,shadow,kind})
  function mesh(g, m, x, y, z, o) {
    o = o || {};
    const M = new THREE.Mesh(g, typeof m === 'string' ? mat(m, o.kind, o.extra) : m);
    M.position.set(x || 0, y || 0, z || 0);
    if (o.s != null) M.scale.setScalar(o.s);
    if (o.sx != null || o.sy != null || o.sz != null) M.scale.set(o.sx != null ? o.sx : 1, o.sy != null ? o.sy : 1, o.sz != null ? o.sz : 1);
    if (o.rx || o.ry || o.rz) M.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0);
    if (o.shadow !== false) { M.castShadow = true; M.receiveShadow = !!o.receive; }
    return M;
  }
  function group(parent, x, y, z) { const g = new THREE.Group(); g.position.set(x || 0, y || 0, z || 0); if (parent) parent.add(g); return g; }
  function clear(g) { while (g.children.length) g.remove(g.children[0]); }
  function canvasTex(w, h, paint) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; return tx;
  }

  /* ---------- merge static meshes ---------- */
  // Joins every still mesh under `objs` that uses a shared plain material into one mesh per material,
  // so a kitchen draws in a few dozen calls instead of hundreds. Meshes with userData.dyn are left alone.
  function bake(objs, parent) {
    const shared = new Set(mats.values()), buckets = new Map(), v = new THREE.Vector3(), nm = new THREE.Matrix3(), mw = new THREE.Matrix4();
    parent.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(parent.matrixWorld).invert();
    const take = [];
    objs.forEach(o => { o.updateMatrixWorld(true); o.traverse(m => {
      if (!m.isMesh || m.isInstancedMesh || m.userData.dyn || !m.geometry.attributes.normal) return;
      if ([].concat(m.material).every(x => shared.has(x) && !x.map && !x.transparent)) take.push(m); }); });
    for (const m of take) {
      const g = m.geometry, pos = g.attributes.position, nor = g.attributes.normal, index = g.index ? g.index.array : null, count = index ? index.length : pos.count;
      const ms = [].concat(m.material), groups = Array.isArray(m.material) && g.groups.length ? g.groups : [{ start: 0, count, materialIndex: 0 }];
      mw.multiplyMatrices(inv, m.matrixWorld); nm.getNormalMatrix(mw);
      const bases = new Map();
      for (const gr of groups) {
        const mt = ms[gr.materialIndex]; let B = buckets.get(mt); if (!B) buckets.set(mt, B = { pos: [], nor: [], idx: [], n: 0 });
        let base = bases.get(mt);
        if (base == null) { base = B.n; bases.set(mt, base);
          for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(mw); B.pos.push(v.x, v.y, v.z); v.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize(); B.nor.push(v.x, v.y, v.z); }
          B.n += pos.count; }
        const end = Math.min(count, gr.start + gr.count);
        for (let i = gr.start; i < end; i++) B.idx.push(base + (index ? index[i] : i));
      }
      m.parent.remove(m);
    }
    for (const [mt, B] of buckets) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(B.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(B.nor, 3)); g.setIndex(B.idx);
      const M = new THREE.Mesh(g, mt); M.castShadow = true; M.receiveShadow = true; parent.add(M);
    }
  }

  /* ---------- drawing a scene into the main view ---------- */
  // views: [{scene, camera, rect:[x,y,w,h] in 1280x720 units}]
  let lastViews = [];
  function render(views) {
    if (!ok) return;
    const size = renderer.getSize(new THREE.Vector2()), sx = size.x / VW, sy = size.y / VH;
    renderer.setScissorTest(views.length > 1);
    renderer.setClearColor(0x241b3a, 1);
    if (views.length > 1) { renderer.setViewport(0, 0, size.x, size.y); renderer.setScissor(0, 0, size.x, size.y); renderer.clear(); }
    frameN++;
    const sh = LEVELS[level].sh;
    if (sh) renderer.shadowMap.autoUpdate = sh === 1;
    for (const v of views) {
      // shadows switched on/off: each scene's materials rebuild their shaders the next time it is drawn
      if ((v.scene.userData.sg || 0) !== shadowGen) { v.scene.userData.sg = shadowGen; v.scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); }); }
      if (sh === 2 && frameN % 2 === 0) renderer.shadowMap.needsUpdate = true;
      const [x, y, w, h] = v.rect || [0, 0, VW, VH];
      v.camera.aspect = w / h; v.camera.updateProjectionMatrix();
      renderer.setViewport(x * sx, (VH - y - h) * sy, w * sx, h * sy);
      renderer.setScissor(x * sx, (VH - y - h) * sy, w * sx, h * sy);
      renderer.render(v.scene, v.camera);
    }
    lastViews = views;
  }
  // world point → overlay pixel (1280x720 units); view index for split screen
  const _v = { x: 0, y: 0 };
  function project(x, y, z, vi) {
    const v = lastViews[vi || 0]; if (!v) return null;
    const p = new THREE.Vector3(x, y, z).project(v.camera);
    if (p.z > 1) return null;
    const [rx, ry, rw, rh] = v.rect || [0, 0, VW, VH];
    return { x: rx + (p.x + 1) / 2 * rw, y: ry + (1 - p.y) / 2 * rh };
  }

  /* ---------- portraits: render a model to a 2D canvas ---------- */
  const portraitScene = () => {
    if (portraitScene.s) return portraitScene.s;
    const s = new THREE.Scene();
    s.add(new THREE.HemisphereLight(0xfff6ee, 0x8a7a9a, 1.6));
    const d = new THREE.DirectionalLight(0xffffff, 1.6); d.position.set(2, 4, 5); s.add(d);
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    const holder = group(s);
    portraitScene.s = { s, cam, holder }; return portraitScene.s;
  };
  // draws obj (a THREE.Object3D about 1 unit tall standing on y=0) so its feet sit at (cx, by) and it is `size` px tall
  function drawModel(ctx, obj, cx, by, size, yaw, height) {
    if (!ok) return false;
    const P = portraitScene(), H = height || 1.42;
    const w = Math.round(size * 0.95), h = Math.round(size * 1.1);
    const mini = miniR(), pr = Math.min(LOW ? 1.5 : 2, window.devicePixelRatio || 1);
    mini.setPixelRatio(pr); mini.setSize(w, h, false);
    clear(P.holder); P.holder.add(obj); P.holder.rotation.y = yaw || 0;
    P.cam.aspect = w / h; P.cam.fov = 30; P.cam.updateProjectionMatrix();
    const dist = (H * 1.05) / (2 * Math.tan(15 * Math.PI / 180));
    P.cam.position.set(0, H * 0.55, dist); P.cam.lookAt(0, H * 0.5, 0);
    mini.setClearColor(0x000000, 0); mini.clear(); mini.render(P.s, P.cam);
    ctx.drawImage(mini.domElement, cx - w / 2, by - h + h * 0.04, w, h);
    P.holder.remove(obj);
    return true;
  }

  return {
    init, resize, render, tick, bake, get low() { return LOW; }, get level() { return level; }, project, mat, geo, sphere, box, cyl, cone, torus, mesh, group, clear, canvasTex, drawModel,
    get ok() { return ok; }, get T() { return THREE; }, get renderer() { return renderer; }, get VW() { return VW; }, setVW: w => { VW = w; }, VH,
  };
})();
