/* Moonpot Kitchens — online play over WebRTC (PeerJS). The host's browser runs the game;
   guests send their key presses and receive the world ~20 times a second. */
'use strict';
const Net = (() => {
  const PREFIX = window.NET_PREFIX || 'moonpot-kitchens-v1-';
  const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let peer = null, conns = [], hostConn = null, role = null, h = {};
  const cfg = { debug: 1, config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }] } };
  // ?peerhost=localhost&peerport=9000 lets you test against your own PeerJS server
  const q = new URLSearchParams(location.search);
  if (q.get('peerhost')) Object.assign(cfg, { host: q.get('peerhost'), port: +(q.get('peerport') || 9000), path: q.get('peerpath') || '/', secure: false, config: { iceServers: [] } });
  const mkCode = () => Array.from({ length: 5 }, () => ABC[Math.floor(Math.random() * ABC.length)]).join('');

  function host(handlers, tries = 0) {
    h = handlers; role = 'host';
    if (typeof Peer === 'undefined') { h.error && h.error('nolib'); return; }
    const code = mkCode();
    peer = new Peer(PREFIX + code, cfg);
    peer.on('open', () => h.ready && h.ready(code));
    peer.on('connection', c => {
      c.on('open', () => { conns.push(c); h.join && h.join(c); });
      c.on('data', m => h.msg && h.msg(c, m));
      c.on('close', () => { conns = conns.filter(x => x !== c); h.leave && h.leave(c); });
      c.on('error', () => {});
    });
    peer.on('error', e => { if (e.type === 'unavailable-id' && tries < 3) { peer.destroy(); host(handlers, tries + 1); } else h.error && h.error(e.type); });
    peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) {} });
  }
  function join(code, handlers) {
    h = handlers; role = 'client';
    if (typeof Peer === 'undefined') { h.error && h.error('nolib'); return; }
    peer = new Peer(cfg);
    let opened = false;
    const timer = setTimeout(() => { if (!opened) h.error && h.error('timeout'); }, 15000);
    peer.on('open', () => {
      hostConn = peer.connect(PREFIX + code.toUpperCase().trim(), { reliable: true });
      hostConn.on('open', () => { opened = true; clearTimeout(timer); h.open && h.open(); });
      hostConn.on('data', m => h.msg && h.msg(m));
      hostConn.on('close', () => h.close && h.close());
      hostConn.on('error', () => {});
    });
    peer.on('error', e => { clearTimeout(timer); h.error && h.error(e.type); });
  }
  function send(m) { if (hostConn && hostConn.open) hostConn.send(m); }
  function broadcast(m) { for (const c of conns) if (c.open) c.send(m); }
  function sendTo(c, m) { if (c && c.open) c.send(m); }
  function close() { try { if (peer) peer.destroy(); } catch (e) {} peer = null; conns = []; hostConn = null; role = null; }
  return { host, join, send, broadcast, sendTo, close, get role() { return role; }, get count() { return conns.length; } };
})();
