/* Moonpot Kitchens — procedural art: characters, ingredients, dishes, stations. */
'use strict';
const Art = (() => {
  const TAU = Math.PI * 2;
  function shade(hex, amt) { // amt -1..1
    let c = hex.replace('#', ''); if (c.length === 3) c = c.split('').map(x => x + x).join('');
    let r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16);
    const t = amt < 0 ? 0 : 255, p = Math.abs(amt);
    r = Math.round((t - r) * p + r); g = Math.round((t - g) * p + g); b = Math.round((t - b) * p + b);
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }
  function mix(cols) {
    let r = 0, g = 0, b = 0; cols.forEach(h => { const c = h.replace('#', ''); r += parseInt(c.slice(0, 2), 16); g += parseInt(c.slice(2, 4), 16); b += parseInt(c.slice(4, 6), 16); });
    const n = cols.length || 1; return '#' + ((1 << 24) + (Math.round(r / n) << 16) + (Math.round(g / n) << 8) + Math.round(b / n)).toString(16).slice(1);
  }
  function el(ctx, x, y, rx, ry, fill, stroke, lw) {
    ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, TAU);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2; ctx.stroke(); }
  }
  function rr(ctx, x, y, w, h, r, fill, stroke, lw) {
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2; ctx.stroke(); }
  }
  function tri(ctx, pts, fill, stroke) {
    ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
  }
  const OUT = 'rgba(60,40,50,.55)';

  /* ===================== CHARACTERS ===================== */
  // o: {fx, fy, t, moving, held(item), scale}
  function drawChar(ctx, ch, x, y, s, o) {
    o = o || {};
    const t = o.t || 0, fx = o.fx || 0, fy = o.fy == null ? 1 : o.fy;
    const backView = fy < -0.3 && Math.abs(fy) >= Math.abs(fx);
    const side = Math.abs(fx) > Math.abs(fy) ? Math.sign(fx) : 0;
    const sp = ch.species, B = ch.body, A = ch.acc;
    ctx.save(); ctx.translate(x, y); ctx.scale(s / 48, s / 48);
    const bob = o.moving ? -Math.abs(Math.sin(t * 11)) * 3 : Math.sin(t * 2.2) * 0.8;
    el(ctx, 0, 1, 15, 5, 'rgba(30,20,40,.2)');
    if (sp === 'ghost' || sp === 'slime') { /* no feet */ } else {
      const st = o.moving ? Math.sin(t * 11) * 3 : 0;
      el(ctx, -6, -2 + st * 0.3, 5, 3.5, shade(B, -0.25)); el(ctx, 6, -2 - st * 0.3, 5, 3.5, shade(B, -0.25));
    }
    ctx.translate(0, bob);
    // back items behind body when seen from front
    if (!backView) backItem(ctx, ch.back, t, false, B);
    tail(ctx, sp, B, A, t, backView);
    // body
    if (sp === 'ghost') {
      ctx.beginPath(); ctx.moveTo(-14, -10); ctx.quadraticCurveTo(-14, -26, 0, -26); ctx.quadraticCurveTo(14, -26, 14, -10);
      for (let i = 0; i <= 4; i++) ctx.quadraticCurveTo(14 - i * 7 + 3.5, -2 + (i % 2 ? -4 : 2) + Math.sin(t * 4 + i), 14 - (i + 1) * 7, -4);
      ctx.closePath(); ctx.fillStyle = B; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1.5; ctx.stroke();
    } else if (sp === 'slime') {
      el(ctx, 0, -9, 16, 11, B, OUT, 1.5); el(ctx, -6, -13, 4, 2.5, 'rgba(255,255,255,.5)');
    } else {
      el(ctx, 0, -12, 12.5, 11.5, B, OUT, 1.5);
      if (sp === 'tortoise') { el(ctx, 0, -13, 14, 11, A, OUT, 1.5); for (let i = -1; i <= 1; i++) el(ctx, i * 6, -13, 3, 3, shade(A, 0.2)); }
      if (!backView) {
        if (['penguin', 'owl', 'duck', 'fox', 'panda', 'raccoon', 'sheep'].includes(sp) || true) el(ctx, side * 2, -10, 8, 8, sp === 'panda' ? '#fff' : (sp === 'raccoon' ? '#d9d9de' : shade(A, sp === 'human' ? 0 : 0)));
        // apron
        if (ch.apron && ch.apron !== 'none') {
          ctx.beginPath(); ctx.moveTo(-8 + side * 2, -16); ctx.lineTo(8 + side * 2, -16); ctx.lineTo(10 + side * 2, -3); ctx.quadraticCurveTo(side * 2, 0, -10 + side * 2, -3); ctx.closePath();
          ctx.fillStyle = ch.apron; ctx.fill(); ctx.strokeStyle = shade(ch.apron, -0.3); ctx.lineWidth = 1; ctx.stroke();
          rr(ctx, -3 + side * 2, -11, 6, 4, 1.5, shade(ch.apron, 0.25));
        }
      }
      // arms
      el(ctx, -12, -11, 4, 4.5, B, OUT, 1); el(ctx, 12, -11, 4, 4.5, B, OUT, 1);
    }
    if (backView && ch.back !== 'none') backItem(ctx, ch.back, t, true, B);
    // head
    const hy = sp === 'slime' ? -13 : (sp === 'ghost' ? -24 : -31);
    ctx.save(); ctx.translate(side * 1.5, hy);
    earsBack(ctx, sp, B, A, t, backView);
    if (sp !== 'slime') {
      const hr = sp === 'ghost' ? 0 : 15.5;
      if (hr) {
        if (sp === 'sheep') { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; el(ctx, Math.cos(a) * 12, Math.sin(a) * 11, 7, 7, B, OUT, 1); } el(ctx, 0, 0, 13, 12, B); }
        el(ctx, 0, 0, hr, hr - 1, sp === 'sheep' ? null : B, sp === 'sheep' ? null : OUT, 1.5);
        if (sp === 'sheep' && !backView) el(ctx, side * 4, 3, 10, 9, A);
      }
    }
    if (!backView) face(ctx, ch, sp, side, t);
    else if (sp === 'human') { el(ctx, 0, -3, 15, 13, A); }
    earsFront(ctx, sp, B, A, t, backView, side);
    hat(ctx, ch.hat, t, sp, backView);
    ctx.restore();
    // held item
    if (o.held) {
      const hx = side * 13, hyy = -14 + (backView ? -6 : 0);
      if (backView) { /* drawn behind head => draw before? keep simple: draw smaller above */ }
      drawItem(ctx, o.held, hx, hyy + (backView ? -4 : 2), backView ? 13 : 15, t);
      el(ctx, hx - 9, hyy + 4, 3.5, 3.5, B, OUT, 1); el(ctx, hx + 9, hyy + 4, 3.5, 3.5, B, OUT, 1);
    }
    ctx.restore();
  }

  function tail(ctx, sp, B, A, t, back) {
    const w = Math.sin(t * 3) * 3;
    ctx.save(); if (!back) ctx.globalAlpha = 0.95;
    switch (sp) {
      case 'cat': ctx.strokeStyle = shade(B, -0.1); ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(10, -6); ctx.quadraticCurveTo(22, -8, 20 + w, -22); ctx.stroke(); break;
      case 'fox': ctx.beginPath(); ctx.ellipse(16, -12, 6, 11, 0.6 + w * 0.03, 0, TAU); ctx.fillStyle = B; ctx.fill(); el(ctx, 20 + w * 0.5, -20, 3.5, 3.5, '#fff'); break;
      case 'raccoon': for (let i = 0; i < 4; i++) el(ctx, 13 + i * 2.5, -6 - i * 4, 5, 3.5, i % 2 ? A : B, OUT, 0.8); break;
      case 'dog': ctx.strokeStyle = B; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(10, -8); ctx.lineTo(17 + w, -16); ctx.stroke(); break;
      case 'bunny': case 'sheep': el(ctx, 0, -4, 5, 4, '#fff'); break;
      case 'dragon': tri(ctx, [8, -6, 24 + w, -4, 10, -14], B, OUT); tri(ctx, [20 + w, -6, 26 + w, -2, 24 + w, -9], A); break;
      case 'axolotl': ctx.beginPath(); ctx.ellipse(14, -6, 9, 4, 0.3 + w * 0.03, 0, TAU); ctx.fillStyle = B; ctx.fill(); break;
      case 'mouse': ctx.strokeStyle = A; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(10, -5); ctx.bezierCurveTo(20, 0, 22, -14, 18 + w, -18); ctx.stroke(); break;
      case 'otter': ctx.beginPath(); ctx.ellipse(14, -5, 9, 4, 0.2, 0, TAU); ctx.fillStyle = shade(B, -0.1); ctx.fill(); break;
    }
    ctx.restore();
  }

  function earsBack(ctx, sp, B, A, t, back) {
    const wig = Math.sin(t * 2) * 1.2;
    switch (sp) {
      case 'cat': tri(ctx, [-14, -4, -12, -21, -2, -12], B, OUT); tri(ctx, [14, -4, 12, -21, 2, -12], B, OUT);
        if (!back) { tri(ctx, [-11, -8, -11, -17, -5, -12], A); tri(ctx, [11, -8, 11, -17, 5, -12], A); } break;
      case 'fox': tri(ctx, [-15, -2, -14, -25, -2, -12], B, OUT); tri(ctx, [15, -2, 14, -25, 2, -12], B, OUT);
        if (!back) { tri(ctx, [-12, -7, -12, -20, -6, -12], '#3a2a2a'); tri(ctx, [12, -7, 12, -20, 6, -12], '#3a2a2a'); } break;
      case 'bunny': ctx.save(); ctx.rotate(-0.15 + wig * 0.02); el(ctx, -7, -22, 5, 13, B, OUT, 1.5); if (!back) el(ctx, -7, -21, 2.5, 9, A); ctx.restore();
        ctx.save(); ctx.rotate(0.15 - wig * 0.02); el(ctx, 7, -22, 5, 13, B, OUT, 1.5); if (!back) el(ctx, 7, -21, 2.5, 9, A); ctx.restore(); break;
      case 'bear': case 'panda': el(ctx, -11, -12, 6, 6, sp === 'panda' ? A : B, OUT, 1.5); el(ctx, 11, -12, 6, 6, sp === 'panda' ? A : B, OUT, 1.5);
        if (sp === 'bear' && !back) { el(ctx, -11, -12, 3, 3, A); el(ctx, 11, -12, 3, 3, A); } break;
      case 'mouse': el(ctx, -13, -11, 8, 8, B, OUT, 1.5); el(ctx, 13, -11, 8, 8, B, OUT, 1.5); if (!back) { el(ctx, -13, -11, 5, 5, A); el(ctx, 13, -11, 5, 5, A); } break;
      case 'raccoon': tri(ctx, [-14, -3, -11, -18, -3, -12], B, OUT); tri(ctx, [14, -3, 11, -18, 3, -12], B, OUT); break;
      case 'otter': el(ctx, -12, -9, 4, 4, shade(B, -0.1), OUT, 1); el(ctx, 12, -9, 4, 4, shade(B, -0.1), OUT, 1); break;
      case 'deer': // antlers
        ctx.strokeStyle = '#8a6a48'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
        [[-1], [1]].forEach(([d]) => { ctx.beginPath(); ctx.moveTo(d * 6, -12); ctx.lineTo(d * 10, -24); ctx.moveTo(d * 9, -20); ctx.lineTo(d * 15, -23); ctx.moveTo(d * 10, -24); ctx.lineTo(d * 8, -29); ctx.stroke(); });
        ctx.save(); ctx.rotate(-0.6); el(ctx, -14, -2, 4, 7, B, OUT, 1); ctx.restore(); ctx.save(); ctx.rotate(0.6); el(ctx, 14, -2, 4, 7, B, OUT, 1); ctx.restore(); break;
      case 'dog': break;
      case 'axolotl': for (const d of [-1, 1]) for (let i = 0; i < 3; i++) { ctx.save(); ctx.translate(d * 13, -2 + i * 5 - 5); ctx.rotate(d * (0.5 - i * 0.4) + Math.sin(t * 3 + i) * 0.1); el(ctx, d * 5, 0, 6, 2.5, A); ctx.restore(); } break;
      case 'dragon': tri(ctx, [-8, -12, -12, -25, -3, -14], '#f6e7a1', OUT); tri(ctx, [8, -12, 12, -25, 3, -14], '#f6e7a1', OUT);
        tri(ctx, [-14, -2, -22, -8, -15, -9], shade(B, -0.15)); tri(ctx, [14, -2, 22, -8, 15, -9], shade(B, -0.15)); break;
      case 'owl': tri(ctx, [-13, -6, -14, -18, -5, -12], B, OUT); tri(ctx, [13, -6, 14, -18, 5, -12], B, OUT); break;
      case 'sprite': ctx.save(); ctx.rotate(Math.sin(t * 2) * 0.1); ctx.beginPath(); ctx.ellipse(4, -20, 5, 9, 0.5, 0, TAU); ctx.fillStyle = '#6fcf7f'; ctx.fill();
        ctx.strokeStyle = '#3f8f4f'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(7, -27); ctx.stroke(); ctx.restore(); break;
    }
  }
  function earsFront(ctx, sp, B, A, t, back, side) {
    switch (sp) {
      case 'dog': ctx.save(); ctx.translate(-13, -4); ctx.rotate(0.25 + Math.sin(t * 3) * 0.05); el(ctx, 0, 4, 5, 10, shade(B, -0.2), OUT, 1.2); ctx.restore();
        ctx.save(); ctx.translate(13, -4); ctx.rotate(-0.25 - Math.sin(t * 3) * 0.05); el(ctx, 0, 4, 5, 10, shade(B, -0.2), OUT, 1.2); ctx.restore(); break;
      case 'human': if (!back) { // hair
          ctx.beginPath(); ctx.arc(0, -2, 15.5, Math.PI * 1.05, Math.PI * 1.95); ctx.quadraticCurveTo(6, -6, 0, -8); ctx.quadraticCurveTo(-8, -4, -15, -4); ctx.fillStyle = A; ctx.fill(); } break;
      case 'slime': break;
    }
  }
  function face(ctx, ch, sp, side, t) {
    const fx = side * 5, ey = sp === 'slime' ? 0 : -1, dx = 6;
    const blink = (t % 4.2) > 4.05;
    // species face marks
    if (sp === 'panda') { ctx.save(); ctx.translate(fx, ey); ctx.rotate(0.4); el(ctx, -6, -1, 4.5, 6, '#2f2f35'); ctx.restore(); ctx.save(); ctx.translate(fx, ey); ctx.rotate(-0.4); el(ctx, 6, -1, 4.5, 6, '#2f2f35'); ctx.restore(); }
    if (sp === 'raccoon') { rr(ctx, fx - 13, ey - 4, 26, 8, 4, ch.acc); }
    if (sp === 'fox' || sp === 'cat' && false) el(ctx, fx, 5, 9, 6, ch.acc);
    if (sp === 'owl') { el(ctx, fx - dx, ey, 6.5, 6.5, ch.acc); el(ctx, fx + dx, ey, 6.5, 6.5, ch.acc); }
    if (sp === 'frog') { el(ctx, fx - 7, -12, 6, 6, ch.body, OUT, 1.2); el(ctx, fx + 7, -12, 6, 6, ch.body, OUT, 1.2); }
    const eyeY = sp === 'frog' ? -12 : ey;
    const eyeCol = (sp === 'panda' || sp === 'raccoon') ? '#fff' : '#2b2233';
    const style = ch.eyes || 'dot';
    const drawEye = (x, wink) => {
      if (blink && style !== 'happy') { ctx.strokeStyle = eyeCol; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 2.5, eyeY); ctx.lineTo(x + 2.5, eyeY); ctx.stroke(); return; }
      if (style === 'happy' || wink) { ctx.strokeStyle = eyeCol; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(x, eyeY + 1.5, 3, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }
      else if (style === 'sleepy') { ctx.strokeStyle = eyeCol; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, eyeY - 1, 3, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke(); }
      else if (style === 'sparkle') { el(ctx, x, eyeY, 3.6, 4.2, eyeCol); el(ctx, x + 1.2, eyeY - 1.5, 1.4, 1.4, '#fff'); el(ctx, x - 1, eyeY + 1.2, 0.8, 0.8, '#fff'); }
      else { el(ctx, x, eyeY, 2.6, 3, eyeCol); el(ctx, x + 0.8, eyeY - 1, 0.9, 0.9, '#fff'); }
    };
    drawEye(fx - dx, false); drawEye(fx + dx, style === 'wink');
    // muzzle / beak / nose
    const my = 6;
    if (sp === 'duck' || sp === 'penguin' || sp === 'owl') {
      el(ctx, fx, my - 1, sp === 'duck' ? 6 : 3.5, sp === 'duck' ? 3 : 3.5, sp === 'duck' ? ch.acc : '#f2a33a', OUT, 1);
    } else if (sp === 'dog' || sp === 'bear' || sp === 'otter' || sp === 'deer' || sp === 'mouse' || sp === 'fox') {
      if (sp !== 'mouse') el(ctx, fx, my, 6, 4.5, sp === 'fox' ? '#fff' : shade(ch.body, 0.35));
      el(ctx, fx, my - 2, 2.5, 1.8, '#3a2a2a');
      ctx.strokeStyle = '#3a2a2a'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(fx - 2.5, my + 1.5); ctx.quadraticCurveTo(fx, my + 3.5, fx + 2.5, my + 1.5); ctx.stroke();
    } else if (sp === 'frog' || sp === 'axolotl' || sp === 'slime' || sp === 'tortoise') {
      ctx.strokeStyle = '#3a2a2a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(fx, my - 3, 6, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
    } else if (sp === 'cat' || sp === 'bunny' || sp === 'raccoon' || sp === 'panda') {
      tri(ctx, [fx - 2, my - 3, fx + 2, my - 3, fx, my - 1], '#e07a8a');
      ctx.strokeStyle = '#3a2a2a'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(fx, my - 1); ctx.quadraticCurveTo(fx - 2, my + 2, fx - 4, my); ctx.moveTo(fx, my - 1); ctx.quadraticCurveTo(fx + 2, my + 2, fx + 4, my); ctx.stroke();
      if (sp === 'cat') { ctx.strokeStyle = 'rgba(60,40,40,.5)'; ctx.beginPath(); ctx.moveTo(fx - 7, my - 2); ctx.lineTo(fx - 15, my - 4); ctx.moveTo(fx - 7, my); ctx.lineTo(fx - 15, my + 1); ctx.moveTo(fx + 7, my - 2); ctx.lineTo(fx + 15, my - 4); ctx.moveTo(fx + 7, my); ctx.lineTo(fx + 15, my + 1); ctx.stroke(); }
    } else {
      ctx.strokeStyle = '#3a2a2a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(fx, my - 1, 3, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    }
    // face accessory
    const f = ch.face;
    if (f === 'blush' || f === 'stars' || sp === 'axolotl' || sp === 'sprite') { el(ctx, fx - 10, 4, 3.5, 2, 'rgba(255,120,150,.45)'); el(ctx, fx + 10, 4, 3.5, 2, 'rgba(255,120,150,.45)'); }
    if (f === 'glasses' || f === 'monocle') {
      ctx.strokeStyle = '#5a4030'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(fx + dx, eyeY, 5, 0, TAU); ctx.stroke();
      if (f === 'glasses') { ctx.beginPath(); ctx.arc(fx - dx, eyeY, 5, 0, TAU); ctx.moveTo(fx - 1, eyeY); ctx.lineTo(fx + 1, eyeY); ctx.stroke(); }
      else { ctx.beginPath(); ctx.moveTo(fx + dx + 4, eyeY + 3); ctx.quadraticCurveTo(fx + dx + 7, eyeY + 10, fx + dx + 3, eyeY + 14); ctx.stroke(); }
    }
    if (f === 'shades') { rr(ctx, fx - 12, eyeY - 4, 10, 7, 3, '#222'); rr(ctx, fx + 2, eyeY - 4, 10, 7, 3, '#222'); ctx.fillStyle = '#222'; ctx.fillRect(fx - 2, eyeY - 2, 4, 1.5); el(ctx, fx - 9, eyeY - 2, 1.5, 1, 'rgba(255,255,255,.6)'); }
    if (f === 'starglasses') { star(ctx, fx - dx, eyeY, 6, '#ffd84a', '#b8860b'); star(ctx, fx + dx, eyeY, 6, '#ffd84a', '#b8860b'); }
    if (f === 'freckles') { ctx.fillStyle = 'rgba(150,80,50,.6)'; for (const [a, b] of [[-10, 3], [-8, 5], [-12, 5], [10, 3], [8, 5], [12, 5]]) { ctx.beginPath(); ctx.arc(fx + a, b, 0.9, 0, TAU); ctx.fill(); } }
    if (f === 'mustache') { ctx.fillStyle = '#4a3020'; ctx.beginPath(); ctx.ellipse(fx - 4, my + 1.5, 4.5, 2, -0.3, 0, TAU); ctx.ellipse(fx + 4, my + 1.5, 4.5, 2, 0.3, 0, TAU); ctx.fill(); }
    if (f === 'bandaid') { ctx.save(); ctx.translate(fx + 9, -6); ctx.rotate(0.5); rr(ctx, -5, -2, 10, 4, 2, '#f3c9a0', '#c99a70', 0.8); ctx.restore(); }
    if (f === 'stars') { star(ctx, fx - 11, 7, 2.5, '#ffd84a'); star(ctx, fx + 12, 5, 2, '#ffd84a'); }
  }
  function star(ctx, x, y, r, fill, stroke) {
    ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); }
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
  }
  function hat(ctx, h, t, sp, back) {
    const y = sp === 'slime' ? -8 : -12;
    switch (h) {
      case 'chef': el(ctx, 0, y + 1, 12, 4, '#fff', OUT, 1); el(ctx, -6, y - 8, 7, 7, '#fff', OUT, 1); el(ctx, 6, y - 8, 7, 7, '#fff', OUT, 1); el(ctx, 0, y - 11, 8, 8, '#fff', OUT, 1); rr(ctx, -10, y - 3, 20, 6, 2, '#fff'); break;
      case 'beanie': ctx.beginPath(); ctx.arc(0, y + 3, 14, Math.PI, 0); ctx.fillStyle = '#e46b6b'; ctx.fill(); rr(ctx, -15, y, 30, 6, 3, '#c94f55'); el(ctx, 0, y - 11, 4, 4, '#fff'); break;
      case 'bow': el(ctx, -7, y, 7, 5, '#ff6f9c', OUT, 1); el(ctx, 7, y, 7, 5, '#ff6f9c', OUT, 1); el(ctx, 0, y, 3, 3, '#ff9fbf'); break;
      case 'witch': el(ctx, 0, y + 2, 17, 4, '#3b2a5c'); tri(ctx, [-9, y + 1, 9, y + 1, 5 + Math.sin(t * 2) * 1.5, y - 22], '#4a3570', OUT); rr(ctx, -9, y - 3, 18, 3, 1, '#ffd84a'); break;
      case 'tophat': el(ctx, 0, y + 2, 14, 3.5, '#2a2230'); rr(ctx, -8, y - 16, 16, 18, 2, '#2a2230'); rr(ctx, -8, y - 4, 16, 3, 0, '#c94f55'); break;
      case 'beret': el(ctx, -2, y - 1, 14, 6, '#c94f55', OUT, 1); el(ctx, -2, y - 7, 1.5, 2, '#c94f55'); break;
      case 'cap': ctx.beginPath(); ctx.arc(0, y + 3, 13, Math.PI, 0); ctx.fillStyle = '#5b8ee6'; ctx.fill(); if (!back) el(ctx, 6, y + 3, 10, 3, '#4a74c0'); el(ctx, 0, y - 10, 2, 2, '#fff'); break;
      case 'party': tri(ctx, [-8, y + 2, 8, y + 2, 0, y - 20], '#8f6bf0', OUT); el(ctx, -3, y - 6, 1.5, 1.5, '#ffd84a'); el(ctx, 2, y - 1, 1.5, 1.5, '#7fe3e0'); el(ctx, 0, y - 21, 3, 3, '#ffd84a'); break;
      case 'mushcap': ctx.beginPath(); ctx.ellipse(0, y, 18, 12, 0, Math.PI, 0); ctx.fillStyle = '#e8584f'; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1; ctx.stroke(); el(ctx, -7, y - 5, 3, 2.5, '#fff'); el(ctx, 6, y - 8, 3.5, 3, '#fff'); el(ctx, 9, y - 2, 2, 2, '#fff'); break;
      case 'sprout': ctx.strokeStyle = '#4f9a4a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, y + 2); ctx.lineTo(0, y - 8); ctx.stroke();
        ctx.save(); ctx.translate(0, y - 8); ctx.rotate(Math.sin(t * 2) * 0.15); el(ctx, -5, -2, 5, 2.5, '#7cc46a'); el(ctx, 5, -2, 5, 2.5, '#7cc46a'); ctx.restore(); break;
      case 'strawhat': el(ctx, 0, y + 2, 20, 6, '#e9c46a', OUT, 1); ctx.beginPath(); ctx.ellipse(0, y, 11, 9, 0, Math.PI, 0); ctx.fillStyle = '#e9c46a'; ctx.fill(); rr(ctx, -11, y - 2, 22, 3, 1, '#c94f55'); break;
      case 'horns': tri(ctx, [-10, y + 4, -6, y + 4, -11, y - 8], '#f3e9d2', OUT); tri(ctx, [10, y + 4, 6, y + 4, 11, y - 8], '#f3e9d2', OUT); break;
      case 'flowercrown': for (let i = 0; i < 6; i++) { const a = Math.PI + i / 5 * Math.PI, x = Math.cos(a) * 14, yy = y + 6 + Math.sin(a) * 6;
          const c = ['#ff8fb1', '#ffd84a', '#c9b8ff', '#8ed1fc', '#ff8fb1', '#ffd84a'][i]; for (let p = 0; p < 5; p++) el(ctx, x + Math.cos(p * 1.26) * 2.4, yy + Math.sin(p * 1.26) * 2.4, 2, 2, c); el(ctx, x, yy, 1.4, 1.4, '#fff'); } break;
      case 'lantern': ctx.strokeStyle = '#5a4030'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, y + 2); ctx.lineTo(0, y - 6); ctx.stroke();
        const g = 0.6 + Math.sin(t * 3) * 0.2; el(ctx, 0, y - 13, 12 * g + 6, 12 * g + 6, 'rgba(255,200,90,.25)'); rr(ctx, -7, y - 20, 14, 14, 5, '#e8584f', OUT, 1); rr(ctx, -4, y - 18, 8, 10, 3, '#ffd27a'); break;
      case 'icecrown': for (let i = -2; i <= 2; i++) tri(ctx, [i * 5 - 3, y + 2, i * 5 + 3, y + 2, i * 5, y - 10 + Math.abs(i) * 3], '#bff4ff', '#6cc8e0'); break;
      case 'halo': ctx.strokeStyle = '#ffd84a'; ctx.lineWidth = 3; ctx.shadowColor = '#ffe9a0'; ctx.shadowBlur = 10; ctx.beginPath(); ctx.ellipse(0, y - 10 + Math.sin(t * 2) * 1.5, 11, 3.5, 0, 0, TAU); ctx.stroke(); ctx.shadowBlur = 0; break;
      case 'crown': ctx.beginPath(); ctx.moveTo(-10, y + 2); ctx.lineTo(-10, y - 8); ctx.lineTo(-5, y - 3); ctx.lineTo(0, y - 11); ctx.lineTo(5, y - 3); ctx.lineTo(10, y - 8); ctx.lineTo(10, y + 2); ctx.closePath();
        ctx.fillStyle = '#ffcf3a'; ctx.fill(); ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 1; ctx.stroke(); el(ctx, 0, y - 2, 2, 2, '#e0507a'); break;
      case 'captain': el(ctx, 0, y + 2, 15, 5, '#2a3550'); ctx.beginPath(); ctx.ellipse(0, y - 2, 14, 8, 0, Math.PI, 0); ctx.fillStyle = '#fff'; ctx.fill(); rr(ctx, -14, y - 2, 28, 4, 1, '#2a3550'); star(ctx, 0, y - 6, 3, '#ffd84a'); break;
      case 'earmuffs': ctx.strokeStyle = '#8f6bf0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, y + 8, 16, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); el(ctx, -15, y + 12, 5, 6, '#fff', '#c9b8ff', 1.5); el(ctx, 15, y + 12, 5, 6, '#fff', '#c9b8ff', 1.5); break;
    }
  }
  function backItem(ctx, b, t, front, B) {
    const flap = Math.sin(t * 6) * 0.15;
    ctx.save(); if (front) ctx.globalAlpha = 0.95;
    switch (b) {
      case 'scarf': if (!front) { rr(ctx, -12, -24, 24, 6, 3, '#e8584f'); rr(ctx, 4, -22, 5, 12, 2, '#e8584f'); } else rr(ctx, -12, -24, 24, 6, 3, '#e8584f'); break;
      case 'backpack': if (front) { rr(ctx, -10, -22, 20, 18, 5, '#7a5b3a', OUT, 1); rr(ctx, -7, -12, 14, 6, 2, '#94704a'); } else { rr(ctx, -15, -20, 4, 12, 2, '#7a5b3a'); rr(ctx, 11, -20, 4, 12, 2, '#7a5b3a'); } break;
      case 'bfwings': case 'fairywings': {
        const c1 = b === 'bfwings' ? '#ffb86b' : 'rgba(200,240,255,.75)', c2 = b === 'bfwings' ? '#ff7fa8' : 'rgba(255,220,255,.75)';
        for (const d of [-1, 1]) { ctx.save(); ctx.translate(d * 6, -18); ctx.rotate(d * (0.3 + flap)); el(ctx, d * 12, -6, 12, 9, c1, b === 'fairywings' ? '#9fd8ff' : OUT, 1); el(ctx, d * 9, 6, 8, 6, c2, null); ctx.restore(); }
        if (b === 'fairywings') { ctx.fillStyle = 'rgba(255,255,255,.8)'; for (let i = 0; i < 3; i++) { const a = t * 2 + i * 2; ctx.fillRect(Math.cos(a) * 24, -20 + Math.sin(a * 1.3) * 10, 2, 2); } }
        break; }
      case 'leafcape': ctx.beginPath(); ctx.moveTo(-12, -24); ctx.quadraticCurveTo(-20, -6, -14, 0); ctx.lineTo(14, 0); ctx.quadraticCurveTo(20, -6, 12, -24); ctx.closePath(); ctx.fillStyle = '#5fae5a'; ctx.fill(); ctx.strokeStyle = '#3f8f4f'; ctx.lineWidth = 1; ctx.stroke(); break;
      case 'cape': ctx.beginPath(); ctx.moveTo(-11, -24); ctx.quadraticCurveTo(-19, -6, -15 + Math.sin(t * 3) * 2, 1); ctx.lineTo(15 + Math.sin(t * 3) * 2, 1); ctx.quadraticCurveTo(19, -6, 11, -24); ctx.closePath(); ctx.fillStyle = '#b0303f'; ctx.fill(); ctx.strokeStyle = '#ffd84a'; ctx.lineWidth = 1.5; ctx.stroke(); break;
      case 'dragonwings': for (const d of [-1, 1]) { ctx.save(); ctx.translate(d * 8, -20); ctx.rotate(d * (0.2 + flap * 0.7)); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(d * 26, -14); ctx.lineTo(d * 22, -2); ctx.lineTo(d * 26, 6); ctx.lineTo(d * 14, 4); ctx.lineTo(d * 12, 12); ctx.closePath(); ctx.fillStyle = '#7a3a8f'; ctx.fill(); ctx.strokeStyle = '#3a1a4a'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.restore(); } break;
      case 'balloon': if (!front) { ctx.strokeStyle = '#888'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(10, -12); ctx.quadraticCurveTo(18, -30, 16 + Math.sin(t * 2) * 2, -48); ctx.stroke(); el(ctx, 16 + Math.sin(t * 2) * 2, -56, 9, 11, '#ff6f9c', OUT, 1); el(ctx, 13, -60, 2.5, 3.5, 'rgba(255,255,255,.6)'); } break;
    }
    ctx.restore();
  }

  /* ===================== INGREDIENTS ===================== */
  function drawIng(ctx, id, chopped, x, y, r, t) {
    const I = ING[id]; if (!I) return;
    ctx.save(); ctx.translate(x, y); const k = r / 14; ctx.scale(k, k);
    if (I.magic) { el(ctx, 0, 0, 16 + Math.sin((t || 0) * 3) * 1.5, 16, 'rgba(255,240,180,.25)'); }
    if (chopped) { choppedPieces(ctx, id, I.col); ctx.restore(); return; }
    const c = I.col;
    switch (id) {
      case 'tomato': el(ctx, 0, 1, 12, 11, c, OUT, 1.5); el(ctx, -4, -3, 3, 2, 'rgba(255,255,255,.45)'); star(ctx, 0, -9, 5, '#4f9a4a'); break;
      case 'lettuce': for (let i = 0; i < 5; i++) el(ctx, Math.cos(i * 1.26) * 5, Math.sin(i * 1.26) * 4 + 1, 8, 7, i % 2 ? '#8fd16a' : c, OUT, 1); el(ctx, 0, 1, 5, 4, '#c6ec9a'); break;
      case 'carrot': tri(ctx, [-6, -6, 6, -6, 0, 13], c, OUT); for (let i = 0; i < 3; i++) { ctx.strokeStyle = 'rgba(150,70,20,.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-3 + i, -1 + i * 4); ctx.lineTo(2, -1 + i * 4); ctx.stroke(); }
        el(ctx, -3, -10, 2.5, 5, '#4f9a4a'); el(ctx, 3, -10, 2.5, 5, '#5fae5a'); el(ctx, 0, -11, 2.5, 6, '#4f9a4a'); break;
      case 'onion': el(ctx, 0, 2, 11, 10, c, OUT, 1.5); tri(ctx, [-3, -7, 3, -7, 0, -13], '#b98aa9'); ctx.strokeStyle = 'rgba(120,60,100,.4)'; ctx.beginPath(); ctx.ellipse(0, 2, 5, 9, 0, 0, TAU); ctx.stroke(); break;
      case 'mushroom': rr(ctx, -4, -2, 8, 12, 3, '#f3e6d2', OUT, 1); ctx.beginPath(); ctx.ellipse(0, -2, 12, 9, 0, Math.PI, 0); ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1.2; ctx.stroke(); el(ctx, -4, -6, 2, 1.5, '#f3e6d2'); el(ctx, 5, -5, 1.5, 1.2, '#f3e6d2'); break;
      case 'glowshroom': el(ctx, 0, 0, 15, 15, 'rgba(79,224,160,.25)'); rr(ctx, -4, -2, 8, 12, 3, '#dffff0', OUT, 1); ctx.beginPath(); ctx.ellipse(0, -2, 12, 9, 0, Math.PI, 0); ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = '#2a8a60'; ctx.stroke(); el(ctx, -4, -6, 2, 1.5, '#dffff0'); el(ctx, 5, -5, 1.6, 1.3, '#dffff0'); break;
      case 'potato': el(ctx, 0, 1, 12, 9, c, OUT, 1.5); ctx.fillStyle = 'rgba(120,80,30,.5)'; [[-5, -1], [3, 3], [5, -3]].forEach(([a, b]) => { ctx.beginPath(); ctx.arc(a, b, 1.2, 0, TAU); ctx.fill(); }); break;
      case 'fish': el(ctx, -2, 0, 10, 6, c, OUT, 1.5); tri(ctx, [7, 0, 14, -6, 14, 6], c, OUT); el(ctx, -7, -1, 1.6, 1.6, '#223'); ctx.strokeStyle = 'rgba(40,80,120,.4)'; ctx.beginPath(); ctx.moveTo(0, -5); ctx.quadraticCurveTo(3, 0, 0, 5); ctx.stroke(); break;
      case 'rice': rr(ctx, -10, -11, 20, 22, 5, '#e9dcc0', OUT, 1.2); rr(ctx, -10, -11, 20, 6, 3, '#d1c09a'); ctx.fillStyle = '#fff'; for (let i = 0; i < 5; i++) el(ctx, -5 + i * 2.5, 2 + (i % 2) * 3, 1.2, 2, '#fff'); break;
      case 'seaweed': rr(ctx, -10, -10, 20, 20, 3, c, '#1e3a24', 1.5); ctx.strokeStyle = 'rgba(120,200,140,.3)'; ctx.beginPath(); ctx.moveTo(-6, -10); ctx.lineTo(-6, 10); ctx.moveTo(0, -10); ctx.lineTo(0, 10); ctx.moveTo(6, -10); ctx.lineTo(6, 10); ctx.stroke(); break;
      case 'flour': rr(ctx, -10, -9, 20, 20, 6, '#efe6d2', OUT, 1.2); rr(ctx, -6, -13, 12, 6, 3, '#e2d6bb', OUT, 1); ctx.fillStyle = '#c9a76a'; ctx.font = 'bold 8px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('✿', 0, 5); break;
      case 'egg': el(ctx, 0, 1, 9, 11, c, OUT, 1.5); el(ctx, -3, -3, 2.5, 3.5, 'rgba(255,255,255,.7)'); break;
      case 'berry': case 'moonberry': [[-5, 2], [5, 2], [0, -4], [0, 6]].forEach(([a, b]) => { el(ctx, a, b, 6, 6, c, OUT, 1); el(ctx, a - 2, b - 2, 1.5, 1.5, 'rgba(255,255,255,.6)'); });
        if (id === 'moonberry') { ctx.fillStyle = '#ffe9a0'; star(ctx, 9, -9, 3.5, '#ffe9a0'); } el(ctx, 0, -9, 4, 2, '#4f9a4a'); break;
      case 'milk': rr(ctx, -7, -6, 14, 18, 3, '#fbfbff', OUT, 1.2); rr(ctx, -4, -12, 8, 7, 2, '#fbfbff', OUT, 1); rr(ctx, -7, 0, 14, 6, 0, '#8ed1fc'); break;
      case 'cocoa': rr(ctx, -10, -10, 20, 20, 3, c, '#3a2015', 1.5); ctx.strokeStyle = '#4a2a1a'; ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(10, 0); ctx.moveTo(0, -10); ctx.lineTo(0, 10); ctx.stroke(); break;
      case 'cheese': tri(ctx, [-12, 8, 12, 8, 10, -8], c, OUT); el(ctx, 2, 3, 2, 2, '#e0b030'); el(ctx, 7, -2, 1.5, 1.5, '#e0b030'); break;
      case 'bun': ctx.beginPath(); ctx.ellipse(0, 2, 13, 10, 0, Math.PI, 0); ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1.2; ctx.stroke(); rr(ctx, -13, 2, 26, 6, 3, shade(c, -0.1), OUT, 1); ctx.fillStyle = '#fff6d0'; [[-5, -3], [0, -5], [5, -2]].forEach(([a, b]) => el(ctx, a, b, 1.2, 0.8, '#fff6d0')); break;
      case 'pepper': ctx.save(); ctx.rotate(0.5); el(ctx, 0, 2, 6, 12, c, OUT, 1.5); el(ctx, 0, -10, 3, 3, '#4f9a4a'); el(ctx, -2, -2, 1.5, 4, 'rgba(255,255,255,.4)'); ctx.restore(); break;
      case 'lotus': rr(ctx, -12, -6, 24, 12, 6, c, OUT, 1.2); [-6, 0, 6].forEach(a => el(ctx, a, 0, 2, 2, '#c4877c')); break;
      case 'frostmint': for (const [a, r2] of [[-0.6, 1], [0.6, 1], [0, 1.2]]) { ctx.save(); ctx.rotate(a); el(ctx, 0, -6, 5 * r2, 9 * r2, c, '#3ab0b0', 1); ctx.restore(); } star(ctx, 6, -8, 3, '#ffffff'); break;
      case 'cloudcream': el(ctx, -6, 3, 7, 6, c, '#d8c8e8', 1); el(ctx, 6, 3, 7, 6, c, '#d8c8e8', 1); el(ctx, 0, -3, 8, 7, c, '#d8c8e8', 1); el(ctx, -2, -5, 2, 1.5, '#fff'); star(ctx, 9, -8, 2.5, '#ffd6f5'); break;
      default: el(ctx, 0, 0, 10, 10, c, OUT, 1);
    }
    ctx.restore();
  }
  function choppedPieces(ctx, id, c) {
    const inner = id === 'tomato' ? '#ff9a8a' : id === 'onion' ? '#f6e6f0' : id === 'potato' ? '#f6e6b0' : id === 'fish' ? '#ffb4a0' : id === 'lotus' ? '#fff0ec' : shade(c, 0.35);
    const pts = [[-6, -4], [5, -5], [-3, 5], [7, 4], [0, 0]];
    pts.forEach(([a, b], i) => {
      if (id === 'lettuce' || id === 'frostmint') { ctx.save(); ctx.translate(a, b); ctx.rotate(i); el(ctx, 0, 0, 5, 3, i % 2 ? c : shade(c, 0.2), OUT, 0.8); ctx.restore(); }
      else if (id === 'carrot' || id === 'pepper') { el(ctx, a, b, 4.5, 4.5, c, OUT, 0.8); el(ctx, a, b, 2, 2, inner); }
      else if (id === 'fish') { rr(ctx, a - 5, b - 3, 10, 6, 2, inner, OUT, 0.8); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(a - 3, b - 2); ctx.lineTo(a + 1, b + 2); ctx.stroke(); }
      else if (id === 'cheese') { rr(ctx, a - 4, b - 3, 8, 6, 1, c, OUT, 0.8); }
      else if (id === 'lotus') { el(ctx, a, b, 5, 5, inner, OUT, 0.8); el(ctx, a - 1.5, b, 1, 1, '#c4877c'); el(ctx, a + 1.5, b, 1, 1, '#c4877c'); }
      else { ctx.beginPath(); ctx.arc(a, b, 5, 0, Math.PI); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 0.8; ctx.stroke(); el(ctx, a, b + 1, 3.5, 2, inner); }
    });
  }

  /* ===================== DISHES / ITEMS ===================== */
  function compColor(comp) {
    const ids = comp.replace(/^\w+:/, '').replace('~c', '').split(',');
    return mix(ids.map(i => (ING[i] || { col: '#ccc' }).col));
  }
  function drawComp(ctx, comp, x, y, r, t) {
    if (comp.startsWith('pot:')) { // bowl
      const col = comp === 'pot:rice' ? '#fbf8ee' : compColor(comp);
      ctx.save(); ctx.translate(x, y); const k = r / 14; ctx.scale(k, k);
      ctx.beginPath(); ctx.ellipse(0, 0, 13, 9, 0, 0, Math.PI); ctx.fillStyle = '#e9e4f4'; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1; ctx.stroke();
      el(ctx, 0, 0, 13, 4, col, OUT, 1);
      if (comp === 'pot:rice') { for (let i = 0; i < 6; i++) el(ctx, -8 + i * 3.2, -1 + (i % 2) * 1.5, 1.2, 0.8, '#e8e0c8'); }
      else { el(ctx, -4, -1, 3, 1, 'rgba(255,255,255,.5)'); const ids = comp.slice(4).split(','); ids.forEach((id, i) => el(ctx, -5 + i * 5, 0.5, 1.8, 1.2, shade(ING[id].col, -0.2))); }
      ctx.restore(); return;
    }
    if (comp.startsWith('pan:')) { const id = comp.slice(4); drawIng(ctx, id, ING[id].chop, x, y, r * 0.9, t); ctx.save(); ctx.globalCompositeOperation = 'source-atop'; ctx.restore();
      // grill marks
      ctx.save(); ctx.strokeStyle = 'rgba(110,60,20,.55)'; ctx.lineWidth = r * 0.12; ctx.beginPath(); ctx.moveTo(x - r * 0.5, y - r * 0.3); ctx.lineTo(x + r * 0.2, y + r * 0.4); ctx.moveTo(x - r * 0.15, y - r * 0.5); ctx.lineTo(x + r * 0.5, y + r * 0.2); ctx.stroke(); ctx.restore(); return; }
    if (comp.startsWith('tin:')) { const col = compColor(comp);
      ctx.save(); ctx.translate(x, y); const k = r / 14; ctx.scale(k, k);
      el(ctx, 0, 2, 13, 8, '#d99a4e', OUT, 1); el(ctx, 0, 0, 10, 6, col); ctx.strokeStyle = '#e8b76a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-8, -2); ctx.lineTo(8, 2); ctx.moveTo(-8, 2); ctx.lineTo(8, -2); ctx.stroke();
      if (comp.includes('moonberry') || comp.includes('cloudcream')) star(ctx, 0, -3, 3, '#fff6c0');
      ctx.restore(); return; }
    const chopped = comp.endsWith('~c'); drawIng(ctx, comp.replace('~c', ''), chopped, x, y, r, t);
  }
  function drawPlate(ctx, comps, x, y, r, t, dirty) {
    el(ctx, x, y + r * 0.15, r * 1.15, r * 0.8, dirty ? '#cfc6b8' : '#fbfaf6', OUT, 1.2);
    el(ctx, x, y + r * 0.1, r * 0.8, r * 0.52, dirty ? '#bdb29e' : '#efeae0');
    if (dirty) { ctx.fillStyle = 'rgba(120,90,50,.5)'; el(ctx, x - r * 0.3, y, r * 0.15, r * 0.1, 'rgba(120,90,50,.5)'); el(ctx, x + r * 0.2, y + r * 0.2, r * 0.2, r * 0.1, 'rgba(120,90,50,.5)'); return; }
    const n = comps.length;
    comps.forEach((c, i) => {
      const a = n === 1 ? 0 : (i / n) * TAU - Math.PI / 2, d = n === 1 ? 0 : r * 0.38;
      drawComp(ctx, c, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.6, r * (n === 1 ? 0.75 : 0.55), t);
    });
  }
  // generic item draw (held items, items on stations)
  function drawItem(ctx, it, x, y, r, t) {
    if (!it) return;
    switch (it.t) {
      case 'ing': drawIng(ctx, it.id, it.ch >= 1, x, y, r, t); if (it.ch > 0 && it.ch < 1) bar(ctx, x, y - r - 6, r * 2, it.ch, '#7cc35a'); break;
      case 'plate': drawPlate(ctx, it.c, x, y, r, t, false); break;
      case 'dplates': for (let i = 0; i < Math.min(it.n, 4); i++) drawPlate(ctx, [], x, y - i * 3, r, t, true); if (it.n > 1) badge(ctx, x + r, y - r, it.n); break;
      case 'pot': case 'pan': case 'tin': drawVessel(ctx, it, x, y, r, t); break;
      case 'ext': ctx.save(); ctx.translate(x, y); ctx.scale(r / 14, r / 14); rr(ctx, -6, -10, 12, 20, 5, '#e8584f', OUT, 1.2); rr(ctx, -3, -14, 6, 5, 1, '#444'); ctx.strokeStyle = '#444'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(3, -12); ctx.lineTo(10, -14); ctx.stroke(); rr(ctx, -4, -4, 8, 6, 1, '#fff'); ctx.restore(); break;
    }
  }
  function drawVessel(ctx, v, x, y, r, t) {
    ctx.save(); ctx.translate(x, y); const k = r / 14; ctx.scale(k, k);
    const burnt = v.st === 'burnt';
    if (v.t === 'pot') {
      rr(ctx, -17, -3, 5, 4, 2, '#6b6f80'); rr(ctx, 12, -3, 5, 4, 2, '#6b6f80');
      ctx.beginPath(); ctx.moveTo(-13, -4); ctx.lineTo(13, -4); ctx.lineTo(11, 11); ctx.quadraticCurveTo(0, 14, -11, 11); ctx.closePath(); ctx.fillStyle = '#8b90a3'; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1.2; ctx.stroke();
      el(ctx, 0, -4, 13, 4.5, '#4a4e5e', OUT, 1);
      if (v.c.length) { const col = burnt ? '#2a2220' : (v.c.every(i => i === 'rice') ? '#fbf8ee' : mix(v.c.map(i => ING[i].col))); el(ctx, 0, -4, 11, 3.5, col);
        if (v.st === 'cooking' || v.st === 'done') { for (let i = 0; i < 3; i++) { const p = ((t * 0.8 + i * 0.33) % 1); el(ctx, -5 + i * 5, -6 - p * 14, 2 + p * 2, 2 + p * 2, `rgba(255,255,255,${0.5 * (1 - p)})`); } }
        v.c.forEach((id, i) => { el(ctx, -7 + i * 7, 6, 2.6, 2.6, burnt ? '#222' : ING[id].col, OUT, 0.6); }); }
    } else if (v.t === 'pan') {
      ctx.strokeStyle = '#3a3a44'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(10, 2); ctx.lineTo(22, 6); ctx.stroke();
      el(ctx, 0, 2, 14, 8, '#3a3a44', OUT, 1); el(ctx, 0, 1, 11, 6, '#55556a');
      if (v.c.length) { if (burnt) el(ctx, 0, 0, 7, 4, '#1e1612'); else { drawIng(ctx, v.c[0], ING[v.c[0]].chop, 0, -1, v.st === 'done' ? 9 : 8, t); if (v.st === 'done') { ctx.strokeStyle = 'rgba(110,60,20,.55)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-5, -4); ctx.lineTo(2, 3); ctx.stroke(); } }
        if (v.st === 'cooking') for (let i = 0; i < 3; i++) { const p = ((t * 1.3 + i * 0.33) % 1); el(ctx, -6 + i * 6, -4 - p * 10, 1.5, 1.5, `rgba(255,240,200,${0.7 * (1 - p)})`); } }
    } else { // tin
      rr(ctx, -13, -6, 26, 14, 4, '#b8bccb', OUT, 1.2); rr(ctx, -10, -4, 20, 9, 3, '#9a9fb0');
      if (v.c.length) { const col = burnt ? '#2a2220' : (v.st === 'done' ? '#e0a45a' : mix(v.c.map(i => ING[i].col)));
        rr(ctx, -9, -4, 18, 8, 3, col); if (v.st === 'done' && !burnt) { ctx.strokeStyle = '#f2c98a'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-6, -2); ctx.lineTo(6, 2); ctx.moveTo(-6, 2); ctx.lineTo(6, -2); ctx.stroke(); }
        v.c.forEach((id, i) => el(ctx, -6 + i * 6, -8, 2.5, 2.5, burnt ? '#222' : ING[id].col, OUT, 0.6)); }
    }
    ctx.restore();
    if (v.st === 'cooking' && v.c.length) bar(ctx, x, y - r - 8, r * 2.2, v.p, '#ffb84a');
    if (v.st === 'done' && v.b > 0.25) { // warning
      const a = Math.sin(t * (6 + v.b * 18)) > 0; if (a) { el(ctx, x + r, y - r, 8, 8, '#e8584f', '#fff', 1.5); ctx.fillStyle = '#fff'; ctx.font = 'bold 12px Fredoka, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', x + r, y - r + 1); }
    } else if (v.st === 'done') { el(ctx, x + r, y - r, 7, 7, '#7cc35a', '#fff', 1.5); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + r - 3, y - r); ctx.lineTo(x + r - 0.5, y - r + 2.5); ctx.lineTo(x + r + 3.5, y - r - 2.5); ctx.stroke(); }
  }
  function bar(ctx, x, y, w, p, col) { const h = Math.max(6, Math.round(w / 6.5)); rr(ctx, x - w / 2, y - h / 2, w, h, h / 2, 'rgba(40,30,50,.7)'); rr(ctx, x - w / 2 + 1, y - h / 2 + 1, Math.max(0, (w - 2) * Math.min(1, p)), h - 2, (h - 2) / 2, col); }
  function badge(ctx, x, y, n) { el(ctx, x, y, 8, 8, '#5b4a7a', '#fff', 1.5); ctx.fillStyle = '#fff'; ctx.font = 'bold 10px Fredoka, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(n, x, y + 0.5); }

  // recipe icon with hint row (ingredients + method)
  function drawRecipeHints(ctx, rid, x, y, s, t) {
    const comps = RECIPES[rid].c; const icons = [];
    comps.forEach(c => {
      if (c.includes(':')) { const m = c.split(':')[0]; c.split(':')[1].split(',').forEach(id => icons.push({ id, chop: ING[id].chop, m })); }
      else icons.push({ id: c.replace('~c', ''), chop: c.endsWith('~c'), m: null });
    });
    const w = icons.length * s; let px = x - w / 2 + s / 2;
    icons.forEach(ic => {
      rr(ctx, px - s / 2 + 1, y - s / 2, s - 2, s, 4, 'rgba(255,255,255,.75)');
      drawIng(ctx, ic.id, false, px, y - 2, s * 0.32, t);
      const tag = ic.m === 'pot' ? '#8b90a3' : ic.m === 'pan' ? '#3a3a44' : ic.m === 'tin' ? '#d99a4e' : null;
      if (ic.chop) { ctx.fillStyle = '#7a5b3a'; ctx.font = `${Math.round(s * 0.3)}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('🔪', px - s * 0.22, y + s * 0.42); }
      if (tag) { el(ctx, px + s * 0.25, y + s * 0.3, s * 0.14, s * 0.14, tag, '#fff', 1); }
      px += s;
    });
  }

  /* ===================== FX ===================== */
  function fire(ctx, x, y, s, t, hp) {
    for (let i = 0; i < 5; i++) {
      const ph = t * 8 + i * 1.7, h = s * (0.45 + 0.2 * Math.sin(ph)) * (0.5 + hp * 0.5);
      const ox = (i - 2) * s * 0.13;
      ctx.beginPath(); ctx.moveTo(x + ox - s * 0.12, y + s * 0.2); ctx.quadraticCurveTo(x + ox - s * 0.12, y - h * 0.4, x + ox + Math.sin(ph) * 3, y - h);
      ctx.quadraticCurveTo(x + ox + s * 0.12, y - h * 0.4, x + ox + s * 0.12, y + s * 0.2); ctx.closePath();
      ctx.fillStyle = i % 2 ? 'rgba(255,120,40,.85)' : 'rgba(255,210,80,.9)'; ctx.fill();
    }
  }

  return { drawChar, drawIng, drawItem, drawPlate, drawComp, drawVessel, drawRecipeHints, fire, star, el, rr, tri, shade, mix, bar, badge };
})();
