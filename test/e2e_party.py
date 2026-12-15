"""End-to-end: 1 teacher screen + N pupils (phones and PCs) playing a full game over the local transport."""
import sys, time, random, subprocess, os, json
from playwright.sync_api import sync_playwright

PORT = 8126
BASE = f'http://localhost:{PORT}/index.html'
SHOTS = '/home/claude/xmas/shots'
os.makedirs(SHOTS, exist_ok=True)
N = int(sys.argv[1]) if len(sys.argv) > 1 else 8
errors = []
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '-d', '/home/claude/xmas/dist'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(0.8)
random.seed(4)

def watch(page, label):
    page.on('pageerror', lambda e: errors.append(f'[{label}] pageerror: {e}'))
    page.on('console', lambda m: errors.append(f'[{label}] console.{m.type}: {m.text}') if m.type in ('error', 'warning') and 'GL Driver Message' not in m.text else None)
    page.on('dialog', lambda d: d.accept())

def shot(page, name):
    page.screenshot(path=f'{SHOTS}/{name}.png')

def mode(p):
    return p.evaluate('window.__ERGS.PL ? window.__ERGS.PL.mode : ""')

seen_modes = set()
SCORED = ('rhythm', 'whack', 'catch', 'santa', 'lights', 'blitz', 'reflex', 'minds')
def act(p, label):
    """One action as a pupil would do it, by clicking the real UI."""
    m = mode(p)
    base = m.split(':')[0]
    seen_modes.add(base if base != 'event' else ':'.join(m.split(':')[:3]))
    if base == 'lpresent': seen_modes.add('present')
    try:
        if base == 'challenge' and m.endswith(':q'):
            c = p.evaluate('(() => { const c = window.__ERGS.PL.challenge; return c ? {kind: c.kind, answer: c.answer, zs: c.zoneStart, ze: c.zoneEnd} : null; })()')
            if not c: return
            seen_modes.add('kind:' + c['kind'])
            if c['kind'] == 'reflex':
                p.click('#stopbtn', timeout=2000)
            else:
                right = random.random() < 0.8
                idx = c['answer'] if right else (c['answer'] + 1) % len(p.query_selector_all('.ans'))
                if random.random() < 0.3:
                    p.keyboard.press(str(idx + 1))
                else:
                    p.click(f'.ans[data-i="{idx}"]', timeout=2000)
        elif base in ('present', 'lpresent') and m.endswith(':pick'):
            p.click(f'.present[data-i="{random.randint(0, 2)}"]', timeout=2000)
        elif base == 'reveal':
            if random.random() < 0.5:
                p.click('#contbtn', timeout=2000)
        elif base == 'roll':
            if p.query_selector('.itembtn') and random.random() < 0.6: seen_modes.add('used-item'); p.click('.itembtn', timeout=1000)
            elif random.random() < 0.7: p.click('#rollbtn', timeout=1000)
        elif base == 'board' and random.random() < 0.15 and p.query_selector('.react:not([disabled])'):
            p.click('.react:not([disabled])', timeout=800); seen_modes.add('reacted')
        elif base == 'raid' and m.endswith(':pick'):
            ts = p.query_selector_all('.target')
            if ts:
                ts[random.randint(0, len(ts) - 1)].click()
        elif base == 'event':
            parts = m.split(':')
            if parts[2] == 'live' and parts[1] in SCORED:
                for _ in range(random.randint(2, 5)):
                    p.evaluate('''(() => { const els = [...document.querySelectorAll('.gt')]; const el = els[Math.floor(Math.random() * els.length)]; if (!el) return; el.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, cancelable: true})); if (el.onclick) el.click(); })()''')
            elif parts[2] == 'live' and parts[1] in ('snowball', 'grinch', 'build', 'freeze', 'bauble'):
                if p.query_selector('#tapbtn'):
                    for _ in range(random.randint(3, 9)):
                        p.click('#tapbtn', timeout=1000)
            elif parts[2] == 'live' and parts[1] == 'drop':
                if p.query_selector('#grabbtn.go'):
                    p.click('#grabbtn', timeout=1000)
                elif random.random() < 0.05:
                    p.click('#grabbtn', timeout=1000)  # deliberate false start
    except Exception as e:
        # a click can race with a re-render; that's fine, but record anything else
        if 'Timeout' not in str(e) and 'detached' not in str(e) and 'not attached' not in str(e):
            errors.append(f'[{label}] act error in {m}: {e}')

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--autoplay-policy=no-user-gesture-required'])
    ctx = browser.new_context(viewport={'width': 1600, 'height': 900})
    host = ctx.new_page(); watch(host, 'host')
    host.goto(BASE + '?host&net=local')
    host.wait_for_selector('#openRoom')
    assert host.is_visible('#party-opts') and not host.is_visible('#race-opts'), 'party is the default mode'
    host.click('#s-len button[data-v="custom"]'); host.click('#s-rounds button[data-v="3"]'); host.click('#s-earn button[data-v="30"]'); host.click('#s-teams button[data-v="3"]')
    host.click('details:has(#tn0) summary'); host.fill('#tn0', 'Form 8A'); host.fill('#tn1', 'Form 8B')
    shot(host, 'P01_setup')
    host.click('#openRoom'); host.wait_for_selector('.bigcode')
    code = host.inner_text('.bigcode').strip()
    players = []
    for i in range(N):
        pg = ctx.new_page(); pg.set_viewport_size({'width': 390, 'height': 844} if i % 3 != 2 else {'width': 1280, 'height': 800})
        watch(pg, f'p{i}'); pg.goto(BASE + f'?code={code}&net=local&as=q{i}')
        pg.click(f'.char:nth-child({1 + i % 9})')
        pg.fill('#name', ['Aoife', 'Ciarán', 'Fionn', 'Grace', 'Jamie', 'Niamh', 'Oisín', 'Ruby', 'Tom'][i % 9]); pg.click('button[type=submit]')
        players.append(pg)
    for pg in players: pg.wait_for_selector('#lobby-name', timeout=10000)
    shot(players[0], 'P05_phone_lobby_char')
    chars = host.evaluate('window.__ERGS.H.game.activeList().map(p => p.char)')
    assert len(set(chars)) >= min(N, 9) - 1, chars
    assert host.evaluate('window.__ERGS.H.game.teams[0].name') == 'Form 8A', 'custom team name'
    host.wait_for_function(f'document.querySelectorAll("#lobbyTeams .pchip").length === {N}')
    # drag and drop in the lobby
    mv = host.evaluate('(() => { const g = window.__ERGS.H.game; const p = g.activeList()[1]; return {pid: p.pid, to: (p.team + 1) % g.teams.length}; })()')
    host.drag_and_drop(f'#lobbyTeams .pchip[data-drag="{mv["pid"]}"]', f'#lobbyTeams .tcol[data-team="{mv["to"]}"]')
    time.sleep(0.4)
    assert host.evaluate(f'window.__ERGS.H.game.players["{mv["pid"]}"].team') == mv['to'], 'lobby drag-and-drop'
    host.click('#balanceBtn'); time.sleep(0.3)
    sizes = host.evaluate('window.__ERGS.H.game.teams.map(t => window.__ERGS.H.game.teamMembers(t.id).length)')
    assert max(sizes) - min(sizes) <= 1, sizes
    shot(host, 'P02_lobby')
    host.evaluate('window.__ERGS.H.game.settings.earnSec = 14')  # speed the test up
    host.click('#startBtn')
    host.wait_for_selector('#board, #board3d canvas', timeout=10000)
    shot(host, 'P03_board_earn')
    t0 = time.time(); took = set(); launched = False
    while host.evaluate('window.__ERGS.H.game.phase') != 'ended':
        for i, pg in enumerate(players): act(pg, f'p{i}')
        st = host.evaluate('(() => { const g = window.__ERGS.H.game; return {stage: g.stage, sub: g.turn && g.turn.sub, ev: g.event && (g.event.type + ":" + g.event.phase), round: g.round}; })()')
        tag = f"{st['stage']}_{st['sub'] or ''}_{(st['ev'] or '').replace(':', '_')}"
        if tag not in took and len(took) < 30:
            took.add(tag); shot(host, 'P10_' + tag)
            m = mode(players[0]).split(':')[0]
            if 'Pphone_' + m not in took: took.add('Pphone_' + m); shot(players[0], 'P20_phone_' + m + '_' + tag)
        if not launched and st['stage'] == 'earn' and st['round'] == 2 and not st['ev']:
            launched = True
            host.evaluate('window.__ERGS.H.game.stageEnds = Date.now() + 3600000')  # hold the earn stage while we try every game
            # lock / unlock + late joiner
            host.click('#lockBtn2'); time.sleep(0.4)
            lj = ctx.new_page(); lj.set_viewport_size({'width': 390, 'height': 844}); watch(lj, 'late')
            lj.goto(BASE + f'?code={code}&net=local&as=late1'); lj.fill('#name', 'Latecomer'); lj.click('button[type=submit]')
            lj.wait_for_function('window.__ERGS.PL && window.__ERGS.PL.mode === "rejected"', timeout=8000); shot(lj, 'P06_locked')
            host.click('#lockBtn2'); time.sleep(0.3)
            lj.goto(BASE + f'?code={code}&net=local&as=late2'); lj.fill('#name', 'Latecomer'); lj.click('button[type=submit]')
            lj.wait_for_function('window.__ERGS.PL && window.__ERGS.PL.view && window.__ERGS.PL.view.phase === "play"', timeout=8000)
            st2 = host.evaluate('(() => { const p = window.__ERGS.H.game.activeList().find(p => p.name === "Latecomer"); return p && p.stash; })()')
            assert st2 is not None and st2 > 0, f'late joiner got catch-up snowflakes ({st2})'
            time.sleep(0.6); shot(lj, 'P07_late_joiner'); players.append(lj)
            host.click('#joinBtn'); time.sleep(0.4); shot(host, 'P08_join_popup'); host.click('#jpClose')
            for ev in ['rhythm', 'whack', 'catch', 'santa', 'lights', 'blitz', 'reflex', 'minds']:
                host.click('#evMenuBtn'); host.click(f'[data-ev="{ev}"]')
                host.wait_for_function('window.__ERGS.H.game.event && window.__ERGS.H.game.event.phase === "live"', timeout=8000)
                k = 0
                while host.evaluate('!!(window.__ERGS.H.game.event && window.__ERGS.H.game.event.phase === "live")'):
                    for i, pg in enumerate(players): act(pg, f'p{i}')
                    k += 1
                    if k == 4: shot(host, f'P30_live_{ev}'); shot(players[0], f'P31_phone_live_{ev}'); shot(players[1], f'P32_phone2_live_{ev}')
                time.sleep(0.8); shot(host, f'P33_result_{ev}'); shot(players[0], f'P34_phone_result_{ev}')
                lines = host.evaluate('window.__ERGS.H.game.event && window.__ERGS.H.game.event.result && window.__ERGS.H.game.event.result.lines.length')
                assert lines and lines >= 1, f'{ev} result lines'
                host.wait_for_function('!window.__ERGS.H.game.event', timeout=10000)
            host.evaluate('window.__ERGS.H.game.stageEnds = Date.now() + 3000')
        if time.time() - t0 > 780: raise AssertionError('party game did not finish in time: ' + str(st))
    host.wait_for_selector('.podium', timeout=5000); time.sleep(2.5)
    shot(host, 'P40_results')
    for pg in players: pg.wait_for_function('window.__ERGS.PL.mode === "results"', timeout=6000)
    shot(players[0], 'P41_phone_results')
    res = host.evaluate('window.__ERGS.H.game.results')
    print('teams', [(t['name'], t['stars'], t['score']) for t in res['teams']])
    print('bonus', [(b['title'], b['team']) for b in res['bonus']])
    ws = host.evaluate('window.__ERGS.H.game.feed.map(f => f.text)')
    print('rolled:', sum(1 for f in ws if 'rolled' in f))
    for i, pg in enumerate(players[:3]):
        ow = pg.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')
        assert ow <= 1, f'p{i} horizontal overflow {ow}px'
    browser.close()
srv.terminate()
print('modes seen:', sorted(seen_modes))
need = {'challenge', 'present', 'reveal', 'roll', 'board', 'reacted'} | {f'event:{g}:live' for g in SCORED}
missing = need - seen_modes
if missing: errors.append('never reached: ' + ', '.join(sorted(missing)))
if errors:
    print('\n'.join(errors[:60])); print(len(errors), 'PROBLEMS'); sys.exit(1)
print('PARTY E2E PASSED with', N, 'players, no console errors')
