"""Normal play must never trigger the 'wrong screen' recovery: 6 pupils with bots play a board game (and a race) for
a few minutes on each connection type; every screen recovery is counted and must be zero."""
import sys, time, subprocess
from playwright.sync_api import sync_playwright
PORT = 8204; BASE = f'http://localhost:{PORT}/index.html'
MOCK = open('/home/claude/xmas/test/mocks.js').read()
SECS = int(sys.argv[1]) if len(sys.argv) > 1 else 150
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '-d', '/home/claude/xmas/dist'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(.6)
BOT = """(() => { setInterval(() => { try {
  const PL = window.__ERGS.PL; if (!PL || !PL.view) return; const m = PL.mode || '';
  if (Math.random() < 0.4) return;
  const click = s => { const b = document.querySelector(s); if (b) { b.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true})); b.click(); return true; } return false; };
  if (m.startsWith('challenge') && m.endsWith(':q')) { const c = PL.challenge; if (c.kind === 'reflex') click('#stopbtn'); else click('.ans[data-i="' + (Math.random() < 0.8 ? c.answer : 0) + '"]'); }
  else if ((m.startsWith('present') || m.startsWith('lpresent')) && m.endsWith('pick')) click('.present[data-i="1"]');
  else if (m.startsWith('reveal')) click('#contbtn');
  else if (m.startsWith('raid') && m.endsWith('pick')) click('.target');
  else if (m.startsWith('roll')) click('#rollbtn, .rollbtn, [data-roll]');
  else if (m.startsWith('hype') || m.startsWith('duel') || m.startsWith('event:')) { for (let i = 0; i < 4; i++) click('.tapbtn, #tapbtn, .gt'); }
} catch (e) {} }, 700); })()"""
total = 0
try:
  with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--disable-gpu'])
    for net, mode in [('local', 'party'), ('firebase', 'party'), ('local', 'race')]:
        ctx = b.new_context()
        if net == 'firebase': ctx.add_init_script(MOCK + "\nwindow.ERGS_FIREBASE_CONFIG = {databaseURL: 'https://mock.firebaseio.com'};"); q = ''
        else: q = '&net=local'
        h = ctx.new_page(); h.on('dialog', lambda d: d.accept()); h.goto(BASE + '?host' + q)
        h.click(f'#s-mode button[data-v="{mode}"]'); g2 = h.query_selector('button[data-v="2d"]'); g2 and g2.click()
        h.click('#openRoom'); h.wait_for_selector('.bigcode'); code = h.inner_text('.bigcode')
        ps = []
        for i in range(6):
            p = ctx.new_page(); p.set_viewport_size({'width': 390, 'height': 800}); p.goto(BASE + f'?code={code}{q}&as=fa{i}'); p.fill('#name', f'Pupil{i}'); p.click('button[type=submit]'); ps.append(p)
        for p in ps: p.wait_for_selector('#lobby-name', timeout=30000)
        h.click('#startBtn')
        for p in ps: p.evaluate(BOT)
        time.sleep(SECS)
        rec = [(p.evaluate('window.__recovers || 0'), p.evaluate('(window.__recoverLog || []).slice(0, 4)')) for p in ps]
        n = sum(r[0] for r in rec); total += n
        modes = h.evaluate("(() => { const g = window.__ERGS.H.game; return g.phase + ' round ' + (g.round || '-') + ' ' + (g.stage || ''); })()")
        print(f'{net:8} {mode:5} {SECS}s (big screen now: {modes}): screen recoveries {n}', [r[1] for r in rec if r[0]][:3])
        ctx.close()
    print('FALSE-ALARM E2E ' + ('PASSED' if total == 0 else f'FAILED ({total} recoveries during normal play)'))
finally:
    srv.kill()
