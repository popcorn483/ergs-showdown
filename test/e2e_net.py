"""Run a short game through the PeerJS and Firebase adapters (mocked libraries), including dropped connections."""
import sys, time, random, subprocess
from playwright.sync_api import sync_playwright
sys.path.insert(0, '/home/claude/xmas/test')
PORT = 8125
BASE = f'http://localhost:{PORT}/index.html'
MOCK = open('/home/claude/xmas/test/mocks.js').read()
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '-d', '/home/claude/xmas/dist'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(0.6)
errors = []

def run(mode):
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path='/usr/bin/google-chrome')
        ctx = b.new_context()
        init = MOCK + ("\nwindow.ERGS_FIREBASE_CONFIG = {databaseURL: 'https://mock.firebaseio.com'};" if mode == 'firebase' else '')
        ctx.add_init_script(init)
        q = '&net=peer' if mode == 'peer' else ''
        def watch(p, l):
            p.on('pageerror', lambda e: errors.append(f'[{mode} {l}] {e}'))
            p.on('console', lambda m: errors.append(f'[{mode} {l}] console.{m.type}: {m.text}') if m.type == 'error' else None)
            p.on('dialog', lambda d: d.accept())
        h = ctx.new_page(); watch(h, 'host'); h.goto(BASE + '?host' + q)
        assert mode in h.inner_text('body').lower() or ('peer' in h.inner_text('body').lower() if mode == 'peer' else 'firebase' in h.inner_text('body').lower())
        h.click('#openRoom'); h.wait_for_selector('.bigcode', timeout=8000)
        code = h.inner_text('.bigcode')
        ps = []
        for i in range(4):
            p = ctx.new_page(); p.set_viewport_size({'width': 390, 'height': 800}); watch(p, f'p{i}')
            p.goto(BASE + f'?code={code}{q}&as={mode}{i}'); p.fill('#name', f'Kid{i}'); p.click('button[type=submit]'); ps.append(p)
        for p in ps: p.wait_for_selector('#lobby-name', timeout=10000)
        # wrong code -> not found
        bad = ctx.new_page(); watch(bad, 'bad'); bad.goto(BASE + f'?code=111111{q}&as=bad'); bad.fill('#name', 'X'); bad.click('button[type=submit]')
        h.click('#startBtn'); h.wait_for_selector('#board, #board3d, #track .lane', timeout=10000)
        solved = 0
        end = time.time() + 12
        while time.time() < end:
            for p in ps:
                m = p.evaluate('window.__ERGS.PL.mode')
                try:
                    if m.startswith('challenge') and m.endswith(':q'):
                        c = p.evaluate('window.__ERGS.PL.challenge')
                        if c['kind'] == 'reflex': p.click('#stopbtn', timeout=1000)
                        else: p.click(f'.ans[data-i="{c["answer"]}"]', timeout=1000)
                    elif (m.startswith('present') or m.startswith('lpresent')) and m.endswith('pick'): p.click('.present[data-i="1"]', timeout=1000); solved += 1
                    elif m.startswith('reveal'): p.click('#contbtn', timeout=1000)
                    elif m.startswith('raid') and m.endswith('pick'): p.click('.target', timeout=1000)
                except Exception:
                    pass
        assert solved >= 4, f'{mode}: presents opened {solved}'
        # drop every connection on the network and check everyone recovers
        if mode == 'peer':
            for p in ps: p.evaluate('window.__mockDrop()')
            time.sleep(0.2)
            assert any(not p.query_selector('#connbar.hide') for p in ps), 'reconnect banner shown'
            time.sleep(6)
            h.evaluate('window.__ERGS.H.game.pause(true)')  # freeze scores so we can compare exactly
            h.evaluate('window.__ERGS.H.game.list().forEach(p => p.stash += 7); window.__ERGS.H.game.touchAll()')
            time.sleep(1.5)
            for i, p in enumerate(ps):
                pid = p.evaluate('window.__ERGS.PL.pid')
                want = h.evaluate(f'window.__ERGS.H.game.players["{pid}"].stash')
                got = p.evaluate('window.__ERGS.PL.view.me.stash')
                assert got == want, f'p{i} resynced after drop: {got} vs {want}'
                assert p.query_selector('#connbar.hide'), 'banner hidden again'
            h.evaluate('window.__ERGS.H.game.pause(false)')
        h.click('#evMenuBtn'); h.click('[data-ev="snowball"]'); time.sleep(4.5)
        for p in ps:
            for _ in range(5): p.click('#tapbtn', timeout=2000, force=True)
        time.sleep(1.2)
        taps = h.evaluate('window.__ERGS.H.game.activeList().map(p=>p.taps)')
        assert all(t == 5 for t in taps), f'{mode}: taps arrived {taps}'
        h.click('#endBtn'); h.wait_for_selector('.podium')
        for p in ps: p.wait_for_function('window.__ERGS.PL.mode === "results"', timeout=6000)
        bad.wait_for_selector('.toast.bad', timeout=20000)
        print(mode, 'ok — presents', solved, 'taps', taps, 'bad-code msg:', bad.inner_text('.toast.bad')[:50])
        b.close()

for m in ['peer', 'firebase']:
    run(m)
srv.terminate()
if errors:
    print('\n'.join(errors)); sys.exit(1)
print('NETWORK ADAPTER TESTS PASSED')
