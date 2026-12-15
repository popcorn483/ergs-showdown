"""Class-size load test over a slow (C2k-like) Firebase link: how far behind the big screen do pupils' phones fall?
Usage: python3 load_firebase.py <dist dir> <pupils> <bytes per second> <seconds>"""
import sys, time, subprocess, statistics
from playwright.sync_api import sync_playwright
DIST, N, BW, SECS = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4])
PORT = 8130 + (hash(DIST) % 50); BASE = f'http://localhost:{PORT}/index.html'
MOCK = open('/home/claude/xmas/test/mocks.js').read()
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '-d', DIST], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(.6)
BOT = """(() => { setInterval(() => { try {
  const PL = window.__ERGS.PL; if (!PL || !PL.view) return; const m = PL.mode || '';
  if (Math.random() < 0.5) return;  // a real pupil, not a machine gun
  if (m.startsWith('challenge') && m.endsWith(':q')) { const c = PL.challenge; if (c.kind === 'reflex') { const b = document.querySelector('#stopbtn'); b && b.click(); } else { const b = document.querySelector('.ans[data-i="' + c.answer + '"]'); b && b.click(); } }
  else if ((m.startsWith('present') || m.startsWith('lpresent')) && m.endsWith('pick')) { const b = document.querySelector('.present[data-i="1"]'); b && b.click(); }
  else if (m.startsWith('reveal')) { const b = document.querySelector('#contbtn'); b && b.click(); }
  else if (m.startsWith('raid') && m.endsWith('pick')) { const b = document.querySelector('.target'); b && b.click(); }
} catch (e) {} }, 1000); })()"""
errors = []
try:
  with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--disable-gpu'])
    ctx = b.new_context()
    ctx.add_init_script(MOCK + f"\nwindow.ERGS_FIREBASE_CONFIG = {{databaseURL: 'https://mock.firebaseio.com'}}; window.__FB_BW = {BW};")
    h = ctx.new_page(); h.on('pageerror', lambda e: errors.append('host ' + str(e)[:120])); h.on('dialog', lambda d: d.accept())
    h.goto(BASE + '?host'); h.click('#s-mode button[data-v="race"]')
    g2 = h.query_selector('button[data-v="2d"]');  g2 and g2.click()
    h.click('#openRoom'); h.wait_for_selector('.bigcode', timeout=20000); code = h.inner_text('.bigcode')
    ps = []
    for i in range(N):
        p = ctx.new_page(); p.on('pageerror', lambda e, i=i: errors.append(f'p{i} ' + str(e)[:120]))
        p.goto(BASE + f'?code={code}&as=load{i}'); p.fill('#name', f'Pupil{i}'); p.click('button[type=submit]'); ps.append(p)
    t0 = time.time()
    for p in ps: p.wait_for_selector('#lobby-name', timeout=120000)
    print(f'all {N} joined in {time.time()-t0:.1f}s')
    h.click('#startBtn')
    for p in ps: p.evaluate(BOT)
    # stamp every update with the big screen's clock (same machine, so phones can compare)
    h.evaluate("(() => { const g = window.__ERGS.H.game, c0 = g.common.bind(g); g.common = function () { const c = c0(); c._t = Date.now(); return c; }; })()")
    start = time.time(); lags = []; worst = []; barsSeen = []
    while time.time() - start < SECS:
        time.sleep(5)
        q = h.evaluate('window.__fbQueued || 0')
        ls = []
        for p in ps:
            v = p.evaluate('window.__ERGS.PL.view && window.__ERGS.PL.view._t ? (Date.now() - window.__ERGS.PL.view._t) : null')
            ls.append(v / 1000 if v is not None else (time.time() - start))   # no stamped update yet: behind since the stamp began
        bars = sum(1 for p in ps if p.evaluate("(() => { const b = document.querySelector('#connbar'); return !!b && !b.classList.contains('hide') && /Waiting|Reconnect/.test(b.innerText); })()"))
        barsSeen.append(bars)
        lags.append(statistics.mean(ls)); worst.append(max(ls))
        print(f'  t={time.time()-start:4.0f}s  phones behind big screen: average {statistics.mean(ls):5.1f}s, worst {max(ls):5.1f}s  (host writes queued: {q})')
    sent = h.evaluate('window.__fbBytes || 0')
    rejoins = sum(p.evaluate("window.__ERGS.PL && window.__ERGS.PL.gotFirst !== undefined ? 0 : 0") for p in ps)
    print(f'phones showing a waiting/reconnecting bar at each check: {barsSeen}')
    print(f'RESULT {DIST}: average lag {statistics.mean(lags):.1f}s, worst {max(worst):.1f}s, host sent {sent/1024/(time.time()-start):.1f} KB/s, errors {len(errors)} {errors[:3]}')
finally:
    srv.kill()
