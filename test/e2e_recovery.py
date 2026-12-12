"""The game keeps going: teacher refresh auto-resumes; a crashing game loop saves, reloads and resumes itself;
a phone stuck on a finished minigame (or one shown for 90 s+) is brought back to the big screen's game."""
import sys, time, subprocess
from playwright.sync_api import sync_playwright
PORT = 8201; BASE = f'http://localhost:{PORT}/index.html'
MOCK = open('/home/claude/xmas/test/mocks.js').read()
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '-d', '/home/claude/xmas/dist'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(.6)
fails = []
def hstate(h): return h.evaluate("(() => { const H = window.__ERGS && window.__ERGS.H; return H ? { phase: H.game.phase, paused: !!H.game.paused, code: H.code, players: H.game.activeList().length, online: H.game.activeList().filter(p => p.online).length } : null; })()")
try:
  with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome'); ctx = b.new_context()
    ctx.add_init_script(MOCK + "\nwindow.ERGS_FIREBASE_CONFIG = {databaseURL: 'https://mock.firebaseio.com'};")
    h = ctx.new_page(); h.on('dialog', lambda d: d.accept()); h.goto(BASE + '?host'); h.click('#openRoom'); h.wait_for_selector('.bigcode'); code = h.inner_text('.bigcode')
    ps = []
    for i in range(3):
        p = ctx.new_page(); p.set_viewport_size({'width': 390, 'height': 780}); p.goto(BASE + f'?code={code}&as=rec{i}'); p.fill('#name', f'Kid{i}'); p.click('button[type=submit]'); p.wait_for_selector('#lobby-name'); ps.append(p)
    h.click('#startBtn'); h.wait_for_function('window.__ERGS.H.game.phase==="play"'); time.sleep(4)

    if '--only4' in sys.argv: pass
    # 1) teacher refreshes the page mid-game
    h.reload(); t0 = time.time()
    try: h.wait_for_function("window.__ERGS.H && window.__ERGS.H.game.phase === 'play' && !window.__ERGS.H.game.paused", timeout=30000)
    except Exception: pass
    st = hstate(h); time.sleep(6); st2 = hstate(h)
    print(f'1) teacher refresh: resumed by itself in {time.time()-t0:.1f}s -> {st}; pupils back online after 6s: {st2 and st2["online"]}/3')
    if not (st and st['phase'] == 'play' and not st['paused'] and st['code'] == code and st2['online'] == 3): fails.append('teacher refresh')

    # 2) the game loop starts crashing
    h.evaluate("(() => { window.__before = 1; const g = window.__ERGS.H.game; g.tick = function () { throw new Error('simulated crash'); }; })()"); t1 = time.time()
    for _ in range(80):
        try:
            if h.evaluate("!window.__before && sessionStorage.getItem('ergs.hostWhy') === 'game' && !!window.__ERGS && !!window.__ERGS.H && window.__ERGS.H.game.phase === 'play' && !window.__ERGS.H.game.paused"): break
        except Exception: pass
        time.sleep(0.5)
    st = hstate(h); time.sleep(6); st2 = hstate(h); r0 = h.evaluate("window.__ERGS.H.game.remaining()"); time.sleep(2); r1 = h.evaluate("window.__ERGS.H.game.remaining()")
    print(f'2) crashing game loop: recovered in {time.time()-t1:.1f}s -> {st}; clock running again: {r1 < r0}; pupils online: {st2 and st2["online"]}/3')
    if not (st and st['phase'] == 'play' and not st['paused'] and r1 < r0 and st2['online'] == 3): fails.append('loop crash')

    # 3) a phone left showing a minigame that has finished
    ps[0].evaluate("(() => { const P = window.__ERGS.PL; P.mode = 'event:grinch:live:1'; document.querySelector('#pmain').innerHTML = '<div>stuck on Mr Butler</div>'; })()"); t2 = time.time()
    try: ps[0].wait_for_function("(window.__ERGS.PL.mode || '').indexOf('event:') !== 0", timeout=15000)
    except Exception: pass
    m = ps[0].evaluate('window.__ERGS.PL.mode'); print(f'3) phone stuck on a finished minigame: back to "{m}" after {time.time()-t2:.1f}s')
    if (m or '').startswith('event:'): fails.append('stuck minigame')

    # 4) a minigame screen still showing after 90 s (fake the clock on that screen)
    h.evaluate("(() => { const g = window.__ERGS.H.game; g.event = null; g.startEvent('grinch'); g.event.phaseEnds = g.now() + 600000; })()")
    ps[1].wait_for_function("(window.__ERGS.PL.mode || '').indexOf('event:grinch') === 0", timeout=20000)
    pl = ps[1].evaluate("(() => { const P = window.__ERGS.PL; P.stuckKey = P.mode.split(':').slice(0, 2).join(':'); P.stuckSince = performance.now() - 91000; P.__old = true; return P.pid; })()")
    time.sleep(3); fresh = ps[1].evaluate("!window.__ERGS.PL.__old && window.__ERGS.PL.pid")
    print(f'4) minigame screen up for 90 s+: reconnected for a fresh view as the same pupil: {fresh == pl}')
    if fresh != pl: fails.append('90s cap')
    # 5) any screen (not a team game) showing the wrong thing / emptied
    h.evaluate("(() => { const g = window.__ERGS.H.game; if (g.event) g.event.phaseEnds = g.now(); })()"); time.sleep(8)
    ps[2].evaluate("(() => { const P = window.__ERGS.PL; P.mode = 'lobby'; document.querySelector('#pmain').innerHTML = ''; })()"); t5 = time.time()
    try: ps[2].wait_for_function("window.__ERGS.PL.mode !== 'lobby' && document.querySelector('#pmain') && document.querySelector('#pmain').firstElementChild", timeout=15000)
    except Exception: pass
    m = ps[2].evaluate('window.__ERGS.PL.mode'); print(f'5) any screen gone wrong/empty: back to "{m}" after {time.time()-t5:.1f}s')
    if m == 'lobby': fails.append('wrong screen')

    # 6) the phone's page freezes for 7 seconds
    ps[0].evaluate("(() => { window.__ERGS.PL.__old = true; })()")
    try: ps[0].evaluate("(() => { const t = Date.now(); while (Date.now() - t < 7000) {} })()", )
    except Exception: pass
    time.sleep(3); fresh = ps[0].evaluate("!window.__ERGS.PL.__old && !!window.__ERGS.PL.view")
    print(f'6) phone page frozen for 7 s: redrawn and reconnected afterwards: {fresh}')
    if not fresh: fails.append('freeze')

    # 7) pupil presses "Fix my screen"
    ps[1].evaluate("(() => { window.__ERGS.PL.__old = true; })()")
    ps[1].click('#gear'); ps[1].click('#pf-fix'); time.sleep(2)
    fresh = ps[1].evaluate("!window.__ERGS.PL.__old && !!window.__ERGS.PL.view"); print(f'7) "Fix my screen" button: reconnected: {fresh}')
    if not fresh: fails.append('fix button')

    # 8) teacher presses "Refresh phones"
    for p in ps: p.evaluate("(() => { window.__ERGS.PL.__old = true; })()")
    h.click('#resyncBtn'); time.sleep(7)
    fresh = [p.evaluate("!window.__ERGS.PL.__old && !!window.__ERGS.PL.view") for p in ps]; print(f'8) teacher "Refresh phones": phones reconnected {sum(fresh)}/3')
    if not all(fresh): fails.append('refresh phones')
    # 9) a pupil refreshes partway through a team game: sits it out (score kept), back for the next one
    h.evaluate("(() => { const g = window.__ERGS.H.game; g.event = null; g.startEvent('hunt'); g.event.phaseEnds = g.now() + 300; })()")
    ps[2].wait_for_function("(window.__ERGS.PL.mode || '').indexOf('event:hunt:live') === 0", timeout=20000)
    pid2 = ps[2].evaluate('window.__ERGS.PL.pid')
    h.evaluate(f"(() => {{ const g = window.__ERGS.H.game; g.event.phaseEnds = g.now() + 15000; g.players['{pid2}'].gscore = 25; }})()")
    ps[2].reload(); ps[2].wait_for_function("window.__ERGS.PL && window.__ERGS.PL.view", timeout=30000); time.sleep(2)
    m = ps[2].evaluate('window.__ERGS.PL.mode'); txt = ps[2].evaluate("document.querySelector('#pmain').innerText.slice(0, 60)")
    print(f'9) refreshed mid-game: screen "{m}" ({txt!r})')
    if not (m or '').startswith('sitout:'): fails.append('sit out')
    time.sleep(3); kept = h.evaluate(f"window.__ERGS.H.game.players['{pid2}'].gscore")   # still there while sitting out
    h.evaluate("(() => { const g = window.__ERGS.H.game; g.event.phaseEnds = g.now(); })()")
    ps[2].wait_for_function("(window.__ERGS.PL.mode || '').indexOf('sitout') !== 0", timeout=30000)
    print(f'   after that game: back to "{ps[2].evaluate("window.__ERGS.PL.mode")}"; score kept: {kept}')
    if kept != 25: fails.append('score kept')
    h.evaluate("(() => { const g = window.__ERGS.H.game; g.event = null; g.startEvent('stack'); g.event.phaseEnds = g.now() + 300; })()")
    try: ps[2].wait_for_function("(window.__ERGS.PL.mode || '').indexOf('event:stack:live') === 0", timeout=20000); nxt = True
    except Exception: nxt = False
    print(f'   plays the next team game normally: {nxt}')
    if not nxt: fails.append('next game')
    print('RECOVERY E2E ' + ('PASSED' if not fails else 'FAILED: ' + ', '.join(fails)))
finally:
    srv.kill()
