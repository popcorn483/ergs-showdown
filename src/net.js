/* ===== NET: pluggable transport. Host is authoritative; it sends full snapshots, players send actions. =====
   local    – BroadcastChannel (same browser; used for testing and single-PC demos)  ?net=local
   firebase – Firebase Realtime Database (most reliable on school networks; set ERGS_FIREBASE_CONFIG)
   peer     – PeerJS / WebRTC (zero set-up default)                                                        */
(function (root) {
  'use strict';
  // PeerJS is built into the game (vendor/peerjs.js) so school web filters can't block it; the CDNs are only back-ups.
  // Firebase still comes from Google, with back-up download sites.
  const PEER_SRC = ['vendor/peerjs.js?v=__PEER_V__', 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js', 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/peerjs/1.5.4/peerjs.min.js'];
  const FB_APP = ['https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js', 'https://cdn.jsdelivr.net/npm/firebase@10.12.2/firebase-app-compat.js', 'https://unpkg.com/firebase@10.12.2/firebase-app-compat.js'];
  const FB_DB = ['https://www.gstatic.com/firebasejs/10.12.2/firebase-database-compat.js', 'https://cdn.jsdelivr.net/npm/firebase@10.12.2/firebase-database-compat.js', 'https://unpkg.com/firebase@10.12.2/firebase-database-compat.js'];
  const OPEN_TIMEOUT = 20000;
  const PREFIX = 'ergsxmas-';

  function loadOne(src) {
    return new Promise(function (res, rej) {
      const s = document.createElement('script');
      s.src = src; s.async = true;
      const t = setTimeout(function () { s.onload = s.onerror = null; s.remove(); rej(new Error('timeout')); }, 12000);
      s.onload = function () { clearTimeout(t); res(); };
      s.onerror = function () { clearTimeout(t); s.remove(); rej(new Error('blocked')); };
      document.head.appendChild(s);
    });
  }
  // Try each download site in turn.
  function loadScript(srcs) {
    srcs = [].concat(srcs);
    let i = 0;
    function next() {
      if (i >= srcs.length) return Promise.reject(new Error('NET_BLOCKED: the connection code could not be loaded. Check this computer is online, then press Ctrl+F5.'));
      return loadOne(srcs[i++]).catch(next);
    }
    return next();
  }
  function withTimeout(p, ms, msg) {
    return new Promise(function (res, rej) {
      const t = setTimeout(function () { rej(new Error(msg)); }, ms);
      p.then(function (v) { clearTimeout(t); res(v); }, function (e) { clearTimeout(t); rej(e); });
    });
  }

  // Connection check: which of the services the game needs can this computer reach?
  function probe(url) {
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    const t = setTimeout(function () { if (ctl) ctl.abort(); }, 8000);
    return fetch(url, { mode: 'no-cors', cache: 'no-store', signal: ctl ? ctl.signal : undefined })
      .then(function () { clearTimeout(t); return true; }, function () { clearTimeout(t); return false; });
  }
  function check() {
    const fb = root.ERGS_FIREBASE_CONFIG && root.ERGS_FIREBASE_CONFIG.databaseURL;
    const list = [
      { name: 'Game link server (0.peerjs.com)', url: 'https://0.peerjs.com/peerjs/id?ts=' + Date.now(), need: 'peer' },
      { name: 'Connection code (built into the game)', url: PEER_SRC[0], need: 'peer-lib' },
      { name: 'Google Firebase scripts (gstatic.com)', url: FB_APP[0], need: 'fb-lib' },
    ];
    if (fb) list.push({ name: 'Your Firebase database', url: String(fb).replace(/\/$/, '') + '/.json?shallow=true', need: 'fb' });
    else list.push({ name: 'Firebase databases (firebaseio.com)', url: 'https://ergs-showdown-check.firebaseio.com/.json', need: 'fb' }, { name: 'Firebase databases (firebasedatabase.app)', url: 'https://ergs-showdown-check.europe-west1.firebasedatabase.app/.json', need: 'fb' });
    return Promise.all(list.map(function (c) { return probe(c.url).then(function (ok) { c.ok = ok; return c; }); }));
  }

  function mode() {
    const q = new URLSearchParams(location.search).get('net');
    if (q === 'local' || q === 'peer' || q === 'firebase') return q;
    if (root.ERGS_FIREBASE_CONFIG && root.ERGS_FIREBASE_CONFIG.databaseURL) return 'firebase';
    return 'peer';
  }

  // ---------------- LOCAL ----------------
  const Local = {
    host: function (code, h) {
      const ch = new BroadcastChannel(PREFIX + code);
      ch.onmessage = function (e) { const d = e.data; if (d && d.to === 'host' && d.pid) h.onMsg(d.pid, d.m); };
      return Promise.resolve({
        send: function (pid, m) { ch.postMessage({ to: pid, m: m }); },
        close: function () { ch.close(); },
      });
    },
    join: function (code, pid, h) {
      const ch = new BroadcastChannel(PREFIX + code);
      ch.onmessage = function (e) { const d = e.data; if (d && d.to === pid) h.onMsg(d.m); };
      h.onStatus('connected');
      return Promise.resolve({
        send: function (m) { ch.postMessage({ to: 'host', pid: pid, m: m }); },
        close: function () { ch.close(); },
        kick: function () {},
      });
    },
  };

  // ---------------- PEERJS ----------------
  const PeerNet = {
    ensure: function () { return (typeof root.Peer === 'function') ? Promise.resolve() : loadScript(PEER_SRC); },
    host: function (code, h) {
      return withTimeout(PeerNet.hostInner(code, h), OPEN_TIMEOUT, 'NET_BLOCKED: the game link server (0.peerjs.com) did not answer within 20 seconds. The school web filter may be blocking it.');
    },
    hostInner: function (code, h) {
      return PeerNet.ensure().then(function () {
        return new Promise(function (resolve, reject) {
          const conns = {};
          let closed = false, opened = false;
          const peer = new root.Peer(PREFIX + code, { debug: 0 });
          peer.on('open', function () {
            if (!opened) {
              opened = true;
              resolve({
                send: function (pid, m) { const c = conns[pid]; if (c && c.open) { try { c.send(m); } catch (e) { /* dropped */ } } },
                close: function () { closed = true; try { peer.destroy(); } catch (e) { /* ignore */ } },
              });
            }
          });
          peer.on('connection', function (conn) {
            conn.on('data', function (d) {
              if (d && typeof d === 'object' && typeof d.pid === 'string') { conns[d.pid] = conn; h.onMsg(d.pid, d.m); }
            });
            conn.on('close', function () { Object.keys(conns).forEach(function (k) { if (conns[k] === conn) delete conns[k]; }); });
            conn.on('error', function () { /* handled by close */ });
          });
          peer.on('disconnected', function () { if (!closed) setTimeout(function () { if (!closed && peer.disconnected && !peer.destroyed) peer.reconnect(); }, 1500); });
          peer.on('error', function (err) {
            if (!opened) { reject(err && err.type === 'unavailable-id' ? new Error('CODE_TAKEN') : new Error('Could not start the game room (' + ((err && err.type) || 'network') + ').')); }
            else if (h.onStatus) h.onStatus('warn:' + (err && err.type));
          });
        });
      });
    },
    join: function (code, pid, h) {
      return PeerNet.ensure().then(function () {
        let peer, conn = null, closed = false, retry = null, everConnected = false, notFoundCount = 0;
        const queue = [];
        function schedule(ms) { if (closed) return; clearTimeout(retry); retry = setTimeout(connect, ms); }
        function connect() {
          if (closed) return;
          if (!peer || peer.destroyed) { makePeer(); return; }
          if (peer.disconnected) { try { peer.reconnect(); } catch (e) { /* ignore */ } schedule(2000); return; }
          if (conn && conn.open) return;
          try { if (conn) conn.close(); } catch (e) { /* ignore */ }
          conn = peer.connect(PREFIX + code, { reliable: true, serialization: 'json' });
          const my = conn;
          my.on('open', function () {
            if (my !== conn) return;
            everConnected = true; notFoundCount = 0;
            h.onStatus('connected');
            while (queue.length) my.send(queue.shift());
          });
          my.on('data', function (d) { if (my === conn) h.onMsg(d); });
          my.on('close', function () { if (my === conn && !closed) { h.onStatus('reconnecting'); schedule(1500); } });
          my.on('error', function () { if (my === conn && !closed) schedule(2000); });
          setTimeout(function () { if (my === conn && !my.open && !closed) schedule(0); }, 6000);
        }
        function makePeer() {
          peer = new root.Peer({ debug: 0 });
          peer.on('open', function () { connect(); });
          peer.on('disconnected', function () { if (!closed) schedule(1500); });
          peer.on('error', function (err) {
            if (closed) return;
            if (err && err.type === 'peer-unavailable') {
              notFoundCount++;
              if (!everConnected && notFoundCount >= 2) { h.onStatus('notfound'); return; }
              h.onStatus('reconnecting'); schedule(2500);
            } else if (err && (err.type === 'network' || err.type === 'server-error' || err.type === 'socket-error' || err.type === 'socket-closed')) {
              h.onStatus('reconnecting'); schedule(3000);
            } else if (err && err.type === 'browser-incompatible') {
              h.onStatus('error:This browser cannot join live games. Try Chrome, Edge or Safari.');
            } else { schedule(3000); }
          });
        }
        makePeer();
        function onVisible() { if (document.visibilityState === 'visible' && !(conn && conn.open)) schedule(0); }
        document.addEventListener('visibilitychange', onVisible);
        return {
          send: function (m) {
            const pkt = { pid: pid, m: m };
            if (conn && conn.open) { try { conn.send(pkt); } catch (e) { queue.push(pkt); } }
            else if (m && m.t !== 'ping' && m.t !== 'tap') { queue.push(pkt); if (queue.length > 20) queue.shift(); }
          },
          close: function () { closed = true; clearTimeout(retry); document.removeEventListener('visibilitychange', onVisible); try { peer.destroy(); } catch (e) { /* ignore */ } },
        };
      });
    },
  };


  // ---------------------------------------------------------------------------------------------------------------
  // Direct link over the school network (WebRTC data channel). The big screen and each pupil's computer find each other
  // through the game room in the database (a one-off exchange of connection details), then talk straight across the
  // school network, with no web filter in the way: updates in a fraction of a second. If a direct link can't be made
  // (a different network, or the school blocks machine-to-machine links), the pupil simply stays on short requests.
  try { if (/[?&]direct=off\b/.test(root.location.search)) sessionStorage.setItem('ergs.direct', 'off'); else if (/[?&]direct=on\b/.test(root.location.search)) sessionStorage.removeItem('ergs.direct'); } catch (e) { /* ignore */ }
  const Direct = {
    ok: function () { try { return typeof RTCPeerConnection === 'function' && sessionStorage.getItem('ergs.direct') !== 'off'; } catch (e) { return typeof RTCPeerConnection === 'function'; } },
    cfg: function () { return { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }] }; },
    // wait for the connection details to be complete (no trickling: every message costs a slow round trip)
    gathered: function (pc, ms) {
      return new Promise(function (res) {
        if (pc.iceGatheringState === 'complete') { res(); return; }
        const t = setTimeout(res, ms);
        pc.addEventListener('icegatheringstatechange', function () { if (pc.iceGatheringState === 'complete') { clearTimeout(t); res(); } });
      });
    },
  };
  root.__ergsDirect = Direct;

  // ---------------- FIREBASE ----------------
  // ---------------------------------------------------------------------------------------------------------------
  // RestDb: the same database through ordinary short HTTPS requests (Firebase's REST API) instead of a held-open
  // connection. School web filters (C2k) break long-polling and WebSockets but let short requests through, so this is
  // the dependable fallback. It mimics the small part of the Firebase API the game uses (ref/child/set/update/push/
  // remove/once/on('value'|'child_added')/off and '.info/connected'), using the same paths and data, so a device on
  // RestDb plays happily in a game hosted on the normal SDK and vice versa.
  function RestDb(baseUrl) {
    const base = String(baseUrl).replace(/\/$/, '');
    const conn = { up: true, fails: 0, cbs: [] };
    function setUp(up) { if (up === conn.up) return; conn.up = up; conn.cbs.slice().forEach(function (cb) { try { cb(snapOf('.info/connected', up)); } catch (e) { /* ignore */ } }); }
    // every write/read is retried with short back-offs (a flaky school link drops requests); writes are idempotent
    // (push uses an id made here + PUT), so a retry can never count anything twice
    function req(method, path, body, tries) {
      tries = tries === undefined ? (method === 'GET' ? 4 : 8) : tries;
      return req1(method, path, body).catch(function (e) {
        if (tries <= 1) throw e;
        return new Promise(function (r) { setTimeout(r, 250 + Math.random() * 400); }).then(function () { return req(method, path, body, tries - 1); });
      });
    }
    let pushLast = 0, pushN = 0;
    function pushId() { const t = Date.now(); if (t === pushLast) pushN++; else { pushLast = t; pushN = 0; } return t.toString(36).padStart(9, '0') + pushN.toString(36).padStart(3, '0') + Math.random().toString(36).slice(2, 8); }
    function req1(method, path, body) {
      const ctl = typeof AbortController === 'function' ? new AbortController() : null;
      const t = setTimeout(function () { if (ctl) ctl.abort(); }, 10000);
      return fetch(base + '/' + path + '.json', { method: method, body: body === undefined ? undefined : JSON.stringify(body), cache: 'no-store', signal: ctl ? ctl.signal : undefined, headers: body === undefined ? undefined : { 'Content-Type': 'application/json' } })
        .then(function (r) { clearTimeout(t); if (!r.ok) throw new Error('HTTP ' + r.status); conn.fails = 0; setUp(true); return r.text(); })
        .then(function (txt) { return txt ? JSON.parse(txt) : null; })
        .catch(function (e) { clearTimeout(t); if (++conn.fails >= 3) setUp(false); throw e; });
    }
    function snapOf(path, v) { return { key: path.split('/').pop(), val: function () { return v; }, exists: function () { return v !== null && v !== undefined; }, ref: makeRef(path) }; }
    const watchers = [];
    function makeRef(path) {
      return {
        key: path.split('/').pop(),
        child: function (c) { return makeRef(path + '/' + c); },
        set: function (v) { return req('PUT', path, v); },
        update: function (o) { return req('PATCH', path, o); },
        push: function (v) { const k = pushId(); return req('PUT', path + '/' + k, v).then(function () { return { key: k }; }); },
        remove: function () { return req('DELETE', path); },
        once: function () { return req('GET', path).then(function (v) { return snapOf(path, v); }); },
        on: function (ev, cb) {
          if (path === '.info/connected') { conn.cbs.push(cb); setTimeout(function () { cb(snapOf(path, conn.up)); }, 0); return cb; }
          // poll: 'in' (messages to the teacher) quickly, the room's meta slowly, everything else about once a second
          const every = /\/in$/.test(path) ? 450 : /\/meta$/.test(path) ? 5000 : /\/sig$/.test(path) ? 1200 : 900;
          const w = { path: path, ev: ev, cb: cb, last: undefined, seen: {}, busy: false, stop: false };
          function poll() {
            if (w.stop) return;
            if (w.busy) { w.timer = setTimeout(poll, every); return; }
            w.busy = true;
            req('GET', path, undefined, 1).then(function (v) {
              w.busy = false; if (w.stop) return;
              if (ev === 'value') { const j = JSON.stringify(v); if (j !== w.last) { w.last = j; cb(snapOf(path, v)); } }
              else if (ev === 'child_added' && v && typeof v === 'object') Object.keys(v).sort().forEach(function (k) { if (!w.seen[k]) { w.seen[k] = 1; cb(snapOf(path + '/' + k, v[k])); } });
            }, function () { w.busy = false; }).then(function () { if (!w.stop) w.timer = setTimeout(poll, every); });
          }
          watchers.push(w); poll(); return cb;
        },
        off: function (ev, cb) {
          if (path === '.info/connected') { conn.cbs = conn.cbs.filter(function (x) { return cb && x !== cb; }); return; }
          for (let i = watchers.length - 1; i >= 0; i--) { const w = watchers[i]; if (w.path === path && (!ev || w.ev === ev) && (!cb || w.cb === cb)) { w.stop = true; clearTimeout(w.timer); watchers.splice(i, 1); } }
        },
      };
    }
    return { rest: true, ref: function (p) { return makeRef(p); }, goOffline: function () {}, goOnline: function () {} };
  }

  const FireNet = {
    wsList: [],
    ensure: function () {
      if (root.firebase && root.firebase.database) return Promise.resolve();
      // Let Firebase try its fast WebSocket fresh (forget any old 'websocket failed' note) and keep track of the sockets it
      // opens, so connect() can tell a real fast connection from its long-polling fallback (which C2k breaks).
      try { localStorage.removeItem('firebase:previous_websocket_failure'); } catch (e) { /* ignore */ }
      const W = root.WebSocket;
      return loadScript(FB_APP).then(function () {
        if (W) {
          const Tracked = function (url, protocols) { const ws = protocols === undefined ? new W(url) : new W(url, protocols); FireNet.wsList.push(ws); return ws; };
          Tracked.prototype = W.prototype; Tracked.CONNECTING = 0; Tracked.OPEN = 1; Tracked.CLOSING = 2; Tracked.CLOSED = 3;
          try { root.WebSocket = Tracked; } catch (e) { /* ignore */ }
        }
        return loadScript(FB_DB);
      }).then(function (v) { if (W) root.WebSocket = W; return v; }, function (e) { if (W) root.WebSocket = W; throw e; });
    },
    fastOpen: function () { return !!(root.firebase && root.firebase.__mock) || FireNet.wsList.some(function (ws) { return ws && ws.readyState === 1; }); },
    db: function () {
      const fb = root.firebase;
      if (!fb.apps.length) fb.initializeApp(root.ERGS_FIREBASE_CONFIG);
      return fb.database();
    },
    // Connect, and never hang: Firebase tries a live WebSocket first, but C2k's filter sometimes leaves that hanging
    // instead of refusing it. So: give it 5 s, then switch to long-polling (which works on C2k) and remember that on this
    // device for a week; if there's still no connection after 20 s, fail with a clear message instead of waiting forever.
    restMode: function () { try { const t = Math.max(+localStorage.getItem('ergs.rest') || 0, +localStorage.getItem('ergs.longpoll') || 0); return Date.now() - t < 7 * 86400000; } catch (e) { return false; } }, // the old long-poll note now means 'use short requests'
    useRest: function () { try { localStorage.setItem('ergs.rest', String(Date.now())); } catch (e) { /* ignore */ } },
    // Connect, never hang. 1) If this device has needed it before, go straight to RestDb (short requests). 2) Otherwise
    // try Firebase's fast live connection for 5 s. 3) If that doesn't come up (C2k blocks or holds it), use RestDb —
    // not Firebase's long-polling fallback, which C2k's filter breaks — and remember that for a week.
    connect: function () {
      const FAIL = 'NET_BLOCKED: couldn\'t reach the game database (Firebase). The school network may be slow or blocking it right now — press the button to try again.';
      const url = root.ERGS_FIREBASE_CONFIG && root.ERGS_FIREBASE_CONFIG.databaseURL;
      function rest() {
        const db = RestDb(url);
        return db.ref('ergsxmas/probe').once('value').then(function () { return db; }, function () {
          return new Promise(function (r) { setTimeout(r, 1500); }).then(function () { return db.ref('ergsxmas/probe').once('value'); }).then(function () { return db; }, function () { throw new Error(FAIL); });
        });
      }
      // Short requests are the standard: they get through school filters every time, at the cost of updates arriving about
      // once a second. Firebase's live connection is only used when the link says ?net=fast.
      let fast = false; try { fast = /[?&]net=fast\b/.test(root.location.search) || (root.firebase && root.firebase.__mock); } catch (e) { /* ignore */ }
      if (!fast || FireNet.restMode() || root.ERGS_FORCE_REST) return rest();
      return FireNet.ensure().then(function () {
        const db = FireNet.db();
        return new Promise(function (res) {
          const r = db.ref('.info/connected'); let done = false;
          const fin = function (ok) { if (done) return; done = true; clearTimeout(t); try { r.off('value', cb); } catch (e) { /* ignore */ } res(ok); };
          const cb = function (sn) { if (sn.val()) fin(true); };
          const t = setTimeout(function () { fin(false); }, 5000);
          r.on('value', cb);
        }).then(function (ok) {
          if (ok && FireNet.fastOpen()) { FireNet.watch(db); return db; }   // connected over a real WebSocket
          try { db.goOffline(); } catch (e) { /* ignore */ }
          FireNet.useRest(); return rest();
        });
      }, function () { FireNet.useRest(); return rest(); });   // Firebase's own scripts blocked: the REST route needs none
    },
    // On the fast connection, if the link is down for 15 s at a stretch (or drops 4 times in 2 minutes), switch this
    // device to RestDb for good and let the app reconnect.
    watch: function (db) {
      let downAt = 0, drops = [], fired = false, timer = 0;
      function giveUp() { if (fired) return; fired = true; FireNet.useRest(); if (typeof root.__ergsTransportFailed === 'function') root.__ergsTransportFailed(); }
      db.ref('.info/connected').on('value', function (sn) {
        const up = !!sn.val(), t = Date.now();
        if (!up) { if (!downAt) { downAt = t; drops = drops.filter(function (x) { return t - x < 120000; }); drops.push(t); if (drops.length >= 4) giveUp(); timer = setTimeout(giveUp, 15000); } }
        else { downAt = 0; clearTimeout(timer); }
      });
    },
    host: function (code, h) {
      return FireNet.connect().then(function (db) {
        const ref = db.ref('ergsxmas/' + code);
        return ref.child('meta').once('value').then(function (s) {
          const v = s.val();
          if (v && v.hostId && v.hostId !== h.hostId && Date.now() - (v.at || 0) < 3 * 3600 * 1000) throw new Error('CODE_TAKEN');
          return ref.child('meta').set({ at: Date.now(), hostId: h.hostId || 'host' });
        }).then(function () {
          // Pupils' messages are cleared in one batch a second (not one write per tap), and each pupil has at most one
          // update in flight: a newer one replaces any that is still waiting. On C2k Firebase falls back to slow
          // long-polling, and without this a backlog builds up until new joins sit behind it ("stuck on loading").
          let gone = {}, sweep = setInterval(function () { const g = gone; gone = {}; if (Object.keys(g).length) ref.child('in').update(g); }, 1000);
          ref.child('in').on('child_added', function (s) {
            const v = s.val(); gone[s.key] = null;
            try { const d = JSON.parse(v.j); if (d && typeof d.pid === 'string') { if (Array.isArray(d.b)) d.b.forEach(function (m) { h.onMsg(d.pid, m); }); else h.onMsg(d.pid, d.m); } } catch (e) { /* ignore bad packet */ }
          });
          // Shared screen data (phase, teams, clock, board…) is published ONCE to 'pub'; each pupil's node 'o/<pid>' only holds
          // the parts of their view that differ from it. Values are JSON strings per key, and only changed keys are sent.
          // Everything that changed goes out as ONE multi-path write, with at most one write in flight and at most ~4 a
          // second: on C2k Firebase falls back to long-polling, where every separate write costs a slow round trip.
          const MIN_GAP = 250;
          const want = {}, sent = {}, fresh = {};   // want/sent: node -> {key: json};  fresh: nodes never written yet
          let busy = false, at = 0, timer = 0, pubVals = {};
          function pump() {
            if (busy) return;
            const wait = MIN_GAP - (Date.now() - at); if (wait > 0) { if (!timer) timer = setTimeout(function () { timer = 0; pump(); }, wait); return; }
            const d = {}; let n = 0;
            Object.keys(want).forEach(function (node) {
              const w = want[node], was = sent[node];
              if (!was || fresh[node]) { d[node] = Object.keys(w).length ? w : null; n++; delete fresh[node]; }  // first write replaces the node
              else {
                Object.keys(w).forEach(function (k) { if (was[k] !== w[k]) { d[node + '/' + k] = w[k]; n++; } });
                Object.keys(was).forEach(function (k) { if (!(k in w)) { d[node + '/' + k] = null; n++; } });
              }
              sent[node] = w;
            });
            if (!n) return;
            // Never get stuck: if a write fails, or isn't confirmed within 8 s, carry on and resend everyone's full screen.
            busy = true; at = Date.now();
            let settled = false;
            const finish = function (ok) { if (settled) return; settled = true; clearTimeout(dog); busy = false; if (!ok) resync(); pump(); };
            const dog = setTimeout(function () { finish(false); }, 20000); // C2k long-polling can be slow: only a really stuck write triggers a full resend
            try { ref.update(d).then(function () { finish(true); }, function () { finish(false); }); } catch (e) { finish(false); }
          }
          function resync() { Object.keys(want).forEach(function (node) { fresh[node] = true; }); }
          // after a dropped connection, resend everything once it's back
          let wasUp = true;
          // On C2k long-polling the link drops and comes back all the time; Firebase replays anything queued, so a blip
          // needs no action. Only a real outage (10 s+) counts as "down" for the teacher's banner.
          let downAt = 0;
          db.ref('.info/connected').on('value', function (s) { const up = !!s.val(); if (!up && wasUp) downAt = Date.now(); if (up && !wasUp) pump(); wasUp = up; });
          function enc(o) { const r = {}; Object.keys(o).forEach(function (k) { if (o[k] !== undefined && /^[A-Za-z0-9_]+$/.test(k)) r[k] = JSON.stringify(o[k]); }); return r; }
          // ---- direct links: answer each pupil's offer, then send their screen straight across the school network ----
          const links = {};   // pid -> { pc, dc, open, n, mine, sentJ, at }
          let pubObj = {}, pubJ = '';
          function dropLink(pid) { const L = links[pid]; if (!L) return; delete links[pid]; try { L.pc.close(); } catch (e) { /* ignore */ } }
          function dsend(pid, force) {
            const L = links[pid]; if (!L || !L.open) return;
            const t = Date.now(); if (!force && t - L.at < 200) { if (!L.timer) L.timer = setTimeout(function () { L.timer = 0; dsend(pid, true); }, 200); return; }
            const v = Object.assign({}, pubObj, L.mine || {}); const j = JSON.stringify(v);
            if (j === L.sentJ) return;
            try { L.dc.send(j); L.sentJ = j; L.at = t; } catch (e) { dropLink(pid); }
          }
          if (Direct.ok()) {
            ref.child('sig').on('value', function (sn) {
              const all = sn.val() || {};
              Object.keys(all).forEach(function (pid) {
                const o = all[pid] && all[pid].o; if (!o || typeof o.sdp !== 'string' || !/^[A-Za-z0-9_-]{1,40}$/.test(pid)) return;
                if (links[pid] && links[pid].n === o.n) return;    // already answered this offer
                dropLink(pid);
                let pc; try { pc = new RTCPeerConnection(Direct.cfg()); } catch (e) { return; }
                const L = links[pid] = { pc: pc, dc: null, open: false, n: o.n, mine: null, sentJ: '', at: 0, timer: 0 };
                pc.ondatachannel = function (ev) {
                  const dc = L.dc = ev.channel;
                  dc.onopen = function () { if (links[pid] !== L) return; L.open = true; dsend(pid, true); };
                  dc.onclose = function () { if (links[pid] === L) { L.open = false; delete links[pid]; } };
                  dc.onmessage = function (e) { try { const d = JSON.parse(e.data); if (Array.isArray(d.b)) d.b.forEach(function (m) { h.onMsg(pid, m); }); else if (d.m) h.onMsg(pid, d.m); } catch (x) { /* ignore */ } };
                };
                pc.onconnectionstatechange = function () { if (pc.connectionState === 'failed' || pc.connectionState === 'closed') { if (links[pid] === L) delete links[pid]; } };
                pc.setRemoteDescription({ type: 'offer', sdp: o.sdp }).then(function () { return pc.createAnswer(); }).then(function (a) { return pc.setLocalDescription(a); })
                  .then(function () { return Direct.gathered(pc, 2500); })
                  .then(function () { return ref.child('sig/' + pid + '/a').set({ n: o.n, sdp: pc.localDescription.sdp }); })
                  .catch(function () { if (links[pid] === L) dropLink(pid); });
              });
            });
          }
          return {
            isUp: function () { return wasUp || Date.now() - downAt < 10000; },
            directCount: function () { return Object.keys(links).filter(function (k) { return links[k].open; }).length; },
            publish: function (common) {
              pubVals = enc(common); if (!want.pub) fresh.pub = true; want.pub = pubVals; pump();
              pubObj = common; const j = JSON.stringify(common); if (j !== pubJ) { pubJ = j; Object.keys(links).forEach(function (pid) { dsend(pid); }); }
            },
            send: function (pid, m) {
              if (!/^[A-Za-z0-9_-]{4,40}$/.test(pid)) return;
              const all = enc(m), mine = {}, mineObj = {};
              Object.keys(all).forEach(function (k) { if (all[k] !== pubVals[k]) { mine[k] = all[k]; mineObj[k] = m[k]; } });
              const node = 'o/' + pid; if (!want[node]) fresh[node] = true;
              want[node] = mine; pump();
              if (links[pid]) { links[pid].mine = mineObj; dsend(pid); }
            },
            close: function () { clearInterval(sweep); ref.child('in').off(); try { ref.child('sig').off(); } catch (e) { /* ignore */ } Object.keys(links).forEach(dropLink); ref.remove(); },
          };
        });
      });
    },
    join: function (code, pid, h) {
      return FireNet.connect().then(function (db) {
        const ref = db.ref('ergsxmas/' + code);
        return ref.child('meta').once('value').then(function (s) {
          if (!s.exists()) { h.onStatus('notfound'); return { send: function () {}, close: function () {} }; }
          // brief blips are normal on school networks: only say 'reconnecting' after 10 s of real disconnection
          let rcTimer = 0;
          db.ref('.info/connected').on('value', function (c) { if (c.val() || dl.open) { clearTimeout(rcTimer); rcTimer = 0; h.onStatus('connected'); } else if (!rcTimer) rcTimer = setTimeout(function () { rcTimer = 0; h.onStatus('reconnecting'); }, 10000); });
          const outQ = []; let outBusy = false, outAt = 0, outTimer = 0;
          function pumpOut() {
            if (dl.open && outQ.length) { dsendOut(outQ.splice(0, outQ.length)); return; }
            if (outBusy || !outQ.length) return;
            const wait = 300 - (Date.now() - outAt); if (wait > 0) { if (!outTimer) outTimer = setTimeout(function () { outTimer = 0; pumpOut(); }, wait); return; }
            const b = outQ.splice(0, outQ.length); outBusy = true; outAt = Date.now();
            let settled = false; const done = function (ok) { if (settled) return; settled = true; clearTimeout(dog); outBusy = false; if (!ok && b.length < 60) Array.prototype.unshift.apply(outQ, b); pumpOut(); };
            const dog = setTimeout(function () { done(true); }, 30000);
            try { ref.child('in').push({ j: JSON.stringify(b.length === 1 ? { pid: pid, m: b[0] } : { pid: pid, b: b }) }).then(function () { done(true); }, function () { done(false); }); } catch (e) { done(false); }
          }
          // a pupil's view = shared 'pub' + their own 'o/<pid>' (only what differs); values are JSON strings per key
          let pubV = null, myV = null; const cache = {};
          function dec(raw) { const r = {}; if (raw) Object.keys(raw).forEach(function (k) { const j = raw[k]; if (typeof j !== 'string') return; if (cache[k] && cache[k].j === j) r[k] = cache[k].v; else { try { const v = JSON.parse(j); cache[k] = { j: j, v: v }; r[k] = v; } catch (e) { /* ignore */ } } }); return r; }
          let due = 0; function emit() { if (due) return; due = setTimeout(function () { due = 0; if (dl.open) return; if (myV && ((pubV && pubV.phase && myV.me) || myV.phase === 'kicked' || myV.phase === 'rejected')) h.onMsg(Object.assign({}, pubV || {}, myV)); }, 0); } // shared + personal arriving together = one redraw
          function listen() { ref.child('pub').on('value', function (o) { pubV = o.exists() ? dec(o.val()) : null; emit(); }); ref.child('o/' + pid).on('value', function (o) { myV = o.exists() ? dec(o.val()) : null; emit(); }); }
          function unlisten() { ref.child('o/' + pid).off(); ref.child('pub').off(); }
          listen();
          // the teacher closed this room (New game): tell the pupil instead of leaving them on the old screen
          const onMeta = function (m) { if (!m.exists()) h.onStatus('closed'); };
          ref.child('meta').on('value', onMeta);
          // ---- direct link over the school network: try it once we're in; fall back to short requests if it fails/drops ----
          const dl = { open: false, pc: null, dc: null, tries: 0, timer: 0, closed: false, lastAt: 0 };
          function directOff(retry) {
            const was = dl.open; dl.open = false;
            try { if (dl.pc) dl.pc.close(); } catch (e) { /* ignore */ }
            dl.pc = dl.dc = null;
            if (was) { listen(); pumpOut(); }                         // back to short requests
            root.__ergsLink = 'requests';
            if (retry && !dl.closed && dl.tries < 6) { clearTimeout(dl.timer); dl.timer = setTimeout(tryDirect, Math.min(120000, 8000 * dl.tries)); }
          }
          function tryDirect() {
            if (dl.closed || dl.pc || !Direct.ok()) return;
            dl.tries++;
            const n = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
            let pc; try { pc = dl.pc = new RTCPeerConnection(Direct.cfg()); } catch (e) { return; }
            const dc = dl.dc = pc.createDataChannel('g', { ordered: true });
            let ok = false;
            const give = setTimeout(function () { if (!ok && dl.pc === pc) directOff(true); }, 25000);
            dc.onopen = function () {
              if (dl.pc !== pc) return; ok = true; clearTimeout(give); dl.open = true; dl.tries = 0; root.__ergsLink = 'direct'; clearTimeout(rcTimer); rcTimer = 0; h.onStatus('connected');
              unlisten(); ref.child('sig/' + pid).remove().catch(function () {});
              if (outQ.length) { const b = outQ.splice(0, outQ.length); dsendOut(b); }
              try { dc.send(JSON.stringify({ m: { t: 'ping' } })); } catch (e) { /* ignore */ }
            };
            dc.onclose = function () { if (dl.pc === pc) directOff(true); };
            dc.onmessage = function (e) { dl.lastAt = Date.now(); try { const v = JSON.parse(e.data); if (v && ((v.phase && v.me) || v.phase === 'kicked' || v.phase === 'rejected')) h.onMsg(v); } catch (x) { /* ignore */ } };
            pc.onconnectionstatechange = function () { if ((pc.connectionState === 'failed' || pc.connectionState === 'disconnected') && dl.pc === pc) { clearTimeout(give); setTimeout(function () { if (dl.pc === pc && pc.connectionState !== 'connected') directOff(true); }, pc.connectionState === 'failed' ? 0 : 4000); } };
            pc.createOffer().then(function (o) { return pc.setLocalDescription(o); }).then(function () { return Direct.gathered(pc, 3000); })
              .then(function () { if (dl.pc !== pc) return; return ref.child('sig/' + pid + '/o').set({ n: n, sdp: pc.localDescription.sdp }); })
              .then(function () {
                // wait for the big screen's answer (it checks for new offers about once a second)
                return new Promise(function (res, rej) {
                  const t0 = Date.now();
                  (function look() {
                    if (dl.pc !== pc) { rej(new Error('gone')); return; }
                    ref.child('sig/' + pid + '/a').once('value').then(function (sn) {
                      const a = sn.val();
                      if (a && a.n === n && typeof a.sdp === 'string') res(a.sdp);
                      else if (Date.now() - t0 > 20000) rej(new Error('no answer'));
                      else setTimeout(look, 1000);
                    }, function () { if (Date.now() - t0 > 20000) rej(new Error('no answer')); else setTimeout(look, 1500); });
                  })();
                });
              })
              .then(function (sdp) { if (dl.pc === pc) return pc.setRemoteDescription({ type: 'answer', sdp: sdp }); })
              .catch(function () { if (dl.pc === pc && !ok) { clearTimeout(give); directOff(true); } });
          }
          function dsendOut(b) { try { if (!dl.dc || dl.dc.readyState !== 'open') throw new Error('closed'); dl.dc.send(JSON.stringify(b.length === 1 ? { m: b[0] } : { b: b })); return true; } catch (e) { Array.prototype.unshift.apply(outQ, b); directOff(true); return false; } }
          root.__ergsLink = 'requests';
          root.__ergsDirectKill = function () { if (dl.pc) directOff(true); };   // test hook: simulate the link dropping
          setTimeout(tryDirect, 1500);
          return {
            // Messages to the teacher are bundled: one send in flight, at most ~3 a second. Taps/cheers are added together and
            // only the latest score is kept, so a phone mashing a tapping game can't clog its own (slow, C2k) connection.
            // On the direct link they go straight away.
            send: function (m) {
              if (dl.open && !outQ.length) { dsendOut([m]); return; }
              const last = outQ[outQ.length - 1];
              if (last && last.t === m.t && (m.t === 'tap' || m.t === 'hype' || m.t === 'duel')) { last.n = (last.n || 0) + (m.n || 0); if (m.red) last.red = (last.red || 0) + m.red; }
              else if (last && last.t === 'score' && m.t === 'score') outQ[outQ.length - 1] = m;
              else outQ.push(m);
              pumpOut();
            },
            close: function () { dl.closed = true; clearTimeout(dl.timer); try { if (dl.pc) dl.pc.close(); } catch (e) { /* ignore */ } dl.pc = null; dl.open = false; unlisten(); ref.child('meta').off('value', onMeta); },
          };
        });
      });
    },
  };

  const impl = { local: Local, peer: PeerNet, firebase: FireNet };
  const Net = {
    mode: mode,
    host: function (code, h) { return impl[mode()].host(code, h); },
    check: check,
    join: function (code, pid, h) { return impl[mode()].join(code, pid, h); },
  };
  root.Net = Net;
})(window);
