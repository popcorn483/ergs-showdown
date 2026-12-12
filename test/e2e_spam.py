"""Pupils mashing every minigame: the phone must stay responsive (no errors, no pile-up of elements, frames still
drawing), the big screen must only accept believable scores, and the phone must return to the main game afterwards."""
import sys, os, time, subprocess, json
from playwright.sync_api import sync_playwright
PORT = 8203; BASE = f'http://localhost:{PORT}/index.html'
G = 'window.__ERGS.H.game'
import re
GAMES = os.environ.get('GAMES') or ''
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '-d', '/home/claude/xmas/dist'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(.6)
SPAM = """(() => { window.__spamN = 0; const keys = ['ArrowUp','ArrowLeft','ArrowRight','ArrowDown',' ','1','2','3','4','Enter'];
  window.__spam = setInterval(() => { for (let r = 0; r < 4; r++) {
    const els = [...document.querySelectorAll('.gt, button, .ans, .present, .tapbtn, canvas')].filter(e => !e.closest('#phead') && !e.closest('.gearmenu') && !/gear|menu|settings|leave|quit/i.test((e.id || '') + (e.className || '') + (e.textContent || '').slice(0, 12)));
    if (!els.length) break; const el = els[Math.floor(Math.random() * els.length)], b = el.getBoundingClientRect();
    const x = b.left + Math.random() * b.width, y = b.top + Math.random() * b.height, o = { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1 };
    el.dispatchEvent(new PointerEvent('pointerdown', o)); el.dispatchEvent(new PointerEvent('pointermove', Object.assign({}, o, { clientX: x + 40 }))); el.dispatchEvent(new PointerEvent('pointerup', Object.assign({}, o, { clientX: x + 40 }))); el.click && el.click();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: keys[Math.floor(Math.random() * keys.length)], bubbles: true })); window.__spamN++; } }, 8); })()"""
FPS = """new Promise(res => { let n = 0; const t0 = performance.now(); (function f() { n++; if (performance.now() - t0 < 1000) requestAnimationFrame(f); else res(n); })(); })"""
bad = []
try:
  with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome'); ctx = b.new_context(viewport={'width': 1300, 'height': 800})
    h = ctx.new_page(); h.goto(BASE + '?host&net=local'); h.click('#s-mode button[data-v="race"]'); h.click('#openRoom'); h.wait_for_selector('.bigcode'); code = h.inner_text('.bigcode')
    p = ctx.new_page(); p.set_viewport_size({'width': 390, 'height': 800}); errs = []
    p.on('pageerror', lambda e: errs.append(str(e)[:120])); p.on('dialog', lambda d: d.dismiss())
    p.goto(BASE + f'?code={code}&net=local&as=spam0'); p.fill('#name', 'Masher'); p.click('button[type=submit]'); p.wait_for_selector('#lobby-name')
    h.click('#startBtn'); h.wait_for_function(f'{G}.phase==="play"', timeout=15000)
    CAPS = json.loads(subprocess.run(['node', '-e', "const E=require('/home/claude/xmas/src/engine.js').EVENT_INFO; const o={}; for (const k in E) o[k]=E[k].scored||0; console.log(JSON.stringify(o))"], capture_output=True, text=True).stdout)
    games = GAMES.split(',') if GAMES else [k for k in CAPS.keys() if k != 'blizzard']
    print(f'{"game":10} {"mashes":>6} {"fps":>4} {"nodes":>6} {"score/taps":>11} {"cap":>5}  back to game')
    for ev in games:
        errs.clear()
        h.evaluate(f'(()=>{{const g={G}; g.event=null; g.startEvent("{ev}"); g.event.phaseEnds=g.now()+300;}})()')
        try: p.wait_for_function(f'(window.__ERGS.PL.mode||"").indexOf("event:{ev}:live")===0', timeout=10000)
        except Exception: bad.append(f'{ev}: never reached live'); continue
        n0 = p.evaluate('document.getElementsByTagName("*").length')
        p.evaluate(SPAM); time.sleep(4)
        fps = p.evaluate(FPS); nodes = p.evaluate('document.getElementsByTagName("*").length'); mashes = p.evaluate('window.__spamN')
        p.evaluate('clearInterval(window.__spam)')
        pid = p.evaluate('window.__ERGS.PL.pid')
        sc = h.evaluate(f'(()=>{{const p={G}.players["{pid}"]; return [p.gscore||0, p.taps||0]}})()'); cap = CAPS.get(ev, 0)
        h.evaluate(f'(()=>{{const g={G}; if (g.event) g.event.phaseEnds=g.now();}})()')
        t0 = time.time(); back = None
        while time.time() - t0 < 15:
            m = p.evaluate('window.__ERGS.PL.mode') or ''
            if not m.startswith('event:') and h.evaluate(f'!{G}.event'): back = time.time() - t0; break
            time.sleep(0.25)
        print(f'{ev:10} {mashes:6} {fps:4} {nodes:6} {str(sc):>11} {cap:5}  {"%.1fs" % back if back is not None else "STUCK"}  {errs[:1] if errs else ""}')
        if errs: bad.append(f'{ev}: errors {errs[:2]}')
        if fps < 20: bad.append(f'{ev}: phone slowed to {fps} fps')
        if nodes > n0 + 600: bad.append(f'{ev}: elements piled up ({n0} -> {nodes})')
        if back is None: bad.append(f'{ev}: phone stuck after the game')
        if cap and sc[0] > cap: bad.append(f'{ev}: impossible score {sc[0]} > {cap}')
    print('SPAM E2E ' + ('PASSED' if not bad else 'FAILED:\n  ' + '\n  '.join(bad)))
finally:
    srv.kill()
