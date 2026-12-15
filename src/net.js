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

  // ---------------- FIREBASE ----------------
  const FireNet = {
    longPoll: function () { try { return Date.now() - (+localStorage.getItem('ergs.longpoll') || 0) < 7 * 86400000; } catch (e) { return false; } },
    ensure: function () {
      if (root.firebase && root.firebase.database) return Promise.resolve();
      // On a device where the live (WebSocket) connection has hung before, hide WebSocket from Firebase while its code
      // loads: it then uses long-polling only, which works on C2k. (The compat SDK has no forceLongPolling switch.)
      const hide = FireNet.longPoll(), W = root.WebSocket, MW = root.MozWebSocket;
      return loadScript(FB_APP).then(function () {
        if (hide) { try { root.WebSocket = undefined; root.MozWebSocket = undefined; } catch (e) { /* ignore */ } }
        return loadScript(FB_DB);
      }).then(function (v) { if (hide) { root.WebSocket = W; root.MozWebSocket = MW; } return v; },
               function (e) { if (hide) { root.WebSocket = W; root.MozWebSocket = MW; } throw e; });
    },
    db: function () {
      const fb = root.firebase;
      if (!fb.apps.length) fb.initializeApp(root.ERGS_FIREBASE_CONFIG);
      return fb.database();
    },
    // Connect, and never hang: Firebase tries a live WebSocket first, but C2k's filter sometimes leaves that hanging
    // instead of refusing it. So: give it 5 s, then switch to long-polling (which works on C2k) and remember that on this
    // device for a week; if there's still no connection after 20 s, fail with a clear message instead of waiting forever.
    connect: function () {
      const lp = FireNet.longPoll();
      return FireNet.ensure().then(function () {
        const db = FireNet.db();
        function up(ms) {
          return new Promise(function (res) {
            const r = db.ref('.info/connected'); let done = false;
            const fin = function (ok) { if (done) return; done = true; clearTimeout(t); try { r.off('value', cb); } catch (e) { /* ignore */ } res(ok); };
            const cb = function (s) { if (s.val()) fin(true); };
            const t = setTimeout(function () { fin(false); }, ms);
            r.on('value', cb);
          });
        }
        const FAIL = 'NET_BLOCKED: couldn\'t reach the game database (Firebase) within 20 seconds. The school network may be slow or blocking it right now — press the button to try again.';
        return up(lp ? 20000 : 5000).then(function (ok) {
          if (ok) return db;
          if (lp) throw new Error(FAIL);
          // Remember for next time on this device, and tell Firebase its WebSocket failed here (its own flag), then
          // reconnect: it starts with long-polling instead.
          try { localStorage.setItem('ergs.longpoll', String(Date.now())); localStorage.setItem('firebase:previous_websocket_failure', 'true'); } catch (e) { /* ignore */ }
          try { db.goOffline(); db.goOnline(); } catch (e) { /* ignore */ }
          return up(15000).then(function (ok2) { if (ok2) return db; throw new Error(FAIL); });
        });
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
          return {
            isUp: function () { return wasUp || Date.now() - downAt < 10000; },
            publish: function (common) { pubVals = enc(common); if (!want.pub) fresh.pub = true; want.pub = pubVals; pump(); },
            send: function (pid, m) {
              if (!/^[A-Za-z0-9_-]{4,40}$/.test(pid)) return;
              const all = enc(m), mine = {};
              Object.keys(all).forEach(function (k) { if (all[k] !== pubVals[k]) mine[k] = all[k]; });
              const node = 'o/' + pid; if (!want[node]) fresh[node] = true;
              want[node] = mine; pump();
            },
            close: function () { clearInterval(sweep); ref.child('in').off(); ref.remove(); },
          };
        });
      });
    },
    join: function (code, pid, h) {
      return FireNet.connect().then(function (db) {
        const ref = db.ref('ergsxmas/' + code);
        return ref.child('meta').once('value').then(function (s) {
          if (!s.exists()) { h.onStatus('notfound'); return { send: function () {}, close: function () {} }; }
          db.ref('.info/connected').on('value', function (c) { h.onStatus(c.val() ? 'connected' : 'reconnecting'); });
          const outQ = []; let outBusy = false, outAt = 0, outTimer = 0;
          function pumpOut() {
            if (outBusy || !outQ.length) return;
            const wait = 300 - (Date.now() - outAt); if (wait > 0) { if (!outTimer) outTimer = setTimeout(function () { outTimer = 0; pumpOut(); }, wait); return; }
            const b = outQ.splice(0, outQ.length); outBusy = true; outAt = Date.now();
            let settled = false; const done = function () { if (settled) return; settled = true; clearTimeout(dog); outBusy = false; pumpOut(); };
            const dog = setTimeout(done, 8000);
            try { ref.child('in').push({ j: JSON.stringify(b.length === 1 ? { pid: pid, m: b[0] } : { pid: pid, b: b }) }).then(done, done); } catch (e) { done(); }
          }
          // a pupil's view = shared 'pub' + their own 'o/<pid>' (only what differs); values are JSON strings per key
          let pubV = null, myV = null; const cache = {};
          function dec(raw) { const r = {}; if (raw) Object.keys(raw).forEach(function (k) { const j = raw[k]; if (typeof j !== 'string') return; if (cache[k] && cache[k].j === j) r[k] = cache[k].v; else { try { const v = JSON.parse(j); cache[k] = { j: j, v: v }; r[k] = v; } catch (e) { /* ignore */ } } }); return r; }
          let due = 0; function emit() { if (due) return; due = setTimeout(function () { due = 0; if (myV && ((pubV && pubV.phase && myV.me) || myV.phase === 'kicked' || myV.phase === 'rejected')) h.onMsg(Object.assign({}, pubV || {}, myV)); }, 0); } // shared + personal arriving together = one redraw
          ref.child('pub').on('value', function (o) { pubV = o.exists() ? dec(o.val()) : null; emit(); });
          ref.child('o/' + pid).on('value', function (o) { myV = o.exists() ? dec(o.val()) : null; emit(); });
          // the teacher closed this room (New game): tell the pupil instead of leaving them on the old screen
          const onMeta = function (m) { if (!m.exists()) h.onStatus('closed'); };
          ref.child('meta').on('value', onMeta);
          return {
            // Messages to the teacher are bundled: one send in flight, at most ~3 a second. Taps/cheers are added together and
            // only the latest score is kept, so a phone mashing a tapping game can't clog its own (slow, C2k) connection.
            send: function (m) {
              const last = outQ[outQ.length - 1];
              if (last && last.t === m.t && (m.t === 'tap' || m.t === 'hype' || m.t === 'duel')) { last.n = (last.n || 0) + (m.n || 0); if (m.red) last.red = (last.red || 0) + m.red; }
              else if (last && last.t === 'score' && m.t === 'score') outQ[outQ.length - 1] = m;
              else outQ.push(m);
              pumpOut();
            },
            close: function () { ref.child('o/' + pid).off(); ref.child('pub').off(); ref.child('meta').off('value', onMeta); },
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
