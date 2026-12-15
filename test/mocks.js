// Mock PeerJS + Firebase RTDB that run across tabs (BroadcastChannel / localStorage),
// implementing only the API surface src/net.js relies on.
(function () {
  const bc = new BroadcastChannel('mockpeer');
  const live = [];
  class Em { constructor() { this.h = {}; } on(e, f) { (this.h[e] = this.h[e] || []).push(f); return this; } emit(e, ...a) { (this.h[e] || []).slice().forEach(f => f(...a)); } }
  class Conn extends Em {
    constructor(peer, remote, cid) { super(); this.peer = peer; this.remote = remote; this.cid = cid; this.open = false; }
    send(d) { if (!this.open) throw new Error('not open'); bc.postMessage({ k: 'data', to: this.remote, cid: this.cid, d: JSON.parse(JSON.stringify(d)) }); }
    close() { if (!this.open) return; this.open = false; delete this.peer.conns[this.cid]; bc.postMessage({ k: 'close', to: this.remote, cid: this.cid }); this.emit('close'); }
  }
  class Peer extends Em {
    constructor(id) {
      super();
      if (typeof id !== 'string') id = 'anon' + Math.random().toString(36).slice(2, 10);
      this.id = id; this.conns = {}; this.destroyed = false; this.disconnected = false; this.pendingConnect = {};
      live.push(this);
      bc.postMessage({ k: 'who', id });
      this.taken = false;
      setTimeout(() => { if (this.taken) this.emit('error', { type: 'unavailable-id' }); else { this.ready = true; this.emit('open', id); } }, 150);
    }
    connect(remote) {
      const cid = Math.random().toString(36).slice(2);
      const c = new Conn(this, remote, cid); this.conns[cid] = c;
      bc.postMessage({ k: 'connect', to: remote, from: this.id, cid });
      setTimeout(() => { if (!c.open && !this.destroyed && this.conns[cid]) { delete this.conns[cid]; this.emit('error', { type: 'peer-unavailable' }); } }, 400);
      return c;
    }
    reconnect() { this.disconnected = false; }
    destroy() { Object.values(this.conns).forEach(c => c.close()); this.destroyed = true; const i = live.indexOf(this); if (i >= 0) live.splice(i, 1); }
  }
  bc.onmessage = (e) => {
    const m = e.data;
    live.forEach(p => {
      if (p.destroyed) return;
      if (m.k === 'who' && m.id === p.id && p.ready) bc.postMessage({ k: 'iam', id: p.id });
      if (m.k === 'iam' && m.id === p.id && !p.ready) p.taken = true;
      if (m.to !== p.id) return;
      if (m.k === 'connect') { const c = new Conn(p, m.from, m.cid); c.open = true; p.conns[m.cid] = c; p.emit('connection', c); bc.postMessage({ k: 'accept', to: m.from, cid: m.cid }); }
      if (m.k === 'accept') { const c = p.conns[m.cid]; if (c) { c.open = true; c.emit('open'); } }
      if (m.k === 'data') { const c = p.conns[m.cid]; if (c && c.open) c.emit('data', m.d); }
      if (m.k === 'close') { const c = p.conns[m.cid]; if (c && c.open) { c.open = false; delete p.conns[m.cid]; c.emit('close'); } }
    });
  };
  window.__mockDrop = () => live.forEach(p => Object.values(p.conns).forEach(c => c.close()));
  window.Peer = Peer;

  // ---------- Firebase RTDB (paths stored as localStorage keys "fb:<path>") ----------
  const K = p => 'fb:' + p;
  const listeners = [];
  function snap(path, val) { return { key: path.split('/').pop(), val: () => val, exists: () => val !== null && val !== undefined, ref: makeRef(path) }; }
  // nodes are stored as leaves ("fb:a/b/c" -> JSON), so set/update/remove behave like the real tree
  function keysUnder(path) { const ks = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k === K(path) || k.startsWith(K(path) + '/')) ks.push(k); } return ks; }
  function wipe(path) { keysUnder(path).forEach(k => localStorage.removeItem(k)); }
  function write(path, v) { wipe(path); if (v === null || v === undefined) return; if (typeof v === 'object' && !Array.isArray(v)) Object.keys(v).forEach(k => write(path + '/' + k, v[k])); else localStorage.setItem(K(path), JSON.stringify(v)); }
  function read(path) {
    const leaf = localStorage.getItem(K(path)); if (leaf !== null) return JSON.parse(leaf);
    const ks = keysUnder(path).filter(k => k !== K(path)); if (!ks.length) return null;
    const root = {}; ks.forEach(k => { const parts = k.slice(K(path).length + 1).split('/'); let o = root; parts.slice(0, -1).forEach(p => { o = o[p] = (o[p] && typeof o[p] === 'object') ? o[p] : {}; }); o[parts[parts.length - 1]] = JSON.parse(localStorage.getItem(k)); });
    return root;
  }
  function fire(path) { if (window.__FB_DEAF) return; listeners.forEach(l => l.check(path)); }
  let pushN = 0;
  // optional slow-network emulation: window.__FB_BW = bytes per second this device can send (writes queue up in order)
  let slowQ = Promise.resolve();
  function slow(bytes, apply) {
    if (window.__FB_HANG) return new Promise(() => {});   // emulate a dropped connection: the write never lands or confirms
    if (!window.__FB_BW) { apply(); return Promise.resolve(); }
    const p = slowQ.then(() => new Promise(r => setTimeout(() => { apply(); r(); }, 60 + bytes / window.__FB_BW * 1000)));
    slowQ = p; window.__fbQueued = (window.__fbQueued || 0) + 1; p.then(() => window.__fbQueued--);
    return p;
  }
  function makeRef(path) {
    return {
      key: path.split('/').pop(),
      child: c => makeRef(path + '/' + c),
      set: v => { const j = JSON.stringify(v); window.__fbBytes = (window.__fbBytes || 0) + j.length; return slow(j.length, () => { write(path, JSON.parse(j)); fire(path); }); },
      push: v => { const id = Date.now().toString(36) + (pushN++).toString(36).padStart(4, '0') + Math.random().toString(36).slice(2, 6); return makeRef(path + '/' + id).set(v); },
      remove: () => { wipe(path); fire(path); return Promise.resolve(); },
      update: obj => { const j = JSON.stringify(obj); window.__fbBytes = (window.__fbBytes || 0) + j.length; return slow(j.length, () => { const o = JSON.parse(j); Object.keys(o).forEach(k => write(path + '/' + k, o[k])); fire(path); }); },
      once: (ev) => window.__FB_DEAF ? new Promise(() => {}) : Promise.resolve(snap(path, read(path))),
      on: (ev, cb) => {
        if (path === '.info/connected') { const f = () => { if (isUp()) cb(snap(path, true)); }; connWatch.push(f); (window.__fbConnCbs = window.__fbConnCbs || []).push(cb); setTimeout(f, 50); return; }
        if (ev === 'child_added') {
          const seen = new Set();
          const scan = () => { const names = new Set(); keysUnder(path).forEach(k => { if (k !== K(path)) names.add(k.slice(K(path).length + 1).split('/')[0]); }); [...names].sort().forEach(n => { if (!seen.has(n)) { seen.add(n); const v = read(path + '/' + n); if (v !== null) cb(snap(path + '/' + n, v)); } }); };
          const l = { path, ev, cb, check: () => scan() }; listeners.push(l); if (!window.__FB_DEAF) scan();
        } else {
          let last;
          const l = { path, ev, cb, check: () => { const v = JSON.stringify(read(path)); if (v !== last) { last = v; cb(snap(path, read(path))); } } }; listeners.push(l); if (!window.__FB_DEAF) l.check();
        }
      },
      off: (ev, fn) => { for (let i = listeners.length - 1; i >= 0; i--) if (listeners[i].path === path && (!fn || listeners[i].cb === fn)) listeners.splice(i, 1); },
    };
  }
  let pend = 0; addEventListener('storage', e => { if (e.key && e.key.startsWith('fb:') && !pend) pend = setTimeout(() => { pend = 0; if (!window.__FB_DEAF) listeners.forEach(l => l.check()); }, 40); }); // __FB_DEAF: this device stops hearing anything (lost Wi-Fi) // a write lands as a whole, like the real database
  setInterval(() => { if (!window.__FB_DEAF) listeners.forEach(l => l.check()); }, 300); // safety net
  // __FB_WS_HANG: like C2k sometimes, the live (WebSocket) connection hangs; only long-polling connects.
  // __FB_DOWN: nothing connects at all.
  let longPoll = false;
  window.firebase = { apps: [], initializeApp(cfg) { this.apps.push(cfg); return {}; }, database() { return { ref: p => makeRef(p), goOffline() {}, goOnline() { connWatch.forEach(f => f()); } }; } };
  window.firebase.__mock = true; // the game treats this stand-in as a fast connection
  window.firebase.database.INTERNAL = { forceLongPolling() { longPoll = true; window.__fbLongPoll = true; connWatch.forEach(f => f()); } };
  const connWatch = [];
  window.__fbSetConn = v => (window.__fbConnCbs || []).forEach(cb => cb(snap('.info/connected', v))); // tests: simulate the link dropping/returning
  function isUp() { return !window.__FB_DOWN && (!window.__FB_WS_HANG || longPoll || localStorage.getItem('firebase:previous_websocket_failure') === 'true' || localStorage.getItem('ergs.longpoll')); }
  window.firebase.database.ServerValue = { TIMESTAMP: 0 };
})();
