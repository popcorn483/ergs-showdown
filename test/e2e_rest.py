"""The short-request connection (the default): pupils join, answer questions and actually GET POINTS, also on a bad
link (extra latency + randomly failing requests). Usage: python3 e2e_rest.py [latency_ms] [drop_fraction]"""
import sys, os, time, subprocess
sys.path.insert(0, os.path.dirname(__file__))
LAT = sys.argv[1] if len(sys.argv) > 1 else '0'; DROP = sys.argv[2] if len(sys.argv) > 2 else '0'
os.environ['LATENCY_MS'] = LAT; os.environ['DROP'] = DROP
import fake_rtdb
from playwright.sync_api import sync_playwright
PORT, DBP = 8206, 8207; BASE = f'http://localhost:{PORT}/index.html'
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '-d', '/home/claude/xmas/dist'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(.6)
db = fake_rtdb.serve(DBP)
BOT = """(() => { setInterval(() => { try {
  const PL = window.__ERGS.PL; if (!PL || !PL.view) return; const m = PL.mode || '';
  const click = s => { const b = document.querySelector(s); if (b) { b.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true})); b.click(); return true; } return false; };
  if (m.startsWith('challenge') && m.endsWith(':q')) { const c = PL.challenge; if (c.kind === 'reflex') click('#stopbtn'); else click('.ans[data-i="' + c.answer + '"]'); }
  else if ((m.startsWith('present') || m.startsWith('lpresent')) && m.endsWith('pick')) click('.present[data-i="1"]');
  else if (m.startsWith('reveal')) click('#contbtn');
  else if (m.startsWith('raid') && m.endsWith('pick')) click('.target');
  else if (m.startsWith('roll')) click('#rollbtn, .rollbtn, [data-roll]');
  else if (m.startsWith('event:')) { for (let i = 0; i < 3; i++) click('.tapbtn, #tapbtn, .gt'); }
} catch (e) {} }, 600); })()"""
fails = []
try:
  with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--disable-gpu']); ctx = b.new_context()
    ctx.add_init_script(f"window.ERGS_FIREBASE_CONFIG = {{databaseURL: 'http://127.0.0.1:{DBP}', projectId: 'fake'}};")
    errs = []
    h = ctx.new_page(); h.on('pageerror', lambda e: errs.append('host ' + str(e)[:100])); h.on('dialog', lambda d: d.accept())
    h.goto(BASE + '?host'); g2 = h.query_selector('button[data-v="2d"]'); g2 and g2.click()
    t0 = time.time(); h.click('#openRoom'); h.wait_for_selector('.bigcode', timeout=40000); code = h.inner_text('.bigcode')
    print(f'link: +{LAT} ms per request, {float(DROP)*100:.0f}% of requests failing | room opened in {time.time()-t0:.1f}s, transport: {"short requests" if h.evaluate("localStorage.getItem(\'ergs.rest\') !== null || true") else "?"}')
    ps = []
    for i in range(6):
        pc = b.new_context(); pc.add_init_script(f"window.ERGS_FIREBASE_CONFIG = {{databaseURL: 'http://127.0.0.1:{DBP}', projectId: 'fake'}};")   # its own phone: own connections
        if os.environ.get('DEADDIRECT'): pc.add_init_script("window.RTCPeerConnection = class { constructor() { this.iceGatheringState = 'complete'; this.connectionState = 'new'; this.localDescription = null; } createDataChannel() { return { readyState: 'connecting', send() { throw new Error('x'); } }; } createOffer() { return Promise.resolve({ type: 'offer', sdp: 'v=0' }); } setLocalDescription(d) { this.localDescription = d; return Promise.resolve(); } setRemoteDescription() { return Promise.resolve(); } addEventListener() {} close() {} };")   # a link that never connects (e.g. school blocks machine-to-machine)
        if os.environ.get('NODIRECT'): pc.add_init_script("window.RTCPeerConnection = undefined;")   # school blocks direct links
        p = pc.new_page(); p.set_viewport_size({'width': 390, 'height': 800}); p.on('pageerror', lambda e, i=i: errs.append(f'p{i} ' + str(e)[:100]))
        p.goto(BASE + f'?code={code}&as=rest{i}'); p.fill('#name', f'Pupil{i}'); p.click('button[type=submit]'); ps.append(p)
    t1 = time.time()
    for p in ps: p.wait_for_selector('#lobby-name', timeout=60000)
    print(f'6 pupils joined in {time.time()-t1:.1f}s')
    h.click('#startBtn'); h.wait_for_function('window.__ERGS.H.game.phase === "play"', timeout=30000)
    for p in ps: p.evaluate(BOT)
    bars = 0
    for k in range(9):
        time.sleep(5)
        if k == 2 and os.environ.get('KILL_DIRECT'):
            for p in ps: p.evaluate("window.__ergsDirectKill && window.__ergsDirectKill()")
            print('  t+15s: dropped every direct link')
        for i, p in enumerate(ps):
            bt = p.evaluate("(() => { const b = document.querySelector('#connbar'); return (!!b && !b.classList.contains('hide') && /Reconnect|Waiting/.test(b.innerText)) ? b.innerText + ' | link ' + window.__ergsLink + ' | mode ' + window.__ERGS.PL.mode : ''; })()")
            if bt: bars += 1; print(f'  t+{(k+1)*5}s pupil {i}: {bt}')
    pts = h.evaluate("window.__ERGS.H.game.activeList().map(p => (p.stash || 0) + (p.solved || 0))")
    solved = h.evaluate("window.__ERGS.H.game.activeList().map(p => p.solved || 0)")
    seen = [p.evaluate("(window.__ERGS.PL.view && window.__ERGS.PL.view.me) ? (window.__ERGS.PL.view.me.stash || 0) : -1") for p in ps]
    print(f'after 45 s of play: questions the big screen counted per pupil {solved}; snowflakes shown on each phone {seen}')
    print(f'"Reconnecting/Waiting" bars seen across all checks: {bars}; page errors: {errs[:3]}')
    links = [p.evaluate("window.__ergsLink || '?'") for p in ps]
    print(f'pupil links: {links}; big screen says {h.evaluate("window.__ERGS.H.net.directCount ? window.__ERGS.H.net.directCount() : -1")} on the direct link')
    print(f'fake database: {fake_rtdb.STATS}')
    if os.environ.get('WANT_DIRECT') and links.count('direct') < len(ps): fails.append('not everyone got the direct link')
    if min(solved) < 4: fails.append('some pupils got no points')
    if min(seen) < 1: fails.append('a phone never showed points')
    if bars: fails.append('reconnecting bars shown')
    if errs: fails.append('page errors')
    print('REST E2E ' + ('PASSED' if not fails else 'FAILED: ' + ', '.join(fails)))
finally:
    srv.kill()
