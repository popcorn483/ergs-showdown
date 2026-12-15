"""Pupils' phones heal themselves: lost connection -> reconnect/reload -> back in the game; broken screen -> redraw/reload."""
import sys, time, subprocess
from playwright.sync_api import sync_playwright
PORT = 8197; BASE = f'http://localhost:{PORT}/index.html'
MOCK = open('/home/claude/xmas/test/mocks.js').read()
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '-d', '/home/claude/xmas/dist'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(.6)
def state(p): return p.evaluate("(() => { const P = window.__ERGS && window.__ERGS.PL; return P ? { pid: P.pid, mode: P.mode, hasView: !!P.view, bar: (document.querySelector('#connbar') && !document.querySelector('#connbar').classList.contains('hide')) ? document.querySelector('#connbar').innerText : '' } : null; })()")
fails = []
try:
  with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome'); ctx = b.new_context()
    # this test is about the web route dying, so no direct school-network links here (they'd keep the phone alive)
    ctx.add_init_script(MOCK + "\nwindow.ERGS_FIREBASE_CONFIG = {databaseURL: 'https://mock.firebaseio.com'}; window.RTCPeerConnection = undefined;")
    h = ctx.new_page(); h.goto(BASE + '?host'); h.click('#openRoom'); h.wait_for_selector('.bigcode'); code = h.inner_text('.bigcode')
    ps = []
    for i in range(3):
        p = ctx.new_page(); p.set_viewport_size({'width': 390, 'height': 780}); p.goto(BASE + f'?code={code}&as=heal{i}'); p.fill('#name', f'Kid{i}'); p.click('button[type=submit]'); p.wait_for_selector('#lobby-name'); ps.append(p)
    h.click('#startBtn'); h.wait_for_function('window.__ERGS.H.game.phase==="play"'); time.sleep(3)

    # 1) phone 0 loses its connection for good (until the page reloads)
    pid0 = state(ps[0])['pid']; ps[0].evaluate('window.__FB_DEAF = true'); t0 = time.time(); seen = set()
    while time.time() - t0 < 130:
        st = state(ps[0])
        if st and st['bar']: seen.add(st['bar'][:25])
        if time.time() - t0 > 30 and st and st['hasView'] and not st['bar'] and ps[0].evaluate('!window.__FB_DEAF'): break
        time.sleep(1)
    st = state(ps[0]); why = ps[0].evaluate("sessionStorage.getItem('ergs.reloadWhy')")
    print(f'1) lost connection: messages shown {sorted(seen)}; back after {time.time()-t0:.0f}s via {why}; same pupil: {st and st["pid"] == pid0}; screen: {st and st["mode"]}')
    if not (st and st['hasView'] and st['pid'] == pid0 and why == 'quiet'): fails.append('lost connection')
    hostSees = h.evaluate(f'!!window.__ERGS.H.game.players["{pid0}"] && window.__ERGS.H.game.players["{pid0}"].connected !== false')
    print('   big screen still has the pupil:', hostSees)

    # 2) phone 1's screen breaks: wiped and erroring
    pid1 = state(ps[1])['pid']
    ps[1].evaluate("document.querySelector('#pmain').innerHTML = ''; window.dispatchEvent(new ErrorEvent('error', {message: 'boom'}))")
    time.sleep(2); m1 = state(ps[1])['mode']; filled = ps[1].evaluate("document.querySelector('#pmain') && document.querySelector('#pmain').innerText.trim().length > 0")
    print(f'2a) one error: screen redrawn: {filled} (mode {m1})')
    if not filled: fails.append('redraw')
    for k in range(4): ps[1].evaluate("window.dispatchEvent(new ErrorEvent('error', {message: 'boom again'}))"); time.sleep(0.2)
    t1 = time.time()
    try: ps[1].wait_for_function("window.__ERGS && window.__ERGS.PL && window.__ERGS.PL.view && sessionStorage.getItem('ergs.reloadWhy') === 'errors'", timeout=30000)
    except Exception: pass
    st = state(ps[1]); why = ps[1].evaluate("sessionStorage.getItem('ergs.reloadWhy')")
    print(f'2b) repeated errors: reloaded ({why}) and back in {time.time()-t1:.0f}s as the same pupil: {st and st["pid"] == pid1}, screen {st and st["mode"]}')
    if not (st and st['hasView'] and st['pid'] == pid1 and why == 'errors'): fails.append('errors reload')

    # 3) phone 2 untouched the whole time
    print('3) untouched phone fine:', state(ps[2])['hasView'], 'bar:', repr(state(ps[2])['bar']))
    print('SELF-HEAL E2E ' + ('PASSED' if not fails else 'FAILED: ' + ', '.join(fails)))
finally:
    srv.kill()
