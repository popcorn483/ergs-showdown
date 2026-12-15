"""Series modes in a real browser: Minigame Marathon, Last Team Standing, Boss Battle — every screen, results, no console errors."""
import sys, time, subprocess, os, random
from playwright.sync_api import sync_playwright
PORT = 8138; BASE = f'http://localhost:{PORT}/index.html'; SHOTS = '/home/claude/xmas/shots'; os.makedirs(SHOTS, exist_ok=True)
errors = []
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '-d', '/home/claude/xmas/dist'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(0.6)
def watch(p, l):
    p.on('pageerror', lambda e: errors.append(f'[{l}] {e}'))
    p.on('console', lambda m: errors.append(f'[{l}] console.{m.type}: {m.text}') if m.type == 'error' or (m.type == 'warning' and 'GL Driver' not in m.text) else None)
G = 'window.__ERGS.H.game'
TAP = ('snowball', 'grinch', 'build', 'freeze', 'bauble')
def play(p):
    m = p.evaluate('window.__ERGS.PL ? window.__ERGS.PL.mode : ""'); parts = m.split(':')
    try:
        if parts[0] == 'event' and len(parts) > 2 and parts[2] == 'live':
            if parts[1] in TAP and p.query_selector('#tapbtn'):
                for _ in range(6): p.click('#tapbtn', timeout=600, force=True)
            elif parts[1] == 'drop':
                if p.query_selector('#grabbtn.go'): p.click('#grabbtn', timeout=600)
            else:
                for _ in range(6):
                    p.evaluate('''(() => { const els = [...document.querySelectorAll('.gt')]; const el = els[Math.floor(Math.random() * els.length)]; if (!el) return; el.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, cancelable: true})); if (el.onclick) el.click(); })()''')
    except Exception as e:
        if all(x not in str(e) for x in ('Timeout', 'detached', 'not visible', 'not attached')): errors.append(f'act {m}: {e}')
    return parts[0]
def run(mode):
    seen = set()
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--autoplay-policy=no-user-gesture-required'])
        ctx = b.new_context(viewport={'width': 1500, 'height': 860})
        h = ctx.new_page(); watch(h, 'host'); h.goto(BASE + '?host&net=local')
        h.click(f'#s-mode button[data-v="{mode}"]')
        assert h.is_visible('#series-opts') and not h.is_visible('#party-opts')
        assert h.is_visible('#lives-opt') == (mode == 'survival')
        h.click('#s-games button[data-v="5"]'); h.click('#s-teams button[data-v="3"]')
        if mode == 'survival': h.click('#s-lives button[data-v="2"]')
        if mode == 'marathon':
            h.click('#gamepick summary'); h.click('#gpNone')
            for k in ['toss', 'hunt', 'keys', 'snowball', 'drop', 'bauble', 'stroop']: h.check(f'.gp[value="{k}"]')
        h.screenshot(path=f'{SHOTS}/M_{mode}_setup.png')
        h.click('#openRoom'); h.wait_for_selector('.bigcode'); code = h.inner_text('.bigcode')
        ps = []
        for i in range(6):
            p = ctx.new_page(); watch(p, f'p{i}')
            if i % 2: p.set_viewport_size({'width': 390, 'height': 780})
            p.goto(BASE + f'?code={code}&net=local&as=md{mode}{i}'); p.fill('#name', ['Aoife', 'Ciaran', 'Grace', 'Tom', 'Niamh', 'Jack'][i]); p.click('button[type=submit]'); ps.append(p)
        for p in ps: p.wait_for_selector('#lobby-name')
        h.bring_to_front(); h.click('#startBtn')
        h.wait_for_function(f'{G}.phase === "play" && {G}.stage === "gap"', timeout=15000)
        time.sleep(2.2)
        h.screenshot(path=f'{SHOTS}/M_{mode}_gap.png'); ps[1].screenshot(path=f'{SHOTS}/M_{mode}_gap_phone.png')
        assert ps[0].evaluate('window.__ERGS.PL.mode').startswith('series:'), ps[0].evaluate('window.__ERGS.PL.mode')
        # teacher picks the next game from the menu
        h.click('#evMenuBtn'); h.click('#evMenu [data-ev="hunt"]')
        h.wait_for_function(f'{G}.event && {G}.event.type === "hunt"', timeout=5000); seen.add('picked')
        t0 = time.time(); games = set(); shot_live = False
        while time.time() - t0 < 400:
            ph = h.evaluate(f'{G}.phase')
            if ph == 'ended': break
            ev = h.evaluate(f'(() => {{ const g = {G}; return g.event ? [g.event.type, g.event.phase, g.clock() - (g.event.liveAt || 0)] : [null, g.stage, 0] }})()')
            if ev[0]:
                games.add(ev[0])
                if ev[1] == 'live':
                    for p in ps: play(p)
                    if not shot_live and ev[2] > 2500: shot_live = True; ps[1].screenshot(path=f'{SHOTS}/M_{mode}_live_phone.png')
                    if ev[2] > 7000: h.evaluate(f'{G}.event.phaseEnds = {G}.now() - 3000')   # also skip the 3 s tally
                if ev[1] == 'result' and f'res{len(games)}' not in seen:
                    seen.add(f'res{len(games)}'); time.sleep(0.5); h.screenshot(path=f'{SHOTS}/M_{mode}_result{len(games)}.png')
                    h.evaluate(f'{G}.event.phaseEnds = {G}.now() + 1200')
                if ev[1] == 'intro': h.evaluate(f'{G}.event.phaseEnds = Math.min({G}.event.phaseEnds, {G}.now() + 800)')
            elif ev[1] == 'gap':
                seen.add('gap'); time.sleep(1.8); h.evaluate(f'{G}.skipStage()')
            time.sleep(0.15)
        assert h.evaluate(f'{G}.phase') == 'ended', 'series finished'
        time.sleep(1.5)
        h.screenshot(path=f'{SHOTS}/M_{mode}_results.png'); ps[1].screenshot(path=f'{SHOTS}/M_{mode}_results_phone.png')
        info = h.evaluate(f'(() => {{ const r = {G}.results; return {{ series: r.series, teams: r.teams.map(t => [t.name, t.rank, t.pts, t.lives, t.out, t.dmg]) }} }})()')
        print(mode, 'games', sorted(games), info)
        assert info['series'] and info['series']['kind'] == mode
        assert h.query_selector('.series-banner'), 'banner on results'
        assert ps[0].query_selector('.series-banner'), 'banner on phone results'
        if mode == 'marathon': assert games <= {'toss', 'hunt', 'keys', 'snowball', 'drop', 'bauble', 'stroop'}, games
        if mode == 'survival': assert any(t[4] for t in info['teams']), 'someone knocked out'
        # play again keeps everyone and restarts the same mode
        h.click('#againBtn'); h.wait_for_function(f'{G}.phase === "lobby"', timeout=8000)
        b.close()
    return seen
try:
    for mode in ['marathon', 'survival', 'boss']:
        s = run(mode); print(mode, sorted(s))
        assert 'picked' in s and 'gap' in s
finally:
    srv.terminate()
for e in errors[:20]: print(e)
print('MODES E2E PASSED, no console errors' if not errors else f'{len(errors)} PROBLEMS'); sys.exit(1 if errors else 0)
