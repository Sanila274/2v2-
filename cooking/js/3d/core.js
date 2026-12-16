/* Moonpot Kitchens 3D — renderer, cameras, shared materials and helpers.
   The game logic is unchanged; these files only draw it in 3D. One world tile = 1 unit,
   grid x → world X, grid y → world Z, up is Y. If WebGL is missing the old 2D drawing is used. */
'use strict';
const G3 = (() => {
  const VW = 1280, VH = 720;
  let THREE = null, renderer = null, canvas = null, ok = false, pixel = 1;
  let mini = null; // small offscreen renderer for portraits (creator, lobby, dialogs, votes)
  const mats = new Map();
  let toonRamp = null;

  function init() {
    THREE = window.THREE;
    if (!THREE || /[?&]flat\b/.test(location.search)) return false;
    try {
      canvas = document.getElementById('game3d');
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
      renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      const mc = document.createElement('canvas');
      mini = new THREE.WebGLRenderer({ canvas: mc, antialias: true, alpha: true, preserveDrawingBuffer: true });
      mini.outputColorSpace = THREE.SRGBColorSpace;
      // 3-step ramp gives the soft cartoon shading
      const d = new Uint8Array([90, 90, 90, 255, 180, 180, 180, 255, 255, 255, 255, 255]);
      toonRamp = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat); toonRamp.minFilter = toonRamp.magFilter = THREE.NearestFilter; toonRamp.needsUpdate = true;
      ok = true;
    } catch (e) { console.warn('3D off:', e); ok = false; }
    return ok;
  }
  function resize(cssW, cssH, dpr) {
    if (!ok) return;
    const touch = document.body.classList.contains('touch');
    pixel = Math.min(touch ? 1.5 : 2, dpr || 1);
    renderer.setPixelRatio(pixel); renderer.setSize(cssW, cssH, false);
    canvas.style.width = cssW + 'px'; canvas.style.height = cssH + 'px';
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

  /* ---------- drawing a scene into the main view ---------- */
  // views: [{scene, camera, rect:[x,y,w,h] in 1280x720 units}]
  let lastViews = [];
  function render(views) {
    if (!ok) return;
    const size = renderer.getSize(new THREE.Vector2()), sx = size.x / VW, sy = size.y / VH;
    renderer.setScissorTest(views.length > 1);
    renderer.setClearColor(0x241b3a, 1);
    if (views.length > 1) { renderer.setViewport(0, 0, size.x, size.y); renderer.setScissor(0, 0, size.x, size.y); renderer.clear(); }
    for (const v of views) {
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
    const pr = Math.min(2, window.devicePixelRatio || 1);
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
    init, resize, render, project, mat, geo, sphere, box, cyl, cone, torus, mesh, group, clear, canvasTex, drawModel,
    get ok() { return ok; }, get T() { return THREE; }, get renderer() { return renderer; }, VW, VH,
  };
})();
