/* ===== APP: home, pupil device and teacher big screen ===== */
(function () {
  'use strict';
  const C = window.Content, E = window.Engine, Net = window.Net;
  const app = document.getElementById('app');
  const SCHOOL = window.ERGS_SCHOOL_NAME || 'Enniskillen Royal Grammar School';
  const YEAR = new Date().getFullYear();
  const SHAPES = ['▲', '◆', '●', '■'];
  const KEYS = ['A', 'B', 'C', 'D'];
  let CREST = '<div class="crest" aria-hidden="true"><svg viewBox="0 0 64 72"><defs><linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9a3"/><stop offset=".5" stop-color="#f5c542"/><stop offset="1" stop-color="#b8860b"/></linearGradient></defs>' +
    '<path d="M32 2 60 10v24c0 18-13 30-28 36C17 64 4 52 4 34V10z" fill="url(#cg)"/><path d="M32 7.5 55 14v20c0 15-10.6 25-23 30.5C19.6 59 9 49 9 34V14z" fill="#0e1f4d"/>' +
    '<g stroke="#fff" stroke-width="2.6" stroke-linecap="round" fill="none"><path d="M32 16v26M20.7 22.5l22.6 13M20.7 35.5l22.6-13"/><path d="M28.5 18.5 32 22l3.5-3.5M28.5 39.5 32 36l3.5 3.5M21 27.5l4.8 1.3-1.3 4.8M43 27.5l-4.8 1.3 1.3 4.8" stroke-width="2"/></g>' +
    '<text x="32" y="56.5" text-anchor="middle" font-family="ERGS Display, Arial Black, sans-serif" font-weight="900" font-size="10.5" letter-spacing=".5" fill="#f5c542">ERGS</text></svg></div>';

  // ---------- school branding: real crest + colours ----------
  // The teacher can upload the real crest in set-up. It is kept on this computer only
  // (localStorage) and shown on the teacher's screens; pupils' phones keep the light SVG crest.
  const CREST_SVG = CREST;
  function crestData() { try { const d = localStorage.getItem('ergs.crest'); return d && /^data:image\/(png|jpeg|webp);base64,/.test(d) ? d : ''; } catch (e) { return ''; } }
  function useCrest(d) {
    CREST = d ? '<div class="crest real" aria-hidden="true"><img src="' + d + '" alt=""></div>' : CREST_SVG;
    Array.prototype.forEach.call(document.querySelectorAll('.crest'), function (c) { c.outerHTML = CREST; });
  }
  function hostCrest() { const d = crestData(); if (d) useCrest(d); }
  function crestFromFile(file, done) {
    if (!file || !/^image\//.test(file.type)) return done('Please choose an image file (PNG or JPG).');
    const fr = new FileReader();
    fr.onerror = function () { done('Could not read that file.'); };
    fr.onload = function () {
      const img = new Image();
      img.onerror = function () { done('That image could not be opened.'); };
      img.onload = function () {
        const k = Math.min(1, 160 / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        const d = c.toDataURL('image/png');
        try { localStorage.setItem('ergs.crest', d); } catch (e) { return done('Could not save the crest on this computer.'); }
        useCrest(d); done(null);
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  }
  function hexToRgb(h) { const m = /^#?([0-9a-f]{6})$/i.exec(h || ''); if (!m) return null; const n = parseInt(m[1], 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function mixHex(h, t, k) { const a = hexToRgb(h), b = hexToRgb(t); if (!a || !b) return h; return '#' + a.map(function (v, i) { return Math.round(v + (b[i] - v) * k).toString(16).padStart(2, '0'); }).join(''); }
  let themeKey = '';
  function applyTheme(c) {
    c = c || {};
    const accent = hexToRgb(c.accent) ? c.accent : '#f5c542', base = hexToRgb(c.base) ? c.base : '#0b1838';
    const key = accent + base; if (key === themeKey) return; themeKey = key;
    const r = document.documentElement.style;
    r.setProperty('--gold', accent); r.setProperty('--gold-l', mixHex(accent, '#ffffff', 0.45)); r.setProperty('--gold-d', mixHex(accent, '#000000', 0.3));
    r.setProperty('--night', mixHex(base, '#000000', 0.3)); r.setProperty('--night2', base); r.setProperty('--night3', mixHex(base, '#ffffff', 0.08));
    r.setProperty('--sky', base);
  }

  // ---------- utils ----------
  function $(s, el) { return (el || document).querySelector(s); }
  function $all(s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); }
  function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function load(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full or blocked */ } }
  function rid(n) { const a = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; const r = new Uint32Array(n); (window.crypto || window.msCrypto).getRandomValues(r); for (let i = 0; i < n; i++) s += a[r[i] % a.length]; return s; }
  function fmtTime(ms) { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  function fmtNum(n) { return Math.round(n).toLocaleString('en-GB'); }
  function nowMs() { return performance.now(); }
  function announce(text, assertive) { const el = document.getElementById(assertive ? 'liveA' : 'live'); if (!el) return; el.textContent = ''; setTimeout(function () { el.textContent = text; }, 30); }
  function teamDef(id) {
    let list = null;
    if (typeof H !== 'undefined' && H && H.game) list = H.game.teams;
    else if (typeof PL !== 'undefined' && PL && PL.view && PL.view.teams) list = PL.view.teams;
    const t = list && list.find(function (x) { return x.id === id; });
    return t || E.TEAM_DEFS[id] || E.TEAM_DEFS[0];
  }
  function charOf(id) { return C.character(id); }
  function charPicker(cur) {
    return '<div class="charpick" role="radiogroup" aria-label="Choose your character">' + C.CHARACTERS.map(function (c) {
      return '<button type="button" role="radio" class="char" data-c="' + c.id + '" aria-checked="' + (c.id === cur) + '" aria-label="' + esc(c.name + ': ' + c.perk + ', ' + c.desc) + '"><span class="ce" aria-hidden="true">' + c.emoji + '</span><span class="cn">' + esc(c.name.split(' ')[0]) + '</span><span class="cp">' + esc(c.perk) + '</span></button>';
    }).join('') + '</div><div class="chardesc" id="chardesc" aria-live="polite"></div>';
  }
  function bindCharPicker(root, onPick) {
    function show(id) { const c = charOf(id); const d = $('#chardesc', root); if (d) d.innerHTML = '<b>' + c.emoji + ' ' + esc(c.name) + '</b> — <span class="gold-l">' + esc(c.perk) + ':</span> ' + esc(c.desc); }
    $all('.char', root).forEach(function (b) { b.onclick = function () { $all('.char', root).forEach(function (x) { x.setAttribute('aria-checked', String(x === b)); }); show(b.dataset.c); onPick(b.dataset.c); }; });
    const cur = $('.char[aria-checked=true]', root); if (cur) show(cur.dataset.c);
  }
  function reactBar() {
    if (!PL || !PL.view || PL.view.reactions === false) return '';
    return '<div class="reactbar" role="group" aria-label="Send a reaction to the big screen">' + C.REACTIONS.map(function (e, i) { return '<button type="button" class="react" data-r="' + i + '" aria-label="Send ' + e + '">' + e + '</button>'; }).join('') + '</div>';
  }
  function bindReact(root) {
    $all('.react', root).forEach(function (b) { b.onclick = function () {
      const t = nowMs(); if (PL.lastReact && t - PL.lastReact < 1600) return; PL.lastReact = t;
      PL.net.send({ t: 'react', i: +b.dataset.r }); b.classList.add('sent'); setTimeout(function () { b.classList.remove('sent'); }, 600);
      $all('.react', root).forEach(function (x) { x.disabled = true; }); setTimeout(function () { $all('.react', root).forEach(function (x) { x.disabled = false; }); }, 1600);
    }; });
  }
  function ordinal(n) { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
  const NET_Q = (function () { const m = new URLSearchParams(location.search).get('net'); return m ? '&net=' + encodeURIComponent(m) : ''; })();

  // ---------- preferences (per device) ----------
  const prefs = Object.assign({ ts: 'normal', calm: false, spacing: false, sound: null }, load('ergsxmas-prefs', {}));
  function applyPrefs() {
    document.body.classList.toggle('ts-large', prefs.ts === 'large');
    document.body.classList.toggle('ts-xl', prefs.ts === 'xl');
    document.body.classList.toggle('calm', !!prefs.calm);
    document.body.classList.toggle('spacing', !!prefs.spacing);
    Snow.setEnabled(!prefs.calm && !matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function reducedMotion() { return prefs.calm || matchMedia('(prefers-reduced-motion: reduce)').matches; }

  // ---------- sound (synthesised, no files) ----------
  const Sfx = {
    ctx: null, on: false, musicTimer: null,
    ensure: function () {
      if (!this.ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; try { this.ctx = new AC(); } catch (e) { return null; } }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    },
    tone: function (f, dur, type, vol, when) {
      const ctx = this.ensure(); if (!ctx) return;
      const t = ctx.currentTime + (when || 0);
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.12, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + dur + 0.05);
    },
    bell: function (f, when, vol) { this.tone(f, 0.9, 'sine', vol || 0.09, when); this.tone(f * 2.01, 0.5, 'sine', (vol || 0.09) * 0.35, when); this.tone(f * 3.02, 0.25, 'triangle', (vol || 0.09) * 0.15, when); },
    noise: function (dur, vol) {
      const ctx = this.ensure(); if (!ctx) return;
      const len = Math.floor(ctx.sampleRate * dur), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
      const s = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = vol || 0.2; s.buffer = buf; s.connect(g); g.connect(ctx.destination); s.start();
    },
    play: function (name) {
      if (!this.on) return;
      const b = this.bell.bind(this), t = this.tone.bind(this);
      switch (name) {
        case 'correct': b(784, 0); b(1175, 0.09); break;
        case 'wrong': t(196, 0.25, 'square', 0.05); t(147, 0.3, 'square', 0.05, 0.12); break;
        case 'present': [523, 659, 784, 1047].forEach(function (f, i) { b(f, i * 0.07, 0.08); }); break;
        case 'bad': t(330, 0.2, 'sawtooth', 0.05); t(220, 0.35, 'sawtooth', 0.05, 0.15); break;
        case 'splat': this.noise(0.25, 0.25); break;
        case 'tap': t(880 + Math.random() * 200, 0.05, 'triangle', 0.05); break;
        case 'tick': t(1200, 0.06, 'square', 0.03); break;
        case 'go': b(1047, 0); b(1319, 0.06); b(1568, 0.12); break;
        case 'event': [392, 523, 659, 784, 1047].forEach(function (f, i) { b(f, i * 0.1, 0.1); }); break;
        case 'win': [523, 659, 784, 1047, 784, 1047, 1319].forEach(function (f, i) { b(f, i * 0.14, 0.1); }); break;
        case 'join': b(1319, 0, 0.05); break;
      }
    },
    // Gentle original bell loop for the lobby
    startMusic: function () {
      if (this.musicTimer || !this.ensure()) return;
      const prog = [[262, 330, 392], [220, 262, 330], [175, 220, 262], [196, 247, 294]];
      let bar = 0; const self = this;
      function playBar() {
        if (!self.on) return;
        const ch = prog[bar % prog.length];
        [0, 1, 2, 1, 2, 1, 0, 2].forEach(function (n, i) { self.bell(ch[n] * 2, i * 0.3, 0.035); });
        self.tone(ch[0] / 2, 2.2, 'sine', 0.04, 0);
        bar++;
      }
      playBar(); this.musicTimer = setInterval(playBar, 2400);
    },
    stopMusic: function () { clearInterval(this.musicTimer); this.musicTimer = null; },
  };

  // ---------- snowfall ----------
  const Snow = (function () {
    const cv = document.getElementById('snow'); const ctx = cv.getContext('2d');
    let flakes = [], enabled = true, suspended = false, intensity = 1, raf = null, w = 0, h = 0, kind = 'snow';
    const PAL = { petals: ['#ffc4dc', '#ffe3ef', '#ffffff', '#ffd1e8'], leaves: ['#e8792b', '#c9471f', '#f2b134', '#a65a2a'], spooky: ['#ff8a1f', '#8e4dd6', '#ffb347', '#5a2a8a'] };
    function resize() { w = cv.width = innerWidth; h = cv.height = innerHeight; }
    function make() {
      const f = { x: Math.random() * w, y: Math.random() * h - h, r: 1 + Math.random() * 3, s: 0.3 + Math.random() * 1.2, d: Math.random() * 6.28, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.06 };
      if (kind === 'petals' || kind === 'leaves' || kind === 'spooky') { const pal = PAL[kind]; f.c = pal[Math.floor(Math.random() * pal.length)]; f.r = kind === 'petals' ? 3 + Math.random() * 3 : 4 + Math.random() * 4; f.s = 0.35 + Math.random() * 0.8; f.bat = kind === 'spooky' && Math.random() < 0.08; }
      if (kind === 'sun') { f.y = Math.random() * h; f.r = 1 + Math.random() * 2.5; f.s = -(0.15 + Math.random() * 0.4); }
      return f;
    }
    function frame() {
      ctx.clearRect(0, 0, w, h);
      const per = kind === 'snow' ? 16000 : kind === 'sun' ? 30000 : 26000;
      const target = Math.round(Math.min(220, (w * h) / per) * intensity);
      while (flakes.length < target) flakes.push(make());
      if (flakes.length > target) flakes.length = target;
      const t = performance.now() / 1000;
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i]; f.y += f.s * (intensity > 1.5 ? 2.2 : 1); f.d += 0.01; f.x += Math.sin(f.d) * (kind === 'snow' ? 0.5 : 0.9) + (intensity > 1.5 ? 1.5 : 0); f.rot += f.vr;
        if (f.y > h + 12) { f.y = -12; f.x = Math.random() * w; } if (f.y < -12) { f.y = h + 10; f.x = Math.random() * w; } if (f.x > w + 12) f.x = -12;
        if (kind === 'snow') { ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.28); ctx.fill(); }
        else if (kind === 'sun') { ctx.fillStyle = 'rgba(255,226,140,' + (0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * 2 + f.d * 9))) + ')'; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.28); ctx.fill(); }
        else if (f.bat) { ctx.save(); ctx.translate(f.x, f.y); ctx.scale(1, 0.6 + 0.4 * Math.abs(Math.sin(t * 9 + f.d))); ctx.font = '18px serif'; ctx.textAlign = 'center'; ctx.globalAlpha = 0.85; ctx.fillText('🦇', 0, 0); ctx.restore(); }
        else {
          ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.rot); ctx.fillStyle = f.c; ctx.globalAlpha = 0.85; ctx.beginPath();
          if (kind === 'petals') ctx.ellipse(0, 0, f.r, f.r * 0.6, 0, 0, 6.28);
          else { ctx.moveTo(0, -f.r); ctx.quadraticCurveTo(f.r * 0.9, 0, 0, f.r); ctx.quadraticCurveTo(-f.r * 0.9, 0, 0, -f.r); }
          ctx.fill(); ctx.restore();
        }
      }
      raf = requestAnimationFrame(frame);
    }
    addEventListener('resize', resize); resize();
    return {
      setEnabled: function (on) { enabled = on; if (on && !raf && !suspended) raf = requestAnimationFrame(frame); if (!on && raf) { cancelAnimationFrame(raf); raf = null; ctx.clearRect(0, 0, w, h); } },
      setIntensity: function (v) { intensity = v; },
      setKind: function (k) { if (k !== kind) { kind = k || 'snow'; flakes = []; } },
      // the 3D board draws its own snow, so the full-screen 2D layer pauses while it's showing
      setSuspended: function (on) {
        if (on === suspended) return; suspended = on;
        cv.style.visibility = on ? 'hidden' : '';
        if (on && raf) { cancelAnimationFrame(raf); raf = null; } else if (!on && enabled && !raf) raf = requestAnimationFrame(frame);
      },
    };
  })();

  // ================= SEASONS: wording, colours and particles follow the season =================
  let SEASON = C.setSeason(C.seasonFor());
  const RESKIN = { re: null, map: null, id: null };
  function capWord(x) { return x.charAt(0).toUpperCase() + x.slice(1); }
  function buildReskin(S) {
    // every season (Christmas included): Mr Butler is the villain, Mr Glass the hero, plus Digital Technology wording
    const pairs = [];
    Object.keys(S.names).forEach(function (k) { pairs.push([k, S.names[k]]); });
    const titled = /^(Mr|Mrs|Ms|Miss|Dr) /.test(S.villain[1]), surname = S.villain[1].replace(/^(Mr|Mrs|Ms|Miss|Dr) /, '');
    pairs.push(['Elf shield', 'Firewall'], ['Elf Shield', 'Firewall'], ['Grinched', surname + 'ed'], ['Grinches', titled ? surname + 's' : S.villain[1] + 's'], ['Whack-a-Grinch', 'Whack-a-' + surname]);
    if (titled) pairs.push(['the Grinch King', S.boss], ['The Grinch King', S.boss], ["The Grinch's", S.villain[1] + "'s"], ["the Grinch's", S.villain[1] + "'s"], ['The Grinch', S.villain[1]], ['the Grinch', S.villain[1]]);
    pairs.push(['Grinch King', S.boss], ["Grinch's", S.villain[1] + "'s"], ['Grinch', S.villain[1]], ['😈', S.villain[0]]);
    pairs.push(['Santa Says', S.caller[1] + ' Says'], ['Santa', S.caller[1]], ['🎅', S.caller[0]]);
    const vowel = /^[aeiou]/i;
    if (S.coin[2] !== 'snowflakes') pairs.push(['Snowflakes', capWord(S.coin[2])], ['snowflakes', S.coin[2]], ['Snowflake', capWord(S.coin[1])], ['snowflake', S.coin[1]], ['❄️', S.coin[0]]);
    if (S.id !== 'christmas') {
      pairs.push(['a present', (vowel.test(S.box[1]) ? 'an ' : 'a ') + S.box[1]], ['A present', (vowel.test(S.box[1]) ? 'An ' : 'A ') + S.box[1]],
        ['Presents', capWord(S.box[2])], ['presents', S.box[2]], ['Present', capWord(S.box[1])], ['present', S.box[1]], ['🎁', S.box[0]]);
      pairs.push(['Merry Christmas', 'Happy ' + S.name], ['Christmas', S.name], ['christmas', S.name.toLowerCase()], ['festive', 'seasonal'], ['🎄', S.emoji]);
    }
    const map = {}; pairs.forEach(function (p) { if (!(p[0] in map)) map[p[0]] = p[1]; });
    Object.keys(map).forEach(function (k) { if (/^[A-Za-z].*[a-z]$/.test(k) && !/s$/.test(k) && !((k + 's') in map) && /[a-z]$/.test(map[k])) map[k + 's'] = map[k] + 's'; });
    const keys = Object.keys(map).sort(function (a, b) { return b.length - a.length; });
    const escR = function (k) { return k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); };
    const alpha = keys.filter(function (k) { return /^[A-Za-z]/.test(k); }), sym = keys.filter(function (k) { return !/^[A-Za-z]/.test(k); });
    // no look-behind (older iPads), so the boundary character is captured and put back
    RESKIN.re = new RegExp('(^|[^A-Za-z’\'])(' + alpha.map(escR).join('|') + ')(?![A-Za-z])' + (sym.length ? '|(' + sym.map(escR).join('|') + ')' : ''), 'g');
    RESKIN.map = map;
  }
  function reskinStr(t) {
    if (!RESKIN.re || !t) return t;
    return t.replace(RESKIN.re, function (m, pre, word, symb) { return word ? pre + RESKIN.map[word] : RESKIN.map[symb]; });
  }
  const SKIP_TAGS = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, INPUT: 1, CANVAS: 1 };
  function reskinNode(n) {
    if (!RESKIN.re || !n) return;
    if (n.nodeType === 3) { const pe = n.parentNode; if (pe && (SKIP_TAGS[pe.nodeName] || (pe.closest && pe.closest('[data-noreskin]')))) return; const v = n.nodeValue, r = reskinStr(v); if (r !== v) n.nodeValue = r; return; }
    if (n.nodeType !== 1 || SKIP_TAGS[n.nodeName] || n.hasAttribute('data-noreskin')) return;
    ['aria-label', 'title', 'placeholder'].forEach(function (a) { const v = n.getAttribute(a); if (v) { const r = reskinStr(v); if (r !== v) n.setAttribute(a, r); } });
    for (let c = n.firstChild; c; c = c.nextSibling) reskinNode(c);
  }
  new MutationObserver(function (muts) {
    if (!RESKIN.re) return;
    for (let i = 0; i < muts.length; i++) { const m = muts[i]; if (m.type === 'characterData') reskinNode(m.target); else for (let k = 0; k < m.addedNodes.length; k++) reskinNode(m.addedNodes[k]); }
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
  setInterval(function () { if (RESKIN.re) { const t = reskinStr(document.title); if (t !== document.title) document.title = t; } }, 1000);
  function useSeason(id) {
    const S = C.setSeason(id);
    if (RESKIN.id === S.id) return S;
    SEASON = S; RESKIN.id = S.id; buildReskin(S);
    document.documentElement.setAttribute('data-season', S.id);
    Snow.setKind(S.particles);
    reskinNode(document.body); document.title = reskinStr(document.title);
    return S;
  }
  // a teacher's own colours win; otherwise the season's palette is used
  function themeFor(colors, seasonId) {
    const def = C.SEASONS.christmas.colors, S = C.SEASONS[seasonId] || SEASON;
    if (!colors || ((colors.accent || '').toLowerCase() === def.accent && (colors.base || '').toLowerCase() === def.base)) return S.colors;
    return colors;
  }
  function seasonTitleHtml(goldStyle) { return esc(SEASON.title[0]) + ' <span ' + (goldStyle || 'class="gold"') + '>' + esc(SEASON.title[1]) + '</span>'; }
  useSeason(SEASON.id);
  applyTheme(SEASON.colors);

  function confetti() {
    if (reducedMotion()) return;
    const cv = document.createElement('canvas'); cv.className = 'confetti'; document.body.appendChild(cv);
    const ctx = cv.getContext('2d'); cv.width = innerWidth; cv.height = innerHeight;
    const cols = ['#f5c542', '#e0313f', '#1f9d55', '#2f80ed', '#ffffff'];
    const ps = []; for (let i = 0; i < 180; i++) ps.push({ x: Math.random() * cv.width, y: -20 - Math.random() * cv.height, vx: -1 + Math.random() * 2, vy: 2 + Math.random() * 4, r: Math.random() * 6.28, c: cols[i % cols.length], s: 6 + Math.random() * 8 });
    const start = nowMs();
    (function f() {
      ctx.clearRect(0, 0, cv.width, cv.height);
      ps.forEach(function (p) { p.x += p.vx; p.y += p.vy; p.r += 0.1; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore(); });
      if (nowMs() - start < 5000) requestAnimationFrame(f); else cv.remove();
    })();
  }

  // ---------- QR ----------
  function qrSvg(text) {
    try {
      const QR = window.QRCodeLib;
      const q = new QR.QRCode(-1, QR.QRErrorCorrectLevel.M);
      q.addData(text); q.make();
      const n = q.getModuleCount(); let d = '';
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += 'M' + c + ' ' + r + 'h1v1h-1z';
      return '<svg viewBox="-2 -2 ' + (n + 4) + ' ' + (n + 4) + '" role="img" aria-label="QR code to join the game" shape-rendering="crispEdges"><rect x="-2" y="-2" width="' + (n + 4) + '" height="' + (n + 4) + '" fill="#fff"/><path d="' + d + '" fill="#0a1530"/></svg>';
    } catch (e) { return ''; }
  }

  // ---------- settings drawer (accessibility) ----------
  function openPrefs() {
    const d = document.createElement('div'); d.className = 'drawer'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'Accessibility and sound settings');
    function seg(name, opts, cur) { return '<div class="seg" role="group" aria-label="' + name + '">' + opts.map(function (o) { return '<button type="button" data-v="' + o[0] + '" aria-pressed="' + (cur === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div>'; }
    d.innerHTML = '<div class="card" style="display:grid;gap:14px"><h2>Settings</h2>' +
      '<div class="field"><span>Text size</span><div id="pf-ts">' + seg('Text size', [['normal', 'Normal'], ['large', 'Large'], ['xl', 'Extra large']], prefs.ts) + '</div></div>' +
      '<label class="check"><input type="checkbox" id="pf-calm"' + (prefs.calm ? ' checked' : '') + '> <span><b>Calm mode</b> — no snow or animations, no reflex games, more time on memory games</span></label>' +
      '<label class="check"><input type="checkbox" id="pf-sp"' + (prefs.spacing ? ' checked' : '') + '> <span><b>Easy-read spacing</b> — wider letter and line spacing</span></label>' +
      '<label class="check"><input type="checkbox" id="pf-snd"' + (Sfx.on ? ' checked' : '') + '> <span><b>Sound effects</b></span></label>' +
      (PL ? '<button class="btn" id="pf-fix" type="button">↻ Fix my screen</button><p class="help" style="margin-top:-8px">If your screen looks stuck or wrong, this reconnects you to the game straight away.</p>' : '') +
      '<p class="help">Keyboard: answer with 1–4 or A–D, tap games with Space, pick presents with 1–3.</p>' +
      '<button class="btn gold" id="pf-done" type="button">Done</button></div>';
    document.body.appendChild(d);
    $all('#pf-ts button', d).forEach(function (b) { b.onclick = function () { prefs.ts = b.dataset.v; $all('#pf-ts button', d).forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); applyPrefs(); save('ergsxmas-prefs', prefs); }; });
    $('#pf-calm', d).onchange = function (e) { prefs.calm = e.target.checked; applyPrefs(); save('ergsxmas-prefs', prefs); };
    $('#pf-sp', d).onchange = function (e) { prefs.spacing = e.target.checked; applyPrefs(); save('ergsxmas-prefs', prefs); };
    $('#pf-snd', d).onchange = function (e) { Sfx.on = e.target.checked; prefs.sound = Sfx.on; save('ergsxmas-prefs', prefs); if (Sfx.on) Sfx.play('correct'); };
    function close() { d.remove(); document.removeEventListener('keydown', onKey, true); const g = $('#gear'); if (g) g.focus(); }
    function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } }
    document.addEventListener('keydown', onKey, true);
    $('#pf-done', d).onclick = close;
    if ($('#pf-fix', d)) $('#pf-fix', d).onclick = function () { close(); fixMyScreen(); };
    d.addEventListener('click', function (e) { if (e.target === d) close(); });
    $('#pf-ts button[aria-pressed=true]', d).focus();
  }

  // =====================================================================
  //  HOME
  // =====================================================================
  // ---------- installable app (PWA) ----------
  const Install = { prompt: null };
  function isStandalone() { return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; }
  function isIOS() { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  function isAndroid() { return /android/i.test(navigator.userAgent); }
  function isEdge() { return /edg\//i.test(navigator.userAgent); }
  function canInstall() { return !isStandalone() && !Install.done && 'serviceWorker' in navigator; }
  function installBtnHtml() { return '<button class="btn small" type="button" data-install' + (canInstall() ? '' : ' hidden') + '>📲 Install app</button>'; }
  function refreshInstall() { $all('[data-install]').forEach(function (b) { b.hidden = !canInstall(); }); }
  function bindInstall(root) {
    $all('[data-install]', root).forEach(function (b) {
      b.onclick = function () {
        if (Install.prompt) {
          const p = Install.prompt; Install.prompt = null;
          p.prompt();
          (p.userChoice || Promise.resolve({})).then(function (r) { if (r && r.outcome === 'accepted') { Install.done = true; toastMsg('📲 Installing ERGS Showdown…', 'good'); } refreshInstall(); });
        } else if (isIOS()) {
          alertBox('To install on an iPhone or iPad: tap the Share button (the square with an arrow) in Safari, then choose “Add to Home Screen”.');
        } else if (isAndroid()) {
          alertBox('To install: open your browser menu (⋮) and choose “Install app” or “Add to Home screen”.');
        } else if (isEdge()) {
          alertBox('To install in Edge: click the app icon at the right of the address bar, or open the menu (…) → Apps → “Install this site as an app”.');
        } else {
          alertBox('To install in Chrome: click the install icon at the right of the address bar, or open the menu (⋮) → “Cast, save and share” → “Install page as app…”.');
        }
      };
    });
  }
  function toastMsg(text, kind) { const t = document.createElement('div'); t.className = 'toast ' + (kind || '') + ' floating'; t.setAttribute('role', 'status'); t.textContent = text; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 3500); }
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); Install.prompt = e; refreshInstall(); });
  window.addEventListener('appinstalled', function () { Install.prompt = null; Install.done = true; refreshInstall(); toastMsg('✅ ERGS Showdown is installed — find it with your other apps.', 'good'); });
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1') && !/[?&]nosw\b/.test(location.search)) {
    window.addEventListener('load', function () { try { navigator.serviceWorker.register('sw.js').catch(function () { /* offline cache is optional */ }); } catch (e) { /* blocked by policy: offline cache is optional */ } });
  }
  function renderHome(err) {
    teardownPlayer();
    useSeason(C.seasonFor()); applyTheme(SEASON.colors);
    const params = new URLSearchParams(location.search);
    const code = params.get('code') || '';
    const name = load('ergsxmas-name', '');
    document.title = 'ERGS Showdown';
    app.innerHTML =
      '<main class="home"><div class="home-inner">' +
      '<div class="hero">' + CREST + '' +
      '<div class="kicker" data-noreskin>ERGS SHOWDOWN · ' + esc(SEASON.name.toUpperCase()) + ' EDITION</div>' +
      '<h1 class="title-big">' + seasonTitleHtml() + '</h1>' +
      '<div class="muted" style="font-weight:700">' + esc(SCHOOL) + ' · ' + YEAR + '</div><div class="muted" style="font-size:.9em;margin-top:2px">A Digital Technology Department production. Mr Butler has been warned.</div></div>' +
      '<form class="card" id="joinForm" style="display:grid;gap:14px" autocomplete="off">' +
      '<h2 style="font-size:1.4em">Join a game</h2>' +
      (err ? '<div class="toast bad" role="alert">' + esc(err) + '</div>' : '') +
      '<label class="field"><span>Game code</span><input class="code-input" id="code" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="6" placeholder="000000" value="' + esc(code) + '" aria-describedby="codehelp" required></label>' +
      '<div id="codehelp" class="help">The 6-digit code is on the big screen.</div>' +
      '<div class="field"><span>Choose your character</span>' + charPicker(load('ergsxmas-char', C.CHARACTERS[Math.floor(Math.random() * C.CHARACTERS.length)].id)) + '</div>' +
      '<label class="field"><span>Your first name</span><input id="name" type="text" maxlength="16" value="' + esc(name) + '" placeholder="e.g. Aoife" required></label>' +
      '<button class="btn gold big" type="submit">Let\'s go! 🛷</button></form>' +
      '<div class="row" style="justify-content:center"><button class="btn" id="hostBtn" type="button">🎓 I\'m the teacher — host a game</button>' +
      installBtnHtml() + '<button class="iconbtn" id="gear" type="button" aria-label="Accessibility and sound settings">⚙️</button></div>' +
      '<p class="footer-note">Works on phones, tablets, Chromebooks and PCs. Use your first name only — your teacher can see and change names.</p>' +
      '</div></main>';
    $('#gear').onclick = openPrefs;
    bindInstall(app);
    $('#hostBtn').onclick = function () { history.replaceState(null, '', location.pathname + '?host' + NET_Q); renderSetup(); };
    bindCharPicker(app, function (id) { save('ergsxmas-char', id); });
    const pre = $('.char[aria-checked=true]'); if (pre) save('ergsxmas-char', pre.dataset.c);
    $('#joinForm').onsubmit = function (e) {
      e.preventDefault();
      const c = $('#code').value.replace(/\D/g, '');
      const n = $('#name').value.trim();
      if (c.length !== 6) { $('#code').focus(); $('#code').classList.add('shake'); setTimeout(function () { $('#code').classList.remove('shake'); }, 500); announce('Please enter the 6-digit code', true); return; }
      if (!n) { $('#name').focus(); announce('Please enter your name', true); return; }
      save('ergsxmas-name', n);
      Sfx.ensure();
      joinGame(c, n);
    };
    setTimeout(function () { (code ? $('#name') : $('#code')).focus(); }, 50);
  }

  // =====================================================================
  //  PLAYER
  // =====================================================================
  let PL = null;
  function teardownPlayer() {
    if (!PL) return;
    clearInterval(PL.timer); clearInterval(PL.ping); clearTimeout(PL.notFoundTimer);
    try { PL.net && PL.net.close(); } catch (e) { /* ignore */ }
    if (PL.wake) { try { PL.wake.release(); } catch (e) { /* ignore */ } }
    PL = null;
  }

  function joinGame(code, name) {
    teardownPlayer();
    const as = new URLSearchParams(location.search).get('as');
    const pidKey = 'ergsxmas-pid-' + code + (as ? '-' + as : '');
    let pid = load(pidKey, null);
    if (!pid) { pid = rid(14); save(pidKey, pid); }
    if (Sfx.on === false && prefs.sound === true) Sfx.on = true;
    PL = { code: code, name: name, pid: pid, view: null, status: 'connecting', mode: '', chSeq: 0, challenge: null, seenReveal: -1, lastToast: -1, awaiting: 0, lp: null, lpSeq: 0, picked: null, raidSent: false, taps: 0, tapsSent: 0, hypeTaps: 0, hypeSent: 0, duelTaps: 0, duelSent: 0, lastSolvedSent: 0, lastStash: null, revealShownAt: 0, red: 0, redSent: 0 };
    history.replaceState(null, '', location.pathname + '?code=' + code + NET_Q + (as ? '&as=' + encodeURIComponent(as) : ''));
    renderPlayerShell();
    const me = PL;
    Net.join(code, pid, {
      onMsg: function (v) { if (PL === me) onView(v); },
      onStatus: function (s) { if (PL === me) onStatus(s); },
    }).then(function (net) {
      if (PL !== me) { net.close(); return; }
      PL.net = net;
      net.send({ t: 'hello', name: name, char: load('ergsxmas-char', null) });
      PL.ping = setInterval(function () { if (PL && PL.net) PL.net.send({ t: 'ping' }); }, 5000);
      // On Firebase the room is known to exist (checked before this point; if it closes the phone is told), so never give
      // up on a slow link — just keep saying hello until the big screen answers. On a direct link, give up after 15 s.
      if (Net.mode() !== 'firebase') PL.notFoundTimer = setTimeout(function () { if (PL === me && !PL.view) onStatus('notfound'); }, 15000);
      (function hello(n) { setTimeout(function () { if (PL === me && !PL.view) { PL.net.send({ t: 'hello', name: name, char: load('ergsxmas-char', null) }); if (Net.mode() === 'firebase' || n < 6) hello(n + 1); } }, n < 4 ? 2000 : 3000); })(0);
    }).catch(function (e) { if (PL === me) { teardownPlayer(); renderHome(String((e && e.message) || 'Could not connect.').replace(/^NET_BLOCKED: (.)/, function (m0, c) { return c.toUpperCase(); })); } });
    PL.timer = setInterval(playerTick, 200);
    try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(function (w) { if (PL === me) PL.wake = w; }).catch(function () {}); } catch (e) { /* ignore */ }
  }

  function onStatus(s) {
    const prevStatus = PL.status;
    PL.status = s;
    if (s === 'connected' && prevStatus !== 'connected' && PL.net) PL.net.send({ t: 'hello', name: PL.name }); // re-register straight after a reconnect
    if (s === 'notfound' && !PL.view) { const c = PL.code; teardownPlayer(); renderHome('No game found with code ' + c + '. Check the code on the big screen.'); return; }
    if (s === 'closed') { const c = PL.code; teardownPlayer(); renderHome('Game ' + c + ' has finished. Enter the new code from the big screen to join the next game.'); return; }
    if (s.indexOf('error:') === 0) { teardownPlayer(); renderHome(s.slice(6)); return; }
    const bar = $('#connbar');
    if (bar) { bar.classList.toggle('hide', s === 'connected' || !PL.view); bar.textContent = s === 'reconnecting' ? 'Reconnecting… keep this page open' : 'Connecting…'; }
  }

  function renderPlayerShell() {
    app.innerHTML =
      '<div class="conn hide" id="connbar" role="status"></div>' +
      '<div class="toasts" id="toasts" aria-hidden="true"></div>' +
      '<div class="pshell"><header class="phead" id="phead"></header><main class="pmain" id="pmain" tabindex="-1"><div class="waiting">' + CREST + '<h2>Connecting to game ' + esc(PL.code) + '…</h2><p class="muted">Hang on a tick.</p></div></main></div>';
  }

  function onView(v) {
    if (!PL) return;
    const first = !PL.view;
    // Rejoined (refresh, reconnect, Fix my screen…) while a team game is already being played? Sit that one out and come
    // straight back for the next part of the game: no half-played game, and the score earned before is kept.
    if (first && v.event && v.event.info && v.event.info.live && (v.event.phase === 'live' || v.event.phase === 'result')) PL.sitOut = v.event.type + ':' + v.event.startedAt;
    const prev = PL.view;
    if (v && v.event && v.eventMine) v.event = Object.assign({}, v.event, v.eventMine); // shared event + this pupil's own taps
    PL.view = v;
    if (v.season) useSeason(v.season);
    applyTheme(themeFor(v.theme, v.season || SEASON.id));
    const t = nowMs();
    PL.recvAt = t; healMark(v);
    if (v.resync !== undefined) { if (PL.resyncSeen === undefined) PL.resyncSeen = v.resync; else if (v.resync !== PL.resyncSeen) { PL.resyncSeen = v.resync; setTimeout(function () { recoverScreen(); fixMyScreen(); }, Math.random() * 3000); return; } }
    if (first) {
      PL.seenReveal = v.reveal ? v.reveal.id : -1;
      PL.lastToast = (v.toasts || []).reduce(function (m, x) { return Math.max(m, x.id); }, -1);
      onStatus('connected');
      announce('Joined! You are on team ' + (v.me ? teamDef(v.me.team).name : ''));
    }
    PL.endsLocal = t + (v.remaining || 0);
    PL.countLocal = t + (v.countdown || 0);
    if (v.event) {
      const k = v.event.type + v.event.startedAt + v.event.phase;
      if (PL.evKey !== k) { PL.evKey = k; PL.evEndsLocal = t + v.event.left; if (v.event.phase === 'live') { PL.gs = null; PL.taps = 0; PL.tapsSent = 0; PL.red = 0; PL.redSent = 0; PL.liveStart = t - (v.event.since || 0); PL.goAt = v.event.goIn !== undefined ? t + v.event.goIn : 0; PL.grabbed = false; PL.early = false; } }
    }
    // toasts
    (v.toasts || []).forEach(function (x) { if (x.id > PL.lastToast) { PL.lastToast = x.id; showToast(x.text, x.kind); } });
    if (v.pending && PL.awaiting) PL.awaiting = 0;
    if (!first && v.reveal && v.reveal.id > PL.seenReveal) {
      if (PL.lp && PL.lp.picked !== null) PL.lp = null;                 // still on "Opening…": show the full reveal
      else if (PL.lp || (PL.mode || '').indexOf('challenge:') === 0) { // already on to the next question: don't interrupt it
        PL.seenReveal = v.reveal.id; prizeNote(v.reveal);
      }
    }
    if (v.card && prev && (!prev.card || prev.card.id !== v.card.id || prev.round !== v.round)) cardPop(v.card);
    if (prev && v.mode === 'party' && prev.stage !== v.stage) { PL.challenge = null; PL.awaiting = 0; if (v.stage === 'earn') announce('Round ' + v.round + ': earn snowflakes!', true); }
    if (v.turn && v.turn.sub === 'roll' && v.turn.captain === PL.pid && !(prev && prev.turn && prev.turn.sub === 'roll' && prev.turn.idx === v.turn.idx && prev.round === v.round)) { Sfx.play('event'); announce('You are the captain. Roll the dice!', true); if (navigator.vibrate) try { navigator.vibrate([80, 60, 80]); } catch (e) { /* ignore */ } }
    if (prev && prev.phase !== v.phase) { if (v.phase === 'play') Sfx.play('go'); if (v.phase === 'ended') { Sfx.play('win'); confetti(); } if (v.phase === 'lobby') { PL.challenge = null; PL.seenReveal = v.reveal ? v.reveal.id : PL.seenReveal; } }
    if (prev && prev.event && v.event && prev.event.phase !== v.event.phase && v.event.phase === 'intro') Sfx.play('event');
    if (prev && !prev.event && v.event) { Sfx.play('event'); announce(v.event.info.name + ' ' + v.event.info.blurb, true); }
    pRender();
  }

  function showToast(text, kind) {
    const box = $('#toasts'); if (!box) return;
    const d = document.createElement('div'); d.className = 'toast ' + (kind || ''); d.textContent = text; box.appendChild(d);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(function () { d.remove(); }, 4200);
    announce(text);
    if (kind === 'bad') { Sfx.play('splat'); const m = $('#pmain'); if (m && !reducedMotion()) { m.classList.add('shake'); setTimeout(function () { m.classList.remove('shake'); }, 450); } }
    else if (kind === 'good') Sfx.play('present');
  }

  function pMode() {
    const v = PL.view;
    if (!v) return 'connecting';
    if (v.phase === 'kicked') return 'kicked';
    if (v.phase === 'rejected') return 'rejected';
    if (v.phase === 'lobby') return 'lobby';
    if (v.phase === 'countdown') return 'countdown';
    if (v.phase === 'ended') return 'results';
    if (v.paused) return 'paused';
    if (v.event && PL.sitOut === v.event.type + ':' + v.event.startedAt) return 'sitout:' + PL.sitOut;
    if (v.event && v.event.info && v.event.info.live) return 'event:' + v.event.type + ':' + v.event.phase + ':' + v.event.startedAt + (v.event.type === 'bauble' && v.event.phase === 'live' ? ':' + v.event.holder : '');
    if (v.mode === 'series') return 'series:' + (v.series ? v.series.game + ':' + v.series.stage : '');
    if (v.mode === 'party' && v.stage === 'board' && v.turn && v.turn.sub === 'roll' && v.turn.captain === PL.pid) return 'roll:' + v.round + ':' + v.turn.idx;
    if (v.mode === 'party' && v.stage === 'board' && v.turn && v.turn.hs && (v.turn.sub === 'roll' || v.turn.sub === 'hype')) return 'hype:' + v.round + ':' + v.turn.idx;
    if (v.mode === 'party' && v.stage === 'board' && v.turn && v.turn.sub === 'duel' && v.turn.duel && (v.turn.duel.a === v.me.team || v.turn.duel.b === v.me.team)) return 'duel:' + v.round + ':' + v.turn.idx;
    if (v.reveal && v.reveal.id > PL.seenReveal) return 'reveal:' + v.reveal.id;
    if (PL.lp && v.phase === 'play') return 'lpresent:' + PL.lp.id + ':' + (PL.lp.picked === null ? 'pick' : 'opening');
    if (v.pending && v.pending.kind === 'present') return 'present:' + v.pending.id + ':' + (PL.picked && PL.picked.id === v.pending.id ? 'opening' : 'pick');
    if (v.pending && v.pending.kind === 'raid') return 'raid:' + v.pending.id + ':' + (PL.raidSent === v.pending.id ? 'sent' : 'pick');
    if (v.mode === 'party' && v.stage !== 'earn') return 'board:' + (v.turn ? v.turn.team + ':' + v.turn.sub + ':' + v.turn.idx : v.stage);
    if (PL.awaiting) return 'waiting';
    if (!PL.challenge) newChallenge();
    return 'challenge:' + PL.chSeq + ':' + (PL.challenge.answered ? 'fb' : (PL.challenge.kind === 'memory' && !PL.challenge.memDone ? 'mem' : 'q'));
  }

  function pRender() {
    if (!PL) return;
    renderHeader();
    const mode = pMode();
    if (mode === PL.mode) { updateLive(); return; }
    const prevBase = (PL.mode || '').split(':')[0];
    PL.mode = mode;
    const base = mode.split(':')[0];
    const main = $('#pmain'); if (!main) return;
    const R = { sitout: rSitOut, series: rSeries, roll: rRoll, hype: rHype, duel: rDuel, board: rBoardWatch, connecting: rConnecting, kicked: rKicked, rejected: rRejected, lobby: rLobby, countdown: rCountdown, results: rResults, paused: rPaused, event: rEvent, reveal: rReveal, present: rPresent, lpresent: rLocalPresent, raid: rRaid, waiting: rWaiting, challenge: rChallenge };
    main.innerHTML = '';
    R[base](main);
    if (prevBase !== base || base === 'challenge') { const f = main.querySelector('[data-autofocus]') || main; try { f.focus({ preventScroll: true }); } catch (e) { f.focus(); } }
    updateLive();
  }

  function renderHeader() {
    const v = PL.view, h = $('#phead'); if (!h || !v || !v.me) { if (h) { h.innerHTML = ''; delete h.dataset.ready; } return; }
    const t = teamDef(v.me.team);
    if (!h.dataset.ready) {
      h.innerHTML = '<span class="teamchip" id="h-team"></span><span class="stash" id="h-stash" aria-live="off"></span><span class="mods" id="h-mods"></span><span class="badge timer" id="h-timer" aria-label="Time left"></span><button class="iconbtn" id="gear" type="button" aria-label="Settings">⚙️</button>';
      h.dataset.ready = '1';
      $('#gear').onclick = openPrefs;
    }
    $('#h-team').style.background = t.color;
    $('#h-team').innerHTML = '<span class="em" aria-hidden="true">' + charOf(v.me.char).emoji + '</span><span class="nm">' + esc(v.me.name) + '</span><span class="sr"> on team ' + t.name + '</span>';
    const st = $('#h-stash');
    st.innerHTML = '❄️ ' + fmtNum(v.me.stash) + '<span class="sr"> snowflakes</span>';
    if (v.mode === 'party') { const myT = (v.teams || []).find(function (x) { return x.id === v.me.team; }); if (myT) st.innerHTML += ' <span class="badge" style="font-size:.5em;vertical-align:middle">⭐ ' + myT.stars + '</span>'; }
    if (PL.lastStash !== null && v.me.stash > PL.lastStash && !reducedMotion()) { st.classList.remove('bump'); void st.offsetWidth; st.classList.add('bump'); }
    PL.lastStash = v.me.stash;
    let mods = '';
    if (v.me.streak >= 2) mods += '<span class="mod" style="background:#ff7a3d;color:#2a0e00">🔥 ' + v.me.streak + ' streak</span>';
    if (v.me.shield) mods += '<span class="mod" style="background:#cfe3ff;color:#0a2a5a">🛡️ Shielded</span>';
    if (v.blizzard) mods += '<span class="mod bliz">🌨️ ×2 Blizzard</span>';
    if (v.golden) mods += '<span class="mod gold">⭐ Golden minute</span>';
    if (v.card) mods += '<span class="mod card" title="' + esc(v.card.desc) + '">' + v.card.emoji + ' ' + esc(v.card.name) + '</span>';
    $('#h-mods').innerHTML = mods;
    $('#h-timer').classList.toggle('hide', v.phase !== 'play');
  }

  function playerTick() {
    if (!PL || !PL.view) return;
    const v = PL.view, t = nowMs();
    const tm = $('#h-timer');
    if (tm && v.phase === 'play') {
      if (v.mode === 'series' && v.series) tm.textContent = (v.series.emoji || '🏆') + ' ' + Math.min(v.series.games, v.series.game + (v.series.stage === 'gap' ? 1 : 0)) + '/' + v.series.games;
      else if (v.mode === 'party' && (v.stage !== 'earn' || v.event)) tm.textContent = '🎲 ' + v.round + '/' + v.rounds;
      else tm.textContent = (v.mode === 'party' ? 'R' + v.round + ' ⏱ ' : '⏱ ') + fmtTime(v.paused ? v.remaining : PL.endsLocal - t);
    }
    updateLive();
    // challenge timeout
    const c = PL.challenge;
    if (c && !c.answered && PL.mode.indexOf('challenge:') === 0 && c.kind !== 'reflex') {
      const limit = (prefs.calm ? 45000 : 30000) + (c.kind === 'memory' ? 3000 : 0);
      const el = t - c.started;
      const bar = $('#ch-bar'); if (bar) bar.style.width = Math.max(0, 100 - el / limit * 100) + '%';
      if (el > limit) answer(-1);
    }
    if (PL.awaiting && t - PL.awaiting > 4000) { PL.awaiting = 0; newChallenge(); pRender(); }
    if (PL.lp && PL.lp.picked !== null && t - PL.lp.at > 2500) { PL.lp = null; pRender(); }
    // auto-continue reveal
    if (PL.mode.indexOf('reveal:') === 0 && PL.revealShownAt && v.reveal) {
      const r = v.reveal; const dur = r.joke ? 7000 : r.kind === 'raid' ? 1800 : r.kind === 'raidResult' ? 3000 : 3200;
      if (t - PL.revealShownAt > dur) continueReveal();
    }
    // host went quiet (e.g. teacher refreshed): say hello again so we're re-registered
    if (PL.net && PL.recvAt && t - PL.recvAt > 8000 && (!PL.lastHello || t - PL.lastHello > 5000)) { PL.lastHello = t; PL.net.send({ t: 'hello', name: PL.name }); }
    if (PL.gs && PL.net && PL.gs.dirty && (!PL.gs.sentAt || t - PL.gs.sentAt > 300)) { PL.gs.dirty = false; PL.gs.sentAt = t; PL.net.send(PL.gs.picks ? { t: 'score', picks: PL.gs.picks } : { t: 'score', v: PL.gs.score }); }
    // Cheer/Jinx and duel taps (batched)
    if (PL.net && PL.hypeTaps > PL.hypeSent && (!PL.hypeAt || t - PL.hypeAt > 220)) { PL.net.send({ t: 'hype', n: PL.hypeTaps - PL.hypeSent }); PL.hypeSent = PL.hypeTaps; PL.hypeAt = t; }
    if (PL.net && PL.duelTaps > PL.duelSent && (!PL.duelAt || t - PL.duelAt > 220)) { PL.net.send({ t: 'duel', n: PL.duelTaps - PL.duelSent }); PL.duelSent = PL.duelTaps; PL.duelAt = t; }
    // send batched taps
    if ((PL.taps > PL.tapsSent || PL.red > PL.redSent) && PL.net) { PL.net.send({ t: 'tap', n: (PL.taps - PL.tapsSent) + (PL.red - PL.redSent), red: PL.red - PL.redSent }); PL.tapsSent = PL.taps; PL.redSent = PL.red; }
  }

  // ----- live updates inside current mode -----
  function updateLive() {
    if (!PL || !PL.view) return;
    const v = PL.view, t = nowMs();
    const cd = $('#p-count'); if (cd) { const s = Math.max(0, Math.ceil(((PL.mode.indexOf('countdown') === 0 ? PL.countLocal : PL.evEndsLocal) - t) / 1000)); if (cd.textContent !== String(s)) cd.textContent = s; }
    const rl2 = $('#roll-left'); if (rl2 && v.turn) rl2.textContent = Math.max(0, Math.ceil((v.turn.left - (t - PL.recvAt)) / 1000));
    const rl = $('#raid-left'); if (rl && v.pending) rl.textContent = Math.max(0, Math.ceil((v.pending.left - (t - PL.recvAt)) / 1000)) + 's';
    if (v.event && v.event.phase === 'live') {
      const mt = $('#my-taps'); if (mt) mt.textContent = PL.taps;
      const gb = $('#grinch-fill'); if (gb) gb.style.width = Math.min(100, (v.event.progress / Math.max(1, v.event.target)) * 100) + '%';
      const tt = $('#team-taps'); if (tt && v.event.teamTaps) tt.innerHTML = teamTapsHtml(v);
      const bb = $('#build-bars'); if (bb) bb.innerHTML = buildBarsHtml(v.event, v.teams, v.me.team);
      const bp = $('#bauble-fill'); if (bp) bp.style.width = Math.min(100, v.event.progress / Math.max(1, v.event.need) * 100) + '%';
      const fs = $('#freeze-score'); if (fs) fs.textContent = (PL.taps - 3 * PL.red);
      const gbtn = $('#grabbtn');
      if (gbtn && !PL.grabbed && !PL.early && PL.goAt && t >= PL.goAt && !gbtn.classList.contains('go')) { gbtn.classList.remove('wait'); gbtn.classList.add('go'); gbtn.textContent = 'GRAB!'; PL.goShownAt = t; Sfx.play('go'); announce('Grab now!', true); }
    }
    if (v.turn && v.turn.hs) { const tg = $('#p-tug'); if (tg) tg.innerHTML = hypeTugHtml(v.turn.hs, false); }
    if (v.turn && v.turn.duel) { const db = $('#p-duel'); if (db) db.innerHTML = duelBarsHtml(v.turn.duel, false); const dl = $('#duel-ready'); if (dl) { const s2 = Math.ceil((PL.duelLiveLocal - t) / 1000); const go = s2 <= 0; dl.textContent = go ? 'THROW!' : 'Get ready… ' + s2; const b = $('#duelbtn'); if (b && go && b.disabled) { b.disabled = false; Sfx.play('go'); announce('Throw now!', true); } } }
    if (v.series) { const sl = $('#pss-left'); if (sl) sl.textContent = Math.max(0, Math.ceil((v.series.gapLeft - (t - PL.recvAt)) / 1000)); }
    const hl = $('#hype-left'); if (hl && v.turn) hl.textContent = Math.max(0, Math.ceil((v.turn.left - (t - PL.recvAt)) / 1000));
    if (PL.mode.indexOf('lobby') === 0) {
      const tm = $('#teammates'); if (tm && v.teammates) { const html = v.teammates.map(function (n) { return '<span class="badge">' + charOf(n.char).emoji + ' ' + esc(n.name) + '</span>'; }).join(' '); if (tm.innerHTML !== html) tm.innerHTML = html; }
      $all('#teampick button').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.dataset.t === v.me.team)); });
      const ln = $('#lobby-team'); if (ln) { const td = teamDef(v.me.team); ln.textContent = td.emblem + ' Team ' + td.name; ln.style.color = td.color; }
      const nm = $('#lobby-name'); if (nm) nm.textContent = v.me.name;
      const rl = $('#rerollLeft'); if (rl) { rl.textContent = v.me.rerollsLeft; $('#rerollBtn').disabled = !v.me.rerollsLeft; }
    }
    if (PL.mode.indexOf('results') === 0) { /* static */ }
  }
  function teamTapsHtml(v) {
    const max = Math.max.apply(null, v.event.teamTaps.concat([1]));
    return v.teams.map(function (tm, i) { const val = v.event.teamTaps[i] || 0; return '<div class="row" style="gap:8px"><span style="width:110px;text-align:left;font-weight:800">' + tm.emblem + ' ' + esc(tm.name) + '</span><div class="bar grow"><i style="width:' + (val / max * 100) + '%;background:' + tm.color + '"></i></div><span style="width:44px">' + val + '</span></div>'; }).join('');
  }

  // ----- screens -----
  function rConnecting(m) { m.innerHTML = '<div class="waiting">' + CREST + '<h2>Connecting…</h2></div>'; }
  function rKicked(m) { m.innerHTML = '<div class="waiting"><h2>You have been removed from this game</h2><p class="muted">Your teacher removed you. Ask them if you think this was a mistake.</p><button class="btn gold" id="home" data-autofocus>Back to start</button></div>'; $('#home').onclick = function () { teardownPlayer(); history.replaceState(null, '', location.pathname + (NET_Q ? '?' + NET_Q.slice(1) : '')); renderHome(); }; }
  function rRejected(m) {
    const why = PL.view.reason === 'full' ? 'This game is full (80 players).' : PL.view.reason === 'locked' ? 'Your teacher has locked this game 🔒 — ask them to unlock it so you can join.' : 'That game has already finished.';
    m.innerHTML = '<div class="waiting"><h2>' + why + '</h2><button class="btn gold" id="home" data-autofocus>Back to start</button></div>';
    $('#home').onclick = function () { teardownPlayer(); renderHome(); };
  }
  function rLobby(m) {
    const v = PL.view, t = teamDef(v.me.team);
    const ch = charOf(v.me.char);
    let html = '<div class="waiting" role="status"><div class="bigchar" aria-hidden="true" id="lobby-char">' + ch.emoji + '</div><div class="muted">You\'re in!</div><div class="name" id="lobby-name">' + esc(v.me.name) + '</div>' +
      (v.me.genName ? '<button type="button" class="btn small" id="rerollBtn">🎲 New name (<span id="rerollLeft">' + v.me.rerollsLeft + '</span> left)</button>' : '') +
      '<div class="display" style="font-size:1.6em;color:' + t.color + '" id="lobby-team">' + t.emblem + ' Team ' + esc(t.name) + '</div>';
    if (v.settings && v.settings.teamChoice) {
      html += '<div class="card" style="width:100%"><h3 style="margin-bottom:10px">Pick your team</h3><div class="teampick" id="teampick">' + v.teams.map(function (tm) { return '<button type="button" data-t="' + tm.id + '" style="background:' + tm.color + '" aria-pressed="' + (tm.id === v.me.team) + '">' + tm.emblem + ' ' + esc(tm.name) + '</button>'; }).join('') + '</div></div>';
    }
    html += '<div class="card" style="width:100%"><h3 style="margin-bottom:8px">Your teammates</h3><div id="teammates" class="row" style="justify-content:center"></div></div>' +
      '<details class="card" style="width:100%;text-align:left"><summary style="font-weight:800;cursor:pointer;min-height:32px">Change character (<span id="charname">' + esc(ch.name) + '</span>)</summary><div style="margin-top:10px">' + charPicker(v.me.char) + '</div></details>' +
      '<p class="muted">Eyes on the big screen — the game starts soon!</p>' + reactBar() +
      '<section class="card stackcard" aria-label="Present Stack, a game to play while you wait"><div class="row" style="justify-content:space-between"><h3>🎁 Present Stack</h3><span class="badge">Score <b id="stackscore">0</b></span><span class="badge">🏆 Best <b id="stackbest">0</b></span></div>' +
      '<p class="help" style="margin:4px 0 8px">While you wait! Drop each present onto the tower — anything hanging over the edge falls off. Best scores go on the big screen.</p>' +
      '<canvas id="stackcv" class="stackcv" tabindex="0" aria-label="Present Stack game. Press Space or tap to drop a present."></canvas><div class="row" style="justify-content:space-between;margin-top:8px"><span id="stackmsg" class="stackmsg" aria-live="polite">Tap to start!</span><button type="button" class="btn small" id="stackbtn">Drop 🎁</button></div></section>' +
      howToPlayHtml() + '</div>';
    m.innerHTML = html;
    startStack(m);
    const rr = $('#rerollBtn', m); if (rr) rr.onclick = function () { PL.net.send({ t: 'reroll' }); Sfx.play('tick'); };
    bindCharPicker(m, function (id) { save('ergsxmas-char', id); PL.net.send({ t: 'char', char: id }); const lc = $('#lobby-char'); if (lc) lc.textContent = charOf(id).emoji; const cn = $('#charname'); if (cn) cn.textContent = charOf(id).name; });
    bindReact(m);
    $all('#teampick button', m).forEach(function (b) { b.onclick = function () { PL.net.send({ t: 'team', team: +b.dataset.t }); }; });
  }

  // ----- waiting-room minigame: Present Stack (single player, just for fun) -----
  function startStack(root) {
    const cv = $('#stackcv', root), msg = $('#stackmsg', root), bestEl = $('#stackbest', root); if (!cv) return;
    const ctx = cv.getContext('2d');
    const COLS = [['#ff5468', '#b3162c'], ['#34c474', '#0c6533'], ['#4c8ff0', '#1a4aa0'], ['#b48cf5', '#5b2fae'], ['#ffb36b', '#c4620f']];
    let W = 0, H = 0, BH = 26, stack = [], cur = null, cam = 0, state = 'ready', score = 0, best = load('ergsxmas-stackbest', 0), combo = 0, chips = [];
    function size() { const r = cv.getBoundingClientRect(); const dpr = window.devicePixelRatio || 1; W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); BH = Math.max(22, Math.round(H / 14)); }
    function reset() {
      size(); const w = W * 0.55; stack = [{ x: (W - w) / 2, w: w, c: 0 }]; score = 0; combo = 0; cam = 0; chips = []; spawn(); state = 'play';
      msg.textContent = 'Tap to drop the present!';
    }
    function spawn() {
      const top = stack[stack.length - 1];
      const speed = (prefs.calm ? 1.4 : 2.2) + Math.min(score, 30) * (prefs.calm ? 0.05 : 0.11);
      cur = { x: stack.length % 2 ? -top.w : W, w: top.w, c: stack.length % COLS.length, dir: stack.length % 2 ? 1 : -1, speed: speed };
    }
    function drop() {
      if (state === 'ready' || state === 'over') { Sfx.ensure(); reset(); return; }
      const top = stack[stack.length - 1];
      let left = Math.max(cur.x, top.x), right = Math.min(cur.x + cur.w, top.x + top.w), ov = right - left;
      if (ov <= 0) { chips.push({ x: cur.x, w: cur.w, y: stack.length, c: cur.c, vy: 0, dy: 0 }); gameOver(); return; }
      if (Math.abs(cur.x - top.x) < 5) { left = top.x; ov = top.w; combo++; msg.textContent = combo > 1 ? '✨ PERFECT ×' + combo + '!' : '✨ PERFECT!'; Sfx.play('present'); if (combo >= 3) ov = Math.min(W * 0.6, ov + 8); }
      else {
        combo = 0; Sfx.play('tick');
        if (cur.x < top.x) chips.push({ x: cur.x, w: top.x - cur.x, y: stack.length, c: cur.c, vy: 0, dy: 0 });
        else chips.push({ x: top.x + top.w, w: cur.x + cur.w - (top.x + top.w), y: stack.length, c: cur.c, vy: 0, dy: 0 });
        msg.textContent = ['Nice!', 'Steady…', 'Keep going!', 'Ooh, careful!'][Math.min(3, Math.floor((top.w - ov) / 12))];
      }
      stack.push({ x: left, w: ov, c: cur.c }); score++;
      $('#stackscore', root).textContent = score;
      spawn();
    }
    function gameOver() {
      state = 'over'; Sfx.play('wrong');
      const newBest = score > best;
      if (newBest) { best = score; save('ergsxmas-stackbest', best); bestEl.textContent = best; if (PL && PL.net) PL.net.send({ t: 'lobbyscore', v: best }); }
      msg.textContent = (newBest ? '🏆 New best: ' : 'Tower of ') + score + '! Tap to play again';
      announce('Game over, ' + score + ' presents stacked' + (newBest ? ', a new best!' : ''));
    }
    function present(x, y, w, c) {
      const col = COLS[c % COLS.length], g = ctx.createLinearGradient(0, y, 0, y + BH);
      g.addColorStop(0, col[0]); g.addColorStop(1, col[1]);
      ctx.fillStyle = g; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, BH - 2, 5); else ctx.rect(x, y, w, BH - 2); ctx.fill();
      ctx.fillStyle = '#f5c542'; ctx.fillRect(x + w / 2 - 3, y, 6, BH - 2); ctx.fillRect(x, y + BH / 2 - 3, w, 5);
      ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(x + 3, y + 2, Math.max(0, w - 6), 3);
    }
    function yOf(level) { return H - 10 - (level + 1) * BH + cam; }
    function frame() {
      if (!document.body.contains(cv) || !PL || (PL.mode || '').indexOf('lobby') !== 0) return;
      const want = Math.max(0, (stack.length + 1) * BH - H * 0.62); cam += (want - cam) * 0.12;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(223,233,255,.16)'; ctx.fillRect(0, H - 10 + cam, W, 10 + Math.max(0, -cam));
      stack.forEach(function (b, i) { present(b.x, yOf(i), b.w, b.c); });
      chips.forEach(function (c) { c.vy += 0.5; c.dy += c.vy; present(c.x, yOf(c.y) + c.dy, c.w, c.c); });
      chips = chips.filter(function (c) { return c.dy < H * 2; });
      if (state === 'play' && cur) {
        cur.x += cur.dir * cur.speed;
        if (cur.x + cur.w > W) { cur.x = W - cur.w; cur.dir = -1; } else if (cur.x < 0) { cur.x = 0; cur.dir = 1; }
        present(cur.x, yOf(stack.length), cur.w, cur.c);
      }
      if (state === 'ready') { ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.font = '700 15px "ERGS Sans", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('Tap to start stacking!', W / 2, H / 2 - 30); }
      requestAnimationFrame(frame);
    }
    cv.addEventListener('pointerdown', function (e) { e.preventDefault(); drop(); });
    cv.addEventListener('keydown', function (e) { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); drop(); } });
    $('#stackbtn', root).addEventListener('click', function () { drop(); cv.focus(); });
    bestEl.textContent = best;
    size(); const w0 = W * 0.55; stack = [{ x: (W - w0) / 2, w: w0, c: 0 }];
    if (best && PL && PL.net) PL.net.send({ t: 'lobbyscore', v: best });
    requestAnimationFrame(frame);
  }

  function howToPlayHtml() {
    return '<details class="card" style="width:100%;text-align:left"><summary style="font-weight:800;cursor:pointer;min-height:32px">How to play</summary>' +
      '<ul style="margin:10px 0 0;padding-left:20px;display:grid;gap:6px"><li>Beat quick challenges — puzzles, maths, memory, reflexes and a few quiz questions.</li><li>Every win lets you open a <b>present</b>. It could be snowflakes, a jackpot, a shield, a gift for your whole team… or the Grinch!</li>' +
      '<li><b>Snowball raids</b> let you steal snowflakes from a rival. An <b>elf shield</b> blocks one raid.</li><li>Your <b>character</b> has a special perk — pick one that suits how you play!</li><li>In <b>Party Board</b> games, your team\'s captain rolls the dice. Pass the ⭐ to buy a Star. Most Stars wins!</li><li>Then it\'s a <b>team game</b>: 14 different minigames. Every player counts!</li></ul></details>';
  }
  function rCountdown(m) { m.innerHTML = '<div class="ev" role="status"><div class="emo">🛷</div><h2>Get ready!</h2><div class="bigcount" id="p-count" aria-live="off">3</div></div>'; }
  function rSitOut(m) {
    const ev = PL.view && PL.view.event, name = ev && ev.info ? ev.info.name : 'this team game';
    m.innerHTML = '<div class="waiting" role="status"><div style="font-size:72px" aria-hidden="true">🔄</div><h2>Welcome back!</h2>' +
      '<p>' + esc(name) + ' was already being played, so you’ll sit this one out.</p>' +
      '<p class="muted">You’re back in for the next part of the game — anything you’d already scored still counts. Eyes on the big screen ⭐</p></div>';
  }
  function rPaused(m) { m.innerHTML = '<div class="waiting" role="status"><div style="font-size:72px">⏸️</div><h2>Paused</h2><p class="muted">Eyes on the board ⭐</p></div>'; }
  function rWaiting(m) { m.innerHTML = '<div class="waiting" role="status"><div style="font-size:72px" aria-hidden="true">🎁</div><h2>Wrapping your present…</h2></div>'; }

  function rResults(m) {
    const v = PL.view, r = v.results; if (!r) { m.innerHTML = '<div class="waiting"><h2>Game over!</h2></div>'; return; }
    const mineT = r.teams.find(function (t) { return t.id === v.me.team; });
    const t = teamDef(v.me.team);
    const mine = r.awards.filter(function (a) { return a.mine; });
    m.innerHTML = '<div class="waiting" role="status">' +
      '<div style="font-size:80px" aria-hidden="true">' + (mineT && mineT.rank === 1 ? '🏆' : '🎄') + '</div>' +
      seriesBanner(r, false) +
      '<h2 style="font-size:2em;color:' + t.color + '">Team ' + esc(t.name) + ' came ' + ordinal(mineT ? mineT.rank : 0) + '!</h2>' +
      (r.series && mineT ? '<div class="display" style="font-size:1.6em">' + teamStat(mineT, r.series.kind) + '</div>' : '') +
      (r.party && mineT ? '<div class="display" style="font-size:1.6em">⭐ ' + mineT.stars + ' star' + (mineT.stars === 1 ? '' : 's') + '</div>' : '') +
      (r.party && r.bonus && r.bonus.length ? '<div class="card" style="width:100%;text-align:left"><h3 style="margin-bottom:8px">Bonus stars</h3><div class="awards">' + r.bonus.map(function (b) { const bt = teamDef(b.team); return '<div class="award' + (b.team === v.me.team ? ' mine' : '') + '"><span class="e" aria-hidden="true">' + b.emoji + '</span><div><b>' + esc(b.title) + ' ⭐</b><div><span class="tpill" style="background:' + bt.color + '">' + bt.emblem + ' Team ' + esc(bt.name) + '</span></div><div class="muted">' + esc(b.value) + '</div></div></div>'; }).join('') + '</div></div>' : '') +
      '<div class="card" style="width:100%"><div class="display" style="font-size:1.6em">❄️ ' + fmtNum(v.me.stash) + '</div><div class="muted">You finished ' + ordinal(r.myRank || 0) + ' of ' + r.players + ' players · ' + v.me.correct + ' challenges solved</div></div>' +
      (mine.length ? '<div class="awards" style="width:100%">' + mine.map(awardHtml).join('') + '</div>' : '') +
      '<div class="card" style="width:100%;text-align:left"><h3 style="margin-bottom:8px">Awards</h3><div class="awards">' + r.awards.map(awardHtml).join('') + '</div></div>' +
      '<p class="muted">Happy Christmas from ' + esc(SCHOOL) + '! 🎄 Stay on this page if your teacher is starting another round.</p>' + reactBar() + '</div>';
    bindReact(m);
  }
  function seriesBanner(r, big) {
    const sr = r.series; if (!sr) return '';
    let txt;
    if (sr.kind === 'boss') txt = sr.won ? '🎉 The school DEFEATED the Grinch King in ' + sr.games + ' games!' : '😈 The Grinch King survived with ' + sr.hp + ' HP… rematch?';
    else if (sr.kind === 'survival') txt = '💀 Last team standing after ' + sr.games + ' games!';
    else txt = '🏆 Minigame Marathon — ' + sr.games + ' games played';
    return '<div class="series-banner' + (big ? ' big' : '') + (sr.kind === 'boss' && !sr.won ? ' lost' : '') + '">' + txt + '</div>';
  }
  function awardHtml(a) { const t = teamDef(a.team); return '<div class="award' + (a.mine ? ' mine' : '') + '"><span class="e" aria-hidden="true">' + a.emoji + '</span><div><b>' + esc(a.title) + '</b><div>' + esc(a.name) + ' <span class="tpill" style="background:' + t.color + '">' + t.emblem + ' ' + esc(t.name) + '</span></div><div class="muted">' + esc(a.value) + '</div></div></div>'; }

  // ----- challenges -----
  function newChallenge() {
    const s = (PL.view && PL.view.settings) || {};
    PL.chSeq++;
    PL.challenge = C.makeChallenge(Math.random, s, { calm: prefs.calm, avoid: PL.lastType });
    PL.lastType = PL.challenge.type;
    PL.challenge.started = nowMs();
  }

  function rChallenge(m) {
    const c = PL.challenge;
    if (c.answered) { rFeedback(m); return; }
    let html = '<div class="card" style="display:grid;gap:10px"><div class="ch-title"><span class="ch-kind">' + esc(c.title) + '</span>' + (c.kind !== 'reflex' ? '<div class="bar" style="width:40%" aria-hidden="true"><i id="ch-bar" style="width:100%"></i></div>' : '') + '</div>';
    if (c.kind === 'memory' && !c.memDone) {
      html += '<div class="prompt">Memorise the order!</div><div class="memseq" aria-label="Sequence: ' + c.seq.map(function (e, i) { return (i + 1) + ' ' + e; }).join(', ') + '">' + c.seq.map(function (e, i) { return '<span aria-hidden="true">' + e + '<small>' + (i + 1) + '</small></span>'; }).join('') + '</div><div class="bar"><i id="mem-bar" style="width:100%;transition:width ' + (prefs.calm ? 5 : 2.8) + 's linear"></i></div></div>';
      m.innerHTML = html;
      requestAnimationFrame(function () { requestAnimationFrame(function () { const b = $('#mem-bar'); if (b) b.style.width = '0%'; }); });
      const seq = PL.chSeq;
      setTimeout(function () { if (PL && PL.chSeq === seq && PL.challenge === c) { c.memDone = true; c.started = nowMs(); pRender(); } }, prefs.calm ? 5000 : 2800);
      return;
    }
    if (c.kind === 'reflex') { rReflex(m, html); return; }
    html += '<div class="prompt' + (c.big ? ' huge' : '') + '" id="qprompt">' + esc(c.prompt) + '</div>';
    if (c.kind === 'count') html += '<div class="grid-emoji" aria-label="Grid of emoji">' + c.grid.map(function (e) { return '<span>' + e + '</span>'; }).join('') + '</div>';
    html += '</div>';
    const long = c.options.some(function (o) { return String(o).length > (c.kind === 'scramble' ? 9 : 18); });
    html += '<div class="answers' + (c.options.length === 2 ? '' : '') + (long ? ' long' : '') + '" role="group" aria-labelledby="qprompt">' + c.options.map(function (o, i) {
      return '<button type="button" class="ans a' + i + (c.emojiOptions ? ' emoji' : '') + '" data-i="' + i + '"' + (i === 0 ? ' data-autofocus' : '') + ' aria-label="' + KEYS[i] + ': ' + esc(o) + '"><span class="shape" aria-hidden="true">' + SHAPES[i] + '</span>' + esc(o) + '<span class="key" aria-hidden="true">' + (i + 1) + '</span></button>';
    }).join('') + '</div>';
    m.innerHTML = html;
    $all('.ans', m).forEach(function (b) { b.onclick = function () { answer(+b.dataset.i); }; });
  }

  function rReflex(m, head) {
    const c = PL.challenge;
    m.innerHTML = head + '<div class="prompt">' + esc(c.prompt) + '</div>' +
      '<div class="reflex-track" aria-hidden="true"><div class="reflex-zone" style="left:' + (c.zoneStart * 100) + '%;width:' + ((c.zoneEnd - c.zoneStart) * 100) + '%"></div><div class="reflex-mark" id="rmark">🛷</div></div>' +
      '<button type="button" class="btn gold big" id="stopbtn" data-autofocus style="width:100%">STOP! <span class="muted" style="color:#5a4300">(Space)</span></button></div>';
    const mark = $('#rmark', m);
    const t0 = nowMs();
    let raf;
    function posAt(t) { const ph = ((t - t0) / 1000 * c.speed) % 2; return ph < 1 ? ph : 2 - ph; }
    (function f() { if (!document.body.contains(mark) || c.answered) return; mark.style.left = (4 + posAt(nowMs()) * 92) + '%'; raf = requestAnimationFrame(f); })();
    $('#stopbtn', m).onclick = function () {
      if (c.answered) return;
      cancelAnimationFrame(raf);
      const p = 0.04 + posAt(nowMs()) * 0.92;
      c.stopAt = p;
      mark.style.left = (p * 100) + '%';
      answer(p >= c.zoneStart - 0.02 && p <= c.zoneEnd + 0.02 ? 0 : 1, true);
    };
  }

  function answer(i, reflex) {
    const c = PL.challenge; if (!c || c.answered) return;
    c.answered = true;
    c.correct = reflex ? i === 0 : i === c.answer;
    c.chosen = i;
    Sfx.play(c.correct ? 'correct' : 'wrong');
    announce(c.correct ? 'Correct! Open a present.' : (c.kind === 'reflex' ? 'Missed!' : 'Not quite. The answer was ' + c.options[c.answer]));
    pRender();
    const seq = PL.chSeq;
    const wait = c.correct ? 700 : 1700;
    const minGap = c.correct ? 0 : Math.max(0, 1100 - (Date.now() - PL.lastSolvedSent));
    setTimeout(function () {
      if (!PL || PL.chSeq !== seq) return;
      if (c.correct) {
        // show the three presents straight away: the pick goes to the big screen together with the answer, so a slow
        // school link never leaves a pupil waiting for presents that haven't arrived yet
        PL.lp = { id: ++PL.lpSeq, kind: c.kind, picked: null, at: 0 };
        newChallenge(); pRender(); return;
      }
      PL.lastSolvedSent = Date.now();
      if (PL.net) PL.net.send({ t: 'solved', correct: false, kind: c.kind });
      newChallenge();
      pRender();
    }, Math.max(wait, minGap));
  }

  function rFeedback(m) {
    const c = PL.challenge;
    let html = '<div class="feedback ' + (c.correct ? 'good' : 'bad') + '" role="status">' + (c.correct ? '✅ Brilliant!<div style="font-size:.6em;margin-top:6px">Pick a present…</div>' : (c.chosen === -1 ? '⏰ Too slow!' : '❄️ Brrr! Not quite')) + '</div>';
    if (c.kind !== 'reflex' && c.options) {
      html += '<div class="answers">' + c.options.map(function (o, i) { return '<div class="ans a' + i + (c.emojiOptions ? ' emoji' : '') + (i === c.answer ? ' right' : ' dim') + '"><span class="shape" aria-hidden="true">' + SHAPES[i] + '</span>' + esc(o) + (i === c.answer ? ' ✓' : '') + '</div>'; }).join('') + '</div>';
    }
    m.innerHTML = html;
  }

  // ----- presents -----
  function rLocalPresent(m) {
    const lp = PL.lp, opening = lp.picked !== null;
    m.innerHTML = '<div class="center"><h2 style="font-size:1.8em">' + (opening ? 'Opening…' : 'Pick a present!') + '</h2><p class="muted">' + (opening ? 'Your prize pops up in a moment' : (PL.view && PL.view.blizzard ? '🌨️ Blizzard: presents are worth double!' : 'What could be inside? 👀')) + '</p></div>' +
      '<div class="presents" role="group" aria-label="Choose one of three presents">' + [0, 1, 2].map(function (i) {
        const sel = opening && lp.picked === i;
        return '<button type="button" class="present p' + i + (opening ? (sel ? ' mine' : ' other') : ' wiggle') + '" data-i="' + i + '"' + (opening ? ' disabled' : '') + (i === 0 ? ' data-autofocus' : '') + ' aria-label="Present ' + (i + 1) + '"><span class="bow" aria-hidden="true">🎀</span></button>';
      }).join('') + '</div><p class="center help">Press 1, 2 or 3 on a keyboard</p>';
    $all('.present', m).forEach(function (b) { b.onclick = function () { pickPresent(+b.dataset.i); }; });
  }
  function rPresent(m) {
    const v = PL.view;
    const opening = PL.picked && PL.picked.id === v.pending.id;
    m.innerHTML = '<div class="center"><h2 style="font-size:1.8em">' + (opening ? 'Opening…' : 'Pick a present!') + '</h2><p class="muted">' + (v.blizzard ? '🌨️ Blizzard: presents are worth double!' : 'What could be inside? 👀') + '</p></div>' +
      '<div class="presents" role="group" aria-label="Choose one of three presents">' + [0, 1, 2].map(function (i) {
        const sel = opening && PL.picked.idx === i;
        return '<button type="button" class="present p' + i + (opening ? (sel ? ' mine' : ' other') : ' wiggle') + '" data-i="' + i + '"' + (opening ? ' disabled' : '') + (i === 0 ? ' data-autofocus' : '') + ' aria-label="Present ' + (i + 1) + '"><span class="bow" aria-hidden="true">🎀</span></button>';
      }).join('') + '</div><p class="center help">Press 1, 2 or 3 on a keyboard</p>';
    $all('.present', m).forEach(function (b) { b.onclick = function () { pickPresent(+b.dataset.i); }; });
  }
  function pickPresent(i) {
    if (PL.lp) {
      if (PL.lp.picked !== null) return;
      PL.lp.picked = i; PL.lp.at = nowMs(); PL.lastSolvedSent = Date.now();
      PL.net.send({ t: 'solved', correct: true, kind: PL.lp.kind, pick: i });
      Sfx.play('tick'); pRender(); return;
    }
    const v = PL.view; if (!v.pending || v.pending.kind !== 'present' || (PL.picked && PL.picked.id === v.pending.id)) return;
    PL.picked = { id: v.pending.id, idx: i };
    PL.net.send({ t: 'pick', id: v.pending.id, idx: i });
    Sfx.play('tick');
    pRender();
  }

  function rReveal(m) {
    const r = PL.view.reveal;
    PL.revealShownAt = nowMs();
    let html = '';
    if (r.outs) {
      html += '<div class="presents">' + r.outs.map(function (o, i) { return '<div class="present p' + i + ' open ' + (i === r.idx ? 'mine' : 'other') + '" aria-hidden="' + (i !== r.idx) + '"><span>' + o.emoji + '</span><span class="lbl">' + esc(o.label) + '</span></div>'; }).join('') + '</div>';
    } else {
      html += '<div class="center" style="font-size:90px" aria-hidden="true">' + (r.text.indexOf('blocked') !== -1 ? '🛡️' : '⚪') + '</div>';
    }
    html += '<div class="reveal-text" role="status">' + esc(r.text) + '</div>';
    if (r.joke) html += '<div class="joke">' + esc(r.joke[0]) + '<b>' + esc(r.joke[1]) + '</b></div>';
    html += '<button type="button" class="btn gold big" id="contbtn" data-autofocus>' + (r.kind === 'raid' ? 'Choose a target ⚪' : 'Next challenge →') + '</button>';
    m.innerHTML = html;
    $('#contbtn', m).onclick = continueReveal;
    const good = ['small', 'medium', 'large', 'jackpot', 'boost', 'teamgift', 'shield', 'cracker'].indexOf(r.kind) !== -1 || (r.kind === 'raidResult' && r.text.indexOf('stole') !== -1);
    Sfx.play(r.kind === 'grinch' || r.kind === 'coal' ? 'bad' : r.kind === 'raidResult' ? 'splat' : good ? 'present' : 'tick');
    if (r.kind === 'jackpot') confetti();
  }
  function prizeNote(r) {
    if (r.kind === 'raid') return; // the target picker comes up by itself
    const good = ['small', 'medium', 'large', 'jackpot', 'boost', 'teamgift', 'shield', 'cracker'].indexOf(r.kind) !== -1 || (r.kind === 'raidResult' && r.text.indexOf('stole') !== -1);
    const em = r.outs && r.outs[r.idx] ? r.outs[r.idx].emoji + ' ' : '🎁 ';
    toastMsg(em + r.text + (r.joke ? ' ' + r.joke[0] + ' ' + r.joke[1] : ''), good ? 'good' : 'warn');
    Sfx.play(r.kind === 'grinch' || r.kind === 'coal' ? 'bad' : good ? 'present' : 'tick');
    if (r.kind === 'jackpot') confetti();
  }
  function continueReveal() {
    if (!PL || !PL.view || !PL.view.reveal) return;
    PL.seenReveal = Math.max(PL.seenReveal, PL.view.reveal.id);
    PL.revealShownAt = 0;
    pRender();
  }

  function rRaid(m) {
    const v = PL.view;
    const sent = PL.raidSent === v.pending.id;
    const targets = v.targets || [];
    m.innerHTML = '<div class="center"><h2 style="font-size:1.7em">⚪ Who gets the snowball?</h2><p class="muted">Steal ' + (v.golden ? '30' : '20') + '% of their snowflakes — unless they have a shield! <span class="badge" id="raid-left"></span></p></div>' +
      (sent ? '<div class="waiting"><h2>Throwing…</h2></div>' :
        '<div class="targets" role="group" aria-label="Rival players">' + targets.map(function (tg, i) { const td = teamDef(tg.team); return '<button type="button" class="target" data-p="' + esc(tg.pid) + '"' + (i === 0 ? ' data-autofocus' : '') + ' style="border-left:8px solid ' + td.color + '"><span class="em" aria-hidden="true">' + td.emblem + '</span><span>' + esc(tg.name) + '<div class="muted" style="font-size:.85em">Team ' + esc(td.name) + '</div></span><span class="amt">❄️ ' + fmtNum(tg.stash) + '</span></button>'; }).join('') + '</div>');
    $all('.target', m).forEach(function (b) { b.onclick = function () { if (PL.raidSent === v.pending.id) return; PL.raidSent = v.pending.id; PL.net.send({ t: 'raid', target: b.dataset.p }); Sfx.play('splat'); pRender(); }; });
  }

  // ----- events (player) -----
  function rEvent(m) {
    const e = PL.view.event, info = e.info;
    if (e.phase === 'intro') {
      m.innerHTML = '<div class="ev" role="alert"><div class="emo" aria-hidden="true">' + info.emoji + '</div><h2>' + esc(info.name) + '</h2><p style="font-size:1.2em;font-weight:700">' + esc(info.blurb) + '</p><div class="bigcount" id="p-count">4</div></div>';
      return;
    }
    if (e.phase === 'result') {
      const res = e.result || { lines: [] };
      let head = '🎉';
      if (e.type === 'grinch') head = res.success ? '🎉 The Grinch ran away!' : '😈 The Grinch escaped!';
      if (e.type === 'snowball') head = res.winners && res.winners.length ? '🏆 Team ' + teamDef(res.winners[0]).name + ' wins!' : 'Snowball Fight over!';
      if (e.type === 'drop') head = e.myGrab === -1 ? '😬 Too early!' : (res.winners || []).indexOf(PL.pid) !== -1 ? '🎁 You got one!' : '🎁 Presents grabbed!';
      if (e.type === 'build' || e.type === 'freeze') head = res.winTeam !== null && res.winTeam !== undefined ? (res.winTeam === PL.view.me.team ? '🏆 Your team won!' : '🏆 Team ' + teamDef(res.winTeam).name + ' wins!') : info.name;
      if (e.type === 'bauble') head = res.loser === PL.view.me.team ? '💥 POP! Your team was holding it!' : '😅 Phew! Team ' + teamDef(res.loser).name + ' got popped!';
      m.innerHTML = '<div class="ev" role="status"><h2>' + esc(head) + '</h2><div class="card" style="width:100%;display:grid;gap:6px;text-align:left">' + res.lines.map(function (l) { return '<div style="font-weight:700">' + esc(l.text) + '</div>'; }).join('') + '</div></div>';
      return;
    }
    // live
    if (e.type === 'build' || e.type === 'freeze' || e.type === 'bauble') { rTeamGameLive(m, e); return; }
    if (info.scored) { rScored(m, e); return; }
    if (e.type === 'snowball' || e.type === 'grinch') {
      const g = e.type === 'grinch';
      m.innerHTML = '<div class="ev"><h2>' + (g ? '😈 Chase the Grinch!' : '⚔️ Snowball Fight!') + '</h2>' +
        (g ? '<div class="grinchbar" style="height:30px" aria-hidden="true"><i id="grinch-fill" style="width:0%"></i></div>' : '<div id="team-taps" style="width:100%;display:grid;gap:6px"></div>') +
        '<button type="button" class="tapbtn' + (g ? ' grinch' : '') + '" id="tapbtn" data-autofocus aria-label="Tap! Press Space or Enter to tap">' + (g ? 'SHOO!' : 'THROW!') + '</button>' +
        '<div><span class="bigcount" id="my-taps">0</span> <span class="muted">taps</span></div></div>';
      const b = $('#tapbtn', m);
      b.addEventListener('pointerdown', function (ev) { ev.preventDefault(); doTap(b); });
      b.addEventListener('click', function (ev) { if (ev.detail === 0) doTap(b); });
      b.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });
      return;
    }
    if (e.type === 'drop') {
      m.innerHTML = '<div class="ev"><h2>🎁 Present Drop!</h2><p style="font-weight:700">Wait for green… then GRAB!</p>' +
        '<button type="button" class="tapbtn wait" id="grabbtn" data-autofocus aria-label="Wait for green, then press to grab">WAIT…</button><div id="grab-msg" role="status" style="font-weight:800;font-size:1.3em"></div></div>';
      const b = $('#grabbtn', m);
      b.addEventListener('pointerdown', function (ev) { ev.preventDefault(); doGrab(b); });
      b.addEventListener('click', function (ev) { if (ev.detail === 0) doGrab(b); });
      updateLive();
    }
  }

  // ----- new team games (player) -----
  function buildBarsHtml(e, teams, mine) {
    return teams.filter(function (t) { return e.targets && e.targets[t.id] !== undefined; }).map(function (t) {
      const pct = Math.min(100, (e.prog[t.id] || 0) / e.targets[t.id] * 100);
      const done = e.finished.indexOf(t.id);
      const stage = done !== -1 ? '☃️' : pct > 66 ? '⛄' : pct > 33 ? '⚪' : '❄️';
      return '<div class="row" style="gap:8px;' + (t.id === mine ? 'font-size:1.1em' : 'opacity:.85') + '"><span style="width:110px;text-align:left;font-weight:800">' + t.emblem + ' ' + esc(t.name) + '</span><div class="bar grow" style="height:' + (t.id === mine ? 18 : 10) + 'px"><i style="width:' + pct + '%;background:' + t.color + '"></i></div><span style="width:44px;font-size:1.4em">' + stage + '</span>' + (done !== -1 ? '<span class="badge">' + ordinal(done + 1) + '</span>' : '') + '</div>';
    }).join('');
  }
  function bindTap(b) {
    b.addEventListener('pointerdown', function (ev) { ev.preventDefault(); doTap(b); });
    b.addEventListener('click', function (ev) { if (ev.detail === 0) doTap(b); });
    b.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });
  }
  function rTeamGameLive(m, e) {
    const v = PL.view, mine = v.me.team, td = teamDef(mine);
    if (e.type === 'build') {
      const done = e.finished.indexOf(mine) !== -1;
      m.innerHTML = '<div class="ev"><h2>⛄ Build your snowman!</h2><div id="build-bars" style="width:100%;display:grid;gap:8px">' + buildBarsHtml(e, v.teams, mine) + '</div>' +
        (done ? '<div class="feedback good" style="width:100%">☃️ Your snowman is built! Cheer on the others…</div>' :
          '<button type="button" class="tapbtn" id="tapbtn" data-autofocus aria-label="Build! Press Space to tap" style="background:radial-gradient(circle at 35% 30%,#fff,' + td.color + ' 140%)">BUILD!</button><div><span class="bigcount" id="my-taps">' + PL.taps + '</span> <span class="muted">snowballs rolled</span></div>') + '</div>';
    } else if (e.type === 'freeze') {
      m.innerHTML = '<div class="ev"><h2>🚦 Freeze!</h2><p style="font-weight:700;margin:0">Tap on <b style="color:#2fbf71">GREEN</b>. Stop on <b style="color:#ff5d6c">RED</b>!</p>' +
        '<button type="button" class="tapbtn go" id="tapbtn" data-autofocus aria-label="Tap on green, stop on red. Press Space to tap">TAP!</button>' +
        '<div class="row" style="justify-content:center"><span class="badge">Taps <b id="my-taps">' + PL.taps + '</b></span><span class="badge">Score <b id="freeze-score">' + (PL.taps - 3 * PL.red) + '</b></span></div><div id="freeze-state" class="sr" aria-live="assertive"></div></div>';
      const b = $('#tapbtn', m), st = $('#freeze-state', m);
      let last = null;
      (function loop() {
        if (!document.body.contains(b)) return;
        const g = E.freezeGreen(e.segs, nowMs() - PL.liveStart);
        if (g !== last) { last = g; b.classList.toggle('go', g); b.classList.toggle('wait', !g); b.textContent = g ? 'TAP!' : 'FREEZE!'; st.textContent = g ? 'Green, tap!' : 'Red, freeze!'; if (!g) Sfx.play('tick'); }
        requestAnimationFrame(loop);
      })();
    } else {
      const mineHolds = e.holder === mine, ht = teamDef(e.holder);
      m.innerHTML = '<div class="ev"><h2>🔴 Hot Bauble!</h2>' +
        (e.lastThrower ? '<div class="badge">' + esc(e.lastThrower) + ' threw it to Team ' + esc(ht.name) + '!</div>' : '') +
        (mineHolds ? '<p style="font-weight:800;font-size:1.3em;color:#ffb547;margin:0">YOUR TEAM HAS IT! Tap together to throw it on!</p><div class="bar" style="width:100%;height:18px"><i id="bauble-fill" style="width:' + Math.min(100, e.progress / Math.max(1, e.need) * 100) + '%;background:#ff5d6c"></i></div>' +
          '<button type="button" class="tapbtn wait" id="tapbtn" data-autofocus aria-label="Throw the bauble! Press Space to tap">THROW IT!</button><div><span class="bigcount" id="my-taps">' + PL.taps + '</span> <span class="muted">taps</span></div>'
          : '<div style="font-size:110px" aria-hidden="true">😅</div><p style="font-weight:800;font-size:1.3em;margin:0">Team <span style="color:' + ht.color + '">' + ht.emblem + ' ' + esc(ht.name) + '</span> has the bauble…</p><p class="muted">Get ready — it could come to you next!</p>') + '</div>';
    }
    const b = $('#tapbtn', m); if (b) bindTap(b);
  }

  // ----- party board (player) -----
  // CSS 3D dice (no WebGL needed — works on every phone)
  const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
  const DIE_ROT = { 1: 'rotateX(0deg) rotateY(0deg)', 6: 'rotateY(180deg)', 3: 'rotateY(-90deg)', 4: 'rotateY(90deg)', 2: 'rotateX(-90deg)', 5: 'rotateX(90deg)' };
  function die3d(value, cls) {
    const faces = [[1, 'f1'], [6, 'f6'], [3, 'f3'], [4, 'f4'], [2, 'f2'], [5, 'f5']].map(function (f) {
      return '<div class="face ' + f[1] + '">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (k) { return '<i' + (PIPS[f[0]].indexOf(k) !== -1 ? ' class="on' + (f[0] === 1 ? ' red' : '') + '"' : '') + '></i>'; }).join('') + '</div>';
    }).join('');
    return '<div class="die3d ' + (cls || '') + '" aria-hidden="true"><div class="cube"' + (value ? ' data-v="' + value + '"' : '') + '>' + faces + '</div></div>';
  }
  function landDice(root) {
    $all('.die3d .cube[data-v]', root).forEach(function (c, i) {
      const v = +c.dataset.v;
      c.style.transform = 'rotateX(' + (720 + 30) + 'deg) rotateY(' + (540 + 40) + 'deg)';
      requestAnimationFrame(function () { requestAnimationFrame(function () { c.style.transition = 'transform ' + (0.9 + i * 0.15) + 's cubic-bezier(.2,1.25,.4,1)'; c.style.transform = DIE_ROT[v] + ' rotateX(-14deg) rotateY(18deg)'; }); });
    });
  }

  function rRoll(m) {
    const v = PL.view;
    m.innerHTML = '<div class="ev" role="alert"><div class="badge">Round ' + v.round + ' of ' + v.rounds + '</div><h2>🎲 You\'re the captain!</h2><p style="font-weight:700;margin:0">Roll the dice for Team ' + esc(teamDef(v.me.team).name) + '</p>' +
      die3d(0, 'spinning') + '<button type="button" class="tapbtn" id="rollbtn" data-autofocus aria-label="Roll the dice" style="width:min(60vw,240px)"><span id="diceface" class="sr">🎲</span>ROLL!</button>' +
      (v.turn.items && v.turn.items.length ? '<div class="card" style="width:100%"><b>🏪 Use an item instead?</b><div class="row" style="justify-content:center;margin-top:8px">' + v.turn.items.map(function (it) { const I = E.ITEMS[it]; return '<button type="button" class="btn gt itembtn" data-item="' + it + '">' + I.emoji + ' ' + esc(I.name) + '<small class="muted"> ' + esc(I.desc) + '</small></button>'; }).join('') + '</div></div>' : '') +
      '<div class="muted">Auto-roll in <span id="roll-left"></span>s</div></div>';
    const b = $('#rollbtn', m), face = $('#diceface', m);
    let sent = false;
    (function spin() { if (!document.body.contains(face) || sent) return; face.textContent = 1 + Math.floor(Math.random() * 6); setTimeout(spin, 70); })();
    function go(item) { if (sent) return; sent = true; PL.net.send(item ? { t: 'roll', item: item } : { t: 'roll' }); b.disabled = true; $all('.itembtn', m).forEach(function (x) { x.disabled = true; }); face.textContent = item ? E.ITEMS[item].emoji : '…'; Sfx.play('go'); }
    $all('.itembtn', m).forEach(function (ib) { ib.onclick = function () { go(ib.dataset.item); }; });
    b.addEventListener('pointerdown', function (ev) { ev.preventDefault(); go(); });
    b.addEventListener('click', function () { go(); });
  }
  // ----- Cheer & Jinx (everyone joins in while the dice roll) -----
  function hypeTugHtml(hs, big) {
    const c = hs.cheer, j = hs.jinx, tot = c + j, pct = tot ? Math.round(c / tot * 100) : 50;
    const b = hs.bonus, bl = b > 0 ? '+' + b : b < 0 ? String(b) : '±0';
    return '<div class="htug' + (big ? ' big' : '') + '" role="img" aria-label="Cheer ' + c + ' versus jinx ' + j + ', dice bonus ' + bl + '"><div class="htug-c" style="width:' + pct + '%"></div><div class="htug-mid" style="left:' + pct + '%"></div></div>' +
      '<div class="htug-lab"><span>📣 Cheer <b>' + c + '</b></span><span class="htug-b ' + (b > 0 ? 'up' : b < 0 ? 'down' : '') + '">Dice ' + bl + '</span><span>Jinx <b>' + j + '</b> 🧊</span></div>';
  }
  function duelBarsHtml(d, big) {
    const A = teamDef(d.a), B = teamDef(d.b), mx = Math.max(10, d.avgA, d.avgB);
    function row(td, val) { return '<div class="dbar' + (big ? ' big' : '') + '"><span class="dn">' + td.emblem + ' ' + esc(td.name) + '</span><div class="dtrack"><div class="dfill" style="width:' + Math.min(100, val / mx * 100) + '%;background:' + td.color + '"></div></div><b>' + val + '</b></div>'; }
    return row(A, d.avgA) + row(B, d.avgB);
  }
  function cardPop(c) {
    announce('Round card: ' + c.name + '. ' + c.desc);
    if (prefs.calm) return;
    const d = document.createElement('div'); d.className = 'cardpop'; d.setAttribute('aria-hidden', 'true');
    d.innerHTML = '<div class="roundcard flip"><div class="rc-top">🃏 ROUND CARD</div><span class="rc-e">' + c.emoji + '</span><b>' + esc(c.name) + '</b><div>' + esc(c.desc) + '</div></div>';
    document.body.appendChild(d); Sfx.play('event');
    d.addEventListener('click', function () { d.remove(); });
    setTimeout(function () { d.classList.add('out'); setTimeout(function () { d.remove(); }, 400); }, 3200);
  }
  function rSeries(m) {
    const v = PL.view, sv = v.series; if (!sv) { m.innerHTML = '<div class="waiting"><h2>Get ready…</h2></div>'; return; }
    const me = (v.teams || []).find(function (x) { return x.id === v.me.team; }) || {}, td = teamDef(v.me.team);
    const gameNo = Math.min(sv.games, sv.game + (sv.stage === 'gap' ? 1 : 0));
    let status = '';
    if (sv.kind === 'marathon') status = '<div class="display" style="font-size:1.6em">🏅 ' + (me.pts || 0) + ' points</div><div class="muted">Team ' + esc(td.name) + ' is ' + ordinal(me.rank || 1) + '</div>';
    else if (sv.kind === 'survival') status = me.out ? '<div class="display" style="font-size:1.4em">💀 Your team is out</div><div class="muted">Keep playing — you can still win the player awards!</div>' : '<div class="hearts big">' + '❤️'.repeat(me.lives || 0) + '</div><div class="muted">Don\'t come last or you lose a life!</div>';
    else if (sv.kind === 'boss') { const pct = Math.round(sv.hp / sv.maxHp * 100); status = '<div style="font-size:64px" aria-hidden="true">👹</div><div class="hpbar"><div class="hpfill" style="width:' + pct + '%"></div><span>Grinch King: ' + sv.hp + ' HP</span></div><div class="muted">Your team has done 💥 ' + (me.dmg || 0) + ' damage</div>'; }
    m.innerHTML = '<div class="ev" role="status"><div class="badge">' + sv.emoji + ' ' + esc(sv.name) + ' · Game ' + gameNo + ' of ' + sv.games + '</div>' +
      (sv.next ? '<div class="muted" style="font-weight:800;letter-spacing:.1em;margin-top:6px">UP NEXT</div><h2 style="font-size:2em;margin:0">' + sv.next.emoji + ' ' + esc(sv.next.name) + '</h2><p style="margin:0">' + esc(sv.next.blurb) + '</p>' + (sv.final ? '<div class="badge gold-b">⭐ FINAL GAME</div>' : '') + '<div class="muted">Starting in <b id="pss-left"></b>s</div>' : '<h2>Get ready…</h2>') +
      '<div class="card" style="width:100%">' + status + '</div>' + reactBar() + '</div>';
    bindReact(m); updateLive();
  }
  function rHype(m) {
    const v = PL.view, t = v.turn, mine = v.me.team === t.team, td = teamDef(t.team);
    if (PL.hypeKey !== v.round + ':' + t.idx) { PL.hypeKey = v.round + ':' + t.idx; PL.hypeTaps = 0; PL.hypeSent = 0; }
    m.innerHTML = '<div class="ev"><div class="badge" style="background:' + td.color + ';color:#fff">' + td.emblem + ' Team ' + esc(td.name) + '\'s turn</div>' +
      '<h2>' + (mine ? '📣 CHEER for your captain!' : '🧊 JINX Team ' + esc(td.name) + '!') + '</h2>' +
      '<p class="muted" style="margin:0">' + (t.sub === 'roll' ? esc(t.captainName) + ' is about to roll' : '🎲 The dice are spinning') + ' — mash to push their roll ' + (mine ? '<b class="gold-l">UP</b>' : '<b style="color:#7fc4ff">DOWN</b>') + '! <span class="muted">(<span id="hype-left"></span>s)</span></p>' +
      '<div id="p-tug" style="width:100%">' + hypeTugHtml(t.hs, false) + '</div>' +
      '<button type="button" class="tapbtn ' + (mine ? 'cheer' : 'jinx') + '" id="hypebtn" data-autofocus aria-label="' + (mine ? 'Cheer' : 'Jinx') + '! Press Space or Enter">' + (mine ? '📣 CHEER!' : '🧊 JINX!') + '</button>' +
      '<div class="muted">You: <b id="hype-mine">' + PL.hypeTaps + '</b></div></div>';
    const b = $('#hypebtn', m);
    function hit() { PL.hypeTaps++; const hm = $('#hype-mine'); if (hm) hm.textContent = PL.hypeTaps; if (!reducedMotion()) { b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); } if (PL.hypeTaps % 3 === 0) Sfx.play('tick'); }
    b.addEventListener('pointerdown', function (ev) { ev.preventDefault(); hit(); });
    b.addEventListener('click', function (ev) { if (ev.detail === 0) hit(); });
  }
  // ----- Snowball Duel (only the two teams involved) -----
  function rDuel(m) {
    const v = PL.view, t = v.turn, d = t.duel, other = teamDef(d.a === v.me.team ? d.b : d.a);
    if (PL.duelKey !== v.round + ':' + t.idx) { PL.duelKey = v.round + ':' + t.idx; PL.duelTaps = 0; PL.duelSent = 0; }
    PL.duelLiveLocal = PL.recvAt + d.liveIn;
    m.innerHTML = '<div class="ev"><h2>⚔️ SNOWBALL DUEL!</h2><p style="margin:0;font-weight:800">vs Team ' + other.emblem + ' ' + esc(other.name) + ' — best average throws wins!</p>' +
      '<div id="p-duel" style="width:100%">' + duelBarsHtml(d, false) + '</div>' +
      '<div class="display" id="duel-ready" style="font-size:1.6em">Get ready…</div>' +
      '<button type="button" class="tapbtn" id="duelbtn" data-autofocus disabled aria-label="Throw! Press Space or Enter">❄️ THROW!</button>' +
      '<div class="muted">Your throws: <b id="duel-mine">' + PL.duelTaps + '</b></div></div>';
    const b = $('#duelbtn', m);
    function hit() { if (b.disabled) return; PL.duelTaps++; const dm = $('#duel-mine'); if (dm) dm.textContent = PL.duelTaps; if (!reducedMotion()) { b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); } if (PL.duelTaps % 4 === 0) Sfx.play('splat'); }
    b.addEventListener('pointerdown', function (ev) { ev.preventDefault(); hit(); });
    b.addEventListener('click', function (ev) { if (ev.detail === 0) hit(); });
    updateLive();
  }
  function rBoardWatch(m) {
    const v = PL.view, t = v.turn, mine = v.teams.find(function (x) { return x.id === v.me.team; }) || {};
    let main = '';
    if (v.stage === 'board' && t) {
      const td = teamDef(t.team);
      main = '<div class="badge" style="background:' + td.color + ';color:#fff">' + td.emblem + ' Team ' + esc(td.name) + '\'s turn</div>';
      if (t.sub === 'roll' || t.sub === 'hype') main += '<h2>' + esc(t.captainName) + ' is rolling…</h2><div style="font-size:90px" aria-hidden="true">🎲</div>';
      else if (t.sub === 'duel' && t.duel) main = '<h2>⚔️ Snowball Duel!</h2><p class="muted" style="margin:0">Watch the big screen!</p><div id="p-duel" style="width:100%">' + duelBarsHtml(t.duel, false) + '</div>';
      else if (t.sub === 'duelres' && t.duelRes) { const W = teamDef(t.duelRes.win); main = '<h2>⚔️ Team ' + W.emblem + ' ' + esc(W.name) + ' wins the duel!</h2><p style="font-weight:800">' + t.duelRes.avgWin + ' vs ' + t.duelRes.avgLose + ' throws each · +' + fmtNum(t.duelRes.each) + ' each</p>'; }
      else if (t.sub === 'move') main += '<h2>' + (t.item ? E.ITEMS[t.item].emoji + ' ' + esc(E.ITEMS[t.item].name) + '! ' : '') + (t.item === 'warp' ? 'Flying to the Star!' : 'Moving ' + t.dice + (t.dir === -1 ? ' backwards' : '') + '!') + '</h2>' + (t.hype || t.under ? '<p style="margin:0;font-weight:800">🎲 ' + t.base + (t.hype ? (t.hype > 0 ? ' 📣 +' + t.hype : ' 🧊 ' + t.hype) : '') + (t.under ? ' 🐢 +' + t.under : '') + ' = ' + t.dice + '</p>' : '') +
        (t.dice2 ? '<div class="row" style="justify-content:center;gap:28px">' + die3d(t.dice2[0]) + die3d(t.dice2[1]) + '</div>' : (t.item === 'golden' || t.item === 'warp') ? '<div class="dice-big" aria-hidden="true">' + t.dice + '</div>' : die3d(t.dice));
      else main += '<h2>' + (t.star === 'bought' ? '⭐ STAR! ⭐' : 'Landed!') + '</h2><div class="card" style="width:100%;display:grid;gap:6px">' + (t.lines || []).map(function (l) { return '<div style="font-weight:800">' + esc(l) + '</div>'; }).join('') + '</div>';
    } else main = '<h2>Team game coming up…</h2>';
    m.innerHTML = '<div class="ev" role="status"><div class="muted">Round ' + v.round + ' of ' + v.rounds + ' · eyes on the big screen!</div>' + main +
      (v.card ? '<div class="roundcard small"><span class="rc-e" aria-hidden="true">' + v.card.emoji + '</span><div><b>' + esc(v.card.name) + '</b><div class="muted">' + esc(v.card.desc) + '</div></div></div>' : '') +
      '<div class="card" style="width:100%"><div class="row" style="justify-content:space-around"><div><div class="display" style="font-size:1.8em">⭐ ' + (mine.stars || 0) + '</div><div class="muted">team stars</div></div><div><div class="display" style="font-size:1.8em">❄️ ' + fmtNum(mine.score || 0) + '</div><div class="muted">team snowflakes</div></div></div>' +
      '<p class="muted" style="margin:8px 0 0">A star costs your team <b>' + fmtNum(v.starCost || 0) + '</b> ❄️ when you pass it on the board.' + (v.card && v.card.id === 'sale' ? ' <b class="gold-l">🏷️ Half price!</b>' : '') + (v.lastChance ? ' <b class="gold-l">🔥 Last 3 rounds — spaces are worth double!</b>' : '') + '</p></div>' + reactBar() + '</div>';
    landDice(m);
    bindReact(m);
  }

  // ----- scored team games (each pupil plays; team average wins) -----
  function rScored(m, e) {
    const v = PL.view, info = e.info, rng = C.seeded(e.seed);
    if (!PL.gs || PL.gs.key !== e.startedAt) PL.gs = { key: e.startedAt, score: 0, dirty: true, picks: e.type === 'minds' ? [null, null, null] : null };
    const gs = PL.gs;
    const T = function () { return nowMs() - PL.liveStart; };
    const live = info.live;
    function alive() { return document.body.contains(m) && PL && PL.view && PL.view.event && PL.view.event.phase === 'live' && PL.view.event.startedAt === e.startedAt; }
    function add(d) { gs.score = Math.max(0, Math.min(info.scored, gs.score + d)); gs.dirty = true; const el = $('#gscore'); if (el) el.textContent = gs.score; }
    function pop(text, good) { const f = $('#gflash'); if (!f) return; f.textContent = text; f.className = 'gflash ' + (good ? 'good' : 'bad'); void f.offsetWidth; f.classList.add('show'); }
    const head = '<div class="ev"><h2>' + info.emoji + ' ' + esc(info.name) + '</h2>' +
      (e.type !== 'minds' ? '<div class="row" style="justify-content:center"><span class="badge">Score <b id="gscore">' + gs.score + '</b></span><span class="badge">⏱ <b id="gtime"></b>s</span></div>' : '<div class="row" style="justify-content:center"><span class="badge">⏱ <b id="gtime"></b>s</span></div>') +
      '<div id="gflash" class="gflash" aria-live="assertive"></div>';
    function tick() { const g = $('#gtime'); if (g) g.textContent = Math.max(0, Math.ceil((live - T()) / 1000)); }
    let keyHandler = null;
    function onKeys(fn) { keyHandler = function (ev) { if (!alive()) { document.removeEventListener('keydown', keyHandler); return; } if (ev.repeat || document.querySelector('.drawer')) return; if (fn(ev.key.toLowerCase())) ev.preventDefault(); }; document.addEventListener('keydown', keyHandler); }
    function tapBind(el, fn) { el.addEventListener('pointerdown', function (ev) { ev.preventDefault(); fn(ev); }); el.addEventListener('click', function (ev) { if (ev.detail === 0) fn(ev); }); }

    if (e.type === 'rhythm') {
      const beats = []; let tt = 1600;
      while (tt < live - 900) { beats.push({ t: tt, hit: false, el: null }); tt += 480 + Math.floor(rng() * 520); }
      m.innerHTML = head + '<p class="muted" style="margin:0">Tap when a 🔔 is inside the gold ring</p><div class="rlane" id="rlane"><div class="rline"></div></div><button type="button" class="tapbtn gt" id="tapbtnR" data-autofocus style="width:min(60vw,230px)">DING!</button></div>';
      const lane = $('#rlane', m), btn = $('#tapbtnR', m);
      function hit() {
        if (!alive()) return; const now = T(); let best = null, bd = 1e9;
        beats.forEach(function (b) { if (!b.hit) { const d = Math.abs(b.t - now); if (d < bd) { bd = d; best = b; } } });
        if (best && bd < 170) { best.hit = true; if (best.el) best.el.classList.add('hit'); if (bd < 80) { add(2); pop('PERFECT! +2', true); } else { add(1); pop('Good +1', true); } Sfx.play('correct'); }
        else { add(-1); pop('Miss −1', false); Sfx.play('tick'); }
      }
      tapBind(btn, hit); tapBind(lane, hit); onKeys(function (k) { if (k === ' ' || k === 'enter') { hit(); return true; } });
      (function loop() {
        if (!alive()) return; const now = T(); tick();
        beats.forEach(function (b) {
          const x = 14 + (b.t - now) / 1700 * 86;
          if (x > 104 || x < -8 || (b.hit && now - b.t > 250)) { if (b.el) { b.el.remove(); b.el = null; } return; }
          if (!b.el) { b.el = document.createElement('span'); b.el.className = 'rbell'; b.el.textContent = '🔔'; lane.appendChild(b.el); }
          b.el.style.left = x + '%';
        });
        requestAnimationFrame(loop);
      })();
    } else if (e.type === 'whack') {
      const pops = []; let tt = 900;
      while (tt < live - 600) { pops.push({ t: tt, cell: Math.floor(rng() * 9), g: rng() < 0.72, dur: 850 + Math.floor(rng() * 400), done: false }); tt += 420 + Math.floor(rng() * 320); }
      m.innerHTML = head + '<div class="holes">' + [0, 1, 2, 3, 4, 5, 6, 7, 8].map(function (i) { return '<button type="button" class="hole gt" data-i="' + i + '" aria-label="Hole ' + (i + 1) + '"><span></span></button>'; }).join('') + '</div><p class="help">Keyboard: 1–9</p></div>';
      const holes = $all('.hole', m);
      function activeIn(i, now) { let a = null; pops.forEach(function (p) { if (p.cell === i && !p.done && now >= p.t && now < p.t + p.dur) a = p; }); return a; }
      function whack(i) {
        if (!alive()) return; const p = activeIn(i, T()); if (!p) return; p.done = true;
        if (p.g) { add(1); pop('BOP! +1', true); Sfx.play('splat'); holes[i].classList.add('bopped'); setTimeout(function () { holes[i].classList.remove('bopped'); }, 200); }
        else { add(-2); pop('Not the snowman! −2', false); Sfx.play('wrong'); }
      }
      holes.forEach(function (h) { tapBind(h, function () { whack(+h.dataset.i); }); });
      onKeys(function (k) { const n = '123456789'.indexOf(k); if (n !== -1) { whack(n); return true; } });
      (function loop() {
        if (!alive()) return; const now = T(); tick();
        holes.forEach(function (h, i) { const p = activeIn(i, now); const want = p ? (p.g ? '😈' : '⛄') : ''; const sp = h.firstChild; if (sp.textContent !== want) { sp.textContent = want; h.classList.toggle('up', !!p); } });
        requestAnimationFrame(loop);
      })();
    } else if (e.type === 'catch') {
      const items = []; let tt = 500;
      while (tt < live - 1500) { items.push({ t: tt, x: 4 + rng() * 80, f: rng() < 0.78, fall: 2500 + Math.floor(rng() * 1000), done: false, el: null }); tt += 330 + Math.floor(rng() * 300); }
      m.innerHTML = head + '<div class="carea" id="carea"></div></div>';
      const area = $('#carea', m);
      (function loop() {
        if (!alive()) return; const now = T(); tick();
        items.forEach(function (it) {
          const y = (now - it.t) / it.fall;
          if (y < 0 || y > 1 || it.done) { if (it.el) { it.el.remove(); it.el = null; } return; }
          if (!it.el) {
            it.el = document.createElement('button'); it.el.type = 'button'; it.el.className = 'fall gt'; it.el.textContent = it.f ? '❄️' : '🪨'; it.el.setAttribute('aria-label', it.f ? 'Snowflake' : 'Coal');
            it.el.style.left = it.x + '%';
            tapBind(it.el, function () { if (it.done || !alive()) return; it.done = true; if (it.f) { add(1); pop('+1', true); Sfx.play('tap'); } else { add(-2); pop('Coal! −2', false); Sfx.play('wrong'); } });
            area.appendChild(it.el);
          }
          it.el.style.top = 'calc(' + (y * 100) + '% - 28px)';
        });
        requestAnimationFrame(loop);
      })();
    } else if (e.type === 'santa') {
      const cmds = []; let tt = 1000;
      const tricks = ['😈 Grinch says TAP!', 'TAP NOW!', 'Quick — TAP!', '😈 Grinch says TAP NOW!'];
      while (tt < live - 1200) { const santa = rng() < 0.6; cmds.push({ t: tt, santa: santa, text: santa ? '🎅 Santa says TAP!' : tricks[Math.floor(rng() * tricks.length)], done: false }); tt += 1750; }
      m.innerHTML = head + '<div class="santacmd" id="scmd" aria-live="assertive">Get ready…</div><button type="button" class="tapbtn gt" id="santabtn" data-autofocus>TAP!</button></div>';
      const cmdEl = $('#scmd', m), btn = $('#santabtn', m);
      function cur(now) { for (let i = 0; i < cmds.length; i++) if (now >= cmds[i].t && now < cmds[i].t + 1400) return cmds[i]; return null; }
      function tap() {
        if (!alive()) return; const c = cur(T());
        if (!c || c.done) return; c.done = true;
        if (c.santa) { add(1); pop('Good listening! +1', true); Sfx.play('correct'); } else { add(-1); pop('Tricked! −1', false); Sfx.play('wrong'); }
      }
      tapBind(btn, tap); onKeys(function (k) { if (k === ' ' || k === 'enter') { tap(); return true; } });
      let last = null;
      (function loop() {
        if (!alive()) return; const now = T(); tick(); const c = cur(now);
        if (c !== last) { last = c; cmdEl.textContent = c ? c.text : '…'; cmdEl.className = 'santacmd' + (c ? (c.santa ? ' santa' : ' trick') : ''); }
        requestAnimationFrame(loop);
      })();
    } else if (e.type === 'lights') {
      const seq = []; for (let i = 0; i < 40; i++) seq.push(Math.floor(rng() * 4));
      const COLS = ['#ff4d5e', '#2fbf71', '#f5c542', '#4c8ff0'];
      m.innerHTML = head + '<div class="santacmd" id="lstate">Watch…</div><div class="bulbs">' + [0, 1, 2, 3].map(function (i) { return '<button type="button" class="bulb gt" data-i="' + i + '" style="--c:' + COLS[i] + '" aria-label="Light ' + (i + 1) + '">' + (i + 1) + '</button>'; }).join('') + '</div></div>';
      const bulbs = $all('.bulb', m), st = $('#lstate', m);
      let level = 3, idx = 0, state = 'show';
      const on = prefs.calm ? 750 : 480, off = prefs.calm ? 300 : 180;
      function flash(i, ms) { bulbs[i].classList.add('lit'); Sfx.on && Sfx.bell([523, 659, 784, 988][i], 0, 0.06); setTimeout(function () { bulbs[i].classList.remove('lit'); }, ms); }
      function show() {
        if (!alive()) return; state = 'show'; idx = 0; st.textContent = 'Watch… (' + level + ' lights)'; let k = 0;
        (function next() { if (!alive()) return; if (k >= level) { state = 'input'; st.textContent = 'Your turn! Copy the pattern'; return; } flash(seq[k], on); k++; setTimeout(next, on + off); })();
      }
      function press(i) {
        if (!alive() || state !== 'input') return; flash(i, 180);
        if (seq[idx] === i) { idx++; if (idx === level) { if (level > gs.score) { gs.score = Math.min(info.scored, level); gs.dirty = true; $('#gscore').textContent = gs.score; } pop('Brilliant! ' + level + ' lights', true); level++; state = 'wait'; setTimeout(show, 700); } }
        else { pop('Oops! Try again', false); Sfx.play('wrong'); state = 'wait'; level = Math.max(3, level - 1); setTimeout(show, 900); }
      }
      bulbs.forEach(function (b) { tapBind(b, function () { press(+b.dataset.i); }); });
      onKeys(function (k) { const n = '1234'.indexOf(k); if (n !== -1) { press(n); return true; } });
      setTimeout(show, 600);
      (function loop() { if (!alive()) return; tick(); requestAnimationFrame(loop); })();
    } else if (e.type === 'blitz') {
      let ch = null, lockUntil = 0;
      const settings = { difficulty: (v.settings && v.settings.difficulty) || 'mixed', types: { maths: true, words: true, quiz: false, brain: false, reflex: false } };
      function next() { ch = C.makeChallenge(rng, settings, {}); render(); }
      function render() {
        $('#bq', m).innerHTML = '<div class="prompt' + (ch.big ? ' huge' : '') + '" style="padding:6px">' + esc(ch.prompt) + '</div><div class="answers' + (ch.options.some(function (o) { return String(o).length > 12; }) ? ' long' : '') + '">' + ch.options.map(function (o, i) { return '<button type="button" class="ans gt a' + i + '" data-i="' + i + '"><span class="shape" aria-hidden="true">' + SHAPES[i] + '</span>' + esc(o) + '</button>'; }).join('') + '</div>';
        $all('#bq .ans', m).forEach(function (b) { b.onclick = function () { answerB(+b.dataset.i); }; });
      }
      function answerB(i) {
        if (!alive() || nowMs() < lockUntil || !ch) return;
        if (i === ch.answer) { add(1); pop('✓ +1', true); Sfx.play('correct'); next(); }
        else { lockUntil = nowMs() + 900; pop('✗ It was ' + ch.options[ch.answer], false); Sfx.play('wrong'); $all('#bq .ans', m).forEach(function (b, k) { b.classList.add(k === ch.answer ? 'right' : 'dim'); }); setTimeout(function () { if (alive()) next(); }, 900); }
      }
      m.innerHTML = head + '<div id="bq" style="width:100%;display:grid;gap:10px"></div></div>';
      next();
      onKeys(function (k) { const n = '1234'.indexOf(k); if (n !== -1) { answerB(n); return true; } });
      (function loop() { if (!alive()) return; tick(); requestAnimationFrame(loop); })();
    } else if (e.type === 'reflex') {
      const waits = [0, 1, 2, 3, 4].map(function () { return 1200 + Math.floor(rng() * 1600); });
      m.innerHTML = head + '<div class="santacmd" id="rstate">Round 1 of 5</div><button type="button" class="tapbtn wait gt" id="rbtn" data-autofocus>WAIT…</button></div>';
      const btn = $('#rbtn', m), st = $('#rstate', m);
      let r = 0, phase = 'wait', goAt = 0, timer = null;
      function startRound() {
        if (!alive()) return; if (r >= 5) { st.textContent = 'All done! Score ' + gs.score; btn.className = 'tapbtn gt'; btn.textContent = '🦌'; phase = 'done'; return; }
        phase = 'wait'; st.textContent = 'Round ' + (r + 1) + ' of 5 — wait for the reindeer…'; btn.className = 'tapbtn wait gt'; btn.textContent = 'WAIT…';
        timer = setTimeout(function () { if (!alive() || phase !== 'wait') return; phase = 'go'; goAt = nowMs(); btn.className = 'tapbtn go gt'; btn.textContent = '🦌 TAP!'; Sfx.play('go');
          timer = setTimeout(function () { if (phase === 'go') { phase = 'between'; pop('Too slow! 0', false); r++; setTimeout(startRound, 900); } }, 1500); }, waits[r]);
      }
      function tap() {
        if (!alive()) return;
        if (phase === 'wait') { clearTimeout(timer); phase = 'between'; pop('Too early! 0 this round', false); Sfx.play('wrong'); r++; setTimeout(startRound, 1000); }
        else if (phase === 'go') { clearTimeout(timer); phase = 'between'; const ms = Math.round(nowMs() - goAt); const pts = Math.max(0, Math.round((700 - ms) / 7)); add(pts); pop(ms + 'ms! +' + pts, true); Sfx.play('correct'); r++; setTimeout(startRound, 900); }
      }
      tapBind(btn, tap); onKeys(function (k) { if (k === ' ' || k === 'enter') { tap(); return true; } });
      setTimeout(startRound, 500);
      (function loop() { if (!alive()) return; tick(); requestAnimationFrame(loop); })();
    } else if (e.type === 'minds') {
      const Q = E.MINDS_Q, per = (live - 1000) / Q;
      m.innerHTML = head + '<p class="muted" style="margin:0">No right answers — pick what your <b>team</b> will pick!</p><div id="mq" style="width:100%;display:grid;gap:10px"></div></div>';
      let shown = -2;
      function qi() { return Math.min(Q, Math.floor((T() - 500) / per)); }
      function render(q) {
        const box = $('#mq', m); if (!box) return;
        if (q >= Q) { box.innerHTML = '<div class="feedback good">🤝 Answers locked in! Results on the big screen…</div>'; return; }
        if (q < 0) { box.innerHTML = '<div class="santacmd">Get ready…</div>'; return; }
        const o = C.OPINIONS[e.qs[q]];
        box.innerHTML = '<div class="badge" style="justify-self:center">Question ' + (q + 1) + ' of ' + Q + '</div><div class="prompt" style="padding:4px">' + esc(o[0]) + '</div><div class="answers long">' + o[1].map(function (a, i) { return '<button type="button" class="ans gt a' + i + '" data-i="' + i + '" aria-pressed="' + (gs.picks[q] === i) + '"><span class="shape" aria-hidden="true">' + SHAPES[i] + '</span>' + esc(a) + '</button>'; }).join('') + '</div>';
        $all('#mq .ans', m).forEach(function (b) { b.onclick = function () { pick(q, +b.dataset.i); }; });
      }
      function pick(q, i) { if (!alive() || q !== qi()) return; gs.picks[q] = i; gs.dirty = true; $all('#mq .ans', m).forEach(function (b) { b.setAttribute('aria-pressed', String(+b.dataset.i === i)); b.classList.toggle('dim', +b.dataset.i !== i); }); Sfx.play('tick'); }
      onKeys(function (k) { const n = '1234'.indexOf(k); if (n !== -1) { pick(qi(), n); return true; } });
      (function loop() { if (!alive()) return; tick(); const q = qi(); if (q !== shown) { shown = q; render(q); } requestAnimationFrame(loop); })();
    } else if (e.type === 'toss') {
      // 🎯 Snowball Toss: throw when the sliding target is under the crosshair
      const segs = []; for (let i = 0; i < 12; i++) segs.push(0.0016 + rng() * 0.0026);
      function tx(now) { const seg = Math.min(segs.length - 1, Math.floor(now / 2500)); let ph = 0; for (let i = 0; i < seg; i++) ph += segs[i] * 2500; ph += segs[seg] * (now - seg * 2500); return 50 + 44 * Math.sin(ph); }
      m.innerHTML = head + '<p class="muted" style="margin:0">Throw when the 🎯 is inside the gold zone. Bullseye = +3!</p><div class="tlane" id="tlane"><div class="tzone"></div><div class="tzone in"></div><span class="ttarget" id="ttarget">🎯</span></div><button type="button" class="tapbtn gt" id="tossbtn" data-autofocus style="width:min(56vw,220px)">❄️ THROW!</button></div>';
      const tg = $('#ttarget', m), btn = $('#tossbtn', m); let cool = 0;
      function toss() {
        if (!alive() || nowMs() < cool) return; cool = nowMs() + 380;
        const d = Math.abs(tx(T()) - 50);
        if (d < 5) { add(3); pop('BULLSEYE! +3', true); Sfx.play('correct'); } else if (d < 12) { add(1); pop('Hit! +1', true); Sfx.play('splat'); } else { pop('Miss!', false); Sfx.play('tick'); }
        if (!reducedMotion()) { tg.classList.remove('hit'); void tg.offsetWidth; tg.classList.add('hit'); }
      }
      tapBind(btn, toss); onKeys(function (k) { if (k === ' ' || k === 'enter') { toss(); return true; } });
      (function loop() { if (!alive()) return; tick(); tg.style.left = tx(T()) + '%'; requestAnimationFrame(loop); })();
    } else if (e.type === 'stroop') {
      // 🌈 Colour Clash: tap the INK colour, not the word
      const CC = [['RED', '#ff4d5e'], ['GREEN', '#2fbf71'], ['BLUE', '#4c8ff0'], ['YELLOW', '#f5c542']];
      let k = 0, lock = 0, cur = null;
      function next() { const w = Math.floor(rng() * 4); let ink = Math.floor(rng() * 4); if (ink === w && rng() < 0.75) ink = (ink + 1 + Math.floor(rng() * 3)) % 4; cur = { w: w, ink: ink }; k++; const el = $('#sword', m); el.textContent = CC[w][0]; el.style.color = CC[ink][1]; }
      m.innerHTML = head + '<p class="muted" style="margin:0">Tap the <b>colour of the ink</b> — not what the word says!</p><div class="sword" id="sword" aria-live="assertive"></div><div class="answers">' + CC.map(function (c, i) { return '<button type="button" class="ans gt cbtn" data-i="' + i + '" style="background:' + c[1] + ';color:#0b1838">' + (i + 1) + ' · ' + c[0] + '</button>'; }).join('') + '</div></div>';
      function pick(i) { if (!alive() || nowMs() < lock) return; if (i === cur.ink) { add(1); pop('✓ +1', true); Sfx.play('correct'); } else { add(-1); lock = nowMs() + 600; pop('✗ The ink was ' + CC[cur.ink][0].toLowerCase(), false); Sfx.play('wrong'); } next(); }
      $all('.cbtn', m).forEach(function (b) { tapBind(b, function () { pick(+b.dataset.i); }); });
      onKeys(function (key) { const n = '1234'.indexOf(key); if (n !== -1) { pick(n); return true; } });
      next(); (function loop() { if (!alive()) return; tick(); requestAnimationFrame(loop); })();
    } else if (e.type === 'pairs') {
      // 🧦 Sock Pairs: memory pairs, a fresh board each time you clear one
      const POOL = ['🧦', '🎄', '⛄', '🎁', '🔔', '🦌', '🍪', '⭐', '🎅', '🍬', '🧤', '🕯️'];
      let cards = [], open = [], busy = false, cleared = 0;
      function deal() { const pick = C.shuffle(rng, POOL.slice()).slice(0, 6); cards = C.shuffle(rng, pick.concat(pick)).map(function (f) { return { f: f, up: false, done: false }; }); open = []; draw(); }
      function draw() { const g2 = $('#pgrid', m); if (!g2) return; g2.innerHTML = cards.map(function (c, i) { return '<button type="button" class="pcard gt' + (c.up || c.done ? ' up' : '') + (c.done ? ' done' : '') + '" data-i="' + i + '" aria-label="' + (c.up || c.done ? c.f : 'Card ' + (i + 1)) + '">' + (c.up || c.done ? c.f : '❄️') + '</button>'; }).join(''); $all('.pcard', g2).forEach(function (b) { tapBind(b, function () { flip(+b.dataset.i); }); }); }
      function flip(i) {
        if (!alive() || busy) return; const c = cards[i]; if (!c || c.up || c.done) return;
        c.up = true; open.push(i); Sfx.play('tick'); draw();
        if (open.length === 2) {
          const a = cards[open[0]], b = cards[open[1]];
          if (a.f === b.f) { a.done = b.done = true; add(2); pop('Pair! +2', true); Sfx.play('correct'); open = []; draw(); if (cards.every(function (x) { return x.done; })) { cleared++; add(3); pop('Board cleared! +3', true); setTimeout(function () { if (alive()) deal(); }, 500); } }
          else { busy = true; setTimeout(function () { a.up = b.up = false; open = []; busy = false; if (alive()) draw(); }, 650); }
        }
      }
      m.innerHTML = head + '<p class="muted" style="margin:0">Find the matching pairs!</p><div class="pgrid" id="pgrid"></div></div>';
      deal(); (function loop() { if (!alive()) return; tick(); requestAnimationFrame(loop); })();
    } else if (e.type === 'dodge') {
      // 🐧 Icicle Dodge: three lanes — dodge icicles, catch fish
      const drops = []; let tt = 900;
      while (tt < live - 1400) { drops.push({ t: tt, lane: Math.floor(rng() * 3), fish: rng() < 0.28, fall: 1700 + Math.floor(rng() * 500), done: false, el: null }); tt += 430 + Math.floor(rng() * 380); }
      let lane = 1, hurtUntil = 0;
      m.innerHTML = head + '<div class="darea" id="darea"><span class="peng" id="peng">🐧</span></div><div class="row" style="justify-content:center;gap:16px;width:100%"><button type="button" class="btn big gt" id="dl" aria-label="Move left">⬅️</button><button type="button" class="btn big gt" id="dr" aria-label="Move right">➡️</button></div><p class="help">Dodge 🧊 icicles, catch 🐟 fish · Keys: ← →</p></div>';
      const area = $('#darea', m), peng = $('#peng', m);
      function place() { peng.style.left = (lane * 33.33 + 16.66) + '%'; }
      function mv(d) { if (!alive()) return; lane = Math.max(0, Math.min(2, lane + d)); place(); }
      tapBind($('#dl', m), function () { mv(-1); }); tapBind($('#dr', m), function () { mv(1); });
      onKeys(function (k) { if (k === 'arrowleft' || k === 'a') { mv(-1); return true; } if (k === 'arrowright' || k === 'd') { mv(1); return true; } });
      place();
      (function loop() {
        if (!alive()) return; const now = T(); tick();
        peng.classList.toggle('hurt', now < hurtUntil);
        drops.forEach(function (d) {
          const y = (now - d.t) / d.fall;
          if (y < 0 || d.done) { if (d.done && d.el) { d.el.remove(); d.el = null; } return; }
          if (y >= 0.86) {
            d.done = true; if (d.el) { d.el.remove(); d.el = null; }
            if (d.lane === lane) { if (d.fish) { add(2); pop('🐟 Yum! +2', true); Sfx.play('present'); } else { add(-3); hurtUntil = now + 500; pop('Ouch! −3', false); Sfx.play('wrong'); } }
            else if (!d.fish) add(1);
            return;
          }
          if (!d.el) { d.el = document.createElement('span'); d.el.className = 'drop'; d.el.textContent = d.fish ? '🐟' : '🧊'; d.el.style.left = (d.lane * 33.33 + 16.66) + '%'; area.appendChild(d.el); }
          d.el.style.top = (y * 100) + '%';
        });
        requestAnimationFrame(loop);
      })();
    } else if (e.type === 'stack') {
      // 🍪 Cookie Stack: stop the sliding cookie on top of the tower
      let width = 60, left = 20, height = 0, dir = 1, pos = 0, speed = 0.05 + rng() * 0.02, lastT = 0;
      m.innerHTML = head + '<p class="muted" style="margin:0">Tap to drop the cookie onto the stack. Line it up perfectly for +2!</p><div class="sarea" id="sarea"><div class="sbase"></div><div class="smov" id="smov">🍪</div></div><button type="button" class="tapbtn gt" id="dropbtn" data-autofocus style="width:min(56vw,220px)">DROP!</button></div>';
      const area = $('#sarea', m), mov = $('#smov', m);
      function layer(l, w, h) { const d = document.createElement('div'); d.className = 'slayer'; d.style.left = l + '%'; d.style.width = w + '%'; d.style.bottom = (12 + (h % 9) * 9) + '%'; area.appendChild(d); }
      layer(left, width, -1);
      function drop() {
        if (!alive()) return;
        const a = Math.max(pos, left), b = Math.min(pos + width, left + width), ov = b - a;
        if (ov <= 2) { pop('Missed! New stack', false); Sfx.play('wrong'); $all('.slayer', area).forEach(function (x) { x.remove(); }); width = 60; left = 20; height = 0; layer(left, width, -1); speed = 0.05 + rng() * 0.02; return; }
        const perfect = Math.abs(pos - left) < 2.5;
        if (perfect) { add(2); pop('PERFECT! +2', true); Sfx.play('correct'); } else { add(1); pop('+1', true); Sfx.play('tap'); width = ov; left = a; }
        height++; if (height % 9 === 0) $all('.slayer', area).forEach(function (x) { x.remove(); });
        layer(left, width, height); speed = Math.min(0.13, speed + 0.004);
      }
      tapBind($('#dropbtn', m), drop); onKeys(function (k) { if (k === ' ' || k === 'enter') { drop(); return true; } });
      (function loop() {
        if (!alive()) return; const now = T(); tick(); const dt = Math.min(50, now - (lastT || now)); lastT = now;
        pos += dir * speed * dt; if (pos + width > 100) { pos = 100 - width; dir = -1; } if (pos < 0) { pos = 0; dir = 1; }
        mov.style.left = pos + '%'; mov.style.width = width + '%'; mov.style.bottom = (12 + ((height + 1) % 9) * 9) + '%';
        requestAnimationFrame(loop);
      })();
    } else if (e.type === 'scramble') {
      // 🔤 Word Scramble: tap the letters in the right order
      const easy = (v.settings && v.settings.difficulty) === 'junior';
      const bank = C.shuffle(rng, (easy ? C.WORDS[1] : C.WORDS[1].concat(C.WORDS[2])).filter(function (w) { return w.length <= 9; }));
      let wi = 0, word = '', got = 0, tiles = [];
      function next() {
        word = bank[wi++ % bank.length]; got = 0;
        let order = C.shuffle(rng, word.split('').map(function (c, i) { return { c: c, i: i }; }));
        if (order.every(function (o, i) { return o.i === i; })) order = order.reverse();
        tiles = order; draw();
      }
      function draw() {
        $('#swd', m).innerHTML = word.split('').map(function (c, i) { return '<span class="slot' + (i < got ? ' got' : '') + '">' + (i < got ? c : '') + '</span>'; }).join('');
        $('#stiles', m).innerHTML = tiles.map(function (t, k) { return '<button type="button" class="ltile gt" data-k="' + k + '"' + (t.used ? ' disabled' : '') + '>' + t.c + '</button>'; }).join('');
        $all('.ltile', m).forEach(function (b) { tapBind(b, function () { press(+b.dataset.k); }); });
      }
      function press(k) {
        if (!alive()) return; const t = tiles[k]; if (!t || t.used) return;
        if (t.c === word[got]) { t.used = true; got++; Sfx.play('tick'); if (got === word.length) { const pts = Math.max(2, Math.ceil(word.length / 2)); add(pts); pop(word + '! +' + pts, true); Sfx.play('correct'); next(); return; } draw(); }
        else { pop('Not that one!', false); Sfx.play('wrong'); const b = $('.ltile[data-k="' + k + '"]', m); if (b && !reducedMotion()) { b.classList.add('nope'); setTimeout(function () { b.classList.remove('nope'); }, 300); } }
      }
      m.innerHTML = head + '<p class="muted" style="margin:0">Unscramble the Christmas or computing word — tap the letters in order</p><div class="swd" id="swd"></div><div class="stiles" id="stiles"></div><button type="button" class="btn small gt" id="skipw">Skip word</button></div>';
      tapBind($('#skipw', m), function () { if (alive()) { pop('Skipped: ' + word, false); next(); } });
      onKeys(function (key) { if (key.length === 1 && /[a-z]/.test(key)) { const k = tiles.findIndex(function (t) { return !t.used && t.c === key.toUpperCase() && key.toUpperCase() === word[got]; }); const k2 = k !== -1 ? k : tiles.findIndex(function (t) { return !t.used && t.c === key.toUpperCase(); }); if (k2 !== -1) press(k2); return true; } });
      next(); (function loop() { if (!alive()) return; tick(); requestAnimationFrame(loop); })();
    } else if (e.type === 'odd') {
      // 🔍 Spot the Odd One: one emoji is different — grids get bigger
      const PAIRS = [['🎄', '🌲'], ['⛄', '☃️'], ['🎅', '🤶'], ['⭐', '🌟'], ['🧦', '🧤'], ['🔔', '🔕'], ['🍪', '🥠'], ['🦌', '🐐'], ['🎁', '🎀'], ['🕯️', '🔦'], ['🍬', '🍭'], ['❄️', '💧']];
      let level = 0, odd = -1, lock = 0;
      function next() {
        const n = Math.min(6, 3 + Math.floor(level / 2)), pr = PAIRS[Math.floor(rng() * PAIRS.length)], flip = rng() < 0.5;
        const a = flip ? pr[1] : pr[0], b = flip ? pr[0] : pr[1];
        odd = Math.floor(rng() * n * n);
        const g2 = $('#ogrid', m); g2.style.gridTemplateColumns = 'repeat(' + n + ', 1fr)';
        g2.innerHTML = Array.from({ length: n * n }, function (_, i) { return '<button type="button" class="ocell gt" data-i="' + i + '" aria-label="Cell ' + (i + 1) + '">' + (i === odd ? b : a) + '</button>'; }).join('');
        $all('.ocell', g2).forEach(function (c) { tapBind(c, function () { pick(+c.dataset.i); }); });
      }
      function pick(i) { if (!alive() || nowMs() < lock) return; if (i === odd) { add(1); level++; pop('Spotted! +1', true); Sfx.play('correct'); next(); } else { add(-1); lock = nowMs() + 500; pop('Not that one −1', false); Sfx.play('wrong'); } }
      m.innerHTML = head + '<p class="muted" style="margin:0">One of these is different. Tap it!</p><div class="ogrid" id="ogrid"></div></div>';
      next(); (function loop() { if (!alive()) return; tick(); requestAnimationFrame(loop); })();
    } else if (e.type === 'hilo') {
      // ⬆️ Higher or Lower: guess the next card; streaks score more
      const NAMES = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
      let cur = 1 + Math.floor(rng() * 13), streak = 0, lock = 0;
      function show(extra) { $('#hcard', m).innerHTML = '<span>' + NAMES[cur] + '</span><small>' + ['🎄', '⛄', '🎁', '⭐'][cur % 4] + '</small>'; $('#hstreak', m).textContent = streak ? '🔥 Streak ' + streak : ''; if (extra) { const c = $('#hcard', m); c.classList.remove('flipin'); void c.offsetWidth; c.classList.add('flipin'); } }
      function guess(up) {
        if (!alive() || nowMs() < lock) return; lock = nowMs() + 350;
        const nx = 1 + Math.floor(rng() * 13), right = nx === cur || (up ? nx > cur : nx < cur);
        if (right) { streak++; const pts = Math.min(3, streak); add(pts); pop((up ? '⬆️' : '⬇️') + ' Yes! +' + pts, true); Sfx.play('correct'); } else { streak = 0; pop('It was ' + NAMES[nx] + '!', false); Sfx.play('wrong'); }
        cur = nx; show(true);
      }
      m.innerHTML = head + '<div class="hcard" id="hcard"></div><div id="hstreak" class="badge" style="min-height:1.6em"></div><div class="row" style="justify-content:center;gap:16px;width:100%"><button type="button" class="btn big gt" id="hhi">⬆️ Higher</button><button type="button" class="btn big gt" id="hlo">⬇️ Lower</button></div><p class="help">Keys: ↑ ↓ · A is low, K is high</p></div>';
      tapBind($('#hhi', m), function () { guess(true); }); tapBind($('#hlo', m), function () { guess(false); });
      onKeys(function (k) { if (k === 'arrowup' || k === 'w') { guess(true); return true; } if (k === 'arrowdown' || k === 's') { guess(false); return true; } });
      show(false); (function loop() { if (!alive()) return; tick(); requestAnimationFrame(loop); })();
    } else if (e.type === 'hunt') {
      // 🔢 Number Hunt: tap 1 → 16 in order as fast as you can
      let nextN = 1, nums = [];
      function deal() { nums = C.shuffle(rng, Array.from({ length: 16 }, function (_, i) { return i + 1; })); nextN = 1; draw(); }
      function draw() { const g2 = $('#ngrid', m); g2.innerHTML = nums.map(function (n) { return '<button type="button" class="ncell gt' + (n < nextN ? ' done' : '') + '" data-n="' + n + '">' + n + '</button>'; }).join(''); $all('.ncell', g2).forEach(function (c) { tapBind(c, function () { press(+c.dataset.n); }); }); $('#nnext', m).textContent = 'Find ' + nextN; }
      function press(n) { if (!alive()) return; if (n === nextN) { nextN++; add(1); Sfx.play('tick'); if (nextN > 16) { add(4); pop('Grid done! +4', true); Sfx.play('correct'); deal(); } else draw(); } else if (n > nextN) { pop('Find ' + nextN + '!', false); Sfx.play('wrong'); } }
      m.innerHTML = head + '<div class="badge" id="nnext"></div><div class="ngrid" id="ngrid"></div></div>';
      deal(); (function loop() { if (!alive()) return; tick(); requestAnimationFrame(loop); })();
    } else if (e.type === 'keys') {
      // 🎹 Carol Keys: four lanes — tap as each note reaches the line (it's Jingle Bells!)
      const TUNE = [2, 2, 2, 2, 2, 2, 2, 3, 0, 1, 2, 4, 4, 4, 4, 4, 2, 2, 2, 2, 1, 1, 2, 1, 3, 2, 2, 2, 2, 2, 2, 2, 3, 0, 1, 2];
      const FREQ = [523, 587, 659, 784, 698];
      const notes = []; let tt = 1500, i = 0;
      while (tt < live - 1300) { const n = TUNE[i % TUNE.length]; notes.push({ t: tt, lane: Math.min(3, n === 4 ? 3 : n), f: FREQ[n], hit: false, el: null }); tt += 380 + (i % 4 === 3 ? 260 : 0) + Math.floor(rng() * 120); i++; }
      m.innerHTML = head + '<div class="karea" id="karea"><div class="kline"></div></div><div class="krow">' + [0, 1, 2, 3].map(function (l) { return '<button type="button" class="kkey gt" data-l="' + l + '" aria-label="Key ' + (l + 1) + '">' + (l + 1) + '</button>'; }).join('') + '</div></div>';
      const area = $('#karea', m), FALL = 1500;
      function press(l) {
        if (!alive()) return; const now = T(); let best = null, bd = 1e9;
        notes.forEach(function (n) { if (!n.hit && n.lane === l) { const d = Math.abs(n.t - now); if (d < bd) { bd = d; best = n; } } });
        const key = $('.kkey[data-l="' + l + '"]', m); if (key) { key.classList.add('hit'); clearTimeout(key._t); key._t = setTimeout(function () { key.classList.remove('hit'); }, 140); }
        if (best && bd < 160) { best.hit = true; if (best.el) best.el.classList.add('ok'); if (Sfx.on) Sfx.bell(best.f, 0, 0.07); if (bd < 70) { add(2); pop('PERFECT +2', true); } else { add(1); pop('Good +1', true); } }
        else { add(-1); pop('Miss −1', false); Sfx.play('tick'); }
      }
      $all('.kkey', m).forEach(function (b) { tapBind(b, function () { press(+b.dataset.l); }); });
      onKeys(function (k) { const n = '1234'.indexOf(k); const n2 = n !== -1 ? n : 'dfjk'.indexOf(k); if (n2 !== -1) { press(n2); return true; } });
      (function loop() {
        if (!alive()) return; const now = T(); tick();
        notes.forEach(function (n) {
          const y = 1 - (n.t - now) / FALL;
          if (y < -0.05 || y > 1.15 || (n.hit && now - n.t > 200)) { if (n.el) { n.el.remove(); n.el = null; } return; }
          if (!n.el) { n.el = document.createElement('span'); n.el.className = 'knote'; n.el.textContent = '🔔'; n.el.style.left = (n.lane * 25 + 12.5) + '%'; area.appendChild(n.el); }
          n.el.style.top = (y * 86) + '%';
        });
        requestAnimationFrame(loop);
      })();
    } else if (e.type === 'runner' || e.type === 'flappy' || e.type === 'crossy' || e.type === 'slice') {
      // ---------- canvas arcade games (Subway Surfers / Flappy Bird / Crossy Road / Fruit Ninja style) ----------
      const S = SEASON, EMO = {
        runner: { christmas: '🛷', winter: '🏂', spring: '🐰', summer: '🏄', autumn: '🛴', halloween: '🧹' }[S.id] || '🛷',
        flappy: { christmas: '🐦', winter: '🐦', spring: '🐥', summer: '🕊️', autumn: '🦉', halloween: '🦇' }[S.id] || '🐦',
        crossy: { christmas: '🦌', winter: '🐕', spring: '🐑', summer: '🦀', autumn: '🦔', halloween: '🐈' }[S.id] || '🦌' };
      const hint = { runner: 'Swipe ⬅️ ➡️ to change lane, ⬆️ to jump. Collect ' + S.coin[0] + ', dodge the blocks!', flappy: 'Tap (or Space) to fly up. Fly through the gaps!', crossy: 'Hop ⬆️ forward and ⬅️ ➡️ sideways. Time your hops — getting run over costs 3 points!', slice: 'Swipe through the ' + S.box[0] + ' to slice them. Avoid the 💣!' }[e.type];
      m.innerHTML = head + '<p class="muted" style="margin:0">' + hint + '</p><canvas class="arcade gt" id="arc" aria-label="' + esc(info.name) + ' game area"></canvas>' +
        (e.type === 'runner' || e.type === 'crossy' ? '<div class="row" style="justify-content:center;gap:12px;width:100%"><button type="button" class="btn big gt" data-d="l" aria-label="Left">⬅️</button><button type="button" class="btn big gt" data-d="u" aria-label="' + (e.type === 'runner' ? 'Jump' : 'Forward') + '">⬆️</button><button type="button" class="btn big gt" data-d="r" aria-label="Right">➡️</button></div>' : '') +
        (e.type === 'flappy' ? '<button type="button" class="tapbtn gt" id="flapbtn" style="width:min(50vw,200px);height:min(50vw,200px)">FLAP!</button>' : '') + '</div>';
      const cv = $('#arc', m), ctx = cv.getContext('2d'), DPR = Math.min(2, window.devicePixelRatio || 1);
      const W = Math.min(m.clientWidth || 360, 440) - 4, H = Math.round(Math.min(window.innerHeight * 0.5, W * 1.25));
      cv.width = W * DPR; cv.height = H * DPR; cv.style.width = W + 'px'; cv.style.height = H + 'px'; ctx.scale(DPR, DPR);
      const css = getComputedStyle(document.documentElement), GOLD = (css.getPropertyValue('--gold') || '#f5c542').trim();
      function emoji(ch, x, y, size) { ctx.font = Math.round(size) + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(ch, x, y); }
      let act = null, last = 0;
      // swipe / tap input on the canvas
      let sx = 0, sy = 0, st = 0, trail = [];
      cv.addEventListener('pointerdown', function (ev) { ev.preventDefault(); const r = cv.getBoundingClientRect(); sx = ev.clientX - r.left; sy = ev.clientY - r.top; st = nowMs(); trail = [[sx, sy, st]]; try { cv.setPointerCapture(ev.pointerId); } catch (er) { /* ignore */ } if (act && act.down) act.down(sx, sy); });
      cv.addEventListener('pointermove', function (ev) { if (!trail.length) return; const r = cv.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top; trail.push([x, y, nowMs()]); if (trail.length > 12) trail.shift(); if (act && act.move) act.move(x, y); });
      cv.addEventListener('pointerup', function (ev) {
        const r = cv.getBoundingClientRect(), dx = ev.clientX - r.left - sx, dy = ev.clientY - r.top - sy; trail = [];
        if (!act) return;
        if (Math.abs(dx) < 22 && Math.abs(dy) < 22) { if (act.dir) act.dir('tap'); return; }
        if (act.dir) act.dir(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : (dy < 0 ? 'u' : 'd'));
      });
      $all('[data-d]', m).forEach(function (b) { tapBind(b, function () { if (act && act.dir) act.dir(b.dataset.d); }); });
      onKeys(function (k) { const d = { arrowleft: 'l', a: 'l', arrowright: 'r', d: 'r', arrowup: 'u', w: 'u', ' ': e.type === 'runner' ? 'u' : 'tap', arrowdown: 'd', s: 'd' }[k]; if (d && act && act.dir) { act.dir(d); return true; } });

      if (e.type === 'runner') {
        // three lanes in perspective; things come towards you
        const items = []; let tt = 700;
        while (tt < live) { const lane = Math.floor(rng() * 3), r = rng(); items.push({ t: tt, lane: lane, kind: r < 0.42 ? 'coin' : r < 0.72 ? 'low' : 'block', hit: false }); if (r < 0.42) for (let k = 1; k < 4; k++) items.push({ t: tt + k * 140, lane: lane, kind: 'coin', hit: false }); tt += 520 - Math.min(220, tt / 120) + Math.floor(rng() * 260); }
        let lane = 1, x = 1, jumpAt = -9999, hurt = -9999;
        const AHEAD = 1600;
        function laneX(l, depth) { const spread = W * (0.13 + 0.17 * depth); return W / 2 + (l - 1) * spread; }
        act = { dir: function (d) { if (!alive()) return; if (d === 'l') lane = Math.max(0, lane - 1); else if (d === 'r') lane = Math.min(2, lane + 1); else if (d === 'u' || d === 'tap') { if (T() - jumpAt > 650) { jumpAt = T(); Sfx.play('tick'); } } } };
        (function loop() {
          if (!alive()) return; const now = T(); tick();
          x += (lane - x) * 0.25;
          const jumping = now - jumpAt < 600, jy = jumping ? Math.sin((now - jumpAt) / 600 * Math.PI) * H * 0.16 : 0;
          // track
          const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(255,255,255,.04)'); g.addColorStop(1, 'rgba(255,255,255,.14)');
          ctx.clearRect(0, 0, W, H); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(W * 0.36, 0); ctx.lineTo(W * 0.64, 0); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 2;
          [0.5, 1.5].forEach(function (b) { ctx.beginPath(); ctx.moveTo(W / 2 + (b - 1) * W * 0.13, 0); ctx.lineTo(W / 2 + (b - 1) * W * 0.3 * 1.7, H); ctx.stroke(); });
          for (let k = 0; k < 8; k++) { const d = ((now / 300 + k / 8) % 1); ctx.fillStyle = 'rgba(255,255,255,' + (0.05 + d * 0.1) + ')'; ctx.fillRect(0, d * d * H, W, 2 + d * 4); }
          // items (far = top)
          for (let i = items.length - 1; i >= 0; i--) {
            const it = items[i], dt = it.t - now; if (dt > AHEAD || it.hit) continue;
            const depth = 1 - dt / AHEAD; if (depth > 1.08) continue;
            const yy = depth * depth * (H * 0.86), sz = 14 + depth * 34, px = laneX(it.lane, depth);
            if (depth > 0.9 && depth < 1.02 && it.lane === lane) {
              if (it.kind === 'coin') { it.hit = true; add(1); Sfx.play('present'); continue; }
              if ((it.kind === 'low' && jy < H * 0.05) || it.kind === 'block') { if (now - hurt > 900) { hurt = now; add(-4); pop('Ouch! −4', false); Sfx.play('wrong'); } it.hit = true; continue; }
            }
            if (it.kind === 'coin') emoji(S.coin[0], px, yy, sz * 0.8);
            else if (it.kind === 'low') { ctx.fillStyle = '#d7263d'; ctx.fillRect(px - sz * 0.9, yy - sz * 0.15, sz * 1.8, sz * 0.3); ctx.fillStyle = '#fff'; ctx.fillRect(px - sz * 0.9, yy - sz * 0.05, sz * 1.8, sz * 0.08); }
            else { ctx.fillStyle = 'rgba(30,40,80,.9)'; ctx.fillRect(px - sz * 0.8, yy - sz * 1.1, sz * 1.6, sz * 1.2); ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.strokeRect(px - sz * 0.8, yy - sz * 1.1, sz * 1.6, sz * 1.2); emoji(S.villain[0], px, yy - sz * 0.5, sz * 0.7); }
          }
          // player
          const px = laneX(x, 1), py = H * 0.86 - jy;
          ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(laneX(x, 1), H * 0.9, 22 - jy * 0.05, 7, 0, 0, 6.28); ctx.fill();
          ctx.globalAlpha = now - hurt < 900 && Math.floor(now / 100) % 2 ? 0.35 : 1; emoji(EMO.runner, px, py, 46); ctx.globalAlpha = 1;
          requestAnimationFrame(loop);
        })();
      } else if (e.type === 'flappy') {
        const pipes = []; let tt = 1400;
        while (tt < live + 1000) { pipes.push({ t: tt, gap: 0.25 + rng() * 0.5, passed: false }); tt += 1500 - Math.min(400, tt / 60); }
        let y = H / 2, vy = 0, hurt = -9999; const BX = W * 0.28, GAP = H * 0.3, SPEED = W / 2200;
        function flap() { if (!alive()) return; vy = -H * 0.0016; Sfx.play('tick'); }
        act = { dir: function () { flap(); }, down: function () { flap(); } };
        const fb = $('#flapbtn', m); if (fb) tapBind(fb, flap);
        (function loop(ts) {
          if (!alive()) return; const now = T(); tick();
          const dt = Math.min(40, (ts || 16) - (last || ts || 16)); last = ts;
          vy += H * 0.0000045 * dt; y += vy * dt; if (y > H - 14) { y = H - 14; vy = 0; } if (y < 14) { y = 14; vy = 0; }
          ctx.clearRect(0, 0, W, H);
          const sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, 'rgba(255,255,255,.05)'); sky.addColorStop(1, 'rgba(255,255,255,.15)'); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
          pipes.forEach(function (p) {
            const px = W + 40 - (now - p.t + 1400) * SPEED; if (px < -60 || px > W + 60) return;
            const gy = p.gap * H, top = gy - GAP / 2, bot = gy + GAP / 2;
            ctx.fillStyle = '#8b3a2a'; ctx.fillRect(px - 26, 0, 52, top); ctx.fillRect(px - 26, bot, 52, H - bot);
            ctx.fillStyle = '#f2f6ff'; ctx.fillRect(px - 30, top - 14, 60, 14); ctx.fillRect(px - 30, bot, 60, 14);
            if (!p.passed && px < BX) { p.passed = true; add(1); Sfx.play('correct'); }
            if (Math.abs(px - BX) < 34 && (y < top + 6 || y > bot - 6) && now - hurt > 1000) { hurt = now; add(-2); pop('Bump! −2', false); Sfx.play('wrong'); vy = 0; y = gy; }
          });
          ctx.save(); ctx.translate(BX, y); ctx.rotate(Math.max(-0.5, Math.min(0.9, vy * 1.2))); ctx.globalAlpha = now - hurt < 1000 && Math.floor(now / 100) % 2 ? 0.35 : 1; emoji(EMO.flappy, 0, 0, 38); ctx.restore(); ctx.globalAlpha = 1;
          requestAnimationFrame(loop);
        })();
      } else if (e.type === 'crossy') {
        // rows of traffic; each new row reached scores
        const ROWS = 60, COLS = 7, cw = W / COLS, rh = cw;
        // traffic gets busier and faster the further you go
        const rows = []; for (let r = 0; r < ROWS; r++) { const safe = r % 4 === 0; rows.push({ safe: safe, dir: rng() < 0.5 ? 1 : -1, speed: 0.7 + rng() * 1.1 + r * 0.03, gap: 2 + Math.floor(rng() * (r < 12 ? 3 : 2)), off: rng() * COLS, emo: safe ? '' : ['🛷', '🚗', '🚌', '🚜'][Math.floor(rng() * 4)] }); }
        // a hop takes a moment (so mashing doesn't teleport you through traffic), and getting hit costs points and a short daze
        const HOP_MS = 220, DAZE_MS = 800, HIT_COST = 3;
        let pr = 0, pc = 3, best = 0, hop = -9999, hurt = -9999;
        act = { dir: function (d) {
          if (!alive()) return; const t = T();
          if (t - hop < HOP_MS || t - hurt < DAZE_MS) return;
          if (d === 'u' || d === 'tap') pr = Math.min(ROWS - 1, pr + 1); else if (d === 'd') pr = Math.max(0, pr - 1); else if (d === 'l') pc = Math.max(0, pc - 1); else if (d === 'r') pc = Math.min(COLS - 1, pc + 1); else return;
          hop = t; if (pr > best) { add(pr - best); best = pr; }
        } };
        function carAt(row, now) { const R = rows[row]; if (R.safe) return null; const per = R.gap + 1, pos = (R.off + R.dir * now / 1000 * R.speed) % per; return (pos + per) % per; }
        // test hook: is the next row clear for the next half-second?
        if (window.__ERGS) window.__ERGS.crossy = { clear: function () { const r = pr + 1; if (r >= ROWS || rows[r].safe) return true; const per = rows[r].gap + 1; for (let dt = 0; dt <= 350; dt += 25) { const p0 = carAt(r, T() + dt); for (let c = -per; c < COLS + per; c += per) if (Math.abs(p0 + c - pc) < 0.9) return false; } return true; } };
        (function loop() {
          if (!alive()) return; const now = T(); tick();
          ctx.clearRect(0, 0, W, H);
          const camRow = pr - 2, visRows = Math.ceil(H / rh) + 1;
          for (let k = 0; k < visRows; k++) {
            const r = camRow + k; if (r < 0 || r >= ROWS) continue; const R = rows[r], yy = H - (k + 1) * rh;
            ctx.fillStyle = R.safe ? 'rgba(120,200,120,.22)' : 'rgba(20,24,40,.55)'; ctx.fillRect(0, yy, W, rh);
            if (!R.safe) {
              ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.setLineDash([8, 8]); ctx.beginPath(); ctx.moveTo(0, yy + rh / 2); ctx.lineTo(W, yy + rh / 2); ctx.stroke(); ctx.setLineDash([]);
              const per = R.gap + 1;
              for (let c = -per; c < COLS + per; c += per) { const pos = carAt(r, now) + c; const cx = pos * cw; ctx.save(); ctx.translate(cx + cw / 2, yy + rh / 2); if (R.dir < 0) ctx.scale(-1, 1); emoji(R.emo, 0, 0, rh * 0.75); ctx.restore(); }
              // hit test
              if (r === pr) { for (let c = -per; c < COLS + per; c += per) { const pos = carAt(r, now) + c; if (Math.abs(pos - pc) < 0.7 && now - hurt > 900) { hurt = now; pr = Math.max(0, Math.floor((pr - 1) / 4) * 4); add(-HIT_COST); pop('Splat! −' + HIT_COST + ', back to safety', false); Sfx.play('wrong'); } } }
            } else if (r % 8 === 0) { emoji('🌲', cw * 0.5, yy + rh / 2, rh * 0.7); emoji('🌲', W - cw * 0.5, yy + rh / 2, rh * 0.7); }
          }
          const py = H - (pr - camRow + 1) * rh + rh / 2, hopY = Math.max(0, 1 - (now - hop) / 160) * 10;
          ctx.globalAlpha = now - hurt < 900 && Math.floor(now / 100) % 2 ? 0.35 : 1; emoji(EMO.crossy, pc * cw + cw / 2, py - hopY, rh * 0.8); ctx.globalAlpha = 1;
          requestAnimationFrame(loop);
        })();
      } else if (e.type === 'slice') {
        const thr = []; let tt = 500;
        while (tt < live - 400) { const n = 1 + Math.floor(rng() * 3); for (let k = 0; k < n; k++) thr.push({ t: tt + k * 120, x: 0.15 + rng() * 0.7, vx: (rng() - 0.5) * 0.25, h: 0.65 + rng() * 0.3, bomb: rng() < 0.16, cut: false, emo: rng() }); tt += 650 + Math.floor(rng() * 450); }
        const FLY = 1900, sl = [];
        function posOf(o, now) { const f = (now - o.t) / FLY; return { f: f, x: (o.x + o.vx * f) * W, y: H + 30 - Math.sin(f * Math.PI) * o.h * (H + 30) }; }
        function cut(x, y) { const now = T(); thr.forEach(function (o) { if (o.cut) return; const p = posOf(o, now); if (p.f < 0 || p.f > 1) return; if ((p.x - x) * (p.x - x) + (p.y - y) * (p.y - y) < 34 * 34) { o.cut = true; o.cutAt = now; if (o.bomb) { add(-3); pop('💣 Boom! −3', false); Sfx.play('wrong'); } else { add(1); Sfx.play('splat'); } } }); }
        act = { move: function (x, y) { if (alive()) { sl.push([x, y, T()]); cut(x, y); } }, down: function (x, y) { if (alive()) cut(x, y); } };
        const BOX = [S.box[0], S.coin[0], '🍬', '⭐'];
        (function loop() {
          if (!alive()) return; const now = T(); tick();
          ctx.clearRect(0, 0, W, H);
          thr.forEach(function (o) {
            const p = posOf(o, now); if (p.f < 0 || p.f > 1) return;
            if (o.cut) { const k = (now - o.cutAt) / 400; if (k > 1) return; ctx.globalAlpha = 1 - k; emoji(o.bomb ? '💥' : '✨', p.x, p.y, 40 + k * 20); ctx.globalAlpha = 1; return; }
            emoji(o.bomb ? '💣' : BOX[Math.floor(o.emo * BOX.length)], p.x, p.y, 40);
          });
          while (sl.length && now - sl[0][2] > 160) sl.shift();
          if (sl.length > 1) { ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(sl[0][0], sl[0][1]); for (let i = 1; i < sl.length; i++) ctx.lineTo(sl[i][0], sl[i][1]); ctx.stroke(); }
          requestAnimationFrame(loop);
        })();
      }
    } else if (e.type === 'blast') {
      // ---------- Block Blast style: place pieces, clear full rows and columns ----------
      const N = 8, grid = Array.from({ length: N * N }, function () { return 0; });
      const SHAPES = [[[0, 0]], [[0, 0], [1, 0]], [[0, 0], [0, 1]], [[0, 0], [1, 0], [2, 0]], [[0, 0], [0, 1], [0, 2]], [[0, 0], [1, 0], [0, 1], [1, 1]], [[0, 0], [0, 1], [1, 1]], [[1, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [2, 0], [1, 1]], [[0, 0], [0, 1], [0, 2], [1, 2]], [[0, 0], [1, 0], [2, 0], [3, 0]], [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]], [[0, 0], [1, 0], [1, 1], [2, 1]]];
      const COLS = ['#ff5a6e', '#4c8ff0', '#2fbf71', '#f5c542', '#b36bff', '#ff9f43'];
      let hand = [], sel = 0, combo = 0;
      function deal() { hand = [0, 1, 2].map(function () { return { s: SHAPES[Math.floor(rng() * SHAPES.length)], c: 1 + Math.floor(rng() * COLS.length), used: false }; }); sel = 0; }
      function fits(sh, ox, oy) { return sh.every(function (p) { const x = ox + p[0], y = oy + p[1]; return x >= 0 && y >= 0 && x < N && y < N && !grid[y * N + x]; }); }
      function anyFits() { return hand.some(function (h) { if (h.used) return false; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (fits(h.s, x, y)) return true; return false; }); }
      function place(ox, oy) {
        if (!alive()) return; const h = hand[sel]; if (!h || h.used) return;
        if (!fits(h.s, ox, oy)) { pop('Doesn’t fit there', false); Sfx.play('wrong'); return; }
        h.s.forEach(function (p) { grid[(oy + p[1]) * N + ox + p[0]] = h.c; }); h.used = true; add(h.s.length > 3 ? 1 : 0);
        const rowsF = [], colsF = [];
        for (let y = 0; y < N; y++) { let full = true; for (let x = 0; x < N; x++) if (!grid[y * N + x]) full = false; if (full) rowsF.push(y); }
        for (let x = 0; x < N; x++) { let full = true; for (let y = 0; y < N; y++) if (!grid[y * N + x]) full = false; if (full) colsF.push(x); }
        const lines = rowsF.length + colsF.length;
        rowsF.forEach(function (y) { for (let x = 0; x < N; x++) grid[y * N + x] = 0; }); colsF.forEach(function (x) { for (let y = 0; y < N; y++) grid[y * N + x] = 0; });
        if (lines) { combo++; const pts = lines * 3 + (lines > 1 ? lines * 2 : 0) + (combo > 1 ? combo : 0); add(pts); pop((lines > 1 ? lines + ' LINES! ' : 'Line! ') + '+' + pts + (combo > 1 ? ' 🔥' + combo : ''), true); Sfx.play('correct'); } else { combo = 0; Sfx.play('tap'); }
        if (hand.every(function (x) { return x.used; })) deal(); else { sel = hand.findIndex(function (x) { return !x.used; }); }
        if (!anyFits()) { pop('No room — fresh board!', false); for (let i = 0; i < grid.length; i++) grid[i] = 0; deal(); }
        draw();
      }
      function draw() {
        const g2 = $('#bgrid', m); if (!g2) return;
        g2.innerHTML = grid.map(function (c, i) { return '<button type="button" class="bcell gt" data-i="' + i + '" style="' + (c ? 'background:' + COLS[c - 1] : '') + '" aria-label="Row ' + (Math.floor(i / N) + 1) + ' column ' + (i % N + 1) + '"></button>'; }).join('');
        $all('.bcell', g2).forEach(function (b) { const i = +b.dataset.i; tapBind(b, function () { place(i % N, Math.floor(i / N)); }); b.addEventListener('pointerenter', function () { preview(i % N, Math.floor(i / N)); }); });
        $('#bhand', m).innerHTML = hand.map(function (h, k) {
          const w = Math.max.apply(null, h.s.map(function (p) { return p[0]; })) + 1, hh = Math.max.apply(null, h.s.map(function (p) { return p[1]; })) + 1;
          let cells = ''; for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) { const on = h.s.some(function (p) { return p[0] === x && p[1] === y; }); cells += '<i style="' + (on ? 'background:' + COLS[h.c - 1] : 'visibility:hidden') + '"></i>'; }
          return '<button type="button" class="bpiece gt' + (k === sel ? ' sel' : '') + (h.used ? ' used' : '') + '" data-k="' + k + '"' + (h.used ? ' disabled' : '') + ' aria-label="Piece ' + (k + 1) + '"><span style="grid-template-columns:repeat(' + w + ',1fr)">' + cells + '</span></button>';
        }).join('');
        $all('.bpiece', m).forEach(function (b) { tapBind(b, function () { if (!hand[+b.dataset.k].used) { sel = +b.dataset.k; draw(); } }); });
      }
      function preview(ox, oy) { const h = hand[sel]; $all('.bcell', m).forEach(function (b) { b.classList.remove('pv', 'pvbad'); }); if (!h || h.used) return; const ok = fits(h.s, ox, oy); h.s.forEach(function (p) { const x = ox + p[0], y = oy + p[1]; if (x < N && y < N) { const b = $('.bcell[data-i="' + (y * N + x) + '"]', m); if (b) b.classList.add(ok ? 'pv' : 'pvbad'); } }); }
      m.innerHTML = head + '<p class="muted" style="margin:0">Pick a piece, then tap where its top-left goes. Fill whole rows or columns to clear them!</p><div class="bgrid" id="bgrid"></div><div class="bhand" id="bhand"></div><p class="help">Keys: 1 2 3 pick a piece</p></div>';
      onKeys(function (k) { const n = '123'.indexOf(k); if (n !== -1 && hand[n] && !hand[n].used) { sel = n; draw(); return true; } });
      deal(); draw(); (function loop() { if (!alive()) return; tick(); requestAnimationFrame(loop); })();
    } else if (e.type === 'merge') {
      // ---------- 2048: slide and merge ----------
      const N = 4; let b = Array.from({ length: 16 }, function () { return 0; }), merged = 0;
      function spawn() { const free = []; b.forEach(function (v, i) { if (!v) free.push(i); }); if (!free.length) return; b[free[Math.floor(rng() * free.length)]] = rng() < 0.9 ? 2 : 4; }
      function slide(d) {
        if (!alive()) return; let moved = false, gained = 0;
        for (let k = 0; k < N; k++) {
          const idx = []; for (let j = 0; j < N; j++) idx.push(d === 'l' ? k * N + j : d === 'r' ? k * N + (N - 1 - j) : d === 'u' ? j * N + k : (N - 1 - j) * N + k);
          const vals = idx.map(function (i) { return b[i]; }).filter(Boolean), out = [];
          for (let i = 0; i < vals.length; i++) { if (vals[i] === vals[i + 1]) { out.push(vals[i] * 2); gained += vals[i] * 2; i++; } else out.push(vals[i]); }
          idx.forEach(function (i, j) { const nv = out[j] || 0; if (b[i] !== nv) moved = true; b[i] = nv; });
        }
        if (!moved) return;
        if (gained) { merged += gained; const pts = Math.max(1, Math.round(Math.log2(gained))); add(pts); Sfx.play(gained >= 64 ? 'correct' : 'tap'); if (gained >= 128) pop('+' + gained + '!', true); }
        spawn();
        if (!b.some(function (v) { return !v; }) && !canMove()) { pop('Stuck — fresh board!', false); b = b.map(function () { return 0; }); spawn(); spawn(); }
        draw();
      }
      function canMove() { for (let i = 0; i < 16; i++) { const x = i % N, y = Math.floor(i / N); if (x < N - 1 && b[i] === b[i + 1]) return true; if (y < N - 1 && b[i] === b[i + N]) return true; } return false; }
      function draw() { $('#mgrid', m).innerHTML = b.map(function (v) { return '<div class="mtile v' + Math.min(v, 2048) + '">' + (v ? '<span>' + v + '</span>' : '') + '</div>'; }).join(''); }
      m.innerHTML = head + '<p class="muted" style="margin:0">Swipe (or use the arrows) — matching ' + SEASON.coin[0] + ' numbers merge!</p><div class="mgrid gt" id="mgrid"></div><div class="row" style="justify-content:center;gap:8px"><button type="button" class="btn gt" data-m="l">⬅️</button><button type="button" class="btn gt" data-m="u">⬆️</button><button type="button" class="btn gt" data-m="d">⬇️</button><button type="button" class="btn gt" data-m="r">➡️</button></div></div>';
      const mg = $('#mgrid', m); let msx = 0, msy = 0;
      mg.addEventListener('pointerdown', function (ev) { ev.preventDefault(); msx = ev.clientX; msy = ev.clientY; });
      mg.addEventListener('pointerup', function (ev) { const dx = ev.clientX - msx, dy = ev.clientY - msy; if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return; slide(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : (dy > 0 ? 'd' : 'u')); });
      $all('[data-m]', m).forEach(function (bt) { tapBind(bt, function () { slide(bt.dataset.m); }); });
      onKeys(function (k) { const d = { arrowleft: 'l', a: 'l', arrowright: 'r', d: 'r', arrowup: 'u', w: 'u', arrowdown: 'd', s: 'd' }[k]; if (d) { slide(d); return true; } });
      spawn(); spawn(); draw(); (function loop() { if (!alive()) return; tick(); requestAnimationFrame(loop); })();
    }
  }

  function doTap(b) {
    if (!PL || !PL.view || !PL.view.event || PL.view.event.phase !== 'live') return;
    const e = PL.view.event;
    if (e.type === 'bauble' && e.holder !== PL.view.me.team) return;
    if (e.type === 'build' && e.finished && e.finished.indexOf(PL.view.me.team) !== -1) return;
    if (e.type === 'freeze' && !E.freezeGreen(e.segs, nowMs() - PL.liveStart)) {
      PL.red++; Sfx.play('wrong');
      if (navigator.vibrate) try { navigator.vibrate(120); } catch (x) { /* ignore */ }
      const fs = $('#freeze-score'); if (fs) fs.textContent = (PL.taps - 3 * PL.red);
      return;
    }
    PL.taps++;
    const mt = $('#my-taps'); if (mt) mt.textContent = PL.taps;
    const fs = $('#freeze-score'); if (fs) fs.textContent = (PL.taps - 3 * PL.red);
    if (!reducedMotion()) { b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); }
    Sfx.play('tap');
  }
  function doGrab(b) {
    if (!PL || PL.grabbed || PL.early) return;
    const t = nowMs(), msg = $('#grab-msg');
    if (!PL.goAt || t < PL.goAt || !b.classList.contains('go')) {
      PL.early = true; PL.net.send({ t: 'grab', early: true });
      b.classList.remove('go'); b.classList.add('wait'); b.textContent = 'TOO EARLY!'; Sfx.play('wrong');
      if (msg) msg.textContent = 'Too early! You\'re out this time.';
      return;
    }
    PL.grabbed = true;
    const ms = Math.round(t - (PL.goShownAt || PL.goAt));
    PL.net.send({ t: 'grab', ms: ms });
    b.textContent = ms + 'ms!'; Sfx.play('present');
    if (msg) msg.textContent = 'Grabbed in ' + ms + ' milliseconds!';
  }

  // keyboard for player
  document.addEventListener('keydown', function (e) {
    if (!PL || !PL.view || document.querySelector('.drawer')) return;
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    const base = (PL.mode || '').split(':')[0];
    const k = e.key.toLowerCase();
    if (base === 'challenge' && PL.challenge && !PL.challenge.answered) {
      if (PL.challenge.kind === 'reflex') { if (k === ' ' || k === 'enter') { e.preventDefault(); if (!e.repeat) { const b = $('#stopbtn'); if (b) b.click(); } } return; }
      let idx = ['1', '2', '3', '4'].indexOf(k); if (idx === -1) idx = ['a', 'b', 'c', 'd'].indexOf(k);
      if (idx !== -1 && PL.challenge.options && idx < PL.challenge.options.length && (PL.challenge.kind !== 'memory' || PL.challenge.memDone)) { e.preventDefault(); answer(idx); }
    } else if ((base === 'hype' || base === 'duel') && (k === ' ' || k === 'enter')) {
      e.preventDefault(); if (!e.repeat) { const hb = $('#hypebtn') || $('#duelbtn'); if (hb && !hb.disabled) hb.click(); }
    } else if (base === 'roll' && (k === ' ' || k === 'enter')) {
      e.preventDefault(); if (!e.repeat) { const rb = $('#rollbtn'); if (rb && !rb.disabled) rb.click(); }
    } else if (base === 'present' || base === 'lpresent') {
      const idx = ['1', '2', '3'].indexOf(k); if (idx !== -1) { e.preventDefault(); pickPresent(idx); }
    } else if (base === 'event' && (k === ' ' || k === 'enter')) {
      e.preventDefault(); if (e.repeat) return;
      const tb = $('#tapbtn'), gb = $('#grabbtn');
      if (tb) doTap(tb); else if (gb) doGrab(gb);
    }
  });

  // =====================================================================
  //  HOST (teacher)
  // =====================================================================
  let H = null;
  const LENGTHS = { quick: [4, 30], standard: [8, 40], epic: [12, 45], marathon: [16, 50] };
  const DEFAULT_SETTINGS = { length: 'standard', board: 'random', reactions: true, teamNames: [], mode: 'party', rounds: 8, earnSec: 40, eventFreq: 'lots', teams: 4, durationMin: 10, difficulty: 'mixed', raids: true, events: true, teamChoice: false, safeNames: false, types: { quiz: true, maths: true, words: true, brain: true, reflex: true }, cats: ['xmas', 'general', 'ergs', 'dt'], customText: '' };

  function renderSetup(msg) {
    hostCrest();
    teardownPlayer();
    if (H) teardownHost();
    const s = Object.assign({}, DEFAULT_SETTINGS, load('ergsxmas-settings', {}));
    s.types = Object.assign({}, DEFAULT_SETTINGS.types, s.types || {});
    s.mode = 'party'; // set-up always opens on the Party Board (the other modes are one click away)
    if (!s.dtTopic) { s.dtTopic = true; if (Array.isArray(s.cats) && s.cats.indexOf('dt') === -1) s.cats = s.cats.concat('dt'); } // Digital Technology questions on for everyone once
    const saved = load('ergsxmas-host', null);
    let resumeHtml = '';
    try {
      if (saved && saved.state) {
        const st = JSON.parse(saved.state);
        const age = Date.now() - (st.savedAt || 0);
        if (st.phase !== 'ended' && age < 3 * 3600 * 1000) resumeHtml = '<div class="card row" style="border-color:var(--gold)"><div class="grow"><b>Resume game ' + esc(saved.code) + '?</b><div class="muted">' + st.order.length + ' players · saved ' + Math.round(age / 60000) + ' min ago. Pupils reconnect automatically.</div></div><button class="btn gold" id="resumeBtn" type="button">Resume</button></div>';
      }
    } catch (e) { /* ignore corrupt save */ }
    function seg(id, opts, cur) { return '<div class="seg" id="' + id + '" role="group">' + opts.map(function (o) { return '<button type="button" data-v="' + o[0] + '" aria-pressed="' + (String(cur) === String(o[0])) + '">' + o[1] + '</button>'; }).join('') + '</div>'; }
    function chk(id, on, label) { return '<label class="check"><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + '> <span>' + label + '</span></label>'; }
    app.innerHTML = '<main class="setup">' +
      '<div class="row">' + CREST + '<div class="grow"><h1 style="font-size:2em">ERGS Showdown — teacher set-up</h1><div class="muted">' + esc(SCHOOL) + '</div></div>' + installBtnHtml() + '<button class="btn small" id="backHome" type="button">← Pupil screen</button></div>' +
      (msg ? '<div class="toast bad" role="alert">' + esc(String(msg).replace(/^NET_BLOCKED: (.)/, function (m0, c) { return c.toUpperCase(); })) + '</div>' + (/NET_BLOCKED|Could not (start|open)/.test(msg) ? '<div class="card" id="netcheck"><b>🔌 Connection check</b><div class="muted">Checking what this computer can reach…</div></div>' : '') : '') + resumeHtml +
      '<div class="setup-grid"><section class="card"><h2 style="margin-bottom:14px">The game</h2>' +
      '<div class="field"><span>Season theme</span>' + seg('s-season', [['auto', '✨ Auto — ' + C.SEASONS[C.seasonFor()].emoji + ' ' + C.SEASONS[C.seasonFor()].name + ' right now']].concat(Object.keys(C.SEASONS).map(function (k) { const z = C.SEASONS[k]; return [k, z.emoji + ' ' + z.name]; })), s.season || 'auto') +
        '<div class="help">Changes the names, colours, quiz questions, words and the 3D map. Auto picks the season from today\'s date: Christmas (Dec), Winter (Jan–Feb), Spring & Easter (Mar–Apr), Summer (May–Aug), Autumn (Sep–Nov) and Halloween (late Oct).</div></div>' +
      '<div class="field"><span>Game mode</span>' + seg('s-mode', [['party', '🎲 Party Board — rounds, dice, stars & team games'], ['race', '🛷 Sleigh Race — timed race with surprise team games'], ['marathon', '🏆 Minigame Marathon — back-to-back minigames for points'], ['survival', '💀 Last Team Standing — lose a life if you come last'], ['boss', '👹 Boss Battle — everyone vs the Grinch King']], s.mode) + '<div class="help" id="modeDesc"></div></div>' +
      '<div id="series-opts"><div class="field"><span>Number of minigames</span>' + seg('s-games', [[5, '5 (~10 min)'], [8, '8 (~15 min)'], [10, '10'], [12, '12 (~25 min)'], [16, '16'], [20, '20']], s.games || 8) + '</div>' +
      '<div class="field" id="lives-opt"><span>Lives per team</span>' + seg('s-lives', [[1, '1 ❤️'], [2, '2 ❤️'], [3, '3 ❤️'], [4, '4 ❤️'], [5, '5 ❤️']], s.lives || 3) + '</div></div>' +
      '<div id="party-opts"><div class="field"><span>Game length</span>' + seg('s-len', [['quick', '⚡ Quick · 4 rounds (~10 min)'], ['standard', '🎄 Standard · 8 rounds (~20 min)'], ['epic', '🌟 Epic · 12 rounds (~30 min)'], ['marathon', '🏆 Marathon · 16 rounds (~45 min)'], ['custom', '⚙️ Custom']], s.length || 'standard') + '</div>' +
      '<div id="custom-len"><div class="field"><span>Rounds</span>' + seg('s-rounds', [[3, '3'], [4, '4'], [5, '5'], [6, '6'], [8, '8'], [10, '10'], [12, '12'], [16, '16'], [20, '20']], s.rounds) + '</div>' +
      '<div class="field"><span>Earning time each round</span>' + seg('s-earn', [[20, '20 s'], [30, '30 s'], [40, '40 s'], [60, '60 s'], [90, '90 s']], s.earnSec) + '</div></div>' +
      '<div class="field"><span>Board</span>' + seg('s-board', [['random', '🎰 Surprise me']].concat(Object.keys(E.BOARDS).map(function (k) { return [k, E.BOARDS[k].emoji + ' ' + E.BOARDS[k].name]; })), s.board || 'random') + '<div class="help" id="boardDesc"></div></div></div>' +
      '<div id="race-opts"><div class="field"><span>Game length</span>' + seg('s-dur', [[5, '5 min'], [8, '8 min'], [10, '10 min'], [12, '12 min'], [15, '15 min'], [20, '20 min'], [30, '30 min']], s.durationMin) + '</div>' +
      '<div class="field"><span>Team games</span>' + seg('s-freq', [['lots', 'Lots (about every minute)'], ['some', 'Some (every 2 min)'], ['off', 'Off']], s.events ? s.eventFreq : 'off') + '</div></div>' +
      '<details class="field" id="gamepick"><summary style="font-weight:800;cursor:pointer;min-height:36px">🎮 Minigames in the mix (<span id="gpCount"></span> of ' + E.TEAM_GAMES.length + ')</summary><div class="row" style="gap:8px;margin:8px 0"><button class="btn small" type="button" id="gpAll">Tick all</button><button class="btn small" type="button" id="gpNone">Untick all</button></div><div class="gpgrid">' +
        E.TEAM_GAMES.map(function (k) { const i = E.EVENT_INFO[k], on = !s.gameList || !s.gameList.length || s.gameList.indexOf(k) !== -1; return '<label class="gpitem" title="' + esc(i.blurb) + '"><input type="checkbox" class="gp" value="' + k + '"' + (on ? ' checked' : '') + '> ' + i.emoji + ' ' + esc(i.name.replace('!', '')) + (E.COOP_GAMES[k] ? ' <small class="muted">(whole-class)</small>' : '') + '</label>'; }).join('') + '</div><div class="help">Untick any you don\'t want. Used by every mode.</div></details>' +
      '<div class="field"><span>Number of teams</span>' + seg('s-teams', [[2, '2'], [3, '3'], [4, '4'], [5, '5'], [6, '6']], s.teams) + '</div>' +
      '<div class="field"><span>Year groups</span>' + seg('s-diff', [['junior', 'Years 8–10'], ['mixed', 'Mixed / all years'], ['senior', 'Years 11–14']], s.difficulty) + '</div>' +
      '<div class="field"><span>Play style</span>' + seg('s-raids', [['true', '⚔️ Battle mode (raids & Grinch)'], ['false', '🤝 Kind mode (no stealing)']], s.raids) + '</div>' +
      '<p class="help">Team games: ⚔️ Snowball Fight · ⛄ Snowman Build-Off · 🚦 Freeze! · 🔴 Hot Bauble · 🎁 Present Drop · 😈 Grinch Attack</p>' +
      chk('s-choice', s.teamChoice, '<b>Pupils pick their own team</b> (otherwise teams are balanced automatically)') +
      '<div class="field" style="margin-top:6px"><span>Pupil names</span>' + seg('s-names', [['typed', '✍️ Pupils type their name'], ['festive', '🎄 Festive generator'], ['film', '🎬 Film characters'], ['funny', '🤪 Funny names']], s.nameMode || (s.safeNames ? 'festive' : 'typed')) + '<div class="help" id="namesDesc"></div>' +
        '<label class="field" style="margin:8px 0 0"><span>Extra words to block (optional)</span><input type="text" id="s-extra" maxlength="400" placeholder="e.g. staff nicknames, class in-jokes — separated by commas" value="' + esc((s.extraBlock || []).join(', ')) + '"></label>' +
        '<div class="help">Rude words, slurs, joke names (Mike Hunt…), 1337-speak and spaced-out spellings are already blocked. Blocked names are swapped for a generated one.</div></div>' +
      '<div class="field" style="margin-top:6px"><span>School colours</span><div class="row"><label class="row" style="gap:8px">Accent <input type="color" id="s-accent" value="' + esc((s.colors && s.colors.accent) || '#f5c542') + '"></label><label class="row" style="gap:8px">Background <input type="color" id="s-base" value="' + esc((s.colors && s.colors.base) || '#0b1838') + '"></label><button class="btn small" type="button" id="s-colreset">Reset</button></div>' +
        '<div class="help">Pupils\' screens follow these colours too.</div>' +
        '<div class="row" style="margin-top:8px;gap:8px"><label class="btn small" for="s-crest" style="cursor:pointer">🛡️ Upload school crest…</label><input type="file" id="s-crest" accept="image/png,image/jpeg,image/webp" class="sr-only"><button class="btn small" type="button" id="s-crestreset">Use default crest</button><span class="help" id="crestMsg" role="status"></span></div>' +
        '<div class="help">The crest is saved on this computer and shown on the big screen.</div></div>' +
      '<div class="field" style="margin-top:6px"><span>Big-screen graphics</span>' + seg('s-gfx', [['3d', '✨ 3D board (recommended)'], ['2d', '🖥️ 2D board (older PCs)']], s.graphics || '3d') + '<div class="help">3D needs a reasonably modern PC; it lowers its own quality if things get slow, and falls back to 2D automatically if 3D isn\'t supported. Pupils\' devices always use the lighter 2D view.</div></div>' +
      '<div class="field" style="margin-top:6px"><span>Board twists (Party Board)</span>' +
        chk('s-hype', s.hype !== false, '<b>📣 Cheer &amp; Jinx</b> — while a captain rolls, their team mashes CHEER and everyone else mashes JINX to push the dice up or down (±2)') +
        chk('s-duels', s.duels !== false, '<b>⚔️ Snowball Duels</b> — land on another team and both teams have a 6-second throw-off') +
        chk('s-cards', s.cards !== false, '<b>🃏 Round cards</b> — a surprise twist each round: Star Sale, Backwards Round, Turbo Dice, Runaway Star…') + '</div>' +
      chk('s-react', s.reactions !== false, '<b>Emoji reactions</b> — pupils can send 🎉😂😱 that float up the big screen') +
      '<details style="margin-top:8px"><summary style="font-weight:800;cursor:pointer;min-height:36px">🏷️ Name the teams (forms, houses…)</summary><div class="teamnames">' + E.TEAM_DEFS.map(function (t, i) { return '<label class="field" style="margin:0"><span style="color:' + t.color + '">' + t.emblem + ' Team ' + (i + 1) + '</span><input type="text" id="tn' + i + '" maxlength="14" placeholder="' + esc(t.name) + '" value="' + esc((s.teamNames || [])[i] || '') + '"></label>'; }).join('') + '</div></details>' +
      '</section><section class="card"><h2 style="margin-bottom:14px">Challenges</h2>' +
      '<p class="help" style="margin-top:0">Pupils beat a quick challenge to earn each present. Mix and match:</p>' +
      chk('t-maths', s.types.maths, '🔢 Quick maths') + chk('t-words', s.types.words, '🔤 Word scrambles & odd one out') + chk('t-brain', s.types.brain, '🧠 Memory flash & quick count') + chk('t-reflex', s.types.reflex, '🛷 Reflex: Sleigh Stop') + chk('t-quiz', s.types.quiz, '❓ Quiz questions') +
      '<div class="field" style="margin-top:8px"><span>Quiz topics</span><div class="row">' + chk('c-xmas', s.cats.indexOf('xmas') !== -1, 'Christmas') + chk('c-general', s.cats.indexOf('general') !== -1, 'General knowledge') + chk('c-ergs', s.cats.indexOf('ergs') !== -1, 'ERGS & Fermanagh') + chk('c-dt', s.cats.indexOf('dt') !== -1, '💻 Digital Technology') + '</div></div>' +
      '<details><summary style="font-weight:800;cursor:pointer;min-height:36px">➕ Add your own quiz questions (optional)</summary>' +
      '<p class="help">One per line: <code>Question | right answer | wrong | wrong | wrong</code>. These are saved on this computer for next year.</p>' +
      '<textarea id="s-custom" rows="6" placeholder="Which ERGS teacher has run the most Christmas jumper days? | Mr Smith | Mrs Jones | Dr Brown">' + esc(s.customText || '') + '</textarea><div id="customMsg" class="help" role="status"></div></details>' +
      '</section></div>' +
      '<div class="row" style="justify-content:center"><button class="btn gold big" id="openRoom" type="button">🎄 Open the game room</button><button class="iconbtn" id="gear" type="button" aria-label="Sound and accessibility settings">⚙️</button></div>' +
      hallOfFame() +
      '<p class="help center">Put this screen on the projector. Pupils join on their own devices with the code shown next. ' + connectionNote() + '</p>' +
      '</main>';
    $('#gear').onclick = openPrefs;
    bindInstall(app);
    $('#backHome').onclick = function () { history.replaceState(null, '', location.pathname + (NET_Q ? '?' + NET_Q.slice(1) : '')); renderHome(); };
    function showMode() {
      const md = segVal('s-mode') || 'party', MD = E.MODES[md] || {}, series = !!MD.series, party = md === 'party';
      $('#party-opts').classList.toggle('hide', !party); $('#race-opts').classList.toggle('hide', md !== 'race'); $('#series-opts').classList.toggle('hide', !series); $('#lives-opt').classList.toggle('hide', md !== 'survival');
      $('#modeDesc').textContent = MD.desc || (party ? 'Mario Party-style: earn snowflakes, roll the dice, buy stars, then a team minigame every round.' : 'A timed race: earn snowflakes and team minigames pop up along the way.');
      $('#gpCount').textContent = $all('.gp:checked').length;
      $('#custom-len').classList.toggle('hide', segVal('s-len') !== 'custom');
      const b = E.BOARDS[segVal('s-board')]; $('#boardDesc').textContent = b ? b.desc : 'A different board is picked each game.';
      const nm = segVal('s-names'); const ex = { typed: 'Pupils type their own first name or nickname (rude words are filtered and you can rename anyone).', festive: 'e.g. "Jolly Penguin", "Frosty Yeti". Hover a name in the lobby to see who it is.', film: 'e.g. "Buzz Lightyear #42", "Kevin the Minion #106". Hover a name in the lobby to see who it is.', funny: 'e.g. "Minion #106", "Captain Wobblebottom". Hover a name in the lobby to see who it is.' };
      $('#namesDesc').textContent = ex[nm] || '';
    }
    $all('.gp').forEach(function (c) { c.onchange = showMode; });
    $('#gpAll').onclick = function () { $all('.gp').forEach(function (c) { c.checked = true; }); showMode(); };
    $('#gpNone').onclick = function () { $all('.gp').forEach(function (c) { c.checked = false; }); showMode(); };
    $all('.seg').forEach(function (g) { $all('button', g).forEach(function (b) { b.onclick = function () { $all('button', g).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); showMode(); }; }); });
    let curSeason = C.resolveSeason(s.season || 'auto');
    function previewSeason() {
      const sid = C.resolveSeason(segVal('s-season') || 'auto');
      if (sid === curSeason && RESKIN.id === sid) return;
      const prevCols = C.SEASONS[curSeason].colors, A = $('#s-accent'), B = $('#s-base');
      const untouched = (A.value.toLowerCase() === prevCols.accent && B.value.toLowerCase() === prevCols.base) || (A.value.toLowerCase() === C.SEASONS.christmas.colors.accent && B.value.toLowerCase() === C.SEASONS.christmas.colors.base);
      curSeason = sid; useSeason(sid);
      if (untouched) { A.value = C.SEASONS[sid].colors.accent; B.value = C.SEASONS[sid].colors.base; }
      applyTheme({ accent: A.value, base: B.value });
    }
    $all('#s-season button').forEach(function (b) { const prev = b.onclick; b.onclick = function () { if (prev) prev(); previewSeason(); }; });
    showMode();
    useSeason(curSeason);
    { const tc = themeFor(s.colors, curSeason); $('#s-accent').value = tc.accent; $('#s-base').value = tc.base; applyTheme(tc); }
    ['#s-accent', '#s-base'].forEach(function (id) { $(id).addEventListener('input', function () { applyTheme({ accent: $('#s-accent').value, base: $('#s-base').value }); }); });
    if ($('#netcheck')) runNetCheck($('#netcheck'));
    $('#s-crest').addEventListener('change', function (e) { const f = e.target.files && e.target.files[0]; crestFromFile(f, function (err) { $('#crestMsg').textContent = err || '✓ Crest saved'; }); e.target.value = ''; });
    $('#s-crestreset').onclick = function () { try { localStorage.removeItem('ergs.crest'); } catch (e) { /* ignore */ } useCrest(''); $('#crestMsg').textContent = 'Default crest restored'; };
    $('#s-colreset').onclick = function () { const c2 = C.SEASONS[curSeason].colors; $('#s-accent').value = c2.accent; $('#s-base').value = c2.base; applyTheme(c2); };
    const ta = $('#s-custom');
    ta.oninput = function () { const p = C.parseCustom(ta.value); $('#customMsg').textContent = p.questions.length + ' question' + (p.questions.length === 1 ? '' : 's') + ' ready' + (p.errors.length ? ' · ' + p.errors[0] : ''); };
    ta.oninput();
    $('#openRoom').onclick = function () {
      const st = readSetup();
      if (!st) return;
      save('ergsxmas-settings', st);
      Sfx.on = prefs.sound !== false; Sfx.ensure();
      startHost(st, null);
    };
    const hc = $('#hofClear'); if (hc) hc.onclick = function () { if (window.confirm('Clear every past result?')) { save('ergsxmas-hof', []); renderSetup(); } };
    const rb = $('#resumeBtn'); if (rb) rb.onclick = function () { Sfx.on = prefs.sound !== false; Sfx.ensure(); startHost(null, saved); };
  }
  function hallOfFame() {
    const hof = load('ergsxmas-hof', []);
    if (!hof.length) return '';
    return '<details class="card"><summary style="font-weight:800;cursor:pointer;min-height:36px">🏆 Hall of Fame — ' + hof.length + ' game' + (hof.length === 1 ? '' : 's') + ' played on this computer</summary><div class="hof" style="margin-top:10px">' +
      hof.slice(0, 12).map(function (h) { const d = new Date(h.at); return '<div class="row"><b>' + esc(h.emblem || '🏆') + ' ' + esc(h.winner) + '</b><span class="muted">' + (h.mode === 'party' ? '⭐ ' + h.stars + ' · ' + esc(h.board || '') : h.mode === 'race' || !h.mode ? '🛷 ' + fmtNum(h.score) : esc((h.modeEmoji || '🏆') + ' ' + ((E.MODES[h.mode] || {}).name || ''))) + '</span><span class="grow"></span><span class="muted">' + h.players + ' players' + (h.mvp ? ' · 👑 ' + esc(h.mvp) : '') + ' · ' + d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) + '</span></div>'; }).join('') +
      '</div><button class="btn small" type="button" id="hofClear" style="margin-top:10px">Clear Hall of Fame</button></details>';
  }
  function connectionNote() {
    const m = Net.mode();
    if (m === 'firebase') return 'Connection: school network mode (Firebase).';
    if (m === 'local') return 'Connection: this-browser test mode.';
    return 'Connection: direct (peer-to-peer).';
  }
  function segVal(id) { const b = $('#' + id + ' button[aria-pressed=true]'); return b ? b.dataset.v : null; }
  function readSetup() {
    const types = { quiz: $('#t-quiz').checked, maths: $('#t-maths').checked, words: $('#t-words').checked, brain: $('#t-brain').checked, reflex: $('#t-reflex').checked };
    if (!Object.keys(types).some(function (k) { return types[k]; })) { announce('Pick at least one challenge type', true); $('#t-maths').focus(); alertBox('Please tick at least one type of challenge.'); return null; }
    const cats = ['xmas', 'general', 'ergs', 'dt'].filter(function (c) { return $('#c-' + c).checked; });
    const len = segVal('s-len') || 'standard';
    const preset = LENGTHS[len];
    const mode = segVal('s-mode') || 'party', isSeries = !!(E.MODES[mode] && E.MODES[mode].series);
    const picked = $all('.gp:checked').map(function (c) { return c.value; });
    if (!picked.length) { alertBox('Please tick at least one minigame.'); $('#gamepick').open = true; return null; }
    const games = +segVal('s-games') || 8;
    return {
      length: len, season: segVal('s-season') || 'auto', colors: (function () { const sc = C.SEASONS[C.resolveSeason(segVal('s-season') || 'auto')].colors, a = $('#s-accent').value.toLowerCase(), b = $('#s-base').value.toLowerCase(); return a === sc.accent && b === sc.base ? { accent: C.SEASONS.christmas.colors.accent, base: C.SEASONS.christmas.colors.base } : { accent: a, base: b }; })(), graphics: segVal('s-gfx') || '3d', board: segVal('s-board') || 'random', reactions: $('#s-react').checked, hype: $('#s-hype').checked, duels: $('#s-duels').checked, cards: $('#s-cards').checked, teamNames: E.TEAM_DEFS.map(function (_, i) { return $('#tn' + i).value.trim(); }),
      durationMin: +segVal('s-dur') || 10, teams: +segVal('s-teams') || 4, difficulty: segVal('s-diff') || 'mixed', raids: segVal('s-raids') !== 'false',
      mode: mode, games: games, lives: +segVal('s-lives') || 3, gameList: picked.length === E.TEAM_GAMES.length ? [] : picked,
      rounds: isSeries ? games : preset ? preset[0] : (+segVal('s-rounds') || 8), earnSec: preset ? preset[1] : (+segVal('s-earn') || 40), eventFreq: segVal('s-freq') === 'some' ? 'some' : 'lots',
      events: segVal('s-freq') !== 'off', teamChoice: $('#s-choice').checked, nameMode: segVal('s-names') || 'typed', extraBlock: $('#s-extra').value.split(',').map(function (w) { return w.trim(); }).filter(Boolean).slice(0, 40), types: types, cats: cats.length ? cats : ['xmas', 'general', 'ergs', 'dt'], customText: $('#s-custom').value,
    };
  }
  function alertBox(text) { const d = document.createElement('div'); d.className = 'toasts'; d.innerHTML = '<div class="toast warn" role="alert">' + esc(text) + '</div>'; document.body.appendChild(d); setTimeout(function () { d.remove(); }, text.length > 90 ? 9000 : 3500); }
  function engineSettings(st) {
    const custom = C.parseCustom(st.customText || '').questions;
    return { season: st.season || 'auto', colors: st.colors, graphics: st.graphics || '3d', board: st.board, reactions: st.reactions, hype: st.hype, duels: st.duels, cards: st.cards, games: st.games, lives: st.lives, gameList: st.gameList, teamNames: st.teamNames, mode: st.mode, rounds: st.rounds, earnSec: st.earnSec, eventFreq: st.eventFreq, teams: st.teams, durationMin: st.durationMin, difficulty: st.difficulty, raids: st.raids, events: st.events, teamChoice: st.teamChoice, nameMode: st.nameMode, extraBlock: st.extraBlock || [], types: st.types, cats: st.cats, custom: custom };
  }

  function teardownHost() {
    try { sessionStorage.removeItem('ergs.hostLive'); } catch (e) { /* ignore */ }
    if (!H) return;
    if (H.b3d) { try { H.b3d.dispose(); } catch (e) { /* ignore */ } H.b3d = null; }
    clearInterval(H.loop);
    try { H.net && H.net.close(); } catch (e) { /* ignore */ }
    Sfx.stopMusic();
    if (H.wake) { try { H.wake.release(); } catch (e) { /* ignore */ } }
    Snow.setIntensity(1);
    H = null;
  }

  function runNetCheck(box) {
    if (!Net.check) return;
    Net.check().then(function (list) {
      const ok = function (n) { return list.filter(function (c) { return c.need === n && c.ok; }).length; };
      const peerOk = ok('peer') && ok('peer-lib');
      let advice;
      if (Net.mode() === 'firebase') {
        if (ok('fb-lib') && ok('fb')) advice = 'This computer can reach Firebase, so the game should work here. Press <b>Open the game room</b> again — it now uses the connection method that works on the school network. If it keeps failing, the network is very slow right now: try again in a minute, or host from a laptop on a mobile hotspot.';
        else advice = 'This computer can’t reach ' + (ok('fb-lib') ? 'the game database' : 'Google’s Firebase scripts (gstatic.com)') + '. Ask your C2k/IT contact to allow <b>*.firebasedatabase.app</b> and <b>www.gstatic.com</b>, or host from a laptop on a mobile hotspot for now.';
      } else if (peerOk) advice = 'Everything the game needs is reachable now. Press <b>Open the game room</b> again. If it still fails, the filter may be blocking the live link (WebSockets) even though the site answers — ask C2k/IT to allow <b>0.peerjs.com</b>, or set up school network mode (Firebase) from the teacher guide.';
      else if (!ok('peer') && ok('fb-lib') && ok('fb')) advice = 'This computer can’t reach the game link server, but it <b>can</b> reach Firebase — so school network mode (Firebase, in the teacher guide) will work here.';
      else if (!ok('peer')) advice = 'This computer can’t reach the game link server. Ask your C2k/IT contact to allow <b>0.peerjs.com</b>, or set up school network mode (Firebase) from the teacher guide. Until then, you can host from a laptop or phone on another connection (such as a mobile hotspot).';
      else advice = 'The game’s own files didn’t load. Check this computer is online, then press <b>Ctrl+F5</b> to reload.';
      box.innerHTML = '<b>🔌 Connection check</b><ul style="margin:6px 0 8px;padding-left:20px">' + list.map(function (c) { return '<li>' + (c.ok ? '✅ ' : '❌ ') + esc(c.name) + (c.ok ? '' : ' — blocked') + '</li>'; }).join('') + '</ul><div class="muted">' + advice + '</div>';
    });
  }

  function autoResume(saved, st) {
    const wasPaused = !!st.paused;
    Sfx.on = prefs.sound !== false;
    startHost(null, saved, 0, function (g) { if (!wasPaused && g.phase === 'play' && g.paused) g.pause(false); });
  }
  function startHost(st, saved, attempt, onReady) {
    hostCrest();
    attempt = attempt || 0;
    app.innerHTML = '<main class="home"><div class="waiting">' + CREST + '<h2>Opening the game room…</h2><p class="muted" id="openmsg"></p></div></main>';
    let hostId = load('ergsxmas-hostid', null); if (!hostId) { hostId = rid(12); save('ergsxmas-hostid', hostId); }
    const code = saved ? saved.code : String(100000 + Math.floor(Math.random() * 900000));
    const game = saved ? E.HostGame.restore(saved.state) : new E.HostGame(engineSettings(st), { code: code });
    const h = { game: game, code: code, net: null, lastFlush: 0, lastFull: 0, key: '', lastSave: 0, seenFeed: game.feedId, lastRender: 0, panel: 'feed', dragging: false, tokSig: '' };
    // never a silent wait: say what's happening while the connection comes up
    const openTick = setTimeout(function () { const m = $('#openmsg'); if (m && !h.net) m.textContent = 'Still connecting… the school network can be slow, this can take up to 20 seconds.'; }, 6000);
    Net.host(code, { hostId: hostId, onMsg: function (pid, m) { if (H === h) { const before = game.activeList().length; game.handle(pid, m); if (game.activeList().length > before) Sfx.play('join'); } } })
      .then(function (net) {
        clearTimeout(openTick); h.net = net; H = h;
        if (onReady) { try { onReady(game); } catch (e) { /* ignore */ } }
        history.replaceState(null, '', location.pathname + '?host' + NET_Q);
        h.loop = setInterval(hostLoop, 100);
        useSeason(game.season); applyTheme(themeFor(game.settings.colors, game.season));
        if (game.settings.graphics !== '2d') loadThree().then(function (ok) { if (!ok && H === h) h.no3d = true; else if (H === h && game.phase === 'play') h.key = ''; });
        try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(function (w) { if (H === h) h.wake = w; }).catch(function () {}); } catch (e) { /* ignore */ }
        if (game.phase === 'lobby' && Sfx.on) Sfx.startMusic();
        hRender(true);
      })
      .catch(function (e) {
        clearTimeout(openTick);
        if (e && e.message === 'CODE_TAKEN') {
          if (saved && attempt < 12) { const m = $('#openmsg'); if (m) m.textContent = 'Reclaiming code ' + code + '… (' + (attempt + 1) + ')'; setTimeout(function () { startHost(st, saved, attempt + 1); }, 3000); return; }
          if (!saved && attempt < 4) { startHost(st, null, attempt + 1); return; }
        }
        renderSetup((e && e.message) || 'Could not open the game room. Check the internet connection.');
      });
  }

  // The teacher's loop is split into the game step and the drawing, each guarded. A drawing error never stops the game
  // (the screen is simply rebuilt); if the game step keeps failing, the game is saved, the page reloads and resumes
  // itself from the save (skipping any half-played team game) — pupils reconnect on their own.
  function hostLoop() {
    const h = H; if (!h) return;
    try { hostStep(h); h.errs = 0; }
    catch (e) { h.errs = (h.errs || 0) + 1; try { console.error('host step', e); } catch (x) { /* ignore */ } if (h.errs >= 5) hostRecover(h, 'game'); return; }
    try { hRender(false); h.rerrs = 0; }
    catch (e) { h.rerrs = (h.rerrs || 0) + 1; h.key = ''; try { console.error('host draw', e); } catch (x) { /* ignore */ } if (h.rerrs >= 30) hostRecover(h, 'screen'); }
  }
  function hostRecover(h, why) {
    let last = 0; try { last = +sessionStorage.getItem('ergs.hostRecoverAt') || 0; } catch (e) { /* ignore */ }
    if (Date.now() - last < 30000) { h.errs = 0; h.rerrs = 0; return; } // just recovered: don't loop, keep trying in place
    try { save('ergsxmas-host', { code: h.code, state: h.game.serialize() }); } catch (e) { /* keep the last good save (made every 2 s) */ }
    try { sessionStorage.setItem('ergs.hostRecoverAt', String(Date.now())); sessionStorage.setItem('ergs.hostLive', '1'); sessionStorage.setItem('ergs.hostWhy', why); } catch (e) { /* ignore */ }
    location.reload();
  }
  function hostStep(h) {
    const g = h.game, t = Date.now();
    // tell the teacher if the big screen itself has lost its connection (it resends everything once it's back)
    const down = !!(h.net && h.net.isUp && !h.net.isUp());
    if (down !== !!h.downShown) {
      h.downShown = down; let b = $('#hostconn');
      if (!b) { b = document.createElement('div'); b.id = 'hostconn'; b.className = 'hostconn'; b.setAttribute('role', 'status'); document.body.appendChild(b); }
      b.textContent = '📡 Reconnecting to pupils’ phones…'; b.style.display = down ? '' : 'none';
    }
    // how many pupils are on the direct school-network link (the rest use short web requests)
    if (h.net && h.net.directCount && (!h.lanAt || t - h.lanAt > 1000)) {
      h.lanAt = t; const n = h.net.directCount(), tot = g.activeList().filter(function (p) { return p.online; }).length;
      let lp = $('#lanpill'); if (!lp) { lp = document.createElement('div'); lp.id = 'lanpill'; lp.className = 'lanpill'; document.body.appendChild(lp); }
      const txt = tot ? (n ? '⚡ ' + n + ' of ' + tot + ' on the direct school link' : '🌐 ' + tot + ' connected by web requests') : '';
      if (lp.textContent !== txt) lp.textContent = txt; lp.style.display = txt ? '' : 'none';
    }
    g.tick();
    // Whenever the game moves on (event starts/changes/ends, board stage or turn changes, phase changes) EVERY pupil gets a
    // fresh view at once: their personal copy of the event must be cleared even if nothing else changed for them.
    const ev = g.event, tv = g.turn;
    const sig = g.phase + '|' + (g.stage || '') + '|' + (g.round || 0) + '|' + (ev ? ev.type + ':' + ev.phase + ':' + ev.startedAt : '-') + '|' + (tv ? (tv.team + ':' + tv.sub) : '-') + '|' + (g.paused ? 1 : 0);
    if (sig !== h.sig) { h.sig = sig; g.allDirty = true; }
    if (t - h.lastFull > 5000) { g.allDirty = true; h.lastFull = t; } // backstop: everyone re-checked every 5 s (only real changes are sent)
    if (t - h.lastFlush >= 150) {
      h.lastFlush = t;
      const out = g.flush();
      if (h.net.publish) h.net.publish(Object.assign(g.common(), { hb: Math.floor(t / 2500) })); // Firebase: shared data goes out once; hb = 'still here' heartbeat for pupils' watchdog
      Object.keys(out).forEach(function (pid) { h.net.send(pid, out[pid]); });
    }
    if (t - h.lastSave > 2000) { h.lastSave = t; save('ergsxmas-host', { code: h.code, state: g.serialize() }); }
    try { sessionStorage.setItem('ergs.hostLive', g.phase === 'ended' ? '' : '1'); } catch (e) { /* ignore */ }
    // feed sounds
    if (g.feedId !== h.seenFeed) {
      g.feed.filter(function (f) { return f.id > h.seenFeed; }).forEach(function (f) { if (f.kind === 'raid') Sfx.play('splat'); else if (f.kind === 'jackpot') Sfx.play('present'); else if (f.kind === 'event') Sfx.play('event'); });
      h.seenFeed = g.feedId;
    }
  }

  function hostKey() {
    const g = H.game;
    let k = g.phase;
    if (g.phase === 'play') {
      k += (g.paused ? ':paused' : '') + (g.event ? ':ev:' + g.event.type + ':' + g.event.phase + ':' + g.event.startedAt + (g.event.type === 'bauble' && g.event.phase === 'live' ? ':' + g.event.holder : '') : '') + ':' + H.panel;
      if (g.isParty()) k += ':st:' + g.stage + ':' + g.round + ':' + (g.turn ? g.turn.team + g.turn.sub + g.turnIdx : '');
      if (g.isSeries() && g.series) k += ':ss:' + g.stage + ':' + g.series.game;
    }
    return k;
  }

  function hRender(force) {
    const h = H; if (!h) return;
    const g = h.game;
    const key = hostKey();
    const t = Date.now();
    if (force || key !== h.key) {
      const prevPhase = h.key.split(':')[0];
      const keepBoard = h.key.split(':st:')[0] === key.split(':st:')[0] && g.phase === 'play' && g.isParty() && ($('#board') || $('#board3d'));
      h.key = key;
      if (g.phase !== 'lobby') Sfx.stopMusic();
      if (keepBoard) hBoardCenter(); // only the middle of the board changes
      else if (g.phase === 'lobby') hLobby(); else if (g.phase === 'countdown') hCountdown(); else if (g.phase === 'play') hPlay(); else hEnded(prevPhase !== 'ended');
      g.hostDirty = true;
    }
    // per-frame updates
    const tm = $('#htimer');
    if (tm) {
      if (g.isSeries() && g.series) { tm.textContent = 'Game ' + Math.min(g.settings.rounds, g.series.game + (g.stage === 'gap' ? 1 : 0)) + '/' + g.settings.rounds; tm.classList.remove('low'); }
      else if (g.isParty()) { tm.textContent = g.stage === 'earn' && !g.event ? fmtTime(g.remaining()) : 'Round ' + g.round + '/' + g.settings.rounds; tm.classList.toggle('low', g.stage === 'earn' && !g.event && g.remaining() <= 10000); }
      else { const rem = g.remaining(); tm.textContent = fmtTime(rem); tm.classList.toggle('low', g.phase === 'play' && rem <= E.GOLDEN_MS); }
    }
    const bt = $('#bc-timer'); if (bt) bt.textContent = fmtTime(g.remaining());
    const cd = $('#hcount'); if (cd) { const s = Math.max(1, Math.ceil((g.countdownEnds - t) / 1000)); if (cd.textContent !== String(s)) { cd.textContent = s; Sfx.play('tick'); } }
    const evl = $('#ev-left'); if (evl && g.event) { const s = Math.max(0, Math.ceil((g.clock() - 0 > 0 ? g.event.phaseEnds - g.clock() : 0) / 1000)); if (evl.textContent !== String(s)) evl.textContent = s; }
    if (g.event && g.event.phase === 'live' && g.event.type === 'drop') { const dm = $('#drop-msg'); if (dm) { const go = t >= g.event.liveAt + g.event.goDelay; dm.textContent = go ? 'GRAB!' : 'Wait for it…'; dm.style.color = go ? '#2fbf71' : '#ff5d6c'; } }
    if (g.event && g.event.phase === 'live' && g.event.type === 'freeze') {
      const lt = $('#ev-light'); if (lt) { const green = E.freezeGreen(g.event.segs, g.clock() - g.event.liveAt); if (lt.dataset.g !== String(green)) { lt.dataset.g = String(green); lt.style.background = green ? '#2fbf71' : '#e0313f'; lt.textContent = green ? 'TAP!' : 'FREEZE!'; Sfx.play(green ? 'go' : 'tick'); } }
    }
    if (g.turn) {
      const dl = $('#bc-left'); if (dl) dl.textContent = Math.max(0, Math.ceil((g.turn.ends - g.clock()) / 1000));
      const df = $('#bc-dice'); if (df && (g.turn.sub === 'roll' || g.turn.sub === 'hype')) df.textContent = 1 + Math.floor(Math.random() * 6);
      const tg = $('#bc-tug'); if (tg && (g.turn.sub === 'roll' || g.turn.sub === 'hype') && g.hypeOn()) { const h2 = hypeTugHtml(g.hypeStats(), true); if (tg._h !== h2) { tg._h = h2; tg.innerHTML = h2; } }
      if (g.turn.sub === 'duel' && g.turn.duel) {
        const av = g.duelAvgs(), db = $('#bc-duel'); if (db) { const h2 = duelBarsHtml({ a: g.turn.duel.a, b: g.turn.duel.b, avgA: av[0], avgB: av[1] }, true); if (db._h !== h2) { db._h = h2; db.innerHTML = h2; } }
        const go = $('#bc-duel-go'); if (go) { const s2 = Math.ceil((g.turn.duel.live - g.clock()) / 1000); const txt = s2 > 0 ? 'Get ready… ' + s2 : 'THROW! ' + Math.max(0, Math.ceil((g.turn.duel.ends - g.clock()) / 1000)) + 's'; if (go.textContent !== txt) { go.textContent = txt; if (s2 === 0 || txt.indexOf('THROW! 6') === 0) Sfx.play('go'); } }
      }
    }
    if (g.phase === 'play' && g.isParty()) { if (H.b3d && $('#board3d')) feed3D(); else hBoardTokens(); }
    if (H.b3d) H.b3d.setActive(!!$('#board3d') && !g.paused && !g.event && !document.hidden);
    Snow.setSuspended(!!(H.b3d && $('#board3d') && !g.event));
    spawnReactions();
    if (g.isSeries() && g.stage === 'gap' && g.series) {
      const sl = $('#ss-left'); if (sl) { const v2 = String(Math.max(0, Math.ceil(g.remaining() / 1000))); if (sl.textContent !== v2) { sl.textContent = v2; if (+v2 <= 3 && +v2 > 0) Sfx.play('tick'); } }
      const ro = $('#ssRoul');
      if (ro && !ro.classList.contains('landed')) {
        const since = t - (H.ssAt || t);
        if (since < 1600) { if (!ro._last || t - ro._last > 90) { ro._last = t; const pool = E.TEAM_GAMES; const k2 = pool[Math.floor(Math.random() * pool.length)]; ro.textContent = E.EVENT_INFO[k2].emoji + ' ' + E.EVENT_INFO[k2].name; } }
        else { ro.classList.add('landed'); const nx = E.EVENT_INFO[g.series.next]; if (nx) ro.textContent = nx.emoji + ' ' + nx.name; $all('.ss-after').forEach(function (x) { x.classList.remove('hide'); }); Sfx.play('event'); }
      }
    }
    const rl = $('#roulette');
    if (rl && g.event) { const since = t - g.event.startedAt; if (since < 1700) { if (!rl._last || t - rl._last > 90) { rl._last = t; const pool = E.TEAM_GAMES; const k = pool[Math.floor(Math.random() * pool.length)]; rl.textContent = E.EVENT_INFO[k].emoji + ' ' + E.EVENT_INFO[k].name; Sfx.play('tick'); } } else if (!rl.classList.contains('landed')) { rl.classList.add('landed'); rl.textContent = E.EVENT_INFO[g.event.type].emoji + ' ' + E.EVENT_INFO[g.event.type].name; Sfx.play('event'); $all('.after-roulette').forEach(function (x) { x.classList.remove('hide'); }); } }
    if (g.event && g.event.type === 'minds' && g.event.phase === 'live') { const q = Math.min(E.MINDS_Q - 1, Math.max(0, Math.floor((g.clock() - g.event.liveAt - 500) / ((E.EVENT_INFO.minds.live - 1000) / E.MINDS_Q)))); const mq = $('#ev-mq'); if (mq && mq.dataset.q !== String(q)) { mq.dataset.q = String(q); const o = C.OPINIONS[g.event.qs[q]]; mq.innerHTML = '<div class="badge">Question ' + (q + 1) + ' of ' + E.MINDS_Q + '</div><div class="mindsq">' + esc(o[0]) + '</div><div class="mindopts">' + o[1].map(function (a, i) { return '<div style="background:' + ['#d7263d', '#2463c9', '#c48a00', '#168447'][i] + '">' + SHAPES[i] + ' ' + esc(a) + '</div>'; }).join('') + '</div>'; } }
    Snow.setIntensity(g.isBlizzard() ? 3 : 1);
    if (!g.hostDirty || t - h.lastRender < 200) return;
    h.lastRender = t; g.hostDirty = false;
    if (g.phase === 'lobby') hLobbyUpdate();
    if (g.phase === 'play') hPlayUpdate();
  }

  function hTop(extra) {
    const g = H.game;
    return '<header class="htop"><div class="brand">' + CREST + '<div><h1>' + seasonTitleHtml('style="color:var(--gold)"') + '</h1><div class="sub">' + esc(SCHOOL) + ' · ERGS Showdown ' + YEAR + '</div></div></div><div class="grow"></div>' + (extra || '') +
      (g.phase !== 'lobby' && g.phase !== 'ended' ? '<div class="joinchip">Join with code<b>' + esc(H.code) + '</b></div>' : '') +
      '<button class="iconbtn" id="hsound" type="button" aria-label="Sound on or off" aria-pressed="' + Sfx.on + '">' + (Sfx.on ? '🔊' : '🔇') + '</button></header>';
  }
  function bindTop() {
    const b = $('#hsound'); if (b) b.onclick = function () { Sfx.on = !Sfx.on; prefs.sound = Sfx.on; save('ergsxmas-prefs', prefs); b.textContent = Sfx.on ? '🔊' : '🔇'; b.setAttribute('aria-pressed', Sfx.on); if (Sfx.on && H.game.phase === 'lobby') Sfx.startMusic(); else Sfx.stopMusic(); };
  }
  function joinUrl() { return location.origin + location.pathname + '?code=' + H.code + NET_Q; }
  function modeSummary(g) {
    const s = g.settings, B = E.BOARDS[s.board];
    return (g.isParty() ? '🎲 Party Board · ' + (B ? B.emoji + ' ' + esc(B.name) : '🎰 Random board') + ' · <b>' + s.rounds + ' rounds</b> · ' + s.earnSec + 's earning' : '🛷 Sleigh Race · <b>' + s.durationMin + ' min</b>' + (s.events ? ' · team games: ' + s.eventFreq : '')) +
      ' · ' + ({ junior: 'Years 8–10', mixed: 'All years', senior: 'Years 11–14' })[s.difficulty] + ' · ' + (s.raids ? '⚔️ Battle mode' : '🤝 Kind mode') + ' · ' + (C.NAME_THEMES[s.nameMode] ? C.NAME_THEMES[s.nameMode] + ' names' : '✍️ typed names');
  }

  // ----- team manager (drag & drop) -----
  function playerChip(p, showStash) {
    return '<li class="pchip' + (p.online ? '' : ' off') + '" draggable="true" data-drag="' + esc(p.pid) + '" title="' + (p.genName && p.realName ? 'Typed name: ' + esc(p.realName) + ' · ' : '') + 'Drag to another team"><button type="button" data-act="move" data-pid="' + esc(p.pid) + '" class="pname" aria-label="Move ' + esc(p.name) + ' to the next team"><span aria-hidden="true">' + charOf(p.char).emoji + '</span> ' + esc(p.name) + (showStash ? ' <span class="muted">' + fmtNum(p.stash) + '</span>' : '') + '</button><button type="button" data-act="rename" data-pid="' + esc(p.pid) + '" aria-label="Give ' + esc(p.name) + ' a random name and lock it" title="Give a random name (locked — they can\'t type their own)">' + (p.nameLocked && !p.cheeky ? '🔒' : '🎲') + '</button><button type="button" data-act="cheeky" data-pid="' + esc(p.pid) + '" aria-label="Give ' + esc(p.name) + ' a cheeky name" title="Give a cheeky name (locked)">😇</button><button type="button" class="kick" data-act="kick" data-pid="' + esc(p.pid) + '" aria-label="Remove ' + esc(p.name) + ' from the game" title="Remove from game">✕</button></li>';
  }
  function teamBoardHtml(showStash) {
    const g = H.game, ps = g.activeList();
    return g.teams.map(function (t) {
      const m = ps.filter(function (p) { return p.team === t.id; });
      return '<div class="tcol" data-team="' + t.id + '" aria-label="Team ' + esc(t.name) + '"><h3 style="background:' + t.color + '"><span>' + t.emblem + ' ' + esc(t.name) + '</span><span>' + m.length + (showStash ? ' · ❄️ ' + fmtNum(g.teamScore(t.id)) : '') + '</span></h3><ul>' + m.map(function (p) { return playerChip(p, showStash); }).join('') + '</ul></div>';
    }).join('');
  }
  function bindTeamBoard(el) {
    const g = H.game;
    el.addEventListener('click', function (e) {
      const b = e.target.closest('button[data-act]'); if (!b) return;
      const pid = b.dataset.pid;
      if (b.dataset.act === 'move') g.moveTeam(pid);
      else if (b.dataset.act === 'cheeky') showCheekyDialog(pid);
      else if (b.dataset.act === 'rename') { const nm = g.players[pid] && g.players[pid].name; g.rename(pid); alertBox('🎲 ' + nm + ' now has a locked random name: ' + g.players[pid].name); }
      else if (b.dataset.act === 'kick') { if (g.phase === 'lobby' || window.confirm('Remove this player from the game?')) g.kick(pid); }
    });
    el.addEventListener('dragstart', function (e) { const c = e.target.closest('[data-drag]'); if (!c) return; e.dataTransfer.setData('text/plain', c.dataset.drag); e.dataTransfer.effectAllowed = 'move'; H.dragging = true; c.classList.add('dragging'); });
    el.addEventListener('dragend', function () { H.dragging = false; $all('.tcol.over, .pchip.dragging').forEach(function (x) { x.classList.remove('over'); x.classList.remove('dragging'); }); g.hostDirty = true; });
    el.addEventListener('dragover', function (e) { const col = e.target.closest('.tcol'); if (col) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; $all('.tcol.over').forEach(function (x) { if (x !== col) x.classList.remove('over'); }); col.classList.add('over'); } });
    el.addEventListener('drop', function (e) { const col = e.target.closest('.tcol'); if (!col) return; e.preventDefault(); const pid = e.dataTransfer.getData('text/plain'); H.dragging = false; col.classList.remove('over'); if (pid) g.moveTeam(pid, +col.dataset.team); });
  }
  function updateTeamBoard(box, showStash) {
    if (!box || H.dragging) return;
    const html = teamBoardHtml(showStash);
    if (box._html !== html) { box._html = html; box.innerHTML = html; }
  }

  function hLobby() {
    const g = H.game;
    const url = joinUrl();
    const isFile = location.protocol === 'file:';
    app.innerHTML = '<div class="host">' + hTop() +
      '<div class="lobby"><section class="card joinbox" aria-label="How to join"><div style="font-weight:800;font-size:1.2em">Join on your phone or computer</div>' +
      (isFile ? '<div class="toast warn">This file is open from your computer, so pupils can\'t use the link. Put it on a website (e.g. GitHub Pages) for the QR code to work. Testing in one browser works fine.</div>' : '<div class="qr">' + qrSvg(url) + '</div><div class="url">' + esc(location.host + location.pathname) + '</div>') +
      '<div>and enter the code</div><div class="bigcode" aria-label="Game code ' + H.code.split('').join(' ') + '">' + esc(H.code) + '</div>' +
      '<div class="muted"><span id="pcount">0</span> players joined</div></section>' +
      '<section style="display:grid;gap:14px;align-content:start"><div class="teams-grid" id="lobbyTeams"></div>' +
      '<div class="hbar"><button class="btn gold big" id="startBtn" type="button">▶ Start the game</button><button class="btn" id="shuffleBtn" type="button">🔀 Shuffle teams</button><button class="btn" id="balanceBtn" type="button">⚖️ Balance teams</button><button class="btn" id="lockBtn" type="button" aria-pressed="' + !!g.settings.locked + '">' + (g.settings.locked ? '🔒 Joining locked' : '🔓 Joining open') + '</button><button class="btn" id="setBtn" type="button">⚙ Settings</button></div>' +
      '<p class="help" style="margin:0"><b>Drag a pupil</b> onto another team to move them (or click their name to send them to the next team). 🎲 gives just that pupil a locked random name, 😇 a cheeky one you choose (everyone else still types), <b style="color:#ff9aa5">✕ removes them</b>. Pupils can join late at any time unless you lock joining.</p>' +
      '<div class="card help">' + modeSummary(g) + '</div>' + howToStrip(g) + '<div id="lobbyLeaders"></div></section></div></div>';
    bindTop();
    $('#startBtn').onclick = function () { if (!g.start()) { alertBox('Wait for at least one player to join.'); return; } Sfx.stopMusic(); };
    $('#shuffleBtn').onclick = function () { g.shuffleTeams(); };
    $('#balanceBtn').onclick = function () { g.balanceTeams(); };
    $('#lockBtn').onclick = function () { g.setLock(!g.settings.locked); H.key = ''; };
    $('#setBtn').onclick = function () { if (g.activeList().length && !window.confirm('Go back to settings? Pupils will need to rejoin with a new code.')) return; save('ergsxmas-host', null); teardownHost(); renderSetup(); };
    bindTeamBoard($('#lobbyTeams'));
    hLobbyUpdate();
  }
  function hLobbyUpdate() {
    const g = H.game;
    updateTeamBoard($('#lobbyTeams'), false);
    const n = g.activeList().length;
    const pc = $('#pcount'); if (pc) pc.textContent = n;
    const sb = $('#startBtn'); if (sb) sb.disabled = !n;
    const ll = $('#lobbyLeaders');
    if (ll) {
      const L = g.lobbyLeaders(5);
      const html = L.length ? '<div class="card leaders"><h3>🎁 While you wait: Present Stack champions</h3><div class="leaderrow">' + L.map(function (x, i) { const t = teamDef(x.team); return '<div class="leader"><span class="lr">' + ['🥇', '🥈', '🥉', '4', '5'][i] + '</span><span class="lc" aria-hidden="true">' + charOf(x.char).emoji + '</span><b>' + esc(x.name) + '</b><span class="tpill" style="background:' + t.color + '">' + t.emblem + '</span><span class="ls">' + x.score + '</span></div>'; }).join('') + '</div></div>' : '';
      if (ll.innerHTML !== html) ll.innerHTML = html;
    }
  }

  function howToStrip(g) {
    const steps = g.isParty() ? [['🎄', 'Earn', 'Beat quick challenges on your device. Every win opens a present.'], ['🎲', 'Roll', 'Each team\'s captain rolls the dice. Pass the ⭐ to buy a Star!'], ['🏆', 'Team game', 'Snowball Fights, Freeze!, Hot Bauble and more. Win for your team.']]
      : [['🎄', 'Earn', 'Beat quick challenges on your device. Every win opens a present.'], ['⚪', 'Raid', 'Snowball rivals to steal snowflakes. Shields block raids!'], ['🏆', 'Team games', 'Surprise team games pop up. Win them for big bonuses.']];
    return '<div class="howto">' + steps.map(function (st, i) { return '<div class="step"><div class="num">' + (i + 1) + '</div><div class="ic" aria-hidden="true">' + st[0] + '</div><b>' + st[1] + '</b><span>' + st[2] + '</span></div>'; }).join('<div class="arrow" aria-hidden="true">➜</div>') + '</div>' +
      '<p class="center help" style="margin:0">' + (g.isParty() ? 'Most ⭐ Stars at the end wins — watch out for bonus stars!' : 'The team with the most snowflakes when time runs out wins!') + '</p>';
  }

  function hCountdown() {
    const party = H.game.isParty();
    app.innerHTML = '<div class="host">' + hTop() + '<div class="overlay"><div class="inner"><div class="emo">' + (party ? '🎲' : '🛷') + '</div><h2>Ready…</h2><div class="count" id="hcount">3</div><div class="blurb">' + (party ? 'Round 1 starts now — earn snowflakes on your device!' : 'Eyes on your screens — the race to the North Pole starts now!') + '</div></div></div></div>';
    bindTop();
  }

  // ----- play screen -----
  function hPlay() {
    const g = H.game, party = g.isParty(), series = g.isSeries();
    let main;
    if (H.panel === 'teams') main = '<section class="card" style="display:grid;gap:12px;align-content:start;overflow:auto"><div class="row"><h2 class="grow">👥 Teams</h2><button class="btn small" id="balance2" type="button">⚖️ Balance teams</button></div><p class="help" style="margin:0">Drag pupils between teams (or click a name to move them on). Their snowflakes move with them.</p><div class="teams-grid" id="teamMgr"></div></section>';
    else if (series) main = '<section class="card series-stage" id="seriesStage" aria-label="' + esc(E.MODES[g.settings.mode].name) + '"></section>';
    else if (party && ensure3D()) main = '<section class="board3d" id="board3d" aria-label="3D party board"><div class="b3d-hud" id="bcenter"></div></section>';
    else if (party) main = '<section class="board" id="board" aria-label="Party board">' + boardSpacesHtml() + '<div class="bcenter" id="bcenter"></div></section>';
    else main = '<section class="track" id="track" aria-label="Team race"></section>';
    app.innerHTML = '<div class="host">' + hTop('<div class="htimer timer" id="htimer" role="timer" aria-label="Time left">0:00</div>') +
      '<div id="hbanner"></div>' +
      '<div class="hmain">' + main + '<aside class="card" style="padding:12px;display:flex;flex-direction:column;gap:10px;min-height:0">' +
      (party || series ? '<div id="standings" class="standings" aria-label="Team standings"></div>' : '') +
      '<div class="feed" id="feed" aria-live="off"></div></aside></div>' +
      '<footer class="hbar"><button class="btn" id="pauseBtn" type="button">' + (g.paused ? '▶ Resume' : '⏸ Pause') + '</button>' +
      (series ? '<button class="btn" id="skipBtn" type="button">⏭ Start next game now</button>' : party ? '<button class="btn" id="plusBtn" type="button">+30 s</button><button class="btn" id="skipBtn" type="button">⏭ Roll dice now</button>' : '<button class="btn" id="plusBtn" type="button">+1 min</button>') +
      '<button class="btn" id="resyncBtn" type="button" title="Every phone reconnects and redraws its screen">📲 Refresh phones</button>' + '<button class="btn" id="joinBtn" type="button">📱 Join</button><button class="btn" id="lockBtn2" type="button" aria-pressed="' + !!g.settings.locked + '" title="Stop or allow new pupils joining" aria-label="' + (g.settings.locked ? 'Joining locked' : 'Joining open') + '">' + (g.settings.locked ? '🔒' : '🔓') + '</button>' +
      '<button class="btn" id="teamsBtn" type="button" aria-pressed="' + (H.panel === 'teams') + '">' + (H.panel === 'teams' ? (series ? '🏆 Show scores' : party ? '🎲 Show board' : '🛷 Show race') : '👥 Teams') + '</button>' +
      '<div class="evmenu-wrap"><button class="btn" id="evMenuBtn" type="button" aria-expanded="false" aria-controls="evMenu">🎮 ' + (series ? 'Pick the next game' : 'Launch a team game') + ' ▾</button><div class="evmenu hide" id="evMenu" role="menu">' + (series ? E.TEAM_GAMES.filter(function (k) { return g.settings.mode === 'boss' || !E.COOP_GAMES[k]; }) : E.TEAM_GAMES.concat(['blizzard'])).map(function (k) { const i = E.EVENT_INFO[k]; return '<button class="btn small" role="menuitem" data-ev="' + k + '" type="button" title="' + esc(i.blurb) + '"><span>' + i.emoji + ' <b>' + esc(i.name.replace('!', '')) + '</b></span></button>'; }).join('') + '</div></div>' +
      '<div class="grow"></div><button class="btn red" id="endBtn" type="button">🏁 End game</button></footer></div>';
    if (g.paused) app.insertAdjacentHTML('beforeend', '<div class="paused-banner" role="status"><div class="center" style="display:grid;gap:18px;justify-items:center"><div style="font-size:110px">⏸️</div><h2 class="title-big">Paused</h2><button class="btn gold big" id="resume2" type="button">▶ Resume</button></div></div>');
    if (g.event && !g.paused) app.insertAdjacentHTML('beforeend', hEventOverlay());
    bindTop();
    $('#pauseBtn').onclick = function () { g.pause(!g.paused); };
    $('#resyncBtn').onclick = function () { g.resync = (g.resync || 0) + 1; g.allDirty = true; toastMsg('📲 Every phone is reconnecting and redrawing its screen.'); };
    const r2 = $('#resume2'); if (r2) { r2.onclick = function () { g.pause(false); }; r2.focus(); }
    if ($('#plusBtn')) $('#plusBtn').onclick = function () { g.addTime(party ? 30000 : 60000); alertBox(party ? (g.stage === 'earn' ? 'Added 30 seconds' : 'Extra time only works while pupils are earning') : 'Added 1 minute'); };
    const sk = $('#skipBtn'); if (sk) sk.onclick = function () { g.skipStage(); };
    $('#teamsBtn').onclick = function () { H.panel = H.panel === 'teams' ? 'feed' : 'teams'; };
    $('#lockBtn2').onclick = function () { g.setLock(!g.settings.locked); H.key = ''; alertBox(g.settings.locked ? '🔒 New pupils can\'t join now' : '🔓 Late joiners welcome'); };
    $('#joinBtn').onclick = showJoinPopup;
    $('#endBtn').onclick = function () { if (window.confirm('End the game now and show the results?')) g.end(); };
    const mb = $('#evMenuBtn'), menu = $('#evMenu');
    function setMenu(open) { menu.classList.toggle('hide', !open); mb.setAttribute('aria-expanded', String(open)); if (open) { const f = menu.querySelector('button'); if (f) f.focus(); } }
    mb.onclick = function () { setMenu(menu.classList.contains('hide')); };
    menu.addEventListener('keydown', function (e) { if (e.key === 'Escape') { setMenu(false); mb.focus(); } });
    $all('[data-ev]').forEach(function (b) { b.onclick = function () { setMenu(false); if (!g.startEvent(b.dataset.ev)) alertBox(series ? 'You can pick the next game while the "Up next" screen is showing.' : party && g.stage !== 'earn' ? 'Team games can be launched while pupils are earning.' : 'Wait for the current team game to finish.'); }; });
    const tm = $('#teamMgr'); if (tm) { bindTeamBoard(tm); const b2 = $('#balance2'); if (b2) b2.onclick = function () { g.balanceTeams(); }; }
    H.feedInit = false; H.tokSig = '';
    if (party && $('#board3d') && H.b3d) H.b3d.attach($('#board3d'));
    if (party && ($('#board') || $('#board3d'))) hBoardCenter();
    if (series && $('#seriesStage')) hSeriesStage();
    hPlayUpdate();
  }

  function showCheekyDialog(pid) {
    const g = H.game, p = g.players[pid]; if (!p) return;
    const d = document.createElement('div'); d.className = 'joinpop'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'Give ' + p.name + ' a cheeky name');
    function ideas() { return C.shuffle(Math.random, C.CHEEKY).slice(0, 6); }
    d.innerHTML = '<div class="card" style="width:min(560px,92vw);display:grid;gap:14px"><h2>😇 Cheeky name for ' + esc(p.name) + '</h2>' +
      (p.realName && p.realName !== p.name ? '<div class="help">They typed: <b>' + esc(p.realName) + '</b></div>' : '') +
      '<label class="field" style="margin:0"><span>New name</span><input type="text" id="ckName" maxlength="20" value="' + esc(C.cheekyName(Math.random)) + '"></label>' +
      '<div class="row" id="ckIdeas"></div>' +
      '<p class="help" style="margin:0">Pick an idea, shuffle, or type your own. It\'s locked — they can\'t change it, and it follows them if they rejoin.</p>' +
      '<div class="row" style="justify-content:flex-end"><button class="btn" type="button" id="ckMore">🎲 More ideas</button><button class="btn" type="button" id="ckCancel">Cancel</button><button class="btn gold" type="button" id="ckSave">Rename</button></div></div>';
    document.body.appendChild(d);
    const input = $('#ckName', d);
    function fill() { $('#ckIdeas', d).innerHTML = ideas().map(function (n) { return '<button type="button" class="btn small ck">' + esc(n) + '</button>'; }).join(''); $all('.ck', d).forEach(function (b) { b.onclick = function () { input.value = b.textContent; input.focus(); }; }); }
    fill();
    function close() { d.remove(); }
    $('#ckMore', d).onclick = fill;
    $('#ckCancel', d).onclick = close;
    $('#ckSave', d).onclick = function () { const old = p.name; if (g.renameTo(pid, input.value)) { alertBox('😇 ' + old + ' is now ' + g.players[pid].name); close(); } else input.focus(); };
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') $('#ckSave', d).click(); });
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    d.addEventListener('click', function (e) { if (e.target === d) close(); });
    input.select();
  }
  function showJoinPopup() {
    const url = joinUrl();
    const d = document.createElement('div'); d.className = 'joinpop'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'How to join');
    d.innerHTML = '<div class="card joinbox" style="width:min(560px,92vw)"><h2>📱 Join the game!</h2>' + (location.protocol === 'file:' ? '' : '<div class="qr" style="width:min(320px,60vw)">' + qrSvg(url) + '</div><div class="url">' + esc(location.host + location.pathname) + '</div>') +
      '<div>Code</div><div class="bigcode">' + esc(H.code) + '</div><p class="help">Late joiners land on the smallest team with snowflakes to catch up.</p><button class="btn gold big" type="button" id="jpClose">Back to the game</button></div>';
    document.body.appendChild(d);
    function close() { d.remove(); }
    $('#jpClose', d).onclick = close; d.addEventListener('click', function (e) { if (e.target === d) close(); });
    $('#jpClose', d).focus();
  }
  function spawnReactions() {
    const g = H.game; if (!g.reactions || g.settings.reactions === false) return;
    let box = document.getElementById('floaters'); if (!box) { box = document.createElement('div'); box.id = 'floaters'; box.className = 'floaters'; box.setAttribute('aria-hidden', 'true'); document.body.appendChild(box); }
    const fresh = g.reactions.filter(function (r) { return r.id > (H.seenReact || 0); });
    if (!fresh.length) return;
    H.seenReact = fresh[fresh.length - 1].id;
    if (reducedMotion()) return;
    fresh.slice(-8).forEach(function (r, i) {
      const el = document.createElement('div'); el.className = 'floater';
      el.style.left = (5 + Math.random() * 88) + '%'; el.style.setProperty('--dx', (Math.random() * 120 - 60) + 'px'); el.style.animationDelay = (i * 0.12) + 's';
      el.innerHTML = '<small>' + charOf(r.char).emoji + '</small>' + r.e;
      box.appendChild(el); setTimeout(function () { el.remove(); }, 4200);
    });
  }

  // ----- 3D board (loaded only on the teacher's screen) -----
  let threeLoad = null;
  function loadThree() {
    if (window.THREE) return Promise.resolve(true);
    if (threeLoad) return threeLoad;
    threeLoad = new Promise(function (res) {
      const sc = document.createElement('script'); sc.src = 'vendor/three.min.js?v=__THREE_V__'; sc.async = true;
      sc.onload = function () { res(!!window.THREE); }; sc.onerror = function () { res(false); };
      document.head.appendChild(sc);
    });
    return threeLoad;
  }
  function ensure3D() {
    const g = H.game;
    if (g.settings.graphics === '2d' || H.no3d || !g.board || !window.Board3D || !window.Board3D.supported()) return false;
    const sig = g.board.id + ':' + g.board.spaces.join(',');
    if (H.b3d && H.b3dSig === sig) return true;
    if (H.b3d) { H.b3d.dispose(); H.b3d = null; }
    try { let qm = /[?&]q3d=([0-2])/.exec(location.search); try { const ls = localStorage.getItem('ergs.q3d'); if (!qm && ls) qm = [0, ls]; } catch (e) { /* ignore */ } H.b3d = window.Board3D.create({ spaces: g.board.spaces, boardId: g.board.id, star: g.board.star, seed: 7 + g.board.spaces.length, season: g.season, icons: { coin: SEASON.coin[0], box: SEASON.box[0], villain: SEASON.villain[0] }, quality: qm ? +qm[1] : undefined, lockQuality: !!qm }); } catch (e) { H.b3d = null; }
    if (!H.b3d) { H.no3d = true; return false; }
    H.b3dSig = sig;
    H.b3d.onStep = function () { Sfx.play('tick'); };
    return true;
  }
  function feed3D() {
    const g = H.game, t = g.turn;
    H.b3d.update({
      clock: g.clock(), stepMs: E.STEP_MS, star: g.board.star, pos: g.board.pos, blizzard: g.isBlizzard(),
      teams: g.teams.map(function (tm) { return { id: tm.id, name: tm.name, emblem: tm.emblem, color: tm.color, active: g.teamMembers(tm.id).length > 0 }; }),
      turn: t ? { team: t.team, sub: t.sub, from: t.from, to: t.to, path: t.path, moveStart: t.moveStart, dice: t.dice, dice2: t.dice2, item: t.item, star: t.star, startAt: t.startAt, space: t.space, duel: t.duel ? { a: t.duel.a, b: t.duel.b } : null, duelRes: t.duelRes || null } : null,
    });
  }

  // ----- party board -----
  function spaceRC(i) {
    if (i < 8) return [1, i + 1];
    if (i < 12) return [i - 6, 8];
    if (i < 20) return [6, 8 - (i - 12)];
    return [6 - (i - 19), 1];
  }
  function boardSpacesHtml() {
    return H.game.board.spaces.map(function (type, i) {
      const rc = spaceRC(i), info = E.SPACE_INFO[type];
      return '<div class="space sp-' + type + '" data-i="' + i + '" style="grid-row:' + rc[0] + ';grid-column:' + rc[1] + '" aria-label="Space ' + (i + 1) + ': ' + info.label + '"><span class="ico" aria-hidden="true">' + info.emoji + '</span><span class="toks"></span></div>';
    }).join('');
  }
  function hBoardTokens() {
    const g = H.game, board = $('#board'); if (!board || !g.board) return;
    const now = g.clock(), t = g.turn;
    const pos = {};
    g.teams.forEach(function (tm) {
      if (!g.teamMembers(tm.id).length) return;
      let p = g.board.pos[tm.id];
      if (t && t.team === tm.id && t.sub === 'move') { const step = Math.min(t.path.length, Math.floor((now - t.moveStart) / E.STEP_MS)); p = step ? t.path[step - 1] : t.from; }
      if (t && t.team === tm.id && (t.sub === 'roll' || t.sub === 'hype')) p = t.from;
      pos[tm.id] = p;
    });
    const sig = JSON.stringify(pos) + ':' + g.board.star + ':' + (t ? t.team : '');
    if (sig === H.tokSig) return;
    const moved = H.tokSig && t && t.sub === 'move';
    H.tokSig = sig;
    $all('.space', board).forEach(function (sp) { sp.classList.toggle('star', +sp.dataset.i === g.board.star); $('.toks', sp).innerHTML = ''; });
    Object.keys(pos).forEach(function (tid) {
      const tm = g.teams[tid], sp = board.querySelector('.space[data-i="' + pos[tid] + '"] .toks'); if (!sp) return;
      const d = document.createElement('span'); d.className = 'tok' + (t && t.team === +tid ? ' active' : ''); d.style.background = tm.color; d.textContent = tm.emblem; d.title = 'Team ' + tm.name;
      sp.appendChild(d);
    });
    if (moved) Sfx.play('tick');
  }
  function hBoardCenter() {
    const g = H.game, c = $('#bcenter'); if (!c) return;
    const t = g.turn;
    let html = '<div class="badge" style="font-size:1.1em">' + (E.BOARDS[g.board.id] ? E.BOARDS[g.board.id].emoji + ' ' + esc(g.board.name) + ' · ' : '') + 'Round ' + g.round + ' of ' + g.settings.rounds + (g.isGolden() ? ' · ⭐ FINAL ROUND' : g.isLastChance() ? ' · 🔥 LAST 3 ROUNDS' : '') + '</div>';
    if (g.stage === 'earn') {
      html += '<h2 class="display bc-title">🎄 Earn snowflakes!</h2><div class="bc-timer timer" id="bc-timer">0:00</div><p class="bc-sub">Beat challenges on your device and open presents. Then each team\'s captain rolls the dice!</p>';
      if (g.card && g.settings.cards !== false) { const c = E.CARDS[g.card]; html += '<div class="roundcard flip"><div class="rc-top">🃏 ROUND CARD</div><span class="rc-e" aria-hidden="true">' + c.emoji + '</span><div><b>' + esc(c.name) + '</b><div>' + esc(c.desc) + '</div></div></div>'; }
    } else if (g.stage === 'board' && t) {
      const td = g.teams[t.team];
      html += '<div class="bc-team" style="background:' + td.color + '">' + td.emblem + ' Team ' + esc(td.name) + '</div>';
      if (t.sub === 'roll') { const cp = g.players[t.captain]; html += '<h2 class="display bc-title">' + (cp ? charOf(cp.char).emoji : '🎲') + ' ' + esc(t.captainName) + ', roll the dice!</h2><div class="dice-big" id="bc-dice">?</div><p class="bc-sub">Tap ROLL on your device · auto-roll in <span id="bc-left">10</span>s' + (g.stats(t.team).items.length ? ' · items: ' + g.stats(t.team).items.map(function (it) { return E.ITEMS[it].emoji; }).join(' ') : '') + '</p>' + (g.hypeOn() ? '<p class="bc-sub"><b>Team ' + esc(td.name) + ': mash 📣 CHEER!</b> Everyone else: mash 🧊 JINX!</p><div id="bc-tug" class="bc-tug">' + hypeTugHtml(g.hypeStats(), true) + '</div>' : ''); }
      else if (t.sub === 'hype') html += '<h2 class="display bc-title">🎲 The dice are spinning… CHEER! JINX!</h2><div class="dice-big" id="bc-dice">?</div><div id="bc-tug" class="bc-tug">' + hypeTugHtml(g.hypeStats(), true) + '</div><p class="bc-sub">Rolling in <span id="bc-left">3</span>s</p>';
      else if (t.sub === 'duel' && t.duel) { const A = g.teams[t.duel.a], Bt = g.teams[t.duel.b]; html += '<h2 class="display bc-title">⚔️ SNOWBALL DUEL!</h2><p class="bc-sub"><b>' + A.emblem + ' ' + esc(A.name) + '</b> vs <b>' + Bt.emblem + ' ' + esc(Bt.name) + '</b> — both teams mash THROW on your devices!</p><div class="display" id="bc-duel-go" style="font-size:1.6em">Get ready…</div><div id="bc-duel" style="width:100%">' + duelBarsHtml({ a: t.duel.a, b: t.duel.b, avgA: 0, avgB: 0 }, true) + '</div>'; }
      else if (t.sub === 'duelres' && t.duelRes) { const W = g.teams[t.duelRes.win], L = g.teams[t.duelRes.lose]; html += '<h2 class="display bc-title">⚔️ Team ' + W.emblem + ' ' + esc(W.name) + ' wins the duel!</h2><div class="bc-lines"><div>' + t.duelRes.avgWin + ' vs ' + t.duelRes.avgLose + ' throws each</div><div>+' + fmtNum(t.duelRes.each) + ' each' + (t.duelRes.pot ? ' (' + fmtNum(t.duelRes.pot) + ' grabbed from Team ' + esc(L.name) + ')' : '') + '</div></div>'; Sfx.play('win'); }
      else if (t.sub === 'move') html += '<h2 class="display bc-title">' + (t.item ? E.ITEMS[t.item].emoji + ' ' + esc(t.captainName) + ' used ' + esc(E.ITEMS[t.item].name) + '!' : (t.auto ? 'Auto-rolled' : esc(t.captainName) + ' rolled') + '…') + (t.dir === -1 ? ' ↩️ backwards!' : '') + '</h2><div class="dice-big rolled">' + (t.dice2 ? t.dice2.join('+') : t.dice) + '</div>' +
        (t.hype || t.under ? '<div class="bc-sum">🎲 ' + (t.dice2 ? t.dice2.join('+') : t.base) + (t.hype ? (t.hype > 0 ? ' <span class="up">📣 +' + t.hype + '</span>' : ' <span class="down">🧊 ' + t.hype + '</span>') : '') + (t.under ? ' <span class="up">🐢 +' + t.under + '</span>' : '') + ' = <b>' + t.dice + '</b></div>' : '');
      else if (t.sub === 'land') html += '<h2 class="display bc-title">' + (t.star === 'bought' ? '⭐ STAR! ⭐' : t.star === 'stolen' ? '🦹 STAR STOLEN! 🦹' : E.SPACE_INFO[t.space].emoji + ' ' + E.SPACE_INFO[t.space].label + ' space') + '</h2><div class="bc-lines">' + (t.lines || []).map(function (l) { return '<div>' + esc(l) + '</div>'; }).join('') + '</div>';
      if (t.sub === 'land') { if (t.star === 'bought' || t.star === 'stolen') { Sfx.play('win'); confetti(); } else Sfx.play(t.space === 'red' ? 'bad' : 'present'); }
      if (t.sub === 'move') Sfx.play('go');
    } else {
      html += '<h2 class="display bc-title">🏆 Team game time!</h2>';
    }
    if (g.stage !== 'earn' && g.card && g.settings.cards !== false) { const c = E.CARDS[g.card]; html += '<div class="rc-chip">🃏 ' + c.emoji + ' <b>' + esc(c.name) + '</b> · ' + esc(c.desc) + '</div>'; }
    html += '<p class="bc-sub muted">⭐ A star costs ' + fmtNum(g.starEach()) + ' snowflakes per team member' + (g.card === 'sale' ? ' (half price!)' : '') + '</p>';
    c.innerHTML = html;
  }
  function hSeriesStage() {
    const g = H.game, box = $('#seriesStage'); if (!box || !g.series) return;
    const sv = g.seriesView(), kind = sv.kind;
    const st = g.standings().filter(function (t) { return t.members; }).sort(function (a, b) { return a.rank - b.rank; });
    const gameNo = Math.min(sv.games, sv.game + (sv.stage === 'gap' ? 1 : 0));
    let html = '<div class="ss-head"><h2 class="display">' + sv.emoji + ' ' + esc(sv.name) + '</h2><span class="badge" style="font-size:1.1em">Game ' + gameNo + ' of ' + sv.games + '</span></div>';
    if (kind === 'boss') {
      const pct = Math.round(sv.hp / sv.maxHp * 100);
      html += '<div class="boss"><div class="boss-face' + (pct < 35 ? ' hurt' : '') + '" aria-hidden="true">👹</div><div class="grow"><div class="boss-name">' + esc(String(SEASON.boss).toUpperCase()) + '</div><div class="hpbar"><div class="hpfill" style="width:' + pct + '%"></div><span>' + sv.hp + ' / ' + sv.maxHp + ' HP</span></div>' +
        '<div class="muted">Every pupil who plays well hurts him. Beat him in ' + (sv.games - sv.game) + ' more game' + (sv.games - sv.game === 1 ? '' : 's') + '!</div></div></div>';
    }
    if (sv.stage === 'gap' && sv.next) {
      H.ssAt = Date.now();
      html += '<div class="ss-next"><div class="muted" style="font-weight:800;letter-spacing:.1em">UP NEXT</div><div class="ss-roul" id="ssRoul">🎰</div>' +
        '<p class="ss-after hide" style="font-size:1.2em;margin:0">' + esc(sv.next.blurb) + '</p>' +
        (sv.final ? '<div class="badge gold-b ss-after hide">⭐ FINAL GAME' + (kind === 'marathon' ? ' — double points!' : kind === 'boss' ? ' — damage ×1.5!' : '!') + '</div>' : '') +
        '<div class="ss-count">Starting in <b id="ss-left">' + Math.ceil(sv.gapLeft / 1000) + '</b>s · get your devices ready!</div></div>';
    }
    if (kind === 'marathon') {
      const mx = Math.max(10, Math.max.apply(null, st.map(function (t) { return t.pts; })));
      html += '<div class="ss-teams">' + st.map(function (t) { return '<div class="ss-row"><span class="nm">' + t.emblem + ' ' + esc(t.name) + '</span><div class="dtrack"><div class="dfill" style="width:' + (t.pts / mx * 100) + '%;background:' + t.color + '"></div></div><b>🏅 ' + t.pts + '</b></div>'; }).join('') + '</div>';
    } else if (kind === 'survival') {
      html += '<div class="ss-lives">' + st.map(function (t) { return '<div class="ss-life' + (t.out ? ' out' : '') + '" style="border-color:' + t.color + '"><div class="nm">' + t.emblem + ' ' + esc(t.name) + '</div><div class="hearts">' + (t.out ? '💀 OUT' : '❤️'.repeat(t.lives) + '<span class="lost">' + '🖤'.repeat(Math.max(0, (g.settings.lives || 3) - t.lives)) + '</span>') + '</div></div>'; }).join('') + '</div>';
    } else if (kind === 'boss') {
      const mx = Math.max(50, Math.max.apply(null, st.map(function (t) { return t.dmg; })));
      html += '<div class="ss-teams"><div class="muted" style="font-weight:800">Damage by team</div>' + st.map(function (t) { return '<div class="ss-row"><span class="nm">' + t.emblem + ' ' + esc(t.name) + '</span><div class="dtrack"><div class="dfill" style="width:' + (t.dmg / mx * 100) + '%;background:' + t.color + '"></div></div><b>💥 ' + t.dmg + '</b></div>'; }).join('') + '</div>';
    }
    box.innerHTML = html;
  }
  function teamStat(t, kind) {
    if (kind === 'marathon') return '🏅 ' + (t.pts || 0);
    if (kind === 'survival') return t.out ? '💀 OUT' : '❤️'.repeat(Math.max(0, t.lives || 0));
    if (kind === 'boss') return '💥 ' + (t.dmg || 0);
    if (kind === 'party') return '⭐ ' + t.stars;
    return '❄️ ' + fmtNum(t.score);
  }
  function standingsHtml() {
    const g = H.game;
    if (g.isSeries()) {
      return g.standings().filter(function (t) { return t.members; }).sort(function (a, b) { return a.rank - b.rank; }).map(function (t) {
        return '<div class="stand-row' + (t.out ? ' out' : '') + '" style="border-left-color:' + t.color + '"><span class="rank">' + t.rank + '</span><span class="nm">' + t.emblem + ' ' + esc(t.name) + '</span><span class="stars">' + teamStat(t, g.settings.mode) + '</span><span class="flakes">❄️ ' + fmtNum(t.score) + '</span></div>';
      }).join('');
    }
    return g.standings().slice().sort(function (a, b) { return a.rank - b.rank; }).map(function (t) {
      return '<div class="stand-row' + (g.turn && g.turn.team === t.id ? ' active' : '') + '" style="border-left-color:' + t.color + '"><span class="rank">' + t.rank + '</span><span class="nm">' + t.emblem + ' ' + esc(t.name) + '</span><span class="stars">' + (g.stats(t.id).items || []).map(function (it) { return '<span title="' + esc(E.ITEMS[it].name) + '" style="font-size:.8em">' + E.ITEMS[it].emoji + '</span>'; }).join('') + ' ⭐ ' + t.stars + '</span><span class="flakes">❄️ ' + fmtNum(t.score) + '</span></div>';
    }).join('');
  }

  function hPlayUpdate() {
    const g = H.game;
    const sd = $('#standings'); if (sd) { const h2 = standingsHtml(); if (sd._html !== h2) { sd._html = h2; sd.innerHTML = h2; } }
    updateTeamBoard($('#teamMgr'), true);
    const track = $('#track');
    if (track) {
      const st = g.standings();
      const max = Math.max(500, Math.max.apply(null, st.map(function (t) { return t.score; })) * 1.12);
      if (!track.children.length) track.innerHTML = st.map(function (t) {
        return '<div class="lane" data-t="' + t.id + '" style="border-color:' + t.color + '"><div class="ll" style="background:' + t.color + '55"><span class="rank"></span><span class="em" aria-hidden="true">' + t.emblem + '</span><span class="nm"><span>' + esc(t.name) + '</span><span class="score"></span></span><span class="grow"></span><span class="cnt"></span></div>' +
          '<div class="lt"><div class="fill" style="background:' + t.color + '"></div><div class="finish" aria-hidden="true"></div><div class="sleigh" aria-hidden="true"><span class="rider">' + t.emblem + '</span><span>🛷</span></div></div></div>';
      }).join('') + '<div class="row muted" style="justify-content:space-between;font-weight:800;padding-left:clamp(220px,22vw,330px)"><span>🏫 ERGS</span><span>North Pole 🎅</span></div>';
      st.forEach(function (t) {
        const lane = track.querySelector('.lane[data-t="' + t.id + '"]'); if (!lane) return;
        const pct = Math.max(0, Math.min(100, t.score / max * 100));
        lane.querySelector('.fill').style.width = pct + '%';
        lane.querySelector('.sleigh').style.left = 'max(' + pct + '%, 90px)';
        lane.querySelector('.score').textContent = '❄️ ' + fmtNum(t.score);
        lane.querySelector('.rank').textContent = t.rank;
        lane.querySelector('.cnt').textContent = t.members + ' 👤';
        lane.classList.toggle('leader', t.rank === 1 && t.score > 0);
        lane.setAttribute('aria-label', 'Team ' + t.name + ', position ' + t.rank + ', ' + t.score + ' snowflakes');
      });
    }
    const feed = $('#feed');
    if (feed && (!H.feedInit || H.feedShown !== g.feedId)) {
      const fresh = !H.feedInit;
      if (fresh) feed.innerHTML = '';
      const empty = feed.querySelector('.empty'); if (empty && g.feed.length) empty.remove();
      g.feed.filter(function (f) { return fresh || f.id > H.feedShown; }).slice(-9).forEach(function (f) {
        const c = f.team !== null && f.team !== undefined ? teamDef(f.team).color : 'var(--gold)';
        const d = document.createElement('div'); d.className = 'item'; d.style.borderLeftColor = c; d.textContent = f.text;
        if (fresh) d.style.animation = 'none';
        feed.insertBefore(d, feed.firstChild);
      });
      while (feed.children.length > (g.isParty() ? 7 : 9)) feed.lastChild.remove();
      if (!feed.children.length) feed.innerHTML = '<div class="muted empty">Raids, jackpots and team gifts will appear here…</div>';
      H.feedShown = g.feedId; H.feedInit = true;
    }
    const ban = $('#hbanner');
    if (ban) {
      let b = '';
      if (g.isBlizzard()) b += '<span class="mod bliz" style="font-size:1.2em">🌨️ BLIZZARD — double presents! ' + Math.ceil((g.blizzardUntil - Date.now()) / 1000) + 's</span> ';
      if (g.isGolden()) b += '<span class="mod gold" style="font-size:1.2em">' + (g.isParty() ? '⭐ FINAL ROUND — double presents!' : '⭐ GOLDEN MINUTE — double presents & bigger raids!') + '</span>';
      if (ban.innerHTML !== b) ban.innerHTML = b;
    }
    const e = g.event;
    if ($('#evov') && e && e.phase === 'live') {
      if (e.type === 'snowball' || e.type === 'freeze') { const tt = $('#ev-tug'); if (tt) tt.innerHTML = tugHtml(); }
      if (e.type === 'grinch') { const f = $('#ev-grinch'); if (f) f.style.width = Math.min(100, e.progress / Math.max(1, e.target) * 100) + '%'; const n = $('#ev-gn'); if (n) n.textContent = e.progress + ' / ' + e.target; }
      if (E.EVENT_INFO[e.type].scored && e.type !== 'minds') { const tt = $('#ev-tug'); if (tt) tt.innerHTML = tugHtml(); }
      if (e.type === 'minds') { const n = $('#ev-ans'); if (n) n.textContent = g.eventView(null).answered; }
      if (e.type === 'drop') { const n = $('#ev-grabbed'); if (n) n.textContent = g.activeList().filter(function (p) { return p.grabMs > 0; }).length; }
      if (e.type === 'build') { const b = $('#ev-build'); if (b) b.innerHTML = buildHostHtml(); }
      if (e.type === 'bauble') { const f = $('#ev-bfill'); if (f) f.style.width = Math.min(100, e.progress / Math.max(1, e.need) * 100) + '%'; }
    }
  }
  function tugHtml() {
    const g = H.game, v = g.eventView(null), vals = v.teamTaps || [];
    const max = Math.max.apply(null, vals.map(function (x) { return Math.abs(x); }).concat([1]));
    return g.teams.filter(function (t) { return g.onlineMembers(t.id).length; }).map(function (t) { const val = vals[t.id] || 0; return '<div class="row2"><span>' + t.emblem + ' ' + esc(t.name) + '</span><div class="b"><i style="width:' + (Math.max(0, val) / max * 100) + '%;background:' + t.color + '"></i></div><span>' + val + '</span></div>'; }).join('');
  }
  function buildHostHtml() {
    const g = H.game, e = g.event;
    return g.teams.filter(function (t) { return e.targets[t.id] !== undefined; }).map(function (t) {
      const pct = Math.min(100, e.prog[t.id] / e.targets[t.id] * 100), done = e.finished.indexOf(t.id);
      const stage = done !== -1 ? '☃️' : pct > 66 ? '⛄' : pct > 33 ? '⚪' : '❄️';
      return '<div class="row2"><span>' + t.emblem + ' ' + esc(t.name) + '</span><div class="b"><i style="width:' + pct + '%;background:' + t.color + '"></i></div><span style="font-size:1.6em">' + stage + (done !== -1 ? '<small style="font-size:.5em"> ' + ordinal(done + 1) + '</small>' : '') + '</span></div>';
    }).join('');
  }
  function hEventOverlay() {
    const g = H.game, e = g.event, info = E.EVENT_INFO[e.type];
    let inner = '';
    const roul = g.isParty() && g.stage === 'minigame' && e.type !== 'blizzard';
    if (e.phase === 'intro' && roul && Date.now() - e.startedAt < 1700) inner = '<div class="blurb">🎰 Choosing the team game…</div><div class="roulette" id="roulette">…</div><div class="after-roulette hide" style="display:grid;gap:14px;justify-items:center"><div class="emo">' + info.emoji + '</div><div class="blurb">' + esc(info.blurb) + '</div><div class="count" id="ev-left">4</div></div>';
    else if (e.phase === 'intro') inner = '<div class="emo">' + info.emoji + '</div><h2>' + esc(info.name) + '</h2><div class="blurb">' + esc(info.blurb) + '</div><div class="count" id="ev-left">4</div>';
    else if (e.phase === 'live') {
      if (e.type === 'snowball') inner = '<h2>⚔️ TAP TAP TAP!</h2><div class="tug" id="ev-tug">' + tugHtml() + '</div><div class="blurb">Average taps per player · <span id="ev-left"></span>s</div>';
      if (e.type === 'grinch') inner = '<div class="emo">😈</div><h2>Chase the Grinch away!</h2><div class="grinchbar"><i id="ev-grinch" style="width:0%"></i></div><div class="blurb"><span id="ev-gn"></span> taps · <span id="ev-left"></span>s left</div>';
      if (e.type === 'drop') inner = '<div class="emo">🎁</div><h2 id="drop-msg">Wait for it…</h2><div class="blurb"><span id="ev-grabbed">0</span> grabbed so far</div>';
      if (e.type === 'build') inner = '<h2>⛄ Build your snowman!</h2><div class="tug" id="ev-build">' + buildHostHtml() + '</div><div class="blurb">First team to finish wins · <span id="ev-left"></span>s</div>';
      if (e.type === 'freeze') inner = '<div class="light" id="ev-light" data-g="">…</div><div class="tug" id="ev-tug">' + tugHtml() + '</div><div class="blurb">Points per player (red taps cost 3) · <span id="ev-left"></span>s</div>';
      if (info.scored && e.type !== 'minds') inner = '<div class="emo" style="font-size:90px">' + info.emoji + '</div><h2>' + esc(info.name) + '</h2><div class="blurb">' + esc(info.blurb) + '</div><div class="tug" id="ev-tug">' + tugHtml() + '</div><div class="blurb">Average score per player · <span id="ev-left"></span>s</div>';
      if (e.type === 'minds') inner = '<h2>🤝 Great Minds!</h2><div class="blurb">Pick what your team will pick — agree to win!</div><div id="ev-mq" style="display:grid;gap:14px;justify-items:center;width:100%"></div><div class="blurb"><span id="ev-ans">0</span> answering · <span id="ev-left"></span>s</div>';
      if (e.type === 'bauble') { const ht = g.teams[e.holder]; inner = (e.lastThrower ? '<div class="blurb">' + esc(e.lastThrower) + ' threw it!</div>' : '') + '<div class="emo bauble-wobble">🔴</div><h2 style="color:' + ht.color + '">Team ' + esc(ht.name) + ' ' + ht.emblem + ' has it!</h2><div class="grinchbar" style="border-color:' + ht.color + '"><i id="ev-bfill" style="width:0%;background:' + ht.color + '"></i></div><div class="blurb">Tap together to throw it on… it could pop any second! · ' + e.passes + ' throws</div>'; }
    } else {
      const r = e.result || { lines: [] };
      let head = info.name;
      if (r.winTeam !== null && r.winTeam !== undefined && e.type !== 'drop') head = '🏆 Team ' + teamDef(r.winTeam).name + ' wins!';
      if (e.type === 'grinch') head = r.success ? '🎉 The Grinch ran away!' : '😈 The Grinch escaped!';
      if (e.type === 'drop') head = '🎁 Fastest grabbers';
      if (e.type === 'bauble') head = '💥 POP! Team ' + teamDef(r.loser).name + ' got caught!';
      inner = '<h2>' + esc(head) + '</h2>' + (r.minds ? '<div class="mindsres" style="display:grid;gap:8px;width:100%">' + r.minds.map(function (q) { return '<div class="card" style="padding:12px"><b>' + esc(q.q) + '</b><div class="row" style="justify-content:center;margin-top:6px">' + q.picks.map(function (pk) { const tt = teamDef(pk.team); return '<span class="tpill" style="background:' + tt.color + '">' + tt.emblem + ' ' + esc(pk.pick) + ' · ' + pk.share + '%</span>'; }).join(' ') + '</div></div>'; }).join('') + '</div>' : '') + '<div class="results-lines">' + r.lines.map(function (l) { return '<div' + (l.team !== undefined && l.team !== null ? ' style="color:' + teamDef(l.team).color + ';text-shadow:0 1px 0 #000"' : '') + '>' + esc(l.text) + '</div>'; }).join('') + '</div>';
    }
    return '<div class="overlay" id="evov" role="alert"><div class="inner">' + inner + '</div></div>';
  }

  function hEnded(fresh) {
    const g = H.game, r = g.results, party = r.party, kind = r.series ? r.series.kind : party ? 'party' : 'race';
    if (fresh) {
      Sfx.play('win'); confetti();
      const hof = load('ergsxmas-hof', []);
      hof.unshift({ at: Date.now(), mode: kind, modeEmoji: (E.MODES[kind] || {}).emoji, pts: r.teams[0].pts, board: g.board ? g.board.name : null, winner: r.teams[0].name, emblem: r.teams[0].emblem, stars: r.teams[0].stars, score: r.teams[0].score, players: r.ranking.length, mvp: r.awards[0] ? r.awards[0].name : null });
      save('ergsxmas-hof', hof.slice(0, 50));
    }
    const top3 = r.teams.slice(0, 3);
    const order = top3.length === 3 ? [top3[1], top3[0], top3[2]] : top3.length === 2 ? [top3[1], top3[0]] : top3;
    const heights = { 1: 220, 2: 160, 3: 120 };
    app.innerHTML = '<div class="host results">' + hTop() +
      (party && r.bonus.length ? '<section class="card"><h2 style="margin-bottom:10px">⭐ Bonus stars!</h2><div class="awards">' + r.bonus.map(function (b, i) { const t = teamDef(b.team); return '<div class="award reveal-pop" style="animation-delay:' + (i * 0.8) + 's;border:2px solid ' + t.color + '"><span class="e" aria-hidden="true">' + b.emoji + '</span><div><b>' + esc(b.title) + '</b><div class="muted">' + esc(b.desc) + '</div><div style="font-weight:800;margin-top:4px"><span class="tpill" style="background:' + t.color + '">' + t.emblem + ' Team ' + esc(t.name) + '</span> +1 ⭐ <span class="muted">(' + esc(b.value) + ')</span></div></div></div>'; }).join('') + '</div></section>' : '') +
      seriesBanner(r, true) +
      '<h2 class="title-big center">' + (kind === 'boss' ? '💥 Top damage: Team ' : '🏆 Team ') + '<span style="color:' + r.teams[0].color + '">' + esc(r.teams[0].name) + '</span>' + (kind === 'boss' ? '' : ' wins!') + '</h2>' +
      '<div class="podium">' + order.map(function (t) { return '<div class="pod"><div class="tn">' + t.emblem + ' ' + esc(t.name) + '</div><div class="display">' + (kind !== 'race' ? teamStat(t, kind) + ' · ' : '') + '❄️ ' + fmtNum(t.score) + '</div><div class="block" style="height:' + heights[t.rank] + 'px;background:' + t.color + '">' + ordinal(t.rank) + '</div></div>'; }).join('') + '</div>' +
      (r.teams.length > 3 ? '<div class="row" style="justify-content:center">' + r.teams.slice(3).map(function (t) { return '<span class="badge">' + ordinal(t.rank) + ' ' + t.emblem + ' ' + esc(t.name) + ' — ' + (kind !== 'race' ? teamStat(t, kind) + ' · ' : '') + fmtNum(t.score) + '</span>'; }).join('') + '</div>' : '') +
      '<div class="awards">' + r.awards.map(function (a) { return awardHtml(a); }).join('') + '</div>' +
      '<details class="card"><summary style="font-weight:800;cursor:pointer">Full player rankings</summary><ol style="columns:3 220px">' + r.ranking.map(function (p) { return '<li>' + esc(p.name) + ' ' + teamDef(p.team).emblem + ' — ' + fmtNum(p.stash) + '</li>'; }).join('') + '</ol></details>' +
      '<div class="hbar" style="justify-content:center"><button class="btn gold big" id="againBtn" type="button">🔁 Play again (same players)</button><button class="btn" id="newBtn" type="button">New game / change settings</button></div></div>';
    bindTop();
    $('#againBtn').onclick = function () { g.resetForReplay(); if (Sfx.on) Sfx.startMusic(); };
    $('#newBtn').onclick = function () { save('ergsxmas-host', null); teardownHost(); renderSetup(); };
  }

  // =====================================================================
  //  BOOT
  // =====================================================================
  Sfx.on = prefs.sound === true;
  applyPrefs();
  const params = new URLSearchParams(location.search);
  // ----- pupils' self-healing: a phone must never sit on a broken or frozen screen -----
  // The big screen sends something at least every few seconds (heartbeat / backstop refresh). If a phone hears nothing:
  //   10 s → "Reconnecting…" bar;  14 s → reconnect (rejoin the same game as the same pupil);
  //   35 s → reload the page, which rejoins automatically (at most once every 2 minutes, so no reload loops).
  // Script errors on the pupil's screen: redraw it; if errors keep coming, reload and rejoin.
  // They may miss part of a round, but they are always back for the next one.
  const HEAL = { code: null, lastOk: 0, softAt: 0, errors: [] };
  // Only real, fresh news counts as healthy: on Firebase the heartbeat must have moved on (a reconnect can hand back an
  // old saved copy of the game); on direct links any message is fresh.
  function healMark(v) {
    if (!PL) return;
    if (HEAL.code !== PL.code) { HEAL.code = PL.code; HEAL.softAt = 0; HEAL.hb = null; }
    // fresh news = the heartbeat moved on, or any update after the first one since (re)joining (that first one can be an
    // old saved copy). On C2k updates come in bursts, so any real update proves the link works.
    const fresh = (v && v.hb !== undefined && v.hb !== HEAL.hb) || PL.gotFirst;
    if (v && v.hb !== undefined) HEAL.hb = v.hb;
    PL.gotFirst = true;
    if (fresh) HEAL.lastOk = nowMs();
  }
  function canReload() { let at = 0; try { at = +sessionStorage.getItem('ergs.reloadAt') || 0; } catch (e) { /* ignore */ } return Date.now() - at > 120000; }
  function hardReload(why) {
    if (!canReload()) return false;
    try { sessionStorage.setItem('ergs.reloadAt', String(Date.now())); sessionStorage.setItem('ergs.reloadWhy', why); } catch (e) { /* ignore */ }
    location.reload(); return true;
  }
  function healBar(text) { const bar = $('#connbar'); if (bar) { bar.classList.toggle('hide', !text); if (text) bar.textContent = text; } }
  setInterval(function () {
    if (!PL || PL.status === 'notfound') return;
    if (HEAL.code !== PL.code) { HEAL.code = PL.code; HEAL.lastOk = nowMs(); HEAL.softAt = 0; HEAL.hb = null; }
    const t = nowMs(), quiet = t - HEAL.lastOk;
    // patient on purpose: Firebase reconnects by itself, and a needless rejoin redraws the screen (and sits the pupil out
    // of a team game). Bar after 20 s of real silence, fresh connection after 45 s, reload after 90 s.
    if (quiet < 20000) { if (PL.view && PL.healing) { PL.healing = false; healBar(''); } return; }
    PL.healing = true;
    if (quiet > 90000 && hardReload('quiet')) return;
    if (quiet > 45000 && t - HEAL.softAt > 45000) {
      HEAL.softAt = t; const c = PL.code, n = PL.name;
      joinGame(c, n); PL.healing = true;                     // fresh connection, same pupil
      healBar('Reconnecting to the game…'); return;
    }
    healBar(quiet > 60000 ? 'Waiting for the teacher’s screen… keep this page open' : 'Waiting for the big screen… keep this page open');
  }, 2000);
  // A phone must never be left in a minigame: if its screen shows a team game the big screen has finished (or a different
  // one) for 3 s it's redrawn from the latest view; if any team-game screen is still up after 90 s it reconnects for a
  // fresh view, which puts it back wherever the big screen is.
  setInterval(function () {
    if (!PL || !PL.view) return;
    const t = nowMs(), m = PL.mode || '';
    if (m.indexOf('event:') !== 0) { PL.stuckSince = 0; PL.stuckBad = 0; return; }
    const typ = m.split(':')[1], ev = PL.view.event, key = m.split(':').slice(0, 2).join(':');
    if (PL.stuckKey !== key) { PL.stuckKey = key; PL.stuckSince = t; }
    if (!ev || ev.type !== typ) { PL.stuckBad = PL.stuckBad || t; if (t - PL.stuckBad > 3000) { PL.stuckBad = 0; recoverScreen(); } }
    else PL.stuckBad = 0;
    if (t - PL.stuckSince > 90000) { PL.stuckSince = t; const c = PL.code, n = PL.name; joinGame(c, n); }
  }, 1000);
  // Back from another app, screen unlocked, or Wi-Fi back: check straight away instead of waiting for the watchdog.
  function healNow() {
    if (!PL || PL.status === 'notfound') return;
    if (nowMs() - HEAL.lastOk > 20000) { HEAL.softAt = nowMs(); const c = PL.code, n = PL.name; joinGame(c, n); PL.healing = true; healBar('Reconnecting to the game…'); }
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') setTimeout(healNow, 600); });
  window.addEventListener('online', function () { setTimeout(healNow, 600); });
  window.addEventListener('pageshow', function (e) { if (e.persisted) setTimeout(healNow, 300); }); // restored from the back/forward cache
  // Any screen, not just team games: every second, work out which screen the phone SHOULD show from the latest news; if
  // it has shown something else (or an empty screen) for 4 s, redraw. And if the page itself froze for over 5 s,
  // redraw and reconnect the moment it wakes up.
  let lastBeat = nowMs();
  setInterval(function () {
    const t = nowMs(), gap = t - lastBeat; lastBeat = t;
    if (!PL || !PL.view) return;
    if (gap > 5000) { recoverScreen(); healNow(); return; }
    let want = ''; try { want = pMode(); } catch (e) { want = '?'; }
    const main = $('#pmain'), empty = !main || !main.firstElementChild;
    if (want !== PL.mode || empty) { PL.offSince = PL.offSince || t; if (t - PL.offSince > 4000) { PL.offSince = 0; recoverScreen(); } }
    else PL.offSince = 0;
  }, 1000);
  // ↻ Fix my screen (pupil's settings menu) and 📲 Refresh all phones (teacher): reconnect and redraw now
  function fixMyScreen() { if (!PL) return; HEAL.softAt = nowMs(); const c = PL.code, n = PL.name; joinGame(c, n); healBar('Reconnecting to the game…'); }
  // Firebase's fast connection kept dropping: the device switches to short requests (RestDb) — the teacher's screen
  // saves and reloads straight back into the game, a phone simply reconnects.
  window.__ergsTransportFailed = function () {
    if (H && H.game) { try { save('ergsxmas-host', { code: H.code, state: H.game.serialize() }); sessionStorage.setItem('ergs.hostLive', '1'); } catch (e) { /* ignore */ } location.reload(); return; }
    if (PL) fixMyScreen();
  };
  function recoverScreen() { if (!PL || !PL.view) return; window.__recovers = (window.__recovers || 0) + 1; try { (window.__recoverLog = window.__recoverLog || []).push(PL.mode + ' -> ' + pMode()); } catch (e) { /* ignore */ } PL.mode = ''; try { onView(PL.view); } catch (e) { /* the next update will try again */ } }
  function onScriptError(msg) {
    if (!PL || /ResizeObserver|Script error\.?$/.test(String(msg || ''))) return;
    const t = nowMs(); HEAL.errors = HEAL.errors.filter(function (x) { return t - x < 30000; }); HEAL.errors.push(t);
    if (HEAL.errors.length >= 4 && hardReload('errors')) return;
    setTimeout(recoverScreen, 300);                         // redraw this screen from scratch
  }
  window.addEventListener('error', function (e) { onScriptError(e && e.message); });
  window.addEventListener('unhandledrejection', function (e) { onScriptError(e && e.reason && e.reason.message); });

  (function boot() {
    if (params.has('host')) {
      // the teacher's tab was reloaded mid-game (or recovered itself): carry straight on from the save
      let live = false; try { live = sessionStorage.getItem('ergs.hostLive') === '1'; } catch (e) { /* ignore */ }
      const saved = live && load('ergsxmas-host', null);
      if (saved && saved.state) {
        let st = null; try { st = JSON.parse(saved.state); } catch (e) { /* ignore */ }
        if (st && st.phase !== 'ended' && Date.now() - (st.savedAt || 0) < 3 * 3600 * 1000) { autoResume(saved, st); return; }
      }
      renderSetup(); return;
    }
    const code = (params.get('code') || '').replace(/\D/g, '');
    const as = params.get('as');
    const known = code.length === 6 && load('ergsxmas-pid-' + code + (as ? '-' + as : ''), null);
    const name = load('ergsxmas-name', '');
    if (known && name) joinGame(code, name); // page was refreshed mid-game: rejoin as the same player
    else renderHome();
  })();
  window.addEventListener('beforeunload', function (e) { if (H && H.game.phase === 'play') { e.preventDefault(); e.returnValue = ''; } });
  window.__ERGS = { get H() { return H; }, get PL() { return PL; } };
})();
